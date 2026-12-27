import {useState} from 'react';
import {ArrowRight} from 'lucide-react';
import type {CharacterSheet,ConversationContest,SkillKey} from '../types/pf2e';
import {aspectDc,aspectUsesLeft,previewTaleBeat,taleBoard,tellTaleBeat} from '../lib/campaigns/conversationContest';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import { CheckLine } from './CheckLine';
import {rollD20} from '../lib/pf2eRules';
import type {SessionRunnerViewContext} from './SessionRunner';

const chip=(on:boolean)=>`px-2.5 py-1.5 min-h-[34px] rounded-md text-xs font-semibold cursor-pointer ${on?'bg-[#D4A24C] text-[#11141B]':'bg-[#11141B] text-[#F3F4F6] border border-white/10'}`;
const skillName=(skill:SkillKey)=>skill[0].toUpperCase()+skill.slice(1);

/** Who has told a tale, what it earned, and what there is to beat. */
function Scoreboard({contest,party,entries}:{contest:ConversationContest;party:readonly CharacterSheet[];entries:Parameters<typeof taleBoard>[0]}){
 const told=taleBoard(entries).tales.map(t=>({name:party.find(p=>p.id===t.pcId)?.name??'Hero',points:t.points,hero:true}));
 return <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs" aria-label={contest.pointName+'s'}>
  {[...told,...contest.rivals.map(r=>({name:r.name,points:r.points,hero:false}))].sort((a,b)=>b.points-a.points).map(r=>
   <span key={r.name} className={r.hero?'text-[#E5B85C] font-semibold':'text-[#9CA3AF]'}>{r.name} {r.points}</span>)}
 </div>;
}

