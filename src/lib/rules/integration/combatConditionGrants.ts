import {reconcileForgedWeapons} from './flashforge';
import {putOffCondition} from '../combat/suppressedEffects';
import {ancestryFrightenedGrantReduction,ownsVigorousHealth} from '../../ancestryCombatPassives';
import {ownsAuraOfCourage} from '../combat/classFeatPassives';
import {compiledSpellEventValue,FRIGHTENED_ACQUISITION_REDUCTION} from '../effects/compiledEffects';
import {guidedIntrospectionTreatment} from '../effects/guidedIntrospection';
import {markCausedConditions,markConditionResponses} from './conditionResponses';
import {reconcileTrance} from './spiritTrance';
import type {Combatant,ConditionInstance,ConditionName} from '../../../types/pf2e';
import {addOrUpdateCondition,removeCondition} from '../combat/conditionState';
import {explicitConditionImmunity} from './creatureImmunity';
import {settleVitalityConditions,settleLinkedVitality} from './dyingState';
import {reconcileCombatTemporaryHp} from './combatTemporaryHp';
import {preserveElapsedRecoveryLocks} from '../effects/elapsedRecoveryLock';
import {applyPreparedConditionTreatment} from '../effects/conditionTreatment';
import {reconcileConditionDependencies,preserveConditionFloors} from './conditionDependencies';

export interface ConditionGrantOrigin {sourceId:string;applicationId:string}
/** Apply list consequences exactly once. Callers that change conditions on
 * a recipient should not reproduce HP-cap or temporary-HP expiration rules. */
export function settleCombatConditionList(actor:Combatant,conditions:Combatant['conditions'],peer?:Combatant,regenerating=false):Combatant{
 return reconcileForgedWeapons(reconcileTrance(actor,reconcileCombatTemporaryHp(settleVitalityConditions(actor,reconcileConditionDependencies(preserveConditionFloors(actor.conditions,preserveElapsedRecoveryLocks(actor.conditions,conditions))),peer,regenerating))));
}
/** Generic recipient grants. The optional origin identifies a specific
 * source application; existing explicit source information takes precedence.
 * Whole-effect trait immunity remains an action-level preflight. */
export function projectCombatConditionGrants(actor:Combatant,grants:readonly ConditionInstance[],origin?:ConditionGrantOrigin,conditions=actor.conditions,nowSeconds?:number,flatCheckRoll?:()=>number):{actor:Combatant;conditions:ConditionInstance[]}{
 if(!grants.length||actor.defeated||actor.mergedFamiliar)return {actor,conditions};
 const before=conditions;
 for(const grant of grants){
   if(explicitConditionImmunity(actor,grant,{nowSeconds}))continue;
   if(grant.name==='Drained'&&flatCheckRoll&&ownsVigorousHealth(actor)&&flatCheckRoll()>=17)continue;
   const owned=origin?{...grant,sourceId:grant.sourceId??origin.sourceId,applicationId:grant.applicationId??origin.applicationId}:grant;
   const reduction=owned.name==='Frightened'?(compiledSpellEventValue(actor.compiledEffects,actor.id,undefined,FRIGHTENED_ACQUISITION_REDUCTION,{nowSeconds})+ancestryFrightenedGrantReduction(actor)):0;
   const reduced=reduction?{...owned,value:Math.max(0,(owned.value??1)-reduction)}:owned;
   if(reduction&&reduced.value===0)continue;
   const waiting=putOffCondition(conditions,reduced);
   if(waiting){conditions=waiting;continue;}
   const treatment=applyPreparedConditionTreatment(conditions,reduced);
   const introspection=guidedIntrospectionTreatment(actor,treatment.conditions,treatment.incoming,{nowSeconds});
   actor=introspection.actor;
   conditions=addOrUpdateCondition(treatment.conditions,introspection.incoming,actor.hasBravery||ownsAuraOfCourage(actor));
 }
 return {actor:markConditionResponses(actor,conditions,before),conditions};
}
/** Shared acquisition goes through this projection. Transactions which already own
 * vitality use the projection directly and commit their own state once. */
export function applyCombatConditionGrants(actor:Combatant,grants:readonly ConditionInstance[],origin?:ConditionGrantOrigin,peer?:Combatant,regenerating=false,nowSeconds?:number,flatCheckRoll?:()=>number):Combatant{
 const projected=projectCombatConditionGrants(actor,grants,origin,actor.conditions,nowSeconds,flatCheckRoll);
 return projected.conditions===projected.actor.conditions?projected.actor:settleCombatConditionList(projected.actor,projected.conditions,peer,regenerating);
}
export function settleCombatConditionGrants(state:readonly Combatant[],targetId:string,grants:readonly ConditionInstance[],origin?:ConditionGrantOrigin,regenerating=false,nowSeconds?:number,flatCheckRoll?:()=>number):Combatant[]{
 const next=settleLinkedVitality(state,targetId,(actor,peer)=>applyCombatConditionGrants(actor,grants,origin,peer,regenerating,nowSeconds,flatCheckRoll));
 return [...markCausedConditions(state,next)];
}
/** A universal condition removal clears every source. Source-specific
 * expiry instead uses the live record's source and application identity. */
export function clearCombatConditions(state:readonly Combatant[],targetId:string,names:readonly ConditionName[]):Combatant[]{
 return settleLinkedVitality(state,targetId,(actor,peer)=>settleCombatConditionList(actor,names.reduce((conditions,name)=>removeCondition(conditions,name),actor.conditions),peer));
}
