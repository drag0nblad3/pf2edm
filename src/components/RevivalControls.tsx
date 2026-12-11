import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownsResuscitate} from '../lib/rules/imports/archetypeRecovery';
import {recentOrdinaryDeath} from '../lib/rules/integration/dyingState';
import {resuscitateRequest,previewBasicAction} from '../lib/rules/integration/basicCombatActions';
import {assuranceResult} from '../lib/rules/exploration/medicineFeats';

export function RevivalControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant,storedCombatants,combatantSnapshot,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
 const [patientId,setPatientId]=useState(''),[willingPatient,setWillingPatient]=useState(''),[assured,setAssured]=useState(false);
 const actor=storedCombatants.find(c=>c.id===activeCombatant?.id);
 if(!actor||!ownsResuscitate(actor))return null;
 const geometry=boardStrikeGeometry();
 const candidates=storedCombatants.filter(c=>c.side==='pc'&&c.id!==actor.id&&recentOrdinaryDeath(c,geometry.strike?.nowSeconds));
 const patient=candidates.find(c=>c.id===patientId)??candidates[0];
 const willing=!!patient&&willingPatient===patient.id;
 const canAssure=assuranceResult(actor,'medicine',actor.level,actor.skillRanks?.medicine??0)!==undefined;
 const useAssured=assured&&canAssure;
 const preview=patient?previewBasicAction(combatantSnapshot,resuscitateRequest('preview:revive',actor.id,patient.id,true,useAssured),geometry):undefined;
 const allowed=preview?.route==='resolver'&&preview.result.allowed;
 return <section className="rounded-lg border border-white/15 bg-[#11141B] p-2 space-y-2 text-xs">
   <strong className="text-white">Resuscitate (3◆)</strong>
   <p className="text-[#B4BAC6]">Attempt Medicine DC 40 on a willing, recently deceased party member. A failed attempt still grants one day of immunity.</p>
   {patient?<><select aria-label="Revival patient" className="bg-[#1A1F2B] text-white rounded p-1" value={patient.id} onChange={e=>{setPatientId(e.target.value);setWillingPatient('');}}>{candidates.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
   <label className="flex items-center gap-1 text-white"><input type="checkbox" checked={willing} onChange={e=>setWillingPatient(e.target.checked?patient.id:'')}/> Patient is willing to return</label>
   {canAssure&&<label className="flex items-center gap-1 text-white"><input type="checkbox" checked={useAssured} onChange={e=>setAssured(e.target.checked)}/> Assurance</label>}
   <button type="button" disabled={!allowed||!willing} className="rounded bg-[#D4A24C] text-[#11141B] disabled:opacity-50 px-2 py-2 font-semibold" onClick={()=>{
    dispatchBoardTransaction(resuscitateRequest('board:revive:'+(++pilotSequence.current),actor.id,patient.id,willing,useAssured),boardStrikeGeometry());
    setWillingPatient('');
   }}>Attempt revival</button>
   {!allowed&&<p className="text-[#B4BAC6]">No legal revival: check adjacency, toolkit, actions, immunity and supported resources.</p>}</>:<p className="text-[#B4BAC6]">No recent ordinary death within the three-round window.</p>}
 </section>;
}
