import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import React,{useState} from 'react';
import type {TacticalCombatBoardProps} from './TacticalCombatBoard';
import {sheetOwnsAfterYou} from '../lib/rules/integration/swashbucklerReactions';

/** Choices made as initiative is about to be rolled (After You). Asked once
 * before the encounter starts; a saved checkpoint replays its own recorded
 * start choices, so it is never asked again. */
export function TacticalInitiativeChoices({props,render}:{props:TacticalCombatBoardProps;render:(afterYou:readonly string[])=>React.ReactNode}){
 const eligible=props.party.filter(pc=>sheetOwnsAfterYou(pc));
 const [chosen,setChosen]=useState<readonly string[]|undefined>(()=>{
  if(props.afterYou)return props.afterYou;
  try{if(props.checkpointKey&&campaignStorage.getItem(props.checkpointKey)!==null)return [];}catch{return [];}
  return eligible.length?undefined:[];
 });
 const [picks,setPicks]=useState<ReadonlySet<string>>(()=>new Set());
 if(chosen!==undefined)return <>{render(chosen)}</>;
 return <section className="rounded-xl border border-amber-500/40 bg-[#1A1F2B] p-4 space-y-3">
  <h2 className="font-semibold text-white">Roll initiative</h2>
  {eligible.map(pc=><label key={pc.id} className="flex items-start gap-2 text-sm text-slate-200">
   <input type="checkbox" checked={picks.has(pc.id)} onChange={e=>setPicks(prev=>{const next=new Set(prev);if(e.target.checked)next.add(pc.id);else next.delete(pc.id);return next;})}/>
   <span><span className="font-semibold text-white">{pc.name}: After You.</span> Don't roll initiative. Go last and gain panache.</span>
  </label>)}
  <button type="button" className="w-full rounded bg-amber-500 px-3 py-2 text-black font-semibold" onClick={()=>setChosen([...picks])}>Start combat</button>
 </section>;
}
