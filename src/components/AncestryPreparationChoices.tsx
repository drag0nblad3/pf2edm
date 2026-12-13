import type {CharacterSheet,DailyResources} from '../types/pf2e';
import {ancestryPreparedResistanceOptions,validAncestryPreparationChoices} from '../lib/ancestryPreparedChoices';

export function AncestryPreparationChoices({pc,daily,mode,updateDaily}:{
 pc:CharacterSheet;daily:DailyResources;mode:'daily'|'manage';updateDaily:(fn:(d:DailyResources)=>DailyResources)=>void;
}){
 const choices=validAncestryPreparationChoices(pc,daily.ancestryPreparationChoices);
 return <>{ancestryPreparedResistanceOptions(pc).map(row=><label key={row.sourceId} className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">{row.feat} · daily resistance
  {row.randomDaily?<span className="block mt-2 text-white">{choices[row.sourceId]??'Not rolled yet'} · randomly determined on daily refresh</span>:<select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" disabled={mode!=='daily'} value={choices[row.sourceId]??''} onChange={e=>{const selected=e.target.value;updateDaily(d=>({...d,ancestryPreparationChoices:validAncestryPreparationChoices(pc,{...d.ancestryPreparationChoices,[row.sourceId]:selected})}));}}>
   <option value="">Choose resistance</option>{row.options.map(type=><option key={type} value={type}>{type}</option>)}
  </select>}<span className="block mt-1 text-[#9CA3AF]">Resistance {Math.max(1,Math.floor(pc.level/2))} until your next daily preparations.</span>
 </label>)}</>;
}
