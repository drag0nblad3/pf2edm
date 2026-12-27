import {retrievableItems} from '../lib/rules/integration/retrievalBelt';
import {looseItemGeometry} from '../lib/rules/integration/basicCombatActions';
import {PICKUP_ITEM,RELEASE_ITEM} from '../lib/rules/integration/unattendedItems';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {Shield} from 'lucide-react';
import {lightningSwapAcquired,lightningSwapChoices,lightningSwapRequest,planLightningSwap} from '../lib/rules/integration/equipmentActions';
import {RETRIEVE_ITEM,planEquipmentAction} from '../lib/rules/integration/equipmentActions';
import {implementHeld,isThaumaturge} from '../lib/rules/integration/thaumaturge';
import {availableHands,effectiveShieldHardness,raiseShieldActionCost} from '../lib/playerRules';
import {publishedJoustingDie} from '../lib/weaponEquipmentFacts';
import {SHIFT_WEAPON,hasShiftingRune,shiftingForms} from '../lib/shiftingWeapon';
import {weaponParryAC} from '../lib/rules/traits/weaponParry';

export function StrikeEquipmentControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant,canPay,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence,dispatchEquipment,nonlethalStrikes,setNonlethalStrikes}=context;
 if(!activeCombatant)return null;
 const loose=context.encounter.unattendedItems?.length?looseItemGeometry(context.combatantSnapshot,boardStrikeGeometry()):undefined;
 const looseChoices=loose?.unattendedItemLocations?.filter(l=>l.holderId===activeCombatant.id||l.cell&&planEquipmentAction(storedCombatants,activeCombatant.id,PICKUP_ITEM,{kind:'ground-item',groundItemId:l.item.id},loose).route==='resolver')??[];
 return (<>
                            {lightningSwapAcquired(activeCombatant)&&activeCombatant.heldWeaponHands&&<div className="rounded-lg border border-[#D4A24C]/40 p-2 space-y-1">
                              <p className="text-xs font-semibold text-[#E5B85C]">Lightning Swap (1◆ · Flourish)</p>
                              <p className="text-[10px] text-[#9CA3AF]">Choose your final held equipment.</p>
                              <div className="flex flex-wrap gap-1">{lightningSwapChoices(activeCombatant).map(({selection,label})=><button key={JSON.stringify(selection)} type="button" className="text-xs rounded border border-white/20 px-2 py-2 disabled:opacity-40"
                                disabled={!canPay(activeCombatant,1)||activeCombatant.flourishUsed||planLightningSwap(storedCombatants,activeCombatant.id,selection,boardStrikeGeometry()).route!=='resolver'}
                                onClick={()=>dispatchBoardTransaction(lightningSwapRequest('board:lightning-swap:'+(++pilotSequence.current),activeCombatant.id,selection),boardStrikeGeometry())}>{label}</button>)}</div>
                            </div>}
                            {isThaumaturge(activeCombatant)&&activeCombatant.thaumaturgeImplement&&activeCombatant.thaumaturgeImplement!=='weapon'&&<button type="button" className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)&&availableHands(activeCombatant)<1} onClick={()=>dispatchEquipment(activeCombatant,implementHeld(activeCombatant)?'basic:stow':'basic:draw',{kind:'implement'})}>{implementHeld(activeCombatant)?'Stow':'Draw'} {activeCombatant.thaumaturgeImplement} implement (1◆)</button>}
                            {activeCombatant.heldWeaponHands&&<p className="text-[11px] text-[#9CA3AF]">Hands free: {availableHands(activeCombatant)}/2</p>}
                            {activeCombatant.weapons.filter(w=>publishedJoustingDie(w)!==undefined&&!!activeCombatant.heldWeaponHands?.[w.id]).map(w=>{
                              const held=activeCombatant.heldWeaponHands![w.id],release=held===2,id=release?'basic:release-grip':'basic:grip-two',selection={kind:'weapon' as const,weaponId:w.id};
                              if(release&&!activeCombatant.mountedOnId)return null;
                              return <button key={'joust-grip:'+w.id} type="button" className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40"
                                disabled={(!release&&!canPay(activeCombatant,1))||planEquipmentAction(storedCombatants,activeCombatant.id,id,selection,boardStrikeGeometry()).route!=='resolver'}
                                onClick={()=>dispatchEquipment(activeCombatant,id,selection)}>{release?'Release to one hand (free)':'Grip with two hands (1◆)'} · {w.name}</button>;
                            })}
                            {activeCombatant.weapons.filter(w=>hasShiftingRune(w)&&!!activeCombatant.heldWeaponHands?.[w.id]).map(w=>
                              <label key={'shift:'+w.id} className="flex items-center gap-2 text-xs text-[#9CA3AF]">Shift {w.name} (1◆)
                                <select className="flex-1 min-w-0 min-h-[44px] rounded border border-white/15 bg-[#11141B] px-2 disabled:opacity-40" value="" disabled={!canPay(activeCombatant,1)}
                                  onChange={e=>e.target.value&&dispatchEquipment(activeCombatant,SHIFT_WEAPON,{kind:'weapon',weaponId:w.id,form:e.target.value})}>
                                  <option value="">Choose its new shape</option>
                                  {shiftingForms(w).map(f=><option key={f.id} value={f.id}>{f.name}</option>)}
                                </select>
                              </label>)}
                            {!!looseChoices.length&&<details open className="rounded border border-white/15 p-2 text-xs"><summary>Battlefield items</summary><div className="flex flex-wrap gap-1 pt-2">{looseChoices.map(l=>{const id=l.holderId?RELEASE_ITEM:PICKUP_ITEM,selection={kind:'ground-item' as const,groundItemId:l.item.id};return <button key={l.item.id} type="button" className="rounded border border-white/15 p-2 disabled:opacity-40" disabled={id===PICKUP_ITEM&&!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,id,selection,loose).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,id,selection)}>{l.holderId?'Release '+l.item.name+' (free)':'Pick up '+l.item.name+' (1◆)'}</button>;})}</div></details>}
                            {retrievableItems(activeCombatant).map(({name,...selection})=><button key={JSON.stringify(selection)} type="button" className="w-full text-xs border border-white/15 rounded px-2 min-h-[44px] disabled:opacity-40" disabled={planEquipmentAction(storedCombatants,activeCombatant.id,RETRIEVE_ITEM,selection,boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,RETRIEVE_ITEM,selection)}>Retrieve {name} from the belt (free)</button>)}
                            {!!activeCombatant.carriedItems?.some(i=>!i.id.startsWith('battlefield-item:'))&&<details className="rounded border border-white/15 p-2 text-xs"><summary>Ordinary equipment</summary><div className="flex flex-wrap gap-1 pt-2">{activeCombatant.carriedItems.filter(i=>!i.id.startsWith('battlefield-item:')).map(item=>{const held=!!activeCombatant.heldItemHands?.[item.id],id=held?'basic:stow':'basic:draw',selection={kind:'item' as const,itemId:item.id};return <button key={item.id} type="button" className="rounded border border-white/15 p-2 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,id,selection,boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,id,selection)}>{held?'Stow':'Draw'} {item.name} (1◆)</button>;})}</div></details>}
                            <label className="flex items-center gap-2 min-h-[36px] text-xs text-[#B4BAC6]"><input type="checkbox" className="w-4 h-4" checked={nonlethalStrikes} onChange={e=>setNonlethalStrikes(e.target.checked)}/><span>Nonlethal <span className="text-[#9CA3AF]">· −2 without the trait</span></span></label>
 </>);
}
export function StrikeShieldControls({context}:{context:TacticalBoardViewContext}){
 const {activeCombatant,canPay,changeHeldEquipment,longPressProps,canRaiseShield,raiseShield}=context;
 if(!activeCombatant)return null;
 return (<>
                            {weaponParryAC(activeCombatant).length>0&&<p className="text-xs text-[#E5B85C]">Parrying · +1 circumstance AC until your next turn.</p>}
                            {activeCombatant.shield&&activeCombatant.heldWeaponHands&&<button type="button" disabled={!canPay(activeCombatant,1)||!activeCombatant.shieldHeld&&availableHands(activeCombatant)<1} onClick={()=>changeHeldEquipment(null,!activeCombatant.shieldHeld)} className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40">{activeCombatant.shieldHeld?'Stow':'Draw'} {activeCombatant.shield.name} (1◆)</button>}
                            {activeCombatant.shield && (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: `Raise ${activeCombatant.shield!.name} (${raiseShieldActionCost(activeCombatant)}◆)`,
                                  subtitle: 'Defensive Shield Action',
                                  badge: `+${activeCombatant.shield!.acBonus} AC`,
                                  accent: 'blue',
                                  stats: [
                                    { label: 'Circ. Bonus', value: `+${activeCombatant.shield!.acBonus} AC` },
                                    { label: 'Hardness', value: `${effectiveShieldHardness(activeCombatant)}` },
                                    { label: 'Shield HP', value: `${activeCombatant.shield!.currentHp}/${activeCombatant.shield!.maxHp}` },
                                  ],
                                  sections: [
                                    {
                                      heading: 'PF2e Rule',
                                      body: 'Gain the shield’s circumstance bonus to AC until the start of your next turn and enable your Shield Block ↺ reaction.',
                                    },
                                  ],
                                }))}
                                disabled={!canRaiseShield}
                                onClick={raiseShield}
                                className="w-full px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5 text-[#F3F4F6] font-medium truncate">
                                  <Shield className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" /> Raise {activeCombatant.shield.name} ({raiseShieldActionCost(activeCombatant)}◆)
                                </span>
                                <span className="text-[#E5B85C] font-mono shrink-0">+{activeCombatant.shield.acBonus} AC</span>
                              </button>
                            )}
 </>);
}
