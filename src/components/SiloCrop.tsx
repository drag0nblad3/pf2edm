import {useState} from 'react';
import type {Combatant} from '../types/pf2e';
/** Silo Crop: pick one or two of the crop to hide behind your diversion. */
export function SiloCrop({crop,disabled,use}:{crop:readonly Combatant[];disabled:boolean;use:(ids:string[])=>void}){
 const [picked,setPicked]=useState<string[]>([]),ids=picked.filter(id=>crop.some(c=>c.id===id));
 if(!crop.length)return null;
 const toggle=(id:string)=>setPicked(ids.includes(id)?ids.filter(x=>x!==id):[...ids,id].slice(-2));
 return <div className="col-span-2 flex flex-wrap items-center gap-1 rounded-lg border border-white/15 p-2 text-xs">
  <span className="basis-full">Silo Crop: hide one or two of your crop</span>
  {crop.map(c=><button key={c.id} type="button" aria-pressed={ids.includes(c.id)} onClick={()=>toggle(c.id)} className={'px-2 min-h-[44px] rounded border '+(ids.includes(c.id)?'border-[#D4A24C] text-[#E5B85C]':'border-white/15')}>{c.name}</button>)}
  <button type="button" disabled={disabled||!ids.length} onClick={()=>use(ids)} className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 disabled:opacity-40">Divert (1◆)</button>
 </div>;
}
