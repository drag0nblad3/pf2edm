import React,{useState} from 'react';
import type {Combatant} from '../types/pf2e';
import type {StrikeGeometry} from '../lib/rules/integration/atomicStrike';
import {animatedTreeOptions,type AnimatedTreeChoice} from '../lib/rules/integration/animatedTreeStrike';

/** The Strike of a tree its caster animated: the damage type, then whom its branches hit. */
export function AnimatedTreeButtons({combatants,caster,strike,disabled,onStrike}:{combatants:readonly Combatant[];caster:Combatant;strike:StrikeGeometry|undefined;disabled:boolean;onStrike:(choice:AnimatedTreeChoice)=>void}){
 const [picked,setPicked]=useState<string>();
 if(!strike)return null;
 return <>{animatedTreeOptions(combatants,caster,strike).filter(o=>o.targets.length).map(o=>{
  const damageType=picked&&o.types.includes(picked)?picked:o.types[0];
  return <div key={o.treeId} className="flex flex-wrap items-center gap-1 text-xs text-[#E5B85C]">
   <span>{o.name}:</span>
   <select aria-label={o.name+' damage type'} className="min-h-[44px] rounded border border-[#E5B85C]/60 bg-transparent px-2 py-1" value={damageType} onChange={e=>setPicked(e.target.value)}>{o.types.map(t=><option key={t} value={t} className="text-black">{t}</option>)}</select>
   {o.targets.map(t=><button key={t.id} type="button" className="min-h-[44px] rounded border border-[#E5B85C]/60 px-2 py-1 disabled:opacity-40" disabled={disabled} onClick={()=>onStrike({treeId:o.treeId,targetId:t.id,damageType})}>{o.free?'Strike '+t.name+' (part of the cast)':'Sustain and Strike '+t.name+' (1◆)'}</button>)}
  </div>;
 })}</>;
}
