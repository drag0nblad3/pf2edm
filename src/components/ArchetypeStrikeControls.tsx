import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import type {WeaponAttack} from '../types/pf2e';
import {previewBasicAction} from '../lib/rules/integration/basicCombatActions';
import {staggeringFireAvailable,staggeringFireRequest} from '../lib/rules/integration/staggeringFire';
import {elbowBreakerAvailable,elbowBreakerRequest} from '../lib/rules/integration/wrestlerElbowBreaker';
import {suplexAvailable,suplexRequest} from '../lib/rules/integration/wrestlerSuplex';

export function ArchetypeStrikeControls({context,w}:{context:TacticalBoardViewContext;w:WeaponAttack}){
 const {activeCombatant,selectedTarget,canPay,combatantSnapshot,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
 if(!activeCombatant)return null;
 return <>
                                  {staggeringFireAvailable(activeCombatant,w)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||!(()=>{const p=previewBasicAction(combatantSnapshot,staggeringFireRequest('preview:stagger:'+w.id,activeCombatant.id,selectedTarget!.id,w.id),boardStrikeGeometry());return p.route==='resolver'&&p.result.allowed;})()}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(staggeringFireRequest('board:stagger:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Staggering Fire (1◆)</button>
                                  )}
                                  {elbowBreakerAvailable(activeCombatant,selectedTarget??undefined,w)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||!(()=>{const p=previewBasicAction(combatantSnapshot,elbowBreakerRequest('preview:elbow:'+w.id,activeCombatant.id,selectedTarget!.id,w.id),boardStrikeGeometry());return p.route==='resolver'&&p.result.allowed;})()}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(elbowBreakerRequest('board:elbow:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Elbow Breaker (1◆)</button>
                                  )}
                                  {suplexAvailable(activeCombatant,selectedTarget??undefined,w)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||!(()=>{const p=previewBasicAction(combatantSnapshot,suplexRequest('preview:suplex:'+w.id,activeCombatant.id,selectedTarget!.id,w.id),boardStrikeGeometry());return p.route==='resolver'&&p.result.allowed;})()}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(suplexRequest('board:suplex:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Suplex (1◆)</button>
                                  )}
 </>;
}
