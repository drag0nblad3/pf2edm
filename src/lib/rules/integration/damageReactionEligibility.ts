import type {Combatant} from '../../../types/pf2e';
import {hasCondition} from '../combat/conditionState';
import {magicShieldHardnessFor} from './magicShieldBlock';
import {combatReactionEligible} from './combatReactionDebit';
import {phaseFamiliarCandidate} from './witchHexEffects';

export type DamageReactionCandidate =
 | {kind:'phase-familiar';reactorId:string}
 | {kind:'magic-shield-block';reactorId:string};

/** Common eligibility for non-Strike damage events, also used by native
 * preflight. Phase Familiar precedes Magic Shield as in the compatibility
 * board. Strike-specific targeting and physical Shield Block windows remain
 * with the existing Strike driver. Preview omits amount until dice resolve. */
export function damageReactionCandidate(
 state:readonly Combatant[],targetId:string,magical:boolean,amount?:number
):DamageReactionCandidate|undefined{
 if(amount!==undefined&&!(amount>0))return;
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return;
 const phase=phaseFamiliarCandidate(state,targetId);
 if(phase)return {kind:'phase-familiar',reactorId:phase.caster.id};
 if(magical&&target.side==='pc'&&combatReactionEligible(target)&&magicShieldHardnessFor(target)!==undefined)
  return {kind:'magic-shield-block',reactorId:target.id};
}

/** A hostile spell barrier can enter through imported/manual encounter state.
 * The existing response owner is player-only; never bypass an unresolved
 * hostile response just because other native defensive windows are enabled. */
export function unresolvedDamageReaction(state:readonly Combatant[],targetId:string,magical:boolean,windows:boolean):boolean{
 const target=state.find(c=>c.id===targetId);
 if(target&&magical&&target.side!=='pc'&&!target.defeated&&combatReactionEligible(target)&&hasCondition(target,'Magic Shield'))return true;
 return !windows&&damageReactionCandidate(state,targetId,magical)!==undefined;
}
