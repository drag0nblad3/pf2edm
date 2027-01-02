import {usesStepReload} from '../lib/rules/integration/equipmentActionPlan';
import {haftReady} from '../lib/rules/integration/haftStriker';
import {SupportDot} from './SupportMark';
import {publishedRangedTrip,ownedModularWeapon,modularPhysicalDamageTypes} from '../lib/weaponEquipmentFacts';
import {ArchetypeStrikeControls} from './ArchetypeStrikeControls';
import {StrikeEquipmentControls,StrikeShieldControls} from './StrikeEquipmentControls';
import {GunGambleControls} from './GunGambleControls';
import {ThoughtfulReloadActions} from './ThoughtfulReloadActions';
import {innovationWeaponDieStep} from '../lib/rules/integration/inventorInnovation';
import {resolveWeaponDice} from '../lib/rules/resolution/weaponDamage';
import {TWISTING_TREE_REGRIP,twistingTreeRegripOwner,twistingTreeGrip} from '../lib/rules/integration/magusTwistingTree';
import {RELOADING_CASCADE,volatileSparkFirearm} from '../lib/rules/integration/magusVolatileSpark';
import {liveWeaponTraitProfile} from '../lib/rules/integration/weaponHistory';
import {wieldedParryWeapon,weaponParryAC,weaponParryBonus} from '../lib/rules/traits/weaponParry';
import {versatileStrikeDamageType} from '../lib/rules/traits/weaponProfile';
import {previewBasicAction,weaponParryRequest,strikeRequest,equipmentRequest} from '../lib/rules/integration/basicCombatActions';
import {effectiveShieldHardness,effectiveShieldWeapon,isShieldAttachment,strikeRangeIncrement} from '../lib/playerRules';
import {weaponRangeLabel} from '../lib/rules/combat/weaponRange';
import {lightningSwapAcquired,lightningSwapChoices,lightningSwapRequest,planLightningSwap} from '../lib/rules/integration/equipmentActions';
import { implementHeld, isThaumaturge } from '../lib/rules/integration/thaumaturge';
import {strikeLethality} from '../lib/rules/combat/statistics';
import { weaponGripTraits } from '../lib/playerRules';
import { weaponTurnId } from '../lib/rules/integration/weaponHistory';
import { RUNNING_RELOAD } from '../lib/rules/integration/runningReload';
import { quickDrawRequest,quickShotRequest,brandishingDrawRequest } from '../lib/rules/integration/basicCombatActions';
import { finisherIds,CONFIDENT_FINISHER,UNBALANCING_FINISHER,RETREATING_FINISHER } from '../lib/rules/integration/swashbucklerFinishers';
const finisherName=(id:string)=>id===CONFIDENT_FINISHER?'Confident Finisher':id===UNBALANCING_FINISHER?'Unbalancing Finisher':'Retreating Finisher';
import { QUICK_DRAW, QUICK_SHOT, BRANDISHING_DRAW, quickDrawIssues,quickShotWeapon } from '../lib/rules/integration/quickDraw';
import {reloadingStrikeWeapons,reloadingStrikeIssues,reloadingStrikeRequest} from '../lib/rules/integration/reloadingStrike';
import { hasActionGrant } from '../lib/rules/imports/actionGrants';
import {spokenDiversionEligible} from '../lib/rules/integration/createDiversion';
import {ownedBluntShot} from '../lib/rules/integration/inventorInnovation';
import {LUNGE,strikeProgramReady} from '../lib/rules/imports/strikePrograms';
import {strikeVariantRequest} from '../lib/rules/integration/strikeVariants';
import {lungeManeuvers,lungeManeuverRequest,lungeManeuverAvailable,ordinaryAthleticsRequest,ordinaryAthleticsAvailable} from '../lib/rules/integration/ordinaryAthleticsActions';
import { CLEAR_PATH,hasClearPath,planEquipmentAction, RACONTEUR_DEMORALIZE,hasRaconteurReload,CROSSBOW_TERROR,hasCrossbowTerror,COVERED_RELOAD,hasCoveredReload,CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,hasCrossbowAce } from '../lib/rules/integration/equipmentActions';
import {
  Shield,
} from 'lucide-react';
import {
  cannotAct,
  getEffectiveAttackBonus,
  hasCondition,
} from '../lib/combatEngine';
import {
  formatMod,
  rollD20,
} from '../lib/pf2eRules';
import {activeClassStance,stanceStrikeProblem} from '../lib/earlyClassFeatures';
import {weaponHands,weaponHeld,weaponReady,availableHands,canReloadWeapon} from '../lib/playerRules';
import {
  buildWeaponInspect,
} from './InspectOverlay';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

