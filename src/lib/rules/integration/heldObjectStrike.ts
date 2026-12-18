import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {TransactionReceipt} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {getEffectiveAC} from '../combat/armorClass';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {objectStrikeWeapon,rollObjectStrikeSeries} from './objectStrike';
import {resolveObjectDamage} from '../resolution/objectDurability';
import {bindPublishedObjectStrikeActivity} from './publishedObjectStrikeActivity';
import {carriedObjectDurability,carriedObjectDestroyed} from './carriedObjectDurability';
import {availableHands} from '../../playerEquipmentRules';
import {combatLightsForState} from './wispAbilities';
import {equalJson} from '../core/predicates';

export const HELD_OBJECT_STRIKE='creature:held-object-strike-series';
export const HELD_OBJECT_CHANGE='inventory.held-object-strike-series';
const source={id:HELD_OBJECT_STRIKE,kind:'creature' as const,name:'Wreck'};
export const heldObjectStrikeDefinition:ActionDefinition={id:HELD_OBJECT_STRIKE,source,automation:'automated',traits:{action:[]},costs:[{id:HELD_OBJECT_STRIKE+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:HELD_OBJECT_STRIKE+':object',type:HELD_OBJECT_CHANGE,data:{}}]};
export const heldObjectStrikeRequest=(id:string,actorId:string,holderId:string,itemId:string):ActionRequest=>({id,actorId,actionId:HELD_OBJECT_STRIKE,targetIds:[],choices:{holderId,itemId}});
function plan(state:readonly Combatant[],actor:Combatant|undefined,holderId:unknown,itemId:unknown,g:StrikeGeometry){
 const holder=state.find(c=>c.id===holderId);
 if(!actor||!holder||actor.id===holder.id||actor.defeated||actor.currentHp<=0||holder.defeated||holder.mergedFamiliar||!holder.heldWeaponHands||typeof itemId!=='string'||holder.heldItemHands?.[itemId]!==1||carriedObjectDestroyed(holder,itemId))return;
 const p=bindPublishedObjectStrikeActivity(actor,g.encounter),item=holder.carriedItems?.find(i=>i.id===itemId),o=carriedObjectDurability(item);
 if(!p||!o||item?.equipmentSourceId!==p.heldItemSource||item.initialContainerId&&!holder.unpackedItemIds?.includes(itemId))return;
 const distanceFt=creatureDistanceFt(actor,holder);
 if(checkCreatureLine(actor,holder,g.tileMap,5,true).blocked||p.weaponIds.some(id=>!objectStrikeWeapon(actor,id,distanceFt,g.encounter))||
 getTargetVisibilityState(actor,holder,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones,false,false,g.nowSeconds).flatCheckDC)return;
 return {p,item,o,holder,target:{id:holder.id+':item:'+itemId,sourceId:item.equipmentSourceId,ac:getEffectiveAC(holder,actor,[...state],g.tileMap,{ranged:false}).ac,distanceFt,lineOfEffect:true,criticalImmune:true,precisionImmune:true}};
}
export function chooseHeldObjectStrike(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry|undefined){
 if(!g||actor.actionsRemaining<1||!bindPublishedObjectStrikeActivity(actor,g.encounter))return;
 for(const holder of state)if(holder.side!==actor.side)for(const item of holder.carriedItems??[])if(plan(state,actor,holder.id,item.id,g))return {holderId:holder.id,itemId:item.id};
}
function settle(state:readonly Combatant[],actor:Combatant,holderId:unknown,itemId:unknown,g:StrikeGeometry,roll:DieRoller){
 const p=plan(state,actor,holderId,itemId,g);if(!p)return;
 const rolls:number[]=[];
 const result=rollObjectStrikeSeries(actor,p.p.weaponIds,p.target,g.encounter,s=>{const r=roll(s);rolls.push(r);return r;});
 if(!result)return;
 const damage=resolveObjectDamage(p.o,result.amount);
 return {holderId:p.holder.id,itemId:p.item.id,sourceId:p.item.equipmentSourceId!,sourceAbility:p.p.root+'/item:'+p.p.item,rolls,amount:result.amount,destroyed:damage.destroyed};
}
export function createHeldObjectStrikeHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{const a=state.find(c=>c.id===i.action.context.actorId),f=i.action.context.facts;return g&&a&&g.turnOwnerId===a.id&&plan(state,a,f['object.holderId'],f['object.itemId'],g)?a:undefined;};
 return {type:HELD_OBJECT_CHANGE,validate(state,i){return read(state,i)?[]:[{code:'held-object-unavailable',ruleId:HELD_OBJECT_STRIKE,message:'Requires a reachable, visible, held eligible object'}];},begin(state,i,rng){
  const a=read(state,i),f=i.action.context.facts,d=a&&g&&settle(state,a,f['object.holderId'],f['object.itemId'],g,dieRollerFromRandom(rng));
  if(!d)throw Error('Held object Strike unavailable');
  const change:StateChange={id:i.occurrenceId,type:HELD_OBJECT_CHANGE,entityId:a!.id,source,data:d};
  return {status:'continue',changes:[change],events:[],trace:[]};
 }};
}
export function applyHeldObjectStrikeChange(state:readonly Combatant[],c:StateChange,g:StrikeGeometry|undefined){
 const a=state.find(x=>x.id===c.entityId),rolls=c.data.rolls;let i=0;
 if(!a||!g||g.turnOwnerId!==a.id||!Array.isArray(rolls)||JSON.stringify(c.source)!==JSON.stringify(source))throw Error('Invalid held object Strike receipt');
 const result=settle(state,a,c.data.holderId,c.data.itemId,g,s=>{const v=rolls[i++];if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1||v>s)throw Error('Invalid object Strike die');return v;});
 if(!result||i!==rolls.length||!equalJson(result,c.data))throw Error('Invalid held object Strike settlement');
 if(!result.destroyed)return [...state];
 return state.map(h=>{
  if(h.id!==result.holderId)return h;
  const heldItemHands={...h.heldItemHands};delete heldItemHands[result.itemId];
  const next={...h,heldItemHands,destroyedCarriedItemIds:[...(h.destroyedCarriedItemIds??[]),result.itemId]};
  return {...next,freeHands:availableHands(next)};
 });
}
/** The exact destroyed-item overlay must match the committed object attack
 * receipts. The encounter-start carried item links remain immutable. */
