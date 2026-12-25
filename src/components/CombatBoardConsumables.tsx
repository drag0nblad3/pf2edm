import {needsResistance} from '../lib/rules/integration/timedConsumableEffects';
import {isSpellgun} from '../lib/rules/effects/compiledSpellguns';
import {isActivityItem,itemSaveActivity,thrownEmanation} from '../lib/rules/effects/compiledItemActivities';
import {saveSummary} from '../lib/rules/effects/describeCompiled';
import {isSpecialAmmunition} from '../lib/rules/effects/compiledAmmunition';
import {compiledSnare} from '../lib/rules/effects/compiledSnares';
import {CombatBoardSnares} from './CombatBoardSnares';
import {compiledLight} from '../lib/rules/effects/compiledLights';
import {heldConsumableLink} from '../lib/combatCarriedItems';
import type {Dispatch,SetStateAction} from 'react';
import {Heart} from 'lucide-react';
import {activateAffixedOptions,activatesAsAction} from '../lib/rules/integration/affixedArmorActivation';
import {activatesWhenAffixed} from '../lib/rules/integration/talismanStock';
import type {TacticalBoardViewContext} from './TacticalCombatBoard';
import {mutagenSkillRule} from '../lib/rules/effects/compiledMutagens';
import {energyProfile} from '../lib/rules/integration/energyMutagenProfiles';
import {storedEnergyChoice} from '../lib/rules/integration/energyMutagenRules';
import {objectItemReview} from '../lib/compendium/reviewedObjectItems';
import {heldObjectItem} from '../lib/rules/integration/transformedObjectItems';
import {activationMutagenSkillOptions,storedMutagenChoice,prepareTemporaryMutagenGrant} from '../lib/rules/integration/temporaryMutagenSkills';
import {hasCondition,withinCreatureReach,checkCreatureLine} from '../lib/combatEngine';
import {buildConsumableInspect} from './InspectOverlay';
import {isCoatingDose,needsBaneType} from '../lib/rules/effects/compiledCoatings';
import {isNativeDrinkConsumable,healingDoseReadiness} from '../lib/rules/integration/nativeHealingConsumable';
import {planEquipmentAction} from '../lib/rules/integration/equipmentActions';
import {ammunitionBaseItem,ammunitionTracked} from '../lib/rules/integration/playerAmmunition';

