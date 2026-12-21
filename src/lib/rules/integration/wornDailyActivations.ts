import type {Combatant,InventoryItemEntry} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import {lookupEquipment} from '../../equipmentCompendium';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct} from '../../combatEngine';
import {withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {vitalityEffectMode} from '../../spellEffects';
import {manipulateSequenceEffect} from './manipulateSequenceDefinitions';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {StrikeGeometry} from './atomicStrike';

/** Source definitions compose existing action debit, Manipulate sequence and
 * healing leaf. No item-specific executor or new healing pipeline. */
const healingRows=[
 {sourceId:'equipment:o1zKhvYUUc1hE2AE',name:"Healer's Gloves",formula:'2d6+7'},
 {sourceId:'equipment:0GOHTXBxs6H6ARBz',name:"Healer's Gloves (Greater)",formula:'4d6+15'},
] as const;
const dashRow={sourceId:'equipment:BKdzb8hu3kZtKH3Z',name:'Bracelet of Dashing',activationName:'Jangling Dash'} as const;
export const MISSILE_DEFLECTION='equipment:eurAnvH8bK0ZctOR';
const bracersRow={sourceId:MISSILE_DEFLECTION,name:'Bracers of Missile Deflection'} as const;
const rows=[...healingRows,dashRow,bracersRow] as const;
const isDash=(sourceId:string)=>sourceId===dashRow.sourceId;
const actionId=(sourceId:string)=>sourceId+(sourceId===MISSILE_DEFLECTION?':deflect-missile':isDash(sourceId)?':jangling-dash':':healers-touch');
export const wornDailyDefinitions:ActionDefinition[]=healingRows.map(row=>{
 const id=actionId(row.sourceId);
 return {id,source:{id:row.sourceId,name:row.name,kind:'item'},automation:'automated',
  traits:{action:[{id:'manipulate'},{id:'healing'},{id:'vitality'}]},
  costs:[{id:id+':action',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},
  effects:[manipulateSequenceEffect(id+':touch',['interact']),
   {id:id+':heal',type:'primitive.native-healing',scope:'target',data:{recipient:'recipient',formula:row.formula,magical:true,healingPolarity:'vitality'}}]};
});
const dashId=actionId(dashRow.sourceId);
wornDailyDefinitions.push({id:dashId,source:{id:dashRow.sourceId,name:dashRow.name,kind:'item',origin:'reviewed-worn-daily:'+dashRow.sourceId},automation:'automated',
 traits:{action:[{id:'concentrate'}]},costs:[{id:dashId+':action',resource:'actions',amount:1}],
 target:{kind:'creature',min:1,max:1},
 effects:[{id:dashId+':speed',type:'primitive.native-timed-modifier',scope:'target',data:{recipient:'recipient',selectors:['land-speed'],value:10,type:'status',rounds:10,effectTrait:null}}]});
export const wornDailyActionIds=wornDailyDefinitions.map(d=>d.id);
const rowFor=(sourceId:string|undefined)=>rows.find(r=>r.sourceId===sourceId);
function reviewed(sourceId:string|undefined){
 const row=rowFor(sourceId),source=sourceId&&lookupEquipment(sourceId);
 if(!row||!source||source.n!==row.name||source.type!=='equipment'||!source.t.includes('invested')||!source.d.includes('Frequency once per day'))return;
 if(row.sourceId===MISSILE_DEFLECTION)return source.usage==='wornbracers'&&source.d.includes('Activate R (manipulate)')&&source.d.includes("A ranged weapon attack hits you but doesn't critically hit")&&source.d.includes("You are aware of the attack and not off-guard")&&source.d.includes('+2 circumstance bonus to AC against the triggering attack')?row:undefined;
 if(!('formula' in row))return source.usage==='worn'&&source.d.includes('Activate—Jangling Dash A (concentrate)')&&source.d.includes('You gain a +10-foot status bonus to Speed for 1 minute.')?row:undefined;
 return source.usage==='worngloves'&&source.d.includes("Activate—Healer's Touch A (manipulate)")&&source.d.includes('Frequency once per day')&&source.d.includes('willing, living, adjacent creature')&&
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
 return healingRows.some(r=>r.sourceId===sourceId)&&!!a&&!!t&&!!link(a,sourceId)&&!cannotAct(a)&&!a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&
  !combatActionRestrictions(a,{id:actionId(sourceId),traits:['manipulate','healing','vitality']}).length&&
  t.side!=='enemy'&&!t.defeated&&!t.mergedFamiliar&&!t.immunities?.includes('healing')&&vitalityEffectMode('vitality',t,true)==='heal'&&
  withinCreatureReach(a,t,5)&&(!g||g.turnOwnerId===a.id&&(a.id===t.id||!checkCreatureLine(a,t,g.tileMap,5,true).blocked));
}
/** Shared admission for reviewed self-only, concentrate-only timed grants. The
 * payment stage checks readiness; the effect stage rechecks the physical link
 * after payment, not the now-spent daily charge. */
export function wornDailyTimedEligible(state:readonly Combatant[],originId:string,targetId:string,sourceId:string,g?:Pick<StrikeGeometry,'turnOwnerId'>){
 const a=state.find(c=>c.id===originId);
 return isDash(sourceId)&&!!a&&targetId===originId&&g?.turnOwnerId===originId&&!!link(a,sourceId)&&!cannotAct(a)&&
  !a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&
  !combatActionRestrictions(a,{id:actionId(sourceId),traits:['concentrate']}).length;
}
export function wornDailyIssue(state:readonly Combatant[],actorId:string,targetId:string,sourceId:string,g?:StrikeGeometry){
 const a=state.find(c=>c.id===actorId);
 if(!a||!g||!ready(a,sourceId))return 'Requires an unused invested item on your turn';
 if(isDash(sourceId)){if(!wornDailyTimedEligible(state,actorId,targetId,sourceId,g))return 'Requires the wearer as target on your turn';}
 else if(!wornDailyHealingEligible(state,actorId,targetId,sourceId,g))return 'Requires a willing living adjacent ally on your turn';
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
 return wornDailyDefinitions.flatMap(d=>{const item=link(actor,d.source.id);return item?[{id:d.id,name:d.source.name,activationName:isDash(d.source.id)?dashRow.activationName:"Healer's Touch",selfOnly:isDash(d.source.id),itemId:item.id,ready:!!ready(actor,d.source.id),sourceId:d.source.id}]:[];});
}
export function wornDailyRequest(id:string,actorId:string,targetId:string,activationId:string):ActionRequest{
 return {id,actorId,actionId:activationId,targetIds:[targetId]};
}

export const MISSILE_DEFLECTION_ACTION='reaction:missile-deflection';
export const WORN_REACTION_SPEND='strike.worn-daily-reaction';
const missileAction={id:MISSILE_DEFLECTION_ACTION,traits:['manipulate']};
export function missileDeflectionReady(actor:Combatant){
 return !!ready(actor,MISSILE_DEFLECTION)&&!actor.defeated&&!cannotAct(actor)&&
  !actor.conditions.some(c=>['Grabbed','Confused','Controlled','Off-Guard'].includes(c.name))&&combatReactionEligible(actor,missileAction);
}
export function missileDeflectionPayment(actor:Combatant,eventId:string):StateChange{
 const item=ready(actor,MISSILE_DEFLECTION);
 if(!item||!missileDeflectionReady(actor))throw Error('Missile deflection unavailable');
 return {id:JSON.stringify([eventId,actor.id,MISSILE_DEFLECTION_ACTION])+':spend',type:WORN_REACTION_SPEND,entityId:actor.id,
  source:{id:MISSILE_DEFLECTION,name:bracersRow.name,kind:'item'},data:{itemId:item.id,eventId}};
}
export function applyWornReactionSpend(state:readonly Combatant[],change:StateChange):Combatant[]{
 const actor=state.find(a=>a.id===change.entityId),d=change.data;
 if(!actor||!missileDeflectionReady(actor)||typeof d.eventId!=='string'||!d.eventId.endsWith(':window:check.degree:reactive-shield')||
  JSON.stringify(missileDeflectionPayment(actor,d.eventId))!==JSON.stringify(change))throw Error('Unbound worn reaction debit');
 const paid=spendCombatReaction(actor,missileAction);
 const actionReadyAt={...actor.daily?.actionReadyAt,[useKey(String(d.itemId),MISSILE_DEFLECTION)]:spentMarker};
 return state.map(a=>a.id===actor.id?{...paid,daily:{...actor.daily,actionReadyAt}}:a);
}


/** Free activations attached to a skill attempt, rather than a separate action.
 * The physical shield slot and the source's actual raised-state requirement
 * authorize one explicitly selected use on an eligible Feint each day. */
const raisedSkillActivationRows=[{
 sourceId:'equipment:IxuDS3POB6EH8TVN',action:'feint',name:'Dazzling Feint',condition:'Dazzled',
 evidence:['Frequency once per day','Trigger You Feint','Requirements You have the glamorous buckler raised','On a successful Feint'],
}] as const;
export function raisedSkillActivation(actor:Combatant,action:string){
 const shield=actor.shield,row=raisedSkillActivationRows.find(r=>r.sourceId===shield?.equipmentSourceId&&r.action===action),source=row&&lookupEquipment(row.sourceId);
 if(!row||!source||source.type!=='shield'||source.n!==shield?.name||actor.shieldHeld!==true||
   shield.currentHp<=(shield.brokenThreshold??Math.floor(shield.maxHp/2))||!actor.conditions.some(c=>c.name==='Shield Raised')||
   !row.evidence.every(e=>source.d.replace(/\s+/g,' ').includes(e))||
   combatActionRestrictions(actor,{id:'activate:'+row.sourceId,traits:['concentrate']}).length)return;
 const key='worn-shield:'+row.sourceId+':'+row.action;
 if(actor.daily?.actionReadyAt?.[key]!==undefined)return;
 return {key,name:row.name,condition:row.condition};
}
