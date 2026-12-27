import type {CharacterSheet,ConversationContest,DegreeOfSuccess,DialogueOption,SkillKey,TaleAspect} from '../../types/pf2e';
import type {DieRoller} from '../rules/resolution/checks';
import {resolveDialogueAttempt,resolveDialogueCheck,resolveDialogueNarration} from '../campaignExploration';
import {degreeLabel} from '../pf2eRules';
import {challengePointDelta} from './socialChallengeProgress';
import type {ConvLogEntry} from './sessionProgress';

/** One recorded step of a hero's tale. The conversation log carries these, so a
 * reloaded session picks the contest up where it stopped. */
export type TaleStep=
 |{kind:'start';pcId:string;animalId:string;giftId:string}
 |{kind:'beat';pcId:string;aspectId:string;degree:DegreeOfSuccess}
 |{kind:'end';pcId:string}
 |{kind:'close'};
export interface ToldTale{pcId:string;animalId:string;giftId:string;points:number;beats:number;uses:Record<string,number>;barred:string[];ended:boolean}
export interface TaleBoard{tales:ToldTale[];/** Whoever is on stage now. */current?:ToldTale;/** No more tales: the count can begin. */closed:boolean}
type Entries=ReadonlyArray<Pick<ConvLogEntry,'tale'>>;

/** Replay the log into every hero's tale so far. A total never drops below zero. */
export function taleBoard(entries:Entries):TaleBoard{
 const tales:ToldTale[]=[];
 let closed=false;
 for(const {tale:step} of entries){
  if(!step)continue;
  if(step.kind==='close'){closed=true;continue;}
  if(step.kind==='start'){tales.push({pcId:step.pcId,animalId:step.animalId,giftId:step.giftId,points:0,beats:0,uses:{},barred:[],ended:false});continue;}
  const tale=tales.find(t=>t.pcId===step.pcId&&!t.ended);
  if(!tale)continue;
  if(step.kind==='end'){tale.ended=true;continue;}
  tale.points=Math.max(0,tale.points+challengePointDelta(step.degree));
  tale.beats++;
  tale.uses[step.aspectId]=(tale.uses[step.aspectId]??0)+1;
  if(step.degree==='criticalFailure')tale.barred.push(step.aspectId);
 }
 return {tales,current:tales.find(t=>!t.ended),closed};
}

/** How often this hero may still reach for an approach; a critical failure rules it out. */
export const aspectUsesLeft=(contest:ConversationContest,tale:Pick<ToldTale,'uses'|'barred'>,aspectId:string)=>
 tale.barred.includes(aspectId)?0:Math.max(0,contest.aspectLimit-(tale.uses[aspectId]??0));
export const aspectDc=(contest:ConversationContest,aspect:TaleAspect,flags:readonly string[])=>
 aspect.easier&&flags.includes(aspect.easier.requiresFlag)?aspect.easier.dc:contest.dc;

/** Lines rotate through the evening, so two heroes rarely say the same thing. */
function lineFor(contest:ConversationContest,tale:ToldTale,aspect:TaleAspect,degree:DegreeOfSuccess,entries:Entries){
 const said=entries.filter(e=>e.tale?.kind==='beat'&&e.tale.aspectId===aspect.id&&e.tale.degree===degree).length;
 const lines=aspect.lines[degree],animal=contest.animals.find(a=>a.id===tale.animalId)?.name??'beast',gift=contest.gifts.find(g=>g.id===tale.giftId)?.clause??'is not what it seems';
 return lines[said%lines.length].replaceAll('{animal}',animal).replaceAll('{gift}',gift);
}
function beatOption(contest:ConversationContest,tale:ToldTale,aspect:TaleAspect,skill:SkillKey,entries:Entries,flags:readonly string[]):DialogueOption{
 const line=(degree:DegreeOfSuccess)=>lineFor(contest,tale,aspect,degree,entries);
 return {id:'tale-'+aspect.id,label:aspect.label,skill,dc:aspectDc(contest,aspect,flags),timeMinutes:1,
  outcomes:{criticalSuccess:line('criticalSuccess'),success:line('success'),failure:line('failure'),criticalFailure:line('criticalFailure')}};
}
/** What a hero would roll for an approach, before they commit to it. */
export const previewTaleBeat=(contest:ConversationContest,pc:CharacterSheet,tale:ToldTale,aspect:TaleAspect,skill:SkillKey,entries:Entries,flags:readonly string[])=>
 resolveDialogueCheck(beatOption(contest,tale,aspect,skill,entries,flags),[pc],pc.id);

