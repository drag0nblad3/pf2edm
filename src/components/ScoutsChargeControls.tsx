import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {withinCreatureReach} from '../lib/rules/combat/gridGeometry';
import {meleeReachFt} from '../lib/rules/combat/sizeEffects';
import {getTileElevationFt} from '../lib/combatEngine';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {planScoutsCharge,scoutsChargeRequest} from '../lib/rules/integration/scoutsCharge';

export function ScoutsChargeControls({context}:{context:TacticalBoardViewContext}){
 const [skill,setSkill]=useState<'stealth'|'deception'>('stealth');
 const [weaponId,setWeaponId]=useState('');
 const [destination,setDestination]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownedArchetypeGrant(a,'scoutCharge'))return null;
 const g=boardStrikeGeometry(),weapon=a.weapons.find(w=>w.id===weaponId);
 const choices=t&&weapon&&!a.flourishUsed?Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'stride').keys()).filter(key=>{
  const [x,y]=key.split(',').map(Number);
  if(!withinCreatureReach({...a,x,y,zFt:getTileElevationFt(x,y,g.tileMap)},t,meleeReachFt(a)))return false;
  return planScoutsCharge(state,{actorId:a.id,targetId:t.id,weaponId,x,y,skill},g).ok;
 }):[];
 const allowed=!!t&&!!weapon&&choices.includes(destination)&&canPay(a,2)&&!a.flourishUsed;
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Scout's Charge · 2 actions · Flourish</div>
  <div className="text-[10px] text-[#9CA3AF]">Select an enemy, weapon, Feint skill and reachable destination.</div>
  <select className="w-full bg-black/30 text-xs" aria-label="Feint skill" value={skill} onChange={e=>{setSkill(e.target.value==='deception'?'deception':'stealth');setDestination('');}}><option value="stealth">Stealth</option><option value="deception">Deception</option></select>
  <select className="w-full bg-black/30 text-xs" aria-label="Strike weapon" value={weaponId} onChange={e=>{setWeaponId(e.target.value);setDestination('');}}><option value="">Choose weapon</option>{a.weapons.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
  <select className="w-full bg-black/30 text-xs" aria-label="Stride destination" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{choices.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!allowed} onClick={()=>{if(!allowed||!t)return;const [x,y]=destination.split(',').map(Number);if(dispatchBoardTransaction(scoutsChargeRequest('board:scouts-charge:'+(++pilotSequence.current),{actorId:a.id,targetId:t.id,weaponId,x,y,skill}),g))setDestination('');}}>Stride, Feint, Strike</button>
 </div>;
}
