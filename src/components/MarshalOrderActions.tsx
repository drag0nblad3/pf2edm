import {useState} from 'react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {commanderTacticIssue,commanderTacticRequest,marshalOrderRecipients,orderedStrideOptions,TO_BATTLE_STRIDE,TO_BATTLE_STRIKE} from '../lib/rules/integration/commanderTactics';
/** To Battle!: an ally in the marshal's aura spends its reaction to Stride (1 action) or Strike the selected enemy (2 actions). */
export function MarshalOrderActions({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,storedCombatants,selectedTarget,canPay,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
 const [chosenId,setChosenId]=useState(''),[cell,setCell]=useState('');
 const g=boardStrikeGeometry().strike;
 if(!a||!g||g.turnOwnerId!==a.id)return null;
 const allies=marshalOrderRecipients(storedCombatants,a,g).filter(b=>b.reactionAvailable);
 if(!allies.length)return null;
 const ally=allies.find(b=>b.id===chosenId)??allies[0],foe=selectedTarget?.side==='enemy'?selectedTarget:undefined;
 const squares=orderedStrideOptions(storedCombatants,ally.id,g),square=squares.find(s=>s.x+','+s.y===cell);
 const order=(actionId:string,recipient:{weaponId?:string;x?:number;y?:number},targetId?:string)=>({commanderId:a.id,actionId,bannerConfirmed:true,recipients:[{recipientId:ally.id,...recipient}],targetId});
 const ready=(selection:ReturnType<typeof order>,cost:number)=>canPay(a,cost)&&!a.flourishUsed&&!commanderTacticIssue(storedCombatants,selection,g);
 const give=(selection:ReturnType<typeof order>)=>dispatchBoardTransaction(commanderTacticRequest('board:order:'+(++pilotSequence.current),selection),boardStrikeGeometry());
 const stride=square&&order(TO_BATTLE_STRIDE,{x:square.x,y:square.y});
 return <div className="rounded border border-[#D4A24C]/40 p-2 space-y-2 text-xs">
  <p className="font-semibold">To Battle! · once per turn (flourish), spends the ally’s reaction</p>
  <label className="block">Ally<select className="ml-2 rounded bg-[#11141B] p-2" value={ally.id} onChange={e=>{setChosenId(e.target.value);setCell('');}}>{allies.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
  <p>{foe?'Strike '+foe.name+' (2◆)':'Tap an enemy to order a Strike (2◆)'}</p>
  {foe&&<div className="flex flex-wrap gap-2">{ally.weapons.map(w=>{const selection=order(TO_BATTLE_STRIKE,{weaponId:w.id},foe.id);
   return <button key={w.id} type="button" className="min-h-[44px] rounded border p-2 disabled:opacity-40" disabled={!ready(selection,2)} onClick={()=>give(selection)}>{w.name}</button>;})}</div>}
  <div className="flex flex-wrap items-center gap-2"><select aria-label="Where the ally Strides" className="rounded bg-[#11141B] p-2" value={square?cell:''} onChange={e=>setCell(e.target.value)}><option value="">Stride to (1◆)…</option>{squares.map(s=><option key={s.x+','+s.y} value={s.x+','+s.y}>{'Square '+s.x+', '+s.y}</option>)}</select>
   <button type="button" className="min-h-[44px] rounded border p-2 disabled:opacity-40" disabled={!stride||!ready(stride,1)} onClick={()=>stride&&give(stride)}>Order the Stride</button></div>
 </div>;
}
