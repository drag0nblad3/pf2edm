import type {CharacterSheet,SkillKey} from '../../../types/pf2e';
import {ownsActionSource} from './authoredSkillActions';

export type RankedActivityTime<Minutes extends number=number>={
 source:string;
 skills:readonly SkillKey[];
 minutesByRank:Readonly<Record<2|4|6|8,Minutes>>;
};
type SkillOwner=Pick<CharacterSheet,'level'|'skills'|'feats'>;
/** Rank is the actual statistic used, not a trained-action permission or a
 * different statistic that happens to be trained. Durations use game-clock
 * minutes, with .1 representing one six-second encounter round. */
export function rankedActivityTime<Minutes extends number>(actor:SkillOwner,skill:SkillKey,rule:RankedActivityTime<Minutes>):Minutes|undefined{
 const rank=actor.skills?.[skill]?.profRank;
 if(!rule.skills.includes(skill)||rank===undefined||rank===0||![2,4,6,8].includes(rank)||!ownsActionSource(actor,rule.source))return;
 return rule.minutesByRank[rank as 2|4|6|8];
}
