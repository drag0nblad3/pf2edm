import {spendItemUse} from '../resolution/itemUses';
import type {Combatant,CombatEncounterData,ConsumableItem,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleIssue,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {PreparedAction} from '../core/actionResolver';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import type {MovementPath} from './movementWindows';
import {lookupEquipment} from '../../equipmentCompendium';
import {REVIEWED_OBJECT_ITEMS,objectItemReview} from '../../compendium/reviewedObjectItems';
export {REVIEWED_OBJECT_ITEMS,objectItemReview};
import {availableHands} from '../../playerEquipmentRules';
import {combatActionRestrictions} from './combatConditionProjection';
import {getPf2eDistanceFt,getTileElevationFt,occupiedSquareKeys,tileKey} from '../combat/gridGeometry';
import {cannotAct} from '../combat/conditionState';

export const LADDER_MINIATURE_ID=REVIEWED_OBJECT_ITEMS[0].sourceId;
export const ACTIVATE_OBJECT_ITEM='item:transform-into-object';
export const OBJECT_TERRAIN_CHANGE='battlefield.place-object';
/** Player Core Climb, Sample Climb Tasks: a ladder is an untrained task, so
 * its simple DC (GM Core) is 10 rather than the trained default of 15. */
export const LADDER_CLIMB_DC=10;
const source={id:ACTIVATE_OBJECT_ITEM,kind:'item' as const,name:'Activate (transform into object)'};
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v);

/** The pregen supply instance of a reviewed object item, by exact name. */
export function objectItemSupply(name:string,id:string,quantity:number):ConsumableItem|null{
 const r=REVIEWED_OBJECT_ITEMS.find(x=>x.name===name),s=r&&objectItemReview(r.sourceId)&&lookupEquipment(r.sourceId);
 return s?{id,name:s.n,category:'other',quantity,usedThisSession:0,equipmentSourceId:s.id,itemLevel:s.l,traits:[...s.t],
  effectNote:'Activate (1 action, manipulate): '+r!.becomes.replace(/^transforms/,'Transforms')+' Placed in an adjacent square.'}:null;
}
const ownedObjectItem=(item:ConsumableItem|undefined)=>{const r=objectItemReview(item?.equipmentSourceId);return r&&item!.name===r.name&&item!.category==='other'?r:undefined;};

/** The one owned unspent reviewed object item, held in a hand. */
export function heldObjectItem(actor:Combatant,itemId:string){
 const items=(actor.consumables??[]).filter(i=>i.id===itemId),item=items.length===1?items[0]:undefined,review=ownedObjectItem(item);
 if(!review||!integer(item!.quantity)||!integer(item!.usedThisSession)||item!.usedThisSession<0||item!.quantity<=item!.usedThisSession)return;
 const links=actor.carriedItems?.filter(i=>i.consumableId===itemId)??[];
 const link=links.length===1?links[0]:undefined;
 return link&&link.hands===1&&actor.heldItemHands?.[link.id]===1?{item:item!,link,review}:undefined;
}
export type ObjectPlacement={itemId:string;x:number;y:number};
export function readObjectPlacement(d:Readonly<Record<string,unknown>>|undefined):ObjectPlacement|undefined{
 return d&&typeof d.itemId==='string'&&integer(d.x)&&integer(d.y)?{itemId:d.itemId,x:d.x,y:d.y}:undefined;
}
/** An unoccupied, adjacent, open ground square at the activator's level,
 * with no other object or hazard. Anything else fails closed. */
