import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import {lookupEquipment} from '../../equipmentCompendium';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct} from '../../combatEngine';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {vitalityEffectMode} from '../../spellEffects';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import type {StrikeGeometry} from './atomicStrike';

/** Source definitions compose existing action debit, Manipulate sequence and
 * healing leaf. No item-specific executor or new healing pipeline. */
const rows=[
 {sourceId:'equipment:o1zKhvYUUc1hE2AE',name:"Healer's Gloves",formula:'2d6+7'},
 {sourceId:'equipment:0GOHTXBxs6H6ARBz',name:"Healer's Gloves (Greater)",formula:'4d6+15'},
] as const;
const actionId=(sourceId:string)=>sourceId+':healers-touch';
export const wornDailyDefinitions:ActionDefinition[]=rows.map(row=>{
 const id=actionId(row.sourceId);
 return {id,source:{id:row.sourceId,name:row.name,kind:'item'},automation:'automated',
  traits:{action:[{id:'manipulate'},{id:'healing'},{id:'vitality'}]},
  costs:[{id:id+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
  effects:[manipulateSequenceEffect(id+':touch',['interact']),
   {id:id+':heal',type:'primitive.native-healing',scope:'target',data:{recipient:'recipient',formula:row.formula,magical:true,healingPolarity:'vitality'}}]};
});
export const wornDailyActionIds=wornDailyDefinitions.map(d=>d.id);
const rowFor=(sourceId:string|undefined)=>rows.find(r=>r.sourceId===sourceId);
function reviewed(sourceId:string|undefined){
 const row=rowFor(sourceId),source=sourceId&&lookupEquipment(sourceId);
 return row&&source&&source.n===row.name&&source.type==='equipment'&&source.usage==='worngloves'&&source.t.includes('invested')&&
   source.d.includes("Activate—Healer's Touch A (manipulate)")&&source.d.includes('Frequency once per day')&&source.d.includes('willing, living, adjacent creature')&&
   source.d.includes('@Damage[('+row.formula+')[vitality,healing]')?row:undefined;
}
export function wornDailySource(item:InventoryItemEntry){
 const row=reviewed(item.equipmentSourceId);
 return row&&item.name===row.name&&item.quantity===1&&item.carryState==='worn'&&item.invested&&!item.containerId&&!item.linkedWeaponId&&!item.linkedShield&&!item.linkedConsumableId?row.sourceId:undefined;
}
function link(actor:Combatant,sourceId:string){
 const row=reviewed(sourceId);
 if(!row||actor.side!=='pc'||actor.masterCombatantId)return;
 const items=actor.carriedItems??[],matches=items.filter(i=>i.wornDailySourceId===sourceId&&i.name===row.name&&!i.drawAllowed&&!i.borrowed&&!i.initialContainerId&&!actor.heldItemHands?.[i.id]);
 return matches.length===1&&items.filter(i=>i.id===matches[0].id).length===1?matches[0]:undefined;
}
/** The existing actor daily cooldown ledger is persisted across encounters
 * and reset by committed daily preparations, not encounter construction.
 * Each key identifies a specific physical instance plus its activation. */
const useKey=(id:string,sourceId:string)=>'worn-item:'+JSON.stringify([id,actionId(sourceId)]);
const spentMarker=Number.MAX_SAFE_INTEGER;
export const WORN_DAILY_SPEND='resource.worn-item-daily';
function ready(actor:Combatant,sourceId:string){
 const item=link(actor,sourceId);
 return item&&actor.daily?.actionReadyAt?.[useKey(item.id,sourceId)]===undefined?item:undefined;
}
export function wornDailyHealingEligible(state:readonly Combatant[],originId:string,targetId:string,sourceId:string,g?:StrikeGeometry){
 const a=state.find(c=>c.id===originId),t=state.find(c=>c.id===targetId);
 return !!a&&!!t&&!!link(a,sourceId)&&!cannotAct(a)&&!a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&
  !combatActionRestrictions(a,{id:actionId(sourceId),traits:['manipulate','healing','vitality']}).length&&
  t.side!=='enemy'&&!t.defeated&&!t.mergedFamiliar&&!t.immunities?.includes('healing')&&vitalityEffectMode('vitality',t,true)==='heal'&&
  withinCreatureReach(a,t,5)&&(!g||g.turnOwnerId===a.id&&(a.id===t.id||!checkCreatureLine(a,t,g.tileMap,5,true).blocked));
}
export function wornDailyIssue(state:readonly Combatant[],actorId:string,targetId:string,sourceId:string,g?:StrikeGeometry){
 const a=state.find(c=>c.id===actorId);
 if(!a||!g||!ready(a,sourceId)||!wornDailyHealingEligible(state,actorId,targetId,sourceId,g))return 'Requires an unused invested item and willing living adjacent ally on your turn';
}
export function wornDailyPayment(actor:Combatant,definition:ActionDefinition,transactionId:string):StateChange{
 const item=ready(actor,definition.source.id);
 if(!item||!wornDailyActionIds.includes(definition.id))throw Error('Worn item daily use unavailable');
 return {id:transactionId+':item-daily',type:WORN_DAILY_SPEND,entityId:actor.id,source:definition.source,data:{itemId:item.id,actionId:definition.id,transactionId}};
}
export function applyWornDailySpend(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const a=state.find(c=>c.id===change.entityId),row=reviewed(change.source.id);
 const item=a&&row&&ready(a,row.sourceId);
 if(!a||!row||!item||g?.turnOwnerId!==a.id||change.source.kind!=='item'||change.source.name!==row.name||
  change.data.itemId!==item.id||change.data.actionId!==actionId(row.sourceId)||typeof change.data.transactionId!=='string'||change.id!==change.data.transactionId+':item-daily')throw Error('Unbound worn daily use');
 const actionReadyAt={...a.daily?.actionReadyAt,[useKey(item.id,row.sourceId)]:spentMarker};
 return state.map(c=>c.id===a.id?{...c,daily:{...c.daily,actionReadyAt}}:c);
}
export function wornDailyOptions(actor:Combatant){
 return wornDailyDefinitions.flatMap(d=>{const item=link(actor,d.source.id);return item?[{id:d.id,name:d.source.name,itemId:item.id,ready:!!ready(actor,d.source.id),sourceId:d.source.id}]:[];});
}
export function wornDailyRequest(id:string,actorId:string,targetId:string,activationId:string):ActionRequest{
 return {id,actorId,actionId:activationId,targetIds:[targetId]};
}
