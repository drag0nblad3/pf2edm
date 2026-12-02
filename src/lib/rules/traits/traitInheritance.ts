import { normalizeTraits, traitCapabilities, flourishFrequency } from './traitRegistry.ts';
import type { NormalizedTrait, TraitEdition, TraitOwner, TraitScope, TraitParameter } from './traitRegistry.ts';

/** A binding is an explicitly selected mechanical subject, not an arbitrary tag union.
 * For example, the Strike action, its selected weapon, and a single damage effect
 * have separate bindings. A passive feat's tags are not action tags.
 */
export interface TraitBinding {
  sourceId: string;
  scope: Exclude<TraitScope,'feat'>;
  traits: readonly string[];
}
export interface TraitDispatch {
  capability: string;
  owner: TraitOwner;
  sourceId: string;
  scope: TraitBinding['scope'];
  causes: readonly {trait:string;parameter?:TraitParameter}[];
  frequency?: 'turn'|'round';
}
export interface TraitPlan {
  dispatch: readonly TraitDispatch[];
  diagnostics: readonly {
    sourceId:string; scope:TraitBinding['scope'];
    rejected:readonly NormalizedTrait[]; conflicts:readonly string[];
  }[];
}
/** Produce capability requests only; does not mutate state or evaluate a rule.
 * Group overlapping tags (fear, mental, emotion) into one capability request
 * per subject, but keep distinct targets/effects separate. Callers must assign
 * stable unique IDs to each mechanical subject within a resolution phase.
 * Exception precedence and the action lifecycle remain Agent A's responsibility.
 */
export function planTraitInheritance(bindings:readonly TraitBinding[],edition:TraitEdition):TraitPlan {
  const dispatch:TraitDispatch[]=[];
  const diagnostics:TraitPlan['diagnostics'][number][]=[];
  const seen=new Set<string>();
  for (const binding of bindings) {
    if (!binding.sourceId.trim()) throw Error('Trait source ID is required');
    const bindingKey=JSON.stringify([binding.scope,binding.sourceId]);
    if(seen.has(bindingKey)) throw Error('Duplicate trait subject: '+binding.sourceId);
    seen.add(bindingKey);
    const normalized=normalizeTraits(binding.traits,binding.scope);
    const rejected=normalized.inputs.filter(t=>t.status!=='recognized');
    if(rejected.length||normalized.conflicts.length) diagnostics.push({
      sourceId:binding.sourceId,scope:binding.scope,rejected,conflicts:normalized.conflicts,
    });
    const groups=new Map<string,{owner:TraitOwner;causes:{trait:string;parameter?:TraitParameter}[]}>();
    for(const c of traitCapabilities(normalized)){
      const group=groups.get(c.id)??{owner:c.owner,causes:[]};
      if(group.owner!==c.owner) throw Error('Conflicting owner for trait capability '+c.id);
      group.causes.push({trait:c.trait,parameter:c.parameter});
      groups.set(c.id,group);
    }
    for(const [capability,group] of groups) dispatch.push({
      capability,owner:group.owner,sourceId:binding.sourceId,scope:binding.scope,causes:group.causes,
      ...(capability==='flourish-frequency'?{frequency:flourishFrequency(edition)}:{}),
    });
  }
  return {dispatch,diagnostics};
}
