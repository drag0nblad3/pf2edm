import {ownedFastHealing} from '../imports/ownedVitalityRuntime';
import {coatingFastHealing} from '../effects/compiledCoatings';
import {undergroundFastHealing} from './burrowMovement';
import {timedConsumableRecurringGrants} from './timedConsumableEffects';
import data from '../../../data/compendium/condition-recurring-healing.json';
import type {Combatant} from '../../../types/pf2e';
import {isNonemptyString,isRecord} from '../core/predicates';
import {isLiving} from '../../spellEffects';
import {settleRecurringHealing,type RecurringHealingGrant} from './combatHealing';

export type RecurringConditionPhase='before-duration'|'after-duration';
export interface RecurringConditionDefinition {
 readonly condition:string;
 readonly familyId:string;
 readonly phase:RecurringConditionPhase;
 readonly eligibility:'living'|'not-void-healing';
 readonly source:'condition-or-recipient'|'present-origin';
}
/** Migration of existing reviewed native condition-backed effects. These
 * are NOT arbitrary raw prose or a second timed-effect store. Keep each
 * condition's original tick order and native HP/family settlement. */
export function parseConditionRecurringHealing(value:unknown):readonly RecurringConditionDefinition[]{
 if(!isRecord(value)||Object.keys(value).length!==2||value.schemaVersion!==1||!Array.isArray(value.entries))throw Error('Invalid recurring condition definitions');
 const keys=new Set<string>(),result:RecurringConditionDefinition[]=[];
 for(const e of value.entries){
  if(!isRecord(e)||Object.keys(e).length!==5||!isNonemptyString(e.condition)||!isNonemptyString(e.familyId)||
   (e.phase!=='before-duration'&&e.phase!=='after-duration')||
   (e.eligibility!=='living'&&e.eligibility!=='not-void-healing')||
   (e.source!=='condition-or-recipient'&&e.source!=='present-origin')||keys.has(e.condition))
   throw Error('Invalid or duplicate recurring condition definition');
  keys.add(e.condition);
  result.push({condition:e.condition,familyId:e.familyId,phase:e.phase,eligibility:e.eligibility,source:e.source});
 }
 return result;
}
const reviewed=parseConditionRecurringHealing(data);
const byCondition=new Map(reviewed.map(e=>[e.condition,e]));
/** Existing conditions contain the active native amount and lifetime.
 * No duration advance, action payment, RNG, or inferred spell identity.
 * The caller supplies the exact starting actor list and boundary phase. */
export function projectConditionRecurringHealing(state:readonly Combatant[],startingIds:readonly string[],phase:RecurringConditionPhase,familyId?:string):RecurringHealingGrant[]{
 const ids=new Set(state.map(c=>c.id)),starting=new Set(startingIds);
 if(ids.size!==state.length)throw Error('Duplicate recurring condition actor');
 const grants:RecurringHealingGrant[]=[];
 for(const actor of state){
  if(actor.defeated||!starting.has(actor.id))continue;
  const underground=actor.burrowDepthFt===5&&undergroundFastHealing(actor);
  if(underground&&phase==='before-duration'&&(familyId===undefined||familyId==='fast-healing'))grants.push({recipientId:actor.id,sourceId:actor.monsterSaveRoot!.parentId,familyId:'fast-healing',amount:underground});
  if(phase==='after-duration'&&(familyId===undefined||familyId==='fast-healing'))for(const g of timedConsumableRecurringGrants(actor.conditions,'fastHealing'))
   grants.push({recipientId:actor.id,sourceId:g.condition.sourceId!,familyId:'fast-healing',amount:g.amount});
  if(phase==='after-duration'&&(familyId===undefined||familyId==='fast-healing'))for(const g of coatingFastHealing(actor.conditions))
   grants.push({recipientId:actor.id,...g,familyId:'fast-healing'});
  const permanent=phase==='after-duration'&&(familyId===undefined||familyId==='fast-healing')?ownedFastHealing(actor):undefined;
  if(permanent)grants.push({recipientId:actor.id,...permanent,familyId:'fast-healing'});
  for(const c of actor.conditions){
   const e=byCondition.get(c.name);
   if(!e||e.phase!==phase||familyId!==undefined&&e.familyId!==familyId||!Number.isSafeInteger(c.value)||c.value!<=0)continue;
   const eligible=e.eligibility==='living'?isLiving(actor):!actor.voidHealing&&!actor.traits?.some(t=>t.toLowerCase()==='undead');
   if(!eligible)continue;
   if(e.source==='present-origin'&&(!c.sourceId||!ids.has(c.sourceId)))continue;
   grants.push({recipientId:actor.id,sourceId:c.sourceId??actor.id,familyId:e.familyId,amount:c.value!});
  }
 }
 return grants;
}
export function settleConditionRecurringHealing(state:Combatant[],startingIds:readonly string[],phase:RecurringConditionPhase,familyId?:string):Combatant[]{
 return settleRecurringHealing(state,startingIds,projectConditionRecurringHealing(state,startingIds,phase,familyId));
}
