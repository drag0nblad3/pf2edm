import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import {templateStrike,validCreatureTemplate,type CreatureTemplate} from '../core/creatureTemplate';
import catalog from '../../../data/compendium/runtime-monster-physical-modes.json';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency,type AbilityResourceEntry} from './abilityResources';

/** A reviewed physical item can have several Strike profiles, but a single
 * canonical grip and stock owner. Mode IDs are local to the published root.
 * Callers must supply independently reviewed source/placement facts. */
export interface PhysicalThrowBinding {
 parentId:string;
 revision:string;
 itemId:string;
 thrownId:string;
 meleeId?:string;
 quantity:number;
 /** Historical carried-throw adapters use the loaded flag as their grip
  * authority. New source-owned inventory requires one canonical hand slot. */
 explicitGrip:boolean;
}
export function ownsPhysicalRoot(actor:Combatant,b:Pick<PhysicalThrowBinding,'parentId'|'revision'>):boolean {
 const root=actor.monsterSaveRoot;
 return actor.side==='enemy'&&root?.parentId===b.parentId&&root.revision===b.revision&&root.actorId===actor.id&&
  root.placementId===actor.sourceEnemyId&&!!root.placementId;
}
export const physicalModeKey=(b:PhysicalThrowBinding)=>b.parentId+'/item:'+b.itemId;
export const physicalGripKey=(b:PhysicalThrowBinding)=>b.meleeId??b.thrownId;
const policy=(b:PhysicalThrowBinding):AbilityFrequency=>({kind:'scope',scope:'encounter',limit:b.quantity});
export const recoveredCopyPolicy={kind:'scope',scope:'encounter',limit:1} as const;
export const recoveryPrefix=(key:string)=>key+'/recover:';
export const rethrowPrefix=(key:string)=>key+'/rethrow:';
export const recoveryKey=(key:string,dropId:string)=>recoveryPrefix(key)+dropId;
export const rethrowKey=(key:string,dropId:string)=>rethrowPrefix(key)+dropId;
export function isOneCopyEntry(e:AbilityResourceEntry|undefined):boolean{
 return !!e&&e.policy.kind==='scope'&&e.policy.scope==='encounter'&&e.policy.limit===1&&e.uses.length===1;
}
/** Latest unspent recovery credit is the next identical physical copy drawn.
 * Each credit and its expenditure use the existing encounter ledger. */
function recoveredCopy(actor:Combatant,b:PhysicalThrowBinding):string|undefined{
 if(!b.explicitGrip||!ownsStandalonePhysicalRoot(actor))return;
 const entries=actor.abilityResources?.entries??[],key=physicalModeKey(b),prefix=recoveryPrefix(key);
 for(let i=entries.length-1;i>=0;i--){const e=entries[i];if(!e.key.startsWith(prefix)||!isOneCopyEntry(e))continue;
  const dropId=e.key.slice(prefix.length);if(dropId&&!entries.some(v=>v.key===rethrowKey(key,dropId)))return dropId;
 }
}
function modes(actor:Combatant,b:PhysicalThrowBinding){
 if(!ownsPhysicalRoot(actor,b)||!b.itemId||!b.thrownId||b.meleeId===b.thrownId||!Number.isSafeInteger(b.quantity)||b.quantity<1||b.quantity>100)return;
 const ranged=actor.weapons.filter(w=>w.id===b.thrownId),melee=b.meleeId?actor.weapons.filter(w=>w.id===b.meleeId):[];
 if(ranged.length!==1||!ranged[0].isRanged||ranged[0].reload!==0||
  b.meleeId&&(melee.length!==1||melee[0].isRanged))return;
 return {thrown:ranged[0],melee:melee[0]};
}
/** Physical hand occupancy is counted once, never by number of mode profiles. */
export function physicalModeGripIssue(actor:Combatant,b:PhysicalThrowBinding):string|undefined {
 const owned=modes(actor,b);
 if(!owned)return 'Exact source-owned physical weapon modes unavailable';
 if(!b.explicitGrip)return;
 const map=actor.heldWeaponHands,canonical=physicalGripKey(b);
 const p=byRoot.get(b.parentId);
 if(!map||p?.initialHands!==undefined&&!standaloneGripValid(actor,p)||typeof actor.shieldHeld!=='boolean'||map[canonical]!==1||
  (b.meleeId&&Object.hasOwn(map,b.thrownId))||
  Object.entries(map).some(([id,h])=>!actor.weapons.some(w=>w.id===id)||![0,1,2].includes(h))||
  Object.values(map).reduce((n,h)=>n+h,0)+Number(actor.shieldHeld)+(actor.combatGrabHands??0)>2)
  return 'Hold the exact physical item in one canonical hand slot';
}
export function physicalModeStockIssue(actor:Combatant,b:PhysicalThrowBinding,clock:AbilityClock):string|undefined {
 if(!modes(actor,b))return 'Exact source-owned physical weapon modes unavailable';
 const key=physicalModeKey(b),credit=recoveredCopy(actor,b);
 return abilityResourceIssue(actor.abilityResources,actor.id,credit?rethrowKey(key,credit):key,credit?recoveredCopyPolicy:policy(b),clock);
}
export function physicalModeReady(actor:Combatant,b:PhysicalThrowBinding,w:WeaponAttack):boolean {
 const owned=modes(actor,b);
 if(!owned||w.id!==b.thrownId&&w.id!==b.meleeId||physicalModeGripIssue(actor,b))return false;
 return owned.thrown.loaded===true&&physicalModeHasStock(actor,b);
}
/** One attempted throw expends the shared physical item, before the check.
 * Existing resource ledger remains the only quantity authority. Releasing a
 * canonical grip makes both melee and thrown profiles unavailable. */
