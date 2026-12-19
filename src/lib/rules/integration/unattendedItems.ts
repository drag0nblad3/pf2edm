import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {CombatCarriedItem} from '../../combatCarriedItems';
import type {ActionDefinition,StateChange} from '../core/contracts';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';
import type {GroundGeometry} from './groundMovement';
import {physicalGroundCell,type PhysicalGroundCell} from './physicalGroundInventory';
import {footprintCells,getPf2eDistanceFt3D,getTileElevationFt,buildTileMap,tileKey} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {availableHands} from '../../playerEquipmentRules';
import {evaluateDegreeOfSuccess} from '../../pf2eRules';
import {lookupEquipment} from '../../equipmentCompendium';
import {MANIPULATE_SEQUENCE} from './manipulateSequenceDefinitions';
import {lightHandCount} from './illumination';

import {PICKUP_ITEM,RELEASE_ITEM,CONSUME_LOOSE_ITEM,PACK_SEEK,DISCOVER_LOOSE_ITEM} from './unattendedItemIdentity';
export {PICKUP_ITEM,RELEASE_ITEM,CONSUME_LOOSE_ITEM,PACK_SEEK,DISCOVER_LOOSE_ITEM} from './unattendedItemIdentity';
/** Encounter-authored loose ordinary objects, not terrain, weapons or loot.
 * Their instances are encounter-scoped until campaign inventory settlement
 * supports acquisition. A source ID identifies the item, not its copy. */
export interface UnattendedItemPlacement extends PhysicalGroundCell{
 id:string;name:string;hands:1|2;equipmentSourceId?:string;
 /** Authored tag for a mundane single-use object; does not imply any item effect. */
 consumableTag?:string;
 /** Authored Perception DC to discover an initially concealed copy. */
 concealmentDC?:number;
}
export type LooseItemSelection={kind:'ground-item';groundItemId:string;position?:PhysicalGroundCell;origin?:PhysicalGroundCell};
export type LooseItemLocation={item:UnattendedItemPlacement;cell:PhysicalGroundCell|null;holderId?:string;consumed?:true;knownTo?:string[];unconcealed?:true};
const prefix='battlefield-item:';
const linkId=(id:string)=>prefix+id;
const isLooseLink=(i:CombatCarriedItem)=>i.id.startsWith(prefix);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function link(item:UnattendedItemPlacement):CombatCarriedItem{
 return {id:linkId(item.id),name:item.name,hands:item.hands,drawAllowed:false,...(item.equipmentSourceId?{equipmentSourceId:item.equipmentSourceId}:{})};
}
function placements(encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const map=new Map<string,LooseItemLocation>();
 for(const item of encounter.unattendedItems??[]){
  const cell=physicalGroundCell({x:item.x,y:item.y,zFt:item.zFt},encounter,tiles);
  if(!item.id||item.id.trim()!==item.id||!item.name||!cell||![1,2].includes(item.hands)||map.has(item.id)||item.concealmentDC!==undefined&&(!Number.isSafeInteger(item.concealmentDC)||item.concealmentDC<1)||item.consumableTag!==undefined&&!/^[a-z][a-z0-9-]*$/.test(item.consumableTag)||
   item.equipmentSourceId!==undefined&&(!item.equipmentSourceId.startsWith('equipment:')||!lookupEquipment(item.equipmentSourceId)))throw Error('Invalid authored unattended item');
  map.set(item.id,{item,cell});
 }
 return map;
}
function reachable(actor:Combatant,cell:PhysicalGroundCell,tiles:Map<string,GridTile>){
 return footprintCells(actor).some(p=>getPf2eDistanceFt3D(p.x,p.y,actor.zFt??0,cell.x,cell.y,cell.zFt)<=5&&!checkLineAndCover(p.x,p.y,cell.x,cell.y,tiles).blocked);
}
function validDiscoveryRoll(d:StateChange['data']){
 return typeof d.natural==='number'&&Number.isInteger(d.natural)&&d.natural>=1&&d.natural<=20&&typeof d.total==='number'&&Number.isFinite(d.total)&&typeof d.dc==='number'&&(d.degree==='success'||d.degree==='criticalSuccess')&&evaluateDegreeOfSuccess(d.natural,d.total,d.dc)===d.degree;
}
export function looseItemKnownTo(location:LooseItemLocation,actorId:string){
 return location.item.concealmentDC===undefined||location.unconcealed===true||location.knownTo?.includes(actorId)===true;
}
export function looseObjectSearchRange(actor:Combatant,cell:PhysicalGroundCell,tiles:Map<string,GridTile>){
 return footprintCells(actor).some(p=>getPf2eDistanceFt3D(p.x,p.y,actor.zFt??0,cell.x,cell.y,cell.zFt)<=15&&!checkLineAndCover(p.x,p.y,cell.x,cell.y,tiles,true).blocked);
}
function groundReleaseCell(actor:Combatant,g:GroundGeometry){
 const zFt=getTileElevationFt(actor.x,actor.y,g.tileMap);
 const cell={x:actor.x,y:actor.y,zFt};
 return (actor.zFt??0)===zFt&&physicalGroundCell(cell,g.encounter,buildTileMap(g.encounter.terrainTiles??[]))?physicalGroundCell(cell,g.encounter,g.tileMap):undefined;
}
/** NPCs with only unarmed attacks and explicitly ready/stowed thrown weapons have known
 * weapon hands even before their sheet supports explicit grip maps.
 * Other implicit NPC equipment remains unavailable rather than guessing. */
