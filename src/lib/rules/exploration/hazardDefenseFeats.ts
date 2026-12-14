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
