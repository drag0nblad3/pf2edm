import {useState} from 'react';
import type {SessionRunnerViewContext} from './SessionRunner';
import {campaignSpiritOwners,spiritBondSceneAllowed,terrainSpiritId} from '../lib/campaigns/spiritBondActivity';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {campaignElapsedSeconds} from '../lib/campaigns/campaignElapsedTime';

export function SessionSpiritBondPanel({context}:{context:SessionRunnerViewContext}){
 const {liveParty,currentNode,currentRestRules,session,campaign,restClock,handleSpiritBond,handleSpiritSeverance}=context;
 const [ownerChoice,setOwnerChoice]=useState('');
 const [targetChoice,setTargetChoice]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [message,setMessage]=useState('');
 const owners=campaignSpiritOwners(liveParty);
 if(!owners.length||!spiritBondSceneAllowed(currentNode,currentRestRules.availability))return null;
 const owner=owners.find(p=>p.id===ownerChoice)??owners[0];
 const targets=liveParty.filter(p=>p.id!==owner.id&&canParticipate(p));
 const target=targets.find(p=>p.id===targetChoice);
 const terrain=targetChoice===':current-terrain';
 const bond=owner.daily?.rivethunSpiritBond;
 const boundName=bond?.kind==='creature'?liveParty.find(p=>p.id===bond.targetId)?.name??'Previously bonded creature':bond?.targetId===terrainSpiritId(session.id,currentNode.id)?currentNode.location:'Previously bonded terrain';
 const clockAvailable=campaignElapsedSeconds(campaign,{sessionId:session.id,clock:restClock})!==undefined;
 const reset=()=>{setConfirmed(false);setMessage('');};
 return <section className="border-t border-white/10 pt-3 space-y-2">
  <strong>Bond with Spirit · 10 minutes</strong>
  <p className="text-[#9CA3AF]">Choose a willing adjacent party member or a spirit in the terrain you occupy. This replaces any prior bond. Confirm the uninterrupted activity at the table.</p>
  <label className="flex flex-wrap gap-2 items-center">Emissary
   <select value={owner.id} onChange={e=>{setOwnerChoice(e.target.value);setTargetChoice('');reset();}} className="bg-[#11141B] border border-white/15 rounded p-2">
    {owners.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
   </select>
  </label>
  {bond&&<p>Current bond: {boundName}</p>}
  <label className="flex flex-wrap gap-2 items-center">Spirit
   <select value={targetChoice} onChange={e=>{setTargetChoice(e.target.value);reset();}} className="bg-[#11141B] border border-white/15 rounded p-2">
    <option value="">Choose a spirit</option>
    <option value=":current-terrain">Current terrain</option>
    {targets.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
   </select>
  </label>
  {(terrain||target)&&<label className="flex gap-2 items-start"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>{terrain?'Confirm the emissary occupies this terrain throughout the activity.':'Confirm the creature is willing and adjacent throughout the activity.'}</label>}
  <button type="button" disabled={!clockAvailable||!confirmed||(!target&&!terrain)} onClick={()=>{
    const success=terrain?handleSpiritBond(owner.id,{kind:'terrain',currentTerrain:true}):!!target&&handleSpiritBond(owner.id,{kind:'creature',targetId:target.id,adjacentAndWilling:true});
    setMessage(success?'Bond formed. Ten minutes elapsed.':'Bond unavailable; no time spent.');setConfirmed(false);
  }} className="rounded bg-[#D4A24C] text-[#11141B] font-semibold px-3 py-2 disabled:opacity-40">Bond (10 min)</button>
  {!clockAvailable&&<p>Campaign time is unavailable in this save.</p>}
  {bond&&<div className="flex flex-wrap gap-2">
    <button type="button" onClick={()=>setMessage(handleSpiritSeverance(owner.id,'voluntary')?'Bond ended.':'Bond unavailable.')} className="border border-white/20 rounded px-2 py-1">Sever bond</button>
    <button type="button" disabled={!clockAvailable} onClick={()=>setMessage(handleSpiritSeverance(owner.id,'separated')?'Bond severed by distance.':'Bond unavailable.')} className="border border-white/20 rounded px-2 py-1 disabled:opacity-40">Confirm separated by more than 1 mile</button>
  </div>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
