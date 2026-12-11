import { fromCoreTraitRefs } from './coreProjection.ts';
import type { CoreTraitSets } from './coreProjection.ts';
import { actionTraitRequirements } from './applicability.ts';
import type { ActionTraitFacts } from './applicability.ts';
import { flourishFrequency } from './traitRegistry.ts';
import type { TraitEdition, TraitSet } from './traitRegistry.ts';

/** Structural subset of Agent A's PR #34. Switch to type imports after merge.
 * This provider is deliberately validation-only: the same core contribution
 * hook is invoked again after costs/start reactions and for individual rolls.
 */
export interface TraitCoreContext<S> {
  readonly source:S;
  readonly traits:CoreTraitSets;
  readonly facts:Readonly<Record<string,unknown>>;
}
type Requirement<S>={id:string;source:S;predicate:{all:readonly []}|{any:readonly []};message:string};
type Issue<S>={code:string;ruleId:string;source:S;message:string};
export interface TraitContributions<S>{
  requirements:readonly Requirement<S>[];
  issues:readonly Issue<S>[];
}
/** Namespaced authoritative facts supplied by D/C/H in ResolverPorts.context.
 * Unprovided or nonboolean facts stay unresolved. No truthy string coercion.
 */
export const TRAIT_FACT_KEYS={
  onOwnTurn:'trait.onOwnTurn', affectedByMAP:'trait.affectedByMAP',
  attackLocked:'trait.attackLocked', hasPanache:'trait.hasPanache',
  finisherRequiresEligibleWeapon:'trait.finisherRequiresEligibleWeapon',
  finisherWeaponEligible:'trait.finisherWeaponEligible',
  canProduceRequiredSound:'trait.canProduceRequiredSound',
  inEncounter:'trait.inEncounter', raging:'trait.raging',
  flourishAvailable:'trait.flourishAvailable', stanceAvailable:'trait.stanceAvailable',
  transcendenceAvailable:'trait.transcendenceAvailable', tacticAvailable:'trait.tacticAvailable', unstableAvailable:'trait.unstableAvailable',
} as const satisfies Record<keyof ActionTraitFacts,string>;
export function actionFactsFromCore(facts:Readonly<Record<string,unknown>>):ActionTraitFacts {
  const values:Partial<Record<keyof ActionTraitFacts,boolean>>={};
  for(const [key,wire] of Object.entries(TRAIT_FACT_KEYS)){
    const v=Object.hasOwn(facts,wire)?facts[wire]:undefined;
    if(typeof v==='boolean') values[key as keyof ActionTraitFacts]=v;
  }
  return values;
}
function invalidTraits<S>(set:TraitSet,source:S):Issue<S>[]{
  return [
    ...set.inputs.filter(t=>t.status!=='recognized').map(t=>({
      code:'trait-'+t.status,ruleId:'trait:'+t.id,source,message:'Unresolved trait '+t.raw+' ('+t.status+')',
    })),
    ...set.conflicts.map(id=>({code:'trait-conflict',ruleId:'trait:'+id,source,message:'Conflicting parameters for '+id})),
  ];
}
export function contributeActionTraits<S>(context:TraitCoreContext<S>,phase:'validation'|'resolution'):TraitContributions<S>{
  if(phase!=='validation')return {requirements:[],issues:[]};
  const set=fromCoreTraitRefs(context.traits.action??[],'action');
  const issues=invalidTraits(set,context.source);
  // Already evaluated against this authoritative snapshot. In A's predicate
  // contract an empty all is true and an empty any is false. Named requirements
  // are routed through the resolver's existing exception precedence, never
  // pre-rejected here. Missing facts fail closed, with a distinct explanation.
  const requirements:Requirement<S>[]=actionTraitRequirements(set,actionFactsFromCore(context.facts)).map(r=>({
    id:r.ruleId,source:context.source,predicate:r.result==='met'?{all:[]}:{any:[]},
    message:r.result==='unresolved'?'Required trait fact unavailable: '+r.reason:r.reason,
  }));
  return {requirements,issues};
}
export interface FlourishScopeFacts{
  actorId:string;
  encounterId:string;
  /** Unique turn occurrence, including when actor acts outside their own turn. */
  turnId:string;
  roundId:string;
}
/** Compatible with D's recordUse(history,key,frequency,timeSeconds). One
 * global per-actor key, never a per-feat key. D owns use records, commit timing
 * and scope generation. No local frequency history is created here.
 */
export function flourishUse(edition:TraitEdition,facts:FlourishScopeFacts){
  const scope=flourishFrequency(edition);
  const scopeId=scope==='turn'?facts.turnId:facts.roundId;
  if(!facts.actorId.trim()||!facts.encounterId.trim()||!scopeId.trim())throw Error('Missing Flourish scope identity');
  return {key:JSON.stringify(['trait:flourish',facts.actorId,facts.encounterId]),
    frequency:{kind:'scope' as const,limit:1,scopeId:JSON.stringify([facts.encounterId,scope,scopeId])}};
}
