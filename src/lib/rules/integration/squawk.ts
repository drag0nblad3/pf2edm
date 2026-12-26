import type {Combatant,DegreeOfSuccess,SkillKey} from '../../../types/pf2e';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import type {DurationClockContext} from '../effects/durations';
import {hasCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {SQUAWK_IMMUNITY,applySourceImmunity,ownsSourceImmunity,sourceImmunityBlocks,sourceImmunityChange} from './combatSourceImmunity';

/** Squawk! (tengu 1): a reaction that turns a critical failure on Deception,
 * Diplomacy or Intimidation against someone who is not a tengu into a failure.
 * Everyone who saw it is immune for 24 hours. */
export const SQUAWK='Squawk!' as const;
/** The prompt that offers it. */
export const SQUAWK_REACTION='reaction:squawk';
// Read when called: combatSourceImmunity.ts may still be loading when this module runs.
const action=()=>({id:SQUAWK_IMMUNITY,traits:['tengu'],reaction:true as const});
const skills:readonly SkillKey[]=['deception','diplomacy','intimidation'];
const isTengu=(c:Combatant)=>!!c.traits?.some(t=>t.trim().toLowerCase()==='tengu')||
 !!c.playerAncestry&&matchesAncestryFeat(['tengu'],c.playerAncestry,c.playerHeritage??'');
export const canSquawk=(actor:Combatant,target:Combatant,skill:SkillKey,degree:DegreeOfSuccess,clock?:DurationClockContext):boolean=>
 degree==='criticalFailure'&&skills.includes(skill)&&ownsSourceImmunity(actor,SQUAWK_IMMUNITY)&&!isTengu(target)&&
 combatReactionEligible(actor,action())&&!sourceImmunityBlocks(target,SQUAWK_IMMUNITY,actor.id,clock);
/** Pays the reaction and leaves the witnesses immune. */
export function settleSquawk(state:readonly Combatant[],actorId:string,targetId:string,id:string,clock:DurationClockContext):Combatant[]{
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!actor||!target||!ownsSourceImmunity(actor,SQUAWK_IMMUNITY)||!combatReactionEligible(actor,action())||sourceImmunityBlocks(target,SQUAWK_IMMUNITY,actorId,clock))throw Error('Squawk! unavailable');
 const witnesses=state.filter(c=>c.id===targetId||c.id!==actorId&&!c.defeated&&c.currentHp>0&&!(hasCondition(c,'Blinded')&&hasCondition(c,'Deafened')));
 return witnesses.reduce<Combatant[]>((next,c)=>applySourceImmunity(next,sourceImmunityChange(id+':'+c.id,{id:SQUAWK_IMMUNITY,kind:'feat',name:SQUAWK},actorId,c.id,clock)),
  state.map(c=>c.id===actorId?spendCombatReaction(c,action()):c));
}