/** The stage of a judged contest: pick a teller, build the tale, know when to stop. */
export function StoryContestPanel({contest,context}:{contest:ConversationContest;context:SessionRunnerViewContext}){
 const {party,liveParty,convTranscript,setConvTranscript,sessionFlags,advanceExplorationTime}=context;
 const [tellerId,setTellerId]=useState<string>(),[animalId,setAnimalId]=useState<string>(),[giftId,setGiftId]=useState<string>();
 const board=taleBoard(convTranscript),{current}=board;
 const onStage=current&&liveParty.find(p=>p.id===current.pcId);
 const waiting=liveParty.filter(p=>canParticipate(p)&&!board.tales.some(t=>t.pcId===p.id));
 const teller=waiting.find(p=>p.id===tellerId);

 if(current)return <div className="space-y-2">
  <Scoreboard contest={contest} party={party} entries={convTranscript}/>
  <p className="text-xs text-[#B4BAC6]">{onStage?.name??'Your hero'} is on stage with <b className="text-[#E5B85C]">{current.points}</b> {contest.pointName}{current.points===1?'':'s'}. What comes next?</p>
  {onStage&&contest.aspects.map(aspect=>{
   const left=aspectUsesLeft(contest,current,aspect.id),easier=aspect.easier&&aspectDc(contest,aspect,sessionFlags)<contest.dc;
   return <div key={aspect.id} className={`rounded-lg border border-white/10 bg-[#11141B] px-3 py-2 ${left?'':'opacity-45'}`}>
    <div className="flex items-baseline justify-between gap-2 text-xs">
     <span className="font-semibold text-[#F3F4F6]">{aspect.label}</span>
     <span className="text-[#9CA3AF] shrink-0">{current.barred.includes(aspect.id)?'They won’t have it again':left?`${left} left`:'Used up'}</span>
    </div>
    <p className="text-[11px] text-[#9CA3AF]">{easier?aspect.easier!.note:aspect.hint}</p>
    {left>0&&<div className="flex flex-wrap gap-1.5 mt-1.5">{aspect.skills.map(skill=>{
     const check=previewTaleBeat(contest,onStage,current,aspect,skill,convTranscript,sessionFlags);
     return <button key={skill} type="button" disabled={!check} className={chip(false)+' min-w-0 max-w-full hover:bg-white/5 disabled:opacity-40'} onClick={()=>{
      const added=tellTaleBeat(contest,onStage,aspect.id,skill,convTranscript,sessionFlags,rollD20);
      if(!added)return;
      setConvTranscript(prev=>[...prev,...added]);
      advanceExplorationTime(1,'Tale: '+onStage.name);
     }}><CheckLine label={check?.label??skillName(skill)} modifier={check?.modifier} dc={check?.dc??aspectDc(contest,aspect,sessionFlags)}/></button>;
    })}</div>}
   </div>;
  })}
  <button type="button" className="w-full px-3 py-2 min-h-[38px] rounded-lg text-sm font-semibold bg-[#D4A24C]/12 hover:bg-[#D4A24C]/22 border border-[#D4A24C]/55 text-[#F3F4F6] cursor-pointer"
   onClick={()=>setConvTranscript(prev=>[...prev,{speaker:contest.houseName,text:`${onStage?.name??'The teller'} steps down with ${current.points} ${contest.pointName}${current.points===1?'':'s'}.`,isNarrator:true,tale:{kind:'end',pcId:current.pcId}}])}>
   End the tale here
  </button>
 </div>;

 return <div className="space-y-2">
  <Scoreboard contest={contest} party={party} entries={convTranscript}/>
  {!board.tales.length&&<ul className="text-[11px] text-[#9CA3AF] space-y-0.5">{contest.rivals.map(r=><li key={r.name}><b>{r.name}:</b> {r.tale}.</li>)}</ul>}
  {waiting.length>0&&<>
   <p className="text-xs text-[#B4BAC6]">Who tells the next tale? Use each approach up to {contest.aspectLimit} times and stop when you like. A critical failure costs a point and closes that approach.</p>
   <div className="flex flex-wrap gap-1.5">{waiting.map(pc=><button key={pc.id} type="button" aria-pressed={pc.id===teller?.id} className={chip(pc.id===teller?.id)} onClick={()=>setTellerId(pc.id)}>{pc.name}</button>)}</div>
  </>}
  {teller&&<>
   <p className="text-xs text-[#B4BAC6]">There was once a...</p>
   <div className="flex flex-wrap gap-1.5">{contest.animals.map(a=><button key={a.id} type="button" aria-pressed={a.id===animalId} className={chip(a.id===animalId)} onClick={()=>setAnimalId(a.id)}>{a.name}</button>)}</div>
   <p className="text-xs text-[#B4BAC6]">...and it...</p>
   <div className="flex flex-wrap gap-1.5">{contest.gifts.map(g=><button key={g.id} type="button" aria-pressed={g.id===giftId} className={chip(g.id===giftId)} onClick={()=>setGiftId(g.id)}>{g.clause}</button>)}</div>
   <button type="button" disabled={!animalId||!giftId} className="w-full px-3 py-2 min-h-[38px] rounded-lg text-sm font-semibold bg-[#D4A24C] text-[#11141B] disabled:opacity-40 cursor-pointer" onClick={()=>{
    const animal=contest.animals.find(a=>a.id===animalId),gift=contest.gifts.find(g=>g.id===giftId);
    if(!animal||!gift)return;
    setConvTranscript(prev=>[...prev,{speaker:teller.name,isPc:true,text:`There was once a ${animal.name}, and it ${gift.clause}.`,tale:{kind:'start',pcId:teller.id,animalId:animal.id,giftId:gift.id}}]);
    setTellerId(undefined);setAnimalId(undefined);setGiftId(undefined);
   }}>Take the stage</button>
  </>}
  {board.tales.length>0&&<button type="button" className="w-full inline-flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg text-sm font-semibold bg-[#D4A24C]/12 border border-[#D4A24C]/55 text-[#F3F4F6] cursor-pointer"
   onClick={()=>setConvTranscript(prev=>[...prev,{speaker:contest.houseName,text:'The last tale is told, and Sefu reaches for the tokens.',isNarrator:true,tale:{kind:'close'}}])}>
   <ArrowRight className="w-3.5 h-3.5 text-[#E5B85C]"/>{waiting.length?'No more tales. Take a bow':'Take a bow'}
  </button>}
 </div>;
}
