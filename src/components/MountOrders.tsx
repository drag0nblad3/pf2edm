import {mountedOrders} from '../lib/rules/integration/minionCommand';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';

export function MountOrders({context}:{context:TacticalBoardViewContext}){
  const {linkedCompanions,turnOwner,ownerActionsRemaining,dispatchBoardTransaction,pilotSequence,
    boardStrikeGeometry,setControlledUnitId,handleCompanionSupport}=context;
  if(!turnOwner)return null;
  return <>
    {linkedCompanions.flatMap(c=>mountedOrders(turnOwner,c).map(([id,label,cost])=><button key={id+c.id} type="button" disabled={ownerActionsRemaining<cost} className="px-2 text-xs text-amber-300 disabled:opacity-40" onClick={()=>{if(dispatchBoardTransaction({id:id+(++pilotSequence.current),actorId:turnOwner.id,targetIds:[c.id],actionId:id},boardStrikeGeometry()))setControlledUnitId(c.id)}}>{label} {c.name} ({cost}◆)</button>))}
    {linkedCompanions.filter(c=>c.companionKind==='animal_companion' && (c.isMount || ['companion_fear','scorpion_poison','generic_support'].includes(c.supportEffectKey??'')) && !c.defeated &&
      c.commandedThisTurn && !c.purchasedMount && !c.chargeStrides && !c.supportBenefitActive &&
      c.actionsRemaining>0 && !c.attacksThisTurn).map(c=>
        <button key={'support'+c.id} type="button" className="px-2 text-xs text-amber-300"
          title={c.supportBenefitText} onClick={()=>handleCompanionSupport(c)}>
          {c.name} Support (1◆){c.supportEffectKey==='generic_support'?' · Manual':''}
        </button>)}
  </>;
}
