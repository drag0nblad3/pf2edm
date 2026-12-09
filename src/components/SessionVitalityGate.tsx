import {useState,useRef} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {combatVictoryRecorded} from '../lib/campaigns/sceneRoutes';
import {planSessionRecoveryRound,sessionRecoveryDc} from '../lib/rules/integration/sessionVitality';
import {rollD20} from '../lib/pf2eRules';
const downed=(c:SessionRunnerViewContext)=>c.party.every(pc=>(c.partyHp[pc.id]??pc.currentHp)<=0);
const dying=(c:SessionRunnerViewContext)=>c.party.filter(pc=>c.partyConditions[pc.id]?.some(x=>x.name==='Dying')&&!c.partyConditions[pc.id]?.some(x=>x.name==='Dead'));
export function needsSessionVitalityGate(c:SessionRunnerViewContext){
 if(c.currentNode.type==='combat'&&!combatVictoryRecorded(c.session.id,c.currentNode.id,c.sessionFlags,c.xpLedger))return false;
 return downed(c)||dying(c).length>0;
}
export function SessionVitalityGate({context:c}:{context:SessionRunnerViewContext}){
 const [heroic,setHeroic]=useState<string[]>([]),[log,setLog]=useState<string[]>([]);
 const last=useRef<Record<string,unknown>|null>(null);
 const patients=dying(c);
 const selected=heroic.filter(id=>patients.some(pc=>pc.id===id)&&(c.partyHeroPoints[id]??0)>0);
 const round=()=>{
  if(last.current===c.partyConditions)return;
  const result=planSessionRecoveryRound(c.party,c.partyHp,c.partyConditions,c.partyHeroPoints,selected,()=>rollD20());
  if(!result)return;
  last.current=c.partyConditions;
  c.setPartyConditions(result.conditions);c.setPartyHeroPoints(result.heroPoints);
  c.advanceClockWithFatigue(.1,'Recovery round');setLog(result.messages);setHeroic([]);
 };
 return <section className="p-5 max-w-xl mx-auto space-y-3 rounded-xl border border-red-400/40">
  <h2 className="font-bold">{patients.length?'Resolve Dying':'Party defeated'}</h2>
  {patients.length?<><p className="text-sm">Resolve one recovery round before continuing the expedition.</p>
  {patients.map(pc=><div key={pc.id} className="space-y-1"><p>{pc.name} — Dying {c.partyConditions[pc.id].find(x=>x.name==='Dying')?.value??1} · DC {sessionRecoveryDc(pc,c.partyConditions[pc.id].find(x=>x.name==='Dying')?.value??1)}</p>{(c.partyHeroPoints[pc.id]??0)>0&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={selected.includes(pc.id)} onChange={e=>setHeroic(old=>e.target.checked?[...old,pc.id]:old.filter(id=>id!==pc.id))}/>Use all Hero Points to stabilize</label>}</div>)}
  <button type="button" className="px-4 py-2 rounded bg-amber-400 text-black" onClick={round}>Resolve recovery round</button></>:<p className="text-sm">No conscious Pathfinders remain. Restore your last rest autosave.</p>}
  {log.map((s,i)=><p key={i} className="text-sm">{s}</p>)}
  <button type="button" className="block px-3 py-2 rounded border" onClick={()=>{if(!patients.length||window.confirm('Discard all progress since the last rest?'))c.onRestoreRest();}}>Reload last rest</button>
 </section>;
}
