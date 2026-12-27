import {useState} from 'react';
import {SupportDot} from './SupportMark';
import type {CharacterSheet,DailyResources} from '../types/pf2e';
import {nativeCommanderFolio,preparedTacticLimit} from '../lib/dailyResources';
import {commanderDrillAvailable,commanderSquadmateLimit,commanderSquadmates,validCommanderDrill} from '../lib/commanderDrill';
export function CommanderDrillPanel({pc,party,daily,allowed,onDrill}:{pc:CharacterSheet;party:readonly CharacterSheet[];daily?:DailyResources;allowed:boolean;onDrill:(tactics:string[],ids:string[])=>void}){
 const folio=nativeCommanderFolio(pc)??[],limit=preparedTacticLimit(pc.level),squadLimit=commanderSquadmateLimit(pc);
 const [tactics,setTactics]=useState(()=>[...(daily?.preparedTactics??folio.slice(0,limit))]);
 const [ids,setIds]=useState(()=>commanderSquadmates(pc,party,daily));
 const toggle=(list:string[],id:string,set:(next:string[])=>void)=>set(list.includes(id)?list.filter(x=>x!==id):[...list,id]);
 if(!commanderDrillAvailable(pc))return null;
 return <details className="text-[11px] space-y-1">
  <summary className="cursor-pointer text-[#E5B85C]">Drill tactics · 10 min</summary>
  <p>Prepared tactics ({tactics.length}/{limit})</p>
  <div className="flex flex-wrap gap-1">{folio.map(t=><button key={t} type="button" aria-pressed={tactics.includes(t)} className={`rounded border px-2 py-1 ${tactics.includes(t)?'bg-[#D4A24C] text-[#11141B]':'border-white/15'}`} disabled={!tactics.includes(t)&&tactics.length>=limit} onClick={()=>toggle(tactics,t,setTactics)}><SupportDot kind="tactic" name={t}/> {t}</button>)}</div>
  <p>Squadmates ({ids.length}/{squadLimit}; self included)</p>
  <div className="flex flex-wrap gap-1">{party.filter(c=>c.id!==pc.id).map(c=><button key={c.id} type="button" aria-pressed={ids.includes(c.id)} className={`rounded border px-2 py-1 ${ids.includes(c.id)?'bg-[#D4A24C] text-[#11141B]':'border-white/15'}`} disabled={!ids.includes(c.id)&&ids.length>=squadLimit} onClick={()=>toggle(ids,c.id,setIds)}>{c.name}</button>)}</div>
  <button type="button" className="w-full rounded bg-[#62C38E]/20 text-[#86EFAC] py-2 disabled:opacity-40" disabled={!allowed||!validCommanderDrill(pc,party,tactics,ids)} onClick={()=>onDrill(tactics,ids)}>Drill (10 minutes)</button>
 </details>;
}
