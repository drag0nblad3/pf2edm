import React,{useState} from 'react';
import type {TacticalCombatBoardProps} from './TacticalCombatBoard';
import {reviewedRegenerationEncounter} from '../lib/rules/integration/nativeRegenerationAuthority';

/** Choose once before initiative begins. Native mode has its own checkpoint
 * identity; an existing ordinary checkpoint is never silently converted. */
export function TacticalRegenerationAdmission({props,render}:{props:TacticalCombatBoardProps;render:(mode:boolean)=>React.ReactNode}){
 const census=reviewedRegenerationEncounter(props.encounter.enemies,props.worldFlags);
 const eligible=census==='reviewed'&&!props.encounter.objectives?.length;
 const key=props.checkpointKey?props.checkpointKey+':native-regeneration-mode-v1':undefined;
 const [mode,setMode]=useState<boolean|undefined>(()=>{
  if(props.nativeRegeneration!==undefined)return props.nativeRegeneration;
  try{if(props.checkpointKey&&localStorage.getItem(props.checkpointKey)!==null)return key!==undefined&&localStorage.getItem(key)==='native';}
  catch{return false;}
  return eligible?undefined:false;
 });
 const choose=(native:boolean)=>{
  if(key)try{localStorage.setItem(key,native?'native':'standard');}catch{/* transient mode; checkpoint persistence reports storage failure */}
  setMode(native);
 };
 if(mode===undefined)return <section className="rounded-xl border border-amber-500/40 bg-[#1A1F2B] p-4 space-y-3">
  <h2 className="font-semibold text-white">Regeneration encounter</h2>
  <p className="text-sm text-amber-200">Use the reviewed native regeneration rules with replayable actions only. Some feats, skills, spells and manual rulings are not available in this mode. Standard combat leaves regeneration to manual adjudication.</p>
  <button type="button" className="w-full rounded bg-amber-500 px-3 py-2 text-black font-semibold" onClick={()=>choose(true)}>Native regeneration (limited actions)</button>
  <button type="button" className="w-full rounded border border-slate-500 px-3 py-2 text-white" onClick={()=>choose(false)}>Standard combat</button>
 </section>;
 return <>{census!=='none'&&!mode&&<p className="text-xs text-amber-300 p-1">Regeneration requires manual adjudication in standard combat.</p>}{render(mode)}</>;
}
