import { normalizeTraits, TRAIT_REGISTRY } from './traitRegistry.ts';
import type { NormalizedTrait, TraitParameter, TraitScope, TraitSet } from './traitRegistry.ts';

/**
 * Structural projection of Agent A's TraitRef/TraitDomain contracts (PR #34).
 * Kept standalone until the core branch lands, avoiding a broken import on B.
 * No trait state, permission or exception logic lives here.
 */
export type CoreTraitDomain = 'action'|'weapon'|'spell'|'effect'|'creature';
export interface CoreTraitRef { readonly id:string; readonly parameter?:string|number }
export type CoreTraitSets = Readonly<Partial<Record<CoreTraitDomain,readonly CoreTraitRef[]>>>;
const parameterValue=(p:TraitParameter):string|number=>{
  if(p.kind==='dice') return (p.count===1?'':String(p.count))+'d'+p.sides;
  return p.value;
};
export function toCoreTraitRef(trait:NormalizedTrait):CoreTraitRef {
  if(trait.status!=='recognized') throw Error('Cannot project rejected trait: '+trait.raw);
  return trait.parameter ? {id:trait.id,parameter:parameterValue(trait.parameter)} : {id:trait.id};
}
export function toCoreTraitRefs(set:TraitSet):readonly CoreTraitRef[] {
  if(set.conflicts.length || set.inputs.some(t=>t.status!=='recognized')) {
    throw Error('Trait set requires review before core projection');
  }
  return set.active.map(toCoreTraitRef);
}
export function fromCoreTraitRefs(refs:readonly CoreTraitRef[],domain:CoreTraitDomain):TraitSet {
  return normalizeTraits(refs.map(ref=>{
    if(!ref.id.trim()) throw Error('Empty core trait ID');
    return ref.parameter===undefined?ref.id:ref.id+'-'+String(ref.parameter);
  }),domain);
}

/**
 * Project action traits from a mechanically authored action's source traits.
 * Spell metadata and feat classifications do not become action traits wholesale.
 * Effects must be projected independently from their own authored definitions.
 */
const actionIds=new Set([
  'attack','manipulate','concentrate','move','flourish','press','finisher','rage',
  'stance','bravado','spellshape','metamagic','impulse','overflow','subtle',
  'brandish','auditory','nonlethal',
]);
export function projectActionTraits(raw:readonly string[],sourceScope:'feat'|'spell'|'action') {
  const source=normalizeTraits(raw,sourceScope);
  const selected=source.active.filter(t=>actionIds.has(t.id));
  const action=normalizeTraits(selected.map(t=>t.raw),'action');
  return {action,source};
}
export function recognizedTraitIds(scope:TraitScope):readonly string[] {
  return [...TRAIT_REGISTRY.values()].filter(d=>d.scopes.includes(scope)).map(d=>d.id).sort();
}
