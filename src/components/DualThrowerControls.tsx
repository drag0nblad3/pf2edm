import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {pairedDoubleSliceHands} from '../lib/rules/integration/pairedHandOwnership';
import {pairedActivityRequest,previewBasicAction} from '../lib/rules/integration/basicCombatActions';

export function DualThrowerControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,selectedTarget:t,boardStrikeGeometry,combatantSnapshot,dispatchBoardTransaction,pilotSequence}=context;
 if(!a||!ownedArchetypeGrant(a,'dualThrower'))return null;
 const pairs=a.weapons.flatMap(first=>a.weapons.filter(second=>(first.isRanged||second.isRanged)&&pairedDoubleSliceHands(a,first,second)).map(second=>[first,second] as const));
 if(!pairs.length)return null;
 const geometry=boardStrikeGeometry();
 return <div className="rounded border border-white/15 p-2 space-y-1">
  <div className="text-xs font-semibold">Dual Thrower · Double Slice · 2 actions</div>
  <div className="text-[10px] text-[#9CA3AF]">Choose Strike order. Only supported held ranged profiles appear.</div>
  {pairs.map(([first,second])=>{const ids=[first.id,second.id],key=JSON.stringify(ids),request=t&&pairedActivityRequest('preview:dual-thrower:'+key,'double-slice',a.id,t.id,ids),preview=request&&previewBasicAction(combatantSnapshot,request,geometry);
   const allowed=!!preview&&preview.route==='resolver'&&preview.result.allowed;
   return <button key={key} type="button" disabled={!allowed} className="block w-full min-h-[44px] rounded border border-white/20 px-2 text-xs disabled:opacity-40" onClick={()=>{if(t&&allowed)dispatchBoardTransaction(pairedActivityRequest('board:dual-thrower:'+(++pilotSequence.current),'double-slice',a.id,t.id,ids),boardStrikeGeometry());}}>{first.name} → {second.name}</button>;
  })}
 </div>;
}
