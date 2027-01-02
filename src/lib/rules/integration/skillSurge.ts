import type {Combatant,ConditionInstance} from '../../../types/pf2e';
import {canConcentrateWhileRaging} from '../../playerBarbarianRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {untrainedIn} from './temporaryMutagenSkills';
import {cannotAct,hasCondition} from '../combat/conditionState';
import type {AbilityClock} from './abilityResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** Reactions to attempting a skill check, once an hour: +2 status to it. Incredible
 * Improvisation is free, once a day: +4 circumstance to a check in an untrained skill. The
 * player presses the button before the check, like Guidance. */
export const NANITE_SURGE='feats:JS24EjgLYcHB9E3T';
export const COMMUNITY_KNOWLEDGE='feats:d8SK0BQmTZiJ0VT7';
export const INCREDIBLE_IMPROVISATION='feats:lHcDb9oXUdFupRdi';
interface Surge {name:string;traits:readonly string[];glows?:true;/** Free, once a day, and only for untrained skills. */untrained?:true}
const SURGES={
 [NANITE_SURGE]:{name:'Nanite Surge',traits:['android','concentrate'],glows:true},
 [COMMUNITY_KNOWLEDGE]:{name:'Community Knowledge',traits:['concentrate','kashrishi','occult']},
 [INCREDIBLE_IMPROVISATION]:{name:'Incredible Improvisation',traits:['human'],untrained:true},
} as const satisfies Record<string,Surge>;
export type SkillSurgeId=keyof typeof SURGES;
const HOUR=3600;
const row=(id:SkillSurgeId):Surge=>SURGES[id];
const action=(id:SkillSurgeId)=>({id,traits:[...SURGES[id].traits],reaction:true as const});
export const surgeDetail=(id:SkillSurgeId)=>row(id).untrained?'Your next check this turn with a skill you are untrained in gains a +4 circumstance bonus':'Your next skill check this turn gains a +2 status bonus';
function improvisationIssue(actor:Combatant,id:SkillSurgeId):string|undefined{
 return cannotAct(actor)?'You cannot act':hasCondition(actor,'Brilliant Improvisation')?'Your next untrained check already has this bonus':
  actor.daily?.classFeatureDailyUses?.includes(id)?SURGES[id].name+' is already used today':
  !Object.keys(actor.skills??{}).some(skill=>untrainedIn(actor,skill))?'You are trained in every skill':undefined;
}
export function skillSurgeIssue(actor:Combatant,id:SkillSurgeId,clock:AbilityClock):string|undefined{
 const {name,traits}=row(id);
 return !ownsPublishedFeat(actor,id,['Ancestry'])?name+' is not acquired':row(id).untrained?improvisationIssue(actor,id):
  !combatReactionEligible(actor,action(id))||!canConcentrateWhileRaging(actor,[...traits],id)?name+' needs your reaction':
  hasCondition(actor,'Skill Surge')?'Your next skill check already has this bonus':
  !timedActionReady(actor,id,clock,HOUR)?name+' can be used once per hour':undefined;
}
export function spendSkillSurge(actor:Combatant,id:SkillSurgeId,clock:AbilityClock):Combatant{
 const issue=skillSurgeIssue(actor,id,clock);
 if(issue)throw Error(issue);
 if(row(id).untrained)return {...actor,daily:{...actor.daily,classFeatureDailyUses:[...actor.daily?.classFeatureDailyUses??[],id]},
  conditions:[...actor.conditions,{name:'Brilliant Improvisation',value:4,sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:'end'}]};
 const paid=spendTimedAction(spendCombatReaction(actor,action(id)),id,clock,HOUR);
 const given:ConditionInstance[]=[{name:'Skill Surge',value:2,sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:'end'},
  ...(row(id).glows?[{name:'Nanite Glow' as const,sourceId:actor.id,durationRounds:1,expiresOnId:actor.id,expiresAt:'start' as const}]:[])];
 return {...paid,conditions:[...paid.conditions.filter(c=>c.name!=='Nanite Glow'),...given]};
}
/** Incredible Improvisation, on an actual check in a skill the owner is untrained in. */
export const improvisedModifiers=(actor:Combatant,skill:string)=>untrainedIn(actor,skill)?actor.conditions.filter(c=>c.name==='Brilliant Improvisation').map(c=>({source:INCREDIBLE_IMPROVISATION,type:'circumstance' as const,value:c.value??0})):[];
