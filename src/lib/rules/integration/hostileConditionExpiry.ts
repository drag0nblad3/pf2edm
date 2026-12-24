import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import type {RuleSource,StateChange} from '../core/contracts';
import {settleCombatConditionList} from './combatConditionGrants';
import {settleLinkedVitality} from './dyingState';
import {equalJson,isJson} from '../core/predicates';
import {endsWardOnHolderHostility} from './attackWard';
import {antagonizeEndsOnHostility} from './antagonize';
export const HOSTILE_CONDITION_EXPIRY='strike.hostile-condition-expiry';
const key=(c:ConditionInstance)=>JSON.stringify([c.name,c.sourceId,c.applicationId,c.sourceHostilityExpiry]);
/** Hostility from anyone but the casting itself ends Calm on a creature that only failed its save. */
/** The native action owner establishes that a real hostile action was used.
 * Do not infer hostility from a name, target faction or arbitrary UI choice.
 * Explicit source/recipient policy distinguishes Captivating Charm from the
 * ordinary Fascinated condition. A spell ward (Sanctuary) ends when its own
 * holder uses a hostile action. No unrelated applications are removed. */
export function planHostileConditionExpiry(state:readonly Combatant[],occurrenceId:string,actorId:string,targetIds:readonly string[],source:RuleSource,after=false):StateChange[]{
 if(!occurrenceId||!actorId||!targetIds.length||new Set(targetIds).size!==targetIds.length||new Set(state.map(c=>c.id)).size!==state.length||!state.some(c=>c.id===actorId)||targetIds.some(id=>!state.some(c=>c.id===id)))return [];
 const targets=state.filter(c=>targetIds.includes(c.id));
 return state.flatMap(recipient=>{
  const keys=recipient.conditions.filter(c=>after?recipient.id===actorId&&c.name==='Invisible'&&c.value===1&&!!c.sourceId&&!!c.applicationId:c.name==='Calmed'&&!!c.applicationId&&!c.applicationId.includes(JSON.stringify(occurrenceId))&&recipient.id!==actorId&&targetIds.includes(recipient.id)||c.sourceId===actorId&&!!c.applicationId&&((c.sourceHostilityExpiry==='recipient'||c.sourceHostilityExpiry==='recipient-at-origin-end'||c.sourceHostilityExpiry==='recipient-next-start-save')&&targetIds.includes(recipient.id)||c.sourceHostilityExpiry==='recipient-or-allies'&&targets.some(t=>t.side===recipient.side))||endsWardOnHolderHostility(c,recipient.id,actorId)||antagonizeEndsOnHostility(c,recipient.id,actorId,targetIds)).map(key);
  if(!keys.length)return [];
  return [{id:JSON.stringify([occurrenceId,recipient.id])+':hostile-expiry'+(after?':after':''),type:HOSTILE_CONDITION_EXPIRY,entityId:recipient.id,source,data:{occurrenceId,actorId,targetIds:[...targetIds],keys,...(after?{after:true}:{})}}];
 });
}
/** Save-action owners supply their validated recipients, including resolved
 * area targets. Only opposing-side recipients establish hostility here;
 * friendly or empty-area save effects do not imply an attack. */
export function planHostileSaveActionExpiry(state:readonly Combatant[],occurrenceId:string,actorId:string,recipientIds:readonly string[],source:RuleSource,after=false):StateChange[]{
 const actor=state.find(c=>c.id===actorId);
 if(!actor||new Set(recipientIds).size!==recipientIds.length||recipientIds.some(id=>!state.some(c=>c.id===id)))return [];
 const hostile=recipientIds.filter(id=>state.some(c=>c.id===id&&c.side!==actor.side));
 return planHostileConditionExpiry(state,occurrenceId,actorId,hostile,source,after);
}
export function applyHostileConditionExpiry(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data;
 if(change.type!==HOSTILE_CONDITION_EXPIRY||typeof d.occurrenceId!=='string'||typeof d.actorId!=='string'||!Array.isArray(d.targetIds)||!d.targetIds.every(t=>typeof t==='string')||!Array.isArray(d.keys)||!d.keys.every(k=>typeof k==='string'))throw Error('Invalid hostility expiry receipt');
 const expected=planHostileConditionExpiry(state,d.occurrenceId,d.actorId,d.targetIds as string[],change.source,d.after===true).find(c=>c.entityId===change.entityId);
 if(!expected||expected.id!==change.id||!isJson(expected.data)||!equalJson(expected.data,change.data))throw Error('Unbound hostility expiry');
 const keys=new Set(d.keys);
 return settleLinkedVitality(state,change.entityId,(actor,peer)=>settleCombatConditionList(actor,actor.conditions.flatMap(c=>!keys.has(key(c))?[c]:c.sourceHostilityExpiry==='recipient-at-origin-end'?[{...c,durationRounds:1,expiresOnId:c.sourceId,expiresAt:'end' as const}]:c.sourceHostilityExpiry==='recipient-next-start-save'&&c.compelledApproach?[{...c,compelledApproach:{...c.compelledApproach,retryPending:true as const}}]:[]),peer));
}
