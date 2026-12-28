import type {CharacterSheet,DailyResources} from '../types/pf2e';
import {ancestryPreparedResistanceOptions,validAncestryPreparationChoices,ancestryPreparedSkillOptions,ancestryPreparedSkillSources,dailyListChoices} from '../lib/ancestryPreparedChoices';

export function AncestryPreparationChoices({pc,daily,mode,updateDaily}:{
 pc:CharacterSheet;daily:DailyResources;mode:'daily'|'manage';updateDaily:(fn:(d:DailyResources)=>DailyResources)=>void;
}){
 const choices=validAncestryPreparationChoices(pc,daily.ancestryPreparationChoices);
 return <>{ancestryPreparedSkillSources(pc).map(row=>{const skills=ancestryPreparedSkillOptions(pc,row.rank),rank=row.rank===6?'master':row.rank===4?'expert':'trained';return skills.length>0&&<label key={row.sourceId} className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">{row.feat} · temporary {rank} skill
 <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" disabled={mode!=='daily'} value={choices[row.sourceId]??''} onChange={e=>{const selected=e.target.value;updateDaily(d=>({...d,ancestryPreparationChoices:validAncestryPreparationChoices(pc,{...d.ancestryPreparationChoices,[row.sourceId]:selected})}));}}><option value="">Choose a skill</option>{skills.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>
 <span className="block mt-1 text-[#9CA3AF]">{rank[0].toUpperCase()+rank.slice(1)} until next daily preparation; not a permanent prerequisite.</span></label>;})}{ancestryPreparedResistanceOptions(pc).map(row=><label key={row.sourceId} className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">{row.feat} · daily resistance
  {row.randomDaily?<span className="block mt-2 text-white">{choices[row.sourceId]??'Not rolled yet'} · randomly determined on daily refresh</span>:<select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" disabled={mode!=='daily'} value={choices[row.sourceId]??''} onChange={e=>{const selected=e.target.value;updateDaily(d=>({...d,ancestryPreparationChoices:validAncestryPreparationChoices(pc,{...d.ancestryPreparationChoices,[row.sourceId]:selected})}));}}>
   <option value="">Choose resistance</option>{row.options.map(type=><option key={type} value={type}>{type}</option>)}
  </select>}<span className="block mt-1 text-[#9CA3AF]">Resistance {Math.max(1,Math.floor(pc.level/2))} until your next daily preparations.</span>
 </label>)}{dailyListChoices(pc).map(row=><label key={row.sourceId} className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">{row.feat} · {row.label}
  <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2 capitalize" disabled={mode!=='daily'} value={choices[row.sourceId]??''} onChange={e=>{const selected=e.target.value;updateDaily(d=>({...d,ancestryPreparationChoices:validAncestryPreparationChoices(pc,{...d.ancestryPreparationChoices,[row.sourceId]:selected})}));}}>
   <option value="">No choice today</option>{row.options.map(o=><option key={o} value={o}>{o}</option>)}
  </select><span className="block mt-1 text-[#9CA3AF]">{row.note}</span>
 </label>)}</>;
}
