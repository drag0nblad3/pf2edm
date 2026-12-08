import type {Combatant,CombatEncounterData,WeaponAttack,GridTile} from '../../../types/pf2e';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';
import {buildTileMap,tileKey,getTileElevationFt,footprintCells,getPf2eDistanceFt3D} from '../combat/gridGeometry';
import {availableHands} from '../../playerEquipmentRules';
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
 const p=byRoot.get(b.parentId);
 if(!map||p?.initialHands!==undefined&&!standaloneGripValid(actor,p)||typeof actor.shieldHeld!=='boolean'||map[canonical]!==1||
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
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,physicalModeKey(b),policy(b),clock);
 const entry=abilityResources?.entries.find(e=>e.key===physicalModeKey(b));
 if(!entry)throw Error('Missing spent physical stock');
 const remaining=entry.uses.length<b.quantity;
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
type PublishedPair={parentId:string;itemId:string;quantity:number;initialHands?:0|1;melee:Profile;thrown:Profile;extraItems?:ExtraPhysicalItem[]};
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
 return [p.melee,p.thrown,...(p.extraItems??[]).map(i=>i.profile)].every(s=>{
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
function standaloneGripValid(actor:Combatant,p:PublishedPair):boolean{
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
 return !stock||stock.policy.kind==='scope'&&stock.policy.scope==='encounter'&&stock.policy.limit===b.quantity&&stock.uses.length<b.quantity;
}

export type PhysicalGroundCell={x:number;y:number;zFt:number};
/** Explicit referee-selected ground cell; no assumed scatter or impact square. */
export function physicalGroundCell(value:unknown,encounter:CombatEncounterData,tiles:Map<string,GridTile>):PhysicalGroundCell|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return;
 const cell=value as Partial<PhysicalGroundCell>;
 const {x,y,zFt}=cell;
 if(Object.keys(cell).length!==3||typeof x!=='number'||typeof y!=='number'||typeof zFt!=='number'||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)||!Number.isFinite(zFt)||x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight)return;
 const tile=tiles.get(tileKey(x,y));
 if(tile&&(!['open','difficult'].includes(tile.terrain)||tile.blocksLight)||getTileElevationFt(x,y,tiles)!==zFt)return;
 return {x,y,zFt};
}
export function physicalLandingChoiceIssue(actor:Combatant|undefined,weaponId:unknown,value:unknown,encounter:CombatEncounterData,tiles:Map<string,GridTile>):string|undefined{
 if(value===undefined)return;
 const binding=actor&&typeof weaponId==='string'&&publishedPhysicalThrowBinding(actor,weaponId);
 if(!actor||!binding||binding.thrownId!==weaponId||publishedPhysicalThrowPlacementIssue(actor,binding,encounter)||!physicalGroundCell(value,encounter,tiles))return 'Invalid source-owned thrown weapon landing cell';
}
export interface ExpendedPhysicalCopy {id:string;ownerId:string;sourceItemId:string;weaponId:string;ordinal:number;landing:PhysicalGroundCell|null}
/** Pure receipt-derived ground inventory. Pending throws are not published,
 * unadjudicated landing positions stay unknown, and nothing refunds stock. */
export function projectExpendedPhysicalCopies(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData,round:number):ExpendedPhysicalCopy[]{
 const issue=publishedPhysicalThrowHistoryIssue(snapshot,encounter,round);if(issue)throw Error(issue);
 const tiles=buildTileMap(encounter.terrainTiles),copies:ExpendedPhysicalCopy[]=[],ordinals=new Map<string,number>(),ids=new Set<string>();
 for(const receipt of snapshot.receipts){
  const marker=receipt.changes.find(c=>c.type==='strike.physical-throw');if(!marker)continue;
  const owner=snapshot.state.find(a=>a.id===marker.entityId),binding=owner&&publishedPhysicalThrowBinding(owner);
  if(!owner||!binding||ids.has(marker.id))throw Error('Missing or duplicate expended physical copy');
  const key=JSON.stringify([owner.id,physicalModeKey(binding)]),ordinal=(ordinals.get(key)??0)+1;
  const choice=receipt.request.choices?.groundLanding,landing=choice===undefined?null:physicalGroundCell(choice,encounter,tiles);
  if(choice!==undefined&&!landing)throw Error('Invalid retained physical landing');
  ids.add(marker.id);ordinals.set(key,ordinal);
  copies.push({id:marker.id,ownerId:owner.id,sourceItemId:physicalModeKey(binding),weaponId:binding.thrownId,ordinal,landing:landing??null});
 }
 return copies;
}
/** Geometry-only pickup preflight; acquisition/debit still needs native owner.
 * Do not treat being in reach as a successful inventory transfer. */
export function physicalPickupGeometryIssue(actor:Combatant,copy:ExpendedPhysicalCopy,encounter:CombatEncounterData,tiles:Map<string,GridTile>):string|undefined{
 const cell=copy.landing&&physicalGroundCell(copy.landing,encounter,tiles);
 if(!cell||copy.ownerId!==actor.id)return 'Unplaced or foreign physical copy';
 if(actor.defeated||availableHands(actor)<1||!footprintCells(actor).some(p=>getPf2eDistanceFt3D(p.x,p.y,actor.zFt??0,cell.x,cell.y,cell.zFt)<=5))return 'Physical copy requires a free hand and reach';
}

/** Verify the existing native throw receipt against independent encounter
 * placements and the single physical-item ledger. No new saved inventory. */
