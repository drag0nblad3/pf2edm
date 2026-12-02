import type { TraitDispatch,TraitPlan } from './traitInheritance.ts';

/**
 * Integration completeness check, not a second rule registry.
 * The runtime adapter supplies the capabilities it has actually bound to
 * A/C/D/E handlers, with supported subject scope and timing. Mere registration
 * in traitRegistry does not establish execution or allow an automated action.
 */
export type TraitPhase='validation'|'start'|'check'|'effect'|'completion'|'lifecycle';
export interface BoundTraitCapability {
  capability:string;
  scope:TraitDispatch['scope'];
  phase:TraitPhase;
  handlerId:string;
}
export interface TraitBindingIssue {
  code:'unbound-trait-capability'|'duplicate-trait-handler'|'invalid-trait-handler';
  capability:string;
  scope:TraitDispatch['scope'];
  sourceId:string;
  handlerIds:readonly string[];
}
/** A capability may require more than one phase (e.g. state tracking).
 * Each phase is owned by a single handler. Expected phases must be authored
 * explicitly by the integration owner, not inferred from a registration. */
export interface TraitPhaseRequirement {
  capability:string;
  scope:TraitDispatch['scope'];
  phases:readonly TraitPhase[];
}
export function auditTraitBindings(plan:TraitPlan,expected:readonly TraitPhaseRequirement[],bound:readonly BoundTraitCapability[]){
  const issues:TraitBindingIssue[]=[];
  const matches:{request:TraitDispatch;handlers:readonly BoundTraitCapability[]}[]=[];
  for(const request of plan.dispatch){
    const matching=bound.filter(b=>b.capability===request.capability&&b.scope===request.scope);
    const requirements=expected.filter(e=>e.capability===request.capability&&e.scope===request.scope);
    const report=(code:TraitBindingIssue['code'],handlers:readonly BoundTraitCapability[]=[])=>issues.push({
      code,capability:request.capability,scope:request.scope,sourceId:request.sourceId,handlerIds:handlers.map(h=>h.handlerId),
    });
    if(requirements.length!==1||!requirements[0].phases.length||
      new Set(requirements[0].phases).size!==requirements[0].phases.length){
      report('unbound-trait-capability');continue;
    }
    const phases=requirements[0].phases;
    const invalid=matching.filter(b=>!b.handlerId.trim()||!phases.includes(b.phase));
    if(invalid.length)report('invalid-trait-handler',invalid);
    for(const phase of phases){
      const handlers=matching.filter(b=>b.phase===phase);
      if(!handlers.length)report('unbound-trait-capability');
      else if(handlers.length>1)report('duplicate-trait-handler',handlers);
    }
    matches.push({request,handlers:matching});
  }
  return {complete:issues.length===0&&plan.diagnostics.length===0,issues,matches,diagnostics:plan.diagnostics};
}
