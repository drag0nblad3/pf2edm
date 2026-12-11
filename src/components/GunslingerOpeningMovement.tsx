import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {openingMoveDefinitions,openingMoveProfile,openingMoveReady,openingMoveDestination,openingMoveRequest} from '../lib/rules/integration/gunslingerOpeningMove';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {planGroundMovement} from '../lib/rules/integration/groundMovement';

export function GunslingerOpeningMovement({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
 const [selected,setSelected]=useState<{actorId:string;key:string}|undefined>(undefined);
 if(!a||a.className!=='Gunslinger')return null;
 const g=boardStrikeGeometry(),strike=g.strike;
 const action=openingMoveDefinitions.find(d=>openingMoveReady(a,d.id,strike));
 if(!action||!strike)return null;
 const profile=openingMoveProfile(action.id)!;
 const options=[...computeReachableCells(a,g.encounter,g.tileMap,storedCombatants,profile.mode,undefined,false,undefined,profile.stepDistance)].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);
  const route=planGroundMovement(storedCombatants,a.id,profile.mode,x,y,g,cell.path,false,false,profile.stepDistance);
  return route.route==='resolver'&&openingMoveDestination(storedCombatants,a,action.id,strike,x,y,route.zFt)?[{key,route}]:[];
 });
 const choice=selected?.actorId===a.id?options.find(o=>o.key===selected.key):undefined;
 return <div className="col-span-full border rounded-lg border-[#D4A24C]/50 p-2 text-xs">
  <p className="font-semibold">{action.source.name} — free first action</p>
  <select aria-label="Opening movement destination" className="block w-full rounded bg-[#11141B] p-2" value={choice?.key??''} onChange={e=>setSelected({actorId:a.id,key:e.target.value})}>
   <option value="">Choose destination</option>{options.map(({key,route})=><option key={key} value={key}>Square {route.x+1}, {route.y+1} · {route.cost} ft</option>)}
  </select>
  <button type="button" className="mt-1 rounded border px-2 py-2 disabled:opacity-40" disabled={!choice} onClick={()=>choice&&dispatchBoardTransaction(openingMoveRequest('board:opening-move:'+(++pilotSequence.current),a.id,action.id,choice.route.x,choice.route.y,choice.route.path),boardStrikeGeometry())}>Confirm free {profile.mode}</button>
  {!options.length&&<p>No legal destination.</p>}
 </div>;
}