export function spendPhysicalThrow(actor:Combatant,b:PhysicalThrowBinding,clock:AbilityClock):Combatant {
 const owned=modes(actor,b);
 if(!owned||!physicalModeReady(actor,b,owned.thrown)||physicalModeStockIssue(actor,b,clock))
  throw Error('No held source-owned physical weapon or stock');
 const key=physicalModeKey(b),credit=recoveredCopy(actor,b),spentKey=credit?rethrowKey(key,credit):key;
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,spentKey,credit?recoveredCopyPolicy:policy(b),clock);
 if(!abilityResources?.entries.some(e=>e.key===spentKey))throw Error('Missing spent physical stock');
 const remaining=physicalModeHasStock({...actor,abilityResources},b);
 // Explicit-grip stacks use loaded as remaining stock, not as a second hand.
 // Historical adapters still require their existing paid readiness action.
 const result={...actor,abilityResources,
  weapons:actor.weapons.map(w=>w.id===b.thrownId?{...w,loaded:b.explicitGrip&&remaining}:w)};
 if(!b.explicitGrip)return result;
 const held={...actor.heldWeaponHands};delete held[physicalGripKey(b)];
 return {...result,heldWeaponHands:held,freeHands:Math.max(0,2-Object.values(held).reduce((n,h)=>n+h,0)-Number(actor.shieldHeld)-(actor.combatGrabHands??0))};
}

