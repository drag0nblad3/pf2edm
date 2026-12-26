import {useState} from 'react';
import {SessionSpiritBondPanel} from './SessionSpiritBondPanel';
import {SessionInvestigationPanel} from './SessionInvestigationPanel';
import {Clock, Hourglass} from 'lucide-react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {FATIGUE_THRESHOLD_MINUTES} from '../lib/restTracking';
import {remainingLeadMinutes} from '../lib/campaigns/explorationTime';
import {roughDuration} from '../lib/campaigns/shownTime';

/** The clock, waiting, and what the party has spent its time on. Shown inside the session menu. */
export function SessionTimePanel({context}:{context:SessionRunnerViewContext}){
 const {restClock,currentNode,currentRestRules,waitInScene,activeLeadTime}=context;
 const [wait,setWait]=useState<number>(10);
 const [confirm,setConfirm]=useState(false);
 const tiredIn=FATIGUE_THRESHOLD_MINUTES-restClock.minutesSinceDailyPrep,leadLeft=activeLeadTime?remainingLeadMinutes(activeLeadTime,restClock.totalMinutes):0;
 const canWait=!['combat','chase','influence','infiltration','debrief'].includes(currentNode.type)&&currentRestRules.availability!=='none';
 return <section className="rounded-lg border border-white/10 bg-[#11141B] p-3 space-y-3 text-xs text-[#F3F4F6]">
   <p className="flex items-center gap-2 text-sm font-semibold"><Clock className="w-4 h-4 text-[#E5B85C]"/>Day {restClock.day}{restClock.minutesSinceDailyPrep>=60&&' · '+roughDuration(restClock.minutesSinceDailyPrep)+' awake'}</p>
   <p className="text-[#B4BAC6]">{tiredIn>0?'The party tires in '+roughDuration(tiredIn)+' without a night’s rest.':'The party is fatigued until a night’s rest.'}</p>
   {leadLeft>0&&<p className="text-[#E5B85C]">About {roughDuration(leadLeft)} left for this lead. What you do here is already counted in it.</p>}
   <p className="text-[#9CA3AF]">A cost is shown only from 10 minutes, or when an effect on you would run out.</p>
   {canWait&&<div className="flex flex-wrap items-center gap-2">
    <Hourglass size={15}/><label htmlFor="session-wait">Wait</label>
    <select id="session-wait" value={wait} onChange={e=>{setWait(Number(e.target.value));setConfirm(false);}} className="bg-[#1A1F2B] border border-white/15 rounded p-2">
     {[10,30,60].map(n=><option key={n} value={n}>{roughDuration(n)}</option>)}
    </select>
    <button type="button" onClick={()=>{if(confirm){waitInScene(wait);setConfirm(false);}else setConfirm(true);}} className="rounded bg-[#D4A24C] text-[#11141B] font-semibold px-3 py-2">{confirm?'Confirm wait':'Review wait'}</button>
    {confirm&&<><span>Advance {roughDuration(wait)} without recovery.</span><button type="button" onClick={()=>setConfirm(false)}>Cancel</button></>}
   </div>}
   {!canWait&&<p className="text-[#9CA3AF]">Time advances through the current scene. Waiting is unavailable here.</p>}
   <SessionSpiritBondPanel context={context}/>
   <SessionInvestigationPanel context={context}/>
   <div><strong>What took time</strong><div className="mt-1 max-h-48 overflow-auto space-y-1">
    {restClock.log.length===0?<p className="text-[#9CA3AF]">Nothing of 10 minutes or more yet.</p>:restClock.log.map((entry,i)=><div key={i} className="flex gap-2 border-b border-white/5 py-1"><span className="shrink-0 text-[#E5B85C] font-mono">{roughDuration(entry.at)}</span><span>{entry.text}</span></div>)}
   </div></div>
 </section>;
}
