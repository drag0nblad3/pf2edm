import type { Combatant } from '../../../types/pf2e';
import type { RuleIssue, RuleSource } from '../core/contracts';
import type { RuntimeSource } from '../core/runtimeOwnership';
import { projectGroupedEffectSource } from './groupedEffectSources';
import { validateLiveCompiledEffects } from './liveCompiledEffects';

export interface ObservedLiveEffect {
  readonly acquisition:RuntimeSource;
  readonly source:RuleSource;
  readonly memberId:string;
  readonly nativeOccurrenceId:string;
  readonly ownership:'native-owned';
}
/** Observe the actual checkpoint-persisted compiled effects. Native live
 * modifier projection remains the sole executor. These rows are for
 * ownership/coverage inventory, never a second numeric contribution. */
export function collectLiveEffectOccurrences(state:readonly Combatant[],recipientId:string):
  {readonly occurrences:readonly ObservedLiveEffect[];readonly issues:readonly RuleIssue[]}{
  const ids=new Set(state.map(a=>a.id));
  const recipient=state.find(a=>a.id===recipientId);
  const fail=(message:string)=>({occurrences:[],issues:[{code:'invalid-live-effect-inventory',ruleId:recipientId,message}]});
  if(ids.size!==state.length||!recipient)return fail('Invalid recipient or actor identity');
  const effects=recipient.compiledEffects;
  if(!effects)return {occurrences:[],issues:[]};
  const issue=validateLiveCompiledEffects(effects,recipientId,ids);
  if(issue)return fail(issue);
  const occurrences:ObservedLiveEffect[]=effects.modifiers.map(m=>{
    const group=effects.groups.find(g=>g.id===m.groupId)!;
    const member=group.members.find(link=>link.occurrenceId===m.id)!;
    return {acquisition:projectGroupedEffectSource(effects.groups,{groupId:group.id,originId:group.ownerId,documentId:group.sourceId,member}),
      source:m.source,memberId:m.member.id,nativeOccurrenceId:m.id,ownership:'native-owned'};
  });
  return {occurrences,issues:[]};
}
