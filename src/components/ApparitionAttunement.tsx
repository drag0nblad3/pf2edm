import type {CharacterSheet} from '../types/pf2e';
import {supportMark} from '../lib/optionSupport';
import type {DailyPrepPatch} from './DailyPreparationsPanel';
import {animistApparitions,attunementIssue,attuneApparitions,needsBoundApparition,validApparitions} from '../lib/animistApparitions';

type Change=Pick<DailyPrepPatch,'animistAttuned'|'animistPrimaryId'|'boundApparitionId'>;
const field='block w-full mt-1 rounded bg-[#11141B] text-[#F3F4F6] p-2';
const row=(id:string|undefined)=>animistApparitions.find(a=>a.id===id);
/** An animist's daily preparations: which apparitions to attune to, and which one is primary. */
export function ApparitionAttunement({pc,draft,onChange}:{pc:CharacterSheet;draft:DailyPrepPatch;onChange:(change:Change)=>void}){
 if(pc.className!=='Animist'||pc.source!=='builder'||!validApparitions(pc.level,pc.animistApparitions))return null;
 const ids=draft.animistAttuned??pc.animistApparitions!,primary=draft.animistPrimaryId??ids[0],bound=pc.boundApparitionId??draft.boundApparitionId;
 const choice={animistAttuned:ids,animistPrimaryId:primary,...(draft.boundApparitionId?{boundApparitionId:draft.boundApparitionId}:{})},issue=attunementIssue(pc,choice),next=issue?undefined:attuneApparitions(pc,choice);
 const change=(index:number,id:string)=>onChange({animistAttuned:ids.map((old,i)=>i===index?id:old),animistPrimaryId:primary===ids[index]?id:primary});
 return <fieldset className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-2 text-xs text-[#E5B85C]">
  <legend className="px-1 font-semibold">Apparitions attuned to today</legend>
  {needsBoundApparition(pc)&&!pc.boundApparitionId&&<label className="block">Relinquish Control was learned with
   <select className={field} value={draft.boundApparitionId??''} onChange={e=>onChange({boundApparitionId:e.target.value||undefined})}>
    <option value="">Choose before attuning to others</option>{pc.animistApparitions!.map(id=><option key={id} value={id}>{row(id)?.name}</option>)}
   </select>
  </label>}
  {ids.map((id,index)=><label key={index} className="block">Apparition {index+1}{id===bound?' · needed for Relinquish Control':''}
   <select className={field} value={id} disabled={id===bound} onChange={e=>change(index,e.target.value)}>
    {animistApparitions.map(a=><option key={a.id} value={a.id} disabled={a.id!==id&&ids.includes(a.id)}>{supportMark('feature',a.name)}{a.name} · {a.lores.join(', ')}</option>)}
   </select>
  </label>)}
  <label className="block">Primary apparition
   <select className={field} value={primary} onChange={e=>onChange({animistPrimaryId:e.target.value})}>
    {ids.map(id=><option key={id} value={id}>{row(id)?.name} · {row(id)?.vessel.name}</option>)}
   </select>
  </label>
  {issue?<p role="alert" className="text-[#FCA5A5]">{issue}.</p>:next&&<p className="text-[#9CA3AF]">Vessel spell: {row(primary)?.vessel.name}. Apparition spells: {next.pool.spells.map(s=>s.name).join(', ')}. Lores: {ids.flatMap(id=>row(id)?.lores??[]).join(', ')}.</p>}
 </fieldset>;
}
