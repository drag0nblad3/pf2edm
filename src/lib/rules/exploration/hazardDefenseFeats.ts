import type {Combatant} from '../../../types/pf2e';
import {ownsLowLevelSource} from './lowLevelSkillFeats';
import {effectiveCombatSkillRank} from '../integration/temporaryMutagenSkills';
import type {NumericModifier} from '../resolution/modifiers';

export const waryDisarmamentSource='feats:RLBYJiGMVkaGL5w9';
/** Only the immediate response to an actual failed Disable a Device by this
 * actor. No ordinary entry, counteract failure, ally, or later routine. */
export function waryDisarmamentModifiers(actor:Combatant,failedDisableActorId:string|undefined):NumericModifier[]{
 return actor.id===failedDisableActorId&&actor.side==='pc'&&(effectiveCombatSkillRank(actor,'thievery')??0)>=4&&ownsLowLevelSource(actor,waryDisarmamentSource,2,'Skill')?
  [{source:waryDisarmamentSource,type:'circumstance',value:2}]:[];
}

export const premonitionOfAvoidanceSource='feats:KYl1rWFOHe0e6VqJ';
/** Premonition of Avoidance: the cleric's reaction triggers as they are about
 * to roll a save against a hazard. Only the player decides to use it. */
export function premonitionOfAvoidance(actor:Combatant):NumericModifier|undefined{
 return actor.side==='pc'&&actor.reactionAvailable&&actor.currentHp>0&&!actor.defeated&&
  !actor.conditions.some(c=>c.name==='Unconscious'||c.name==='Paralyzed'||c.name==='Stunned')&&ownsLowLevelSource(actor,premonitionOfAvoidanceSource,1,'Class')?
  {source:premonitionOfAvoidanceSource,type:'circumstance',value:2}:undefined;
}

export const hazardFinderSource='feats:16MOW7deoOoDwE9z';
/** Hazard Finder (L8 Ranger): +1 circumstance bonus to Perception to find hazards,
 * AC against hazard attacks, and saves against hazard effects; auto-searches for hazards. */
export function ownsHazardFinder(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=8&&ownsLowLevelSource(actor,hazardFinderSource,8,'Class');
}
export function hazardFinderModifiers(actor:Combatant):NumericModifier[]{
 return ownsHazardFinder(actor)?[{source:hazardFinderSource,type:'circumstance',value:1}]:[];
}
