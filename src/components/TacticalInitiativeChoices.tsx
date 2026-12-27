import {campaignStorage} from '../lib/campaigns/indexedSaveStorage';
import React,{useState} from 'react';
import type {TacticalCombatBoardProps} from './TacticalCombatBoard';
import {sheetOwnsAfterYou} from '../lib/rules/integration/swashbucklerReactions';
import {sheetPursuesLeads} from '../lib/rules/exploration/investigationCases';
import {encounterEnemySpawns} from '../lib/rules/combat/encounterEnemies';
import {initiativeActionsFor,initiativeActionEntry} from '../lib/rules/integration/initiativeFreeActions';

type StartChoices={afterYou:readonly string[];leads?:Readonly<Record<string,number>>;initiativeActions?:readonly string[]};
/** Choices made as initiative is about to be rolled (After You, an
 * investigator's lead). Asked once before the encounter starts; a saved
 * checkpoint replays its own recorded start choices, so it is never asked again. */
export function TacticalInitiativeChoices({props,render}:{props:TacticalCombatBoardProps;render:(afterYou:readonly string[],leads?:Readonly<Record<string,number>>,initiativeActions?:readonly string[])=>React.ReactNode}){
 const eligible=props.party.filter(pc=>sheetOwnsAfterYou(pc));
 const flags=new Set(props.worldFlags);
 const enemies=props.encounter.isAmbush?[]:props.encounter.enemies.map((e,idx)=>({e,idx})).filter(({e})=>encounterEnemySpawns(e,flags));
 const investigators=enemies.length?props.party.filter(pc=>sheetPursuesLeads(pc)):[];
 const freeActions=initiativeActionsFor(props.party).filter(({pc,profile})=>!profile.target||enemies.some(({e})=>profile.target!(pc,e.traits??[])));
 const [chosen,setChosen]=useState<StartChoices|undefined>(()=>{
  if(props.afterYou)return {afterYou:props.afterYou,leads:props.investigationLeads,initiativeActions:props.initiativeActions};
  try{if(props.checkpointKey&&campaignStorage.getItem(props.checkpointKey)!==null)return {afterYou:[]};}catch{return {afterYou:[]};}
  return eligible.length||investigators.length||freeActions.length?undefined:{afterYou:[]};
 });
 const [picks,setPicks]=useState<ReadonlySet<string>>(()=>new Set());
 const [actionPicks,setActionPicks]=useState<ReadonlySet<string>>(()=>new Set());
 // Free actions with a choice of their own (Favored Prey's enemy, the weapon a
 // gunslinger draws): the chosen option per character, or none.
 const [actionTargets,setActionTargets]=useState<Readonly<Record<string,string>>>({});
 const targetEntries=Object.entries(actionTargets).filter(([,option])=>option!=='').map(([key,option])=>key+'@'+option);
 const [leads,setLeads]=useState<Readonly<Record<string,number>>>(()=>Object.fromEntries(investigators.map(pc=>[pc.id,-1])));
 if(chosen!==undefined)return <>{render(chosen.afterYou,chosen.leads,chosen.initiativeActions)}</>;
 return <section className="rounded-xl border border-amber-500/40 bg-[#1A1F2B] p-4 space-y-3">
  <h2 className="font-semibold text-white">Roll initiative</h2>
  {eligible.map(pc=><label key={pc.id} className="flex items-start gap-2 text-sm text-slate-200">
   <input type="checkbox" checked={picks.has(pc.id)} onChange={e=>setPicks(prev=>{const next=new Set(prev);if(e.target.checked)next.add(pc.id);else next.delete(pc.id);return next;})}/>
   <span><span className="font-semibold text-white">{pc.name}: After You.</span> Don't roll initiative. Go last and gain panache.</span>
  </label>)}
  {freeActions.map(({pc,profile})=>{const entry=initiativeActionEntry(profile.key,pc.id);const enemyName=(e:typeof enemies[number]['e'],idx:number)=>e.name+(enemies.filter(x=>x.e.name===e.name).length>1?' #'+(enemies.filter(x=>x.e.name===e.name).findIndex(x=>x.idx===idx)+1):'');
   const options=profile.options?.(pc)??(profile.target?enemies.filter(({e})=>profile.target!(pc,e.traits??[])).flatMap(({e,idx})=>profile.targetChoices?profile.targetChoices.map(choice=>({id:idx+'/'+choice.id,label:enemyName(e,idx)+' · '+choice.label})):[{id:String(idx),label:enemyName(e,idx)}]):undefined);
   if(options)return <label key={entry} className="flex flex-col gap-1 text-sm text-slate-200">
   <span><span className="font-semibold text-white">{pc.name}: {profile.label}.</span> {profile.summary(pc)}</span>
   <select className="rounded bg-[#11141B] border border-white/15 px-2 py-1.5 text-xs" value={actionTargets[entry]??''} onChange={e=>setActionTargets(prev=>({...prev,[entry]:e.target.value}))}>
    <option value="">Don't use</option>
    {options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}
   </select>
  </label>;return <label key={entry} className="flex items-start gap-2 text-sm text-slate-200">
   <input type="checkbox" checked={actionPicks.has(entry)} onChange={e=>setActionPicks(prev=>{const next=new Set(prev);if(e.target.checked)next.add(entry);else next.delete(entry);return next;})}/>
   <span><span className="font-semibold text-white">{pc.name}: {profile.label}.</span> {profile.summary(pc)}</span>
  </label>;})}
  {investigators.map(pc=><label key={'lead-'+pc.id} className="flex flex-col gap-1 text-sm text-slate-200">
   <span><span className="font-semibold text-white">{pc.name}: Pursue a Lead.</span> Choose the creature you've been investigating.</span>
   <select className="rounded bg-[#11141B] border border-white/15 px-2 py-1.5 text-xs" value={leads[pc.id]??-1} onChange={e=>setLeads(prev=>({...prev,[pc.id]:Number(e.target.value)}))}>
    <option value={-1}>No lead</option>
    {enemies.map(({e,idx})=><option key={idx} value={idx}>{e.name}{enemies.filter(x=>x.e.name===e.name).length>1?' #'+(enemies.filter(x=>x.e.name===e.name).findIndex(x=>x.idx===idx)+1):''}</option>)}
   </select>
  </label>)}
  <button type="button" className="w-full rounded bg-amber-500 px-3 py-2 text-black font-semibold" onClick={()=>setChosen({afterYou:[...picks],...(investigators.length?{leads}:{}),...(actionPicks.size||targetEntries.length?{initiativeActions:[...actionPicks,...targetEntries].sort()}:{})})}>Start combat</button>
 </section>;
}