export function CombatBoardConsumables({context,mutagenSelections,setMutagenSelections}:{context:TacticalBoardViewContext;mutagenSelections:Record<string,string>;setMutagenSelections:Dispatch<SetStateAction<Record<string,string>>>}){
 const {activeCombatant,selectedTarget,canPay,activeActionsRemaining,storedCombatants,boardStrikeGeometry,longPressProps,handleUseConsumable,dispatchEquipment}=context;
 if(!activeCombatant)return null;
 const ammo=(activeCombatant.consumables??[]).filter(i=>ammunitionBaseItem(i));
 const tracked=ammunitionTracked(boardStrikeGeometry()?.encounter);
 const usable=(i:{id:string;equipmentSourceId?:string;quantity:number;usedThisSession:number})=>i.quantity>i.usedThisSession&&!ammo.some(a=>a.id===i.id)&&!compiledSnare(i.equipmentSourceId);
 return (<>
                            {tracked&&activeCombatant.side==='pc'&&ammo.length>0&&(
                              <div className="space-y-1">
                                <div className="text-[10px] font-semibold text-[#9CA3AF]">Ammunition (spent by ranged Strikes)</div>
                                {ammo.map(item=><div key={item.id} {...longPressProps(()=>buildConsumableInspect(item))} className={`px-2.5 py-1 rounded-lg border text-xs flex items-center justify-between ${item.quantity>item.usedThisSession?'border-white/15 text-[#E5E7EB]':'border-red-400/40 text-red-300'}`}>
                                  <span className="truncate">{item.name}</span><span className="font-mono shrink-0">×{Math.max(0,item.quantity-item.usedThisSession)}</span>
                                </div>)}
                              </div>
                            )}
                            {/* Consumables */}
                            {activeCombatant.consumables && activeCombatant.consumables.some(usable) && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-semibold text-[#9CA3AF]">
                                  Supplies &amp; Consumables (1◆ · hold to inspect)
                                </div>
                                {activeCombatant.consumables
                                  .filter(usable)
                                  .map((item) => {
                                    const pendingAffix=activatesWhenAffixed(item)&&!(activatesAsAction(item.equipmentSourceId)&&activateAffixedOptions([activeCombatant],activeCombatant.id,item.id,activeCombatant.id).length);
                                    const healing=isNativeDrinkConsumable(item),objectItem=!!objectItemReview(item.equipmentSourceId),activity=isActivityItem(item)?itemSaveActivity(item.equipmentSourceId):undefined,gun=isSpellgun(item),scroll=item.category==='scroll'&&!!item.scrollSpell,lightTool=scroll||gun||!!activity||isCoatingDose(item)||!!item.quickAlchemyExpiry&&!!compiledLight(item.equipmentSourceId),ready=healing?healingDoseReadiness(activeCombatant,item):lightTool?{held:!!heldConsumableLink(activeCombatant,item),link:activeCombatant.carriedItems?.find(i=>i.consumableId===item.id)}:objectItem?{held:!!heldObjectItem(activeCombatant,item.id),link:activeCombatant.carriedItems?.find(i=>i.consumableId===item.id)}:undefined;
                                    const link=ready?.link,selection=link?{kind:'item' as const,itemId:link.id}:undefined;
                                    const drawAllowed=!!selection&&canPay(activeCombatant,1)&&planEquipmentAction(storedCombatants,activeCombatant.id,'basic:draw',selection,boardStrikeGeometry()).route==='resolver';
                                    const recipient=selectedTarget&&selectedTarget.side!=='enemy'?selectedTarget:activeCombatant;
                                    const choiceRule=mutagenSkillRule(item.equipmentSourceId);
                                    const selectionKey=activeCombatant.id+':'+item.id+':'+recipient.id;
                                    const selectedSkill=mutagenSelections[selectionKey]??'';
                                    const choiceOptions=choiceRule?.phase==='activation'?activationMutagenSkillOptions(item,recipient):[];
                                    const availableRecipient=!recipient.defeated&&(!item.healFormula||!recipient.voidHealing)&&!hasCondition(recipient,'Sickened')&&(recipient.id===activeCombatant.id||withinCreatureReach(activeCombatant,recipient,5)&&!checkCreatureLine(activeCombatant,recipient,boardStrikeGeometry().tileMap,5,true).blocked);
                                    return <div key={item.id} className="space-y-1">
                                    {energyProfile(item.equipmentSourceId)&&<div className="text-[11px] text-[#E5B85C]">Creation energy: {storedEnergyChoice(item)?.energy??'Unrecorded — unavailable'}</div>}
                                    {needsResistance(item)&&<div className="text-[11px] text-amber-300">Record its damage type in the roster first</div>}
                                    {choiceRule?.phase==='creation'&&<div className="text-[11px] text-[#E5B85C]">Creation choice: {storedMutagenChoice(item)?.skill??'Unrecorded — unavailable'}</div>}
                                    {choiceRule?.phase==='activation'&&<select aria-label={'Skill to lose for '+item.name} value={selectedSkill} onChange={e=>setMutagenSelections(prev=>({...prev,[selectionKey]:e.target.value}))} className="w-full rounded bg-[#11141B] text-xs p-2"><option value="">Choose a trained skill to lose</option>{choiceOptions.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}</select>}
                                    {choiceRule&&!prepareTemporaryMutagenGrant(item,recipient,choiceRule.phase==='activation'?selectedSkill||undefined:undefined)&&<div className="text-[11px] text-amber-300">Choose a valid skill for this recipient.</div>}
                                    <button
                                      key={item.id}
                                      type="button"
                                      {...longPressProps(() => buildConsumableInspect(item))}
                                      disabled={pendingAffix||needsResistance(item)||!!energyProfile(item.equipmentSourceId)&&!healing||!!choiceRule&&(!healing||!prepareTemporaryMutagenGrant(item,recipient,choiceRule.phase==='activation'?selectedSkill||undefined:undefined))||activeActionsRemaining < (gun?2:activity?.actions??1)||!!healing&&(!ready?.held||!availableRecipient)||(objectItem||lightTool)&&!ready?.held}
                                      onClick={() => handleUseConsumable(item.id,choiceRule?.phase==='activation'?selectedSkill:undefined)}
                                      className="w-full px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#62C38E]/15 border border-[#62C38E]/35 text-xs text-[#62C38E] flex items-center justify-between gap-2 disabled:opacity-40 cursor-pointer"
                                    >
                                      <span className="inline-flex items-center gap-1.5 truncate">
                                        <Heart className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{healing?(recipient.id===activeCombatant.id?'Drink ':'Administer ')+item.name+(item.resists?' ('+item.resists+')':''):isSpecialAmmunition(item)?'Activate '+item.name+(item.baneType?' ('+item.baneType.replace(/-/g,' ')+')':''):isCoatingDose(item)?'Apply '+item.name+(item.baneType?' ('+item.baneType.replace(/-/g,' ')+')':''):gun?'Fire '+item.name+' (2◆)':activity?'Use '+item.name+' ('+activity.actions+'◆)':scroll?item.name:objectItem||lightTool?'Activate '+item.name:item.name+(item.tailoredTo?' for '+item.tailoredTo:'')}</span>
                                      </span>
                                      <span className="font-mono shrink-0">×{item.quantity - item.usedThisSession}</span>
                                    </button>
                                    {isSpecialAmmunition(item)&&<div className="text-[11px] text-[#9CA3AF]">{needsBaneType(item)?'Record its creature type in the roster first':activeCombatant.conditions.some(c=>c.name==='Activated Ammunition'&&c.applicationId===item.id&&c.value===undefined)?'Ready · shoot it this turn':'Activate, then shoot it this turn'}</div>}
                                    {pendingAffix&&<div className="text-[11px] text-amber-300">{activeCombatant.carriedItems?.some(i=>i.consumableId===item.id&&i.affixedSourceId)?activatesAsAction(item.equipmentSourceId)?'Cannot be activated now':'Affixed · offered when its trigger happens':'Affix it in the roster first (10 minutes)'}</div>}
                                    {activity&&<div className="text-[11px] text-[#9CA3AF]">{saveSummary(activity)}</div>}
                                    {(healing||objectItem||lightTool)&&<div className="flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
                                      <span>{ready?.held?(scroll?'Ready · cast it from the Spells tab':isCoatingDose(item)?needsBaneType(item)?'Record its creature type in the roster first':'Ready · needs another free hand':activity?activity.target.kind==='area'&&activity.target.shape==='emanation'&&!thrownEmanation(activity.target)?'Ready · surrounds you':'Ready · aim it on the map next':objectItem?'Ready · tap an adjacent square first':'Ready · '+recipient.name):link?(link.initialContainerId?'Packed':'Stowed')+' · draw one dose first':'No accessible carried dose'}{healing&&ready?.held&&!availableRecipient?' · invalid recipient':''}</span>
                                      {link&&!ready?.held&&selection&&<button type="button" disabled={!drawAllowed} className="border border-white/15 rounded px-2 py-1 min-h-[32px] disabled:opacity-40" onClick={()=>dispatchEquipment(activeCombatant,'basic:draw',selection)}>Draw 1◆</button>}
                                    </div>}
                                    </div>;
                                  })}
                              </div>
                            )}
                            <CombatBoardSnares context={context}/>
 </>);
}