const counted=(points:number,name:string)=>`${points} ${name}${points===1?'':'s'}`;
const pointNote=(contest:ConversationContest,points:number)=>` (${points>0?'+':points<0?'−':''}${counted(Math.abs(points),contest.pointName)})`;

/** Tell one more part of the tale: a minute, a check, and its points. */
export function tellTaleBeat(contest:ConversationContest,pc:CharacterSheet,aspectId:string,skill:SkillKey,entries:Entries,flags:readonly string[],roll:DieRoller):ConvLogEntry[]|undefined{
 const tale=taleBoard(entries).current,aspect=contest.aspects.find(a=>a.id===aspectId);
 if(!aspect||tale?.pcId!==pc.id||!aspect.skills.includes(skill)||!aspectUsesLeft(contest,tale,aspectId))return;
 const opt=beatOption(contest,tale,aspect,skill,entries,flags),outcome=resolveDialogueNarration(opt,pc,[pc],pc.id,roll);
 if(!outcome?.degree)return;
 return [{speaker:pc.name,text:aspect.label,isPc:true},
  {speaker:contest.houseName,text:outcome.text+pointNote(contest,challengePointDelta(outcome.degree)),tale:{kind:'beat',pcId:pc.id,aspectId,degree:outcome.degree}}];
}

export interface ContestResult {won:boolean;flags:string[];text:string}
/**
 * Settle a finished contest. Every hero stands alone, so the party can take more
 * than one prize. A hero level with a rival makes one check against that rival's
 * DC; heroes level with each other rank by their modifier for the same skill.
 */
export function settleContest(contest:ConversationContest,entries:Entries,party:readonly CharacterSheet[],roll:DieRoller):ContestResult{
 const ties:string[]=[];
 const tieOption:DialogueOption={id:'contest-tie',label:'Break the tie',skill:contest.tieSkill,dc:0,outcomes:{success:''}};
 const heroes=taleBoard(entries).tales.flatMap(tale=>{
  const pc=party.find(p=>p.id===tale.pcId);
  if(!pc)return [];
  const level=contest.rivals.find(r=>r.points===tale.points);
  const attempt=level?resolveDialogueAttempt({...tieOption,dc:level.tieDc},[pc],pc.id,roll):undefined;
  if(level&&attempt)ties.push(`${pc.name} is level with ${level.name}! [${pc.name}: ${attempt.skillLabel} ${attempt.check.total} vs DC ${attempt.check.dc} → ${degreeLabel(attempt.check.degree)}]`);
  return [{name:pc.name,points:tale.points,hero:true,edge:attempt?.succeeded?1:-1,modifier:resolveDialogueCheck({...tieOption,dc:contest.dc},[pc],pc.id)?.modifier??0}];
 });
 const ranking=[...heroes,...contest.rivals.map(r=>({name:r.name,points:r.points,hero:false,edge:0,modifier:0}))]
  .sort((a,b)=>b.points-a.points||b.edge-a.edge||b.modifier-a.modifier);
 const won=!!ranking[0]?.hero;
 const places=ranking.flatMap((entry,index)=>entry.hero?[`${contest.finishedFlag}:place-${index+1}`]:[]);
 const winner=won?ranking[0].name:'';
 return {won,flags:[contest.finishedFlag,...places,...(won?[contest.winFlag]:[])],
  text:[...ties,'Final count: '+ranking.map((entry,index)=>`${index+1}. ${entry.name} ${entry.points}`).join(', ')+'.',(won?contest.winText:contest.loseText).replaceAll('{winner}',winner)].join('\n\n')};
}
