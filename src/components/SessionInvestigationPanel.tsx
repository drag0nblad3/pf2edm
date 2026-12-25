import {useState} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {ownsPersonalizedPoisoning,studyCreature} from '../lib/rules/exploration/personalizedPoison';
import {ownsSolidLead,planReturnToSolidLead,removeSolidLead} from '../lib/rules/exploration/investigationCases';

/** Investigator leads: current leads, the Solid Lead, and its single action
 * to switch back (the player names the lead it ends). */
export function SessionInvestigationPanel({context}:{context:SessionRunnerViewContext}){
 const {liveParty,setPartyDaily}=context;
 const [drop,setDrop]=useState<Record<string,string>>({});
 const [message,setMessage]=useState('');
 const [studied,setStudied]=useState<Record<string,string>>({});
 const owners=liveParty.filter(pc=>ownsSolidLead(pc)),poisoners=liveParty.filter(pc=>ownsPersonalizedPoisoning(pc));
 if(!owners.length&&!poisoners.length)return null;
 return <section className="border-t border-white/10 pt-3 space-y-2">
  {poisoners.length>0&&<strong>Personalized Poisoning</strong>}
  {poisoners.map(pc=>{
   const next=studyCreature(pc,studied[pc.id]??''),known=pc.daily?.studiedCreatures??[];
   return <div key={pc.id} className="space-y-1">
    <p>{pc.name} has studied: {known.length?known.join(' · '):'no one yet'}. When you search a place where a creature spends a lot of its time, such as a bedroom or office, name that creature here. Poisons you craft later can be tailored to it.</p>
    <div className="flex flex-wrap gap-2 items-center">
     <input value={studied[pc.id]??''} maxLength={80} placeholder="Creature's name" aria-label={'Creature studied by '+pc.name} onChange={e=>setStudied(prev=>({...prev,[pc.id]:e.target.value}))} className="bg-[#11141B] border border-white/15 rounded p-1"/>
     <button type="button" disabled={!next} onClick={()=>{if(!next)return;setPartyDaily(prev=>({...prev,[pc.id]:{...(prev[pc.id]??pc.daily),studiedCreatures:next}}));setStudied(prev=>({...prev,[pc.id]:''}));setMessage(pc.name+' learns what '+next.at(-1)+' is sensitive to.');}} className="rounded bg-[#D4A24C] text-[#11141B] font-semibold px-2 py-1 disabled:opacity-40">Study this place</button>
    </div>
   </div>;
  })}
  {owners.length>0&&<strong>Investigation leads</strong>}
  {owners.map(pc=>{
   const c=pc.daily?.investigationCases;
   const active=c?.active??[];
   const ends=active.length===2?drop[pc.id]:undefined;
   const plan=planReturnToSolidLead(pc,ends);
   const commit=(daily:NonNullable<typeof pc.daily>|undefined,text:string)=>{if(!daily)return;setPartyDaily(prev=>({...prev,[pc.id]:{...(prev[pc.id]??pc.daily),investigationCases:daily.investigationCases}}));setMessage(text);};
   return <div key={pc.id} className="space-y-1">
    <p>{pc.name}: {active.length?active.join(' · '):'no leads'}{c?.solidLead?' · Solid lead: '+c.solidLead:''}</p>
    {c?.solidLead&&!active.includes(c.solidLead)&&<div className="flex flex-wrap gap-2 items-center">
     {active.length===2&&<select value={drop[pc.id]??''} onChange={e=>setDrop(prev=>({...prev,[pc.id]:e.target.value}))} className="bg-[#11141B] border border-white/15 rounded p-1">
      <option value="">Choose the lead to end</option>
      {active.map(id=><option key={id} value={id}>{id}</option>)}
     </select>}
     <button type="button" disabled={!plan} onClick={()=>commit(plan,pc.name+' returns to the solid lead.')} className="rounded bg-[#D4A24C] text-[#11141B] font-semibold px-2 py-1 disabled:opacity-40">Return to solid lead (1 action)</button>
    </div>}
    {c?.solidLead&&<button type="button" onClick={()=>commit(removeSolidLead(pc),pc.name+' removes the solid lead.')} className="border border-white/20 rounded px-2 py-1">Remove solid lead (daily preparations)</button>}
   </div>;
  })}
  {message&&<p role="status">{message}</p>}
 </section>;
}
