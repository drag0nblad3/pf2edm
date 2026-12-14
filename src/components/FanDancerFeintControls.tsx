import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {fanFeintRequest,hasHeldDancerFan,planFanFeint} from '../lib/rules/integration/fanDancerFeint';

export function FanDancerFeintControls({context}:{context:TacticalBoardViewContext}){
 const [timing,setTiming]=useState<'before'|'after'|'none'>('before');
 const [destination,setDestination]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownedArchetypeGrant(a,'fanDancer'))return null;
 const g=boardStrikeGeometry();
 const choices=t&&hasHeldDancerFan(a)?Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'stride').entries()).filter(([key,cell])=>{
  if(cell.cost>10)return false;
  const [x,y]=key.split(',').map(Number);
  return planFanFeint(state,{actorId:a.id,targetId:t.id,timing,x,y},g).ok;
 }).map(([key])=>key):[];
 const selection=t?(timing==='none'?{actorId:a.id,targetId:t.id,timing,x:a.x,y:a.y}:choices.includes(destination)?{actorId:a.id,targetId:t.id,timing,x:Number(destination.split(',')[0]),y:Number(destination.split(',')[1])}:undefined):undefined;
 const allowed=!!selection&&planFanFeint(state,selection,g).ok&&canPay(a,1);
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Fan Dancer Feint · 1 action</div>
  <div className="text-[10px] text-[#9CA3AF]">Hold a reviewed weapon or magic fan, select an enemy, and optionally Stride up to 10 feet before or after your Feint.</div>
  <select className="w-full bg-black/30 text-xs" aria-label="Feint movement timing" value={timing} onChange={e=>{setTiming(e.target.value==='none'?'none':e.target.value==='after'?'after':'before');setDestination('');}}><option value="before">Stride, then Feint</option><option value="after">Feint, then Stride</option><option value="none">Air Feint without moving</option></select>
  {timing!=='none'&&<select className="w-full bg-black/30 text-xs" aria-label="Fan Feint destination" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{choices.map(k=><option key={k} value={k}>Square {k}</option>)}</select>}
  <button type="button" className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!allowed} onClick={()=>{if(!allowed||!selection)return;if(dispatchBoardTransaction(fanFeintRequest('board:fan-feint:'+(++pilotSequence.current),selection),g))setDestination('');}}>Fan Dancer Feint</button>
 </div>;
}
