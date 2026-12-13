import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {fanFeintRequest,holdsReviewedFan,planFanFeint} from '../lib/rules/integration/fanDancerFeint';

export function FanDancerFeintControls({context}:{context:TacticalBoardViewContext}){
 const [order,setOrder]=useState<'before'|'after'|'none'>('before'),[destination,setDestination]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownedArchetypeGrant(a,'fanDancer'))return null;
 const g=boardStrikeGeometry();
 const choices=t&&order!=='none'&&holdsReviewedFan(a)?Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'stride').keys()).filter(key=>{
   const [x,y]=key.split(',').map(Number);return planFanFeint(state,{actorId:a.id,targetId:t.id,order,x,y},g).ok;
 }):[];
 const allowed=!!t&&canPay(a,1)&&(order==='none'?planFanFeint(state,{actorId:a.id,targetId:t.id,order,x:a.x,y:a.y},g).ok:choices.includes(destination));
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Fan Dancer · moving Feint · 1 action</div>
  <div className="text-[10px] text-[#9CA3AF]">{!holdsReviewedFan(a)?'Hold a reviewed weapon or magic fan.':'Select an enemy and optionally a Stride costing up to 10 feet.'}</div>
  <select className="w-full bg-black/30 text-xs" aria-label="Movement order" value={order} onChange={e=>{setOrder(e.target.value==='none'?'none':e.target.value==='after'?'after':'before');setDestination('');}}><option value="none">Air Feint without movement</option><option value="before">Stride before Feint</option><option value="after">Stride after Feint</option></select>
  <select className="w-full bg-black/30 text-xs" aria-label="Stride destination" disabled={order==='none'} value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{choices.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" disabled={!allowed} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" onClick={()=>{if(!allowed||!t)return;const [x,y]=order==='none'?[a.x,a.y]:destination.split(',').map(Number);if(dispatchBoardTransaction(fanFeintRequest('board:fan-feint:'+(++pilotSequence.current),{actorId:a.id,targetId:t.id,order,x,y}),g))setDestination('');}}>{order==='none'?'Air Feint':order==='before'?'Stride, Feint':'Feint, Stride'}</button>
 </div>;
}
