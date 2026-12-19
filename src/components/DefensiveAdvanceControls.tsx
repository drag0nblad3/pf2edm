import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {ownsDefensiveAdvance,planSuddenCharge} from '../lib/rules/integration/suddenCharge';
import {defensiveAdvanceRequest} from '../lib/rules/integration/basicCombatActions';
const point=(s:string)=>{const [x,y]=s.split(',').map(Number);return {x,y};};
/** Defensive Advance: Raise a Shield, Stride, then an optional melee Strike. */
export function DefensiveAdvanceControls({context}:{context:TacticalBoardViewContext}){
 const [square,setSquare]=useState(''),[weaponId,setWeaponId]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||!ownsDefensiveAdvance(a))return null;
 const g=boardStrikeGeometry();
 const squares=Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'stride').keys()).filter(k=>k!==a.x+','+a.y&&planSuddenCharge(state,{actorId:a.id,first:point(k),second:point(k)},g,'defensive').ok);
 const weapon=a.weapons.find(w=>w.id===weaponId&&!w.isRanged);
 const strike=t&&weapon?{targetId:t.id,weaponId:weapon.id}:undefined;
 const selection=square?{actorId:a.id,first:point(square),...(strike?{strike}:{})}:undefined;
 const plan=selection?planSuddenCharge(state,{...selection,second:selection.first},g,'defensive'):undefined;
 const ready=!!plan?.ok&&canPay(a,2);
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Defensive Advance · 2 actions</div>
  <div className="text-[10px] text-[#9CA3AF]">Raise your shield and Stride. Pick a weapon and select a foe to Strike it if it ends in reach.</div>
  <select aria-label="Defensive Advance weapon" className="w-full bg-black/30 text-xs" value={weaponId} onChange={e=>setWeaponId(e.target.value)}><option value="">No Strike</option>{a.weapons.filter(w=>!w.isRanged).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
  <select aria-label="Defensive Advance destination" className="w-full bg-black/30 text-xs" value={square} onChange={e=>setSquare(e.target.value)}><option value="">Stride to</option>{squares.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" disabled={!ready} className="min-h-[44px] px-2 rounded border border-white/20 text-xs disabled:opacity-40" onClick={()=>{if(ready&&selection&&dispatchBoardTransaction(defensiveAdvanceRequest('board:defensive-advance:'+(++pilotSequence.current),selection),g))setSquare('');}}>Raise Shield, Stride{strike?', Strike '+t!.name:''}</button>
 </div>;
}
