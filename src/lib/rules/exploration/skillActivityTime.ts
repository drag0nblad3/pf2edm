import {effectiveExplorationSkillRank} from '../integration/temporaryMutagenSkills';
import type {CharacterSheet,SkillKey} from '../../../types/pf2e';
import {ownsActionSource} from './authoredSkillActions';

export type RankedActivityTime<Minutes extends number=number>={
 source:string;
 skills:readonly SkillKey[];
 minutesByRank:Readonly<Record<2|4|6|8,Minutes>>;
};
type SkillOwner=Pick<CharacterSheet,'level'|'skills'|'feats'>&Partial<Pick<CharacterSheet,'id'|'attributes'|'persistentConditions'>>;
/** Actual trained-or-higher rank with exact source acquisition. */
export function rankedSkillSourceRank(actor:SkillOwner,skill:SkillKey,source:string):2|4|6|8|undefined{
 const rank=effectiveExplorationSkillRank(actor,skill);
 if(rank===undefined||![2,4,6,8].includes(rank)||!ownsActionSource(actor,source))return;
 return rank as 2|4|6|8;
}
/** A distance-based activity settles on whole intervals using the shared
 * six-second game clock. The caller supplies its outcome-dependent rate. */
export function distanceActivityTime(distanceFt:number,feetPerInterval:number,intervalTicks:number){
 if(!Number.isFinite(distanceFt)||distanceFt<0||!Number.isFinite(feetPerInterval)||feetPerInterval<=0||!Number.isSafeInteger(intervalTicks)||intervalTicks<=0)throw RangeError('Invalid activity distance or interval');
 const intervals=Math.ceil(distanceFt/feetPerInterval),ticks=intervals*intervalTicks;
 if(!Number.isSafeInteger(ticks))throw RangeError('Activity duration overflow');
 return {intervals,minutes:ticks/10};
}
/** Rank is the actual statistic used, not a trained-action permission or a
 * different statistic that happens to be trained. Durations use game-clock
 * minutes, with .1 representing one six-second encounter round. */
export function rankedActivityTime<Minutes extends number>(actor:SkillOwner,skill:SkillKey,rule:RankedActivityTime<Minutes>):Minutes|undefined{
 if(!rule.skills.includes(skill))return;
 const rank=rankedSkillSourceRank(actor,skill,rule.source);
 return rank===undefined?undefined:rule.minutesByRank[rank];
}
