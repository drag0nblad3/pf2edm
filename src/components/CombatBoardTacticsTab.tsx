import {SiloCrop} from './SiloCrop';
import {SILO_CROP,inCrop,ownsTillerFeat} from '../lib/rules/integration/bellflowerCrop';
import {giftPaying} from '../lib/rules/integration/sustainedGifts';
import {rescueChoices,containmentRequest,CUT_FREE} from '../lib/rules/integration/internalContainmentActions';
import {containmentGrant} from '../lib/rules/effects/internalContainment';
import {mapWallChoices,climbsFreely,ladderChoices,ladderRequest,type LadderChoice,strikeWallChoices,strikeWallRequest,struckPlace} from '../lib/rules/integration/battlefieldObjectStrike';
import {clearDebrisChoices,clearDebrisRequest} from '../lib/rules/integration/clearDebris';
import {clueInBonus} from '../lib/rules/integration/investigatorLead';
import {inspectionAvailable} from '../lib/rules/integration/investigatorInspection';
import {classFeatCrushingGrabDamage} from '../lib/rules/combat/classFeatPassives';
import {combinationWeapons} from '../lib/rules/integration/pairedHandOwnership';
import {pairedActivityRequest} from '../lib/rules/integration/basicCombatActions';
import {TUNNEL_WALL,tunnelWallAvailable,TENACIOUS,tenaciousActive,tenaciousRequirements} from '../lib/rules/integration/fighterStances';
import {tranceActions,tranceAvailable} from '../lib/rules/integration/spiritTrance';
import {lentActivities,wornActivities,ambientDartModes} from '../lib/rules/integration/playerSaveAbilities';
import {CombatBoardConsumables} from './CombatBoardConsumables';
import {saveLines} from '../lib/rules/effects/describeCompiled';
import {abilityResourceIssue} from '../lib/rules/integration/abilityResources';
import {LENT_ACTIVITY} from '../lib/rules/integration/reviewedSaveAbilityDefinition';
import {energyBurstPlan,storedEnergyChoice} from '../lib/rules/integration/energyMutagenRules';
import {energyProfile} from '../lib/rules/integration/energyMutagenProfiles';
import { objectItemReview } from '../lib/compendium/reviewedObjectItems';
import { heldObjectItem } from '../lib/rules/integration/transformedObjectItems';
import {useState} from 'react';
import {activationMutagenSkillOptions,storedMutagenChoice,prepareTemporaryMutagenGrant,effectiveCombatSkillRank} from '../lib/rules/integration/temporaryMutagenSkills';
import {FinalSurgeControls} from './FinalSurgeControls';
import {AnimistCircleActions} from './AnimistCircleActions';
import {MarshalOrderActions} from './MarshalOrderActions';
import {CommanderTacticActions} from './CommanderTacticActions';
import {cleanPenaltyEligible,cleanPenaltyRequest} from '../lib/rules/integration/compiledPenaltyInteract';
import {wornHood} from '../lib/rules/imports/wornItemModifiers';
import {wornUseOptions,wornUseIssue,wornUseRequest,raisedSkillActivation} from '../lib/rules/integration/wornUses';
import {conditionInteractChoices,conditionInteractRequest,conditionInteractLabel} from '../lib/rules/integration/conditionInteractRecovery';
import { AID_ASSURANCE_SKILLS } from '../lib/rules/integration/boardCheckActions';
import {ownsOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import {enjoyTheShowRequest,oneForAllRequest,ownsEnjoyTheShow,ownsOneForAll,ordinaryFeintAvailable} from '../lib/rules/integration/ordinaryTacticalActions';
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
import {canPerformanceDemoralize} from '../lib/rules/integration/bardFeatures';
import {quickRepairActionCost} from '../lib/rules/exploration/repairFeats';
import {combatRepairEligible,combatRepairRequest,REPAIR_MASTER,REPAIR_LEGENDARY,IMPROVISED_REPAIR,improvisedRepairRequest} from '../lib/rules/integration/combatRepair';
import { assuranceResult } from '../lib/rules/exploration/medicineFeats';
import {
  buildConsumableInspect,
} from './InspectOverlay';
import {isNativeDrinkConsumable,healingDoseReadiness} from '../lib/rules/integration/nativeHealingConsumable';
import {HOOD_ACTION,planEquipmentAction} from '../lib/rules/integration/equipmentActions';
import {createDiversionRequest,spokenDiversionEligible,distractingPerformanceRequest,siloCropRequest,ownsDistractingPerformance} from '../lib/rules/integration/createDiversion';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

/** An area a dose or form lends its user; the map takes over once it is chosen. */
function AreaAbilityRow({name,actions,lines,waiting,disabled,label='Aim '+name,onUse}:{name:string;label?:string;actions:number;lines:readonly string[];waiting?:boolean;disabled:boolean;onUse:()=>void}){
  return <div className="rounded border border-[#62C38E]/40 p-2 text-xs space-y-1"><p className="font-semibold">{name} ({actions}◆)</p>{lines.map(l=><p key={l}>{l}</p>)}{waiting&&<p>Not ready yet.</p>}<button type="button" disabled={disabled} className="w-full rounded border p-2 disabled:opacity-40" onClick={onUse}>{label}</button></div>;
}
export function CombatBoardTacticsTab({context}: {context:TacticalBoardViewContext}) {
  const { encounter,round,turnOwner,inspect, longPressProps, startAreaAim, actionTab, activeCombatant, activeActionsRemaining, canPay, selectedTarget, handleSecretCombatCheck, handleTacticalSkill, handleUseConsumable, tacticalSkillInfos, storedCombatants, boardStrikeGeometry, dispatchEquipment, dispatchBoardTransaction,pilotSequence,tryNativeAbility,inspectedTile } = context;
  const [mutagenSelections,setMutagenSelections]=useState<Record<string,string>>({});
  if(!activeCombatant)return null;
  const energyBurst=actionTab==='tactics'&&boardStrikeGeometry().strike?.nowSeconds!==undefined?energyBurstPlan(activeCombatant,boardStrikeGeometry().strike!.nowSeconds!):undefined;
  const lent=actionTab==='tactics'?lentActivities(activeCombatant,boardStrikeGeometry().strike?.nowSeconds):[];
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
                            <MarshalOrderActions context={context}/>
                            <AnimistCircleActions context={context}/>
                            <FinalSurgeControls context={context}/>
                            {classFeatCrushingGrabDamage(activeCombatant,'success','lethal')>0&&<div className="rounded border p-2 space-y-1 text-xs"><p className="font-semibold">Crushing Grab (1◆)</p><p>Grapple with {classFeatCrushingGrabDamage(activeCombatant,'success','lethal')} bludgeoning damage on success. Use ordinary Grapple to omit damage.</p><div className="grid grid-cols-2 gap-1">{(['lethal','nonlethal'] as const).map(mode=><button key={mode} type="button" className="rounded border p-2 disabled:opacity-40" disabled={!selectedTarget||selectedTarget.side!=='enemy'||selectedTarget.defeated||!canPay(activeCombatant,1)} onClick={()=>handleTacticalSkill('grapple',undefined,false,false,undefined,mode)}>{mode==='lethal'?'Crush':'Nonlethal crush'}</button>)}</div></div>}
                            {combinationWeapons(activeCombatant).map(([first,second])=>
                              <button type="button" className="rounded border p-2 text-xs" key={JSON.stringify([first.id,second.id])}
                                disabled={!canPay(activeCombatant,1)||activeCombatant.flourishUsed||!selectedTarget||selectedTarget.side!=='enemy'}
                                onClick={()=>selectedTarget&&dispatchBoardTransaction(pairedActivityRequest('board:combo:'+(++pilotSequence.current),'overwhelming-combination',activeCombatant.id,selectedTarget.id,[first.id,second.id]),boardStrikeGeometry())}>
                                Overwhelming Combination (1◆) · {first.name} → {second.name}
                              </button>)}
                            {tunnelWallAvailable(activeCombatant)&&
                              <button type="button" className="rounded border p-2 text-xs" disabled={!canPay(activeCombatant,1)||!activeCombatant.shield||activeCombatant.shieldHeld===false}
                                onClick={()=>dispatchBoardTransaction({id:'board:wall:'+(++pilotSequence.current),actorId:activeCombatant.id,actionId:TUNNEL_WALL,targetIds:[]},boardStrikeGeometry())}>
                                Tunnel Wall (1◆)
                              </button>}
                            {tenaciousRequirements(activeCombatant)&&!tenaciousActive(activeCombatant)&&
                              <button type="button" className="rounded border p-2 text-xs" disabled={!canPay(activeCombatant,1)}
                                onClick={()=>dispatchBoardTransaction({id:'board:tenacious:'+(++pilotSequence.current),actorId:activeCombatant.id,actionId:TENACIOUS,targetIds:[]},boardStrikeGeometry())}>
                                Tenacious Stance (1◆)
                              </button>}
                            {tranceActions.filter(d=>tranceAvailable(activeCombatant,d.id)).map(d=>
                              <button key={d.id} type="button" className="rounded border p-2 text-xs"
                                disabled={!canPay(activeCombatant,1)}
                                onClick={()=>dispatchBoardTransaction({id:'board:trance:'+(++pilotSequence.current),actorId:activeCombatant.id,actionId:d.id,targetIds:[]},boardStrikeGeometry())}>
                                {d.source.name} (1◆)
                              </button>)}
                            {ambientDartModes(activeCombatant).map(mode=>
                              <button key={mode} type="button" className="rounded border p-2 text-xs"
                                disabled={!selectedTarget||selectedTarget.side===activeCombatant.side||!canPay(activeCombatant,1)}
                                onClick={()=>selectedTarget&&tryNativeAbility({kind:'dart',mode,targetId:selectedTarget.id})}>
                                Spit Ambient Magic (1◆) · {mode} · 30 ft · basic Reflex
                              </button>)}
                            {lent.map(({sourceId,name,activity})=>{
                              const waiting=!!abilityResourceIssue(activeCombatant.abilityResources,activeCombatant.id,LENT_ACTIVITY+sourceId,activity.frequency,{encounterId:encounter.id,round});
                              return <AreaAbilityRow key={sourceId} name={name} actions={activity.actions} lines={saveLines(activity)} waiting={waiting} disabled={waiting||!canPay(activeCombatant,activity.actions)} onUse={()=>startAreaAim({kind:'lent-activity',sourceId})}/>;
                            })}
                            {actionTab==='tactics'&&wornActivities(activeCombatant,boardStrikeGeometry().strike?.nowSeconds).map(({activity,ready})=>{
                              const useId=activity.spendUse!.useId,direct=activity.target.kind!=='area',foe=selectedTarget&&selectedTarget.side!==activeCombatant.side?selectedTarget:undefined;
                              return <AreaAbilityRow key={activity.id} name={activity.source.name} actions={activity.actions} lines={saveLines(activity)} waiting={!ready} disabled={!ready||!canPay(activeCombatant,activity.actions)||direct&&!foe} {...(direct?{label:foe?'Use on '+foe.name:'Select an enemy first'}:{})}
                                onUse={()=>direct?tryNativeAbility({kind:'worn-activity',useId,targetId:foe!.id}):startAreaAim({kind:'worn-activity',useId})}/>;
                            })}
                            {energyBurst&&<AreaAbilityRow name="Energy Mutagen Burst" actions={2} lines={[energyBurst.dice+'d6 '+energyBurst.type+' · 30-foot cone · basic Reflex DC '+energyBurst.dc,'Ends the dose']} disabled={!canPay(activeCombatant,2)} onUse={()=>startAreaAim({kind:'energy-mutagen'})}/>}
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
                                  ...(ownsOverextendingFeint(activeCombatant)?[{key:'overextending_feint' as const,label:(activeCombatant.feats?.some(f=>f.name.trim().toLowerCase()==='goading feint')?'Goading Feint':'Overextending Feint')+' (1◆)',needsEnemy:true,secret:false,onClick:()=>handleTacticalSkill('feint',undefined,true)}]:[]),
                                  { key: 'aid', label: 'Aid Ally (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('aid') },
                                  ...(ownsEnjoyTheShow(activeCombatant)?[{key:'enjoy_the_show' as const,label:'Enjoy the Show (1◆)',needsEnemy:true,secret:false,onClick:()=>{if(selectedTarget)dispatchBoardTransaction(enjoyTheShowRequest('board:enjoy-the-show:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id),boardStrikeGeometry());}}]:[]),
                                  ...(ownsOneForAll(activeCombatant)?[{key:'one_for_all' as const,label:'One for All (1◆)',needsEnemy:false,secret:false,onClick:()=>{if(selectedTarget&&selectedTarget.side===activeCombatant.side&&selectedTarget.id!==activeCombatant.id)dispatchBoardTransaction(oneForAllRequest('board:one-for-all:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id),boardStrikeGeometry());}}]:[]),
                                  { key: 'take_cover', label: 'Take Cover (1◆)', needsEnemy: false, secret: false, onClick: () => handleTacticalSkill('take_cover') },
                                  ...(hasCondition(activeCombatant, 'Grabbed') ||
                                  hasCondition(activeCombatant, 'Restrained') ||
                                  hasCondition(activeCombatant, 'Immobilized') || hasCondition(activeCombatant, 'Escape-bound Speed Penalty') || hasCondition(activeCombatant, 'Attached Larva')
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
                                      (activeActionsRemaining < 1 && !giftPaying(activeCombatant,act.key==='recall'?'recall-knowledge':act.key) && !(act.key==='recall'&&turnOwner?.id===activeCombatant.id&&selectedTarget?.side==='enemy'&&(inspectionAvailable(activeCombatant,{encounterId:encounter.id,round,nowSeconds:context.inspectionNowSeconds})||automaticRecallOptions(activeCombatant,selectedTarget,{encounterId:encounter.id,round}).length))) ||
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
                              {ownsTillerFeat(activeCombatant,SILO_CROP)&&<SiloCrop key={activeCombatant.id} crop={storedCombatants.filter(c=>inCrop(activeCombatant,c))} disabled={!canPay(activeCombatant,1)||!diversionTargets.length} use={ids=>dispatchBoardTransaction(siloCropRequest('board:silo:'+(++pilotSequence.current),activeCombatant.id,ids,diversionTargets.map(c=>c.id)),boardStrikeGeometry())}/>}
                            </div>

                            {storedCombatants.filter(c=>combatRepairEligible(storedCombatants,activeCombatant.id,c.id,IMPROVISED_REPAIR,false,boardStrikeGeometry().strike)).map(t=><button key={'patch:'+t.id} type="button" disabled={!canPay(activeCombatant,3)} onClick={()=>dispatchBoardTransaction(improvisedRepairRequest('board:patch:'+(++pilotSequence.current),activeCombatant.id,t.id),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded border border-white/15 text-xs disabled:opacity-40">Patch {t.name}'s shield (3◆)</button>)}
                            {repairCost&&repairTargets.map(t=><div key={'repair:'+t.id} className="flex flex-wrap gap-1"><button type="button" disabled={!canPay(activeCombatant,repairCost)} onClick={()=>dispatchBoardTransaction(combatRepairRequest('board:repair:'+(++pilotSequence.current),activeCombatant.id,t.id,repairCost),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded border border-white/15 text-xs disabled:opacity-40">Repair {t.name}'s shield ({repairCost}◆)</button>{assuranceResult(activeCombatant,'crafting',activeCombatant.level,activeCombatant.skillRanks?.crafting??0)!==undefined&&<button type="button" disabled={!canPay(activeCombatant,repairCost)} onClick={()=>dispatchBoardTransaction(combatRepairRequest('board:repair:'+(++pilotSequence.current),activeCombatant.id,t.id,repairCost,true),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded border border-[#E5B85C]/40 text-xs disabled:opacity-40">Assurance ({repairCost}◆)</button>}</div>)}
                            {raisedSkillActivation(activeCombatant,'feint')&&<button type="button" disabled={!canPay(activeCombatant,1)||!selectedTarget||!ordinaryFeintAvailable(storedCombatants,activeCombatant.id,selectedTarget.id,boardStrikeGeometry().strike)} onClick={()=>handleTacticalSkill('feint',undefined,false,false,undefined,undefined,true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">{raisedSkillActivation(activeCombatant,'feint')?.name} (Feint · 1◆)</button>}
                            {wornUseOptions(activeCombatant,boardStrikeGeometry().strike?.nowSeconds).map(option=><button key={option.itemId+option.id} type="button" disabled={!option.ready||!canPay(activeCombatant,option.cost)||!!wornUseIssue(storedCombatants,activeCombatant.id,option.selfOnly?activeCombatant.id:selectedTarget?.id??activeCombatant.id,option.id,boardStrikeGeometry().strike)} onClick={()=>dispatchBoardTransaction(wornUseRequest('board:item-daily:'+(++pilotSequence.current),activeCombatant.id,option.selfOnly?activeCombatant.id:selectedTarget?.id??activeCombatant.id,option.id),boardStrikeGeometry())} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">{option.name} · {option.activationName} ({option.ready?option.cost+'◆'+(option.oneMore?', One More Activation':''):'used'})</button>)}
                            {wornHood(activeCombatant)&&<button type="button" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,HOOD_ACTION,{kind:'item',itemId:wornHood(activeCombatant)!.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>context.dispatchEquipment(activeCombatant,HOOD_ACTION,{kind:'item',itemId:wornHood(activeCombatant)!.id})} className="w-full px-2 py-1.5 min-h-[44px] rounded-lg border border-white/15 text-xs disabled:opacity-40">{wornHood(activeCombatant)!.name}: pull the hood {activeCombatant.wornSkillState?.hoodUp?'down':'up'} (1◆)</button>}
                            {rescueChoices(storedCombatants,activeCombatant.id,boardStrikeGeometry().strike).map(c=><button key={'cut-free:'+c.id} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(containmentRequest('board:cut-free:'+(++pilotSequence.current),activeCombatant.id,c.id,CUT_FREE),boardStrikeGeometry())} className="rounded border p-2 text-xs disabled:opacity-40">Cut free {c.name} ({3-containmentGrant(c)!.internalContainment!.rescueActions} actions left)</button>)}
                            {clearDebrisChoices(activeCombatant,storedCombatants,boardStrikeGeometry()).map(p=><button key={'debris:'+p.x+','+p.y} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(clearDebrisRequest('board:clear-debris:'+(++pilotSequence.current),activeCombatant.id,p.x,p.y),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">{p.label} ({p.x+1}, {p.y+1}) · 1◆</button>)}
                            {(boardStrikeGeometry().strike?strikeWallChoices(activeCombatant,storedCombatants,boardStrikeGeometry().strike!):[]).map(p=><button key={'wall:'+p.x+','+p.y+','+p.side+p.weaponId} type="button" disabled={!canPay(activeCombatant,1)||turnOwner?.id!==activeCombatant.id} onClick={()=>dispatchBoardTransaction(strikeWallRequest('board:strike-wall:'+(++pilotSequence.current),activeCombatant.id,p.x,p.y,p.side,p.weaponId),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Strike the {p.wall} with {p.weapon} ({struckPlace(p)}; {p.hp} HP) · 1◆</button>)}
                            <MapWallControls context={context}/>
                            <LadderControls context={context}/>
                            {conditionInteractChoices(activeCombatant).map(c=><button key={'wipe:'+c.applicationId} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(conditionInteractRequest('board:wipe:'+(++pilotSequence.current),activeCombatant.id,c.applicationId!),boardStrikeGeometry())} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">{conditionInteractLabel(c)} ({storedCombatants.find(a=>a.id===c.sourceId)?.name??'spell'}) (1◆)</button>)}
                            {cleanTargets.map(t=><button key={'clean:'+t.id} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(cleanPenaltyRequest('board:clean:'+(++pilotSequence.current),activeCombatant.id,t.id),boardStrikeGeometry())} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Clean off {t.id===activeCombatant.id?'self':t.name} (1◆)</button>)}
                            {turnOwner?.id===activeCombatant.id&&inspectionAvailable(activeCombatant,{encounterId:encounter.id,round,nowSeconds:context.inspectionNowSeconds})&&<button type="button" onClick={()=>handleSecretCombatCheck('seek',false,true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C]">Expeditious Inspection · Seek (Free)</button>}
                            {actionTab==='tactics'&&turnOwner?.id===activeCombatant.id&&storedCombatants.flatMap(helper=>{
                              const lead=storedCombatants.find(c=>c.id===helper.investigationTargetId);
                              const bonus=lead&&clueInBonus(helper,activeCombatant,lead,{encounterId:encounter.id,round,nowSeconds:context.inspectionNowSeconds},context.tileMap,'seek');
                              return bonus?[<button key={'clue-seek:'+helper.id} type="button" disabled={activeActionsRemaining<1} onClick={()=>handleSecretCombatCheck('seek',false,false,helper.id)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs disabled:opacity-40">Seek with {helper.name} · Clue In (1◆)</button>]:[];
                            })}
                            {assuranceResult(activeCombatant,'stealth',activeCombatant.level,activeCombatant.skillRanks?.stealth??0)!==undefined&&<button type="button" disabled={activeActionsRemaining<1} onClick={()=>handleSecretCombatCheck('hide',true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C] disabled:opacity-40">Hide with Assurance (1◆)</button>}
                            {canPerformanceDemoralize(activeCombatant)&&<button type="button" disabled={activeActionsRemaining<1||selectedTarget?.side!=='enemy'||Boolean(selectedTarget&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill('demoralize',undefined,false,true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C] disabled:opacity-40">Demoralize with Performance (1◆)</button>}

                            {(['athletics','acrobatics','deception','intimidation'] as const).map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,effectiveCombatSkillRank(activeCombatant,skill)??0);
                              if(total===undefined)return null;
                              const held=hasCondition(activeCombatant,'Grabbed')||hasCondition(activeCombatant,'Restrained')||hasCondition(activeCombatant,'Immobilized')||hasCondition(activeCombatant,'Escape-bound Speed Penalty')||hasCondition(activeCombatant,'Attached Larva');
                              const kinds=skill==='athletics'?(['trip','shove','reposition','grapple','disarm',...(held?['escape' as const]:[])] as const):skill==='acrobatics'?(held?['escape' as const]:[]):skill==='deception'?['feint' as const]:['demoralize' as const];
                              return kinds.length>0?<div key={skill} className="space-y-1"><div className="text-[10px] text-[#E5B85C] font-semibold">Assurance · {skill} {total}</div><div className="grid grid-cols-2 gap-1">{kinds.map(kind=><button key={kind} type="button" disabled={!canPay(activeCombatant,1,kind)||(kind==='escape'?activeCombatant.escapeLockedThisTurn:!selectedTarget||selectedTarget.defeated||kind!=='reposition'&&selectedTarget.side!=='enemy'||hasCondition(activeCombatant,'Restrained')||kind==='demoralize'&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill(kind,undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] capitalize disabled:opacity-40">{kind} · {total}</button>)}</div></div>:null;
                            })}

                            {AID_ASSURANCE_SKILLS.map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,effectiveCombatSkillRank(activeCombatant,skill)??0);
                              if(total===undefined)return null;
                              return <button key={'aid-assurance-'+skill} type="button" disabled={!canPay(activeCombatant,1)||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')||!selectedTarget||selectedTarget.id===activeCombatant.id||selectedTarget.side!=='pc'||selectedTarget.defeated||hasCondition(selectedTarget,'Dying')} onClick={()=>handleTacticalSkill('aid',undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] disabled:opacity-40">Prepare Aid · {skill} Assurance {total}</button>;
                            })}
                            <CombatBoardConsumables context={context} mutagenSelections={mutagenSelections} setMutagenSelections={setMutagenSelections}/>
                          </div>
                        )}

  </>);
}

/** Up and down a palisade's ladders and along its ledges, for whoever is beside one. */
function LadderControls({context}:{context:TacticalBoardViewContext}) {
  const {activeCombatant,turnOwner,canPay,storedCombatants,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
  const strike=activeCombatant&&turnOwner?.id===activeCombatant.id?boardStrikeGeometry().strike:undefined,all=strike&&activeCombatant?ladderChoices(activeCombatant,storedCombatants,strike):[];
  if(!activeCombatant||!all.length)return null;
  const go=(c:LadderChoice)=>dispatchBoardTransaction(ladderRequest('board:ladder:'+(++pilotSequence.current),activeCombatant.id,c),boardStrikeGeometry()),off=!canPay(activeCombatant,1),along=all.filter(c=>c.way==='along');
  const words={up:'Climb the ladder',down:'Climb down the ladder',jump:'Drop to the ground',over:'Go over the wall'} as const;
  return <div className="w-full flex flex-col gap-1.5">
    {all.map(c=>c.way==='along'?null:<button key={c.way+c.x+','+c.y} type="button" disabled={off} onClick={()=>go(c)} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">{words[c.way]} ({c.feet} ft{c.way==='jump'||c.way==='over'&&!climbsFreely(activeCombatant)?' fall':''}) · 1◆</button>)}
    {along.length>0&&<select aria-label="Move along the ledge" value="" disabled={off} onChange={e=>{const c=along[Number(e.target.value)];if(c)go(c);}} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 bg-transparent text-xs disabled:opacity-40">
      <option value="" className="text-black">Move along the ledge · 1◆</option>
      {along.map((c,i)=><option key={c.x+','+c.y} value={i} className="text-black">To {c.x+1}, {c.y+1} ({c.feet} ft)</option>)}
    </select>}
  </div>;
}

/** The walls of the map are listed only when asked for: there can be many, and few are worth a Strike. */
function MapWallControls({context}:{context:TacticalBoardViewContext}) {
  const {activeCombatant,turnOwner,canPay,storedCombatants,tileMap,boardStrikeGeometry,dispatchBoardTransaction,pilotSequence}=context;
  const [open,setOpen]=useState(false),[picked,setPicked]=useState('');
  if(!activeCombatant||turnOwner?.id!==activeCombatant.id||![...tileMap.values()].some(t=>t.terrain==='wall'))return null;
  const strike=open?boardStrikeGeometry().strike:undefined,all=strike?mapWallChoices(activeCombatant,storedCombatants,strike):[];
  const places=[...new Map(all.map(p=>[p.x+','+p.y,p])).entries()],at=places.some(([k])=>k===picked)?picked:places[0]?.[0];
  return <div className="w-full flex flex-col gap-1.5">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs">Break a wall {open?'▴':'▾'}</button>
    {open&&(at===undefined?<p className="text-xs opacity-70">No wall you can damage is within reach or 30 feet.</p>:<>
      <select aria-label="Wall to break" value={at} onChange={e=>setPicked(e.target.value)} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 bg-transparent text-xs">
        {places.map(([k,p])=><option key={k} value={k} className="text-black">{p.wall} ({struckPlace(p)}): {p.hp} HP</option>)}
      </select>
      {all.filter(p=>p.x+','+p.y===at).map(p=><button key={p.weaponId} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(strikeWallRequest('board:strike-wall:'+(++pilotSequence.current),activeCombatant.id,p.x,p.y,p.side,p.weaponId),boardStrikeGeometry())} className="px-2 py-1.5 min-h-[38px] rounded-lg border border-white/15 text-xs disabled:opacity-40">Strike it with {p.weapon} · 1◆</button>)}
    </>)}
  </div>;
}
