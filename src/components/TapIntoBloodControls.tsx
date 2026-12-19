import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {TAP_INTO_BLOOD,tapIntoBloodStepFt,tapIntoBloodTradition} from '../lib/rules/integration/sorcererTapIntoBlood';
import {computeReachableCells} from '../lib/rules/combat/reachability';
import {planGroundMovement} from '../lib/rules/integration/groundMovement';
import {demoralizeRequest} from '../lib/rules/integration/ordinaryTacticalActions';

/** Tap into Blood (sorcerer): occult/divine Step, or primal Demoralize with Nature. */
export function TapIntoBloodControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,selectedTarget}=context;
 const [selected,setSelected]=useState<{actorId:string;key:string}|undefined>(undefined);
 const tradition=a&&a.actionsRemaining>0?tapIntoBloodTradition(a):undefined;
 if(!a||!tradition)return null;
 const g=boardStrikeGeometry();
 if(tradition==='primal'){
  const foe=selectedTarget&&selectedTarget.side!==a.side&&!selectedTarget.defeated?selectedTarget:undefined;
  return <div className="col-span-full border rounded-lg border-[#D4A24C]/50 p-2 text-xs">
   <p className="font-semibold">Tap into Blood (primal)</p>
   <button type="button" className="mt-1 rounded border px-2 py-2 disabled:opacity-40" disabled={!foe} onClick={()=>foe&&dispatchBoardTransaction(demoralizeRequest('board:tap-into-blood:'+(++pilotSequence.current),a.id,foe.id,{tapIntoBlood:true}),g)}>Demoralize the selected enemy with Nature</button>
  </div>;
 }
 const feet=tapIntoBloodStepFt(a);
 if(!feet)return null;
 const options=[...computeReachableCells(a,g.encounter,g.tileMap,storedCombatants,'step',undefined,false,undefined,feet)].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);
  const route=planGroundMovement(storedCombatants,a.id,'step',x,y,g,cell.path,false,false,feet);
  return route.route==='resolver'&&(x!==a.x||y!==a.y)?[{key,route}]:[];
 });
 const choice=selected?.actorId===a.id?options.find(o=>o.key===selected.key):undefined;
 return <div className="col-span-full border rounded-lg border-[#D4A24C]/50 p-2 text-xs">
  <p className="font-semibold">Tap into Blood ({tradition}) — Step up to {feet} feet</p>
  <select aria-label="Tap into Blood destination" className="block w-full rounded bg-[#11141B] p-2" value={choice?.key??''} onChange={e=>setSelected({actorId:a.id,key:e.target.value})}>
   <option value="">Choose destination</option>{options.map(({key,route})=><option key={key} value={key}>Square {route.x+1}, {route.y+1} · {route.cost} ft</option>)}
  </select>
  <button type="button" className="mt-1 rounded border px-2 py-2 disabled:opacity-40" disabled={!choice} onClick={()=>choice&&dispatchBoardTransaction({id:'board:tap-into-blood:'+(++pilotSequence.current),actorId:a.id,actionId:TAP_INTO_BLOOD,targetIds:[],choices:{x:choice.route.x,y:choice.route.y,path:[...choice.route.path]}},boardStrikeGeometry())}>Tap into Blood: Step</button>
 </div>;
}