export function objectSquareIssue(encounter:CombatEncounterData,tileMap:Map<string,GridTile>,state:readonly Combatant[],actor:Combatant,x:number,y:number){
 if(x<0||y<0||x>=encounter.gridWidth||y>=encounter.gridHeight||getPf2eDistanceFt(actor.x,actor.y,x,y)!==5)return 'Object square must be adjacent';
 const tile=tileMap.get(tileKey(x,y)),ground=getTileElevationFt(actor.x,actor.y,tileMap);
 if(tile&&(!['open','difficult'].includes(tile.terrain)||tile.objectKind||tile.hazardKind||tile.hazardDamage)||getTileElevationFt(x,y,tileMap)!==ground||actor.zFt!==ground)return 'Object square must be clear ground at your level';
 if(state.some(c=>!c.defeated&&occupiedSquareKeys(c).includes(tileKey(x,y))))return 'Object square is occupied';
}
export function planObjectItem(actor:Combatant|undefined,state:readonly Combatant[],g:StrikeGeometry,p:ObjectPlacement){
 if(!actor||actor.side!=='pc'||g.turnOwnerId!==actor.id||actor.defeated||cannotAct(actor)||actor.mountedOnId)return 'Actor cannot activate items now';
 if(combatActionRestrictions(actor,{id:ACTIVATE_OBJECT_ITEM,traits:['manipulate']}).length)return 'Manipulate actions are restricted';
 if(!heldObjectItem(actor,p.itemId))return 'Hold an unspent reviewed object item';
 return objectSquareIssue(g.encounter,g.tileMap,state,actor,p.x,p.y);
}
function placementFor(action:PreparedAction){
 const f=action.context.facts;
 return readObjectPlacement({itemId:f['object.itemId'],x:f['object.x'],y:f['object.y']});
}
export function objectItemReady(state:readonly Combatant[],action:PreparedAction,g:StrikeGeometry){
 const p=placementFor(action);
 return !!p&&!planObjectItem(state.find(c=>c.id===action.context.actorId),state,g,p);
}
export const objectItemDefinition:ActionDefinition={id:ACTIVATE_OBJECT_ITEM,source,automation:'automated',traits:{action:[{id:'manipulate'}]},
 costs:[{id:ACTIVATE_OBJECT_ITEM+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:ACTIVATE_OBJECT_ITEM+':effect',type:ACTIVATE_OBJECT_ITEM,data:{}}]};
export function objectItemRequest(id:string,actorId:string,p:ObjectPlacement):ActionRequest{return {id,actorId,actionId:ACTIVATE_OBJECT_ITEM,targetIds:[],choices:{...p}};}
export function objectItemFacts(choices:Readonly<Record<string,unknown>>|undefined,facts:Record<string,unknown>){
 const p=readObjectPlacement(choices);
 if(p){facts['object.itemId']=p.itemId;facts['object.x']=p.x;facts['object.y']=p.y;}
}
export function createObjectItemHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 return {type:ACTIVATE_OBJECT_ITEM,
  validate(state,i):RuleIssue[]{
   const p=placementFor(i.action),issue=p?planObjectItem(state.find(c=>c.id===i.action.context.actorId),state,g,p):'Choose a held miniature and an adjacent square';
   return issue?[{code:'object-item-unavailable',ruleId:ACTIVATE_OBJECT_ITEM,message:issue,source}]:[];
  },
  begin(state,i){
   const p=placementFor(i.action),actorId=i.action.context.actorId,actor=state.find(c=>c.id===actorId);
   const held=actor&&p&&heldObjectItem(actor,p.itemId);
   if(!p||!held||planObjectItem(actor,state,g,p))throw Error('Object item activation unavailable');
   const ground=getTileElevationFt(p.x,p.y,g.tileMap);
   return {status:'continue',changes:[{id:i.occurrenceId+':object',type:OBJECT_TERRAIN_CHANGE,entityId:actorId,source,data:{...p,originX:actor!.x,originY:actor!.y,baseFt:ground,sourceId:held.review.sourceId}}],events:[],
    trace:[{phase:'effect',ruleId:ACTIVATE_OBJECT_ITEM,outcome:'applied',detail:'Item becomes '+held.review.label+' at '+p.x+','+p.y,source}]};
  }};
}
function validateObjectChange(change:StateChange){
 const d=change.data,p=readObjectPlacement(d);
 if(change.type!==OBJECT_TERRAIN_CHANGE||change.source.id!==ACTIVATE_OBJECT_ITEM||!p||!integer(d.originX)||!integer(d.originY)||!integer(d.baseFt)&&typeof d.baseFt!=='number'||
  getPf2eDistanceFt(d.originX,d.originY,p.x,p.y)!==5)throw Error('Malformed object change');
 return p;
}
/** Spend the miniature and free its hand; the terrain is projected from the
 * committed receipt, like every other battlefield object. */
