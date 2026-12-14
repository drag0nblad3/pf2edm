import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {planGroundMovement,projectGroundMove} from '../lib/rules/integration/groundMovement';
import {ownsBeastCharge,planSuddenCharge,beastChargeBonus} from '../lib/rules/integration/suddenCharge';
import {suddenChargeRequest} from '../lib/rules/integration/basicCombatActions';
const point=(s:string)=>{const [x,y]=s.split(',').map(Number);return {x,y};};
export function BeastChargeControls({context}:{context:TacticalBoardViewContext}){
 const [first,setFirst]=useState(''),[second,setSecond]=useState(''),[weaponId,setWeaponId]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownsBeastCharge(a))return null;
 const g=boardStrikeGeometry();
 const choices=Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'stride').keys()).filter(k=>k!==a.x+','+a.y);
 const p=choices.includes(first)?planGroundMovement(state,a.id,'stride',point(first).x,point(first).y,g):undefined;
 const projected=p?.route==='resolver'?projectGroundMove(state,a.id,p,g):undefined;
 const actor=projected?.find(c=>c.id===a.id);
 const weapon=a.weapons.find(w=>w.id===weaponId&&!w.isRanged);
 const selection=t&&weapon&&first&&second?{actorId:a.id,first:point(first),second:point(second),strike:{targetId:t.id,weaponId:weapon.id}}:undefined;
 const seconds=actor&&projected&&t&&weapon?Array.from(computeReachableCells(actor,g.encounter,g.tileMap,projected,'stride').keys()).filter(k=>k!==first&&planSuddenCharge(state,{actorId:a.id,first:point(first),second:point(k),strike:{targetId:t.id,weaponId:weapon.id}},g,true).ok):[];
 const plan=selection&&seconds.includes(second)?planSuddenCharge(state,selection,g,true):undefined;
 const ready=!!plan?.ok&&canPay(a,2);
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Beast's Charge · 2 actions</div>
  <div className="text-[10px] text-[#9CA3AF]">Select a foe, weapon and two Stride destinations.</div>
  <select aria-label="Charge weapon" className="w-full bg-black/30 text-xs" value={weaponId} onChange={e=>{setWeaponId(e.target.value);setSecond('');}}><option value="">Choose weapon</option>{a.weapons.filter(w=>!w.isRanged).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
  <select aria-label="First Stride destination" className="w-full bg-black/30 text-xs" value={first} onChange={e=>{setFirst(e.target.value);setSecond('');}}><option value="">First Stride</option>{choices.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <select aria-label="Second Stride destination" className="w-full bg-black/30 text-xs" value={second} onChange={e=>setSecond(e.target.value)}><option value="">Second Stride</option>{seconds.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" disabled={!ready} className="min-h-[44px] px-2 rounded border border-white/20 text-xs disabled:opacity-40" onClick={()=>{if(ready&&selection&&dispatchBoardTransaction(suddenChargeRequest('board:beast-charge:'+(++pilotSequence.current),selection,true),g)){setFirst('');setSecond('');}}}>Stride twice, then Strike{plan?.ok&&beastChargeBonus([plan.first.path,plan.second.path])?' (+1 circumstance)':''}</button>
 </div>;
}
