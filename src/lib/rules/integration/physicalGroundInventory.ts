import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';
import type {StateChange} from '../core/contracts';
import {buildTileMap,tileKey,getTileElevationFt,footprintCells,getPf2eDistanceFt3D} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {availableHands,equipWeapon} from '../../playerEquipmentRules';
import {publishedPhysicalRecords as pairs,type PublishedPair,publishedPhysicalThrowBinding,publishedPhysicalThrowPlacementIssue,standalonePhysicalBinding,standaloneGripValid,physicalModeKey,physicalGripKey,recoveryKey,rethrowKey,recoveryPrefix,rethrowPrefix,isOneCopyEntry,recoveredCopyPolicy} from './physicalWeaponModes';
import {spendAbilityResource,abilityResourceIssue} from './abilityResources';
import type {GroundGeometry} from './groundMovement';

import {PICKUP_PHYSICAL} from './physicalGroundIdentity';
export {PICKUP_PHYSICAL} from './physicalGroundIdentity';
export type PhysicalGroundCell={x:number;y:number;zFt:number};
export interface ExpendedPhysicalCopy {id:string;dropId:string;ownerId:string;sourceItemId:string;weaponId:string;ordinal:number;landing:PhysicalGroundCell|null}
export type PickupEvidence={dropId:string;encounterId:string;round:number;originX:number;originY:number;originZFt:number};
export type PickupSelection={kind:'weapon';weaponId:string;groundItemId:string;pickup:PickupEvidence};
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n);
const nonempty=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.trim()===v;
export function physicalGroundCell(value:unknown,encounter:CombatEncounterData,tiles:Map<string,GridTile>):PhysicalGroundCell|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return;
 const {x,y,zFt}=value as Partial<PhysicalGroundCell>;
 if(Object.keys(value).length!==3||!integer(x)||!integer(y)||typeof zFt!=='number'||!Number.isFinite(zFt)||x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight)return;
 const tile=tiles.get(tileKey(x,y));
 if(tile&&(!['open','difficult'].includes(tile.terrain)||tile.blocksLight)||getTileElevationFt(x,y,tiles)!==zFt)return;
 return {x,y,zFt};
}
export function physicalLandingChoiceIssue(actor:Combatant|undefined,weaponId:unknown,value:unknown,encounter:CombatEncounterData,tiles:Map<string,GridTile>):string|undefined{
 if(value===undefined)return;
 const b=actor&&typeof weaponId==='string'&&publishedPhysicalThrowBinding(actor,weaponId);
 if(!actor||!b||b.thrownId!==weaponId||publishedPhysicalThrowPlacementIssue(actor,b,encounter)||!physicalGroundCell(value,encounter,tiles)||!physicalGroundCell(value,encounter,buildTileMap(encounter.terrainTiles)))return 'Invalid source-owned thrown weapon landing cell';
}
function inReach(actor:Combatant,cell:PhysicalGroundCell,tiles:Map<string,GridTile>){
 return footprintCells(actor).some(p=>getPf2eDistanceFt3D(p.x,p.y,actor.zFt??0,cell.x,cell.y,cell.zFt)<=5&&!checkLineAndCover(p.x,p.y,cell.x,cell.y,tiles).blocked);
}
export function physicalPickupGeometryIssue(actor:Combatant,copy:ExpendedPhysicalCopy,encounter:CombatEncounterData,tiles:Map<string,GridTile>):string|undefined{
 const cell=copy.landing&&physicalGroundCell(copy.landing,encounter,tiles);
 if(!cell||copy.ownerId!==actor.id)return 'Unplaced or foreign physical copy';
 if(actor.defeated||availableHands(actor)<1||!inReach(actor,cell,tiles))return 'Physical copy requires a free hand and reach';
}
/** Pickup is an ordinary paid Interact. Ground authority is reconstructed
 * from the committed snapshot by the action adapter, not supplied by callers. */