export function applyObjectItemChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const p=validateObjectChange(change);
 const actor=state.find(c=>c.id===change.entityId),held=actor&&heldObjectItem(actor,p.itemId);
 if(!actor||!held||actor.x!==change.data.originX||actor.y!==change.data.originY)throw Error('Invalid object item activator');
 return state.map(c=>{
  if(c.id!==actor.id)return c;
  const heldItemHands={...c.heldItemHands};delete heldItemHands[held.link.id];
  const next={...c,consumables:spendItemUse(c,p.itemId).consumables,heldItemHands};
  return {...next,freeHands:availableHands(next)};
 });
}
export const isObjectItemReceipt=(r:TransactionReceipt)=>r.request.actionId===ACTIVATE_OBJECT_ITEM||r.changes.some(c=>c.type===OBJECT_TERRAIN_CHANGE);
/** Replay one committed activation onto the projected map. */
export function projectObjectItemReceipt(encounter:CombatEncounterData,tiles:Map<string,GridTile>,r:TransactionReceipt,actors:readonly Combatant[]){
 const changes=r.changes.filter(c=>c.type===OBJECT_TERRAIN_CHANGE);
 if(r.request.actionId!==ACTIVATE_OBJECT_ITEM||r.status!=='completed'&&!changes.length)return tiles;
 if(r.status!=='completed'||changes.length!==1)throw Error('Invalid committed object item receipt');
 const c=changes[0],p=validateObjectChange(c),req=readObjectPlacement(r.request.choices),actor=actors.find(a=>a.id===r.request.actorId);
 if(!actor||actor.side!=='pc'||c.entityId!==actor.id||!req||req.itemId!==p.itemId||req.x!==p.x||req.y!==p.y)throw Error('Foreign object item receipt');
 if(p.x<0||p.y<0||p.x>=encounter.gridWidth||p.y>=encounter.gridHeight)throw Error('Object outside the map');
 const key=tileKey(p.x,p.y),tile=tiles.get(key);
 if(tile&&(!['open','difficult'].includes(tile.terrain)||tile.objectKind||tile.hazardKind)||getTileElevationFt(p.x,p.y,tiles)!==c.data.baseFt)throw Error('Object square no longer clear');
 const after=new Map(tiles);
 const review=REVIEWED_OBJECT_ITEMS.find(x=>x.sourceId===c.data.sourceId);
 if(!review)throw Error('Unreviewed object item receipt');
 after.set(key,{...(tile??{x:p.x,y:p.y,terrain:'open'}),objectKind:review.objectKind,label:review.label});
 return after;
}
const ladderHeight=(t:GridTile)=>REVIEWED_OBJECT_ITEMS.find(r=>r.objectKind==='ladder'&&r.label===t.label)?.heightFt??0;
/** A climb uses the ladder only when every square of the climb is the ladder
 * or next to it, starts or ends on it, and stays within its 20-foot reach. */
export function ladderClimbDc(path:MovementPath,tileMap:Map<string,GridTile>|undefined){
 if(!tileMap||path.kind==='jump'||path.points.length<2)return;
 const ladders=[path.points[0],path.points[path.points.length-1]].map(p=>tileMap.get(tileKey(p.x,p.y))).filter(t=>t?.objectKind==='ladder');
 return ladders.some(l=>path.points.every(p=>getPf2eDistanceFt(p.x,p.y,l!.x,l!.y)<=5&&Math.abs(getTileElevationFt(p.x,p.y,tileMap)-(l!.elevationFt??0))<=ladderHeight(l!)))?LADDER_CLIMB_DC:undefined;
}
