import {useState} from 'react';
import type {CompanionProfile} from '../types/pf2e';
import {resolveCompanionSpriteUri} from '../data/companionSpriteMetadata';
import {useTransparentTokenSrc} from '../lib/portraitRenderer';
import {CompanionSpritePicker} from './CompanionSpritePicker';

/** Shared creation-time art control; no companion stats or ownership are changed. */
export function BuilderCompanionArtPicker({companion,onSelect,onReset}:{companion:CompanionProfile;onSelect:(url:string)=>void;onReset:()=>void}){
 const [open,setOpen]=useState(false);
 const src=useTransparentTokenSrc(companion.portraitUrl??resolveCompanionSpriteUri(companion));
 return <div className="rounded-lg border border-white/10 p-2 space-y-2">
  <div className="flex items-center gap-3">
   <div className="w-16 h-16 shrink-0 bg-[#11141B] rounded flex items-center justify-center">
    {src&&<img src={src} alt={companion.name+' sprite preview'} className="w-full h-full object-contain" draggable={false}/>}
   </div>
   <div className="flex-1 min-w-0">
    <div className="text-sm font-semibold text-[#F3F4F6]">{companion.name} · {companion.subtype}</div>
    <div className="text-xs text-[#9CA3AF]">{companion.companionSpriteOverride?'Custom sprite':'Automatic sprite match'}</div>
    <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="min-h-[40px] px-2 text-xs text-[#E5B85C]">{open?'Close gallery':'Choose companion sprite art'}</button>
    {companion.companionSpriteOverride&&<button type="button" onClick={onReset} className="min-h-[40px] px-2 text-xs text-[#B4BAC6]">Use automatic art</button>}
   </div>
  </div>
  {open&&<CompanionSpritePicker companion={companion} onSelect={onSelect} onAutoMatch={onReset} onClose={()=>setOpen(false)}/>}
 </div>;
}
