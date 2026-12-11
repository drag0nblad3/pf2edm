import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {ownsTreatCondition} from '../lib/rules/imports/archetypeRecovery';
import {computeReachableCells,getTileElevationFt} from '../lib/combatEngine';
import {withinCreatureReach} from '../lib/rules/combat/gridGeometry';
import {medicineChoices} from '../lib/playerRules';
import {assuranceResult} from '../lib/rules/exploration/medicineFeats';
import {conditionTreatmentChoices} from '../lib/rules/integration/nativeConditionTreatment';
import {doctorsVisitationRequest,doctorsConditionVisitRequest,treatConditionRequest,previewBasicAction} from '../lib/rules/integration/basicCombatActions';

export function MedicVisitControls({context}:{context:TacticalBoardViewContext}){
 const [dc,setDc]=useState(15),[assured,setAssured]=useState(false);
 const [mode,setMode]=useState<'medicine'|'condition'>('medicine'),[conditionId,setConditionId]=useState('');
 const {activeCombatant,selectedTarget,activeActionsRemaining,storedCombatants,boardStrikeGeometry,combatantSnapshot,dispatchBoardTransaction,pilotSequence}=context;
 if(!activeCombatant)return null;
 const actor=storedCombatants.find(c=>c.id===activeCombatant.id);
 if(!actor)return null;
 const visit=!!ownedArchetypeGrant(actor,'doctorsVisitation'),treat=ownsTreatCondition(actor);
 if(!visit&&!treat)return null;
 const target=selectedTarget?.side==='pc'?storedCombatants.find(c=>c.id===selectedTarget.id):undefined;
 const geometry=boardStrikeGeometry();
 const rank=actor.skillRanks?.medicine??0,tiers=medicineChoices(rank);
 const selected=tiers.some(t=>t.dc===dc)?dc:15;
 const canAssure=assuranceResult(actor,'medicine',actor.level,rank)!==undefined;
 const useAssurance=assured&&canAssure;
 const conditionMode=treat&&(!visit||mode==='condition');
 const conditions=target&&treat?conditionTreatmentChoices(actor,target):[];
 const condition=conditions.find(c=>c.id===conditionId)??conditions[0];
 const ready=!!target&&!target.defeated&&!!geometry.strike;
 const requestFor=(id:string,x:number,y:number,path:readonly string[])=>conditionMode?
   doctorsConditionVisitRequest(id,actor.id,target!.id,x,y,condition!.id,path):
   doctorsVisitationRequest(id,actor.id,target!.id,x,y,selected,useAssurance,path);
 const choices=ready&&target&&visit&&activeActionsRemaining>=(conditionMode?2:1)&&!actor.flourishUsed&&(!conditionMode||condition)?
  [...computeReachableCells(actor,geometry.encounter,geometry.tileMap,storedCombatants,'stride').entries()].flatMap(([key,cell])=>{
    const [x,y]=key.split(',').map(Number);
    const moved={...actor,x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)};
    if(cell.path.length<2||!withinCreatureReach(moved,target.id===actor.id?moved:target,5))return [];
    const preview=previewBasicAction(combatantSnapshot,requestFor('preview:doctor-visit',x,y,cell.path),geometry);
    return preview.route==='resolver'&&preview.result.allowed?[{x,y,path:cell.path,cost:cell.cost}]:[];
  }).sort((a,b)=>a.cost-b.cost||a.y-b.y||a.x-b.x):[];
 const direct=ready&&target&&conditionMode&&condition&&activeActionsRemaining>=2?
    previewBasicAction(combatantSnapshot,treatConditionRequest('preview:treat-condition',actor.id,target.id,condition.id),geometry):undefined;
 return <section className="rounded-lg border border-white/15 bg-[#11141B] p-2 space-y-2 text-xs">
   <div className="flex justify-between gap-2"><strong className="text-[#F3F4F6]">{visit?"Doctor's Visitation":"Treat Condition"}</strong><span className="text-[#E5B85C]">{conditionMode?'2◆':'1◆'}{visit?' · movement uses Flourish':''}</span></div>
   <p className="text-[#B4BAC6]">Select a party member on the map. Choose a treatment{visit?' and a reachable destination adjacent to that patient':''}.</p>
   {target&&<div className="text-white">Patient: {target.name}</div>}
   {visit&&treat&&<div className="flex gap-1">
     <button type="button" aria-pressed={!conditionMode} className="rounded bg-white/10 text-white p-2" onClick={()=>setMode('medicine')}>Battle Medicine</button>
     <button type="button" aria-pressed={conditionMode} className="rounded bg-white/10 text-white p-2" onClick={()=>setMode('condition')}>Treat Condition</button>
   </div>}
   {conditionMode?<div className="space-y-1">
     {condition?<label className="text-[#B4BAC6]">Effect <select aria-label="Condition source" className="bg-[#1A1F2B] text-white rounded p-1 max-w-full" value={condition.id} onChange={e=>setConditionId(e.target.value)}>{conditions.map(c=><option key={c.id} value={c.id}>{c.condition.name} {c.condition.value} · DC {c.dc} · {storedCombatants.find(a=>a.id===c.condition.sourceId)?.name??c.condition.sourceId}</option>)}</select></label>:<p className="text-[#B4BAC6]">No treatable condition with a known source rank and DC.</p>}
     {direct?.route==='resolver'&&direct.result.allowed&&condition&&target&&<button type="button" className="rounded bg-[#D4A24C] text-[#11141B] px-2 py-2 font-semibold" onClick={()=>dispatchBoardTransaction(treatConditionRequest('board:treat-condition:'+(++pilotSequence.current),actor.id,target.id,condition.id),boardStrikeGeometry())}>Treat without moving (2◆)</button>}
   </div>:<div className="flex flex-wrap items-center gap-2">
     <label className="text-[#B4BAC6]">Medicine DC <select aria-label="Visitation Medicine DC" className="bg-[#1A1F2B] text-white rounded p-1" value={selected} onChange={e=>setDc(Number(e.target.value))}>{tiers.map(t=><option key={t.dc} value={t.dc}>{t.dc}</option>)}</select></label>
     {canAssure&&<label className="text-white"><input type="checkbox" checked={useAssurance} onChange={e=>setAssured(e.target.checked)}/> Assurance</label>}
   </div>}
   {visit&&(choices.length?<div className="flex flex-wrap gap-1">{choices.map(c=><button type="button" key={c.x+','+c.y} className="rounded bg-[#D4A24C] text-[#11141B] px-2 py-2 font-semibold" onClick={()=>dispatchBoardTransaction(requestFor('board:doctor-visit:'+(++pilotSequence.current),c.x,c.y,c.path),boardStrikeGeometry())}>({c.x+1}, {c.y+1}) · {c.cost} ft</button>)}</div>:
    <p className="text-[#B4BAC6]">{actor.flourishUsed?'Flourish already spent this turn.':!target?'Select a living party member.':'No legal native movement and treatment combination is available.'}</p>)}
 </section>;
}
