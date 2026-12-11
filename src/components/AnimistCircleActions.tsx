import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {animistApparitions} from '../lib/animistApparitions';
import {circleIssue,circleRequest,ownsCircleOfSpirits} from '../lib/rules/integration/animistCircle';
export function AnimistCircleActions({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant:a,boardStrikeGeometry,canPay,dispatchBoardTransaction,pilotSequence}=context;
 if(!a||!ownsCircleOfSpirits(a)||!a.animistApparitions)return null;
 const g=boardStrikeGeometry().strike;
 if(!g)return null;
 const clock={encounterId:g.encounter.id,round:g.round};
 return <div className="rounded border border-[#D4A24C]/40 p-2 space-y-1 text-xs">
  <p className="font-semibold">Primary apparition: {animistApparitions.find(x=>x.id===a.animistApparitions?.[0])?.name}</p>
  {a.animistApparitions.slice(1).map(id=><button key={id} type="button" className="rounded border p-2 disabled:opacity-40" disabled={!canPay(a,1)||!!circleIssue(a,id,clock,g.turnOwnerId)} onClick={()=>dispatchBoardTransaction(circleRequest('board:circle:'+(++pilotSequence.current),a.id,id),boardStrikeGeometry())}>Circle of Spirits → {animistApparitions.find(x=>x.id===id)?.name} (1◆)</button>)}
 </div>;
}
