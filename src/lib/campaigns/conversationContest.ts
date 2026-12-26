import type {CharacterSheet,ConversationContest,DegreeOfSuccess} from '../../types/pf2e';
import type {DieRoller} from '../rules/resolution/checks';
import {resolveDialogueAttempt} from '../campaignExploration';
import {degreeLabel} from '../pf2eRules';
import {challengePointDelta} from './socialChallengeProgress';

export interface ContestResult {won:boolean;score:number;flags:string[];text:string}

/** Running total of a judged conversation. It never drops below zero. */
export const contestScore=(entries:ReadonlyArray<{contestPoints?:number}>)=>
 entries.reduce((total,entry)=>Math.max(0,total+(entry.contestPoints??0)),0);

/** What one check is worth; words spoken without a check earn nothing. */
export const contestPointsFor=(degree:DegreeOfSuccess|undefined)=>degree?challengePointDelta(degree):0;

const counted=(points:number,name:string)=>`${points} ${name}${points===1?'':'s'}`;

/** What the check did to the total, for the end of its line in the log. */
export const contestNote=(contest:ConversationContest,points:number)=>` (${points>0?'+':points<0?'−':''}${counted(Math.abs(points),contest.pointName)})`;

/**
 * Settle a finished contest. The highest total wins. A tie with the best rival
 * is broken by one check from the last speaker against that rival's DC.
 */
export function settleContest(contest:ConversationContest,score:number,speaker:CharacterSheet,roll:DieRoller):ContestResult{
 const best=contest.rivals.reduce((top,rival)=>rival.points>top.points||(rival.points===top.points&&rival.tieDc>top.tieDc)?rival:top);
 let won=score>best.points,tie='';
 if(score===best.points){
  const attempt=resolveDialogueAttempt({id:'contest-tie',label:'Break the tie',skill:contest.tieSkill,dc:best.tieDc,outcomes:{success:''}},[speaker],speaker.id,roll);
  won=!!attempt?.succeeded;
  tie=attempt?` Tied with ${best.name}! [${speaker.name}: ${attempt.skillLabel} ${attempt.check.total} vs DC ${attempt.check.dc} → ${degreeLabel(attempt.check.degree)}]`:'';
 }
 const place=won?1:Math.max(2,1+contest.rivals.filter(rival=>rival.points>score).length);
 const board=[...contest.rivals].sort((a,b)=>b.points-a.points).map(rival=>`${rival.name} ${rival.points}`).join(', ');
 return {won,score,flags:[contest.finishedFlag,`${contest.finishedFlag}:place-${place}`,...(won?[contest.winFlag]:[])],text:`Final count: your party ${counted(score,contest.pointName)}, ${board}.${tie}\n\n${won?contest.winText:contest.loseText}`};
}
