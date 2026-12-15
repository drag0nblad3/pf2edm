import {applyCombatConditionGrants} from './combatConditionGrants';
import type {Combatant} from '../../../types/pf2e';
import {getConditionValue,hasCondition,removeCondition} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';

/** Read the active spell barrier; no physical shield item is required. */
export function magicShieldHardnessFor(actor:Combatant):number|undefined{
 const hardness=getConditionValue(actor,'Magic Shield');
 return hasCondition(actor,'Magic Shield')&&Number.isSafeInteger(hardness)&&hardness>0?hardness:undefined;
}
/** Shared paid response. Trigger authority and event-only hardness settlement
 * belong to the caller. Keep the existing 10-minute recast cooldown. */
export function consumeMagicShieldBlock(actor:Combatant,nowSeconds?:number):Combatant|undefined{
 if(magicShieldHardnessFor(actor)===undefined||!combatReactionEligible(actor))return;
 if(nowSeconds!==undefined&&(!Number.isSafeInteger(nowSeconds)||nowSeconds<0||!Number.isSafeInteger(nowSeconds+600)))throw Error('Invalid Shield cooldown clock');
 const conditions=removeCondition(removeCondition(actor.conditions,'Magic Shield'),'Shield Spell Immunity');
 return applyCombatConditionGrants({...spendCombatReaction(actor),conditions},[{name:'Shield Spell Immunity',...(nowSeconds===undefined?{durationRounds:100}:{expiresAtSeconds:nowSeconds+600})}],undefined,undefined,false,nowSeconds);
}