export function planPhysicalPickup(actor:Combatant,weaponId:string,groundItemId:string|undefined,g:GroundGeometry|undefined):PickupSelection|undefined{
 const b=standalonePhysicalBinding(actor),copy=g?.physicalGroundCopies?.find(c=>c.id===groundItemId);
 if(!g?.strike||g.strike.turnOwnerId!==actor.id||!b||!copy||weaponId!==physicalGripKey(b)||copy.sourceItemId!==physicalModeKey(b)||copy.weaponId!==b.thrownId||publishedPhysicalThrowPlacementIssue(actor,b,g.encounter)||
  !actor.heldWeaponHands||Object.hasOwn(actor.heldWeaponHands,weaponId)||physicalPickupGeometryIssue(actor,copy,g.encounter,g.tileMap))return;
 const clock={encounterId:g.encounter.id,round:g.strike.round};
 if(abilityResourceIssue(actor.abilityResources,actor.id,recoveryKey(copy.sourceItemId,copy.dropId),recoveredCopyPolicy,clock))return;
 return {kind:'weapon',weaponId,groundItemId:copy.id,pickup:{...clock,dropId:copy.dropId,originX:actor.x,originY:actor.y,originZFt:actor.zFt??0}};
}
function readPickup(value:unknown):PickupEvidence|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return;
 const d=value as Partial<PickupEvidence>;
 if(Object.keys(d).length!==6||!nonempty(d.dropId)||!nonempty(d.encounterId)||!integer(d.round)||d.round<1||!integer(d.originX)||!integer(d.originY)||typeof d.originZFt!=='number'||!Number.isFinite(d.originZFt))return;
 return d as PickupEvidence;
}
export function applyPhysicalPickup(actor:Combatant,change:StateChange):Combatant{
 const d=change.data,b=standalonePhysicalBinding(actor),v=readPickup(d.pickup);
 if(change.type!=='equipment.change'||change.source.id!==PICKUP_PHYSICAL||change.entityId!==actor.id||d.actionId!==PICKUP_PHYSICAL||d.kind!=='weapon'||!b||!v||d.weaponId!==physicalGripKey(b)||!nonempty(d.groundItemId)||
  v.originX!==actor.x||v.originY!==actor.y||v.originZFt!==(actor.zFt??0)||!actor.heldWeaponHands||Object.hasOwn(actor.heldWeaponHands,physicalGripKey(b)))throw Error('Invalid physical pickup mutation');
 const w=actor.weapons.find(w=>w.id===physicalGripKey(b))!,grip=equipWeapon(actor,w,true);
 if(!grip||!actor.abilityResources?.entries.some(e=>e.key===physicalModeKey(b)))throw Error('No expended physical inventory to recover');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,recoveryKey(physicalModeKey(b),v.dropId),recoveredCopyPolicy,v);
 return {...actor,...grip,abilityResources,weapons:actor.weapons.map(w=>w.id===b.thrownId?{...w,loaded:true}:w)};
}

