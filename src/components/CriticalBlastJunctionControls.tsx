import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownsCriticalBlastJunction,availableBlastJunction,metalJunctionTypes} from '../lib/rules/integration/kineticistJunctions';
import {blastElements,knownKineticElements} from '../lib/playerRules';
import type {CriticalBlastChoice} from '../lib/rules/integration/nativeElementalBlast';
export function CriticalBlastJunctionControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,blastChoice,canPay,castElementalBlast,encounter,round}=context;
 const [choice,setChoice]=useState<CriticalBlastChoice>('skip');
 if(!a||blastChoice?.actorId!==a.id||!blastChoice.targetId)return null;
 const elements=knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).filter(e=>ownsCriticalBlastJunction(a,e));
 if(!elements.length)return null;
 const element=elements[0],selected=element==='air'?choice:'skip';
 const costs:readonly (1|2)[]=blastChoice.channel?[1]:[1,2];
 return <details className="rounded border border-white/15 p-2 text-xs">
  <summary className="cursor-pointer">Optional {element} critical junction</summary>
  <div className="space-y-1 mt-1">
   {element==='air'?<select aria-label="Air critical push distance" value={selected} onChange={e=>setChoice(e.target.value as CriticalBlastChoice)} className="w-full bg-black/30">
    <option value="skip">Do not use critical junction</option><option value="push-5">Push 5 feet on critical hit</option><option value="push-10">Push up to 10 feet on critical hit</option>
   </select>:<div>Use a normal Blast below without its critical junction. Regular Blast buttons still apply it.</div>}
   <div className="flex flex-wrap gap-1">{blastElements[element].types.flatMap(type=>(['melee','ranged'] as const).flatMap(mode=>costs.flatMap(cost=>[
    <button key={type+mode+cost} type="button" disabled={!canPay(a,cost)} className="min-h-[44px] px-2 rounded border border-white/20 disabled:opacity-40" onClick={()=>castElementalBlast(element,type,mode,cost,undefined,undefined,selected)}>{type} {mode} {cost}◆ · {selected==='skip'?'no critical junction':selected==='push-5'?'push 5 ft':'push 10 ft'}</button>,
    ...metalJunctionTypes.filter(m=>availableBlastJunction(a,element,type,cost,{encounterId:encounter.id,round},m)==='metal').map(m=><button key={type+mode+cost+m} type="button" disabled={!canPay(a,cost)} className="min-h-[44px] px-2 rounded border border-white/20 disabled:opacity-40" onClick={()=>castElementalBlast(element,type,mode,cost,m,undefined,selected)}>{type} {mode} {cost}◆ · {m} retaliation · no critical junction</button>)
   ])))}</div>
  </div>
 </details>;
}
