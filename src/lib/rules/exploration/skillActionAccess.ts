import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {isDniFeat} from '../../compendium/contentDni';
import type {NumericModifier} from '../resolution/modifiers';
import type {CharacterSheet,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {projectExplorationTemporarySkill} from '../integration/temporaryMutagenSkills';
import {explorationSkillModifier,ownsEclecticSkill} from './untrainedImprovisation';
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
export type SkillActionOwner={className?:string;skillRanks?:Partial<Record<SkillKey,number>>;skills?:Partial<Record<SkillKey,number|{profRank:number}>>;id?:string;level?:number;feats?:readonly ImportedFeat[];side?:string;ancestry?:string;heritage?:string;playerAncestry?:string;playerHeritage?:string;masterCombatantId?:string};
const ingenuity={feat:'Halfling Ingenuity',sourceId:'feats:jNrpvEqfncdGZPak'};
const halflingLuck={feat:'Halfling Luck',sourceId:'feats:ZbRVqf14RTJJIZXG'};
function ownsHalflingIngenuity(owner:SkillActionOwner):boolean{
 const ancestry=owner.playerAncestry??owner.ancestry,heritage=owner.playerHeritage??owner.heritage??'';
 const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
 return owner.side!=='enemy'&&!owner.masterCombatantId&&!!ancestry&&matchesAncestryFeat(['halfling'],ancestry,heritage)&&
 (ownedFixedAncestrySource(owner.feats??[],owner.level??0,ingenuity,revision)?.level??0)>=5&&
 !!ownedFixedAncestrySource(owner.feats??[],owner.level??0,halflingLuck,revision);
}
const innateUnderstandingId='feats:GhBZU3qjq4JnVKjB';
function ownsInnateUnderstanding(owner:SkillActionOwner):boolean{
 return owner.side!=='enemy'&&!!owner.id&&Number.isSafeInteger(owner.level)&&owner.level!>=1&&owner.level!<=20&&
 !isDniFeat('Innate Understanding',innateUnderstandingId)&&owner.feats?.some(f=>f.category==='Ancestry'&&f.level>=1&&f.level<=owner.level!&&
 (f.sourceLink?f.sourceLink.documentId===innateUnderstandingId&&f.sourceLink.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===innateUnderstandingId):(f.publishedFeatSourceId??f.id)===innateUnderstandingId))===true;
}
/** Only a normally trained action attempted while untrained earns this bonus.
 * The permission never changes actual proficiency or feat eligibility. */
export function trainedActionAccessModifiers(owner:SkillActionOwner,actualRank:number|undefined,requiredRank:number):NumericModifier[]{
 return actualRank===0&&requiredRank===2&&ownsInnateUnderstanding(owner)?[{source:innateUnderstandingId,type:'circumstance',value:2}]:[];
}
export function hasTrainedActionPermission(owner:SkillActionOwner):boolean{
 if(!owner.id||owner.side==='enemy'||!Number.isSafeInteger(owner.level)||owner.level!<1||owner.level!>20)return false;
 return ownsEclecticSkill(owner)||ownsInnateUnderstanding(owner)||ownsHalflingIngenuity(owner)||ownedUntrainedProficiency({...owner,id:owner.id}).grants.some(g=>
  trainedActionPermissionSources.has(g.sourceId)&&g.rootIds.includes(g.sourceId));
}
/** Only use at an action's minimum-rank gate, not feat prerequisites,
 * rank-dependent outcomes or Assurance. */
export function canAttemptSkillAction(owner:SkillActionOwner,actualRank:number|undefined,requiredRank:0|2|4|6|8):boolean{
 if(actualRank===undefined||![0,2,4,6,8].includes(actualRank))return false;
 const occult=owner.skills?.occultism;
 const legendary=(owner.skillRanks?.occultism??(typeof occult==='object'?occult.profRank:undefined))===8;
 return actualRank>=requiredRank||
  (requiredRank===4&&legendary&&ownsEclecticSkill(owner))||
  (actualRank===0&&requiredRank===2&&hasTrainedActionPermission(owner));
}

/** Select eligible practitioners by the same rolled modifier as resolution.
 * Missing skill/rank evidence is not an untrained statistic. */
export function skillActionCandidates(party:readonly CharacterSheet[],skill:SkillKey,requiredRank:0|2|4|6|8):CharacterSheet[]{
 return party.filter(pc=>canAttemptSkillAction(pc,projectExplorationTemporarySkill(pc,skill)?.rank??pc.skills?.[skill]?.profRank,requiredRank))
  .sort((a,b)=>explorationSkillModifier(b,skill)-explorationSkillModifier(a,skill));
}

export {trainedActionPermissionSources};
