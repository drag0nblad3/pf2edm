import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {burrowDestinations,burrowRequest,reviewedBurrowSpeed} from '../lib/rules/integration/burrowMovement';
import {burrowDepartureIssue} from '../lib/rules/integration/burrowMovementHandler';

/** Burrow for a character whose own feats give a burrow Speed. */
export function BurrowControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,canPay}=context;
 const [selected,setSelected]=useState<{actorId:string;key:string}|undefined>(undefined);
 if(!a||a.side!=='pc'||reviewedBurrowSpeed(a)===undefined)return null;
 const g=boardStrikeGeometry(),options=canPay(a,1,'burrow')&&!burrowDepartureIssue(storedCombatants,a.id,g)?burrowDestinations(storedCombatants,a,g).map(d=>({...d,key:d.x+','+d.y+(d.surface?' up':'')})):[];
 const choice=selected?.actorId===a.id?options.find(o=>o.key===selected.key):undefined;
 return <div className="col-span-full border rounded-lg border-white/10 p-2 text-xs">
  <p className="font-semibold">Burrow (1◆) · {reviewedBurrowSpeed(a)} ft</p>
  <select aria-label="Burrow destination" className="block w-full rounded bg-[#11141B] p-2" value={choice?.key??''} onChange={e=>setSelected({actorId:a.id,key:e.target.value})}>
   <option value="">Choose destination</option>{options.map(o=><option key={o.key} value={o.key}>Square {o.x+1}, {o.y+1} · {o.surface?'surface':'underground'} · {o.cost} ft</option>)}
  </select>
  <button type="button" className="mt-1 rounded border px-2 py-2 disabled:opacity-40" disabled={!choice} onClick={()=>choice&&dispatchBoardTransaction(burrowRequest('board:burrow:'+(++pilotSequence.current),a.id,choice.x,choice.y,choice.surface),g)}>Confirm Burrow</button>
  {!options.length&&<p>No legal destination. Burrowing needs loose soil or earth.</p>}
 </div>;
}
