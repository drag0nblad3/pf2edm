import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {removeCompiledEffect,type CompiledEffectClockContext} from './compiledEffects';
import {durationActivity} from './durations';

export const GUIDED_INTROSPECTION_SOURCE='spells:R569jdqpNry8m0TJ';

/** Consume the live, source-owned spell on an incoming eligible condition.
 * Existing condition refreshes are excluded: the published trigger is becoming
 * affected, not merely repeating a grant. Unknown Confused durations cannot
 * safely be shortened and remain a manual follow-up. */
export function guidedIntrospectionTreatment(actor:Combatant,conditions:readonly ConditionInstance[],incoming:ConditionInstance,clock?:CompiledEffectClockContext):{actor:Combatant;incoming:ConditionInstance}{
 const state=actor.compiledEffects;
 if(!state||!['Confused','Frightened','Stupefied'].includes(incoming.name)||conditions.some(c=>c.name===incoming.name)||incoming.value===0||incoming.name==='Frightened'&&actor.hasBravery&&(incoming.value??1)<=1)return {actor,incoming};
 const group=state.groups.find(g=>g.sourceId===GUIDED_INTROSPECTION_SOURCE&&!g.auraParent&&durationActivity(g.duration,clock)===true);
 if(!group||!state.modifiers.some(m=>m.groupId===group.id&&m.recipientId===actor.id&&m.source.id===GUIDED_INTROSPECTION_SOURCE&&m.member.id===GUIDED_INTROSPECTION_SOURCE+'/rule:emotion-fear'))return {actor,incoming};
 if(incoming.name==='Confused'&&(!Number.isSafeInteger(incoming.durationRounds)||Number(incoming.durationRounds)<=0))return {actor,incoming};
 const reduced=incoming.name==='Confused'?{...incoming,durationRounds:Math.max(1,Number(incoming.durationRounds)-1)}:{...incoming,value:Math.max(1,(incoming.value??1)-1)};
 const next=removeCompiledEffect(state,group.id,group.ownerId).state;
 return {actor:{...actor,compiledEffects:next.groups.length?next:undefined},incoming:reduced};
}
