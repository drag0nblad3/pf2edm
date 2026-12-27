import {sparkingConstructs,constructEmergencyOptions,planConstructEmergencyRound,type ConstructAid} from '../lib/campaigns/constructEmergencyRecovery';
import {projectSessionParty} from '../lib/campaigns/challengeChecks';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';
import {emergencyOptions,planEmergencyRound,type EmergencyAction} from '../lib/campaigns/emergencyRecovery';
import {useState,useRef} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {combatVictoryRecorded} from '../lib/campaigns/sceneRoutes';
import {sessionRecoveryDc} from '../lib/rules/integration/sessionVitality';
import {rollDie} from '../lib/pf2eRules';
const downed=(c:SessionRunnerViewContext)=>c.party.every(pc=>(c.partyHp[pc.id]??pc.currentHp)<=0);
const dying=(c:SessionRunnerViewContext)=>c.party.filter(pc=>c.partyConditions[pc.id]?.some(x=>x.name==='Dying')&&!c.partyConditions[pc.id]?.some(x=>x.name==='Dead'));
export function needsSessionVitalityGate(c:SessionRunnerViewContext){
 if(c.currentNode.type==='combat'&&!combatVictoryRecorded(c.session.id,c.currentNode.id,c.sessionFlags,c.xpLedger))return false;
 return downed(c)||dying(c).length>0||sparkingConstructs(c.party,c.partyCompanionHp).length>0;
}
export function SessionVitalityGate({context:c}:{context:SessionRunnerViewContext}){
 const [heroic,setHeroic]=useState<string[]>([]),[log,setLog]=useState<string[]>([]),[aid,setAid]=useState<EmergencyAction[]>([]);
 const last=useRef<{conditions:typeof c.partyConditions;companions:typeof c.partyCompanionHp}|null>(null);
 const [constructAid,setConstructAid]=useState<ConstructAid[]>([]);
 const constructs=sparkingConstructs(c.party,c.partyCompanionHp);
 const live=projectSessionParty(c.party,c.partyHp,c.partyConditions);
 const constructOptions=constructEmergencyOptions(live,c.partyCompanionHp);
 const constructActions=constructAid.filter(a=>constructOptions.some(o=>JSON.stringify(o.action)===JSON.stringify(a)));
 const patients=dying(c);
 const state={party:c.party,hp:c.partyHp,conditions:c.partyConditions,heroPoints:c.partyHeroPoints,used:c.consumablesUsedByPc,casters:c.partyCasters,daily:c.partyDaily,nowSeconds:campaignElapsedSeconds(c.campaign,{sessionId:c.session.id,clock:c.restClock})};
 const options=emergencyOptions(state);
 const actions=aid.filter(a=>options.some(o=>JSON.stringify(o.action)===JSON.stringify(a)));
 const selected=heroic.filter(id=>patients.some(pc=>pc.id===id)&&(c.partyHeroPoints[id]??0)>0&&!actions.some(a=>a.targetId===id));
 const round=()=>{
  if(last.current?.conditions===c.partyConditions&&last.current?.companions===c.partyCompanionHp)return;
  if(actions.some(a=>constructActions.some(x=>x.actorId===a.actorId)))return;
  const result=patients.length?planEmergencyRound(state,actions,selected,rollDie):undefined;
  const companionResult=constructs.length?planConstructEmergencyRound(live,c.partyCompanionHp,constructActions,rollDie,campaignElapsedSeconds(c.campaign,{sessionId:c.session.id,clock:c.restClock})):undefined;
  if(patients.length&&!result||constructs.length&&!companionResult||!result&&!companionResult)return;
  last.current={conditions:c.partyConditions,companions:c.partyCompanionHp};
  if(result){c.setPartyHp(result.hp);c.setPartyConditions(result.conditions);c.setPartyHeroPoints(result.heroPoints);c.setPartyDaily(result.daily);c.setConsumablesUsedByPc(result.used);if(result.casters)c.setPartyCasters(result.casters);}
  if(companionResult)c.setPartyCompanionHp(companionResult.entries);
  c.advanceClockWithFatigue(.1,'Recovery round');setLog([...(result?.messages??[]),...(companionResult?.messages??[])]);setHeroic([]);setAid([]);setConstructAid([]);
 };
 return <section className="p-5 max-w-xl mx-auto space-y-3 rounded-xl border border-red-400/40">
  <h2 className="font-bold">{patients.length?'Resolve Dying':downed(c)?'Party defeated':'Resolve sparking constructs'}</h2>
  {(patients.length||!downed(c)&&constructs.length)?<><p className="text-sm">Resolve one recovery round before continuing the expedition.</p>
  {patients.map(pc=><div key={pc.id} className="space-y-1"><p>{pc.name} — Dying {c.partyConditions[pc.id].find(x=>x.name==='Dying')?.value??1} · DC {sessionRecoveryDc(pc,c.partyConditions[pc.id].find(x=>x.name==='Dying')?.value??1)}</p>{(c.partyHeroPoints[pc.id]??0)>0&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={selected.includes(pc.id)} onChange={e=>setHeroic(old=>e.target.checked?[...old,pc.id]:old.filter(id=>id!==pc.id))}/>Use all Hero Points to stabilize</label>}</div>)}
  {options.length>0&&<div className="space-y-1"><p className="text-sm font-semibold">Emergency assistance</p>{options.map(o=><label key={JSON.stringify(o.action)} className="flex gap-2 text-sm"><input type="checkbox" checked={actions.some(a=>JSON.stringify(a)===JSON.stringify(o.action))} onChange={e=>{if(e.target.checked)setConstructAid(old=>old.filter(a=>a.actorId!==o.action.actorId));setAid(old=>e.target.checked?[...old.filter(a=>a.actorId!==o.action.actorId&&a.targetId!==o.action.targetId),o.action]:old.filter(a=>JSON.stringify(a)!==JSON.stringify(o.action)));}}/>{o.label}</label>)}</div>}
  {constructs.map(({comp,entry})=><p key={comp.id}>{comp.name} — Sparking {entry.breakage.sparking} · DC {10+entry.breakage.sparking}</p>)}
  {constructOptions.map(o=><label key={JSON.stringify(o.action)} className="flex gap-2 text-sm"><input type="checkbox" checked={constructActions.some(a=>JSON.stringify(a)===JSON.stringify(o.action))} onChange={e=>{if(e.target.checked)setAid(old=>old.filter(a=>a.actorId!==o.action.actorId));setConstructAid(old=>e.target.checked?[...old.filter(a=>a.actorId!==o.action.actorId&&a.companionId!==o.action.companionId),o.action]:old.filter(a=>JSON.stringify(a)!==JSON.stringify(o.action)));}}/>{o.label}</label>)}
  <button type="button" className="px-4 py-2 rounded bg-amber-400 text-black" onClick={round}>Resolve recovery round</button></>:<p className="text-sm">No conscious Pathfinders remain. Restore your last rest autosave.</p>}
  {log.map((s,i)=><p key={i} className="text-sm">{s}</p>)}
  <button type="button" className="block px-3 py-2 rounded border" onClick={()=>{if(!patients.length&&!constructs.length||window.confirm('Discard all progress since the last rest?'))c.onRestoreRest();}}>Reload last rest</button>
 </section>;
}
