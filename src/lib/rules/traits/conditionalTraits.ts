import { normalizeTraits, hasTrait } from './traitRegistry.ts';
import type { NormalizedTrait, TraitSet } from './traitRegistry.ts';

export interface ConditionalTraitFacts {
  /** Active actor sanctification, not deity name or the weapon's own alignment. */
  sanctification?: 'holy'|'unholy'|'none';
}
export interface ConditionalTraitResult {
  traits:TraitSet;
  issues:readonly {code:string;message:string}[];
}
/** Resolve only the traits of this explicitly selected mechanical subject.
 * Never mutate imported traits, grant traits to the actor, or propagate all
 * actor traits onto a weapon/effect. Actor-wide Strike sanctification from
 * class features is a separate authored rule element. */
export function conditionalActionTraits(raw:readonly string[],scope:'action'|'spell',facts:ConditionalTraitFacts):ConditionalTraitResult {
  const original=normalizeTraits(raw,scope);
  const issues:ConditionalTraitResult['issues'][number][]=[];
  const active:NormalizedTrait[]=[...original.active];
  const sanctified=hasTrait(original,'sanctified');
  const holy=hasTrait(original,'holy'),unholy=hasTrait(original,'unholy');
  if(holy&&unholy)issues.push({code:'conflicting-sanctification',message:'Holy and unholy traits cannot both apply to this subject'});
  if(sanctified){
    const kind=facts.sanctification;
    if(kind===undefined)issues.push({code:'unresolved-sanctification',message:'Actor sanctification must be known for a sanctified action or spell'});
    else if(kind!=='none'){
      if((kind==='holy'&&unholy)||(kind==='unholy'&&holy))
        issues.push({code:'conflicting-sanctification',message:'Actor sanctification conflicts with an explicit opposing trait'});
      else if(!hasTrait(original,kind)){
        const trait=normalizeTraits([kind],scope).active[0];
        active.push({...trait,impliedBy:'sanctified'});
      }
    }
  }
  return {traits:{...original,active},issues};
}
