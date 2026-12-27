import {readyCrystals} from '../lib/rules/integration/combatToolkits';
import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {ownsTreatCondition} from '../lib/rules/imports/archetypeRecovery';
import {computeReachableCells,getTileElevationFt} from '../lib/combatEngine';
import {withinCreatureReach} from '../lib/rules/combat/gridGeometry';
import {medicineChoices} from '../lib/playerRules';
import {assuranceResult} from '../lib/rules/exploration/medicineFeats';
import {persistentPoisonChoices} from '../lib/rules/integration/afflictionConditions';
import {firstAidChoices} from '../lib/rules/integration/nativeFirstAid';
import {conditionTreatmentChoices,preventativeTreatmentChoices} from '../lib/rules/integration/nativeConditionTreatment';
import {doctorsVisitationRequest,doctorsConditionVisitRequest,doctorsFirstAidVisitRequest,doctorsPoisonVisitRequest,treatPoisonRequest,treatConditionRequest,firstAidRequest,preventativeTreatmentRequest,previewBasicAction} from '../lib/rules/integration/basicCombatActions';

export function MedicVisitControls({context}:{context:TacticalBoardViewContext}){
 const [dc,setDc]=useState(15),[assured,setAssured]=useState(false);
 const [mode,setMode]=useState<'medicine'|'condition'|'first-aid'|'poison'>('medicine'),[conditionId,setConditionId]=useState(''),[aidMode,setAidMode]=useState<'stabilize'|'stop-bleeding'|'remove-tooth'>('stabilize'),[poisonId,setPoisonId]=useState('');
 const {activeCombatant,selectedTarget,activeActionsRemaining,storedCombatants,boardStrikeGeometry,combatantSnapshot,dispatchBoardTransaction,pilotSequence}=context;
 if(!activeCombatant)return null;
 const actor=storedCombatants.find(c=>c.id===activeCombatant.id);
 if(!actor)return null;
 const visit=!!ownedArchetypeGrant(actor,'doctorsVisitation'),treat=ownsTreatCondition(actor);
 const target=selectedTarget?.side==='pc'?storedCombatants.find(c=>c.id===selectedTarget.id):undefined;
 const geometry=boardStrikeGeometry();
 const rank=actor.skillRanks?.medicine??0,tiers=medicineChoices(rank);
 const aid=target&&Number.isSafeInteger(actor.skills?.medicine)?firstAidChoices(target):[];
 const poisons=target&&(rank>=2||readyCrystals(actor))?persistentPoisonChoices(target.conditions,target.id,geometry.strike?.nowSeconds):[];
 if(!visit&&!treat&&!aid.length&&!poisons.length)return null;
 const selected=tiers.some(t=>t.dc===dc)?dc:15;
 const canAssure=assuranceResult(actor,'medicine',actor.level,rank)!==undefined;
 const useAssurance=assured&&canAssure;
 const aidSelected=aid.find(a=>a.mode===aidMode)??aid[0];
 const poison=poisons.find(c=>c.id===poisonId)??poisons[0];
 const poisonMode=!!poison&&(mode==='poison'||!visit&&!treat&&!aidSelected);
 const firstAidMode=!poisonMode&&!!aidSelected&&(mode==='first-aid'||!visit&&!treat);
 const conditionMode=!poisonMode&&!firstAidMode&&treat&&(!visit||mode==='condition');
 const cost=conditionMode||firstAidMode?2:1;
 const conditions=target&&treat?conditionTreatmentChoices(actor,target):[];
 const condition=conditions.find(c=>c.id===conditionId)??conditions[0];
 const ready=!!target&&!target.defeated&&!!geometry.strike;
 const requestFor=(id:string,x:number,y:number,path:readonly string[])=>poisonMode?
   doctorsPoisonVisitRequest(id,actor.id,target!.id,x,y,poison!.id,useAssurance,path):firstAidMode?
   doctorsFirstAidVisitRequest(id,actor.id,target!.id,x,y,aidSelected!.mode,useAssurance,path):conditionMode?
   doctorsConditionVisitRequest(id,actor.id,target!.id,x,y,condition!.id,path):
   doctorsVisitationRequest(id,actor.id,target!.id,x,y,selected,useAssurance,path);
 const choices=ready&&target&&visit&&activeActionsRemaining>=cost&&!actor.flourishUsed&&(!conditionMode||condition)?
  [...computeReachableCells(actor,geometry.encounter,geometry.tileMap,storedCombatants,'stride').entries()].flatMap(([key,cell])=>{
    const [x,y]=key.split(',').map(Number);
    const moved={...actor,x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)};
    if(cell.path.length<2||!withinCreatureReach(moved,target.id===actor.id?moved:target,5))return [];
    const preview=previewBasicAction(combatantSnapshot,requestFor('preview:doctor-visit',x,y,cell.path),geometry);
    return preview.route==='resolver'&&preview.result.allowed?[{x,y,path:cell.path,cost:cell.cost}]:[];
  }).sort((a,b)=>a.cost-b.cost||a.y-b.y||a.x-b.x):[];
 const directRequest=(id:string)=>!target?undefined:poisonMode&&poison?treatPoisonRequest(id,actor.id,target.id,poison.id,useAssurance):firstAidMode&&aidSelected?firstAidRequest(id,actor.id,target.id,aidSelected.mode,useAssurance):conditionMode&&condition?treatConditionRequest(id,actor.id,target.id,condition.id):undefined;
 const preventive=target?preventativeTreatmentChoices(actor,target).filter(name=>{
  const preview=previewBasicAction(combatantSnapshot,preventativeTreatmentRequest('preview:preventative',actor.id,target.id,name),geometry);
  return preview.route==='resolver'&&preview.result.allowed;
 }):[];
 const directCandidate=directRequest('preview:direct-medicine');
 const direct=ready&&activeActionsRemaining>=cost&&directCandidate?previewBasicAction(combatantSnapshot,directCandidate,geometry):undefined;
 const directButton=direct?.route==='resolver'&&direct.result.allowed?<button type="button" className="rounded bg-[#D4A24C] text-[#11141B] px-2 py-2 font-semibold" onClick={()=>{const request=directRequest('board:direct-medicine:'+(++pilotSequence.current));if(request)dispatchBoardTransaction(request,boardStrikeGeometry());}}>Treat without moving ({cost}◆)</button>:null;
 return <section className="rounded-lg border border-white/15 bg-[#11141B] p-2 space-y-2 text-xs">
   <div className="flex justify-between gap-2"><strong className="text-[#F3F4F6]">{visit?"Doctor's Visitation":treat?'Treat Condition':poisonMode?'Treat Poison':'Administer First Aid'}</strong><span className="text-[#E5B85C]">{cost}◆{visit?' · movement uses Flourish':''}</span></div>
   <p className="text-[#B4BAC6]">Select a party member on the map. Choose a treatment{visit?' and a reachable destination adjacent to that patient':''}.</p>
   {target&&<div className="text-white">Patient: {target.name}</div>}
   {(visit||treat||aid.length>0&&poisons.length>0)&&<div className="flex flex-wrap gap-1">
     {visit&&<button type="button" aria-pressed={!conditionMode&&!firstAidMode&&!poisonMode} className="rounded bg-white/10 text-white p-2" onClick={()=>setMode('medicine')}>Battle Medicine</button>}
     {treat&&<button type="button" aria-pressed={conditionMode} className="rounded bg-white/10 text-white p-2" onClick={()=>setMode('condition')}>Treat Condition</button>}
     {!!poisons.length&&<button type="button" aria-pressed={poisonMode} className="rounded bg-white/10 text-white p-2" onClick={()=>setMode('poison')}>Treat Poison</button>}
     {!!aid.length&&<button type="button" aria-pressed={firstAidMode} className="rounded bg-white/10 text-white p-2" onClick={()=>setMode('first-aid')}>First Aid</button>}
   </div>}
   {poisonMode?<div className="space-y-1"><label className="text-[#B4BAC6]">Poison <select aria-label="Poison source" value={poison!.id} onChange={e=>setPoisonId(e.target.value)} className="bg-[#1A1F2B] text-white rounded p-1">{poisons.map(c=><option key={c.id} value={c.id}>{c.source.replace(/^poison:/,'').replace(/-/g,' ')} · DC {c.dc}</option>)}</select></label>{canAssure&&<label className="text-white"><input type="checkbox" checked={useAssurance} onChange={e=>setAssured(e.target.checked)}/> Assurance</label>}{directButton}</div>:firstAidMode?<div className="space-y-1">
     <label className="text-[#B4BAC6]">Aid <select aria-label="First Aid mode" className="bg-[#1A1F2B] text-white rounded p-1" value={aidSelected!.mode} onChange={e=>setAidMode(e.target.value as 'stabilize'|'stop-bleeding'|'remove-tooth')}>{aid.map(a=><option key={a.mode} value={a.mode}>{a.mode==='stabilize'?'Stabilize':a.mode==='remove-tooth'?'Remove embedded tooth':'Stop Bleeding'} · DC {a.dc}</option>)}</select></label>
     {canAssure&&<label className="text-white"><input type="checkbox" checked={useAssurance} onChange={e=>setAssured(e.target.checked)}/> Assurance</label>}
     {directButton}
   </div>:conditionMode?<div className="space-y-1">
     {condition?<label className="text-[#B4BAC6]">Effect <select aria-label="Condition source" className="bg-[#1A1F2B] text-white rounded p-1 max-w-full" value={condition.id} onChange={e=>setConditionId(e.target.value)}>{conditions.map(c=><option key={c.id} value={c.id}>{c.condition.name} {c.condition.value} · DC {c.dc} · {storedCombatants.find(a=>a.id===c.condition.sourceId)?.name??c.condition.sourceId}</option>)}</select></label>:<p className="text-[#B4BAC6]">No treatable condition with a known source rank and DC.</p>}
     {directButton}
   </div>:<div className="flex flex-wrap items-center gap-2">
     <label className="text-[#B4BAC6]">Medicine DC <select aria-label="Visitation Medicine DC" className="bg-[#1A1F2B] text-white rounded p-1" value={selected} onChange={e=>setDc(Number(e.target.value))}>{tiers.map(t=><option key={t.dc} value={t.dc}>{t.dc}</option>)}</select></label>
     {canAssure&&<label className="text-white"><input type="checkbox" checked={useAssurance} onChange={e=>setAssured(e.target.checked)}/> Assurance</label>}
   </div>}
   {!!preventive.length&&target&&<div className="space-y-1"><strong className="text-white">Preventative Treatment (2◆)</strong><p className="text-[#B4BAC6]">Prepare a secret check against the next matching condition within one minute.</p><div className="flex flex-wrap gap-1">{preventive.map(name=><button type="button" key={name} className="rounded bg-white/10 text-white p-2" onClick={()=>dispatchBoardTransaction(preventativeTreatmentRequest('board:preventative:'+(++pilotSequence.current),actor.id,target.id,name),boardStrikeGeometry())}>{name}</button>)}</div></div>}
   {visit&&(choices.length?<div className="flex flex-wrap gap-1">{choices.map(c=><button type="button" key={c.x+','+c.y} className="rounded bg-[#D4A24C] text-[#11141B] px-2 py-2 font-semibold" onClick={()=>dispatchBoardTransaction(requestFor('board:doctor-visit:'+(++pilotSequence.current),c.x,c.y,c.path),boardStrikeGeometry())}>({c.x+1}, {c.y+1}) · {c.cost} ft</button>)}</div>:
    <p className="text-[#B4BAC6]">{actor.flourishUsed?'Flourish already spent this turn.':!target?'Select a living party member.':'No legal native movement and treatment combination is available.'}</p>)}
 </section>;
}
