import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {CombatCarriedItem} from '../../combatCarriedItems';
import type {StateChange} from '../core/contracts';
import type {RuleSnapshot,TransactionReceipt,PendingTransaction} from '../core/transactions';
import type {GroundGeometry} from './groundMovement';
import {physicalGroundCell,type PhysicalGroundCell} from './physicalGroundInventory';
import {footprintCells,getPf2eDistanceFt3D,getTileElevationFt,buildTileMap,tileKey} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {availableHands} from '../../playerEquipmentRules';
import {lookupEquipment} from '../../equipmentCompendium';
import {lightHandCount} from './illumination';

import {PICKUP_ITEM,RELEASE_ITEM} from './unattendedItemIdentity';
export {PICKUP_ITEM,RELEASE_ITEM} from './unattendedItemIdentity';
/** Encounter-authored loose ordinary objects, not terrain, weapons or loot.
 * Their instances are encounter-scoped until campaign inventory settlement
 * supports acquisition. A source ID identifies the item, not its copy. */
export interface UnattendedItemPlacement extends PhysicalGroundCell{
 id:string;name:string;hands:1|2;equipmentSourceId?:string;
}
export type LooseItemSelection={kind:'ground-item';groundItemId:string;position?:PhysicalGroundCell;origin?:PhysicalGroundCell};
export type LooseItemLocation={item:UnattendedItemPlacement;cell:PhysicalGroundCell|null;holderId?:string};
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
  if(!item.id||item.id.trim()!==item.id||!item.name||!cell||![1,2].includes(item.hands)||map.has(item.id)||
   item.equipmentSourceId!==undefined&&(!item.equipmentSourceId.startsWith('equipment:')||!lookupEquipment(item.equipmentSourceId)))throw Error('Invalid authored unattended item');
  map.set(item.id,{item,cell});
 }
 return map;
}
function reachable(actor:Combatant,cell:PhysicalGroundCell,tiles:Map<string,GridTile>){
 return footprintCells(actor).some(p=>getPf2eDistanceFt3D(p.x,p.y,actor.zFt??0,cell.x,cell.y,cell.zFt)<=5&&!checkLineAndCover(p.x,p.y,cell.x,cell.y,tiles).blocked);
}
function groundReleaseCell(actor:Combatant,g:GroundGeometry){
 const zFt=getTileElevationFt(actor.x,actor.y,g.tileMap);
 const cell={x:actor.x,y:actor.y,zFt};
 return (actor.zFt??0)===zFt&&physicalGroundCell(cell,g.encounter,buildTileMap(g.encounter.terrainTiles??[]))?physicalGroundCell(cell,g.encounter,g.tileMap):undefined;
}
function owns(actor:Combatant,item:UnattendedItemPlacement){
 const links=actor.carriedItems?.filter(i=>i.id===linkId(item.id))??[];
 return links.length===1&&same(links[0],link(item))&&actor.heldItemHands?.[linkId(item.id)]===item.hands;
}
export function planLooseItem(actor:Combatant,id:typeof PICKUP_ITEM|typeof RELEASE_ITEM,requested:LooseItemSelection,g:GroundGeometry|undefined){
 const location=g?.unattendedItemLocations?.find(x=>x.item.id===requested.groundItemId);
 if(!g?.strike||g.strike.turnOwnerId!==actor.id||!location||actor.defeated||actor.masterCombatantId||!actor.heldWeaponHands)return;
 const {item,cell,holderId}=location;
 const origin={x:actor.x,y:actor.y,zFt:actor.zFt??0};
 if(id===PICKUP_ITEM){
  if(holderId||!cell||!physicalGroundCell(cell,g.encounter,g.tileMap)||!reachable(actor,cell,g.tileMap)||!reachable(actor,cell,buildTileMap(g.encounter.terrainTiles??[]))||availableHands(actor)<item.hands||actor.carriedItems?.some(i=>i.id===linkId(item.id)))return;
  return {selection:{kind:'ground-item' as const,groundItemId:item.id,position:cell,origin},name:item.name};
 }
 const position=groundReleaseCell(actor,g);
 if(holderId!==actor.id||!owns(actor,item)||!position)return;
 return {selection:{kind:'ground-item' as const,groundItemId:item.id,position,origin},name:item.name};
}
/** Mutate the common carried inventory and hands via the equipment action.
 * The same authored placement supplies the copy's identity on every pickup. */
