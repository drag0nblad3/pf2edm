import {buildConsumableInspect} from './InspectOverlay';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {compiledSnare} from '../lib/rules/effects/compiledSnares';
import {disarmSnareIssue,disarmSnareRequest,setSnareIssue,setSnareRequest,snareSetAction,SET_SNARE_FAST} from '../lib/rules/integration/snares';

/** Set a carried snare in the tapped square, or take back one this character set. */
export function CombatBoardSnares({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:actor,canPay,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,longPressProps,inspectedTile,encounter}=context;
 const geometry=boardStrikeGeometry(),strike=geometry.strike;
 if(!actor||!strike)return null;
 const stock=(actor.consumables??[]).filter(i=>i.quantity>i.usedThisSession&&compiledSnare(i.equipmentSourceId)),placed=(actor.snares??[]).filter(s=>s.encounterId===encounter.id);
 if(!stock.length&&!placed.length)return null;
 const cost=snareSetAction(actor)===SET_SNARE_FAST?1:3,row='w-full px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#D4A24C]/15 border border-[#D4A24C]/35 text-xs text-[#F5C563] flex items-center justify-between gap-2 disabled:opacity-40';
 const send=(request:ReturnType<typeof disarmSnareRequest>)=>dispatchBoardTransaction(request,geometry);
 return <div className="space-y-1">
  <div className="text-[10px] font-semibold text-[#9CA3AF]">Snares (tap your own or an adjacent square, then set)</div>
  {stock.map(item=>{
   const issue=inspectedTile?setSnareIssue(storedCombatants,actor.id,item.id,inspectedTile.x,inspectedTile.y,strike):'Tap a square on the map first';
   return <div key={item.id}>
    <button type="button" {...longPressProps(()=>buildConsumableInspect(item))} disabled={!!issue||!canPay(actor,cost)} className={row}
     onClick={()=>{if(inspectedTile)send(setSnareRequest('board:set-snare:'+crypto.randomUUID(),actor,item.id,inspectedTile.x,inspectedTile.y));}}>
     <span className="truncate">Set {item.name} {'◆'.repeat(cost)}</span><span className="font-mono shrink-0">×{item.quantity-item.usedThisSession}</span>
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
