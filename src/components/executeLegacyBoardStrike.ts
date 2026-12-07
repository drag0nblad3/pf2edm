import {effectiveShieldHardness,effectiveShieldWeapon,isShieldAttachment} from '../lib/playerRules';
import { criticalSpecializationActive } from '../lib/rules/integration/criticalSpecialization';
import { classCriticalEligibility } from '../lib/rules/integration/classCriticalPredicates';
import {maneuverDefenseDC,strikeLethality,nativeNonlethal,resolveTargetedCombatSkillCheck} from '../lib/rules/combat/statistics';
import {sustainedHexCondition,lifeBoostCondition,witchConditionValue,planFreeWitchHex,planCompiledCackle,phaseFamiliarCandidate,planPhaseFamiliar,evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { buildAreaWaveCells, cellsForCombatant, computeVfxDurationMs, countFormulaDice, countSpellDice, defenseOverlayItemsFromEventData, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType, type DefenseOverlayItem } from '../lib/rules/combat/attackVfx';
import { weaponGripTraits, canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare, recordedDragonRageType, spiritRageGhostTouch, elementalRageChoices, canSecondWind, recordSuperstitionWitness } from '../lib/playerRules';
import {monsterHunterCandidates,consumeMonsterHunterReward,canTellMonsterHunter,alreadyGrantedMonsterHunter} from '../lib/rules/integration/monsterHunter';
import { recordWeaponAttempt, weaponTurnId, countsAsWeaponStrike } from '../lib/rules/integration/weaponHistory';
import type { TurnWeaponAttempt } from '../types/pf2e';
import {GUARD_CROSSBOW_ID,GUARD_RELOAD,guardReloadRequest} from '../lib/rules/integration/guardWeapons';
import {isReviewedThrownWeaponId,dockhandBottleDrawRequest} from '../lib/rules/integration/dockhandBottle';
import {combatLightsForState,wispFeedRequest,wispGoDarkRequest,isReviewedWispShock} from '../lib/rules/integration/wispAbilities';
import {revealWispShock,wispDarkState} from '../lib/rules/integration/wispVisibility';
import {strikeDamageSource, shadowStrikeLight} from '../lib/rules/integration/strikeDamageSource';
import { strikeRequest } from '../lib/rules/integration/basicCombatActions';
import { strikePilotIssues } from '../lib/rules/integration/atomicStrike';
import { validateStrike, rollStrikeCheck } from '../lib/rules/integration/strikeCheck';
import { planStrikeDamage } from '../lib/rules/integration/strikeDamage';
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
import { getCritSpecDescription } from '../lib/pf2eCompendium';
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
import { groupDamage, physicalDamage, reduceDamagePackets, supportedAdditionalDamage, resolveDamagePackets } from '../lib/damagePackets';
import type { DamagePacket, DamageComponent, DefensiveReactionChoice } from '../types/pf2e';
import { CHAMPION_REACTIONS, championHitTargetEligible, championSelfishResistance, recordChampionSelfReaction, championReprisalDice, ironCommandEligible, ironCommandDecision, grandeurReveal, championDevotionStatistic, championAllyResistance, redemptionDecision } from '../lib/rules/progression/champion';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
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

type Ports = Pick<TacticalBoardViewContext,"encounter"|"storedCombatants"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"pilotOwnerRef"|"resolverPending"|"combatants"|"round"|"lightSources"|"darknessZones"|"focusActionAndReturn"|"pendingReaction"|"setPendingReaction"|"pendingHeroReroll"|"setPendingHeroReroll"|"turnOwner"|"pushLog"|"boardStrikeGeometry"|"dispatchBoardTransaction"|"spawnFloat"|"spawnVfx"|"showResultBanner"|"recordEnemyAcDeduction"|"recordEnemySaveOrPercDeduction"|"isWallTile"|"forcedMoveAway"|"applyDamageToCombatant"|"spendActions"|"resolvePreparedAid"|"triggerReactiveStrikes"|"executeStrike">;
export function executeLegacyBoardStrike(ports:Ports,
    attacker: Combatant,
    target: Combatant,
    weapon: WeaponAttack,
    options?: {
      actionCost?: number;
      extraDice?: number;
      furiousFinish?:boolean;
      mapOverride?: number;
      mapIncrement?: number;
      bonusPrecisionDice?: number;
      halfPrecisionOnFail?: boolean;
      autoTripOnHit?: boolean;
      frightenOnHit?: boolean;
      extraSpellDamage?: { formula: string; type: string; persistent?:DamageComponent };
      /** Flat modifier to this attack roll (e.g. Double Slice's -2 on a non-agile second weapon). */
      attackBonusMod?: number;
      skipHeroPrompt?: boolean;
      labelOverride?: string;
      collectDamage?: (packets:DamagePacket[],persistent:DamageComponent[],crit:boolean)=>void;
      basicStrike?: boolean;
      dodgeDecision?:boolean;
      historyAttemptId?:string;
      onWeaponAttempt?:(attempt:TurnWeaponAttempt)=>void;
      onAttackRoll?:()=>void;
      /** Explicit lethality choice; differs from the weapon's own at -2 (Player Core). */
      nonlethal?: boolean;
    }
  ): boolean {
  const { encounter, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, executeStrike } = ports;
    if(resolverPending||pilotBusyRef.current)return false;
    const actionCost = options?.actionCost ?? 1;
    const mapInc = options?.mapIncrement ?? 1;
    const lethalityOnly=!!options&&Object.keys(options).every(k=>k==='nonlethal');
    const basic=options?.basicStrike??(!options||lethalityOnly);
    const legality=validateStrike(attacker,target,weapon,combatants,tileMap,actionCost,basic);
    if(!legality.allowed){
      if(legality.message)pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:legality.message});
      return false;
    }
    const dist=legality.distance;
    const historyTurn=weaponTurnId(attacker,pilotOwnerRef.current??turnOwner?.id,round);
    // Only a plain, supported Strike is resolver-owned; special activities and
    // unimplemented features remain wholly legacy-owned. No fallback on a
    // rejected/failed/pending transaction.
    if((!options||lethalityOnly)&&!pendingReaction&&!pendingHeroReroll){
      const geometry=boardStrikeGeometry(true);
      if(geometry.strike&&!strikePilotIssues(storedCombatants,attacker.id,target.id,weapon.id,geometry.strike,'ordinary',1).length){
        return dispatchBoardTransaction(strikeRequest('board:strike:'+(++pilotSequence.current),attacker.id,target.id,weapon.id,options?.nonlethal),geometry);
      }
    }

    if(boardStrikeGeometry(true).strike?.regeneration?.grants.length){pushLog({actorName:attacker.name,side:attacker.side,action:'Strike unavailable',detail:'Legacy Strike is disabled in a native regeneration encounter.'});return false;}
    // Finite-inventory Bottle must not fall back to an untracked legacy Strike.
    if(isReviewedThrownWeaponId(weapon.id)||weapon.id===GUARD_CROSSBOW_ID)return false;
    // Pause ordinary enemy Strikes before spending actions or rolling. A reaction is a player decision, not an automatic tax.
    if(attacker.side==='enemy'&&target.side==='pc'&&actionCost>0&&options?.dodgeDecision===undefined&&target.hasNimbleDodge&&canOfferReaction(target)&&!cannotAct(target)&&!unseenStateFor(attacker,target)){
      const currentAC=getEffectiveAC(target,attacker,combatants,tileMap,{ranged:weapon.isRanged});
      if(currentAC.circumstanceBonus<2){
        setPendingReaction({type:'nimble_dodge',reactorId:target.id,triggerActorId:attacker.id,triggerActionLabel:attacker.name+' targets '+target.name+' with '+weapon.name+'. Use Nimble Dodge before the attack roll?',onDecision:accept=>{executeStrike(attacker,target,weapon,{...options,dodgeDecision:accept});}});
        return true;
      }
    }

    const attemptId=options?.historyAttemptId??'legacy:strike:'+(++pilotSequence.current);
    const recordAttempt=(outcome:TurnWeaponAttempt['outcome'])=>{
      if(!historyTurn)return;
      const entry={id:attemptId,turnId:historyTurn,weaponId:weapon.id,targetId:target.id,outcome};
      options?.onWeaponAttempt?.(entry);
      setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,weaponAttemptsThisTurn:recordWeaponAttempt(c,entry)}:c));
    };
    // Spend actions (handles Eidolon shared pool/MAP, Act Together tandem action, Mounted shared MAP) & consume Sure Strike / Aided / Hidden
    spendActions(attacker.id, actionCost, mapInc,basic?'strike':'ordinary');
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== attacker.id) return c;
        let nextConds = removeCondition(removeCondition(c.conditions, 'Sure Strike'), 'Aided');
        nextConds = nextConds.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected');
        if(isReviewedWispShock(c,weapon))nextConds=revealWispShock(c,nextConds);
        return {
          ...consumeFeintAttackEffects(c,target.id,!weapon.isRanged),
          lastWeaponStrikeRound:countsAsWeaponStrike(weapon)?round:c.lastWeaponStrikeRound,
          devisedRoll: devisedForStrike(attacker,target.id,weapon)!==undefined?null:c.devisedRoll,
          devisedTargetId:devisedForStrike(attacker,target.id,weapon)!==undefined?undefined:c.devisedTargetId,
          aidBonus: undefined,
          conditions: nextConds,
          weapons:
            weapon.reload > 0
              ? c.weapons.map((w) => (w.id === weapon.id ? { ...w, loaded: false } : w))
              : c.weapons,
        };
      })
    );

    // Smoothly frame attacker & target if either is near/off the viewport edge
    focusActionAndReturn([{ x: attacker.x, y: attacker.y }, { x: target.x, y: target.y }], 900);
    const wpnVfxColors = vfxColorForDamageType(weapon.damageType);

    // Concealed / Hidden Flat Check from Lighting or Conditions!
    const hasSureStrike = hasCondition(attacker, 'Sure Strike');
    const vis = getTargetVisibilityState(attacker, target, encounter, tileMap, lightSources, darknessZones,weapon.isRanged);
    // Sure Strike ignores the flat check for a concealed or hidden target.
    if (vis.flatCheckDC > 0 && !hasSureStrike) {
      const flatRoll = rollD20();
      if (flatRoll < vis.flatCheckDC) {
        recordAttempt('failure');
        playSfx('miss');
        spawnVfx(
          {
            kind: weapon.isRanged ? 'arrow' : 'miss_slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#94A3B8',
          },
          620
        );
        spawnFloat(target.x, target.y, 'MISSED (LIGHT)', 'miss');
        showResultBanner({
          actorName: attacker.name,
          actionName: options?.labelOverride ?? weapon.name,
          headline: `Missed in Shadow vs ${target.name}`,
          highlightValue: `Flat ${flatRoll}/${vis.flatCheckDC}`,
          detail: `${vis.reason} — flat check missed!`,
          tone: 'miss',
          degree: 'failure',
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options?.labelOverride ?? weapon.name,
          detail: `${vis.reason} — Flat check rolled ${flatRoll} vs DC ${vis.flatCheckDC} and missed!`,
          degree: 'failure',
        });
        return true;
      }
    }

    const usesDevised=attacker.stratagemMode!=='skill'&&devisedForStrike(attacker,target.id,weapon)!==undefined;
    const useInt=usesDevised&&attacker.className?.toLowerCase()==='investigator'&&!!attacker.playerAttributes&&attacker.stratagemUseInt!==false&&investigatorWeapon(weapon,attacker);
    if(attacker.side==='pc'){
      setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,conditions:consumeGuidance(c.conditions)}:c));
    }
    const traitsLower = weapon.traits.map((t) => t.toLowerCase());
    const extraAtkNotes: string[] = [];
    // A ranged attack provokes Reactive Strike from foes that have the attacker in reach.
    if (weapon.isRanged && (options?.actionCost ?? 1) > 0) {
      triggerReactiveStrikes(attacker, attacker, 'ranged attack','ranged');
    }
    const aidRes=resolvePreparedAid(attacker);
    const atkRes=getEffectiveAttackBonus(attacker,weapon,target,options?.mapOverride,{
      ignoreCircumstancePenalties:hasSureStrike,includeGuidance:true,weaponHistoryTurnId:historyTurn,nonlethal:options?.nonlethal,
      ...(useInt?{attackAttributeOverride:'int' as const}:{}),
      extraModifiers:[{source:'Prepared Aid',type:'circumstance',value:aidRes.value},{source:'Activity attack modifier',type:'untyped',value:options?.attackBonusMod??0}],
    });
    let bonus=atkRes.bonus;
    if(useInt)bonus+=stratagemAttributeDelta(attacker,weapon);
    for(const t of atkRes.modifierTrace){
      if(t.applied&&['Sweep','Backswing','Prepared Aid','Volley','Guidance','Activity attack modifier'].includes(t.modifier.source))
        extraAtkNotes.push(`${t.modifier.value>0?'+':''}${t.modifier.value} ${t.modifier.source}`);
    }

    const nimbleDodgeUsed=options?.dodgeDecision===true&&target.side==='pc'&&target.hasNimbleDodge&&canOfferReaction(target)&&!cannotAct(target);
    if(nimbleDodgeUsed){
      setCombatants(prev=>prev.map(c=>c.id===target.id?{...c,reactionAvailable:false}:c));
      extraAtkNotes.push(target.name+' Nimble Dodge (+2 circumstance AC)');
    }
    const baseAcRes = getEffectiveAC(target, attacker, combatants, tileMap, { ranged: weapon.isRanged,extraCircumstanceAC:nimbleDodgeUsed?2:0 });
    const isOffGuard = baseAcRes.isOffGuard;
    const ac = baseAcRes.ac;

    const devised=devisedForStrike(attacker,target.id,weapon);
    const {nat,rollNote,total,degree}=rollStrikeCheck(attacker,target.id,weapon,bonus,ac,rollDie);
    recordAttempt(degree);
    options?.onAttackRoll?.();

    // An attack ends Take Cover; a melee attack uses up a Feint against this target; remember the target (sweep).
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id === attacker.id) {
          return {
            ...c,
            conditions: consumeMonsterHunterReward(removeCondition(c.conditions, 'Taking Cover'),'Monster Hunter',target.id),
            targetsAttackedThisTurn: Array.from(new Set([...(c.targetsAttackedThisTurn ?? []), target.id])),
          };
        }
        if (c.id === target.id) {
          const next=consumeOverextendingFeint(c,attacker.id);
          return { ...next, conditions: consumeMonsterHunterReward(weapon.isRanged?next.conditions:next.conditions.filter((k) => !(k.consumeOnAttack && k.vsId === attacker.id)),'Monster Warden',attacker.id) };
        }
        return c;
      })
    );

    // Record observed enemy weapon or tighten enemy AC deduction bounds
    if (attacker.side === 'enemy') {
      setCombatants((prev) =>
        updateCombatantsWithEnemyIntel(prev, attacker.id, (intel) => ({
          ...intel,
          observedWeapons: Array.from(new Set([...intel.observedWeapons, weapon.name])),
        }))
      );
    }
    const acDeducedNote =
      target.side === 'enemy' ? recordEnemyAcDeduction(target, nat, total, degree, ac) : '';
    const vsAcDisplay = target.side === 'enemy' ? '' : ` vs AC ${ac}`;
    const rollBreakdown =
      attacker.side === 'enemy'
        ? `Rolled ${total}${vsAcDisplay}${isOffGuard ? ' (Off-Guard)' : ''}`
        : `Rolled ${total} (${rollNote} ${formatMod(bonus)}${vsAcDisplay}${isOffGuard ? ', Off-Guard' : ''}${extraAtkNotes.length ? `; ${extraAtkNotes.join(', ')}` : ''})`;

    // Hero Point Reroll offer for failed non-secret PC Strikes!
    if (
      attacker.side === 'pc' &&
      !options?.skipHeroPrompt && devised===undefined && !hasSureStrike &&
      (degree === 'failure' || degree === 'criticalFailure') &&
      attacker.heroPoints > 0
    ) {
      setPendingHeroReroll({
        pcId: attacker.id,
        pcName: attacker.name,
        label: `${options?.labelOverride ?? weapon.name} vs ${target.name}`,
        previousTotal: total,
        previousNat: nat,
        dc: ac,
        onReroll: () => {
          setCombatants((prev) =>
            prev.map((c) => (c.id === attacker.id ? { ...c, heroPoints: Math.max(0, c.heroPoints - 1) } : c))
          );
          executeStrike(attacker, target, weapon, {
            ...options,
            actionCost: 0,
            mapIncrement: 0,
            mapOverride: attacker.attacksThisTurn,
            historyAttemptId:attemptId,
            skipHeroPrompt: true,
          });
        },
      });
    }

    if(attacker.side==='enemy'&&actionCost>0)setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,lastStrikeHit:degree==='success'||degree==='criticalSuccess'?{targetId:target.id,weaponId:weapon.id}:undefined}:c));
    if (degree === 'failure' || degree === 'criticalFailure') {
      if (degree==='failure' && options?.halfPrecisionOnFail && options.bonusPrecisionDice) {
        const halfDmg = Math.max(1, Math.floor(rollFormula(`${options.bonusPrecisionDice}d6`).total / 2));
        spawnVfx(
          {
            kind: 'slash',
            fromX: attacker.x,
            fromY: attacker.y,
            toX: target.x,
            toY: target.y,
            color: '#F5C563',
          },
          680
        );
        applyDamageToCombatant(target.id, halfDmg, weapon.damageType, false, attacker.name,{precision:halfDmg,attackerId:attacker.id,strike:true});
        showResultBanner({
          actorName: attacker.name,
          actionName: options.labelOverride ?? weapon.name,
          headline: `Glancing Finisher on ${target.name}`,
          highlightValue: `-${halfDmg} HP`,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          tone: 'hit',
          degree,
        });
        pushLog({
          actorName: attacker.name,
          side: attacker.side,
          action: options.labelOverride ?? weapon.name,
          detail: `${rollBreakdown} — Confident Finisher still deals ${halfDmg} precision damage!${acDeducedNote}`,
          degree,
        });
        return true;
      }
      playSfx('miss');
      spawnVfx(
        {
          kind: weapon.isRanged ? 'arrow' : 'miss_slash',
          fromX: attacker.x,
          fromY: attacker.y,
          toX: target.x,
          toY: target.y,
          color: '#94A3B8',
        },
        620
      );
      spawnFloat(target.x, target.y, degree === 'criticalFailure' ? 'CRIT MISS' : 'MISS', 'miss');
      showResultBanner({
        actorName: attacker.name,
        actionName: options?.labelOverride ?? weapon.name,
        headline: `${degreeLabel(degree)} vs ${target.name}`,
        highlightValue: target.side === 'enemy' ? `Roll ${total}` : `${total} vs AC ${ac}`,
        detail: `${rollBreakdown}.${acDeducedNote}`,
        tone: 'miss',
        degree,
      });
      pushLog({
        actorName: attacker.name,
        side: attacker.side,
        action: options?.labelOverride ?? weapon.name,
        detail: `${rollBreakdown} — ${degreeLabel(degree)}.${acDeducedNote}`,
        degree,
      });
      return true;
    }

    // Calculate Damage (weapon dice, traits, status modifiers, Rage, precision, crits)
    const isCrit = degree === 'criticalSuccess';
    const damagePlan=planStrikeDamage(attacker,target,weapon,combatants,round,isCrit,isOffGuard,useInt,{...options,weaponHistoryTurnId:historyTurn,tileMap},rollDie);
    let {baseDmg}=damagePlan;
    const {precisionDmg,diceRolled,rolledDiceCount,runeBonus,extraPackets,persistentOnHit,runeNotes,supportConditionsToApply,hunterUpdate}=damagePlan;
    if(hunterUpdate)setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,...hunterUpdate}:c));

    // Critical specialization (only for creatures with the feature)
    let critSpecText = '';
    const critSpecActive = criticalSpecializationActive(attacker,weapon,target,isOffGuard);
    if (isCrit && !critSpecActive && attacker.criticalSpecializationFromClass && classCriticalEligibility(attacker,weapon,target,isOffGuard)===undefined) critSpecText = ' (Critical specialization: manual eligibility review.)';
    if (isCrit && critSpecActive) {
      const spec = getCritSpecDescription(weapon.group);
      if (spec.label) critSpecText = ` ${spec.label}`;
      const classDc = attacker.classDC ?? weapon.attackBonus + 10;
      const saved = (() => {
        if (!spec.saveType) return false;
        const sm = getEffectiveSave(target, spec.saveType);
        const sn = rollD20();
        const sd = evaluateDegreeOfSuccess(sn, sn + sm, classDc);
        critSpecText += ` (${spec.saveType === 'fortitude' ? 'Fort' : 'Reflex'} ${sn + sm} vs DC ${classDc}: ${degreeLabel(sd)})`;
        return sd === 'success' || sd === 'criticalSuccess';
      })();
      if (spec.extraDamagePerDie) {
        baseDmg += spec.extraDamagePerDie * weapon.damageDice;
      }
      const nearSurface =
        !spec.needsAdjacentSurface ||
        [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => (dx || dy) && isWallTile(target.x + dx, target.y + dy)));
      if (spec.condition && !saved && nearSurface) {
        const timing =
          spec.until === 'startOfYourNextTurn'
            ? { durationRounds: 1, expiresOnId: attacker.id, expiresAt: 'start' as const }
            : spec.until === 'endOfYourNextTurn'
            ? { durationRounds: 2, expiresOnId: attacker.id, expiresAt: 'end' as const }
            : {};
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(
                    c.conditions,
                    { name: spec.condition!, value: spec.conditionValue, sourceId: spec.needsAdjacentSurface ? 'pinned-missile' : attacker.id, ...timing },
                    c.hasBravery
                  ),
                }
              : c
          )
        );
      } else if (spec.needsAdjacentSurface && !nearSurface) {
        critSpecText += ' (no surface to pin to)';
      }
      if (spec.bleedDice) {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Persistent Damage',
                    damageFormula: spec.bleedDice,
                    damageType: 'bleed',
                  }),
                }
              : c
          )
        );
      }
      if (spec.pushFt) {
        forcedMoveAway(target.id,attacker.id,spec.pushFt,'Weapon forced movement');
      }
      if (spec.splashToAdjacent) {
        const reach = meleeReachFt(attacker,weapon);
        const second = combatants.find(
          (c) =>
            c.id !== target.id &&
            c.id !== attacker.id &&
            !c.defeated &&
            creatureDistanceFt(c,target) === 5 &&
            withinCreatureReach(attacker,c,reach) &&
            c.side !== attacker.side &&
            getEffectiveAC(c, attacker, combatants, tileMap, { ranged: false }).ac < total
        );
        if (second) {
          applyDamageToCombatant(second.id, diceRolled, weapon.damageType, false, `${weapon.name} (axe)`);
          critSpecText += ` ${second.name} takes ${diceRolled}.`;
        }
      }
    }

    const primaryDamage=Math.max(1,baseDmg+runeBonus);
    const damagePackets=groupDamage([{amount:primaryDamage,type:weapon.damageType,precision:Math.min(primaryDamage,precisionDmg)},...extraPackets]);
    const totalRawDmg=damagePackets.reduce((sum,p)=>sum+p.amount,0);
    const precisionPart=damagePackets.reduce((sum,p)=>sum+(p.precision??0),0);
    const nonlethal=strikeLethality(weapon,options?.nonlethal).nonlethal&&!extraPackets.length&&!runeBonus&&!persistentOnHit.length&&!options?.extraSpellDamage;
    if(options?.nonlethal&&!nonlethal)pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:'Mixed or added damage cannot be made nonlethal here; this hit deals lethal damage.'});
    if(weapon.attackEffects?.length) pushLog({actorName:attacker.name,side:attacker.side,action:weapon.name,detail:'Published on-hit effects: '+weapon.attackEffects.join(', ')+' (review unautomated effects).'});

    // Check PC Defensive Reactions (Shield Block / Nimble Dodge / Champion's Reaction) when an enemy hits a PC!
    if (attacker.side === 'enemy' && target.side === 'pc') {
      const attackSummary = `${attacker.name}’s ${weapon.name} rolled ${total} vs AC ${ac}${isOffGuard ? ' (Off-Guard)' : ''} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}!`;
      const choices:DefensiveReactionChoice[]=[];
      if(!nimbleDodgeUsed&&canOfferReaction(target)&&!cannotAct(target)&&damagePackets.some(p=>physicalDamage(p.type))){
        if(hasCondition(target,'Magic Shield'))choices.push({type:'magic_shield_block',reactorId:target.id,label:target.name+' — magic Shield ('+getConditionValue(target,'Magic Shield')+' Hardness)'});
        if(target.hasShieldBlock&&target.shield&&target.shieldHeld!==false&&hasCondition(target,'Shield Raised')&&!isShieldBroken(target.shield))choices.push({type:'shield_block',reactorId:target.id,label:target.name+' — Shield Block ('+effectiveShieldHardness(target)+' Hardness)'});
      }
      for(const c of combatants){
        if(c.side!=='pc'||!canOfferReaction(c)||cannotAct(c)||!championHitTargetEligible(c,target.id)||c.championCause==='obedience'&&!ironCommandEligible(attacker)||resolveDamagePackets(target,damagePackets).total<=0)continue;
        if(!championReactionInRange(creatureDistanceFt(c,target),creatureDistanceFt(c,attacker),checkCreatureLine(c,target,tileMap).blocked,checkCreatureLine(c,attacker,tileMap).blocked))continue;
        choices.push({type:'champions_reaction',reactorId:c.id,label:c.name+' — '+CHAMPION_REACTIONS[c.championCause as keyof typeof CHAMPION_REACTIONS]});
      }
      const phase=phaseFamiliarCandidate(combatants,target.id);
      if(phase&&totalRawDmg>0)choices.push({type:'phase_familiar',reactorId:phase.caster.id,label:phase.caster.name+' — Phase Familiar ('+phase.resistance+' resistance)'});
      if(choices.length){
        setPendingReaction({type:choices[0].type,reactorId:choices[0].reactorId,allyProtectedId:target.id,triggerActorId:attacker.id,triggerActionLabel:attackSummary,incomingDamage:totalRawDmg,damagePackets,persistentOnHit,precisionDamage:precisionPart,damageType:weapon.damageType,isCrit,diceCount:rolledDiceCount,degree,attackSummary,choices,criticalAttack:isCrit,nonlethalDamage:nonlethal});
        return true;
      }
    }

    playSfx(isCrit ? 'crit' : 'hit');
    const strikeMainType = resolveMainDamageType(weapon.damageType, damagePackets);
    const strikeMainColors = vfxColorForDamageType(strikeMainType);
    spawnVfx(
      {
        kind: 'damage_icons',
        fromX: attacker.x,
        fromY: attacker.y,
        toX: target.x,
        toY: target.y,
        color: strikeMainColors.primary,
        secondaryColor: strikeMainColors.secondary,
        damageType: strikeMainType,
        affectedCells: cellsForCombatant(target),
        isCrit,
        diceCount: rolledDiceCount,
      },
      isCrit ? 860 : 760
    );
    if(options?.collectDamage)options.collectDamage(damagePackets,persistentOnHit,isCrit);
    else applyDamageToCombatant(target.id, totalRawDmg, weapon.damageType, isCrit, attacker.name, {
      precision: precisionPart,
      packets: damagePackets,
      persistent: persistentOnHit,
      attackerId: attacker.id,
      physicalAttack:true,
      strike:true,
      criticalAttack:isCrit,
      nonlethal,
      damageSource:strikeDamageSource(attacker,weapon,{targetId:target.id,targetTraits:target.traits,mixed:(extraPackets.length>0&&!(extraPackets.length===1&&extraPackets[0].type==='spirit'&&spiritRageGhostTouch(attacker,weapon)))||runeBonus>0||supportConditionsToApply.length>0||Boolean(options?.extraSpellDamage),magicalLight:shadowStrikeLight(attacker,target,combatants,encounter,tileMap,lightSources,darknessZones)}),
    });

    // Extra feat & Companion Support follow-ups (Slam Down / Intimidating Strike / Wolf / Cat / Bird Support)
    let extraNote = '';
    if (supportConditionsToApply.length > 0) {
      setCombatants((prev) =>
        prev.map((c) => {
          if (c.id !== target.id) return c;
          let conds = c.conditions;
          for (const sc of supportConditionsToApply) {
            conds = addOrUpdateCondition(conds, {
              name: sc.name,
              durationRounds: sc.durationRounds,
              damageFormula: sc.damageFormula,
              damageType: sc.damageType,
            });
          }
          return { ...c, conditions: conds };
        })
      );
      extraNote += ` (${supportConditionsToApply.map((s) => s.label).join(', ')})!`;
    }
    if (options?.frightenOnHit) {
      const fVal = isCrit ? 2 : 1;
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Frightened', value: fVal }, c.hasBravery) }
            : c
        )
      );
      extraNote += ` Target is Frightened ${fVal}!`;
    }
    if (options?.autoTripOnHit) {
      const ath = getEffectiveSkill(attacker,'athletics')+computeMAP(attacker.attacksThisTurn,weapon.traits);
      spendActions(attacker.id,0,1);
      const tripNat = rollD20();
      const tripTotal = tripNat + ath;
      const refDC = maneuverDefenseDC(target,'reflex','trip');
      const tripDeg = evaluateDegreeOfSuccess(tripNat, tripTotal, refDC);
      if (target.side === 'enemy') {
        recordEnemySaveOrPercDeduction(target, 'reflex', tripNat, tripTotal, tripDeg, refDC);
      }
      if(tripDeg==='criticalSuccess')applyDamageToCombatant(target.id,rollDie(6),'bludgeoning',false,'Slam Down Trip');
      if(tripDeg==='criticalFailure')setCombatants(prev=>prev.map(c=>c.id===attacker.id?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}:c));
      if (tripDeg === 'success' || tripDeg === 'criticalSuccess') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c
          )
        );
        extraNote += ` Slam Down Trips ${target.name} Prone!`;
      }
    }

    const detailLine = `${rollBreakdown} → ${degreeLabel(degree)} for ${totalRawDmg} ${weapon.damageType}${runeNotes.length ? ` (${runeNotes.join(', ')})` : ''}!${critSpecText}${extraNote}${acDeducedNote}`;
    showResultBanner({
      actorName: attacker.name,
      actionName: options?.labelOverride ?? weapon.name,
      headline: isCrit ? `CRITICAL HIT on ${target.name}!` : `Hit ${target.name}`,
      highlightValue: `-${totalRawDmg} ${weapon.damageType.slice(0, 4).toUpperCase()}`,
      detail: detailLine,
      tone: isCrit ? 'crit' : 'hit',
      degree,
    });
    pushLog({
      actorName: attacker.name,
      side: attacker.side,
      action: options?.labelOverride ?? weapon.name,
      detail: detailLine,
      degree,
    });
    return true;
}