export function applyLooseItemChange(actor:Combatant,change:StateChange,g:Pick<GroundGeometry,'encounter'|'tileMap'>):Combatant{
 const d=change.data,items=placements(g.encounter,buildTileMap(g.encounter.terrainTiles??[])),entry=typeof d.groundItemId==='string'&&items.get(d.groundItemId);
 const position=physicalGroundCell(d.position,g.encounter,g.tileMap);
 if(!entry||!position||!same(d.origin,{x:actor.x,y:actor.y,zFt:actor.zFt??0})||change.type!=='equipment.change'||change.entityId!==actor.id||change.source.id!==d.actionId||d.kind!=='ground-item'||d.name!==entry.item.name||!actor.heldWeaponHands)throw Error('Invalid unattended item change');
 const item=entry.item,key=linkId(item.id),heldItemHands={...actor.heldItemHands};
 let carriedItems=actor.carriedItems??[];
 if(d.actionId===PICKUP_ITEM){
  if(availableHands(actor)<item.hands||carriedItems.some(i=>i.id===key)||!reachable(actor,position,g.tileMap))throw Error('Unattended item is unreachable or hands unavailable');
  carriedItems=[...carriedItems,link(item)];heldItemHands[key]=item.hands;
 }else if(d.actionId===RELEASE_ITEM){
  if(!owns(actor,item)||actor.x!==position.x||actor.y!==position.y||(actor.zFt??0)!==position.zFt)throw Error('Unattended item release is unavailable');
  carriedItems=carriedItems.filter(i=>i.id!==key);delete heldItemHands[key];
 }else throw Error('Invalid unattended item operation');
 // NPCs without any ordinary inventory do not acquire an empty sheet link.
 const updated={...actor,carriedItems:carriedItems.length||actor.side==='pc'?carriedItems:undefined,heldItemHands:Object.keys(heldItemHands).length||actor.side==='pc'?heldItemHands:undefined};
 return {...updated,freeHands:availableHands(updated)};
}
type Txn=TransactionReceipt|PendingTransaction<Combatant[]>;
function history(state:readonly Combatant[],receipts:readonly Txn[],encounter:CombatEncounterData){
 const tiles=buildTileMap(encounter.terrainTiles??[]),locations=placements(encounter,tiles);
 for(const r of receipts){
  const id=r.request.actionId;
  const changes=r.changes.filter(c=>c.type==='equipment.change'&&(c.data.actionId===PICKUP_ITEM||c.data.actionId===RELEASE_ITEM));
  if(id!==PICKUP_ITEM&&id!==RELEASE_ITEM){if(changes.length)throw Error('Foreign unattended item mutation');continue;}
  if(changes.length>1||'status' in r&&r.status==='completed'&&changes.length!==1)throw Error('Missing or duplicate unattended item receipt');
  if(!changes.length)continue;
  const c=changes[0],d=c.data,location=typeof d.groundItemId==='string'&&locations.get(d.groundItemId),position=physicalGroundCell(d.position,encounter,tiles);
  if(!location||!position||d.name!==location.item.name||d.actionId!==id||c.source.id!==id||c.entityId!==r.request.actorId||d.kind!=='ground-item'||r.request.choices?.kind!=='ground-item'||r.request.choices.groundItemId!==location.item.id)throw Error('Invalid unattended item receipt');
  const actor=state.find(a=>a.id===r.request.actorId);
  const origin=d.origin as PhysicalGroundCell|undefined;
  if(!actor||!origin||typeof origin.x!=='number'||typeof origin.y!=='number'||typeof origin.zFt!=='number'||!Number.isSafeInteger(origin.x)||!Number.isSafeInteger(origin.y)||!Number.isFinite(origin.zFt)||origin.x<0||origin.y<0||origin.x>=encounter.gridWidth||origin.y>=encounter.gridHeight)throw Error('Invalid unattended item origin');
  if(id===PICKUP_ITEM){
   if(!reachable({...actor,...origin},position,tiles)||location.holderId||!same(position,location.cell))throw Error('Unattended item already claimed or moved');
   locations.set(location.item.id,{item:location.item,cell:null,holderId:r.request.actorId});
  }else{
   if(location.holderId!==r.request.actorId||!same(origin,position))throw Error('Unattended item release by non-owner');
   locations.set(location.item.id,{item:location.item,cell:position});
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
  if(links.length&&(!a.heldWeaponHands||Object.values(a.heldItemHands??{}).reduce((n,h)=>n+h,0)+Object.values(a.heldWeaponHands).reduce((n,h)=>n+h,0)+Number(!!a.shieldHeld)+(a.combatGrabHands??0)+lightHandCount(a.conditions)>2))throw Error('Unattended item exceeds available hands');
 }
}
export function projectUnattendedItems(snapshot:RuleSnapshot<Combatant[]>,encounter:CombatEncounterData){
 const locations=history(snapshot.state,snapshot.receipts,encounter);
 if(snapshot.pending)history(snapshot.pending.workingState,[...snapshot.receipts,snapshot.pending],encounter);
 return locations;
}
export function validateUnattendedItemHistory(snapshot:RuleSnapshot<Combatant[]>,encounter?:CombatEncounterData){
 if(encounter){projectUnattendedItems(snapshot,encounter);return;}
 if(snapshot.state.some(a=>a.carriedItems?.some(isLooseLink))||snapshot.pending?.workingState.some(a=>a.carriedItems?.some(isLooseLink))||snapshot.receipts.some(r=>r.request.actionId===PICKUP_ITEM||r.request.actionId===RELEASE_ITEM))throw Error('Unattended items require encounter authority');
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
export function looseItemGeometry(snapshot:RuleSnapshot<Combatant[]>,g:GroundGeometry):GroundGeometry{
 return {...g,unattendedItemLocations:projectUnattendedItems(snapshot,g.encounter)};
}