type Txn=TransactionReceipt|PendingTransaction<Combatant[]>;
type Credit={copy:ExpendedPhysicalCopy;round:number;spent?:number};
type Inventory={used:number;lastRound:number;lastBaseRound:number;held:boolean;credits:Map<string,Credit>};
const baseKey=(p:PublishedPair)=>p.parentId+'/item:'+p.itemId;
const marker=(c:Txn['changes'][number])=>c.type==='strike.physical-throw';
const pickupMarker=(c:Txn['changes'][number])=>c.type==='equipment.change'&&c.data.actionId===PICKUP_PHYSICAL;
const physicalKey=(key:string)=>pairs.some(p=>key===baseKey(p)||key.startsWith(recoveryPrefix(baseKey(p)))||key.startsWith(rethrowPrefix(baseKey(p))));
const hasEvidence=(state:readonly Combatant[],txns:readonly Txn[])=>state.some(a=>a.abilityResources?.entries.some(e=>physicalKey(e.key)))||txns.some(t=>t.request.actionId===PICKUP_PHYSICAL||t.changes.some(c=>marker(c)||pickupMarker(c)));
function reconcile(state:readonly Combatant[],history:readonly Txn[],encounter:CombatEncounterData,round:number):ExpendedPhysicalCopy[]{
 const fail=(message:string):never=>{throw Error(message);};
 const authorized=new Map<string,PublishedPair>(),ground=new Map<string,ExpendedPhysicalCopy>(),dropIds=new Set<string>();
 encounter.enemies.forEach((e,i)=>{const p=pairs.find(p=>p.parentId===e.compendiumId);if(p&&e.weapons.some(w=>w.id===p.thrown.id))authorized.set('comb-en-'+e.id+'-'+i,p);});
 const inv=new Map<string,Inventory>([...authorized].map(([id,p])=>[id,{used:0,lastRound:0,lastBaseRound:0,held:p.initialHands===1,credits:new Map()}]));
 const tiles=buildTileMap(encounter.terrainTiles);
 const latest=(v:Inventory)=>[...v.credits.values()].reverse().find(c=>c.spent===undefined);
 for(const t of history){
  const r=t.request,p=authorized.get(r.actorId),v=inv.get(r.actorId),marks=t.changes.filter(marker),pickups=t.changes.filter(pickupMarker);
  const atWall=r.actionId==='basic:strike-wall',thrown=!!p&&(r.actionId==='basic:strike'||atWall)&&r.choices?.weaponId===p.thrown.id;
  const complete='status' in t&&t.status==='completed';
  const landingChoice=r.choices?.groundLanding;
  if(landingChoice!==undefined&&(!thrown||!physicalGroundCell(landingChoice,encounter,tiles)))fail('Invalid retained physical landing choice');
  if(r.actionId===PICKUP_PHYSICAL||pickups.length){
   if(r.actionId!==PICKUP_PHYSICAL||!p||!v||p.initialHands===undefined||marks.length||pickups.length>1||complete&&pickups.length!==1)fail('Foreign or missing physical pickup marker');
   if(!pickups.length)continue;
   const c=pickups[0],d=c.data,e=readPickup(d.pickup),copy=typeof d.groundItemId==='string'?ground.get(d.groundItemId):undefined;
   const owner=state.find(a=>a.id===r.actorId);
   if(!e||!copy||!copy.landing||!owner||copy.ownerId!==r.actorId||copy.sourceItemId!==baseKey(p!)||copy.weaponId!==p!.thrown.id||e.dropId!==copy.dropId||
    d.actionId!==PICKUP_PHYSICAL||d.kind!=='weapon'||d.weaponId!==p!.melee.id||d.name!==p!.melee.name||c.entityId!==r.actorId||c.source.id!==PICKUP_PHYSICAL||
    r.choices?.kind!=='weapon'||r.choices?.weaponId!==d.weaponId||r.choices?.groundItemId!==d.groundItemId||e.encounterId!==encounter.id||e.round>round||e.round<v!.lastRound||v!.held||v!.credits.has(e.dropId)||
    e.originX<0||e.originY<0||e.originX>=encounter.gridWidth||e.originY>=encounter.gridHeight||!inReach({...owner,x:e.originX,y:e.originY,zFt:e.originZFt},copy.landing,tiles))fail('Invalid physical pickup authority');
   ground.delete(copy!.id);v!.credits.set(e!.dropId,{copy:copy!,round:e!.round});v!.held=true;v!.lastRound=e!.round;continue;
  }
  if(p&&v&&p.initialHands!==undefined){
   const changes=t.changes.filter(c=>c.type==='equipment.change'&&c.entityId===r.actorId&&c.data.weaponId===p.melee.id);
   if(changes.length){
    const c=changes[0],draw=r.actionId==='basic:draw',stow=r.actionId==='basic:stow';
    if(changes.length!==1||(!draw&&!stow)||r.choices?.kind!=='weapon'||r.choices?.weaponId!==p.melee.id||c.source.id!==r.actionId||c.data.actionId!==r.actionId||c.data.kind!=='weapon'||v.held===draw||v.used>=p.quantity&&!latest(v))fail('Invalid physical grip transition');
    v.held=draw;
   }
  }
  if(!thrown){if(marks.length)fail('Foreign physical throw receipt');continue;}
  if(!marks.length){if(complete)fail('Missing physical throw expenditure');continue;}
  if(marks.length!==1||!p||!v)fail('Duplicate physical throw expenditure');
  const c=marks[0],d=c.data;
  if(c.id!==r.id+':strike.physical-throw'||c.source.id!=='basic:strike'||c.entityId!==r.actorId||Object.keys(d).length!==3||d.weaponId!==p!.thrown.id||d.encounterId!==encounter.id||
   !integer(d.round)||d.round<1||d.round>round||d.round<v!.lastRound||dropIds.has(c.id)||p!.initialHands!==undefined&&!v!.held||
   t.changes.filter(x=>atWall?x.type==='battlefield.strike-wall'&&x.entityId===r.actorId&&x.data.weaponId===p!.thrown.id:x.type==='strike.consume'&&x.entityId===r.actorId&&x.data.weaponId===p!.thrown.id&&x.data.reload===false&&x.data.targetId===r.targetIds[0]).length!==1)fail('Invalid or unpaired physical throw expenditure');
  const credit=latest(v!);let copy:ExpendedPhysicalCopy;
  if(credit){credit.spent=d.round as number;copy={...credit.copy,dropId:c.id,landing:null};}
  else{if(v!.used>=p!.quantity)fail('Physical throw exceeds source stock');v!.used++;v!.lastBaseRound=d.round as number;copy={id:c.id,dropId:c.id,ownerId:r.actorId,sourceItemId:baseKey(p!),weaponId:p!.thrown.id,ordinal:v!.used,landing:null};}
  copy.landing=landingChoice===undefined?null:physicalGroundCell(landingChoice,encounter,tiles)!;
  if(ground.has(copy.id))fail('Duplicate physical ground identity');ground.set(copy.id,copy);dropIds.add(c.id);v!.held=false;v!.lastRound=d.round as number;
 }
 for(const actor of state){
  const p=authorized.get(actor.id),v=inv.get(actor.id),entries=actor.abilityResources?.entries.filter(e=>physicalKey(e.key))??[];
  if(!p||!v){if(entries.length)fail('Foreign physical weapon ledger');continue;}
  const b=publishedPhysicalThrowBinding(actor,p.thrown.id);
  if(!b||publishedPhysicalThrowPlacementIssue(actor,b,encounter))fail('Unbound physical weapon history');
  const w=actor.weapons.find(w=>w.id===p.thrown.id)!,held=actor.heldWeaponHands,key=baseKey(p);
  if(!held||Object.hasOwn(held,p.thrown.id)||typeof actor.shieldHeld!=='boolean'||p.initialHands!==undefined&&!standaloneGripValid(actor,p))fail('Invalid shared physical grip history');
  if(p.initialHands!==undefined&&Object.hasOwn(held!,physicalGripKey(b!))!==v.held)fail('Physical grip differs from retained receipt history');
  const base=entries.find(e=>e.key===key),expected=new Set<string>();
  if(v.used){
   if(!base||base.policy.kind!=='scope'||base.policy.scope!=='encounter'||base.policy.limit!==p.quantity||base.uses.length!==v.used||base.lastRound!==v.lastBaseRound)fail('Physical stock differs from retained receipt history');
   expected.add(key);
  }
  for(const [id,credit] of v.credits){
   const k=recoveryKey(key,id),e=entries.find(x=>x.key===k);
   if(!isOneCopyEntry(e)||e!.lastRound!==credit.round)fail('Missing or forged physical recovery credit');expected.add(k);
   if(credit.spent!==undefined){const k=rethrowKey(key,id),e=entries.find(x=>x.key===k);if(!isOneCopyEntry(e)||e!.lastRound!==credit.spent)fail('Missing recovered throw debit');expected.add(k);}
  }
  if(entries.length!==expected.size||entries.some(e=>!expected.has(e.key))||entries.length&&actor.abilityResources?.encounterId!==encounter.id||
   JSON.stringify(entries.filter(e=>e.key.startsWith(recoveryPrefix(key))).map(e=>e.key))!==JSON.stringify([...v.credits.keys()].map(id=>recoveryKey(key,id)))||
   w.loaded!==(v.used<p.quantity||!!latest(v))||v.used===p.quantity&&!latest(v)&&Object.hasOwn(held!,physicalGripKey(b!)))fail('Physical weapon ledger differs from retained receipt history');
 }
 for(const [id,v] of inv)if((v.used||v.credits.size)&&!state.some(a=>a.id===id))fail('Missing physical weapon owner');
 return [...ground.values()];
}
export function publishedPhysicalThrowHistoryIssue(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData|undefined,round:number):string|undefined{
 if(!encounter){if(hasEvidence(snapshot.state,snapshot.receipts)||snapshot.pending&&hasEvidence(snapshot.pending.workingState,[snapshot.pending]))return 'Physical throw history requires encounter authority';return;}
 try{reconcile(snapshot.state,snapshot.receipts,encounter,round);if(snapshot.pending)reconcile(snapshot.pending.workingState,[...snapshot.receipts,snapshot.pending],encounter,round);}
 catch(e){return e instanceof Error?e.message:String(e);}
}
export function projectExpendedPhysicalCopies(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData,round:number):ExpendedPhysicalCopy[]{
 const copies=reconcile(snapshot.state,snapshot.receipts,encounter,round);
 if(snapshot.pending)reconcile(snapshot.pending.workingState,[...snapshot.receipts,snapshot.pending],encounter,round);
 return copies;
}
