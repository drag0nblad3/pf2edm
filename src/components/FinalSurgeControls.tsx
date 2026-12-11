import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import type {Combatant} from '../types/pf2e';
import {computeReachableCells} from '../lib/combatEngine';
import {finalSurgeBinding,finalSurgeRequest} from '../lib/rules/integration/ownedDoseActivity';
import {planGroundMovement,projectGroundMove,planConsecutiveStrides,type GroundGeometry} from '../lib/rules/integration/groundMovement';

const point=(key:string)=>{const [x,y]=key.split(',').map(Number);return key&&Number.isInteger(x)&&Number.isInteger(y)?{x,y}:undefined;};
function options(state:readonly Combatant[],actor:Combatant,g:GroundGeometry){
 return [...computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride').entries()].flatMap(([key,cell])=>{
  const p=point(key);
  if(!p||cell.path.length<2)return [];
  const plan=planGroundMovement(state,actor.id,'stride',p.x,p.y,g);
  return plan.route==='resolver'?[{key,cost:plan.cost,x:p.x,y:p.y}]:[];
 });
}
export function FinalSurgeControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:actor,storedCombatants,boardStrikeGeometry,canPay,dispatchBoardTransaction,pilotSequence}=context;
 const [choices,setChoices]=useState<{key:string;first:string;second:string}>({key:'',first:'',second:''});
 if(!actor)return null;
 const g=boardStrikeGeometry(),grant=finalSurgeBinding.grant(actor,g.strike?.nowSeconds);
 if(!grant||g.strike?.turnOwnerId!==actor.id)return null;
 const key=actor.id+':'+grant.sourceId+':'+grant.expiresAtSeconds;
 const first=choices.key===key?choices.first:'',second=choices.key===key?choices.second:'';
 const p=point(first),q=point(second);
 const firstPlan=p?planGroundMovement(storedCombatants,actor.id,'stride',p.x,p.y,g):undefined;
 const projected=firstPlan?.route==='resolver'&&firstPlan.path.length>=2?projectGroundMove(storedCombatants,actor.id,firstPlan,g):undefined;
 const moved=projected?.find(a=>a.id===actor.id);
 const valid=!!p&&!!q&&planConsecutiveStrides(storedCombatants,actor.id,[p,q],g).ok;
 return <div className="rounded border border-[#62C38E]/40 p-2 space-y-2 text-xs">
  <p className="font-semibold">Final Surge (1◆) · Stride twice, end Drakeheart</p>
  <label className="block">First destination<select className="block w-full rounded bg-[#11141B] p-2" value={first} onChange={e=>setChoices({key,first:e.target.value,second:''})}><option value="">Choose square</option>{options(storedCombatants,actor,g).map(o=><option key={o.key} value={o.key}>Square {o.x+1}, {o.y+1} ({o.cost} ft)</option>)}</select></label>
  <label className="block">Second destination<select className="block w-full rounded bg-[#11141B] p-2" disabled={!moved} value={second} onChange={e=>setChoices({key,first,second:e.target.value})}><option value="">Choose square</option>{projected&&moved?options(projected,moved,g).map(o=><option key={o.key} value={o.key}>Square {o.x+1}, {o.y+1} ({o.cost} ft)</option>):null}</select></label>
  <button type="button" className="w-full rounded border border-[#62C38E]/50 p-2 disabled:opacity-40" disabled={!canPay(actor,1)||!valid} onClick={()=>{if(p&&q&&valid)dispatchBoardTransaction(finalSurgeRequest('board:final-surge:'+(++pilotSequence.current),actor.id,p,q),g);}}>Use Final Surge</button>
 </div>;
}