function looseHands(actor:Combatant){
 if(actor.heldWeaponHands)return actor.heldWeaponHands;
 if(actor.side==='enemy'&&actor.traits?.includes('humanoid')&&!actor.shield&&!actor.shieldHeld&&actor.weapons.every(w=>w.traits.includes('unarmed')||w.isRanged&&w.reload===0&&typeof w.loaded==='boolean'&&[1,2].includes(w.handsRequired??0)&&w.traits.some(t=>t.startsWith('thrown'))))
  return Object.fromEntries(actor.weapons.filter(w=>!w.traits.includes('unarmed')&&w.loaded).map(w=>[w.id,w.handsRequired!]));
}
function looseFreeHands(actor:Combatant){
 const heldWeaponHands=looseHands(actor);
 return heldWeaponHands?availableHands({...actor,heldWeaponHands}):0;
}
function owns(actor:Combatant,item:UnattendedItemPlacement){
 const links=actor.carriedItems?.filter(i=>i.id===linkId(item.id))??[];
 return links.length===1&&same(links[0],link(item))&&actor.heldItemHands?.[linkId(item.id)]===item.hands;
}
export function planLooseItem(actor:Combatant,id:typeof PICKUP_ITEM|typeof RELEASE_ITEM,requested:LooseItemSelection,g:GroundGeometry|undefined){
 const location=g?.unattendedItemLocations?.find(x=>x.item.id===requested.groundItemId);
 if(!g?.strike||g.strike.turnOwnerId!==actor.id||!location||actor.defeated||actor.masterCombatantId||!looseHands(actor))return;
 const {item,cell,holderId}=location;
 const origin={x:actor.x,y:actor.y,zFt:actor.zFt??0};
 if(id===PICKUP_ITEM){
  if(!looseItemKnownTo(location,actor.id)||location.consumed||holderId||!cell||!physicalGroundCell(cell,g.encounter,g.tileMap)||!reachable(actor,cell,g.tileMap)||!reachable(actor,cell,buildTileMap(g.encounter.terrainTiles??[]))||looseFreeHands(actor)<item.hands||actor.carriedItems?.some(i=>i.id===linkId(item.id)))return;
  return {selection:{kind:'ground-item' as const,groundItemId:item.id,position:cell,origin},name:item.name};
 }
 const position=groundReleaseCell(actor,g);
 if(holderId!==actor.id||!owns(actor,item)||!position)return;
 return {selection:{kind:'ground-item' as const,groundItemId:item.id,position,origin},name:item.name};
}
/** Mutate the common carried inventory and hands via the equipment action.
 * The same authored placement supplies the copy's identity on every pickup. */
