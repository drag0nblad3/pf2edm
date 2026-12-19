import {useState} from 'react';
import {SessionSpiritBondPanel} from './SessionSpiritBondPanel';
import {SessionInvestigationPanel} from './SessionInvestigationPanel';
import {Clock, ChevronDown, ChevronRight, Hourglass} from 'lucide-react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {formatDuration,FATIGUE_WARNING_MINUTES,FATIGUE_THRESHOLD_MINUTES} from '../lib/restTracking';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';

export function SessionTimePanel({context}:{context:SessionRunnerViewContext}){
 const {campaign,session,restClock,currentNode,currentRestRules,waitInScene,activeLeadTime}=context;
 const [expanded,setExpanded]=useState(false);
 const [wait,setWait]=useState<number>(10);
 const [confirm,setConfirm]=useState(false);
 const elapsed=campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock});
 const canWait=!['combat','chase','influence','infiltration','debrief'].includes(currentNode.type)&&currentRestRules.availability!=='none';
 const warning=restClock.minutesSinceDailyPrep>=FATIGUE_WARNING_MINUTES;
 return <section className="rounded-lg border border-white/10 bg-[#1A1F2B] text-xs text-[#F3F4F6]">
  <button type="button" aria-expanded={expanded} onClick={()=>{setExpanded(!expanded);setConfirm(false);}} className="flex w-full flex-wrap items-center gap-2 p-2 text-left">
   <Clock className="w-4 h-4 text-[#E5B85C]"/>
   <strong>Day {restClock.day} · {formatDuration(restClock.minutesSinceDailyPrep)} awake</strong>
   <span className="text-[#9CA3AF]">Session {formatDuration(restClock.totalMinutes)}</span>
   {warning&&<span className="text-amber-300">{restClock.minutesSinceDailyPrep>=FATIGUE_THRESHOLD_MINUTES?'Fatigued':'Approaching fatigue'}</span>}
   <span className="ml-auto">{expanded?<ChevronDown size={16}/>:<ChevronRight size={16}/>}</span>
  </button>
  {expanded&&<div className="border-t border-white/10 p-3 space-y-3">
   <div className="flex flex-wrap gap-3 text-[#B4BAC6]">
    <span>Campaign elapsed: {elapsed===undefined?'Unavailable':formatDuration(elapsed/60)}</span>
    <span>Until fatigue: {formatDuration(Math.max(0,FATIGUE_THRESHOLD_MINUTES-restClock.minutesSinceDailyPrep))}</span>
   </div>
   {activeLeadTime&&<p className="text-[#E5B85C]">Lead time reserved: {formatDuration(activeLeadTime.minimumMinutes)} minimum, actual activities count toward it.</p>}
   <p className="text-[#9CA3AF]">Walking, travel, checks, conversations, puzzles, casting and recovery advance game time when committed. Browsing and planning do not.</p>
   {canWait&&<div className="flex flex-wrap items-center gap-2">
    <Hourglass size={15}/><label htmlFor="session-wait">Wait</label>
    <select id="session-wait" value={wait} onChange={e=>{setWait(Number(e.target.value));setConfirm(false);}} className="bg-[#11141B] border border-white/15 rounded p-2">
     {[1,10,30,60].map(n=><option key={n} value={n}>{formatDuration(n)}</option>)}
    </select>
    <button type="button" onClick={()=>{if(confirm){waitInScene(wait);setConfirm(false);}else setConfirm(true);}} className="rounded bg-[#D4A24C] text-[#11141B] font-semibold px-3 py-2">{confirm?'Confirm wait':'Review wait'}</button>
    {confirm&&<><span>Advance {formatDuration(wait)} without recovery.</span><button type="button" onClick={()=>setConfirm(false)}>Cancel</button></>}
   </div>}
   {!canWait&&<p className="text-[#9CA3AF]">Time advances through the current scene. Waiting is unavailable here.</p>}
   <SessionSpiritBondPanel context={context}/>
   <SessionInvestigationPanel context={context}/>
   <div><strong>Recent game time</strong><div className="mt-1 max-h-48 overflow-auto space-y-1">
    {restClock.log.length===0?<p className="text-[#9CA3AF]">No elapsed activities yet.</p>:restClock.log.map((entry,i)=><div key={i} className="flex gap-2 border-b border-white/5 py-1"><span className="shrink-0 text-[#E5B85C] font-mono">{formatDuration(entry.at)}</span><span>{entry.text}</span></div>)}
   </div></div>
  </div>}
 </section>;
}
