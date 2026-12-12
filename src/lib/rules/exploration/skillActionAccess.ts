import type {CharacterSheet,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {projectExplorationTemporarySkill} from '../integration/temporaryMutagenSkills';
import {explorationSkillModifier} from './untrainedImprovisation';
import {ownedUntrainedProficiency} from '../imports/ownedGrantRuntime';

/** Text-only acquisition permissions from the pinned source archive
 * 7d3884d3ef447afbb4434ec4d0802cceaa615ac7. These two published roots
 * explicitly grant trained-action access in addition to Untrained
 * Improvisation; the granted feat by itself expressly does not.
 * The grant graph validates identity, level, publication and full rules.
 * This is a separate permission, never a proficiency rank increase. */
const trainedActionPermissionSources:ReadonlySet<string>=new Set([
 'feats:KcbSxOPYC5CUqbZQ', // Clever Improviser
 'feats:73JyUrJnH3nOQJM5', // Ceremony of Knowledge
]);
export type SkillActionOwner={id?:string;level?:number;feats?:readonly ImportedFeat[];side?:string};
export function hasTrainedActionPermission(owner:SkillActionOwner):boolean{
 if(!owner.id||owner.side==='enemy'||!Number.isSafeInteger(owner.level)||owner.level!<1||owner.level!>20)return false;
 return ownedUntrainedProficiency({...owner,id:owner.id}).grants.some(g=>
  trainedActionPermissionSources.has(g.sourceId)&&g.rootIds.includes(g.sourceId));
}
/** Only use at an action's minimum-rank gate, not feat prerequisites,
 * rank-dependent outcomes, Assurance, or expert/master/legendary gates. */
export function canAttemptSkillAction(owner:SkillActionOwner,actualRank:number|undefined,requiredRank:0|2|4|6|8):boolean{
 if(actualRank===undefined||![0,2,4,6,8].includes(actualRank))return false;
 return actualRank>=requiredRank||
  (actualRank===0&&requiredRank===2&&hasTrainedActionPermission(owner));
}

/** Select eligible practitioners by the same rolled modifier as resolution.
 * Missing skill/rank evidence is not an untrained statistic. */
export function skillActionCandidates(party:readonly CharacterSheet[],skill:SkillKey,requiredRank:0|2|4|6|8):CharacterSheet[]{
 return party.filter(pc=>canAttemptSkillAction(pc,projectExplorationTemporarySkill(pc,skill)?.rank??pc.skills?.[skill]?.profRank,requiredRank))
  .sort((a,b)=>explorationSkillModifier(b,skill)-explorationSkillModifier(a,skill));
}

export {trainedActionPermissionSources};
