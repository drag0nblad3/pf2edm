import type {CharacterSheet,ConversationContest,ConversationScene,DialogueOption,DialogueTurn,DowntimeScene,SessionModule,StoryChoiceRecord,StoryChoiceSpec} from '../../src/types/pf2e';
import {resolveDialogueCheck,resolveDialogueNarration} from '../../src/lib/campaignExploration';
import {availableDialogueSpeakers,buildChoiceRecord,choiceFlag,dialogueAttemptKey,isChoiceDecided,meetsFlagGate} from '../../src/lib/storyChoices';
import {aspectUsesLeft,previewTaleBeat,settleContest,taleBoard,tellTaleBeat} from '../../src/lib/campaigns/conversationContest';
import {dialogueMinutes,EXPLORATION_TIME} from '../../src/lib/campaigns/explorationTime';
import type {ConvLogEntry} from '../../src/lib/campaigns/sessionProgress';
import type {DieRoller} from '../../src/lib/rules/resolution/checks';

/** What a played conversation or downtime evening adds to the route. */
export interface NarrativePlay {flags:string[];seeds:string[];choices:StoryChoiceRecord[];minutes:number;checks:number;options:number}

/** Every hero tells a tale, taking their likeliest approach each time, and stops
 * once ahead of every rival or with only long shots left. */
export function playTales(contest:ConversationContest,party:readonly CharacterSheet[],flags:readonly string[],roll:DieRoller):ConvLogEntry[]{
 const log:ConvLogEntry[]=[],best=Math.max(...contest.rivals.map(r=>r.points));
 party.forEach((pc,index)=>{
  log.push({speaker:pc.name,text:'',tale:{kind:'start',pcId:pc.id,animalId:contest.animals[index%contest.animals.length].id,giftId:contest.gifts[index%contest.gifts.length].id}});
  for(;;){
   const tale=taleBoard(log).current!;
   if(tale.points>best)break;
   const beats=contest.aspects.flatMap(aspect=>aspectUsesLeft(contest,tale,aspect.id)?aspect.skills.flatMap(skill=>{
    const check=previewTaleBeat(contest,pc,tale,aspect,skill,log,flags);
    return check?[{aspect,skill,margin:check.modifier-check.dc}]:[];
   }):[]).sort((a,b)=>b.margin-a.margin);
   // A critical failure is as likely as a success once the check needs a 15 or more.
   const next=beats[0]?.margin>=-15?tellTaleBeat(contest,pc,beats[0].aspect.id,beats[0].skill,log,flags,roll):undefined;
   if(!next)break;
   log.push(...next);
  }
  log.push({speaker:pc.name,text:'',tale:{kind:'end',pcId:pc.id}});
 });
 return log;
}

/** Play a conversation the way a party would in SessionRunner: ask every
 * open topic that stays on the turn, then take the first open way forward.
 * Checks, flags, story choices and time use the production helpers. */
export function playConversation(session:SessionModule,scene:ConversationScene,party:CharacterSheet[],flags:readonly string[],known:readonly StoryChoiceRecord[],roll:DieRoller):NarrativePlay{
 const out:NarrativePlay={flags:[],seeds:[],choices:[],minutes:0,checks:0,options:0};
 const asked:string[]=[];
 const allFlags=()=>[...flags,...out.flags],choices=()=>[...known,...out.choices];
 const record=(spec:StoryChoiceSpec,actor:CharacterSheet|undefined)=>{
  if(isChoiceDecided(spec,choices(),actor?.id))return;
  out.choices.push(buildChoiceRecord(spec,{session,nodeId:scene.id,sceneTitle:scene.title,actor}));
  out.flags.push(choiceFlag(spec.id,spec.value));
 };
 const tales=scene.contest?playTales(scene.contest,party,flags,roll):[];
 const beats=tales.filter(e=>e.tale?.kind==='beat').length;
 out.checks+=beats;out.minutes+=beats;
 let turnId:string|undefined=scene.startTurnId;
 for(let step=0;turnId&&step<200;step++){
  const turn:DialogueTurn|undefined=scene.turns[turnId];
  if(!turn)break;
  const open:{opt:DialogueOption;actor:CharacterSheet;speakers:CharacterSheet[]}[]=turn.options.flatMap(opt=>{
   if(!meetsFlagGate(opt,allFlags())||opt.choice&&(opt.choice.scope??'party')==='party'&&isChoiceDecided(opt.choice,choices()))return [];
   const speakers=availableDialogueSpeakers(opt,party,asked,choices());
   const actor=opt.skill||opt.isSecret||opt.dc!==undefined?resolveDialogueCheck(opt,speakers,'auto')?.actor:speakers[0];
   return actor?[{opt,actor,speakers}]:[];
  });
  const pick=open.find(o=>o.opt.stayOnTurn)??open[0];
  if(!pick)break;
  const {opt,actor,speakers}=pick;
  const outcome=resolveDialogueNarration(opt,actor,speakers,actor.id,roll);
  if(!outcome)break;
  out.options++;
  if(opt.skill||opt.isSecret||opt.dc!==undefined)out.checks++;
  if(opt.choice)record(opt.choice,(opt.choice.scope??'party')==='party'&&!opt.skill?undefined:actor);
  if(outcome.succeeded){if(opt.setsFlag)out.flags.push(opt.setsFlag);if(opt.noticesSeedId)out.seeds.push(opt.noticesSeedId);}
  out.minutes+=dialogueMinutes(opt,actor,outcome.actionSkill);
  asked.push(dialogueAttemptKey(opt,actor.id));
  turnId=opt.stayOnTurn?turnId:opt.nextTurnId&&scene.turns[opt.nextTurnId]?opt.nextTurnId:undefined;
  if(!turnId&&scene.contest)out.flags.push(...settleContest(scene.contest,tales,party,roll).flags);
 }
 return out;
}

/** Each hero spends the evening in a different open vignette and gives the
 * first open response, as DowntimeSceneView records it. */
export function playDowntime(session:SessionModule,scene:DowntimeScene,party:CharacterSheet[],flags:readonly string[],known:readonly StoryChoiceRecord[]):NarrativePlay{
 const out:NarrativePlay={flags:[],seeds:[],choices:[],minutes:EXPLORATION_TIME.downtime,checks:0,options:0};
 const taken=new Set<string>();
 for(const pc of party){
  const allFlags=[...flags,...out.flags],choices=[...known,...out.choices];
  const v=scene.vignettes.find(v=>!taken.has(v.id)&&meetsFlagGate(v,allFlags)&&v.responses.some(r=>meetsFlagGate(r,allFlags)));
  const r=v?.responses.find(r=>meetsFlagGate(r,allFlags)&&!(r.choice&&isChoiceDecided(r.choice,choices,pc.id)));
  if(!v||!r)continue;
  taken.add(v.id);out.options++;
  if(r.choice&&!isChoiceDecided(r.choice,choices,pc.id)){out.choices.push(buildChoiceRecord(r.choice,{session,nodeId:scene.id,sceneTitle:scene.title,actor:pc}));out.flags.push(choiceFlag(r.choice.id,r.choice.value));}
  if(r.setsFlag)out.flags.push(r.setsFlag);
 }
 out.flags.push('downtime-complete:'+scene.id);
 return out;
}
