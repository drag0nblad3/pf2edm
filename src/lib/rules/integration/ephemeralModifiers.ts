import type {RuleContext,RuleModifier,RuleRollScope} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import type {NumericModifier} from '../resolution/modifiers';

/** The acquisition layer must resolve the exact embedded effect and its owner.
 * These rows are trusted transaction inputs, not ActionRequest choices.
 * Origin/target refer to the root effect's roles, not whoever rolls the die. */
export interface EphemeralModifierOccurrence {
 readonly id:string;
 readonly rootId:string;
 readonly instanceId:string;
 readonly rollId:string;
 readonly originId:string;
 readonly targetId:string;
 readonly recipient:'origin'|'target';
 readonly modifier:RuleModifier;
}
export interface EphemeralModifierProjection {
 readonly modifiers:NumericModifier[];
 readonly appliedIds:string[];
}
function matchesOccurrence(row:EphemeralModifierOccurrence,context:RuleContext,roll:RuleRollScope){
 const instance=context.instance!;
 return row.rootId===instance.rootId&&row.instanceId===instance.id&&row.rollId===roll.id&&
  row.originId===context.actorId&&context.targetIds.includes(row.targetId)&&
  (row.recipient==='origin'?row.originId:row.targetId)===roll.subjectId&&
  (row.recipient==='origin'?row.targetId:row.originId)===roll.opposingId&&
  row.modifier.selector===roll.selector;
}
/** No state writes, effect activation, RNG or recursive grant processing.
 * Incomplete roll context cannot authorize any ephemeral modifier. */
export function projectEphemeralModifiers(context:RuleContext,rows:readonly EphemeralModifierOccurrence[]):EphemeralModifierProjection{
 const modifiers:NumericModifier[]=[],appliedIds:string[]=[];
 const roll=context.roll,instance=context.instance;
 if(!roll||!instance)return {modifiers,appliedIds};
 if(instance.actorId!==context.actorId||instance.actionId!==context.actionId)throw Error('Inconsistent ephemeral action context');
 const seen=new Set<string>();
 for(const row of rows){
  if(!matchesOccurrence(row,context,roll))continue;
  const m=row.modifier;
  if(!row.id||seen.has(row.id)||!m.id||!m.source.id||!Number.isSafeInteger(m.value)||
   !['status','circumstance'].includes(m.type)||!['origin','target'].includes(row.recipient))
   throw Error('Invalid or duplicate ephemeral modifier: '+row.id);
  seen.add(row.id);
  if(!matchesPredicate(m.predicate,context))continue;
  modifiers.push({source:JSON.stringify([row.id,m.source.id,m.id]),type:m.type,value:m.value});
  appliedIds.push(row.id);
 }
 return {modifiers,appliedIds};
}
