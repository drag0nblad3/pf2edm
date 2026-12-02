import { hasTrait } from './traitRegistry.ts';
import type { TraitSet } from './traitRegistry.ts';

export type IncapacitationSource =
  | { kind:'spell'; effectiveRank:number }
  | { kind:'non-spell'; generatingLevel:number };
export interface IncapacitationContext {
  source:IncapacitationSource;
  targetLevel:number;
  /** Which side made this check; never infer from save versus skill name. */
  checkRole:'target-resisting'|'source-incapacitating'|'unrelated';
}
export type IncapacitationDirective =
  | { status:'not-applicable'; reason:string }
  | { status:'unresolved'; reason:string }
  | { status:'apply'; source:'trait:incapacitation'; shift:1|-1; threshold:number };

/**
 * Trait-specific applicability only. Agent C applies the resulting adjustment
 * to the check degree in its normal ordered resolution. No degree arithmetic,
 * critical promotion, save conversion or roll duplication here.
 */
export function incapacitationDirective(traits:TraitSet,context:IncapacitationContext):IncapacitationDirective {
  if(traits.active.some(t=>t.scope!=='effect'&&t.scope!=='spell'))
    throw Error('Incapacitation needs an explicit spell/effect subject');
  if(traits.conflicts.length||traits.inputs.some(t=>t.status!=='recognized'))
    return {status:'unresolved',reason:'Effect traits require review'};
  if(!hasTrait(traits,'incapacitation')) return {status:'not-applicable',reason:'No incapacitation trait'};
  if(context.checkRole==='unrelated') return {status:'not-applicable',reason:'Check does not resolve incapacitation'};
  const {source,targetLevel}=context;
  const validLevel=(n:number)=>Number.isSafeInteger(n)&&n>=-1;
  if(!validLevel(targetLevel)) return {status:'unresolved',reason:'Missing or invalid target level'};
  if(source.kind==='spell'&&(!Number.isSafeInteger(source.effectiveRank)||source.effectiveRank<1||source.effectiveRank>10))
    return {status:'unresolved',reason:'Effective cast rank is required'};
  if(source.kind==='non-spell'&&!validLevel(source.generatingLevel))
    return {status:'unresolved',reason:'Generating creature, item or hazard level is required'};
  const threshold=source.kind==='spell'?2*source.effectiveRank:source.generatingLevel;
  if(targetLevel<=threshold) return {status:'not-applicable',reason:'Target does not exceed source threshold'};
  return {status:'apply',source:'trait:incapacitation',shift:context.checkRole==='target-resisting'?1:-1,threshold};
}
