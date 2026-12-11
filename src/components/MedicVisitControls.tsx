import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {computeReachableCells,getTileElevationFt} from '../lib/combatEngine';
import {withinCreatureReach} from '../lib/rules/combat/gridGeometry';
import {medicineChoices} from '../lib/playerRules';
import {assuranceResult} from '../lib/rules/exploration/medicineFeats';
import {doctorsVisitationRequest,previewBasicAction} from '../lib/rules/integration/basicCombatActions';

export function MedicVisitControls({context}:{context:TacticalBoardViewContext}){
 const [dc,setDc]=useState(15),[assured,setAssured]=useState(false);
 const {activeCombatant,selectedTarget,activeActionsRemaining,storedCombatants,boardStrikeGeometry,combatantSnapshot,dispatchBoardTransaction,pilotSequence}=context;
 if(!activeCombatant||!ownedArchetypeGrant(activeCombatant,'doctorsVisitation'))return null;
 const actor=storedCombatants.find(c=>c.id===activeCombatant.id);
 const target=selectedTarget?.side==='pc'&&storedCombatants.find(c=>c.id===selectedTarget.id);
 const geometry=boardStrikeGeometry();
 if(!actor)return null;
 const rank=actor.skillRanks?.medicine??0,tiers=medicineChoices(rank);
 const selected=tiers.some(t=>t.dc===dc)?dc:15;
 const canAssure=assuranceResult(actor,'medicine',actor.level,rank)!==undefined;
 const useAssurance=assured&&canAssure;
 const choices=target&&!target.defeated&&geometry.strike&&activeActionsRemaining>=1&&!actor.flourishUsed?
  [...computeReachableCells(actor,geometry.encounter,geometry.tileMap,storedCombatants,'stride').entries()].flatMap(([key,cell])=>{
    const [x,y]=key.split(',').map(Number);
    if(cell.path.length<2||!withinCreatureReach({...actor,x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)},target.id===actor.id?{...actor,x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)}:target,5))return [];
    const request=doctorsVisitationRequest('preview:doctor-visit',actor.id,target.id,x,y,selected,useAssurance,cell.path);
    const preview=previewBasicAction(combatantSnapshot,request,geometry);
    return preview.route==='resolver'&&preview.result.allowed?[{x,y,path:cell.path,cost:cell.cost}]:[];
  }).sort((a,b)=>a.cost-b.cost||a.y-b.y||a.x-b.x):[];
 return <section className="rounded-lg border border-white/15 bg-[#11141B] p-2 space-y-2 text-xs">
   <div className="flex justify-between gap-2"><strong className="text-[#F3F4F6]">Doctor's Visitation</strong><span className="text-[#E5B85C]">1◆ · Flourish</span></div>
   <p className="text-[#B4BAC6]">Select a party member on the map, then choose a Medicine DC and a reachable destination adjacent to that patient. Stride and Battle Medicine resolve together.</p>
   {target&&<div className="text-white">Patient: {target.name}</div>}
   <div className="flex flex-wrap items-center gap-2">
     <label className="text-[#B4BAC6]">Medicine DC <select aria-label="Visitation Medicine DC" className="bg-[#1A1F2B] text-white rounded p-1" value={selected} onChange={e=>setDc(Number(e.target.value))}>{tiers.map(t=><option key={t.dc} value={t.dc}>{t.dc}</option>)}</select></label>
     {canAssure&&<label className="text-white"><input type="checkbox" checked={useAssurance} onChange={e=>setAssured(e.target.checked)}/> Assurance</label>}
   </div>
   {choices.length?<div className="flex flex-wrap gap-1">{choices.map(c=><button type="button" key={c.x+','+c.y} className="rounded bg-[#D4A24C] text-[#11141B] px-2 py-2 font-semibold" onClick={()=>{
     if(!target)return;
     dispatchBoardTransaction(doctorsVisitationRequest('board:doctor-visit:'+(++pilotSequence.current),actor.id,target.id,c.x,c.y,selected,useAssurance,c.path),boardStrikeGeometry());
   }}>({c.x+1}, {c.y+1}) · {c.cost} ft</button>)}</div>:
    <p className="text-[#B4BAC6]">{actor.flourishUsed?'Flourish already spent this turn.':!target?'Select a living party member.':'No legal native movement and treatment combination is available.'}</p>}
 </section>;
}