export function CombatBoardStrikeTab({context}: {context:TacticalBoardViewContext}) {
  const { longPressProps, storedCombatants, setCombatants, pilotSequence, round, nonlethalStrikes, setNonlethalStrikes, setMoveMode, setReloadMoveChoice, actionTab, turnOwner, activeCombatant, canPay, selectedTarget, pushLog, canRaiseShield, raiseShield, combatantSnapshot, boardStrikeGeometry, dispatchBoardTransaction, spendActions, triggerReactiveStrikes, executeStrike, dispatchEquipment, changeHeldEquipment } = context;
  if(!activeCombatant)return null;
  return (<>
                        {/* TAB: Strikes */}
                        {actionTab === 'strikes' && (
                          <div className="space-y-1.5">
                            {activeCombatant.weapons.length === 0 && (
                              <p className="text-xs text-[#9CA3AF]">
                                {activeCombatant.companionKind === 'familiar'
                                  ? 'Familiars cannot make Strikes (use Move or Tactics).'
                                  : 'No weapons equipped on this unit.'}
                              </p>
                            )}
                            {activeCombatant.weapons.filter(w=>!w.haftOf||haftReady(activeCombatant,w)).filter(w=>!w.requiresBeastkinHybrid||activeCombatant.beastkinForm==='hybrid').filter(w=>!w.onlyForAction).filter(w=>!w.bestialRageAttack||hasCondition(activeCombatant,'Raging')).filter(w=>!w.requiresStance||activeClassStance(activeCombatant)===w.requiresStance).map((w) => {
                              const lethality = nonlethalStrikes!==strikeLethality(w,undefined,activeCombatant).nonlethal?{nonlethal:nonlethalStrikes}:undefined;
                              const atkInfo = getEffectiveAttackBonus(activeCombatant, w, selectedTarget,undefined,{combatants:storedCombatants,weaponHistoryTurnId:weaponTurnId(activeCombatant,turnOwner?.id,round),nonlethal:lethality?.nonlethal});
                              const needsReload = w.reload > 0 && w.loaded === false && !w.jammed;
                              const stepReload=usesStepReload(activeCombatant,w),reloadCost=stepReload?1:w.reload;
                              const held=weaponHeld(activeCombatant,w);const ready=weaponReady(activeCombatant,w);
                              const grip=activeCombatant.heldWeaponHands?.[w.id],gripTraits=weaponGripTraits(w);
                              const freeGripPreview=grip===1&&twistingTreeRegripOwner(activeCombatant)&&twistingTreeGrip(activeCombatant,w)===1?previewBasicAction(combatantSnapshot,equipmentRequest('preview:free-grip:'+w.id,activeCombatant.id,TWISTING_TREE_REGRIP,{kind:'weapon',weaponId:w.id}),boardStrikeGeometry()):undefined;
                              const freeGrip=freeGripPreview?.route==='resolver'&&freeGripPreview.result.allowed;
                              const gripAction=freeGrip?TWISTING_TREE_REGRIP:grip===1?'basic:grip-two':(gripTraits.fatalAim||gripTraits.lengthMode)?'basic:grip-one':'basic:release-grip';
                              const shownWeapon=effectiveShieldWeapon(activeCombatant,w);
                              const displayedDice=resolveWeaponDice({count:shownWeapon.damageDice,faces:liveWeaponTraitProfile(activeCombatant,shownWeapon,selectedTarget?.id??'preview').normalDie},false,innovationWeaponDieStep(activeCombatant,shownWeapon));
                              const diversionSelection={kind:'weapon' as const,weaponId:w.id,diversionMode:'diversion' as const,diversionTargetIds:hasRaconteurReload(activeCombatant)&&needsReload?storedCombatants.filter(c=>spokenDiversionEligible(activeCombatant,c,boardStrikeGeometry().tileMap)).map(c=>c.id):[]};
                              const alternatives=activeCombatant.side==='pc'?['bludgeoning','piercing','slashing'].filter(type=>type!==w.damageType&&versatileStrikeDamageType(w,type)):[];
                              const parryWeapon=wieldedParryWeapon(activeCombatant,w.id);
                              const parryPreview=parryWeapon?previewBasicAction(combatantSnapshot,weaponParryRequest('preview:parry:'+w.id,activeCombatant.id,w.id),boardStrikeGeometry()):undefined;
                              const parryReady=parryPreview?.route==='resolver'&&parryPreview.result.allowed;
                              const wLp = longPressProps(() =>
                                buildWeaponInspect(w, atkInfo.bonus, atkInfo.breakdown)
                              );
                              return (
                                <div key={w.id} className="space-y-1"><div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    {...wLp}
                                    disabled={!canPay(activeCombatant,1,'strike')||activeCombatant.finisherUsed || !selectedTarget || selectedTarget.side !== 'enemy' || needsReload||w.jammed||!ready||!!stanceStrikeProblem(activeCombatant,w)}
                                    onClick={() => selectedTarget && executeStrike(activeCombatant, selectedTarget, w, lethality)}
                                    className="flex-1 text-left px-2.5 py-2 min-h-[44px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-semibold text-[#F3F4F6] truncate"><SupportDot kind="item" name={w.name}/> {w.name} (1◆) {w.jammed?' · Misfired':!held?' · Stowed':!ready?' · Needs free hand':''}</div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">
                                        {displayedDice.count}d{displayedDice.faces}
                                        {w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} {w.damageType}
                                        {w.isRanged ? ` · ${weaponRangeLabel(w,strikeRangeIncrement(activeCombatant,w))}` : ''}
                                      </div>
                                    </div>
                                    <span className="font-mono font-bold text-[#E5B85C] tabular-nums shrink-0">
                                      {formatMod(atkInfo.bonus)}
                                    </span>
                                  </button>
                                  {parryWeapon&&<button type="button" title={"+"+weaponParryBonus(activeCombatant,w.id)+" circumstance AC until the start of your next turn"} className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                    disabled={!parryReady||!canPay(activeCombatant,1)} onClick={()=>dispatchBoardTransaction(weaponParryRequest('board:parry:'+(++pilotSequence.current),activeCombatant.id,w.id),boardStrikeGeometry())}>Parry (1◆)</button>}
                                  {activeCombatant.heldWeaponHands&&weaponHands(w)>0&&!isShieldAttachment(w)&&<button type="button" disabled={!canPay(activeCombatant,1)||!held&&availableHands(activeCombatant)<weaponHands(w)} onClick={()=>changeHeldEquipment(w,!held)} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{held?'Stow':'Draw'} (1◆)</button>}
                                  {held&&(grip===1||grip===2)&&weaponHands(w)===1&&(gripTraits.twoHand||gripTraits.fatalAim)&&<button type="button" disabled={!freeGrip&&gripAction!=='basic:release-grip'&&!canPay(activeCombatant,1)||grip===1&&availableHands(activeCombatant)<1||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')} onClick={()=>{
                                    if(!dispatchEquipment(activeCombatant,gripAction,{kind:'weapon',weaponId:w.id}))pushLog({actorName:activeCombatant.name,side:'pc',action:'Grip unavailable',detail:'Unsupported reaction window; no action spent.'});
                                  }} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{freeGrip?'1H → 2H (free)':grip===1?'1H → 2H (1◆)':(gripTraits.fatalAim||gripTraits.lengthMode)?'2H → 1H (1◆)':'2H → 1H (free)'}</button>}
                                  {held&&ownedModularWeapon(activeCombatant,w)&&modularPhysicalDamageTypes.filter(type=>type!==w.damageType).map(type=><button key={type} type="button" className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)} onClick={()=>dispatchEquipment(activeCombatant,`basic:modular-${type}`,{kind:'weapon',weaponId:w.id})}>Switch to {type} (1◆)</button>)}
                                  <ArchetypeStrikeControls context={context} w={w}/>
                                  {held&&strikeProgramReady(LUNGE,activeCombatant,selectedTarget??activeCombatant,w)&&(
                                    <>
                                      <button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||(()=>{const p=previewBasicAction(combatantSnapshot,strikeVariantRequest('preview:lunge',activeCombatant.id,LUNGE,selectedTarget!.id,w.id),boardStrikeGeometry());return p.route!=='resolver'||!p.result.allowed;})()} onClick={()=>selectedTarget&&dispatchBoardTransaction(strikeVariantRequest('board:lunge:'+(++pilotSequence.current),activeCombatant.id,LUNGE,selectedTarget.id,w.id),boardStrikeGeometry())}>Lunge (1◆)</button>
                                      {lungeManeuvers.filter(kind=>w.traits.some(t=>t.trim().toLowerCase()===kind)).map(kind=><button key={kind} type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||!lungeManeuverAvailable(storedCombatants,activeCombatant.id,selectedTarget.id,kind,boardStrikeGeometry().strike,w.id)} onClick={()=>selectedTarget&&dispatchBoardTransaction(lungeManeuverRequest('board:lunge-'+kind+':'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,kind,w.id),boardStrikeGeometry())}>Lunge: {kind} (1◆)</button>)}
                                    </>
                                  )}
                                  {!held&&hasActionGrant(activeCombatant,QUICK_DRAW)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||quickDrawIssues(storedCombatants,activeCombatant.id,selectedTarget.id,w.id,boardStrikeGeometry()).length>0}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(quickDrawRequest('board:quick-draw:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Quick Draw (1◆)</button>
                                  )}
                                  {!held&&hasActionGrant(activeCombatant,BRANDISHING_DRAW)&&selectedTarget&&[undefined,...finisherIds].filter(f=>quickDrawIssues(storedCombatants,activeCombatant.id,selectedTarget.id,w.id,boardStrikeGeometry(),BRANDISHING_DRAW,f).length===0).map(f=>(
                                    <button key={'brandish-'+(f??'strike')} type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!canPay(activeCombatant,1)}
                                      onClick={()=>dispatchBoardTransaction(brandishingDrawRequest('board:brandishing-draw:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id,f),boardStrikeGeometry())}>Brandishing Draw{f?' → '+finisherName(f):''} (1◆)</button>
                                  ))}
                                  {!held&&quickShotWeapon(w)&&hasActionGrant(activeCombatant,QUICK_SHOT)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||quickDrawIssues(storedCombatants,activeCombatant.id,selectedTarget.id,w.id,boardStrikeGeometry(),QUICK_SHOT).length>0}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(quickShotRequest('board:quick-shot:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Quick Shot (1◆)</button>
                                  )}
                                  {needsReload&&w.reload===1&&hasActionGrant(activeCombatant,RUNNING_RELOAD)&&(
                                    <div className="flex flex-col gap-1">
                                      {(['stride','step'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border border-[#D4A24C]/60 rounded text-[10px] disabled:opacity-40"
                                        disabled={!canPay(activeCombatant,1)||!canReloadWeapon(activeCombatant,w)||!boardStrikeGeometry().strike}
                                        onClick={()=>{setReloadMoveChoice({actorId:activeCombatant.id,weaponId:w.id});setMoveMode(mode==='stride'?'running_reload_stride':'running_reload_step');}}>Reload + {mode}</button>)}
                                    </div>
                                  )}
                                  {needsReload&&w.reload===1&&volatileSparkFirearm(activeCombatant,w)&&<button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||(()=>{const p=previewBasicAction(combatantSnapshot,equipmentRequest('preview:reloading-cascade:'+w.id,activeCombatant.id,RELOADING_CASCADE,{kind:'weapon',weaponId:w.id}),boardStrikeGeometry());return p.route!=='resolver'||!p.result.allowed;})()} onClick={()=>dispatchEquipment(activeCombatant,RELOADING_CASCADE,{kind:'weapon',weaponId:w.id})}>Reloading Cascade (1◆)</button>}
                                  {needsReload&&reloadingStrikeWeapons(activeCombatant,w.id).map(melee=><button key={melee.id} type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||reloadingStrikeIssues(storedCombatants,{actorId:activeCombatant.id,targetId:selectedTarget.id,weaponId:melee.id,reloadId:w.id},boardStrikeGeometry()).length>0} onClick={()=>selectedTarget&&dispatchBoardTransaction(reloadingStrikeRequest('board:reloading-strike:'+(++pilotSequence.current),{actorId:activeCombatant.id,targetId:selectedTarget.id,weaponId:melee.id,reloadId:w.id}),boardStrikeGeometry())}>Reloading Strike: {melee.name} (1◆)</button>)}
                                  {(ownedBluntShot(activeCombatant,w)||publishedRangedTrip(w)!==undefined)&&w.reload===0&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||!ordinaryAthleticsAvailable(storedCombatants,activeCombatant.id,selectedTarget.id,'trip',false,boardStrikeGeometry().strike,w.id)} onClick={()=>selectedTarget&&dispatchBoardTransaction(ordinaryAthleticsRequest('board:ranged-trip:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,'trip',false,w.id),boardStrikeGeometry())}>Ranged Trip (1◆)</button>}
                                  {needsReload&&w.reload===1&&w.group==='crossbow'&&hasCrossbowTerror(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_TERROR,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>selectedTarget&&dispatchEquipment(activeCombatant,CROSSBOW_TERROR,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id})}>Crossbow Terror: reload + Demoralize (1◆)</button>}
                                  {needsReload&&w.reload===1&&['firearm','crossbow'].includes(w.group)&&hasRaconteurReload(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,RACONTEUR_DEMORALIZE,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>selectedTarget&&dispatchEquipment(activeCombatant,RACONTEUR_DEMORALIZE,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id})}>Reload + Demoralize (1◆)</button>}
                                  {needsReload&&w.reload===1&&['firearm','crossbow'].includes(w.group)&&hasRaconteurReload(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,RACONTEUR_DEMORALIZE,diversionSelection,boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,RACONTEUR_DEMORALIZE,diversionSelection)}>Reload + Diversion ({diversionSelection.diversionTargetIds.length}, 1◆)</button>}
                                  {needsReload&&w.reload===1&&['firearm','crossbow'].includes(w.group)&&hasCoveredReload(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,COVERED_RELOAD,{kind:'weapon',weaponId:w.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,COVERED_RELOAD,{kind:'weapon',weaponId:w.id})}>Cover + Reload (1◆)</button>}
                                  {needsReload&&w.reload===1&&['firearm','crossbow'].includes(w.group)&&hasCoveredReload(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,COVERED_RELOAD,{kind:'weapon',weaponId:w.id,coverMode:'hide'},boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,COVERED_RELOAD,{kind:'weapon',weaponId:w.id,coverMode:'hide'})}>Hide + Reload (1◆)</button>}
                                  {needsReload&&w.group==='crossbow'&&w.reload===1&&hasCrossbowAce(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:w.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:w.id})}>Crossbow Ace: Cover + Reload (1◆)</button>}
                                  {needsReload&&w.group==='crossbow'&&w.reload===1&&hasCrossbowAce(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>selectedTarget&&dispatchEquipment(activeCombatant,CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id})}>Crossbow Ace: Distract + Reload (1◆)</button>}
                                  {needsReload&&w.reload===1&&['firearm','crossbow'].includes(w.group)&&weaponHands(w)===2&&hasClearPath(activeCombatant)&&(()=>{
                                    const g=boardStrikeGeometry();
                                    const request=selectedTarget?equipmentRequest('board:clear-path-preview',activeCombatant.id,CLEAR_PATH,{kind:'weapon',weaponId:w.id,shoveTargetId:selectedTarget.id}):undefined;
                                    const preview=request?previewBasicAction(combatantSnapshot,request,g):undefined;
                                    return <button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!request||!canPay(activeCombatant,1)||preview?.route!=='resolver'||!preview.result.allowed} onClick={()=>request&&dispatchBoardTransaction({...request,id:'board:clear-path:'+(++pilotSequence.current)},boardStrikeGeometry())}>Clear a Path (1◆)</button>;
                                  })()}
                                  <GunGambleControls context={context} weapon={w}/>
                                  {needsReload&&<ThoughtfulReloadActions context={context} weapon={w}/>}
                                  {needsReload && (
                                    <button
                                      type="button"
                                      disabled={!canPay(activeCombatant,reloadCost)||!canReloadWeapon(activeCombatant,w)}
                                      onClick={() => {
                                        if(!canReloadWeapon(activeCombatant,w)||!canPay(activeCombatant,reloadCost))return;
                                        if(dispatchEquipment(activeCombatant,'basic:reload',{kind:'weapon',weaponId:w.id})||stepReload)return;
                                        spendActions(activeCombatant.id,w.reload);
                                        triggerReactiveStrikes(activeCombatant,activeCombatant,'Reload','manipulate');
                                        if(hasCondition(activeCombatant,'Grabbed')&&rollD20()<5)return;
                                        setCombatants((prev) =>
                                          prev.map((c) =>
                                            c.id === activeCombatant.id
                                              ? { ...c, weapons: c.weapons.map((wp) => (wp.id === w.id ? { ...wp, loaded: true } : wp)) }
                                              : c
                                          )
                                        );
                                        pushLog({ actorName: activeCombatant.name, side: 'pc', action: `Reload (${w.reload}◆)`, detail: `Reloaded ${w.name}.` });
                                      }}
                                      className="px-3 min-h-[44px] rounded-lg bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                                    >
                                      Reload ({reloadCost}◆){stepReload?' · '+(w.reloadProgress??0)+'/2':''}
                                    </button>
                                  )}
                                </div>
                                  {alternatives.length>0&&<div className="flex flex-wrap gap-1 text-xs" aria-label={w.name+' alternate Strike damage'}>
                                    {alternatives.map(type=>{
                                      const geometry=boardStrikeGeometry();
                                      const request=selectedTarget?strikeRequest('preview:versatile:'+w.id+':'+type,activeCombatant.id,selectedTarget.id,w.id,lethality?.nonlethal,type):undefined;
                                      const preview=request&&selectedTarget?.side==='enemy'&&ready&&!needsReload&&!activeCombatant.finisherUsed&&!stanceStrikeProblem(activeCombatant,w)&&canPay(activeCombatant,1,'strike')?previewBasicAction(combatantSnapshot,request,geometry):undefined;
                                      const allowed=preview?.route==='resolver'&&preview.result.allowed;
                                      return <button key={type} type="button" className="min-h-[36px] rounded border border-white/20 px-2 disabled:opacity-40" disabled={!allowed}
                                        onClick={()=>selectedTarget&&dispatchBoardTransaction(strikeRequest('board:strike:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id,lethality?.nonlethal,type),boardStrikeGeometry())}>Strike · {type} (1◆)</button>;
                                    })}
                                  </div>}
                                </div>
                              );
                            })}
                            <StrikeShieldControls context={context}/>
                            {/* Strikes and the shield come first; what changes them or is rarely used follows. */}
                            <StrikeEquipmentControls context={context}/>
                          </div>
                        )}

  </>);
}