export function publishedPhysicalThrowHistoryIssue(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData|undefined,round:number):string|undefined{
 type Txn=TransactionReceipt|PendingTransaction<Combatant[]>;
 const marker=(c:Txn['changes'][number])=>c.type==='strike.physical-throw';
 const key=(p:PublishedPair)=>p.parentId+'/item:'+p.itemId;
 const hasEvidence=(state:readonly Combatant[],txns:readonly Txn[])=>state.some(a=>a.abilityResources?.entries.some(e=>pairs.some(p=>key(p)===e.key)))||txns.some(t=>t.changes.some(marker));
 if(!encounter){
  if(hasEvidence(snapshot.state,snapshot.receipts)||snapshot.pending&&hasEvidence(snapshot.pending.workingState,[snapshot.pending]))return 'Physical throw history requires encounter authority';
  return;
 }
 const authorized=new Map<string,PublishedPair>();
 encounter.enemies.forEach((e,i)=>{
  const p=byRoot.get(e.compendiumId??'');
  if(p&&e.weapons.some(w=>w.id===p.thrown.id))authorized.set('comb-en-'+e.id+'-'+i,p);
 });
 function reconcile(state:readonly Combatant[],history:readonly Txn[]):string|undefined{
  const uses=new Map<string,{count:number;lastRound:number}>();
  const stackHeld=new Map([...authorized].filter(([,p])=>p.quantity>1).map(([id,p])=>[id,p.initialHands===1]));
  for(const t of history){
   const request=t.request,p=authorized.get(request.actorId),marks=t.changes.filter(marker);
   const thrown=!!p&&request.actionId==='basic:strike'&&request.choices?.weaponId===p.thrown.id;
   if(request.choices?.groundLanding!==undefined&&(!thrown||!physicalGroundCell(request.choices.groundLanding,encounter!,buildTileMap(encounter!.terrainTiles))))return 'Invalid retained physical landing choice';
   if(p&&p.quantity>1){
    const gripChanges=t.changes.filter(c=>c.type==='equipment.change'&&c.entityId===request.actorId&&c.data.weaponId===p.melee.id);
    if(gripChanges.length){
     const c=gripChanges[0],draw=request.actionId==='basic:draw',stow=request.actionId==='basic:stow';
     if(gripChanges.length!==1||(!draw&&!stow)||request.choices?.kind!=='weapon'||request.choices?.weaponId!==p.melee.id||c.source.id!==request.actionId||c.data.actionId!==request.actionId||c.data.kind!=='weapon'||stackHeld.get(request.actorId)===draw||(uses.get(request.actorId)?.count??0)>=p.quantity)return 'Invalid stack grip transition';
     stackHeld.set(request.actorId,draw);
    }
   }
   if(!thrown){if(marks.length)return 'Foreign physical throw receipt';continue;}
   const complete='status' in t&&t.status==='completed';
   if(!marks.length){if(complete)return 'Missing physical throw expenditure';continue;}
   if(marks.length!==1||!p)return 'Duplicate physical throw expenditure';
   const change=marks[0],d=change.data,prior=uses.get(request.actorId);
   if(change.id!==request.id+':strike.physical-throw'||change.source.id!=='basic:strike'||change.entityId!==request.actorId||
    Object.keys(d).length!==3||d.weaponId!==p.thrown.id||d.encounterId!==encounter!.id||
    typeof d.round!=='number'||!Number.isSafeInteger(d.round)||d.round<1||d.round>round||
    prior&&d.round<prior.lastRound|| (prior?.count??0)>=p.quantity||
    t.changes.filter(x=>x.type==='strike.consume'&&x.entityId===request.actorId&&x.data.weaponId===p.thrown.id&&x.data.reload===false&&x.data.targetId===request.targetIds[0]).length!==1)return 'Invalid or unpaired physical throw expenditure';
   if(p.quantity>1){if(!stackHeld.get(request.actorId))return 'Stack throw without paid grip';stackHeld.set(request.actorId,false);}
   uses.set(request.actorId,{count:(prior?.count??0)+1,lastRound:d.round});
  }
  for(const actor of state){
   const p=authorized.get(actor.id),use=uses.get(actor.id);
   const entries=actor.abilityResources?.entries.filter(e=>pairs.some(q=>e.key===key(q)))??[];
   if(!p){if(entries.length||use)return 'Foreign physical weapon ledger';continue;}
   const b=publishedPhysicalThrowBinding(actor,p.thrown.id);
   if(!b||publishedPhysicalThrowPlacementIssue(actor,b,encounter!))return 'Unbound physical weapon history';
   const w=actor.weapons.find(w=>w.id===b.thrownId)!;
   const held=actor.heldWeaponHands;
   if(!held||Object.hasOwn(held,b.thrownId)||typeof actor.shieldHeld!=='boolean'||p.initialHands!==undefined&&!standaloneGripValid(actor,p))return 'Invalid shared physical grip history';
   if(p.quantity>1&&Object.hasOwn(held,physicalGripKey(b))!==stackHeld.get(actor.id))return 'Stack grip differs from retained receipt history';
   if(!use){
    if(entries.length||w.loaded!==true)return 'Unexpected physical throw ledger or readiness';
   }else{
    if(entries.length!==1||entries[0].key!==key(p)||entries[0].policy.kind!=='scope'||entries[0].policy.scope!=='encounter'||
     entries[0].policy.limit!==p.quantity||entries[0].uses.length!==use.count||entries[0].lastRound!==use.lastRound||
     actor.abilityResources?.encounterId!==encounter!.id||w.loaded!==(use.count<p.quantity)||use.count===p.quantity&&Object.hasOwn(held,physicalGripKey(b)))return 'Physical weapon ledger differs from retained receipt history';
   }
  }
  for(const id of uses.keys())if(!state.some(a=>a.id===id))return 'Missing physical weapon owner';
 }
 return reconcile(snapshot.state,snapshot.receipts)??(snapshot.pending?reconcile(snapshot.pending.workingState,[...snapshot.receipts,snapshot.pending]):undefined);
}
