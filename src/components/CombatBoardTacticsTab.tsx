import {energyBurstPlan,storedEnergyChoice} from '../lib/rules/integration/energyMutagenRules';
import {energyProfile} from '../lib/rules/integration/energyMutagenProfiles';
import { objectItemReview } from '../lib/compendium/reviewedObjectItems';
import { heldObjectItem } from '../lib/rules/integration/transformedObjectItems';
import {useState} from 'react';
import {activationMutagenSkillOptions,storedMutagenChoice,temporaryMutagenSkillRules,prepareTemporaryMutagenGrant,effectiveCombatSkillRank} from '../lib/rules/integration/temporaryMutagenSkills';
import {FinalSurgeControls} from './FinalSurgeControls';
import {AnimistCircleActions} from './AnimistCircleActions';
import {CommanderTacticActions} from './CommanderTacticActions';
import {cleanPenaltyEligible,cleanPenaltyRequest} from '../lib/rules/integration/compiledPenaltyInteract';
import { AID_ASSURANCE_SKILLS } from '../lib/rules/integration/boardCheckActions';
import {ownsOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import {
  EyeOff,
  Heart,
} from 'lucide-react';
import {
  cannotAct,
  hasCondition,
  withinCreatureReach, checkCreatureLine,
} from '../lib/combatEngine';
import {
  getEnemyKnowledge,
  getRecallEscalationInfo,
} from '../lib/enemyIntel';
import {automaticRecallOptions} from '../lib/enemyIntel';
import {canPerformanceDemoralize, ownsBardFeat } from '../lib/rules/integration/bardFeatures';
import {quickRepairActionCost} from '../lib/rules/exploration/repairFeats';
import {combatRepairEligible,combatRepairRequest,REPAIR_MASTER,REPAIR_LEGENDARY} from '../lib/rules/integration/combatRepair';
import { assuranceResult } from '../lib/rules/exploration/medicineFeats';
import {
  buildConsumableInspect,
} from './InspectOverlay';
import {isNativeDrinkConsumable,healingDoseReadiness} from '../lib/rules/integration/nativeHealingConsumable';
import {planEquipmentAction} from '../lib/rules/integration/equipmentActions';
import {createDiversionRequest,spokenDiversionEligible,distractingPerformanceRequest,ownsDistractingPerformance} from '../lib/rules/integration/createDiversion';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardTacticsTab({context}: {context:TacticalBoardViewContext}) {
  const { encounter,round,turnOwner,inspect, longPressProps, actionTab, activeCombatant, activeActionsRemaining, canPay, selectedTarget, handleSecretCombatCheck, handleTacticalSkill, handleUseConsumable, tacticalSkillInfos, storedCombatants, boardStrikeGeometry, dispatchEquipment, dispatchBoardTransaction,pilotSequence,tryNativeAbility,inspectedTile } = context;
  const [mutagenSelections,setMutagenSelections]=useState<Record<string,string>>({});
  if(!activeCombatant)return null;
  const energyBurst=actionTab==='tactics'&&boardStrikeGeometry().strike?.nowSeconds!==undefined?energyBurstPlan(activeCombatant,boardStrikeGeometry().strike!.nowSeconds!):undefined;
  const energyAim=inspectedTile??(selectedTarget?{x:selectedTarget.x,y:selectedTarget.y}:undefined);
  const repairCost=quickRepairActionCost(activeCombatant);
  const repairTargets=repairCost&&actionTab==='tactics'?storedCombatants.filter(c=>combatRepairEligible(storedCombatants,activeCombatant.id,c.id,repairCost===1?REPAIR_LEGENDARY:REPAIR_MASTER,false,boardStrikeGeometry().strike)):[];
  const cleanTargets=actionTab==='tactics'?storedCombatants.filter(c=>(c.id===activeCombatant.id||c.id===selectedTarget?.id)&&cleanPenaltyEligible(storedCombatants,activeCombatant.id,c.id,boardStrikeGeometry().strike)):[];
  const diversionTargets=actionTab==='tactics'?storedCombatants.filter(c=>spokenDiversionEligible(activeCombatant,c,boardStrikeGeometry().tileMap)):[];
  const diversionTarget=diversionTargets.find(c=>c.id===selectedTarget?.id);
  const divert=(ids:string[])=>dispatchBoardTransaction(createDiversionRequest('board:diversion:'+(++pilotSequence.current),activeCombatant.id,ids),boardStrikeGeometry());
  return (<>
                        {/* TAB: Tactics, Secret Checks & Consumables */}
                        {actionTab === 'tactics' && (
                          <div className="space-y-2">
                            <CommanderTacticActions context={context}/>
                            <AnimistCircleActions context={context}/>
                            <FinalSurgeControls context={context}/>
                            {energyBurst&&<div className="rounded border border-[#62C38E]/40 p-2 text-xs space-y-1"><p className="font-semibold">Energy Mutagen Burst (2◆)</p><p>{energyBurst.dice}d6 {energyBurst.type} · 30 ft cone · basic Reflex DC {energyBurst.dc}. Ends the dose.</p><p>Select a direction on the board. Allies in the cone are affected.</p><button type="button" disabled={!energyAim||!canPay(activeCombatant,2)} className="w-full rounded border p-2 disabled:opacity-40" onClick={()=>{if(energyAim)tryNativeAbility({kind:'energy-mutagen',aim:{x:energyAim.x,y:energyAim.y}});}}>Release energy</button></div>}
                            <div className="grid grid-cols-2 gap-1.5">
                              {(
                                [
                                  {
                                    key: 'recall',
                                    label: (() => {
                                      if (!selectedTarget || selectedTarget.side !== 'enemy') return 'Recall (1◆)';
                                      const tIntel = getEnemyKnowledge(selectedTarget);
                                      if (tIntel.rkFailedPcIds.includes(activeCombatant.id)) return 'Recall (Locked)';
                                      const esc = getRecallEscalationInfo(tIntel);
                                      if (esc.exhausted) return 'Recall (Maxed)';
                                      return esc.adjustment > 0 ? `Recall (+${esc.adjustment} DC)` : 'Recall (1◆)';
                                    })(),
                                    needsEnemy: true,
                                    secret: true,
                                    onClick: () => handleSecretCombatCheck('recall'),
                                  },
                                  { key: 'hide', label: 'Hide (Secret)', needsEnemy: false, secret: true, onClick: () => handleSecretCombatCheck('hide') },
                                  { key: 'seek', label: 'Seek (Secret)', needsEnemy: false, secret: false, onClick: () => handleSecretCombatCheck('seek') },
                                  {
                                    key: 'demoralize',
                                    label:
                                      selectedTarget?.side === 'enemy' && activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id)
                                        ? 'Demoralize (Imm.)'
                                        : 'Demoralize (1◆)',
                                    needsEnemy: true,
                                    secret: false,
                                    onClick: () => handleTacticalSkill('demoralize'),
                                  },
                                  { key: 'trip', label: 'Trip (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('trip') },
                                  { key: 'shove', label: 'Shove (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('shove') },
                                  { key: 'reposition', label:'Reposition (1◆)',needsEnemy:false,secret:false,onClick:()=>handleTacticalSkill('reposition') },
                                  { key: 'grapple', label: 'Grapple (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('grapple') },
                                  { key: 'disarm', label: 'Disarm (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('disarm') },
                                  { key: 'feint', label: 'Feint (1◆)', needsEnemy: true, secret: false, onClick: () => handleTacticalSkill('feint') },
                                  ...(ownsOverextendingFeint(activeCombatant)?[{key:'overextending_feint' as const,label:'Overextending Feint (1◆)',needsEnemy:true,secret:false,onClick:()=>handleTacticalSkill('feint',undefined,true)}]:[]),
                                  { key: 'aid', label: 'Aid Ally (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('aid') },
                                  { key: 'take_cover', label: 'Take Cover (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('take_cover') },
                                  ...(hasCondition(activeCombatant, 'Grabbed') ||
                                  hasCondition(activeCombatant, 'Restrained') ||
                                  hasCondition(activeCombatant, 'Immobilized')
                                    ? [{ key: 'escape' as const, label: 'Escape (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('escape') }]
                                    : []),
                                  ...(hasCondition(activeCombatant, 'Disarmed')
                                    ? [{ key: 'regrip' as const, label: 'Regrip (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('regrip') }]
                                    : []),
                                ] as const
                              ).map((act) => {
                                const info = tacticalSkillInfos[act.key];
                                const recallBlocked =
                                  act.key === 'recall' &&
                                  selectedTarget?.side === 'enemy' &&
                                  (getRecallEscalationInfo(getEnemyKnowledge(selectedTarget)).exhausted ||
                                    getEnemyKnowledge(selectedTarget).rkFailedPcIds.includes(activeCombatant.id));
                                const demoralizeImmune =
                                  act.key === 'demoralize' &&
                                  selectedTarget?.side === 'enemy' &&
                                  Boolean(activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id));
                                return (
                                  <button
                                    key={act.key}
                                    type="button"
                                    {...longPressProps(() => ({
                                      title: info.title,
                                      subtitle: info.subtitle,
                                      accent: act.secret ? 'gold' : 'purple',
                                      sections: [{ heading: 'PF2e Tactical Action', body: info.body }],
                                    }))}
                                    disabled={
                                      (activeActionsRemaining < 1 && !(act.key==='recall'&&turnOwner?.id===activeCombatant.id&&selectedTarget?.side==='enemy'&&automaticRecallOptions(activeCombatant,selectedTarget,{encounterId:encounter.id,round}).length)) ||
                                      recallBlocked ||
                                      demoralizeImmune ||
                                      (act.needsEnemy && (!selectedTarget || selectedTarget.side !== 'enemy'))
                                    }
                                    onClick={act.onClick}
                                    className={`px-2 py-1.5 min-h-[38px] rounded-lg border text-xs font-medium flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer ${
                                      act.key === 'recall'
                                        ? 'bg-[#D4A24C]/15 border-[#D4A24C]/40 text-[#E5B85C]'
                                        : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                                    }`}
                                  >
                                    {act.secret && <EyeOff className="w-3 h-3 text-[#E5B85C] shrink-0" />}
                                    <span className="truncate">{act.label}</span>
                                  </button>
                                );
                              })}
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <button type="button" disabled={!canPay(activeCombatant,1)||!diversionTarget} onClick={()=>diversionTarget&&divert([diversionTarget.id])} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Diversion · selected (1◆)</button>
                              <button type="button" disabled={!canPay(activeCombatant,1)||!diversionTargets.length} onClick={()=>divert(diversionTargets.map(c=>c.id))} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Diversion · all {diversionTargets.length} (1◆)</button>
                              <span className="col-span-2 text-[10px] text-[#9CA3AF]">Distracting words · requires a shared language</span>
                              {ownsDistractingPerformance(activeCombatant)&&storedCombatants.filter(c=>c.id!==activeCombatant.id&&c.side===activeCombatant.side&&!c.defeated).map(ally=><button key={ally.id} type="button" disabled={!canPay(activeCombatant,1)||!diversionTargets.length} onClick={()=>dispatchBoardTransaction(distractingPerformanceRequest('board:diversion-ally:'+(++pilotSequence.current),activeCombatant.id,ally.id,diversionTargets.map(c=>c.id)),boardStrikeGeometry())} className="col-span-2 px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Distract for {ally.name} · all observers (1◆)</button>)}
                            </div>

                            {repairCost&&repairTargets.map(t=><div key={'repair:'+t.id} className="flex flex-wrap gap-1"><button type="button" disabled={!canPay(activeCombatant,repairCost)} onClick={()=>dispatchBoardTransaction(combatRepairRequest('board:repair:'+(++pilotSequence.current),activeCombatant.id,t.id,repairCost),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded border border-white/15 text-xs disabled:opacity-40">Repair {t.name}'s shield ({repairCost}◆)</button>{assuranceResult(activeCombatant,'crafting',activeCombatant.level,activeCombatant.skillRanks?.crafting??0)!==undefined&&<button type="button" disabled={!canPay(activeCombatant,repairCost)} onClick={()=>dispatchBoardTransaction(combatRepairRequest('board:repair:'+(++pilotSequence.current),activeCombatant.id,t.id,repairCost,true),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded border border-[#E5B85C]/40 text-xs disabled:opacity-40">Assurance ({repairCost}◆)</button>}</div>)}
                            {cleanTargets.map(t=><button key={'clean:'+t.id} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(cleanPenaltyRequest('board:clean:'+(++pilotSequence.current),activeCombatant.id,t.id),boardStrikeGeometry())} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Clean off {t.id===activeCombatant.id?'self':t.name} (1◆)</button>)}
                            {assuranceResult(activeCombatant,'stealth',activeCombatant.level,activeCombatant.skillRanks?.stealth??0)!==undefined&&<button type="button" disabled={activeActionsRemaining<1} onClick={()=>handleSecretCombatCheck('hide',true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C] disabled:opacity-40">Hide with Assurance (1◆)</button>}
                            {canPerformanceDemoralize(activeCombatant)&&<button type="button" disabled={activeActionsRemaining<1||selectedTarget?.side!=='enemy'||Boolean(selectedTarget&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill('demoralize',undefined,false,true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C] disabled:opacity-40">Demoralize with Performance (1◆)</button>}

                            {(['athletics','acrobatics','deception','intimidation'] as const).map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,effectiveCombatSkillRank(activeCombatant,skill)??0);
                              if(total===undefined)return null;
                              const held=hasCondition(activeCombatant,'Grabbed')||hasCondition(activeCombatant,'Restrained')||hasCondition(activeCombatant,'Immobilized');
                              const kinds=skill==='athletics'?(['trip','shove','reposition','grapple','disarm',...(held?['escape' as const]:[])] as const):skill==='acrobatics'?(held?['escape' as const]:[]):skill==='deception'?['feint' as const]:['demoralize' as const];
                              return kinds.length>0?<div key={skill} className="space-y-1"><div className="text-[10px] text-[#E5B85C] font-semibold">Assurance · {skill} {total}</div><div className="grid grid-cols-2 gap-1">{kinds.map(kind=><button key={kind} type="button" disabled={!canPay(activeCombatant,1)||(kind==='escape'?activeCombatant.escapeLockedThisTurn:!selectedTarget||selectedTarget.defeated||kind!=='reposition'&&selectedTarget.side!=='enemy'||hasCondition(activeCombatant,'Restrained')||kind==='demoralize'&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill(kind,undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] capitalize disabled:opacity-40">{kind} · {total}</button>)}</div></div>:null;
                            })}

                            {AID_ASSURANCE_SKILLS.map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,effectiveCombatSkillRank(activeCombatant,skill)??0);
                              if(total===undefined)return null;
                              return <button key={'aid-assurance-'+skill} type="button" disabled={!canPay(activeCombatant,1)||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')||!selectedTarget||selectedTarget.id===activeCombatant.id||selectedTarget.side!=='pc'||selectedTarget.defeated||hasCondition(selectedTarget,'Dying')} onClick={()=>handleTacticalSkill('aid',undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] disabled:opacity-40">Prepare Aid · {skill} Assurance {total}</button>;
                            })}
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
                          </div>
                        )}

  </>);
}
