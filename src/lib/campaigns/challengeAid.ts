import type {CharacterSheet,Combatant,DegreeOfSuccess,SkillKey} from '../../types/pf2e';
import {aidHelp,aidValue} from '../rules/integration/preparedAid';
import {classFeatAidDegree} from '../rules/combat/classFeatPassives';
import {inheritedActionCheckDegree} from '../rules/imports/inheritedCheckEffects';
import {evaluateCheckDegree,resolveCheck,type DieRoller} from '../rules/resolution/checks';
import type {NumericModifier} from '../rules/resolution/modifiers';
import {canParticipate,challengeModifier,challengePerceptionModifier} from './challengeChecks';

export const AID_DC=15;
type CheckSkill=SkillKey|'perception';
/** The feat readers Aid shares with the battle map take a combatant; these are the parts they read. */
const owner=(pc:CharacterSheet)=>({...pc,side:'pc',sourceCharacterId:pc.id,playerAncestry:pc.ancestry,playerHeritage:pc.heritage}) as unknown as Combatant;
export function challengeAidModifier(aider:CharacterSheet,helped:CharacterSheet,skill:CheckSkill):number{
 const help=aidHelp(owner(aider),owner(helped));
 return skill==='perception'?challengePerceptionModifier(aider,undefined,help):challengeModifier(aider,skill,help,'aid');
}
export interface ChallengeAid {degree:DegreeOfSuccess;natural:number;total:number;/** Circumstance bonus or penalty to the helped check. */modifier:NumericModifier}
/** Aid outside combat: the same DC, feats and bonus as on the battle map. */
export function rollChallengeAid(aider:CharacterSheet,helped:CharacterSheet,skill:CheckSkill,roll:DieRoller):ChallengeAid|undefined{
 if(aider.id===helped.id||!canParticipate(aider)||skill!=='perception'&&!aider.skills?.[skill])return;
 const {natural,total}=resolveCheck({baseModifier:challengeAidModifier(aider,helped,skill),dc:AID_DC},roll),first=evaluateCheckDegree(natural,total,AID_DC);
 const degree=classFeatAidDegree(owner(aider),skill==='perception'?first:inheritedActionCheckDegree(owner(aider),'aid',skill,first).degree);
 const rank=skill==='perception'?aider.sheetDetails?.proficiencies?.perception??2:aider.skills[skill].profRank;
 return {degree,natural,total,modifier:{source:'Aid',type:'circumstance',value:aidValue(owner(aider),degree,rank)}};
}
