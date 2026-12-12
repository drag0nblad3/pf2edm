import type {Dispatch,SetStateAction} from 'react';
import {Heart} from 'lucide-react';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {energyProfile} from '../lib/rules/integration/energyMutagenProfiles';
import {storedEnergyChoice} from '../lib/rules/integration/energyMutagenRules';
import {objectItemReview} from '../lib/compendium/reviewedObjectItems';
import {heldObjectItem} from '../lib/rules/integration/transformedObjectItems';
import {activationMutagenSkillOptions,storedMutagenChoice,temporaryMutagenSkillRules,prepareTemporaryMutagenGrant} from '../lib/rules/integration/temporaryMutagenSkills';
import {hasCondition,withinCreatureReach,checkCreatureLine} from '../lib/combatEngine';
import {buildConsumableInspect} from './InspectOverlay';
import {isNativeDrinkConsumable,healingDoseReadiness} from '../lib/rules/integration/nativeHealingConsumable';
import {planEquipmentAction} from '../lib/rules/integration/equipmentActions';

export function CombatBoardConsumables({context,mutagenSelections,setMutagenSelections}:{context:TacticalBoardViewContext;mutagenSelections:Record<string,string>;setMutagenSelections:Dispatch<SetStateAction<Record<string,string>>>}){
 const {activeCombatant,selectedTarget,canPay,activeActionsRemaining,storedCombatants,boardStrikeGeometry,longPressProps,handleUseConsumable,dispatchEquipment}=context;
 if(!activeCombatant)return null;
 return (<>
                            {/* Consumables */}
                            {activeCombatant.consumables && activeCombatant.consumables.some((i) => i.quantity > i.usedThisSession) && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-semibold text-[#9CA3AF]">
                                  Supplies &amp; Consumables (1◆ · hold to inspect)
                                </div>
                                {activeCombatant.consumables
                                  .filter((i) => i.quantity > i.usedThisSession)
                                  .map((item) => {
                                    const healing=isNativeDrinkConsumable(item),objectItem=!!objectItemReview(item.equipmentSourceId),ready=healing?healingDoseReadiness(activeCombatant,item):objectItem?{held:!!heldObjectItem(activeCombatant,item.id),link:activeCombatant.carriedItems?.find(i=>i.consumableId===item.id)}:undefined;
                                    const link=ready?.link,selection=link?{kind:'item' as const,itemId:link.id}:undefined;
                                    const drawAllowed=!!selection&&canPay(activeCombatant,1)&&planEquipmentAction(storedCombatants,activeCombatant.id,'basic:draw',selection,boardStrikeGeometry()).route==='resolver';
                                    const recipient=selectedTarget&&selectedTarget.side!=='enemy'?selectedTarget:activeCombatant;
                                    const choiceRule=item.equipmentSourceId&&Object.hasOwn(temporaryMutagenSkillRules,item.equipmentSourceId)?temporaryMutagenSkillRules[item.equipmentSourceId]:undefined;
                                    const selectionKey=activeCombatant.id+':'+item.id+':'+recipient.id;
                                    const selectedSkill=mutagenSelections[selectionKey]??'';
                                    const choiceOptions=choiceRule?.phase==='activation'?activationMutagenSkillOptions(item,recipient):[];
                                    const availableRecipient=!recipient.defeated&&(!item.healFormula||!recipient.voidHealing)&&!hasCondition(recipient,'Sickened')&&(recipient.id===activeCombatant.id||withinCreatureReach(activeCombatant,recipient,5)&&!checkCreatureLine(activeCombatant,recipient,boardStrikeGeometry().tileMap,5,true).blocked);
                                    return <div key={item.id} className="space-y-1">
                                    {energyProfile(item.equipmentSourceId)&&<div className="text-[11px] text-[#E5B85C]">Creation energy: {storedEnergyChoice(item)?.energy??'Unrecorded — unavailable'}</div>}
                                    {choiceRule?.phase==='creation'&&<div className="text-[11px] text-[#E5B85C]">Creation choice: {storedMutagenChoice(item)?.skill??'Unrecorded — unavailable'}</div>}
                                    {choiceRule?.phase==='activation'&&<select aria-label={'Skill to lose for '+item.name} value={selectedSkill} onChange={e=>setMutagenSelections(prev=>({...prev,[selectionKey]:e.target.value}))} className="w-full rounded bg-[#11141B] text-xs p-2"><option value="">Choose a trained skill to lose</option>{choiceOptions.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>}
                                    {choiceRule&&!prepareTemporaryMutagenGrant(item,recipient,choiceRule.phase==='activation'?selectedSkill||undefined:undefined)&&<div className="text-[11px] text-amber-300">Choose a valid skill for this recipient.</div>}
                                    <button
                                      key={item.id}
                                      type="button"
                                      {...longPressProps(() => buildConsumableInspect(item))}
                                      disabled={!!energyProfile(item.equipmentSourceId)&&!healing||!!choiceRule&&(!healing||!prepareTemporaryMutagenGrant(item,recipient,choiceRule.phase==='activation'?selectedSkill||undefined:undefined))||activeActionsRemaining < 1||!!healing&&(!ready?.held||!availableRecipient)||objectItem&&!ready?.held}
                                      onClick={() => handleUseConsumable(item.id,choiceRule?.phase==='activation'?selectedSkill:undefined)}
                                      className="w-full px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#62C38E]/15 border border-[#62C38E]/35 text-xs text-[#62C38E] flex items-center justify-between gap-2 disabled:opacity-40 cursor-pointer"
                                    >
                                      <span className="inline-flex items-center gap-1.5 truncate">
                                        <Heart className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{healing?(recipient.id===activeCombatant.id?'Drink ':'Administer ')+item.name:objectItem?'Activate '+item.name:item.name}</span>
                                      </span>
                                      <span className="font-mono shrink-0">×{item.quantity - item.usedThisSession}</span>
                                    </button>
                                    {(healing||objectItem)&&<div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                                      <span>{ready?.held?(objectItem?'Ready · tap an adjacent square first':'Ready · '+recipient.name):link?(link.initialContainerId?'Packed':'Stowed')+' · draw one dose first':'No accessible carried dose'}{healing&&ready?.held&&!availableRecipient?' · invalid recipient':''}</span>
                                      {link&&!ready?.held&&selection&&<button type="button" disabled={!drawAllowed} className="border border-white/15 rounded px-2 py-1 min-h-[32px] disabled:opacity-40" onClick={()=>dispatchEquipment(activeCombatant,'basic:draw',selection)}>Draw 1◆</button>}
                                    </div>}
                                    </div>;
                                  })}
                              </div>
                            )}
 </>);
}
