import type {ConditionName} from '../../../types/pf2e';
import type {EffectDefinition} from '../core/contracts';

export const CONDITION_TRANSITION='condition.transition';
/** Registered self-marker transitions use the existing live condition list.
 * This is deliberately distinct from the reviewed compiler's canonical
 * condition operation: these include equipment and other native effect
 * markers that are not printed PF2e conditions. */
type Transition={operation:'apply';name:ConditionName;rounds:number;weapon?:'selected-melee'}|
 {operation:'remove';names:readonly ConditionName[]}|
 {operation:'grant-target';name:ConditionName;rounds:number;recipient:'selected'|'selected-or-origin'|'origin';
  sourceTag:'origin'|'definition'|'selected';exclusive:'replace'|'reject';value:number|'held-shield-protection'};
export function conditionTransition(id:string,policy:Transition):EffectDefinition{
 const data=JSON.parse(JSON.stringify(policy));
 return {id,type:CONDITION_TRANSITION,data};
}