export function heldObjectHistoryIssue(state:readonly Combatant[],receipts:readonly TransactionReceipt[],encounter:CombatEncounterData|undefined){
 const destroyed=new Map<string,string[]>();
 for(const r of receipts){
  const cs=r.changes.filter(c=>c.type===HELD_OBJECT_CHANGE);
  if(r.request.actionId!==HELD_OBJECT_STRIKE&&!cs.length)continue;
  const c=cs[0],a=state.find(x=>x.id===r.request.actorId),p=a&&encounter&&bindPublishedObjectStrikeActivity(a,encounter),holder=state.find(h=>h.id===c?.data.holderId),item=holder?.carriedItems?.find(i=>i.id===c?.data.itemId),o=carriedObjectDurability(item);
  if(r.request.actionId!==HELD_OBJECT_STRIKE||r.status!=='completed'||cs.length!==1||!p||!holder||!item||!o||c.entityId!==a!.id||JSON.stringify(c.source)!==JSON.stringify(source)||c.data.holderId!==r.request.choices?.holderId||c.data.itemId!==r.request.choices?.itemId||c.data.sourceId!==p.heldItemSource||item.equipmentSourceId!==p.heldItemSource||c.data.sourceAbility!==p.root+'/item:'+p.item||typeof c.data.amount!=='number'||!Number.isSafeInteger(c.data.amount)||c.data.amount<0||c.data.destroyed!==resolveObjectDamage(o,c.data.amount).destroyed)return 'Invalid held object Strike history';
  const ids=destroyed.get(holder.id)??[];
  if(ids.includes(item.id))return 'Destroyed held object targeted again';
  if(c.data.destroyed===true)destroyed.set(holder.id,[...ids,item.id]);
 }
 if(state.some(a=>!equalJson(a.destroyedCarriedItemIds??[],destroyed.get(a.id)??[])))return 'Destroyed held object overlay differs from committed history';
}
