import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {canConcentrateWhileRaging} from '../../playerBarbarianRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {hasCondition} from '../combat/conditionState';
import type {AbilityClock} from './abilityResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** Reactions to attempting a skill check, once an hour: +2 status to it. The
 * player presses the button before the check, like Guidance. */
export const NANITE_SURGE='feats:JS24EjgLYcHB9E3T';
export const COMMUNITY_KNOWLEDGE='feats:d8SK0BQmTZiJ0VT7';
const SURGES={
 [NANITE_SURGE]:{name:'Nanite Surge',traits:['android','concentrate'],glows:true},
 [COMMUNITY_KNOWLEDGE]:{name:'Community Knowledge',traits:['concentrate','kashrishi','occult'],glows:false},
} as const;
export type SkillSurgeId=keyof typeof SURGES;
const HOUR=3600;
const action=(id:SkillSurgeId)=>({id,traits:[...SURGES[id].traits],reaction:true as const});
export function skillSurgeIssue(actor:Combatant,id:SkillSurgeId,clock:AbilityClock):string|undefined{
 const {name,traits}=SURGES[id];
 return !ownsPublishedFeat(actor,id,['Ancestry'])?name+' is not acquired':
  !combatReactionEligible(actor,action(id))||!canConcentrateWhileRaging(actor,traits,id)?name+' needs your reaction':
  hasCondition(actor,'Skill Surge')?'Your next skill check already has this bonus':
  !timedActionReady(actor,id,clock,HOUR)?name+' can be used once per hour':undefined;
}
export function spendSkillSurge(actor:Combatant,id:SkillSurgeId,clock:AbilityClock):Combatant{
 const issue=skillSurgeIssue(actor,id,clock);
 if(issue)throw Error(issue);
 const paid=spendTimedAction(spendCombatReaction(actor,action(id)),id,clock,HOUR);
 const given:ConditionInstance[]=[{name:'Skill Surge',value:2,sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:'end'},
  ...(SURGES[id].glows?[{name:'Nanite Glow' as const,sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:'start' as const}]:[])];
 return {...paid,conditions:[...paid.conditions.filter(c=>c.name!=='Nanite Glow'),...given]};
}