export function applyLooseItemChange(actor:Combatant,change:StateChange,g:Pick<GroundGeometry,'encounter'|'tileMap'>,lookup:Lookup=noActivity):Combatant{
 const d=change.data,items=placements(g.encounter,buildTileMap(g.encounter.terrainTiles??[])),entry=typeof d.groundItemId==='string'&&items.get(d.groundItemId);
 const position=d.actionId===CONSUME_LOOSE_ITEM?undefined:physicalGroundCell(d.position,g.encounter,g.tileMap);
 if(!entry||d.actionId!==CONSUME_LOOSE_ITEM&&!position||!same(d.origin,{x:actor.x,y:actor.y,zFt:actor.zFt??0})||change.type!=='equipment.change'||change.entityId!==actor.id||!validLooseItemChangeSource(change,lookup)||d.kind!=='ground-item'||d.name!==entry.item.name||!looseHands(actor))throw Error('Invalid unattended item change');
 const item=entry.item,key=linkId(item.id),heldItemHands={...actor.heldItemHands};
 let carriedItems=actor.carriedItems??[];
 if(d.actionId===PICKUP_ITEM){
  if(looseFreeHands(actor)<item.hands||carriedItems.some(i=>i.id===key)||!reachable(actor,position!,g.tileMap))throw Error('Unattended item is unreachable or hands unavailable');
  carriedItems=[...carriedItems,link(item)];heldItemHands[key]=item.hands;
 }else if(d.actionId===RELEASE_ITEM){
  if(!owns(actor,item)||actor.x!==position!.x||actor.y!==position!.y||(actor.zFt??0)!==position!.zFt)throw Error('Unattended item release is unavailable');
  carriedItems=carriedItems.filter(i=>i.id!==key);delete heldItemHands[key];
 }else if(d.actionId===CONSUME_LOOSE_ITEM){
  if(!owns(actor,item)||!item.consumableTag||item.consumableTag!==d.consumableTag)throw Error('Selected consumable is not held');
  carriedItems=carriedItems.filter(i=>i.id!==key);delete heldItemHands[key];
 }else throw Error('Invalid unattended item operation');
 // NPCs without any ordinary inventory do not acquire an empty sheet link.
 const updated={...actor,carriedItems:carriedItems.length||actor.side==='pc'?carriedItems:undefined,heldItemHands:Object.keys(heldItemHands).length||actor.side==='pc'?heldItemHands:undefined};
 return {...updated,freeHands:looseFreeHands(updated)};
}
type Txn=TransactionReceipt|PendingTransaction<Combatant[]>;
type Lookup=(id:string)=>ActionDefinition|undefined;
const noActivity:Lookup=()=>undefined;
export function looseConsumableTag(definition:ActionDefinition|undefined){
 const effect=definition?.effects.find(e=>e.type===MANIPULATE_SEQUENCE&&same(e.data.steps,['pickup-loose-consumable','consume-loose-consumable']));
 return typeof effect?.data.consumableTag==='string'?effect.data.consumableTag:undefined;
}
function validLooseItemChangeSource(change:StateChange,lookup:Lookup){
 const d=change.data;
 if(d.activityId===undefined)return change.source.id===d.actionId&&(d.actionId===PICKUP_ITEM||d.actionId===RELEASE_ITEM);
 const def=typeof d.activityId==='string'?lookup(d.activityId):undefined;
 return !!def&&same(def.source,change.source)&&looseConsumableTag(def)===d.consumableTag&&typeof d.consumableTag==='string'&&(d.actionId===PICKUP_ITEM||d.actionId===CONSUME_LOOSE_ITEM);
}
export function looseConsumableAvailable(actor:Combatant,id:string,tag:string,g?:GroundGeometry){
 const entry=g?.unattendedItemLocations?.find(l=>l.item.id===id);
 return !!entry&&!entry.consumed&&entry.item.consumableTag===tag&&
  (owns(actor,entry.item)||!!planLooseItem(actor,PICKUP_ITEM,{kind:'ground-item',groundItemId:id},g));
}
export function looseConsumableChange(actor:Combatant,definition:ActionDefinition,groundItemId:string,step:string,changeId:string,g?:GroundGeometry):StateChange|undefined{
 const tag=looseConsumableTag(definition),entry=g?.unattendedItemLocations?.find(l=>l.item.id===groundItemId);
 if(!tag||!entry||entry.consumed||entry.item.consumableTag!==tag)return;
 const origin={x:actor.x,y:actor.y,zFt:actor.zFt??0};
 const common={id:changeId,type:'equipment.change' as const,entityId:actor.id,source:definition.source};
 const data={kind:'ground-item',groundItemId,name:entry.item.name,origin,activityId:definition.id,consumableTag:tag};
 if(step==='pickup-loose-consumable'){
  const plan=planLooseItem(actor,PICKUP_ITEM,{kind:'ground-item',groundItemId},g);
  if(plan)return {...common,data:{...data,actionId:PICKUP_ITEM,position:plan.selection.position!}};
 }else if(step==='consume-loose-consumable'&&owns(actor,entry.item))return {...common,data:{...data,actionId:CONSUME_LOOSE_ITEM}};
}
function history(state:readonly Combatant[],receipts:readonly Txn[],encounter:CombatEncounterData,lookup:Lookup){
 const tiles=buildTileMap(encounter.terrainTiles??[]),locations=placements(encounter,tiles);
 for(const r of receipts){
  const id=r.request.actionId;
  for(const c of r.changes.filter(c=>c.type===DISCOVER_LOOSE_ITEM)){
   const d=c.data,l=typeof d.groundItemId==='string'&&locations.get(d.groundItemId),actor=state.find(a=>a.id===r.request.actorId);
   const origin=d.origin as PhysicalGroundCell|undefined;
   if(id!==PACK_SEEK||c.source.id!==PACK_SEEK||c.entityId!==r.request.actorId||!l||!l.cell||l.holderId||l.consumed||!actor||!origin||!Number.isSafeInteger(origin.x)||!Number.isSafeInteger(origin.y)||!Number.isFinite(origin.zFt)||origin.x<0||origin.y<0||origin.x>=encounter.gridWidth||origin.y>=encounter.gridHeight||looseItemKnownTo(l,actor.id)||d.dc!==l.item.concealmentDC||d.name!==l.item.name||!same(d.position,l.cell)||!validDiscoveryRoll(d)||!r.events.some(e=>e.type==='check.degree'&&e.actorId===actor.id&&e.actionId===PACK_SEEK&&e.data.secret===true&&e.data.kind==='concealed-object'&&e.data.groundItemId===l.item.id&&e.data.degree===d.degree)||!looseObjectSearchRange({...actor,...origin},l.cell,tiles))throw Error('Invalid concealed item discovery receipt');
   locations.set(l.item.id,{...l,knownTo:[...l.knownTo??[],actor.id]});
  }
  const tag=looseConsumableTag(lookup(id)),activity=!!tag;
  const changes=r.changes.filter(c=>c.type==='equipment.change'&&[PICKUP_ITEM,RELEASE_ITEM,CONSUME_LOOSE_ITEM].includes(c.data.actionId as never));
  if(id!==PICKUP_ITEM&&id!==RELEASE_ITEM&&!activity){if(changes.length)throw Error('Foreign unattended item mutation');continue;}
  if(changes.length>(activity?2:1)||'status' in r&&r.status==='completed'&&changes.length!==(activity?2:1))throw Error('Missing or duplicate unattended item receipt');
  for(const [index,c] of changes.entries()){
   const d=c.data,op=activity?(index===0?PICKUP_ITEM:CONSUME_LOOSE_ITEM):id;
   const location=typeof d.groundItemId==='string'&&locations.get(d.groundItemId),position=physicalGroundCell(d.position,encounter,tiles);
   if(!location||location.consumed||d.name!==location.item.name||d.actionId!==op||!validLooseItemChangeSource(c,lookup)||activity&&(d.activityId!==id||location.item.consumableTag!==tag)||!activity&&d.activityId!==undefined||c.entityId!==r.request.actorId||d.kind!=='ground-item'||r.request.choices?.kind!=='ground-item'||r.request.choices.groundItemId!==location.item.id)throw Error('Invalid unattended item receipt');
   const actor=state.find(a=>a.id===r.request.actorId),origin=d.origin as PhysicalGroundCell|undefined;
   if(!actor||!origin||typeof origin.x!=='number'||typeof origin.y!=='number'||typeof origin.zFt!=='number'||!Number.isSafeInteger(origin.x)||!Number.isSafeInteger(origin.y)||!Number.isFinite(origin.zFt)||origin.x<0||origin.y<0||origin.x>=encounter.gridWidth||origin.y>=encounter.gridHeight)throw Error('Invalid unattended item origin');
   if(op===PICKUP_ITEM){
    if(!position||!looseItemKnownTo(location,actor.id)||!reachable({...actor,...origin},position,tiles)||location.holderId||!same(position,location.cell))throw Error('Unattended item already claimed or moved');
    locations.set(location.item.id,{item:location.item,cell:null,holderId:r.request.actorId});
   }else if(op===RELEASE_ITEM){
    if(!position||location.holderId!==r.request.actorId||!same(origin,position))throw Error('Unattended item release by non-owner');
    locations.set(location.item.id,{item:location.item,cell:position,unconcealed:true});
   }else{
    if(location.holderId!==r.request.actorId)throw Error('Unattended consumable not owned');
    locations.set(location.item.id,{item:location.item,cell:null,consumed:true});
   }
  }
 }
 for(const location of locations.values()){
  const expected=location.holderId;
  if(expected&&!state.some(a=>a.id===expected&&owns(a,location.item)))throw Error('Unattended item holder differs from receipts');
  if(state.some(a=>a.id!==expected&&(a.carriedItems?.some(i=>i.id===linkId(location.item.id))||Object.hasOwn(a.heldItemHands??{},linkId(location.item.id)))))throw Error('Duplicate unattended item ownership');
 }
 assertLooseItemLinks(state,encounter);
 return [...locations.values()];
}
function assertLooseItemLinks(state:readonly Combatant[],encounter:CombatEncounterData){
 const items=placements(encounter,buildTileMap(encounter.terrainTiles??[])),seen=new Set<string>();
 for(const a of state){
  const links=(a.carriedItems??[]).filter(isLooseLink),held=Object.keys(a.heldItemHands??{}).filter(id=>id.startsWith(prefix));
  if(links.some(i=>!items.has(i.id.slice(prefix.length))||!owns(a,items.get(i.id.slice(prefix.length))!.item))||held.length!==links.length||held.some(id=>!links.some(i=>i.id===id)))throw Error('Unknown or unheld encounter item');
  for(const link of links){if(seen.has(link.id))throw Error('Duplicate unattended item ownership');seen.add(link.id);}
  if(links.length&&(!looseHands(a)||Object.values(a.heldItemHands??{}).reduce((n,h)=>n+h,0)+Object.values(looseHands(a)??{}).reduce((n,h)=>n+h,0)+Number(!!a.shieldHeld)+(a.combatGrabHands??0)+lightHandCount(a.conditions)>2))throw Error('Unattended item exceeds available hands');
 }
}
export function projectUnattendedItems(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData,lookup:Lookup=noActivity){
 const locations=history(snapshot.state,snapshot.receipts,encounter,lookup);
 if(snapshot.pending)history(snapshot.pending.workingState,[...snapshot.receipts,snapshot.pending],encounter,lookup);
 return locations;
}
export function validateUnattendedItemHistory(snapshot:RuleSnapshot<Combatant[]>,encounter?:CombatEncounterData,lookup:Lookup=noActivity){
 if(encounter){projectUnattendedItems(snapshot,encounter,lookup);return;}
 if(snapshot.state.some(a=>a.carriedItems?.some(isLooseLink))||snapshot.pending?.workingState.some(a=>a.carriedItems?.some(isLooseLink))||snapshot.receipts.some(r=>r.changes.some(c=>c.type===DISCOVER_LOOSE_ITEM)||r.request.actionId===PICKUP_ITEM||r.request.actionId===RELEASE_ITEM||looseConsumableTag(lookup(r.request.actionId))))throw Error('Unattended items require encounter authority');
}
/** Checkpoint/settlement still validates the ordinary character sheet against
 * its independent authority; loose battlefield objects are NOT sheet loot. */
