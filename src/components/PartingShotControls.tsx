import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {hasActionGrant} from '../lib/rules/imports/actionGrants';
import {PARTING_SHOT,planPartingShot,partingShotRequest} from '../lib/rules/integration/partingShot';
const point=(s:string)=>{const [x,y]=s.split(',').map(Number);return {x,y};};
/** Parting Shot: the player picks the Step square and ranged weapon; the selected foe is the target. */
export function PartingShotControls({context}:{context:TacticalBoardViewContext}){
 const [square,setSquare]=useState(''),[weaponId,setWeaponId]=useState('');
 const {activeCombatant:a,selectedTarget:t,storedCombatants:state,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 if(!a||a.side!=='pc'||!hasActionGrant(a,PARTING_SHOT))return null;
 const g=boardStrikeGeometry();
 const ranged=a.weapons.filter(w=>w.isRanged);
 const squares=Array.from(computeReachableCells(a,g.encounter,g.tileMap,state,'step').keys()).filter(k=>k!==a.x+','+a.y);
 const selection=square&&t&&weaponId?{actorId:a.id,targetId:t.id,weaponId,...point(square)}:undefined;
 const plan=selection?planPartingShot(state,selection,g):undefined;
 const ready=!!plan?.ok&&canPay(a,2);
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Parting Shot · 2 actions</div>
  <div className="text-[10px] text-[#9CA3AF]">Step, then make a ranged Strike at the selected foe. It is off-guard against the attack.{plan&&!plan.ok?' '+plan.reason:''}</div>
  <select aria-label="Parting Shot weapon" className="w-full bg-black/30 text-xs" value={weaponId} onChange={e=>setWeaponId(e.target.value)}><option value="">Ranged weapon</option>{ranged.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
  <select aria-label="Parting Shot Step destination" className="w-full bg-black/30 text-xs" value={square} onChange={e=>setSquare(e.target.value)}><option value="">Step to</option>{squares.map(k=><option key={k} value={k}>Square {k}</option>)}</select>
  <button type="button" disabled={!ready} className="min-h-[44px] px-2 rounded border border-white/20 text-xs disabled:opacity-40" onClick={()=>{if(ready&&selection&&dispatchBoardTransaction(partingShotRequest('board:parting-shot:'+(++pilotSequence.current),selection),g))setSquare('');}}>Step, Strike{t?' '+t.name:''}</button>
 </div>;
}
