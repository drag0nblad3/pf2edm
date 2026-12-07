import type {Combatant,CombatEncounterData,WeaponAttack} from '../../../types/pf2e';
import catalog from '../../../data/compendium/runtime-monster-physical-modes.json';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';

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
 if(!map||typeof actor.shieldHeld!=='boolean'||map[canonical]!==1||
  (b.meleeId&&Object.hasOwn(map,b.thrownId))||
  Object.entries(map).some(([id,h])=>!actor.weapons.some(w=>w.id===id)||![0,1,2].includes(h))||
  Object.values(map).reduce((n,h)=>n+h,0)+Number(actor.shieldHeld)+(actor.combatGrabHands??0)>2)
  return 'Hold the exact physical item in one canonical hand slot';
}
export function physicalModeStockIssue(actor:Combatant,b:PhysicalThrowBinding,clock:AbilityClock):string|undefined {
 if(!modes(actor,b))return 'Exact source-owned physical weapon modes unavailable';
 return abilityResourceIssue(actor.abilityResources,actor.id,physicalModeKey(b),policy(b),clock);
}
export function physicalModeReady(actor:Combatant,b:PhysicalThrowBinding,w:WeaponAttack):boolean {
 const owned=modes(actor,b);
 if(!owned||w.id!==b.thrownId&&w.id!==b.meleeId||physicalModeGripIssue(actor,b))return false;
 const stock=actor.abilityResources?.entries.find(e=>e.key===physicalModeKey(b));
 return owned.thrown.loaded===true&&(!stock||stock.policy.kind==='scope'&&stock.policy.scope==='encounter'&&stock.policy.limit===b.quantity&&stock.uses.length<b.quantity);
}
/** One attempted throw expends the shared physical item, before the check.
 * Existing resource ledger remains the only quantity authority. Releasing a
 * canonical grip makes both melee and thrown profiles unavailable. */
export function spendPhysicalThrow(actor:Combatant,b:PhysicalThrowBinding,clock:AbilityClock):Combatant {
 const owned=modes(actor,b);
 if(!owned||!physicalModeReady(actor,b,owned.thrown)||physicalModeStockIssue(actor,b,clock))
  throw Error('No held source-owned physical weapon or stock');
 const result={...actor,abilityResources:spendAbilityResource(actor.abilityResources,actor.id,physicalModeKey(b),policy(b),clock),
  weapons:actor.weapons.map(w=>w.id===b.thrownId?{...w,loaded:false}:w)};
 if(!b.explicitGrip)return result;
 const held={...actor.heldWeaponHands};delete held[physicalGripKey(b)];
 return {...result,heldWeaponHands:held,freeHands:Math.max(0,2-Object.values(held).reduce((n,h)=>n+h,0)-Number(actor.shieldHeld)-(actor.combatGrabHands??0))};
}

type Profile=Omit<WeaponAttack,'group'|'propertyRunes'|'loaded'>;
type PublishedPair={parentId:string;itemId:string;quantity:number;melee:Profile;thrown:Profile};
const pairs=catalog.records as unknown as readonly PublishedPair[];
const byRoot=new Map(pairs.map(p=>[p.parentId,p]));
export const isPublishedPhysicalThrowId=(id:string)=>pairs.some(p=>p.thrown.id===id);
export const isPublishedPhysicalMeleeId=(id:string)=>pairs.some(p=>p.melee.id===id);
export function publishedPhysicalThrowProfile(parentId:string){return byRoot.get(parentId)?.thrown;}
function sameProfile(source:Profile,w:WeaponAttack){
 return source.id===w.id&&source.name===w.name&&source.isRanged===w.isRanged&&source.reload===w.reload&&
 source.rangeIncrementFt===w.rangeIncrementFt&&source.reachFt===w.reachFt&&source.attackBonus===w.attackBonus&&
 source.attackAttribute===w.attackAttribute&&source.damageDice===w.damageDice&&source.damageDie===w.damageDie&&
 source.damageBonus===w.damageBonus&&source.damageType===w.damageType&&!w.propertyRunes.length&&
 JSON.stringify([...source.traits].sort())===JSON.stringify([...w.traits].sort())&&
 JSON.stringify(source.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))===JSON.stringify(w.damageComponents?.map(p=>[p.formula,p.type,p.category??null]))&&
 JSON.stringify(source.attackEffects??[])===JSON.stringify(w.attackEffects??[]);
}
function exactPair(weapons:readonly WeaponAttack[],p:PublishedPair){
 return [p.melee,p.thrown].every(s=>{
  const rows=weapons.filter(w=>w.id===s.id);
  return rows.length===1&&sameProfile(s,rows[0]);
 });
}
export function publishedPhysicalThrowBinding(actor:Combatant,weaponId?:string):PhysicalThrowBinding|undefined{
 const p=byRoot.get(actor.monsterSaveRoot?.parentId??'');
 if(!p||weaponId!==undefined&&weaponId!==p.melee.id&&weaponId!==p.thrown.id||
  !ownsPhysicalRoot(actor,{parentId:p.parentId,revision:catalog.revision})||!exactPair(actor.weapons,p))return;
 return {parentId:p.parentId,revision:catalog.revision,itemId:p.itemId,meleeId:p.melee.id,thrownId:p.thrown.id,quantity:p.quantity,explicitGrip:true};
}
export function publishedPhysicalThrowPlacementIssue(actor:Combatant,b:PhysicalThrowBinding,encounter:CombatEncounterData):string|undefined{
 const p=byRoot.get(b.parentId),placed=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 if(!p||placed.length!==1||placed[0].compendiumId!==p.parentId||actor.id!=='comb-en-'+placed[0].id+'-'+encounter.enemies.indexOf(placed[0])||
  !publishedPhysicalThrowBinding(actor,b.thrownId)||!exactPair(placed[0].weapons,p))return 'Physical weapon modes differ from published encounter placement';
}
export function publishedPhysicalThrowWeapon(actor:Combatant){
 const b=publishedPhysicalThrowBinding(actor);return b&&actor.weapons.find(w=>w.id===b.thrownId);
}
/** Do not grant an Interact to draw a physical item already expended. */
export function physicalModeHasStock(actor:Combatant,b:PhysicalThrowBinding){
 const stock=actor.abilityResources?.entries.find(e=>e.key===physicalModeKey(b));
 return !stock||stock.policy.kind==='scope'&&stock.policy.scope==='encounter'&&stock.policy.limit===b.quantity&&stock.uses.length<b.quantity;
}
