import type {Combatant} from '../../../types/pf2e';
import {addOrUpdateCondition,getConditionValue,hasCondition,removeCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';

/** Read the active spell barrier; no physical shield item is required. */
export function magicShieldHardnessFor(actor:Combatant):number|undefined{
 const hardness=getConditionValue(actor,'Magic Shield');
 return hasCondition(actor,'Magic Shield')&&Number.isSafeInteger(hardness)&&hardness>0?hardness:undefined;
}
/** Shared paid response. Trigger authority and event-only hardness settlement
 * belong to the caller. Keep the existing 10-minute recast cooldown. */
export function consumeMagicShieldBlock(actor:Combatant):Combatant|undefined{
 if(magicShieldHardnessFor(actor)===undefined||!combatReactionEligible(actor))return;
 return {...spendCombatReaction(actor),conditions:addOrUpdateCondition(removeCondition(actor.conditions,'Magic Shield'),{name:'Shield Spell Immunity',durationRounds:100})};
}
