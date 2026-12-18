import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {withinCreatureReach} from '../lib/rules/combat/gridGeometry';
import {meleeReachFt} from '../lib/rules/combat/sizeEffects';
import {getTileElevationFt} from '../lib/combatEngine';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {ownsUnderhandedAssault,planUnderhandedAssault,underhandedAssaultRequest} from '../lib/rules/integration/underhandedAssault';

export function UnderhandedAssaultControls({context}:{context:TacticalBoardViewContext}){
 const [weaponId,setWeaponId]=useState('');
 const [destination,setDestination]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownsUnderhandedAssault(a))return null;
 const g=boardStrikeGeometry(),weapon=a.weapons.find(w=>w.id===weaponId&&!w.isRanged);
 const choices=t&&weapon?Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'sneak').keys()).filter(key=>{
  const [x,y]=key.split(',').map(Number);
  if(!withinCreatureReach({...a,x,y,zFt:getTileElevationFt(x,y,g.tileMap)},t,meleeReachFt(a,weapon)))return false;
  return planUnderhandedAssault(state,{actorId:a.id,targetId:t.id,weaponId,x,y},g).ok;
 }):[];
 const allowed=!!t&&!!weapon&&choices.includes(destination)&&canPay(a,2);
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Underhanded Assault · 2 actions</div>
  <div className="text-[10px] text-[#9CA3AF]">Select a foe next to an ally, a melee weapon and a Sneak destination. Stealth at −2 as though hidden; Strike on a success.</div>
  <select className="w-full bg-black/30 text-xs" aria-label="Strike weapon" value={weaponId} onChange={e=>{setWeaponId(e.target.value);setDestination('');}}><option value="">Choose weapon</option>{a.weapons.filter(w=>!w.isRanged).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
  <select className="w-full bg-black/30 text-xs" aria-label="Sneak destination" value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose destination</option>{choices.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!allowed} onClick={()=>{if(!allowed||!t)return;const [x,y]=destination.split(',').map(Number);if(dispatchBoardTransaction(underhandedAssaultRequest('board:underhanded-assault:'+(++pilotSequence.current),{actorId:a.id,targetId:t.id,weaponId,x,y}),g))setDestination('');}}>Sneak, then Strike</button>
 </div>;
}
