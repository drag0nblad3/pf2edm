import {WeaponInfusionControls} from './WeaponInfusionControls';
import {fruitChoices,produceChoices,produceName} from '../lib/rules/integration/nativeFreshProduce';
import {suppressibleJunctionChoices,setJunctionSuppression} from '../lib/rules/integration/kineticistJunctions';
import {applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {MovementJunctionControls} from './MovementJunctionControls';
import {CriticalBlastJunctionControls} from './CriticalBlastJunctionControls';
import {availableBlastJunction,metalJunctionTypes,ownsCriticalBlastJunction} from '../lib/rules/integration/kineticistJunctions';
import {ownsGuardianTaunt,guardianTauntReady,guardianTauntRequest} from '../lib/rules/integration/guardianTaunt';
import {lastRoundUse} from '../lib/rules/integration/abilityResources';
import {CombatBoardActionPips} from './CombatBoardActionPips';
import {beastkinOwner,planBeastkinShape} from '../lib/rules/integration/beastkinShape';
import { canDragonbloodBreath, dragonbloodBreathSpec } from '../lib/rules/integration/dragonbloodBreath';
import {combatActionRestrictions} from '../lib/rules/integration/combatConditionProjection';
import { chooseExploit } from '../lib/rules/integration/thaumaturge';
import {CombatBoardImplementActivities} from './CombatBoardImplementActivities';
import { chooseDiverseLore } from '../lib/rules/integration/thaumaturgeActions';
import { RECALL_QUESTIONS } from '../lib/rules/combat/recallKnowledge';
import {openWitchPatronTrigger,witchPatronChoices,planWitchPatronBenefit} from '../lib/rules/integration/witchPatronEffects';
import { planFreeWitchHex, planCompiledCackle } from '../lib/rules/integration/witchHexEffects';
import {getEffectiveAC} from '../lib/rules/combat/armorClass';
import React from 'react';
import { Gavel } from 'lucide-react';
import { cannotAct, getTargetVisibilityState, hasCondition, removeCondition, creatureDistanceFt, checkCreatureLine } from '../lib/combatEngine';
import { rollD20 } from '../lib/pf2eRules';
import { canPsiBurst } from '../lib/rules/integration/psychicFeats';
import { ownedPsycheAction, canUsePsycheAction, restoreMindEligible } from '../lib/rules/integration/psychicActions';
import { canUnleashPsyche, unleashPsyche } from '../lib/rules/integration/psychicPsyche';
import {sustainTerrainRequest} from '../lib/rules/integration/terrainSustain';
import {SustainTerrainButtons} from './SustainTerrainButtons';
import {SustainedGiftControls} from './SustainedGiftControls';
import {AnimatedTreeButtons} from './AnimatedTreeButtons';
import { summonSustainReady, sustainConditionChoices, planSustainCondition, dismissSustainChoices, planNativeEffectLifecycle, compiledSustainChoices, planLiveCompiledSustain, eligibleAuraSustain } from '../lib/rules/integration/combatSustain';
import { medicineChoices, knownKineticElements, blastDamageTypes } from '../lib/playerRules';
import { assuranceResult } from '../lib/rules/exploration/medicineFeats';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import { PersistentDamageIcon, StatModifierIcon } from './CombatVfxLayer';
import { buildCombatantInspect } from './InspectOverlay';
import { CombatAvatarThumb } from './CombatBoardTokens';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
/** Two casts of one spell on the same creature are told apart by number. */
const occurrenceLabel=(choice:{label:string;targetName:string},all:readonly {label:string;targetName:string}[])=>{
 const same=all.filter(o=>o.label===choice.label&&o.targetName===choice.targetName);
 return same.length>1?' · '+(same.indexOf(choice)+1):'';
};
/** Name, actions and End Turn: always in view above the scrolling part of the deck. */
export function CombatBoardActiveHeader({context}: {context:TacticalBoardViewContext}) {
  const { longPressProps, centerCameraOn, showAdjudicate, setShowAdjudicate, activeCombatant, handleEndTurn } = context;
  if(!activeCombatant)return null;
  return (<>
              {/* Compact Active PC Header + Inline End Turn & Adjudicate */}
              {(() => {
                const heroLp = longPressProps(() => buildCombatantInspect(activeCombatant, false));
                return (
        <div className="px-2.5 py-1.5 border-b border-white/10 shrink-0 bg-[#161B26]">
        <div className="flex items-center justify-between gap-2">
        <button
                        type="button"
                        {...heroLp}
                        onClick={() => centerCameraOn(activeCombatant.x, activeCombatant.y)}
                        title="Tap to center camera · Hold to inspect hero"
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                      >
                        <CombatAvatarThumb
                          src={activeCombatant.portraitUrl}
                          name={activeCombatant.name}
                          color={activeCombatant.tokenColor}
                          className="w-7 h-7 ring-1 ring-[#E5B85C]/80 shrink-0"
                        />
        <div className="min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display text-sm font-bold text-[#F3F4F6] truncate">
        {activeCombatant.name}
                            </span>
                            <CombatBoardActionPips context={context}/>
                          </div>
        <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums truncate">
                            HP {activeCombatant.currentHp}/{activeCombatant.maxHp} · AC {getEffectiveAC(activeCombatant,null,context.combatants,context.tileMap).ac}
                            {!activeCombatant.masterCombatantId && ` · HPt ${activeCombatant.heroPoints}`}
                          </div>
                        </div>
                      </button>
        <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowAdjudicate((v) => !v)}
                          className={`w-8 h-8 rounded-md flex items-center justify-center border cursor-pointer ${
                            showAdjudicate
                              ? 'bg-[#D4A24C]/25 border-[#D4A24C]/60 text-[#E5B85C]'
                              : 'bg-white/5 hover:bg-white/10 border-white/10 text-[#B4BAC6]'
                          }`}
                          title="Adjudicate custom stunt or ruling"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleEndTurn}
                          className="px-2.5 h-8 rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-bold whitespace-nowrap cursor-pointer"
                        >
                          End Turn
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
  </>);
}
/** Class controls, sustains and open choices. They can run long, so the deck scrolls them;
 * mark a choice the player just opened with data-deck-choice and the deck brings it into view. */
export function CombatBoardActiveChoices({context}: {context:TacticalBoardViewContext}) {
  const { encounter, tryNativeAbility,tryAnimatedTree, inspect, longPressProps, restored, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, blastChoice, setBlastChoice, medicineChoice, setMedicineChoice, lightSources, darknessZones, centerCameraOn, pendingSpellCast, pendingReaction, pendingHeroReroll, showAdjudicate, setShowAdjudicate, battleOutcome, turnOwner, checkpointBlocked, linkedCompanions, activeCombatant, activeActionsRemaining, canPay, selectedTarget, pushLog, boardStrikeGeometry, startAreaAim, dispatchBoardTransaction, spendActions, sustainAura, canSustainAura, cackleAura, handleDragonbloodBreath, handlePsiBurst, handlePsycheAction, castElementalBlast, handleClassFeat, canExpelWater, expelWater, canRetch, retch, handleEndTurn } = context;
  if(!activeCombatant)return null;
  const activeSummary = getCombatantConditionSummary(activeCombatant, false);
  return (
                  <div className="px-2.5 py-1.5 empty:hidden border-b border-white/10 space-y-1 bg-[#161B26]">
                    {(activeCombatant.hasReactiveStrike||activeCombatant.preparedAidForId||activeCombatant.conditions.some(c=>c.name==='Uplifting Overture'))&&<div className="flex flex-wrap items-center gap-1 text-xs">{activeCombatant.hasReactiveStrike&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveReactiveStrike:!c.reserveReactiveStrike}:c))}>Reactive Strike: {activeCombatant.reserveReactiveStrike?'reserved':'automatic'}</button>}{(activeCombatant.preparedAidForId||activeCombatant.conditions.some(c=>c.name==='Uplifting Overture'))&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveAid:!c.reserveAid}:c))}>Aid: {activeCombatant.reserveAid?'reserved':'automatic'}</button>}</div>}
                    {ownsGuardianTaunt(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!guardianTauntReady(activeCombatant,selectedTarget??undefined,tileMap)} onClick={()=>selectedTarget&&dispatchBoardTransaction(guardianTauntRequest('board:taunt:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id),boardStrikeGeometry())}>Taunt (1◆)</button>}
                    {activeCombatant.conditions.some(c=>c.name==='Drowning')&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!canExpelWater(activeCombatant)} onClick={()=>expelWater(activeCombatant)}>Expel Water (1◆){activeCombatant.aquaticBreath?' · '+activeCombatant.aquaticBreath.remaining+' rounds of air':''}</button>}
                    {activeCombatant.conditions.some(c=>c.name==='Sickened'&&c.spellDC)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!canRetch(activeCombatant)} onClick={()=>retch(activeCombatant)}>Retch (1◆)</button>}
                    {activeCombatant.className?.toLowerCase()==='psychic'&&<div className="flex items-center gap-2 text-xs"><span>Psyche: {activeCombatant.psychicPsyche?.activeTurns?('unleashed ('+activeCombatant.psychicPsyche.activeTurns+' turns)'):activeCombatant.psychicPsyche?.recoveryTurns?('recovering ('+activeCombatant.psychicPsyche.recoveryTurns+' turns)'):'calm'}</span>{canUnleashPsyche(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-[#E5B85C]" disabled={checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{if(pilotBusyRef.current||!canUnleashPsyche(activeCombatant))return;setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?unleashPsyche(c):c));pushLog({actorName:activeCombatant.name,side:'pc',action:'Unleash Psyche',detail:'Psychic damage bonus active for two rounds.'});}}>Unleash Psyche (free)</button>}</div>}
                    {(()=>{const action=ownedPsycheAction(activeCombatant);if(!action||!canUsePsycheAction(activeCombatant,action))return null;const blocked=!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id;return action==='Restore the Mind'?<div className="flex flex-wrap items-center gap-1 text-xs"><span>Restore the Mind (select ally)</span>{(['heal','mental'] as const).map(mode=><button key={mode} type="button" disabled={blocked||!selectedTarget||!restoreMindEligible(activeCombatant,selectedTarget,tileMap)} className="border rounded px-2 py-1 disabled:opacity-35" onClick={()=>handlePsycheAction(action,mode)}>{mode==='heal'?'Heal '+(2+2*activeCombatant.level)+' HP':'+1 mental saves'} · 1◆</button>)}</div>:<button type="button" disabled={blocked} className="border rounded px-2 py-1 text-xs disabled:opacity-35" onClick={()=>handlePsycheAction(action)}>{action} (1◆)</button>;})()}
                    {beastkinOwner(activeCombatant)&&activeCombatant.beastkinForm&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-35" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{const form=activeCombatant.beastkinForm==='hybrid'?'humanoid':'hybrid';const plan=planBeastkinShape(combatants,activeCombatant.id,turnOwner!.id,form);if(!plan)return;setCombatants(prev=>planBeastkinShape(prev,activeCombatant.id,turnOwner!.id,form)??prev);pushLog({actorName:activeCombatant.name,side:'pc',action:'Change Shape',detail:'Assumes '+form+' form.'});}}>Change Shape: {activeCombatant.beastkinForm==='hybrid'?'Humanoid':'Hybrid'} · 1◆</button>}
                    {dragonbloodBreathSpec(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-35" disabled={!canDragonbloodBreath(activeCombatant,round,encounter.id)||!canPay(activeCombatant,2)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!selectedTarget} onClick={handleDragonbloodBreath}>Breath of the Dragon · {dragonbloodBreathSpec(activeCombatant)!.range} ft {dragonbloodBreathSpec(activeCombatant)!.shape} · 2◆ (aim at selected creature)</button>}
                    {canPsiBurst(activeCombatant,round,encounter.id)&&<div className="flex flex-wrap gap-1 items-center text-xs"><span>Psi Burst (select foe)</span>{(['bludgeoning','mental'] as const).map(mode=><button key={mode} type="button" className="border rounded px-2 py-1 disabled:opacity-35" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!selectedTarget||selectedTarget.side==='pc'||selectedTarget.defeated||creatureDistanceFt(activeCombatant,selectedTarget)>30||checkCreatureLine(activeCombatant,selectedTarget,tileMap).blocked} onClick={()=>handlePsiBurst(mode)}>{mode==='mental'?'Mental (Will)':'Bludgeoning (Reflex)'} · 1◆</button>)}</div>}
                    {activeCombatant.className?.toLowerCase()==='kineticist'&&<div className="flex gap-1 items-center text-xs"><span>Kinetic aura: {activeCombatant.kineticAuraActive?'active':'inactive'}</span><button type="button" className="border rounded px-2 py-1" disabled={!activeCombatant.kineticAuraActive&&!canPay(activeCombatant,1)} onClick={()=>{if(activeCombatant.kineticAuraActive){setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:false}:c));}else setBlastChoice({actorId:activeCombatant.id,channel:true,targetId:selectedTarget?.side==='enemy'?selectedTarget.id:null});}}>{activeCombatant.kineticAuraActive?'Dismiss aura':'Channel Elements'}</button></div>}
                    {fruitChoices(combatants,activeCombatant,{tileMap}).map(choice=><button key={'fruit:'+choice.targetId} type="button" className="border rounded px-2 py-1 text-xs min-h-[44px]" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>tryNativeAbility(choice)}>Pick {choice.targetId===activeCombatant.id?'your':(combatants.find(c=>c.id===choice.targetId)?.name??'an ally')+'’s'} fruit (1◆)</button>)}
                    {produceChoices(combatants,activeCombatant,{tileMap,nowSeconds:boardStrikeGeometry().strike?.nowSeconds}).map(choice=><button key={choice.pieceId} type="button" className="border rounded px-2 py-1 text-xs min-h-[44px]" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>tryNativeAbility(choice)}>{(choice.kind==='eat-produce'?'Eat ':'Pick up ')+produceName(combatants,choice.pieceId)} (1◆)</button>)}
                    {suppressibleJunctionChoices(activeCombatant).map(choice=><button key={choice.element+choice.kind} type="button" className="border rounded px-2 py-1 text-xs min-h-[44px]" disabled={checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{if(pilotBusyRef.current)return;setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?setJunctionSuppression(c,choice.element,choice.kind,!choice.suppressed):c));}}>{choice.element} {choice.kind} junction: {choice.suppressed?'declined':'enabled'}</button>)}
                    {blastChoice?.actorId===activeCombatant.id&&<div data-deck-choice="blast" className="space-y-1">
                      <MovementJunctionControls key={activeCombatant.id+':'+(blastChoice?.targetId??'')} context={context}/>
                      <CriticalBlastJunctionControls key={'critical:'+activeCombatant.id+':'+(blastChoice?.targetId??'')} context={context}/>
                      <div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">{blastChoice.channel?'Channel Elements (1◆)':'Elemental Blast'} {blastChoice.channel&&<button className="border rounded px-2 py-1" type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:true}:c));setBlastChoice(null);}}>Activate only</button>}<WeaponInfusionControls actor={activeCombatant} pick={blastChoice.infusion} onPick={infusion=>setBlastChoice({...blastChoice,infusion})}/>{blastChoice.targetId&&knownKineticElements([activeCombatant.playerSubclass??'',...(activeCombatant.playerSpecials??[])]).flatMap(el=>blastDamageTypes(activeCombatant,el).flatMap(type=>(['melee','ranged'] as const).flatMap(mode=>(blastChoice.channel?[1] as const:[1,2] as const).flatMap(cost=>[<button type="button" key={el+type+mode+cost} className="border rounded px-2 py-1" disabled={!canPay(activeCombatant,cost)} onClick={()=>castElementalBlast(el,type,mode,cost)}>{el} {type} {mode} {cost}◆{ownsCriticalBlastJunction(activeCombatant,el)?' · critical junction':''}</button>,...metalJunctionTypes.filter(m=>availableBlastJunction(activeCombatant,el,type,cost,{encounterId:encounter.id,round},m)==='metal').map(m=><button type="button" key={el+type+mode+cost+m} className="border rounded px-2 py-1" disabled={!canPay(activeCombatant,cost)} onClick={()=>castElementalBlast(el,type,mode,cost,m)}>{el} {type} {mode} {cost}◆ · {m} retaliation</button>)]))))}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setBlastChoice(null)}>Cancel</button></div>
                    </div>}
                    {activeCombatant.stratagemMode==='pending'&&<div data-deck-choice="stratagem" className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">Stratagem d20: {activeCombatant.devisedRoll}. Choose {(['attack','skill'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border rounded" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemMode:mode}:c))}>{mode==='attack'?'Attack Stratagem':'Skill Stratagem'}</button>)}</div>}
                    {activeCombatant.stratagemMode==='attack'&&activeCombatant.devisedRoll!=null&&<button type="button" className="px-2 py-1 rounded border text-xs" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemUseInt:c.stratagemUseInt===false}:c))}>Stratagem {activeCombatant.devisedRoll} · {activeCombatant.stratagemUseInt===false?'normal attribute':'INT if eligible'} (toggle)</button>}
                    <CombatBoardImplementActivities context={context}/>
                    {activeCombatant.diverseLorePending&&<div data-deck-choice="lore" className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Diverse Lore — free fact: {RECALL_QUESTIONS.map(q=><button key={q.key} type="button" className="px-2 py-1 rounded border" onClick={()=>setCombatants(prev=>chooseDiverseLore(prev,activeCombatant.id,q.key))}>{q.label}</button>)}</div>}
                    {activeCombatant.exploitPending&&<div data-deck-choice="exploit" className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Exploit Vulnerability: {activeCombatant.exploitPending.choices.map(choice=><button key={choice.mode+choice.type} type="button" className="px-2 py-1 rounded border" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?chooseExploit(c,choice):c))}>{choice.mode==='personal'?'Personal Antithesis':'Mortal Weakness: '+choice.type} {choice.amount}</button>)}</div>}
                    {activeCombatant.exploitedVulnerability&&<p className="text-xs text-[#86EFAC]">Exploited: {combatants.find(c=>c.id===activeCombatant.exploitedVulnerability?.targetId)?.name??'Creature'} · {activeCombatant.exploitedVulnerability.mode==='personal'?'Personal Antithesis':activeCombatant.exploitedVulnerability.type} {activeCombatant.exploitedVulnerability.amount}</p>}
                    {medicineChoice?.actorId===activeCombatant.id&&<div data-deck-choice="medicine" className="flex flex-wrap gap-1 items-center text-xs text-[#86EFAC]">Battle Medicine: choose DC {medicineChoices(activeCombatant.skillRanks?.medicine??0).map(t=><button key={t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc)}>DC {t.dc} (+{t.bonus} HP)</button>)}{assuranceResult(activeCombatant,'medicine',activeCombatant.level,activeCombatant.skillRanks?.medicine??0)!==undefined&&medicineChoices(activeCombatant.skillRanks?.medicine??0).map(t=><button key={'assurance-'+t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc,true)}>Assurance {assuranceResult(activeCombatant,'medicine',activeCombatant.level,activeCombatant.skillRanks?.medicine??0)} vs DC {t.dc}</button>)}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setMedicineChoice(null)}>Cancel</button></div>}
                    {hasCondition(activeCombatant,'Guidance')&&<button type="button" className="px-2 py-1 rounded border border-[#62C38E]/60 text-xs text-[#86EFAC]" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?hasCondition(c,'Guidance Armed')?{...c,conditions:removeCondition(c.conditions,'Guidance Armed')}:applyCombatConditionGrants(c,[{name:'Guidance Armed',durationRounds:1}]):c))}>{hasCondition(activeCombatant,'Guidance Armed')?'Guidance armed — tap to cancel':'Use Guidance on next attack / maneuver'}</button>}
                    {activeCombatant.conditions.filter(c=>c.auraSustain&&c.sourceId===activeCombatant.id).map(effect=><button key={effect.name} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!canSustainAura(activeCombatant,effect.name)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending} onClick={()=>{if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return;sustainAura(activeCombatant,effect.name);}}>Sustain {effect.name.replace(' Aura','')} (+{effect.auraSustain!.expandFt} ft)</button>)}
                    {activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&activeCombatant.conditions.filter(c=>c.auraSustain&&c.sourceId===activeCombatant.id&&c.sustainSourceKind==='spell'&&!!eligibleAuraSustain(activeCombatant,c.name,round)).map(effect=><button key={'cackle-aura:'+effect.name} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      cackleAura(activeCombatant,effect.name,rollD20());
                    }}>Cackle · {effect.name} (free, 1 FP)</button>)}
                    {activeCombatant.witchPuppetWindow&&linkedCompanions.filter(c=>c.companionKind==='familiar'&&!c.defeated&&!c.commandedThisTurn).map(fam=><button key={'puppet:'+fam.id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20();const result=planFreeWitchHex(combatants,activeCombatant.id,turnOwner.id,'puppet',fam.id,undefined,natural);if(!result)return;
                      setCombatants(prev=>{const next=planFreeWitchHex(prev,activeCombatant.id,turnOwner.id,'puppet',fam.id,undefined,natural);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Patron’s Puppet',detail:result.disrupted?'Hex disrupted; Focus Point spent.':fam.name+' gains two minion actions.'});
                    }}>Patron’s Puppet · {fam.name} (free, 1 FP)</button>)}
                    <SustainedGiftControls context={context}/>
                    <AnimatedTreeButtons combatants={combatants} caster={activeCombatant} strike={boardStrikeGeometry().strike} disabled={!turnOwner||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll||!!pendingSpellCast} onStrike={tryAnimatedTree}/>
                    <SustainTerrainButtons combatants={combatants} encounter={encounter} caster={activeCombatant} disabled={!turnOwner||!canPay(activeCombatant,1)||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll||!!pendingSpellCast} onAim={startAreaAim} onSustain={id=>dispatchBoardTransaction(sustainTerrainRequest('board:sustain-zone:'+(++pilotSequence.current),activeCombatant.id,id),boardStrikeGeometry())}/>
                    {compiledSustainChoices(combatants,activeCombatant.id).map(choice=><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planLiveCompiledSustain(combatants,activeCombatant.id,turnOwner.id,choice)||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planLiveCompiledSustain(combatants,activeCombatant.id,turnOwner.id,choice))return;
                      setCombatants(prev=>planLiveCompiledSustain(prev,activeCombatant.id,turnOwner.id,choice)??prev);
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+choice.name,detail:choice.recipientName+' remains affected.'});
                    }}>Sustain {choice.name} · {choice.recipientName} (1◆)</button>)}
                    {activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&compiledSustainChoices(combatants,activeCombatant.id).map(choice=><button key={'cackle:'+choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20(),result=planCompiledCackle(combatants,activeCombatant.id,turnOwner.id,choice,natural);if(!result)return;
                      setCombatants(prev=>{const next=planCompiledCackle(prev,activeCombatant.id,turnOwner.id,choice,natural);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Cackle',detail:result.disrupted?'Hex disrupted; Focus Point spent.':choice.recipientName+' remains affected.'});
                    }}>Cackle · {choice.name} (free, 1 FP)</button>)}
                    {dismissSustainChoices(combatants,activeCombatant.id).map(choice=><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planNativeEffectLifecycle(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId,'dismiss')||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planNativeEffectLifecycle(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId,'dismiss'))return;
                      setCombatants(prev=>planNativeEffectLifecycle(prev,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId,'dismiss')??prev);
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Dismiss '+choice.label,detail:'The selected effect ends.'});
                    }}>Dismiss {choice.label} · {choice.targetName} (1◆)</button>)}
                    {sustainConditionChoices(combatants,activeCombatant.id).map((choice,_,all)=><React.Fragment key={choice.key}><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planSustainCondition(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId)||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planSustainCondition(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId))return;
                      setCombatants(prev=>{const next=planSustainCondition(prev,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId);return next?(choice.patronTrigger?openWitchPatronTrigger(next,activeCombatant.id,round):next):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+choice.label,detail:choice.targetName+' remains affected.'});
                    }}>Sustain {choice.label} · {choice.targetName}{occurrenceLabel(choice,all)} (1◆)</button>
                    {choice.spell&&activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&<button type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20();const result=planFreeWitchHex(combatants,activeCombatant.id,turnOwner.id,'cackle',choice.targetId,choice.name,natural,choice.applicationId);if(!result)return;
                      setCombatants(prev=>{const next=planFreeWitchHex(prev,activeCombatant.id,turnOwner.id,'cackle',choice.targetId,choice.name,natural,choice.applicationId);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Cackle',detail:result.disrupted?'Hex disrupted; Focus Point spent.':choice.targetName+' remains affected by '+choice.name+'.'});
                    }}>Cackle · {choice.name} (free, 1 FP)</button>}</React.Fragment>)}
                    {activeCombatant.focusSpells?.some(s=>s.name.toLowerCase()==='cackle')&&combatants.filter(c=>summonSustainReady(c,activeCombatant.id)).map(comp=><button key={'cackle-summon:'+comp.id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!!activeCombatant.hexCastThisTurn||(activeCombatant.focusPointsCurrent??0)<1} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      const natural=rollD20();const result=planFreeWitchHex(combatants,activeCombatant.id,turnOwner.id,'cackle',comp.id,undefined,natural);if(!result)return;
                      setCombatants(prev=>{const next=planFreeWitchHex(prev,activeCombatant.id,turnOwner.id,'cackle',comp.id,undefined,natural);return next?(next.disrupted?next.state:openWitchPatronTrigger(next.state,activeCombatant.id,round)):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Cackle',detail:result.disrupted?'Hex disrupted; Focus Point spent.':comp.name+' remains summoned.'});
                    }}>Cackle · {comp.name} (free, 1 FP)</button>)}
                    {witchPatronChoices(combatants,activeCombatant.id,round,{concealedToEnemy:(fam,enemy)=>['concealed','hidden','undetected'].includes(getTargetVisibilityState(enemy,fam,encounter,tileMap,lightSources,darknessZones).state)}).map(choice=><button key={choice.benefit+choice.targetId+(choice.conditionIndex??'')} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C]" onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planWitchPatronBenefit(combatants,activeCombatant.id,turnOwner.id,round,choice.targetId,choice.benefit,choice.conditionIndex,{concealedToEnemy:(fam,enemy)=>['concealed','hidden','undetected'].includes(getTargetVisibilityState(enemy,fam,encounter,tileMap,lightSources,darknessZones).state)}))return;
                      setCombatants(prev=>planWitchPatronBenefit(prev,activeCombatant.id,turnOwner.id,round,choice.targetId,choice.benefit,choice.conditionIndex,{concealedToEnemy:(fam,enemy)=>['concealed','hidden','undetected'].includes(getTargetVisibilityState(enemy,fam,encounter,tileMap,lightSources,darknessZones).state)})??prev);
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Patron Familiar',detail:choice.benefit+' · '+choice.targetName});
                    }}>{choice.benefit==='luck-bonus'?'+1 AC':choice.benefit==='luck-penalty'?'−1 AC':choice.benefit==='flowing-script'?'Flanking familiar':choice.benefit==='restored-spirit'?'Temporary HP':choice.benefit==='stalking-night'?'Frighten 1':'Extend '+choice.conditionName} · {choice.targetName}</button>)}
                    {(activeSummary.persistentDamages.length > 0 || activeSummary.statBadges.length > 0) && (
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                        {activeSummary.persistentDamages.map((pd) => (
                          <PersistentDamageIcon key={pd.id} item={pd} compact />
                        ))}
                        {activeSummary.statBadges.map((sb) => (
                          <StatModifierIcon key={sb.id} item={sb} compact />
                        ))}
                      </div>
                    )}
                  </div>
  );
}