export function withoutUnattendedItemLinks(state:readonly Combatant[],encounter?:CombatEncounterData):Combatant[]{
 if(encounter)assertLooseItemLinks(state,encounter);
 return state.map(a=>{
  if(!a.carriedItems?.some(isLooseLink))return a;
  if(!encounter)throw Error('Unattended items require encounter authority');
  const carriedItems=a.carriedItems.filter(i=>!isLooseLink(i)),heldItemHands=Object.fromEntries(Object.entries(a.heldItemHands??{}).filter(([id])=>!id.startsWith(prefix)));
  return {...a,carriedItems:carriedItems.length||a.side==='pc'?carriedItems:undefined,heldItemHands:Object.keys(heldItemHands).length||a.side==='pc'?heldItemHands:undefined};
 });
}
export function looseItemGeometry(snapshot:RuleSnapshot<Combatant[]>,g:GroundGeometry,lookup:Lookup=noActivity):GroundGeometry{
 return {...g,unattendedItemLocations:projectUnattendedItems(snapshot,g.encounter,lookup)};
}

export function applyLooseDiscovery(state:readonly Combatant[],change:StateChange,g:Pick<GroundGeometry,'encounter'|'tileMap'>):Combatant[]{
 const actor=state.find(a=>a.id===change.entityId),d=change.data,entry=(g.encounter.unattendedItems??[]).find(i=>i.id===d.groundItemId);
 if(change.source.id!==PACK_SEEK||!actor||!entry||entry.concealmentDC===undefined||d.dc!==entry.concealmentDC||d.name!==entry.name||!same(d.position,{x:entry.x,y:entry.y,zFt:entry.zFt})||!validDiscoveryRoll(d)||!same(d.origin,{x:actor.x,y:actor.y,zFt:actor.zFt??0})||!looseObjectSearchRange(actor,entry,g.tileMap))throw Error('Invalid concealed object discovery');
 // Discovery is observer-specific receipt state, not an item or condition grant.
 return [...state];
}
