import {useState} from 'react';
import type {CharacterSheet} from '../types/pf2e';
import {Sheet} from './Sheet';

const key='min-h-[44px] rounded-lg border border-white/15 bg-[#11141B] px-3 text-sm font-semibold text-[#F3F4F6] cursor-pointer disabled:opacity-40';

/** Hand an item to another hero, or put it in the party vault when that is at hand. */
export function GiveItem({name,max,heroes,onGive,onStore,className}:{name:string;max:number;heroes:readonly Pick<CharacterSheet,'id'|'name'>[];onGive:(toId:string,quantity:number)=>void;onStore?:()=>void;className:string}){
 const [open,setOpen]=useState(false),[wanted,setWanted]=useState(max);
 const count=Math.min(Math.max(1,wanted),max);
 return <>
  <button type="button" aria-label={'Give '+name} onClick={()=>{setWanted(max);setOpen(true);}} className={className}>Give</button>
  {open&&<Sheet title={'Give '+name} onClose={()=>setOpen(false)}>
   {max>1&&<div className="flex items-center justify-between gap-2 text-sm"><span>How many?</span>
    <span className="flex items-center gap-2">
     <button type="button" aria-label="Fewer" disabled={count<=1} onClick={()=>setWanted(count-1)} className={key}>−</button>
     <strong className="w-14 text-center tabular-nums">{count} of {max}</strong>
     <button type="button" aria-label="More" disabled={count>=max} onClick={()=>setWanted(count+1)} className={key}>+</button>
    </span></div>}
   <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
    {heroes.map(h=><button key={h.id} type="button" onClick={()=>{setOpen(false);onGive(h.id,count);}} className={key}>{h.name}</button>)}
    {onStore&&<button type="button" onClick={()=>{setOpen(false);onStore();}} className={key+' text-[#E5B85C]'}>Party vault{max>1?' (all)':''}</button>}
   </div>
  </Sheet>}
 </>;
}
