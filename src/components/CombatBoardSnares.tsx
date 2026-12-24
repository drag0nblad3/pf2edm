import {useState} from 'react';
import {buildConsumableInspect} from './InspectOverlay';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {compiledSnare,snareChoices} from '../lib/rules/effects/compiledSnares';
import {disarmSnareIssue,disarmSnareRequest,placingAction,placingCost,setSnareIssue,setSnareRequest} from '../lib/rules/integration/snares';

const arrows=[[-1,-1,'↖'],[0,-1,'↑'],[1,-1,'↗'],[-1,0,'←'],[0,0,'•'],[1,0,'→'],[-1,1,'↙'],[0,1,'↓'],[1,1,'↘']] as const;
const ask={direction:'Which way it points',corner:'Which way its 10-foot square extends',square:'Where it throws'};
/** Set a carried snare in the tapped square, or take back one this character set. */
export function CombatBoardSnares({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:actor,canPay,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,longPressProps,inspectedTile,encounter}=context;
 const [forms,setForms]=useState<Record<string,{choice?:string;dx?:number;dy?:number}>>({});
 const geometry=boardStrikeGeometry(),strike=geometry.strike;
 if(!actor||!strike)return null;
 const stock=(actor.consumables??[]).filter(i=>i.quantity>i.usedThisSession&&compiledSnare(i.equipmentSourceId)),placed=(actor.snares??[]).filter(s=>s.encounterId===encounter.id);
 if(!stock.length&&!placed.length)return null;
 const row='w-full px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#D4A24C]/15 border border-[#D4A24C]/35 text-xs text-[#F5C563] flex items-center justify-between gap-2 disabled:opacity-40';
 const pick=(on:boolean)=>'min-w-[38px] min-h-[38px] px-2 rounded-lg border text-xs '+(on?'bg-[#D4A24C]/40 border-[#F5C563] text-white':'bg-[#D4A24C]/10 border-[#D4A24C]/30 text-[#F5C563]');
 const send=(request:ReturnType<typeof disarmSnareRequest>)=>dispatchBoardTransaction(request,geometry);
 return <div className="space-y-1">
  <div className="text-[10px] font-semibold text-[#9CA3AF]">Snares (tap your own or an adjacent square, then set)</div>
  {stock.map(item=>{
   const rule=compiledSnare(item.equipmentSourceId)!,choices=snareChoices(rule),form=forms[item.id]??{},cost=placingCost(placingAction(actor,rule));
   const change=(next:typeof form)=>setForms({...forms,[item.id]:{...form,...next}});
   const issue=inspectedTile?setSnareIssue(storedCombatants,actor.id,item.id,inspectedTile.x,inspectedTile.y,strike,undefined,form):'Tap a square on the map first';
   return <div key={item.id} className="space-y-1">
    {choices.length>0&&<div className="flex flex-wrap gap-1" role="group" aria-label={rule.bombs?'Bombs it is made from':'Its form'}>
     {choices.map(c=><button key={c.id} type="button" aria-pressed={form.choice===c.id} className={pick(form.choice===c.id)} onClick={()=>change({choice:c.id})}>{c.name}</button>)}
    </div>}
    {rule.aim&&<div className="flex items-center gap-2">
     <div className="grid grid-cols-3 gap-1 w-max" role="group" aria-label={ask[rule.aim]}>
      {arrows.map(([dx,dy,arrow])=>rule.aim==='corner'&&!(dx&&dy)||rule.aim==='direction'&&!dx&&!dy?<span key={arrow}/>:
       <button key={arrow} type="button" aria-label={arrow==='•'?'Its own square':arrow} aria-pressed={form.dx===dx&&form.dy===dy} className={pick(form.dx===dx&&form.dy===dy)} onClick={()=>change({dx,dy})}>{arrow}</button>)}
     </div>
     <span className="text-[11px] text-[#9CA3AF]">{ask[rule.aim]}</span>
    </div>}
    <button type="button" {...longPressProps(()=>buildConsumableInspect(item))} disabled={!!issue||!canPay(actor,cost)} className={row}
     onClick={()=>{if(inspectedTile)send(setSnareRequest('board:set-snare:'+crypto.randomUUID(),actor,item.id,inspectedTile.x,inspectedTile.y,form));}}>
     <span className="truncate">{rule.scattered?'Scatter':rule.mine?'Prime':'Set'} {item.name} {'◆'.repeat(cost)}</span><span className="font-mono shrink-0">×{item.quantity-item.usedThisSession}</span>
    </button>
    {issue&&<div className="text-[11px] text-[#9CA3AF]">{issue}</div>}
   </div>;
  })}
  {placed.map(snare=>{
   const issue=disarmSnareIssue(storedCombatants,actor.id,snare.id,strike);
   return <button key={snare.id} type="button" disabled={!!issue||!canPay(actor,1)} title={issue} className={row} onClick={()=>send(disarmSnareRequest('board:disarm-snare:'+crypto.randomUUID(),actor.id,snare.id))}>
    <span className="truncate">Disarm {compiledSnare(snare.sourceId)?.name} ◆</span><span className="font-mono shrink-0">{snare.x+1},{snare.y+1}</span>
   </button>;
  })}
 </div>;
}
