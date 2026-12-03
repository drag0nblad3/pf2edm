import type { Combatant, SkillKey } from '../../../types/pf2e';
import type { RuleIssue } from '../core/contracts';
import type { ModifierTrace } from '../resolution/modifiers';
import type { RuntimeToggle } from '../core/runtimeRollOptions';
import { projectReviewedRoll, shadowReviewedStatistic, type ReviewedStandaloneRoot, type ReviewedProducerInventory } from '../core/reviewedRollProjection';
import { bindCombatRuntimeContext, type CombatContextInput } from './combatRuntimeContext';
import { collectStampedFeatSources, type ReviewedFeatAcquisition } from './persistedFeatSources';
import { wornSkillBaseline, wornSaveBaseline } from './nativeStatisticBaseline';

/** Receipt from the existing native check handler, never a UI assertion.
 * Include the entire trace, including suppressed and inapplicable candidates. */
export interface NativeCheckObservation {
 readonly rollId:string;
 readonly subjectId:string;
 readonly selector:string;
 readonly total:number;
 readonly trace:readonly ModifierTrace[];
 readonly issues?:readonly RuleIssue[];
}
export interface ReviewedCheckEvidence {
 readonly acquisitions:readonly ReviewedFeatAcquisition[];
 readonly roots:readonly ReviewedStandaloneRoot[];
 readonly producers:readonly ReviewedProducerInventory[];
 readonly toggles:readonly RuntimeToggle[];
}
/** Connect actual subject acquisition state, context, compiler handoff and
 * native statistic decomposition in one read-only operation. Call after
 * native check calculation and before any speculative modification. No
 * alternative check executor and no new live activation. */
export function shadowReviewedCombatCheck(state:readonly Combatant[],input:CombatContextInput,
 observation:NativeCheckObservation,evidence:ReviewedCheckEvidence){
 const fail=(code:string,message:string,issues?:readonly RuleIssue[])=>({ok:false as const,
   issues:issues?.length?issues:[{code,ruleId:input.roll.id,message}]});
 if(observation.rollId!==input.roll.id||observation.subjectId!==input.roll.subjectId||
   observation.selector!==input.roll.selector||!Number.isSafeInteger(observation.total)||!Array.isArray(observation.trace)){
   return fail('native-check-scope-mismatch','Native observation must belong to this exact roll');
 }
 if(observation.issues?.length)return fail('native-check-issues','Native check reported unresolved issues',observation.issues);
 const context=bindCombatRuntimeContext(state,input);
 if(!context.ok)return fail('unbound-combat-context',context.reason);
 const actor=state.find(a=>a.id===input.roll.subjectId)!;
 const acquired=collectStampedFeatSources(actor,evidence.acquisitions);
 if(acquired.issues.length)return fail('unbound-feat-acquisitions','Acquisition evidence failed',acquired.issues);
 const projection=projectReviewedRoll(context.scope,acquired.sources,evidence.roots,evidence.producers,evidence.toggles);
 if(projection.projection.issues.length)return fail('unbound-root-projection','Root projection failed',projection.projection.issues);
 const baseline=input.roll.kind==='save'?wornSaveBaseline(actor,input.roll.selector as keyof Combatant['saves']):
   input.roll.kind==='skill'||input.roll.kind==='perception'?wornSkillBaseline(actor,input.roll.selector as SkillKey|'perception'):
   {kind:'unknown' as const};
 const comparison=shadowReviewedStatistic(baseline,observation.trace.map(t=>t.modifier),observation.total,projection);
 if(!comparison.matchesNative||!comparison.shadow.ok)return fail('native-check-parity','Unknown baseline or shadow reconciliation failed');
 return {ok:true as const,projection,comparison};
}