type Profile=Omit<WeaponAttack,'group'|'propertyRunes'|'loaded'>;
type ExtraPhysicalItem={itemId:string;hands:1|2;initialHands:0|1|2;profile:Profile};
export type PublishedPair={parentId:string;itemId:string;quantity:number;initialHands?:0|1;melee:Profile;thrown:Profile;extraItems?:ExtraPhysicalItem[]};
export const publishedPhysicalRecords=catalog.records as unknown as readonly PublishedPair[];
const pairs=publishedPhysicalRecords;
const byRoot=new Map(pairs.map(p=>[p.parentId,p]));
export const isPublishedPhysicalThrowId=(id:string)=>pairs.some(p=>p.thrown.id===id);
export const isPublishedPhysicalMeleeId=(id:string)=>pairs.some(p=>p.melee.id===id);
function sameProfile(source:Profile,w:WeaponAttack){
 return source.id===w.id&&source.name===w.name&&source.isRanged===w.isRanged&&source.reload===w.reload&&
 source.rangeIncrementFt===w.rangeIncrementFt&&source.reachFt===w.reachFt&&source.attackBonus===w.attackBonus&&
 source.attackAttribute===w.attackAttribute&&source.damageDice===w.damageDice&&source.damageDie===w.damageDie&&
 source.damageBonus===w.damageBonus&&source.damageType===w.damageType&&!w.propertyRunes.length&&
 JSON.stringify([...source.traits].sort())===JSON.stringify([...w.traits].sort())&&
 JSON.stringify(source.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))===JSON.stringify(w.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))&&
 JSON.stringify(source.attackEffects??[])===JSON.stringify(w.attackEffects??[]);
}
function exactPair(weapons:readonly WeaponAttack[],p:PublishedPair,template:CreatureTemplate|undefined){
 if(template!==undefined&&!validCreatureTemplate(template))return false;
 return [p.melee,p.thrown,...(p.extraItems??[]).map(i=>i.profile)].every(s=>{
  const rows=weapons.filter(w=>w.id===s.id);
  return rows.length===1&&sameProfile(templateStrike(s,template??'none'),rows[0]);
 });
}
export function publishedPhysicalThrowBinding(actor:Combatant,weaponId?:string):PhysicalThrowBinding|undefined{
 const p=byRoot.get(actor.monsterSaveRoot?.parentId??'');
 if(!p||weaponId!==undefined&&weaponId!==p.melee.id&&weaponId!==p.thrown.id||
  !ownsPhysicalRoot(actor,{parentId:p.parentId,revision:catalog.revision})||!exactPair(actor.weapons,p,actor.effectiveCreatureTemplate))return;
 return {parentId:p.parentId,revision:catalog.revision,itemId:p.itemId,meleeId:p.melee.id,thrownId:p.thrown.id,quantity:p.quantity,explicitGrip:true};
}
export function publishedPhysicalThrowPlacementIssue(actor:Combatant,b:PhysicalThrowBinding,encounter:CombatEncounterData):string|undefined{
 const p=byRoot.get(b.parentId),placed=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(!p||placed.length!==1||placed[0].compendiumId!==p.parentId||actor.id!=='comb-en-'+placed[0].id+'-'+encounter.enemies.indexOf(placed[0])||
  !publishedPhysicalThrowBinding(actor,b.thrownId)||!exactPair(placed[0].weapons,p,placed[0].appliedTemplate))return 'Physical weapon modes differ from published encounter placement';
}
export function standalonePhysicalBinding(actor:Combatant):PhysicalThrowBinding|undefined{
 const p=byRoot.get(actor.monsterSaveRoot?.parentId??'');
 return p&&[0,1].includes(p.initialHands??-1)?publishedPhysicalThrowBinding(actor):undefined;
}
export function ownsStandalonePhysicalRoot(actor:Combatant):boolean{
 const p=byRoot.get(actor.monsterSaveRoot?.parentId??'');
 return !!p&&[0,1].includes(p.initialHands??-1)&&ownsPhysicalRoot(actor,{parentId:p.parentId,revision:catalog.revision});
}
export function standaloneExtraPhysicalItem(actor:Combatant,weaponId:string):ExtraPhysicalItem|undefined{
 const b=standalonePhysicalBinding(actor),p=b&&byRoot.get(b.parentId);
 return p?.extraItems?.find(i=>i.profile.id===weaponId);
}
export function standaloneExtraPhysicalId(actor:Combatant,weaponId:string):boolean{
 const p=byRoot.get(actor.monsterSaveRoot?.parentId??'');
 return ownsStandalonePhysicalRoot(actor)&&!!p?.extraItems?.some(i=>i.profile.id===weaponId);
}
export function standaloneGripValid(actor:Combatant,p:PublishedPair):boolean{
 const held=actor.heldWeaponHands,allowed=new Map([[p.melee.id,1],...(p.extraItems??[]).map(i=>[i.profile.id,i.hands] as const)]);
 return !!held&&actor.shieldHeld===false&&!actor.shield&&Object.entries(held).every(([id,h])=>allowed.get(id)===h)&&Object.values(held).reduce((n,h)=>n+h,0)+(actor.combatGrabHands??0)<=2;
}
/** Full reviewed physical inventory, independently rederived by fixtures. */
export function projectStandalonePhysicalGrip(actor:Combatant,encounter:CombatEncounterData):Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'>|undefined{
 const b=standalonePhysicalBinding(actor),p=b&&byRoot.get(b.parentId);
 if(!b||!p||actor.heldWeaponHands!==undefined||actor.shield||publishedPhysicalThrowPlacementIssue(actor,b,encounter))return;
 const held:Record<string,number>=p.initialHands===1?{[physicalGripKey(b)]:1}:{};
 const items=new Set([p.itemId]),profiles=new Set([p.melee.id,p.thrown.id]);
 for(const i of p.extraItems??[]){
  if(!i.itemId||items.has(i.itemId)||profiles.has(i.profile.id)||i.profile.isRanged||i.profile.reload!==0||![1,2].includes(i.hands)||![0,i.hands].includes(i.initialHands))return;
  items.add(i.itemId);profiles.add(i.profile.id);if(i.initialHands)held[i.profile.id]=i.initialHands;
 }
 const used=Object.values(held).reduce((n,h)=>n+h,0);if(used>2)return;
 return {heldWeaponHands:held,shieldHeld:false,freeHands:2-used};
}
export function publishedPhysicalThrowWeapon(actor:Combatant){
 const b=publishedPhysicalThrowBinding(actor);return b&&actor.weapons.find(w=>w.id===b.thrownId);
}
/** Do not grant an Interact to draw a physical item already expended. */
export function physicalModeHasStock(actor:Combatant,b:PhysicalThrowBinding){
 const stock=actor.abilityResources?.entries.find(e=>e.key===physicalModeKey(b));
 return (!stock||stock.policy.kind==='scope'&&stock.policy.scope==='encounter'&&stock.policy.limit===b.quantity)&&(!stock||stock.uses.length<b.quantity||!!recoveredCopy(actor,b));
}

