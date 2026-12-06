import {openWitchPatronTrigger,witchPatronChoices,planWitchPatronBenefit} from '../lib/rules/integration/witchPatronEffects';
import {sustainedHexCondition,lifeBoostCondition,witchConditionValue,planFreeWitchHex,planCompiledCackle,phaseFamiliarCandidate,planPhaseFamiliar,evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import {witchHex} from '../lib/rules/integration/witchPatrons';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { isBoardWallTile, applyLegacyMovementPlacement, settleRadialForcedMovement, forcedMovementPermission } from '../lib/rules/combat/legacyBoardMovement';
import { buildAreaWaveCells, cellsForCombatant, computeVfxDurationMs, countFormulaDice, countSpellDice, defenseOverlayItemsFromEventData, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType, type DefenseOverlayItem } from '../lib/rules/combat/attackVfx';
import {monsterHunterCandidates,consumeMonsterHunterReward,canTellMonsterHunter,alreadyGrantedMonsterHunter} from '../lib/rules/integration/monsterHunter';
import { SeededRandom } from '../lib/rules/core/transactionSupport';
import {canRouteDirectSaveSpell,directSaveSpellRequest,executeDirectSaveSpell} from '../lib/rules/integration/atomicSpellSave';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../lib/rules/integration/atomicSpellEffect';
import {recordBasicFeint,consumeFeintAttackEffects,ownsOverextendingFeint,recordOverextendingFeint,consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Gavel,
  Heart,
  Layers,
  LocateFixed,
  Minus,
  Plus,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Wind,
  X,
  Zap,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  CombatLogEntry,
  ConditionInstance,
  SkillKey,
  ConditionName,
  DarknessZone,
  DegreeOfSuccess,
  FloatingText,
  ImportedFeat,
  MapLightSource,
  PendingHeroReroll,
  CombatObjective,
  PendingReaction,
  RecallQuestionKey,
  SaveKey,
  SpellEntry,
  SpellcasterProfile,
  DailyResources,
  WeaponAttack,
} from '../types/pf2e';
import {
  addOrUpdateCondition,
  resolveRolledEffectSave,
  buildTileMap,
  cannotAct,
  checkLineAndCover,
  getAreaCoverBonus,
  resolveCombatPerceptionDC,
  getEffectiveSkill,
  resolveCombatSkillCheck,
  isOffGuardAgainst,
  isShieldBroken,
  statusBonus,
  statusPenalty,
  tickConditionDurations,
  unseenStateFor,
  computeReachableCells,
  computeSquareLightLevel,
  decideEnemyAction,
  findOpenTileNear,
  getBurstCells,
  getConeCells,
  getConditionValue,
  getEffectiveAC,
  getEffectiveAttackBonus,
  getEffectiveSave,
  resolveAthleticsDefenseDC,
  getEmanationCells,
  getLineCells,
  getPf2eDistanceFt3D,
  getTargetVisibilityState,
  getTileElevationFt,
  hasCondition,
  initializeEncounterWithExploration,
  isFlankedBy,
  removeCondition,
  tileKey,
  occupiedSquareKeys,
  creatureDistanceFt, withinCreatureReach, checkCreatureLine, occupiesSquare, canPlaceFootprint, creatureSizeRank, nearestLegalAnchor,
} from '../lib/combatEngine';
import {
  dcBoundToModBound,
  deduceBaseTargetFromRoll,
  deduceSaveModFromHiddenSave,
  formatEnemyAcLabel,
  formatEnemyHpStatus,
  formatNumericBound,
  getEnemyKnowledge,
  getEnemyWoundStatus,
  getRecallEscalationInfo,
  mergeBound,
  RecallSkillOption,
  resolveOrganizedPlayRecallKnowledge,
  updateCombatantsWithEnemyIntel,
} from '../lib/enemyIntel';
import { createSummonedMinionCombatant } from '../lib/pf2eCompanions';
import {
  computeMAP,
  degreeColorClass,
  degreeLabel,
  evaluateDegreeOfSuccess,
  extractCritTraitDie,
  formatMod,
  getLevelDC,
  rollD20,
  rollDie,
  rollFormula,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import { playSfx } from '../lib/sfx';
import {canUnleashPsyche,unleashPsyche,recordPsychicCast,psycheDamageBonus} from '../lib/rules/integration/psychicPsyche';
import { basicDamage, vitalSpellMode,vitalSpellDice,panicTheDeadConditions,rollSpellDamagePackets,scaleSpellAttackPackets,addSpellStatusDamage,sorcerousPotency } from '../lib/spellEffects';
import {bloodMagicChoices,bloodMagicEligible} from '../lib/rules/integration/sorcererBloodMagic';
import { effectiveSpellRank,resolveSpellAttackRoll,resolveSpellSave,resolveSpellDC,applySpellIncapacitation } from '../lib/rules/integration/spellChecks';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,settleSpellOutcomeConditions} from '../lib/rules/integration/spellSaveOutcomes';
import {validateSpellImmunity,isImmuneToSpell,applySpellSaveImmunity} from '../lib/rules/integration/spellImmunity';
import {resolveSpellArea,spellAreaShape,spellAreaTargets,validateSpellPoint} from '../lib/rules/integration/spellTargeting';
import {spellActionTraits,rollSpellDisruption,spellEffectImmunity,spellCastingIssue} from '../lib/rules/integration/spellDisruption';
import { beginHymn } from '../lib/rules/integration/bardHymn';
import { OVERTURE_COMBAT_SKILLS, isBardComposition, clearBardComposition, applyBardCompositionCondition, lingeringCompositionOutcome, supportsLingeringComposition } from '../lib/rules/integration/bardComposition';
import {explicitConditionImmunity} from '../lib/rules/integration/creatureImmunity';
import {spellTargetCount,validateSpellTargetCount,resolveSpellTargetSelection} from '../lib/rules/integration/spellTargetSelection';
import {forceBarrageProjectiles,planProjectileAllocation,rollAllocatedProjectiles} from '../lib/rules/integration/spellAllocation';
import { CHAMPION_REACTIONS, championHitTargetEligible, championSelfishResistance, recordChampionSelfReaction, championReprisalDice, ironCommandEligible, ironCommandDecision, grandeurReveal, championDevotionStatistic, championAllyResistance, redemptionDecision } from '../lib/rules/progression/champion';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import { CastOption, buildCastOptions, heightenSpell, slotSummary } from '../lib/spellcasting';
import {applyWidenSpell} from '../lib/rules/spellcasting/wizardSpellshape';
import {planCastResources,planCastExecution,type CastSelection} from '../lib/rules/integration/spellCastResources';
import {availableCastCosts,resolveCastVariant} from '../lib/rules/integration/spellCastVariants';
import {
  CombatResultBanner,
  CombatResultOverlay,
  CombatVfxEvent,
  CombatVfxLayer,
  PersistentDamageIcon,
  SpellTargetPromptIcon,
  StatModifierIcon,
  vfxColorForDamageType,
} from './CombatVfxLayer';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports = Pick<TacticalBoardViewContext,"encounter"|"restored"|"combatantSnapshot"|"setCombatantSnapshot"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"pilotOwnerRef"|"setPilotError"|"resolverPending"|"combatants"|"round"|"spellshapeActive"|"reachSpellActive"|"widenSpellActive"|"setReachSpellActive"|"setRunicTargetId"|"multiSpellTargetIds"|"setMultiSpellTargetIds"|"setLightSources"|"lightSources"|"darknessZones"|"setDarknessZones"|"focusActionAndReturn"|"overtureSkill"|"setPendingSpellCast"|"bloodMagicSelection"|"castChoiceRef"|"setSpellHoverTile"|"pendingReaction"|"pendingHeroReroll"|"setShowAdjudicate"|"setAdjNote"|"setControlledUnitId"|"battleOutcome"|"turnOwner"|"checkpointBlocked"|"activeCombatant"|"canPay"|"pushLog"|"boardStrikeGeometry"|"spawnFloat"|"spawnVfx"|"spawnSaveOverlay"|"spawnImmunityOverlay"|"showResultBanner"|"recordEnemyAcDeduction"|"forcedMoveAway"|"applyDamageToCombatant"|"healCombatant"|"spendActions"|"runChecksWithHeroPoints"|"triggerReactiveStrikes"|"rollBaneSaves">;
export function executeLegacyBoardSpell(ports:Ports,
    spell: SpellEntry,
    cost: 1 | 2 | 3,
    chosenTarget?: Combatant | null,
    chosenTile?: { x: number; y: number } | null,
    selection?: {weaponId?:string;targetIds?:readonly string[];sizeMode?:'Large'|'Huge';lingering?:boolean}
  ): void {
  const { encounter, restored, combatantSnapshot, setCombatantSnapshot, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, spellshapeActive, reachSpellActive, widenSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, setLightSources, lightSources, darknessZones, setDarknessZones, focusActionAndReturn, overtureSkill, setPendingSpellCast, bloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, recordEnemyAcDeduction, forcedMoveAway, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves } = ports;
    if (!activeCombatant || activeCombatant.side !== 'pc') return;
    if(checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return;
    if (!canPay(activeCombatant,cost)) return;
    const castChoice=castChoiceRef.current;
    const castPlan=castChoice?planCastExecution(activeCombatant,{...castChoice,actionCost:cost}):null;
    if(castPlan&&!castPlan.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Casting option is no longer available: '+castPlan.reason});return;}
    if(castPlan?.ok&&castPlan.option.psiAmp&&reachSpellActive){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'An amp cannot be combined with spellshape.'});return;}
    if(castPlan?.ok){
      if(JSON.stringify(castPlan.spell)!==JSON.stringify(spell)){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Casting definition changed. Select the spell again.'});return;}
      spell=castPlan.spell;
    }
    if(!availableCastCosts(spell,activeCombatant.level).includes(cost))return;
    if(widenSpellActive)spell=applyWidenSpell(spell);
    if(witchHex(spell)&&activeCombatant.hexCastThisTurn){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Only one hex can be cast per turn.'});return;}
    const outcomeIssue=validateSpellSaveOutcomes(spell,activeCombatant.level)??validateSpellImmunity(spell);
    if(outcomeIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:outcomeIssue+' — manual resolution required.'});return;}
    const castingIssue=spellCastingIssue(activeCombatant,spell);
    if(castingIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:castingIssue});return;}

    const sc =
      (castPlan?.ok && castPlan.option.casterIndex >= 0
        ? activeCombatant.spellcasters?.[castPlan.option.casterIndex]
        : undefined) ?? activeCombatant.spellcasters?.[0];
    const devotion=championDevotionStatistic(activeCombatant.className,spell.name,spell.isFocus===true,activeCombatant.level,activeCombatant.playerAttributes?.cha);
    const spellAbility=devotion?.ability??sc?.ability;
    const spellDC = resolveSpellDC(activeCombatant,devotion?.spellDC ?? sc?.spellDC ?? 10 + activeCombatant.level + 6,spellAbility).total;
    const spellAtk = devotion?.attackBonus ?? sc?.attackBonus ?? activeCombatant.level + 6;
    const lowerSpellName = spell.name.toLowerCase();
    const composition=isBardComposition(spell);
    const hymn=lowerSpellName==='hymn of healing';
    if(hymn&&(!chosenTarget||chosenTarget.side==='enemy'||chosenTarget.defeated||chosenTarget.voidHealing||chosenTarget.traits?.includes('undead')))return;
    const overture=lowerSpellName==='uplifting overture';
    if(overture&&(!overtureSkill||!OVERTURE_COMBAT_SKILLS.includes(overtureSkill)||!chosenTarget||chosenTarget.id===activeCombatant.id||chosenTarget.side!=='pc'||chosenTarget.defeated))return;
    if(composition&&activeCombatant.compositionUsedThisTurn){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Only one composition can be cast per turn.'});return;}
    const lingeringOption=selection?.lingering?buildCastOptions(activeCombatant).find(o=>o.kind==='focus'&&o.spell.name.toLowerCase()==='lingering composition'&&o.usable):undefined;
    const lingeringPlan=lingeringOption?planCastResources(activeCombatant,{actorId:activeCombatant.id,optionKey:lingeringOption.key,rank:lingeringOption.spell.rank}):undefined;
    if(selection?.lingering&&(!castPlan?.ok||castPlan.option.kind!=='cantrip'||!supportsLingeringComposition(spell)||!lingeringPlan?.ok||reachSpellActive))return;
    const castKind=castPlan?.ok?castPlan.option.kind:undefined;
    const potency=sorcerousPotency(activeCombatant,castKind,spell.rank);
    const psychicDamage=psycheDamageBonus(activeCombatant,spell,castKind,castPlan?.ok?sc:undefined);
    if(spell.conditionApplied?.name==='Thermal Stasis'&&(!castPlan?.ok||!chosenTarget||chosenTarget.side!==activeCombatant.side))return;
    if(['heal companion','magic hide'].includes(lowerSpellName)&&(!spell.isFocus||!chosenTarget||chosenTarget.defeated||chosenTarget.side!==activeCombatant.side||chosenTarget.companionKind!=='animal_companion'||chosenTarget.masterCombatantId!==activeCombatant.id)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose your own living animal companion.'});return;
    }
    const damagePotency=Math.max(potency,witchConditionValue(activeCombatant,'Stoke the Heart'),psychicDamage);
    if(lowerSpellName==='heal animal'&&(cost===3||!chosenTarget||!(chosenTarget.companionKind==='animal_companion'||chosenTarget.traits?.includes('animal'))))return;
    if(lowerSpellName.includes('eidolon')&&!combatants.some(c=>c.masterCombatantId===turnOwner?.id&&c.companionKind==='eidolon'&&!c.defeated&&creatureDistanceFt(activeCombatant,c)<=spell.rangeFt&&!checkCreatureLine(activeCombatant,c,tileMap).blocked))return;
    if(!spell.manualOnly&&lowerSpellName==='shield'&&hasCondition(activeCombatant,'Shield Spell Immunity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Shield cannot be cast for 10 minutes after blocking.'});return;}
    if(['sure strike','true strike'].includes(lowerSpellName)&&hasCondition(activeCombatant,'Sure Strike Immunity')){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Temporarily immune to Sure Strike.'});return;}
    if(!spell.manualOnly&&lowerSpellName==='guidance'&&(!chosenTarget||hasCondition(chosenTarget,'Guidance Immunity'))){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Choose a creature not temporarily immune to Guidance.'});return;}
    const baseRange =
      (lowerSpellName === 'heal'||lowerSpellName==='harm'||lowerSpellName==='heal animal')
        ? cost === 1
          ? 5
          : 30
        : spell.rangeFt > 0
        ? spell.rangeFt
        : 30;
    const effectiveRange = !composition&&reachSpellActive&&spell.rangeFt>0?(baseRange===5?30:baseRange+30):baseRange;

    // Directional aim is not a ranged target. For ordinary area spells,
    // validate the actual geometry before spending slots/focus/actions.
    const areaShape=spellAreaShape(spell);
    const ordinaryArea=!!areaShape&&!spell.manualOnly&&!spell.summonSubtype&&!spell.lightEffect&&
      !['heal','harm','lay on hands','bless','bane'].includes(lowerSpellName)&&
      !(spell.targetType==='emanation'&&!spell.saveType&&!spell.damageFormula);
    const preparedArea=ordinaryArea?resolveSpellArea(spell,activeCombatant,chosenTile??chosenTarget??undefined,effectiveRange,encounter,tileMap):undefined;
    if(ordinaryArea&&!preparedArea){
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:'Invalid Area',detail:'Choose a legal origin or direction within the board.',tone:'info'});
      return;
    }
    if(!ordinaryArea){
      if(chosenTarget&&(!combatants.some(c=>c.id===chosenTarget.id&&!c.defeated&&c.x===chosenTarget.x&&c.y===chosenTarget.y&&c.zFt===chosenTarget.zFt)))return;
      if(!chosenTarget&&!spell.manualOnly&&!spell.lightEffect&&!spell.summonSubtype&&['singleEnemy','multiEnemy'].includes(spell.targetType)&&!(['heal','harm'].includes(lowerSpellName)&&cost===3))return;
      const directional=areaShape==='cone'||areaShape==='line';
      const point=chosenTarget??(!directional?chosenTile:null);
      if(point&&!validateSpellPoint(activeCombatant,point,effectiveRange,encounter,tileMap).ok){
        showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:'Invalid Target',detail:'Choose a target within range with clear line of effect.',tone:'info'});
        return;
      }
    }

    if(['heal','harm','lay on hands'].includes(lowerSpellName)&&!(['heal','harm'].includes(lowerSpellName)&&cost===3)){
      if(!chosenTarget||vitalSpellMode(lowerSpellName,chosenTarget,chosenTarget.side===activeCombatant.side)==='none')return;
    }
    if(['life boost','stoke the heart'].includes(lowerSpellName)&&(!chosenTarget||chosenTarget.side!==activeCombatant.side))return;
    const runic=['runic weapon','magic weapon'].includes(lowerSpellName);
    if(runic){
      if(!chosenTarget||chosenTarget.side!=='pc')return;
      if(!selection?.weaponId){setRunicTargetId(chosenTarget.id);return;}
      if(!chosenTarget.weapons.some(w=>w.id===selection.weaponId&&runicWeaponEligible(w)))return;
    }
    const targetCountIssue=validateSpellTargetCount(spell);
    if(targetCountIssue){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:targetCountIssue});return;}
    const projectileRule=forceBarrageProjectiles(spell,activeCombatant.level,cost);
    let projectileAllocations:ReturnType<typeof planProjectileAllocation<Combatant>>|undefined;
    if(projectileRule){
      if(selection?.targetIds===undefined){
        if(!chosenTarget)return;
        const nextIds=[...multiSpellTargetIds,chosenTarget.id];
        const partial=planProjectileAllocation(projectileRule,activeCombatant,nextIds,combatants,effectiveRange,encounter,tileMap,true);
        if(partial.ok)setMultiSpellTargetIds(nextIds);
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid shard allocation: '+partial.reason});
        return;
      }
      projectileAllocations=planProjectileAllocation(projectileRule,activeCombatant,selection.targetIds,combatants,effectiveRange,encounter,tileMap);
      if(!projectileAllocations.ok||projectileAllocations.allocations[0]?.target.id!==chosenTarget?.id)return;
    }
    const countRule=spell.manualOnly||projectileRule?undefined:spellTargetCount(spell);
    let selectedTargets:Combatant[]|undefined;
    if(countRule){
      if(selection?.targetIds===undefined){
        if(!chosenTarget)return;
        const nextIds=multiSpellTargetIds.includes(chosenTarget.id)?multiSpellTargetIds.filter(id=>id!==chosenTarget.id):[...multiSpellTargetIds,chosenTarget.id];
        const partial=resolveSpellTargetSelection(activeCombatant,spell,nextIds,combatants,effectiveRange,encounter,tileMap,true);
        if(partial.ok)setMultiSpellTargetIds(nextIds);
        else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid target selection: '+partial.reason});
        return;
      }
      const confirmed=resolveSpellTargetSelection(activeCombatant,spell,selection.targetIds,combatants,effectiveRange,encounter,tileMap);
      if(!confirmed.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Invalid target selection: '+confirmed.reason});return;}
      selectedTargets=confirmed.targets;
      if(selectedTargets[0]?.id!==chosenTarget?.id)return;
    }
    let sizePlan:ReturnType<typeof planSizeSpell>|undefined;
    if(isSizeSpell(spell)&&!spell.manualOnly){
      const mode=sizeSpellMode(spell,selection?.sizeMode);
      if(!mode||!chosenTarget)return;
      sizePlan=planSizeSpell(combatants,activeCombatant,(selectedTargets??[chosenTarget]).map(c=>c.id),mode,{encounter,tileMap});
      if(!sizePlan.ok){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:sizePlan.reason});return;}
    }
    // A reviewed effect binding is exclusive. Unsupported circumstances
    // must never execute its legacy spell branch or spend a second time.
    if(!spell.manualOnly&&spell.compiledEffect!==undefined){
      const geometry=boardStrikeGeometry().strike;
      const recipient=spell.targetType==='self'?activeCombatant:chosenTarget;
      if(!castChoice||!castPlan?.ok||!recipient||!geometry||spellshapeActive||selection?.weaponId||selection?.targetIds){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Reviewed effect cast requires a supported target and casting selection.'});return;
      }
      const request=compiledEffectSpellRequest('board:spell-effect:'+(++pilotSequence.current),{...castChoice,actionCost:cost},recipient.id);
      const expected=combatantSnapshot.revision;
      const result=executeCompiledEffectSpell(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)),spell);
      if(result.status!=='completed'&&result.status!=='disrupted'){
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:result.status==='rejected'?result.issues.map(i=>i.message).join('; '):'Effect cast not committed.'});
        return;
      }
      pilotBusyRef.current=true;pilotOwnerRef.current=turnOwner?.id;setPilotError('');
      setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
      castChoiceRef.current=null;setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setReachSpellActive(false);
      return;
    }
    // Classify ownership before any costs, rolls or UI effects. Unsupported
    // spells retain the existing legacy route; a dispatched transaction
    // that rejects never falls back to a second execution.
    if(castChoice&&castPlan?.ok&&chosenTarget&&!spellshapeActive&&!selection?.weaponId&&(!selection?.targetIds||selectedTargets)){
      const geometry=boardStrikeGeometry().strike;
      const bloodChoice=bloodMagicSelection&&bloodMagicChoices(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}).some(c=>c.id===bloodMagicSelection)?bloodMagicSelection:undefined;
      const request=directSaveSpellRequest('board:spell:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},selectedTargets?selectedTargets.map(t=>t.id):chosenTarget.id,bloodChoice);
      if(geometry&&canRouteDirectSaveSpell(combatantSnapshot,request,geometry,spell)){
        ++pilotSequence.current;
        const expected=combatantSnapshot.revision;
        const result=executeDirectSaveSpell(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)));
        if(result.status!=='completed'&&result.status!=='disrupted'){
          pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:result.status==='rejected'?result.issues.map(i=>i.message).join('; '):'Cast was not committed.'});
          return;
        }
        pilotBusyRef.current=true;
        pilotOwnerRef.current=turnOwner?.id;
        setPilotError('');
        setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
        castChoiceRef.current=null;
        setPendingSpellCast(null);setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);
        setReachSpellActive(false);
        return;
      }
    }
    if(castPlan?.ok&&bloodMagicSelection&&bloodMagicEligible(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex})){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Automatic Blood Magic is not yet supported for this casting route. Select manual Blood Magic before casting.'});return;
    }
    const castOrigin={sourceId:activeCombatant.id,applicationId:'legacy:spell:'+(++pilotSequence.current)};
    // Clear targeting mode once validated
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setRunicTargetId(null);setMultiSpellTargetIds([]);

    // Commit the current resource plan. Legacy direct spell entry points
    // retain their compatibility behavior until all callers use option IDs.
    if(castPlan?.ok){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordPsychicCast({...c,...castPlan.resources}):c));
    }else if(spell.isFocus&&!spell.isCantrip){
      if((activeCombatant.focusPointsCurrent??0)<=0)return;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,focusPointsCurrent:Math.max(0,(c.focusPointsCurrent??1)-1)}:c));
    }else if(!spell.isCantrip&&!spell.isInnate&&sc){
      const used=sc.slotsUsed[spell.rank]??0,max=sc.slotsMax[spell.rank]??0;
      if(used>=max)return;
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,spellcasters:c.spellcasters?.map((s,i)=>i===0?{...s,slotsUsed:{...s.slotsUsed,[spell.rank]:used+1}}:s)}:c));
    }
    castChoiceRef.current = null;
    let lingeringReady=false;
    if(lingeringPlan?.ok){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,...lingeringPlan.resources}:c));
      const shapeCheck=rollSpellDisruption(activeCombatant,lingeringPlan.spell,()=>rollD20());
      lingeringReady=shapeCheck.success;
      if(!shapeCheck.success)pushLog({actorName:activeCombatant.name,side:'pc',action:'Lingering Composition',detail:'Spellshape disrupted; focus point spent, ordinary composition follows.'});
    }
    if(!castPlan&&witchHex(spell))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,hexCastThisTurn:true}:c));

    spendActions(activeCombatant.id, cost,0,'ordinary',true);
    if(composition)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,compositionUsedThisTurn:true}:c));
    setReachSpellActive(false);

    // Casting a spell reveals a hidden or undetected caster.
    setCombatants((prev) =>
      prev.map((c) =>
        c.id === activeCombatant.id ? { ...c, conditions: c.conditions.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected') } : c
      )
    );
    // Only manipulate spells provoke Reactive Strike (legacy entries without traits retain prior behavior).
    const isManipulate=spellActionTraits(spell,true).includes('manipulate');
    if(isManipulate)triggerReactiveStrikes(activeCombatant,activeCombatant,'casting '+spell.name,'manipulate');
    const disruption=rollSpellDisruption(activeCombatant,spell,()=>rollD20(),true);
    if(!disruption.success){
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:disruption.sources.join(', ')+': flat check '+(disruption.natural??'automatic failure')+' vs DC '+disruption.dc+' failed; spell lost.'});
      return;
    }

    if(witchHex(spell)&&turnOwner?.id===activeCombatant.id)setCombatants(prev=>openWitchPatronTrigger(prev,activeCombatant.id,round));
    if(composition)setCombatants(prev=>clearBardComposition(prev,activeCombatant.id));
    if(hymn&&chosenTarget){
      if(!spellEffectImmunity(chosenTarget,spell).length){
        const rank=effectiveSpellRank(spell,activeCombatant.level);
        setCombatants(prev=>beginHymn(prev,activeCombatant.id,chosenTarget.id,rank));
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' gains fast healing '+2*rank+' and '+2*rank+' temporary HP; Sustain each turn, up to four rounds.'});
      }else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' is immune.'});
      return;
    }
    if(overture&&chosenTarget&&overtureSkill){
      if(!spellEffectImmunity(chosenTarget,spell).length){
        const effect:ConditionInstance={name:'Uplifting Overture',durationRounds:1,aidSkill:overtureSkill,affectedIds:[chosenTarget.id]};
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:applyBardCompositionCondition(c.conditions,c.id,effect)}:c));
        pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Prepared Performance-based Aid for '+chosenTarget.name+' ('+overtureSkill+').'});
      }else pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' is immune.'});
      return;
    }
    if(sizePlan?.ok){
      const plan=sizePlan;
      setCombatants(prev=>applySizeSpellPlan(prev,plan));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:plan.changes.size?Array.from(plan.changes.entries()).map(([id,c])=>(combatants.find(t=>t.id===id)?.name??id)+' becomes '+c.size).join('; ')+' for 5 minutes.':'No effect on the selected size(s).'});
      return;
    }
    if(spell.isFocus&&chosenTarget&&['life boost','stoke the heart'].includes(lowerSpellName)){
      const effect=lowerSpellName==='life boost'?lifeBoostCondition(effectiveSpellRank(spell,activeCombatant.level),activeCombatant.id):sustainedHexCondition('Stoke the Heart',2+Math.floor((effectiveSpellRank(spell,activeCombatant.level)-1)/2),activeCombatant.id);
      if(spellEffectImmunity(chosenTarget,spell).length){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' is immune.'});return;}
      setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:addOrUpdateCondition(c.conditions,effect)}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' gains '+effect.name+' '+effect.value+'.'});return;
    }
    if (spell.manualOnly) {
      pushLog({ actorName: activeCombatant.name, side: 'pc', action: spell.name, detail: `Manual cast (${cost} actions spent; resources tracked). Apply published effects by adjudication: ${spell.description}` });
      setAdjNote(spell.name+': '+spell.description);
      setShowAdjudicate(true);
      return;
    }
    if(runic&&chosenTarget&&selection?.weaponId){
      const weaponId=selection.weaponId;
      setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:[...c.conditions.filter(k=>!(k.name==='Runic Weapon'&&k.weaponId===weaponId)),{name:'Runic Weapon',weaponId,value:Math.max(1,spell.rank),durationRounds:10,expiresOnId:activeCombatant.id,expiresAt:'start'}]}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' — '+chosenTarget.weapons.find(w=>w.id===weaponId)?.name+' empowered for 1 minute.'});return;
    }
    if(lowerSpellName==='guidance'&&chosenTarget){
      setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:addOrUpdateCondition(addOrUpdateCondition(c.conditions,{name:'Guidance',durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'}),{name:'Guidance Immunity',durationRounds:600})}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' can arm Guidance for an eligible roll before it expires.'});return;
    }
    if(lowerSpellName==='bane'){
      const affected=rollBaneSaves(activeCombatant,10,spellDC,[]);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Bane Aura',sourceId:activeCombatant.id,durationRounds:10,auraRadiusFt:10,auraSustain:{expandFt:10,save:'will'},sustainSourceKind:'spell',spellDC,affectedIds:affected,expiresAt:'start',sustainedRound:round})}:c));
      return;
    }
    if(lowerSpellName==='bless'){
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Bless Aura',sourceId:activeCombatant.id,durationRounds:10,auraRadiusFt:15,auraSustain:{expandFt:10},sustainSourceKind:'spell',expiresAt:'start',sustainedRound:round})}:c));
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'15-ft moving aura. Sustain once on subsequent turns to expand 10 ft.'});return;
    }
    if(['sure strike','true strike'].includes(lowerSpellName))setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Sure Strike Immunity',durationRounds:100})}:c));
    const spellColors = vfxColorForDamageType(spell.damageType);

    // Summon Spells
    if (spell.summonSubtype && turnOwner) {
      const anchor = chosenTile ?? (chosenTarget ? { x: chosenTarget.x, y: chosenTarget.y } : { x: activeCombatant.x, y: activeCombatant.y });
      const openPos = nearestLegalAnchor({...anchor,size:'Medium'},encounter,tileMap,combatants,4);
      if(!openPos){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'No legal space for the summoned creature.'});return;}
      const spawnZ = getTileElevationFt(openPos.x, openPos.y, tileMap);
      const summoned = createSummonedMinionCombatant(
        spell.summonSubtype,
        Math.max(1, spell.rank),
        turnOwner,
        openPos.x,
        openPos.y,
        spawnZ
      );
      setCombatants((prev) => [...prev, summoned]);
      setControlledUnitId(summoned.id);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: openPos.x,
          fromY: openPos.y,
          toX: openPos.x,
          toY: openPos.y,
          color: '#A78BFA',
          secondaryColor: '#EDE9FE',
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, openPos], 950);
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Summoned ${summoned.name}!`,
        highlightValue: `${summoned.maxHp} HP`,
        detail: `Conjured with 2 immediate Minion actions! Sustain (1◆) on future turns.`,
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `Conjured ${summoned.name} (HP ${summoned.maxHp}, AC ${summoned.ac}) with 2 immediate Minion actions! Sustain (1◆) on future turns to keep it manifested.`,
      });
      return;
    }

    // Dynamic Light / Darkness Spells
    if (spell.lightEffect === 'darkness') {
      const tx = chosenTile?.x ?? chosenTarget?.x ?? activeCombatant.x;
      const ty = chosenTile?.y ?? chosenTarget?.y ?? activeCombatant.y;
      setDarknessZones((prev) => [
        ...prev,
        { id: `dz-${Date.now()}`, x: tx, y: ty, radiusFt: spell.areaRadiusFt ?? 20, level: 'dark' },
      ]);
      spawnVfx(
        {
          kind: 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: tx,
          toY: ty,
          color: '#6366F1',
          secondaryColor: '#C4B5FD',
          radiusFt: spell.areaRadiusFt ?? 20,
        },
        860
      );
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: tx, y: ty }], 950);
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Magical Darkness Conjured',
        highlightValue: `${spell.areaRadiusFt ?? 20} ft`,
        detail: `Centered at (${tx}, ${ty}).`,
        tone: 'debuff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Conjured a ${spell.areaRadiusFt ?? 20}-ft sphere of magical Darkness centered at (${tx}, ${ty})!`,
      });
      return;
    }
    if (spell.lightEffect && typeof spell.lightEffect === 'object') {
      setLightSources((prev) => [
        ...prev.filter((l) => l.attachedToCombatantId !== activeCombatant.id),
        {
          id: `ls-spell-${Date.now()}`,
          magical: true,
          x: activeCombatant.x,
          y: activeCombatant.y,
          brightRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.brightRadiusFt : 20,
          dimRadiusFt: spell.lightEffect && typeof spell.lightEffect === 'object' ? spell.lightEffect.dimRadiusFt : 40,
          label: `${activeCombatant.name}’s Light`,
          attachedToCombatantId: activeCombatant.id,
        },
      ]);
      spawnVfx(
        {
          kind: 'buff_aura',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#F5C563',
          secondaryColor: '#FEF9C3',
        },
        820
      );
      playSfx('heal');
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Light Orb Illuminated',
        highlightValue: '20/40 ft',
        detail: 'Sheds 20 ft bright light and 40 ft dim light around the caster.',
        tone: 'buff',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Created a glowing Light orb (20 ft bright / 40 ft dim) illuminating nearby squares!`,
      });
      return;
    }

    // Vitality and void spells target creature physiology, not team affiliation.
    if(['heal','harm','lay on hands'].includes(lowerSpellName)){
      const rank=Math.max(1,spell.rank),lay=lowerSpellName==='lay on hands',harm=lowerSpellName==='harm';
      const area=!lay&&cost===3;
      const base=rollFormula(vitalSpellDice(activeCombatant,lowerSpellName,rank)).total+potency;
      const targets=area?combatants.filter(c=>!c.defeated&&creatureDistanceFt(activeCombatant,c)<=30&&!checkCreatureLine(activeCombatant,c,tileMap).blocked):chosenTarget?[chosenTarget]:[];
      const notes:string[]=[];
      const vitalDmgType = harm ? 'void' : 'vitality';
      const vitalCols = vfxColorForDamageType(vitalDmgType);
      let dealtVitalAreaDamage = false;
      for(const target of targets){
        if(spellEffectImmunity(target,spell).length){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');notes.push(target.name+': immune');continue;}
        const mode=vitalSpellMode(lowerSpellName,target,target.side===activeCombatant.side,area);
        if(mode==='heal'){
          const amount=lay?rank*6:base+(cost===2?rank*8:0);
          healCombatant(target.id,amount);notes.push(target.name+' healed '+amount);
          if(lay&&target.id!==activeCombatant.id)setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Lay on Hands AC',value:2,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'})}:c));
        }else if(mode==='damage'){
          const nat=rollD20(),{degree:deg}=resolveSpellSave(activeCombatant,target,spell,'fortitude',nat,spellDC);
          spawnSaveOverlay(target,deg,'fortitude');
          const amount=basicDamage(base-potency+damagePotency,deg);
          if(amount>0){
            if(area) dealtVitalAreaDamage = true;
            else spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:target.x,toY:target.y,color:vitalCols.primary,secondaryColor:vitalCols.secondary,damageType:vitalDmgType,affectedCells:cellsForCombatant(target),isCrit:deg==='criticalFailure',diceCount:effectiveVfxDiceCount(rank,deg==='criticalFailure')},deg==='criticalFailure'?860:760);
            applyDamageToCombatant(target.id,amount,vitalDmgType,deg==='criticalFailure',spell.name,{spell:true,magical:true,attackerId:activeCombatant.id});
          }
          if(lay&&['failure','criticalFailure'].includes(deg))setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Lay on Hands Penalty',value:2,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'})}:c));
          const panic=panicTheDeadConditions(activeCombatant,target,lowerSpellName,deg);
          const appliedPanic=panic.filter(c=>!explicitConditionImmunity(target,c));
          if(appliedPanic.length){
            setCombatants(prev=>settleSpellOutcomeConditions(prev,target.id,appliedPanic,castOrigin));
            for(const condition of appliedPanic)spawnFloat(target.x,target.y,condition.name.toUpperCase()+(condition.value?' '+condition.value:''),'condition');
            notes.push(target.name+': Panic the Dead — '+appliedPanic.map(c=>c.name+(c.value?' '+c.value:'')).join(', ')+(appliedPanic.some(c=>c.name==='Fleeing')?' (GM: adjudicate fleeing movement)':''));
          }
          notes.push(target.name+' '+degreeLabel(deg)+' ('+amount+' damage)');
        }
      }
      if(area&&dealtVitalAreaDamage){
        const emanCells = getEmanationCells(activeCombatant.x, activeCombatant.y, 30, encounter, tileMap, false, activeCombatant.size, activeCombatant.spaceSquares);
        spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:activeCombatant.x,toY:activeCombatant.y,color:vitalCols.primary,secondaryColor:vitalCols.secondary,damageType:vitalDmgType,affectedCells:buildAreaWaveCells('emanation', emanCells, vfxFootprintCenter(activeCombatant)),diceCount:rank},780);
      }
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:notes.join(' · ')||'No eligible creatures.'});
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:spell.name+' resolved',detail:notes.join(' · ')||'No eligible creatures.',tone:'heal'});
      return;
    }

    // Each projectile is allocated before casting; damage combines per target.
    if(projectileRule&&projectileAllocations?.ok){
      const notes:string[]=[];
      const allocations=rollAllocatedProjectiles(projectileRule,projectileAllocations.allocations,f=>rollFormula(f).total);
      focusActionAndReturn([activeCombatant,...allocations.map(a=>a.target)],900);
      for(const {target,count,packet:rawPacket} of allocations){
        const packet=addSpellStatusDamage([rawPacket],damagePotency,activeCombatant,spell.rank)[0];
        const immunity=spellEffectImmunity(target,spell);
        if(immunity.length){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');notes.push(target.name+': immune');continue;}
        const visibility=getTargetVisibilityState(activeCombatant,target,encounter,tileMap,lightSources,darknessZones);
        if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){notes.push(target.name+': missed (targeting flat check)');continue;}
        const projCol=vfxColorForDamageType(packet.type);
        spawnVfx({kind:'damage_icons',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:target.x,toY:target.y,color:projCol.primary,secondaryColor:projCol.secondary,damageType:packet.type,affectedCells:cellsForCombatant(target),diceCount:countSpellDice(spell,count)},760);
        applyDamageToCombatant(target.id,packet.amount,packet.type,false,spell.name,{spell:true,packets:[packet],magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
        notes.push(target.name+': '+count+' shards ('+packet.amount+' damage)');
      }
      playSfx('hit');
      pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:notes.join(' · ')});
      showResultBanner({actorName:activeCombatant.name,actionName:spell.name,headline:projectileRule.count+' shards allocated',detail:notes.join(' · '),tone:'hit'});
      return;
    }
    // Legacy single-projectile handlers (including Force Bolt).
    if (lowerSpellName === 'force barrage' || lowerSpellName === 'magic missile'||lowerSpellName==='force bolt') {
      const target =
        chosenTarget && chosenTarget.side === 'enemy' && !chosenTarget.defeated
          ? chosenTarget
          : combatants.find((c) => c.side === 'enemy' && !c.defeated);
      if (!target) return;
      if(spellEffectImmunity(target,spell).length){spawnImmunityOverlay(target);spawnFloat(target.x,target.y,'IMMUNE','miss');playSfx('miss');pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:target.name+' is immune.'});return;}
      let total = 0;
      for (let i = 0; i < cost; i++) total += rollFormula(spell.damageFormula ?? '1d4+1').total;
      total+=damagePotency;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      const forceCols = vfxColorForDamageType('force');
      spawnVfx(
        {
          kind: 'damage_icons',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: target.x,
          toY: target.y,
          color: forceCols.primary,
          secondaryColor: forceCols.secondary,
          damageType: 'force',
          affectedCells: cellsForCombatant(target),
          diceCount: countSpellDice(spell, cost),
        },
        760
      );
      playSfx('hit');
      applyDamageToCombatant(target.id, total, 'force', false, spell.name,{spell:true,magical:true});
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: `${spell.name} (${cost}◆)`,
        headline: `Unerring Force Struck ${target.name}!`,
        highlightValue: `-${total} FORCE`,
        detail: `${cost} shard(s) automatically dealt ${total} force damage.`,
        tone: 'hit',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: `${spell.name} (${cost}◆)`,
        detail: `${cost} unerring force shard(s) struck ${target.name} for ${total} force damage!`,
      });
      return;
    }

    // Healing spells (Soothe, Lay on Hands)
    if (spell.healFormula) {
      const target = chosenTarget && chosenTarget.side === 'pc' ? chosenTarget : activeCombatant;
      const amt = rollFormula(lowerSpellName==='heal animal'&&cost===1?`${effectiveSpellRank(spell,activeCombatant.level)}d8`:spell.healFormula).total+potency;
      focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 900);
      healCombatant(target.id, amt);
      if(lowerSpellName==='soothe')setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Soothe',value:2,durationRounds:10})}:c));
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: `Restored ${target.name}`,
        highlightValue: `+${amt} HP`,
        detail: `${spell.name} restored ${amt} HP.`,
        tone: 'heal',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Restored ${amt} HP to ${target.name}.`,
      });
      return;
    }

    // Self / Ally / Friendly Emanation Buff Spells
    if (
      spell.targetType === 'self' ||
      spell.targetType === 'singleAlly' ||
      (spell.targetType === 'emanation' && !spell.saveType && !spell.damageFormula)
    ) {
      if (spell.conditionApplied) {
        if(spell.conditionApplied.name==='Thermal Stasis'&&chosenTarget){
          const visibility=getTargetVisibilityState(activeCombatant,chosenTarget,encounter,tileMap,lightSources,darknessZones);
          if(chosenTarget.id!==activeCombatant.id&&visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:'Targeting flat check failed.'});return;}
          const condition={...spell.conditionApplied,expiresOnId:activeCombatant.id,sourceId:activeCombatant.id};
          setCombatants(prev=>prev.map(c=>c.id===chosenTarget.id?{...c,conditions:[...c.conditions.filter(k=>k.name!=='Thermal Stasis'||k.sourceId!==activeCombatant.id),condition]}:c));
          pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:chosenTarget.name+' gains fire and cold resistance '+condition.value+'.'});return;
        }
        const isEidolonSpell = lowerSpellName.includes('eidolon');
        const linkedEidolon = isEidolonSpell
          ? combatants.find((c) => c.masterCombatantId === turnOwner?.id && c.companionKind === 'eidolon' && !c.defeated)
          : undefined;
        const emanationCells =
          spell.targetType === 'emanation'
            ? getEmanationCells(activeCombatant.x, activeCombatant.y, effectiveRange, encounter, tileMap, true, activeCombatant.size,activeCombatant.spaceSquares)
            : null;
        const candidateTargets = linkedEidolon
          ? [linkedEidolon]
          : emanationCells
          ? combatants.filter((c) => c.side === 'pc' && !c.defeated && occupiedSquareKeys(c).some(k=>emanationCells.has(k)))
          : [spell.targetType === 'singleAlly' && chosenTarget?.side === 'pc' ? chosenTarget : activeCombatant];
        const targets=composition?candidateTargets.filter(c=>creatureDistanceFt(activeCombatant,c)<=effectiveRange&&!checkCreatureLine(activeCombatant,c,tileMap).blocked&&!spellEffectImmunity(c,spell).length):candidateTargets;
        const targetIds = new Set(targets.map((t) => t.id));
        let appliedCondition=spell.conditionApplied;
        if(lingeringReady){
          const natural=rollD20(),modifier=resolveCombatSkillCheck(activeCombatant,'performance').total;
          const result=lingeringCompositionOutcome(natural,modifier,targets.map(t=>t.level),activeCombatant.level);
          appliedCondition={...appliedCondition,durationRounds:result.rounds};
          if(result.refund)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,focusPointsCurrent:Math.min(c.focusPointsMax??1,(c.focusPointsCurrent??0)+1)}:c));
          pushLog({actorName:activeCombatant.name,side:'pc',action:'Lingering Composition',detail:'Performance '+(natural+modifier)+' vs DC '+result.dc+' — '+degreeLabel(result.degree)+', '+result.rounds+' round(s)'+(result.refund?'; focus point refunded.':'; focus point spent.'),degree:result.degree});
        }
        setCombatants((prev) =>
          prev.map((c) =>
            targetIds.has(c.id)
              ? { ...c, conditions: composition?applyBardCompositionCondition(c.conditions,activeCombatant.id,appliedCondition):addOrUpdateCondition(isEidolonSpell?c.conditions.filter(k=>k.name!=='Boosted'&&k.name!=='Reinforced'):c.conditions, { ...spell.conditionApplied!,sourceId:activeCombatant.id,...(isEidolonSpell||lowerSpellName==='magic hide'?{expiresOnId:activeCombatant.id,expiresAt:'start' as const}:{}) }) }
              : c
          )
        );
        targets.forEach((t) => {
          spawnVfx(
            {
              kind: 'buff_aura',
              fromX: t.x,
              fromY: t.y,
              toX: t.x,
              toY: t.y,
              color: '#60A5FA',
              secondaryColor: '#DBEAFE',
            },
            800
          );
          spawnFloat(t.x, t.y, spell.conditionApplied!.name.toUpperCase(), 'condition');
        });
        playSfx('heal');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `${spell.conditionApplied.name} Granted`,
          highlightValue: `${targets.length} Ally`,
          detail: `Affected: ${targets.map((t) => t.name).join(', ')}.`,
          tone: 'buff',
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Granted ${spell.conditionApplied.name} to ${targets.map((t) => t.name).join(', ')}.`,
        });
      }
      return;
    }

    // Offensive spells use the same validated area as preview.
    const primaryTarget = chosenTarget && chosenTarget.side==='enemy'&&!chosenTarget.defeated
      ?chosenTarget:undefined;
    const originTile=preparedArea?.aim??chosenTile??primaryTarget;
    if(!originTile)return;
    let targets:Combatant[]=primaryTarget?[primaryTarget]:[];
    if(preparedArea){
      targets=spellAreaTargets(preparedArea,combatants,activeCombatant.id);
    }else if(spell.targetType==='multiEnemy'){
      const others=combatants.filter(c=>c.side==='enemy'&&!c.defeated&&c.id!==primaryTarget?.id&&
        validateSpellPoint(activeCombatant,c,effectiveRange,encounter,tileMap).ok);
      targets=selectedTargets??[...targets,...others].slice(0,spellTargetCount(spell)?.max??2);
    }

    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, originTile], 950);

    // Spawn Elemental Spell VFX matching exact AoE shape & wave propagation!
    const spellHasDamage = Boolean(spell.damageFormula || spell.damageComponents?.length || spell.damageType);
    const spellMainDmgType = resolveMainDamageType(spell.damageType ?? 'force');
    const spellBaseDice = spellHasDamage ? countSpellDice(spell) : 1;
    if (spell.targetType === 'aoeCone') {
      const coneCells = preparedArea?.cells ?? getConeCells(activeCombatant.x, activeCombatant.y, originTile.x, originTile.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap, activeCombatant.size, activeCombatant.spaceSquares);
      const coneWave = spellHasDamage ? buildAreaWaveCells('cone', coneCells, vfxFootprintCenter(activeCombatant)) : undefined;
      spawnVfx(
        {
          kind: spellHasDamage ? 'damage_icons' : 'spell_cone',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
          ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: coneWave, diceCount: spellBaseDice } : {}),
        },
        800
      );
    } else if (spell.targetType === 'aoeBurst' || spell.targetType === 'emanation') {
      const burstOrigin = spell.targetType === 'emanation' ? activeCombatant : originTile;
      const shape = spell.targetType === 'emanation' ? 'emanation' : 'burst';
      const areaCells =
        preparedArea?.cells ??
        (shape === 'emanation'
          ? getEmanationCells(activeCombatant.x, activeCombatant.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap, false, activeCombatant.size, activeCombatant.spaceSquares)
          : getBurstCells(burstOrigin.x, burstOrigin.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap));
      const waveOrigin = shape === 'emanation' ? vfxFootprintCenter(activeCombatant) : burstOrigin;
      const burstWave = spellHasDamage ? buildAreaWaveCells(shape, areaCells, waveOrigin) : undefined;
      spawnVfx(
        {
          kind: spellHasDamage ? 'damage_icons' : 'spell_burst',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: burstOrigin.x,
          toY: burstOrigin.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          radiusFt: spell.areaRadiusFt ?? effectiveRange,
          ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: burstWave, diceCount: spellBaseDice } : {}),
        },
        800
      );
    } else if (spell.targetType === 'aoeLine') {
      const lineCells = preparedArea?.cells ?? getLineCells(activeCombatant.x, activeCombatant.y, originTile.x, originTile.y, spell.areaRadiusFt ?? effectiveRange, encounter, tileMap, activeCombatant.size, activeCombatant.spaceSquares);
      const lineWave = spellHasDamage ? buildAreaWaveCells('line', lineCells, vfxFootprintCenter(activeCombatant)) : undefined;
      spawnVfx(
        {
          kind: spellHasDamage ? 'damage_icons' : 'spell_line',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: originTile.x,
          toY: originTile.y,
          color: spellColors.primary,
          secondaryColor: spellColors.secondary,
          ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: lineWave, diceCount: spellBaseDice } : {}),
        },
        800
      );
    } else if (!spell.isSpellAttack) {
      const vfxTargets = targets.length > 0 ? targets : primaryTarget ? [primaryTarget] : [];
      vfxTargets.forEach((t) => {
        spawnVfx(
          {
            kind: spellHasDamage ? 'damage_icons' : 'debuff_pulse',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: t.x,
            toY: t.y,
            color: spellHasDamage ? spellColors.primary : '#C084FC',
            secondaryColor: spellColors.secondary,
            ...(spellHasDamage ? { damageType: spellMainDmgType, affectedCells: cellsForCombatant(t), diceCount: spellBaseDice } : {}),
          },
          780
        );
      });
    }

    if (spell.isSpellAttack && primaryTarget) {
      // Spell attacks are attacks: multiple attack penalty, status penalties/bonuses, and concealment flat checks apply.
      const sure=hasCondition(activeCombatant,'Sure Strike');
      spendActions(activeCombatant.id,0,1);
      setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?consumeFeintAttackEffects(c,primaryTarget.id,false):c));
      const immunities=spellEffectImmunity(primaryTarget,spell);
      if(immunities.length){spawnImmunityOverlay(primaryTarget);spawnFloat(primaryTarget.x,primaryTarget.y,'IMMUNE','miss');playSfx('miss');pushLog({actorName:activeCombatant.name,side:'pc',action:spell.name,detail:primaryTarget.name+' immune ('+immunities.join(', ')+').'});return;}
      const spellVis = getTargetVisibilityState(activeCombatant, primaryTarget, encounter, tileMap, lightSources, darknessZones);
      if (spellVis.flatCheckDC > 0 && !sure) {
        const flat = rollD20();
        if (flat < spellVis.flatCheckDC) {
          playSfx('miss');
          spawnFloat(primaryTarget.x, primaryTarget.y, 'MISSED (FLAT)', 'miss');
          pushLog({
            actorName: activeCombatant.name,
            side: 'pc',
            action: spell.name,
            detail: `${spellVis.reason} — flat check ${flat} vs DC ${spellVis.flatCheckDC} failed.`,
            degree: 'failure',
          });
          return;
        }
      }
      const firstNat = sure?Math.max(rollD20(),rollD20()):rollD20();
      const spellCaster = activeCombatant;
      const spellTarget = primaryTarget;
      const { ac } = getEffectiveAC(spellTarget, spellCaster, combatants, tileMap, { ranged: true });
      setCombatants(prev=>prev.map(c=>c.id===spellTarget.id?consumeOverextendingFeint(c,spellCaster.id):c));
      const attackOf = (n: number) => resolveSpellAttackRoll(spellCaster,spellTarget,spell,spellAtk,n,ac,{onOwnTurn:true,attribute:spellAbility,ignoreCircumstancePenalties:sure,guidance:true});
      setCombatants(prev=>prev.map(c=>c.id===spellCaster.id?{...c,conditions:consumeMonsterHunterReward(consumeGuidance(removeCondition(c.conditions,'Sure Strike')),'Monster Hunter',spellTarget.id)}:c.id===spellTarget.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',spellCaster.id)}:c));
      // Hero Point reroll on a missed spell attack (not with Sure Strike, which is already a fortune effect).
      const finishSpellAttack = (nat: number) => {
      const activeCombatant = spellCaster;
      const primaryTarget = spellTarget;
      const {total:atkMod,rollTotal:total,degree:deg,rawDegree,mapPenalty:spellMap}=attackOf(nat);
      const acNote = recordEnemyAcDeduction(primaryTarget, nat, total, rawDegree, ac);
      if (deg === 'success' || deg === 'criticalSuccess') {
        const packets=scaleSpellAttackPackets(addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f).total),damagePotency,activeCombatant,spell.rank),deg);
        const dmg=packets.reduce((sum,p)=>sum+p.amount,0);
        const persistent=deg==='criticalSuccess'&&spell.persistentDamage?[spell.persistentDamage]:undefined;
        const mainSpellType = resolveMainDamageType(spell.damageType ?? 'force', packets);
        const mainSpellCols = vfxColorForDamageType(mainSpellType);
        spawnVfx(
          {
            kind: 'damage_icons',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: primaryTarget.x,
            toY: primaryTarget.y,
            color: mainSpellCols.primary,
            secondaryColor: mainSpellCols.secondary,
            damageType: mainSpellType,
            affectedCells: cellsForCombatant(primaryTarget),
            isCrit: deg === 'criticalSuccess',
            diceCount: effectiveVfxDiceCount(spellBaseDice, deg === 'criticalSuccess'),
          },
          deg === 'criticalSuccess' ? 860 : 760
        );
        if(dmg>0||persistent)applyDamageToCombatant(primaryTarget.id,dmg,spell.damageType??'force',deg==='criticalSuccess',spell.name,{spell:true,packets,persistent,magical:true,attackerId:activeCombatant.id,criticalAttack:deg==='criticalSuccess',damageSource:{magical:true,ghostTouch:false}});
        if(lowerSpellName==='hydraulic push'){
          forcedMoveAway(primaryTarget.id,activeCombatant.id,deg==='criticalSuccess'?10:5,spell.name);
        }
        playSfx(deg === 'criticalSuccess' ? 'crit' : 'hit');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: deg === 'criticalSuccess' ? `CRITICAL SPELL HIT on ${primaryTarget.name}!` : `Spell Hit ${primaryTarget.name}`,
          highlightValue: `-${dmg} ${(spell.damageType ?? 'MAG').slice(0, 4).toUpperCase()}`,
          detail: `Spell attack ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}) → ${degreeLabel(deg)}!${acNote}`,
          tone: deg === 'criticalSuccess' ? 'crit' : 'hit',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} → ${degreeLabel(deg)} for ${dmg} ${spell.damageType ?? 'magic'} damage!${acNote}`,
          degree: deg,
        });
      } else {
        playSfx('miss');
        spawnVfx(
          {
            kind: 'arrow',
            fromX: activeCombatant.x,
            fromY: activeCombatant.y,
            toX: primaryTarget.x,
            toY: primaryTarget.y,
            color: '#94A3B8',
          },
          620
        );
        spawnFloat(primaryTarget.x, primaryTarget.y, 'MISS', 'miss');
        showResultBanner({
          actorName: activeCombatant.name,
          actionName: spell.name,
          headline: `Spell Missed ${primaryTarget.name}`,
          highlightValue: `Roll ${total}`,
          detail: `Spell attack rolled ${total} (d20=${nat} ${formatMod(atkMod)}${spellMap ? `, MAP ${spellMap}` : ''}).${acNote}`,
          tone: 'miss',
          degree: deg,
        });
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: spell.name,
          detail: `Spell attack ${total} missed.${acNote}`,
          degree: deg,
        });
      }
      };
      if (sure) finishSpellAttack(firstNat);
      else runChecksWithHeroPoints([{ pc: spellCaster, label: `${spell.name} spell attack vs ${spellTarget.name}`, dc: ac, nat: firstNat, totalOf: (n) => attackOf(n).rollTotal, degreeOf: (n) => attackOf(n).degree, apply: finishSpellAttack }]);
      return;
    }

    // Saving Throw Spells
    if (targets.length === 0) {
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: spell.name,
        headline: 'Spell Detonated — No Foes Caught',
        detail: `No hostile targets were inside the area centered at (${originTile.x}, ${originTile.y}).`,
        tone: 'info',
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: spell.name,
        detail: `Cast at (${originTile.x}, ${originTile.y}) — no enemies caught in area.`,
      });
      return;
    }

    const summaryParts: string[] = [];
    let totalDamageDealt = 0;
    let hadCritFail = false;
    // Area damage is rolled once and applied to every creature (each saves separately).
    const spellPackets=addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f).total),damagePotency,activeCombatant,spell.rank);
    const isArea = spell.targetType === 'aoeBurst' || spell.targetType === 'aoeCone' || spell.targetType === 'aoeLine' || spell.targetType === 'emanation';
    let pushPreviewState=combatants;
    for (const foe of targets) {
      if(isImmuneToSpell(foe,spell,activeCombatant.id,encounter.id)){spawnImmunityOverlay(foe);spawnFloat(foe.x,foe.y,'IMMUNE','miss');summaryParts.push(foe.name+': temporarily immune');continue;}
      const saveKey = spell.saveType ?? 'reflex';
      // Cover between the area's origin and the creature adds to Reflex saves.
      const areaOrigin = preparedArea?.origin ?? activeCombatant;
      const coverBonus = saveKey === 'reflex' && isArea ? getAreaCoverBonus(foe, areaOrigin.x, areaOrigin.y, tileMap) : 0;
      const immunities=spellEffectImmunity(foe,spell);
      if(immunities.length){spawnImmunityOverlay(foe);spawnFloat(foe.x,foe.y,'IMMUNE','miss');summaryParts.push(foe.name+': immune ('+immunities.join(', ')+')');continue;}
      // Area effects do not target a concealed/hidden creature individually.
      if(!isArea){
        const visibility=getTargetVisibilityState(activeCombatant,foe,encounter,tileMap,lightSources,darknessZones);
        if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){summaryParts.push(foe.name+': missed (targeting flat check)');continue;}
      }
      const nat = rollD20();
      const {total:saveMod,rawDegree,degree:deg}=resolveSpellSave(activeCombatant,foe,spell,saveKey,nat,spellDC,[{source:'area:cover',type:'circumstance',value:coverBonus}]);
      spawnSaveOverlay(foe,deg,saveKey);
      if (deg === 'criticalFailure') hadCritFail = true;
      if (foe.side === 'enemy') {
        const hiddenBound = deduceSaveModFromHiddenSave(spellDC, rawDegree, saveMod - foe.saves[saveKey]);
        if (hiddenBound.min !== undefined || hiddenBound.max !== undefined) {
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, foe.id, (intel) => ({
              ...intel,
              saves: {
                ...intel.saves,
                [saveKey]: mergeBound(intel.saves[saveKey], hiddenBound),
              },
            }))
          );
        }
      }

      const outcome=resolveSpellSaveOutcome(spell,deg,spellPackets,{casterId:activeCombatant.id,casterLevel:activeCombatant.level,targetId:foe.id,spellDC});
      const preDamage=outcome.conditions.filter(c=>c.name==='Daze Weakness');
      if(preDamage.length)setCombatants(prev=>settleSpellOutcomeConditions(prev,foe.id,preDamage,castOrigin));
      const dmg=outcome.packets.reduce((sum,p)=>sum+p.amount,0);
      totalDamageDealt+=dmg;
      if(dmg>0||outcome.persistent.length)applyDamageToCombatant(foe.id,dmg,spell.damageType??'force',deg==='criticalFailure',spell.name,{spell:true,packets:outcome.packets,persistent:outcome.persistent,magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
      if(outcome.conditions.length||spell.saveImmunity){
        const blockedConditionImmunity=outcome.conditions.some(condition=>Boolean(explicitConditionImmunity(foe,condition)));
        const appliedConditions=outcome.conditions.filter(condition=>!explicitConditionImmunity(foe,condition));
        setCombatants(prev=>settleSpellOutcomeConditions(prev,foe.id,outcome.conditions.filter(k=>k.name!=='Daze Weakness'),castOrigin).map(c=>c.id===foe.id?applySpellSaveImmunity(c,spell,deg,activeCombatant.id,encounter.id):c));
        if(blockedConditionImmunity)spawnImmunityOverlay(foe);
        for(const condition of appliedConditions)spawnFloat(foe.x,foe.y,condition.name.toUpperCase()+(condition.value===undefined?'':' '+condition.value),'condition');
        if(blockedConditionImmunity&&appliedConditions.length===0&&!dmg&&!outcome.persistent.length)spawnFloat(foe.x,foe.y,'IMMUNE','miss');
      }else if(!dmg&&!outcome.persistent.length)spawnFloat(foe.x,foe.y,'RESISTED','miss');
      let pushNote='';
      if(outcome.forcedMovement){
        const movement=outcome.forcedMovement;
        const preview=settleRadialForcedMovement(pushPreviewState,activeCombatant.id,foe.id,movement,encounter,tileMap);
        pushPreviewState=preview.state;
        setCombatants(prev=>settleRadialForcedMovement(prev,activeCombatant.id,foe.id,movement,encounter,tileMap).state);
        pushNote=' · '+(movement.direction==='toward'?'Pull':'Push')+' '+movement.feet+' ft (subject to obstacles)';
        if(preview.status==='manual'){
          pushNote+=' — GM: '+preview.reason;
          setAdjNote(spell.name+' / '+foe.name+': '+(movement.direction==='toward'?'pull':'push')+' '+movement.feet+' ft; '+preview.reason);
          setShowAdjudicate(true);
        }
      }
      summaryParts.push(foe.name+': '+degreeLabel(deg)+(spellPackets.length||outcome.persistent.length?' ('+dmg+' dmg)':'')+
        (outcome.conditions.length?' · '+outcome.conditions.map(c=>c.name+(c.value===undefined?'':' '+c.value)).join(', '):'')+pushNote);
    }
    playSfx(hadCritFail ? 'crit' : 'hit');
    showResultBanner({
      actorName: activeCombatant.name,
      actionName: spell.name,
      headline:
        targets.length === 1
          ? `${spell.name} on ${targets[0].name}`
          : `${spell.name} Hit ${targets.length} Foes`,
      highlightValue:
        totalDamageDealt > 0
          ? `-${totalDamageDealt} ${(spell.damageType ?? 'DMG').slice(0, 4).toUpperCase()}`
          : `DC ${spellDC}`,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
      tone: hadCritFail ? 'crit' : totalDamageDealt > 0 ? 'hit' : 'debuff',
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: spell.name,
      detail: `DC ${spellDC} ${spell.saveType ?? 'save'} — ${summaryParts.join(' · ')}.`,
    });
}
