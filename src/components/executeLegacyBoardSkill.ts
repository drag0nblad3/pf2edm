import {enteredHazardTiles} from '../lib/rules/integration/movementEntryConsequences';
import {tacticalSkillAction,combatActionRestrictions as tacticalRestrictions} from '../lib/rules/integration/combatConditionProjection';
import {settleCombatConditionGrants,applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {reconcileReachBoundConditions} from '../lib/rules/combat/conditionState';
import {maneuverDefenseDC,strikeLethality,nativeNonlethal,resolveTargetedCombatSkillCheck} from '../lib/rules/combat/statistics';
import {ancestryFallingDamage} from '../lib/ancestryHeritageRules';
import {planRetch,escapeChoices,settleEscapeConditions} from '../lib/rules/integration/conditionRecoveryActions';
import { repositionOptions, repositionResult, settleRepositionPath } from '../lib/rules/combat/reposition';
import { tacticalSkillTrainingAllows } from '../lib/rules/exploration/skillTrainingFeats';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { createBoardCheckActions, AID_ASSURANCE_SKILLS, type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { isBoardWallTile, applyLegacyMovementPlacement, settleRadialForcedMovement, forcedMovementPermission } from '../lib/rules/combat/legacyBoardMovement';
import { weaponGripTraits, canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare, recordedDragonRageType, spiritRageGhostTouch, elementalRageChoices, canSecondWind, recordSuperstitionWitness } from '../lib/playerRules';
import {monsterHunterCandidates,consumeMonsterHunterReward,canTellMonsterHunter,alreadyGrantedMonsterHunter} from '../lib/rules/integration/monsterHunter';
import {MONSTER_GRAB,monsterGrabRequest,pharyngealJawsBonus} from '../lib/rules/integration/monsterGrab';
import {recordBasicFeint,consumeFeintAttackEffects,ownsOverextendingFeint,recordOverextendingFeint,consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import { outwitSkillBonus, recordScoundrelFeint, applyDistractingFeint, scoundrelCanStepAfterFeint } from '../lib/playerRules';
import { planGroundMovement, scoundrelStepOptions, settleScoundrelStep, type BoardMoveMode as ResolverMoveMode } from '../lib/rules/integration/groundMovement';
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
import { bardSkillForAction, ownsBardFeat } from '../lib/rules/integration/bardFeatures';
import { maneuverWeaponItemModifier } from '../lib/rules/imports/wornItemModifiers';
import { inheritedActionCheckDegree,receivedAidBonus,waivesAidFailurePenalty } from '../lib/rules/imports/inheritedCheckEffects';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import { assuranceResult, resolveSkillAssurance } from '../lib/rules/exploration/medicineFeats';
import { withMarshalAura, stylishCombatantBonus } from '../lib/rules/integration/dedicationCombatEffects';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';

type Ports = Pick<TacticalBoardViewContext,"encounter"|"encounterLevel"|"storedCombatants"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"resolverPending"|"combatants"|"round"|"setScoundrelStepDraft"|"repositionDraft"|"setRepositionDraft"|"setMoveMode"|"focusActionAndReturn"|"pendingReaction"|"pendingHeroReroll"|"setShowAdjudicate"|"setAdjNote"|"turnOwner"|"checkpointBlocked"|"activeCombatant"|"canPay"|"selectedTarget"|"pushLog"|"boardStrikeGeometry"|"spawnFloat"|"spawnVfx"|"spawnImmunityOverlay"|"showResultBanner"|"triggerUnitSlide"|"recordEnemySaveOrPercDeduction"|"applyDamageToCombatant"|"spendActions"|"runChecksWithHeroPoints"|"resolvePreparedAid">;
export function executeLegacyBoardSkill(ports:Ports,
    kind: 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    repositionKey?:string,
    overextend=false,
    choosePerformance=false,
    assuranceSkill?:SkillKey
  ): void {
  const { encounter, encounterLevel, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, setScoundrelStepDraft, repositionDraft, setRepositionDraft, setMoveMode, focusActionAndReturn, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, turnOwner, checkpointBlocked, activeCombatant, canPay, selectedTarget, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid } = ports;
    if(pendingHeroReroll)return;
    if (!activeCombatant || activeCombatant.side !== 'pc' || !canPay(activeCombatant,1)) return;
    if(assuranceSkill&&(!canPay(activeCombatant,1)||cannotAct(activeCombatant)||assuranceResult(activeCombatant,assuranceSkill,activeCombatant.level,activeCombatant.skillRanks?.[assuranceSkill]??0)===undefined))return;
    if(assuranceSkill&&!(kind==='aid'?AID_ASSURANCE_SKILLS.some(s=>s===assuranceSkill):kind==='escape'?['athletics','acrobatics'].includes(assuranceSkill):kind==='demoralize'?assuranceSkill==='intimidation':kind==='feint'?assuranceSkill==='deception':['trip','shove','reposition','grapple','disarm'].includes(kind)&&assuranceSkill==='athletics'))return;

    if(overextend&&(kind!=='feint'||!ownsOverextendingFeint(activeCombatant)))return;
    // Player Core: Feint (Deception) and Disarm (Athletics) are trained-only actions.
    if(!tacticalSkillTrainingAllows(activeCombatant,kind)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:kind.charAt(0).toUpperCase()+kind.slice(1),
        detail:`You must be trained in ${kind==='feint'?'Deception':'Athletics'} to ${kind==='feint'?'Feint':'Disarm'}.`});
      return;
    }

    const restrictions=tacticalRestrictions(activeCombatant,tacticalSkillAction(kind));
    if(restrictions.length){
      pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:restrictions.map(r=>r.reason).join('; ')});
      return;
    }

    // 1. Regrip Weapon (1◆ Interact — clears Disarmed)
    if (kind === 'regrip') {
      if (!hasCondition(activeCombatant, 'Disarmed')) return;
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Disarmed') } : c
        )
      );
      playSfx('click');
      spawnFloat(activeCombatant.x, activeCombatant.y, 'REGRIPPED', 'info');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Interact (Regrip)',
        detail: `${activeCombatant.name} adjusts their grip, clearing the Disarmed (-2) penalty.`,
      });
      return;
    }

    // 2. Take Cover (1◆ — Greater Cover +4 AC if beside cover/wall, or Standard Cover brace)
    if (kind === 'take_cover') {
      spendActions(activeCombatant.id, 1);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const besideCover = dirs.some(([dx, dy]) => {
        const t = tileMap.get(tileKey(activeCombatant.x + dx, activeCombatant.y + dy));
        return t?.terrain === 'cover' || t?.terrain === 'wall';
      });
      setCombatants((prev) =>
        prev.map((c) =>
          c.id === activeCombatant.id
            ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Taking Cover' }) }
            : c
        )
      );
      playSfx('shieldBlock');
      spawnVfx(
        {
          kind: 'shield_ward',
          fromX: activeCombatant.x,
          fromY: activeCombatant.y,
          toX: activeCombatant.x,
          toY: activeCombatant.y,
          color: '#60A5FA',
          secondaryColor: '#DBEAFE',
        },
        720
      );
      spawnFloat(activeCombatant.x, activeCombatant.y, besideCover ? 'TAKE COVER (+4 vs cover)' : 'TAKE COVER (+2)', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Take Cover (1◆)',
        detail: besideCover
          ? 'Takes Cover behind adjacent cover (standard cover becomes greater: +4 circumstance to AC until moving or attacking).'
          : 'Takes Cover with no cover nearby (+2 circumstance to AC until moving or attacking; +4 against ranged attacks while prone).',
      });
      return;
    }

    // 3. Escape (1◆ Attack — Athletics / Acrobatics / Unarmed vs Grappler Athletics DC with MAP!)
    if (kind === 'escape') {
      if (!hasCondition(activeCombatant, 'Grabbed') && !hasCondition(activeCombatant, 'Restrained') && !hasCondition(activeCombatant, 'Immobilized')) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'You are not Grabbed, Restrained, or Immobilized.',
        });
        return;
      }
      if (activeCombatant.escapeLockedThisTurn) {
        pushLog({
          actorName: activeCombatant.name,
          side: 'pc',
          action: 'Escape',
          detail: 'Critical Failure earlier this turn prevents another Escape attempt until your next turn.',
        });
        return;
      }
      const choice=escapeChoices(activeCombatant,combatants,source=>10+resolveCombatSkillCheck(source,'athletics',[]).total+pharyngealJawsBonus(source,activeCombatant))[0];
      if(!choice){pushLog({actorName:activeCombatant.name,side:'pc',action:'Escape',detail:'No source-backed Escape DC; adjudication required.'});return;}
      const escapeDc=choice.dc;

      const ath = resolveCombatSkillCheck(activeCombatant,'athletics',[],'escape').total;
      const acr = resolveCombatSkillCheck(activeCombatant,'acrobatics',[],'escape').total;
      const bestBase = Math.max(ath, acr);
      const escapeSkill=assuranceSkill??(ath>=acr?'athletics':'acrobatics');
      const skillName = escapeSkill==='athletics' ? 'Athletics' : 'Acrobatics';
      const fixed=assuranceSkill?resolveSkillAssurance(activeCombatant,assuranceSkill,escapeDc):undefined;
      if(assuranceSkill&&!fixed)return;
      // Escape has the attack trait: the normal multiple attack penalty (-5/-10) applies.
      const mapPen = computeMAP(activeCombatant.attacksThisTurn, []);
      const mod = bestBase + mapPen;

      spendActions(activeCombatant.id, 1, 1);
      const escapee = activeCombatant;
      const escapeDegreeOf = (n: number) =>
        inheritedActionCheckDegree(escapee,'escape',escapeSkill,fixed?.degree??evaluateDegreeOfSuccess(n,n + mod,escapeDc)).degree;
      if(fixed)finishEscape(10);
      else runChecksWithHeroPoints([{pc:escapee,luckContext:{kind:'skill',skill:escapeSkill},label:'Escape',dc:escapeDc,nat:rollD20(),totalOf:n=>n+mod,degreeOf:escapeDegreeOf,apply:finishEscape}]);
      function finishEscape(nat:number){
      const activeCombatant = escapee;
      const total = fixed?.total??nat + mod;
      const deg = escapeDegreeOf(nat);
      const rollDetail=fixed?'Assurance '+total:`rolled ${total} (d20=${nat} ${formatMod(mod)}${mapPen ? `, MAP ${mapPen}` : ''})`;
      const succeeded = deg === 'success' || deg === 'criticalSuccess';
      playSfx(succeeded ? 'heal' : 'miss');

      setCombatants(prev=>reconcileReachBoundConditions(prev.map(c=>c.id===activeCombatant.id?settleEscapeConditions(c,choice.condition,deg):c)));
      spawnFloat(activeCombatant.x,activeCombatant.y,succeeded?(deg==='criticalSuccess'?'ESCAPED!':'BROKE FREE'):deg==='criticalFailure'?'PINNED!':'STILL HELD',succeeded?'heal':'miss');

      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Escape',
        headline: succeeded ? `${activeCombatant.name} Escaped!` : 'Escape Failed',
        highlightValue: succeeded ? 'FREE' : `Roll ${total}`,
        detail: `${skillName} ${rollDetail} → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' (Cannot Escape again this turn!)' : ''
        }.`,
        tone: succeeded ? 'buff' : 'miss',
        degree: deg,
      });
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Escape (1◆)',
        detail: `${skillName} ${rollDetail} → ${degreeLabel(deg)}${
          deg === 'criticalFailure' ? ' — locked out of Escape for the rest of this turn!' : '.'
        }`,
        degree: deg,
      });
      }
      return;
    }

    // 4. Aid (RAW): spend 1 action preparing to help an ally; your reaction rolls DC 15 when they attempt the check.
    if (kind === 'aid') {
      const chosenAlly =
        selectedTarget && selectedTarget.side === 'pc' && selectedTarget.id !== activeCombatant.id && !selectedTarget.defeated && !hasCondition(selectedTarget,'Dying')
          ? selectedTarget
          : assuranceSkill?undefined:combatants
              .filter((c) => c.side === 'pc' && c.id !== activeCombatant.id && !c.defeated && !hasCondition(c, 'Dying'))
              .sort(
                (a, b) =>
                  creatureDistanceFt(activeCombatant,a) -
                  creatureDistanceFt(activeCombatant,b)
              )[0];
      if (!chosenAlly) {
        pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Aid', detail: 'No standing ally available to Aid.' });
        return;
      }
      spendActions(activeCombatant.id, 1);
      setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, preparedAidForId: chosenAlly.id, preparedAidAssuranceSkill:assuranceSkill } : c)));
      spawnFloat(chosenAlly.x, chosenAlly.y, 'AID READY', 'condition');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Prepare to Aid (1◆)',
        detail: assuranceSkill?`Ready to Aid ${chosenAlly.name}'s next supported ${assuranceSkill} check with Assurance vs DC 15.`:`Ready to help ${chosenAlly.name}. When ${chosenAlly.name} next Strikes or attempts a maneuver, ${activeCombatant.name} uses their reaction to roll vs DC 15 (+1, crit +2/+3/+4, crit fail -1).`,
      });
      return;
    }

    // Enemy-targeted maneuvers: Demoralize, Trip, Shove, Grapple, Disarm, Feint
    const target = selectedTarget && (selectedTarget.side==='enemy'||kind==='reposition'&&selectedTarget.id!==activeCombatant.id) && !selectedTarget.defeated ? selectedTarget : null;
    if (!target) return;

    if(kind==='demoralize'&&!canDemoralizeWhileRaging(activeCombatant)){
      pushLog({actorName:activeCombatant.name,side:'pc',action:'Demoralize',detail:'Rage prevents this concentrate action without Raging Intimidation.'});
      return;
    }

    // PF2e RAW: Demoralize 10-minute per-target temporary immunity!
    if (kind === 'demoralize' && activeCombatant.demoralizedTargetIds?.includes(target.id)) {
      spawnImmunityOverlay(target);
      spawnFloat(target.x, target.y, 'IMMUNE', 'miss');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: 'Demoralize',
        detail: `${target.name} is temporarily immune to ${activeCombatant.name}’s Demoralize for 10 minutes.`,
      });
      showResultBanner({
        actorName: activeCombatant.name,
        actionName: 'Demoralize',
        headline: `${target.name} Immune to Demoralize`,
        detail: 'Per PF2e rules, a creature is temporarily immune to your Demoralize for 10 minutes after an attempt.',
        tone: 'info',
      });
      return;
    }

    // Weapon maneuver trait synergy (Trip / Shove / Grapple / Disarm) -> reach + Agile MAP!
    const maneuverTraitName =
      kind === 'trip' ? 'trip' : kind === 'shove' ? 'shove' : kind==='reposition'?'reposition':kind === 'grapple' ? 'grapple' : kind === 'disarm' ? 'disarm' : '';
    const traitWeapon = maneuverTraitName
      ? activeCombatant.weapons.find(
          (w) => !w.isRanged && weaponReady(activeCombatant,w)&&w.traits.some((t) => t.trim().toLowerCase()===maneuverTraitName)
        )
      : undefined;

    const distFt = creatureDistanceFt(activeCombatant,target);
    const maneuverReachFt = meleeReachFt(activeCombatant,traitWeapon);
    const maxSkillDistFt = kind === 'demoralize' ? 30 : maneuverReachFt;
    if (kind === 'demoralize' ? distFt > maxSkillDistFt : !withinCreatureReach(activeCombatant,target,maxSkillDistFt)) {
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: kind.charAt(0).toUpperCase() + kind.slice(1),
        detail: `${target.name} is too far away (${distFt} ft vs ${maxSkillDistFt} ft max).`,
      });
      return;
    }

    const isAttackManeuver = kind === 'trip' || kind === 'shove' || kind==='reposition' || kind === 'grapple' || kind === 'disarm';
    if(isAttackManeuver&&activeCombatant.finisherUsed)return;
    if(isAttackManeuver){
      const titan=activeCombatant.feats?.some(f=>f.name.toLowerCase()==='titan wrestler');
      const maxDifference=titan?((activeCombatant.skillRanks?.athletics??0)>=8?3:2):1;
      if(creatureSizeRank(target.size)-creatureSizeRank(activeCombatant.size)>maxDifference){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:'Target is too large for this maneuver.'});return;}
      if(checkCreatureLine(activeCombatant,target,tileMap).blocked)return;
    }
    const holdingTarget=target.conditions.some(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===activeCombatant.id);
    if(isAttackManeuver&&!traitWeapon&&availableHands(activeCombatant)<1&&!(kind==='reposition'&&holdingTarget)){pushLog({actorName:activeCombatant.name,side:'pc',action:kind,detail:'Requires a free hand or a weapon with the matching maneuver trait.'});return;}
    let repositionPath:ReturnType<typeof repositionOptions>[number]|undefined;
    if(kind==='reposition'){
      if(!canPay(activeCombatant,1)||checkpointBlocked||pendingReaction||resolverPending||pilotBusyRef.current)return;
      if(!repositionKey){setRepositionDraft({actorId:activeCombatant.id,targetId:target.id,assuranceSkill});setMoveMode('none');return;}
      if(repositionDraft?.actorId!==activeCombatant.id||repositionDraft.targetId!==target.id||repositionDraft.assuranceSkill!==assuranceSkill)return;
      repositionPath=repositionOptions(activeCombatant,target,maneuverReachFt,10,combatants,encounter,tileMap).find(p=>tileKey(p.x,p.y)===repositionKey);
      if(!repositionPath)return;
      setRepositionDraft(null);
    }
    const isFlurryTarget =
      activeCombatant.rangerEdge === 'flurry' && activeCombatant.huntedPreyId === target.id;
    const mapPenalty = isAttackManeuver
      ? computeMAP(activeCombatant.attacksThisTurn, traitWeapon?.traits ?? [], isFlurryTarget)
      : 0;
    const ordinarySkill: SkillKey = kind === 'demoralize' ? 'intimidation' : kind === 'feint' ? 'deception' : 'athletics';
    const maneuverSkill=bardSkillForAction(activeCombatant,kind,ordinarySkill,choosePerformance);
    const aidRes = assuranceSkill?{value:0,aiderName:undefined}:resolvePreparedAid(activeCombatant, maneuverSkill);
    const aidCircBonus = aidRes.value;
    // Demoralize without a shared language: -4 circumstance penalty (RAW).
    const noSharedLanguage =
      !demoralizeHasIntimidatingGlare(activeCombatant)&&kind === 'demoralize' && Array.isArray(target.languages) && target.languages.length > 0 &&
      !target.languages.some((l) => (activeCombatant.languages ?? ['Common']).map((x) => x.toLowerCase()).includes(l.toLowerCase()));
    // A creature already Disarmed (weakened grip) is easier to Disarm again: +2 circumstance.
    const disarmBonus = kind === 'disarm' && getConditionValue(target, 'Disarmed') === 1 ? 2 : 0;

    spendActions(activeCombatant.id, 1, isAttackManeuver ? 1 : 0);

    // Consume Aided bonus & track Demoralize immunity
    setCombatants((prev) =>
      prev.map((c) => {
        if (c.id !== activeCombatant.id) return c;
        return {
          ...c,
          ...(isAttackManeuver?consumeFeintAttackEffects(c,target.id,false):c),
          // Using an attack or manipulate action ends Take Cover's benefit only when attacking.
          conditions: isAttackManeuver ? removeCondition(c.conditions, 'Taking Cover') : c.conditions,
          demoralizedTargetIds:
            kind === 'demoralize'
              ? Array.from(new Set([...(c.demoralizedTargetIds ?? []), target.id]))
              : c.demoralizedTargetIds,
        };
      })
    );

    const skillMap = {
      demoralize: { dc: 10 + getEffectiveSave(target, 'will'), stat: 'will' as const, label: maneuverSkill==='performance'?'Demoralize (Performance)':'Demoralize' },
      trip: { dc: maneuverDefenseDC(target,'reflex','trip'), stat: 'reflex' as const, label: 'Trip' },
      shove: { dc: maneuverDefenseDC(target,'fortitude','shove'), stat: 'fortitude' as const, label: 'Shove' },
      reposition:{dc:maneuverDefenseDC(target,'fortitude','reposition'),stat:'fortitude' as const,label:'Reposition'},
      grapple: { dc: resolveAthleticsDefenseDC(target,'fortitude'), stat: 'fortitude' as const, label: 'Grapple' },
      disarm: { dc: resolveAthleticsDefenseDC(target,'reflex'), stat: 'reflex' as const, label: 'Disarm' },
      feint: { dc: resolveCombatPerceptionDC(target,activeCombatant.id).dc, stat: 'perception' as const, label: overextend?'Overextending Feint':'Feint' },
    }[kind];

    const bravado=swashbucklerBravado(activeCombatant,kind);
    const skillStratagem=!assuranceSkill&&activeSkillStratagem(activeCombatant,target.id)&&['demoralize','feint'].includes(kind);
    const weaponItem= maneuverWeaponItemModifier(traitWeapon,kind);
    const fixed=assuranceSkill?resolveSkillAssurance(activeCombatant,maneuverSkill,skillMap.dc):undefined;
    const effectiveMod = fixed?0:resolveTargetedCombatSkillCheck(activeCombatant,maneuverSkill,target,kind,[
      ...(weaponItem?[weaponItem]:[]),
      {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
      {source:'language',type:'circumstance',value:noSharedLanguage?-4:0},
      {source:'aid',type:'circumstance',value:aidCircBonus},
      {source:'stylish',type:'circumstance',value:bravado?stylishCombatantBonus(activeCombatant,stylishBonus):0},
      {source:'Outwit',type:'circumstance',value:outwitSkillBonus(activeCombatant,target.id,maneuverSkill)},
      ...(isAttackManeuver?monsterHunterCandidates(activeCombatant,'Monster Hunter',target.id):[]),
      {source:'skill-stratagem',type:'circumstance',value:skillStratagem?1:0},
      {source:'disarm-grip',type:'circumstance',value:disarmBonus},
      {source:'guidance',type:'status',value:guidanceBonus(activeCombatant.conditions)},
    ]).total;
    if(!fixed)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:isAttackManeuver?consumeMonsterHunterReward(consumeGuidance(c.conditions),'Monster Hunter',target.id):consumeGuidance(c.conditions)}:c));
    // Hero Point: a failed maneuver can be rerolled before its outcome is applied.
    const maneuverActor = activeCombatant;
    if(fixed)finishManeuver(10);
    else runChecksWithHeroPoints([{
      pc: maneuverActor,
      luckContext:{kind:'skill',skill:maneuverSkill},
      label: `${skillMap.label} vs ${target.name}`,
      dc: skillMap.dc,
      nat: rollD20(),
      totalOf: (n) => n + effectiveMod,
      degreeOf: (n) => evaluateDegreeOfSuccess(n, n + effectiveMod, skillMap.dc),
      apply: (n) => finishManeuver(n),
    }]);
    function finishManeuver(nat: number) {
    if (!activeCombatant || !target || !skillMap) return;
    const total = fixed?.total??nat + effectiveMod;
    const deg = fixed?.degree??evaluateDegreeOfSuccess(nat, total, skillMap.dc);
    if(bravado||skillStratagem)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:bravado?panacheAfterBravado(c.conditions,deg,c.id):c.conditions,devisedRoll:skillStratagem?null:c.devisedRoll}:c));
    const statDeducedNote = fixed?'':recordEnemySaveOrPercDeduction(target, skillMap.stat, nat, total, deg, skillMap.dc);
    const succeeded = deg === 'success' || deg === 'criticalSuccess';
    playSfx(succeeded ? 'hit' : 'miss');
    focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: target.x, y: target.y }], 880);

    spawnVfx(
      {
        kind: kind === 'demoralize' || kind === 'feint' ? 'debuff_pulse' : 'shockwave',
        fromX: activeCombatant.x,
        fromY: activeCombatant.y,
        toX: target.x,
        toY: target.y,
        color: succeeded ? (kind === 'demoralize' || kind === 'feint' ? '#C084FC' : '#F5C563') : '#94A3B8',
      },
      740
    );

    let extraNote = '';
    let appliedLabel = '';
    if (succeeded) {
      if (kind === 'demoralize') {
        const val = deg === 'criticalSuccess' ? 2 : 1;
        appliedLabel = `FRIGHTENED ${val}`;
        const origin={sourceId:activeCombatant.id,applicationId:'legacy:maneuver:'+(++pilotSequence.current)};
        setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:'Frightened',value:val}],origin));
      } else if (kind === 'trip') {
        appliedLabel = 'PRONE';
        const origin={sourceId:activeCombatant.id,applicationId:'legacy:maneuver:'+(++pilotSequence.current)};
        setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:'Prone'}],origin));
        if (deg === 'criticalSuccess') {
          const tripDmg = rollDie(6);
          applyDamageToCombatant(target.id, tripDmg, 'bludgeoning', false, 'Trip');
          extraNote = ` Critical Trip dealt ${tripDmg} bludgeoning damage!`;
        }
      } else if(kind==='reposition'&&repositionPath){
        const dest=repositionResult(repositionPath,deg==='criticalSuccess');
        const forceCheck={total,natural:fixed?10:nat};
        const permission=forcedMovementPermission(combatants,target,forceCheck);
        if(permission.status==='manual'){setAdjNote('Reposition: '+permission.reason);setShowAdjudicate(true);extraNote=' GM adjudication: '+permission.reason;}
        else if(permission.status==='blocked')extraNote=' '+permission.reason;
        else if(dest){triggerUnitSlide([target.id],target.x,target.y,dest.x,dest.y,target.side);setCombatants(prev=>settleRepositionPath(prev,activeCombatant.id,target.id,maneuverReachFt,repositionPath!,deg==='criticalSuccess',encounter,tileMap,forceCheck));appliedLabel='REPOSITIONED '+dest.cost+'FT';extraNote=' Moved to ('+dest.x+', '+dest.y+').';}
      } else if (kind === 'shove') {
        const displacement={direction:'away' as const,feet:deg==='criticalSuccess'?10:5};
        const preview=settleRadialForcedMovement(combatants,activeCombatant.id,target.id,displacement,encounter,tileMap,{stopAtGroundConsequence:true,forceCheck:{total,natural:fixed?10:nat}});
        const dest=preview.state.find(c=>c.id===target.id);
        if(preview.status==='manual'){
          extraNote=' GM adjudication: '+preview.reason;
          setAdjNote('Shove: '+preview.reason);setShowAdjudicate(true);
        } else if(preview.status==='moved'&&dest){
          const destX=dest.x,destY=dest.y,nz=dest.zFt,prevZ=target.zFt;
          triggerUnitSlide([target.id],target.x,target.y,destX,destY,target.side);
          setCombatants(prev=>settleRadialForcedMovement(prev,activeCombatant.id,target.id,displacement,encounter,tileMap,{stopAtGroundConsequence:true,forceCheck:{total,natural:fixed?10:nat}}).state);
          appliedLabel = `SHOVED ${preview.distanceFt}FT`;
          extraNote = ` Pushed back to (${destX}, ${destY})!`;

          // Check Shove into Elevation Drop or Hazard!
          const dropFt = prevZ - nz;
          if (dropFt >= 5) {
            const fallDmg = ancestryFallingDamage(target,dropFt);
            if (fallDmg > 0) {
              applyDamageToCombatant(target.id,fallDmg,'bludgeoning',false,'Shove Fall',{falling:true});
              extraNote += ` Dropped ${dropFt} ft (${fallDmg} raw falling damage).`;
            }
          }
          const beforeEntry=preview.path&&preview.path.length>1?preview.path[preview.path.length-2]:target;
          for(const {tile:destTile} of boardStrikeGeometry().movementConsequences?.hazardsDisabled?[]:enteredHazardTiles(target,beforeEntry,dest,tileMap)){
            // Unstatted hazard tiles use a simple hazard of the encounter's level: level-based DC (GM Core).
            const hazDc = destTile.hazardDC ?? getLevelDC(encounterLevel);
            const hazRoll = rollD20();
            const hazDeg = evaluateDegreeOfSuccess(hazRoll, hazRoll + getEffectiveSave(target, 'reflex',{trap:destTile.hazardKind==='trap'}), hazDc);
            const rawHaz = rollFormula(destTile.hazardDamage ?? '1d8').total;
            const hazDmg = hazDeg === 'criticalSuccess' ? 0 : hazDeg === 'success' ? Math.floor(rawHaz / 2) : hazDeg === 'criticalFailure' ? rawHaz * 2 : rawHaz;
            if (hazDmg > 0) {
              applyDamageToCombatant(target.id, hazDmg, 'force', hazDeg === 'criticalFailure', destTile.label ?? 'Hazard');
              extraNote += ` Triggered ${destTile.label ?? 'Hazard'} (${hazDmg} dmg)!`;
            }
          }
        } else {
          extraNote = ' Blocked from moving further back.';
        }
      } else if (kind === 'grapple') {
        const cond: ConditionName = deg === 'criticalSuccess' ? 'Restrained' : 'Grabbed';
        appliedLabel = cond.toUpperCase();
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === target.id
              ? {
                  ...c,
                  // Exact source and reach of the holding application.
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: cond,
                    holdingReachFt:maneuverReachFt,
                    durationRounds: 2,
                    expiresOnId: activeCombatant.id,
                    expiresAt: 'end',
                    sourceId: activeCombatant.id,
                  }),
                }
              : c
          )
        );
      } else if (kind === 'disarm') {
        appliedLabel = deg === 'criticalSuccess' ? 'WEAPON DROPPED' : 'DISARMED (-2)';
        setCombatants((prev) =>
          prev.map((c) => {
            if (c.id !== target.id) return c;
            const withoutOld = removeCondition(c.conditions, 'Disarmed');
            return {
              ...c,
              conditions: addOrUpdateCondition(
                withoutOld,
                deg === 'criticalSuccess'
                  ? { name: 'Disarmed', value: 2 }
                  : { name: 'Disarmed', value: 1, durationRounds: 1, expiresOnId: target.id, expiresAt: 'start' }
              ),
            };
          })
        );
        extraNote =
          deg === 'criticalSuccess'
            ? ' The weapon falls to the ground (it must be picked up with an Interact before it can Strike again).'
            : ' Weakened grip: -2 circumstance to attacks with that weapon until the start of its turn (and +2 to further Disarms).'
      } else if (kind === 'feint') {
        if(overextend){
          appliedLabel='OVEREXTENDED';
          setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordOverextendingFeint(c,target.id,deg):c));
          extraNote=deg==='criticalSuccess'?' -2 circumstance to all attacks against you until the end of the target’s next turn.':' -2 circumstance to the target’s next attack against you before the end of its next turn.';
        }else{
        appliedLabel = 'OFF-GUARD';
        // Scoundrel uses the same owner/target duration engine as other
        // scoped class effects, rather than a global Off-Guard condition.
        if(recordScoundrelFeint(activeCombatant,target.id,deg)!==activeCombatant){
          setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordScoundrelFeint(c,target.id,deg):c.id===target.id?applyDistractingFeint(activeCombatant,c,deg):c));
          extraNote=deg==='criticalSuccess'?' Off-guard against all melee attacks until the end of your next turn.':' Off-guard against your melee attacks until the end of your next turn.';
        } else {
          setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordBasicFeint(c,target.id,deg):c));
          extraNote=deg==='criticalSuccess'?' Off-guard against your melee attacks until the end of your next turn.':' Off-guard against your next melee attack against this target this turn.';
        }
        }
      }
      if (appliedLabel) spawnFloat(target.x, target.y, appliedLabel, 'condition');
    } else if (deg === 'criticalFailure') {
      // PF2e Remastered RAW Critical Failure penalties!
      if(kind==='reposition'){
        const choice=repositionOptions(target,activeCombatant,meleeReachFt(target),5,combatants,encounter,tileMap)[0];
        if(choice&&forcedMovementPermission(combatants,activeCombatant).status==='allowed'){triggerUnitSlide([activeCombatant.id],activeCombatant.x,activeCombatant.y,choice.x,choice.y,activeCombatant.side);setCombatants(prev=>settleRepositionPath(prev,target.id,activeCombatant.id,meleeReachFt(target),choice,false,encounter,tileMap));extraNote=' Target repositions you 5 ft.';}
        else if(choice){setAdjNote('Counter-reposition requires a force check or adjudication.');setShowAdjudicate(true);extraNote=' Counter-reposition requires adjudication.';}
        else extraNote=' Target has no legal counter-reposition.';
      } else if (kind === 'trip' || kind === 'shove') {
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Prone' }) } : c))
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'FELL PRONE!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} loses balance and falls Prone!`;
      } else if (kind === 'grapple') {
        // The target can grab you (or knock you prone); the app has it grab you until the end of its next turn.
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Grabbed',
                    durationRounds: 1,
                    expiresOnId: target.id,
                    expiresAt: 'end',
                    sourceId: target.id,
                  }),
                }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'GRABBED!', 'miss');
        extraNote = ` Critical Failure: ${target.name} turns the hold around and grabs ${activeCombatant.name}!`;
      } else if (kind === 'disarm') {
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Off-Guard', durationRounds: 1, expiresAt: 'start' }) }
              : c
          )
        );
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} overextends and is off-guard until the start of their next turn!`;
      } else if (kind === 'feint') {
        setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?recordBasicFeint(c,target.id,deg):c));
        spawnFloat(activeCombatant.x, activeCombatant.y, 'OFF-GUARD!', 'miss');
        extraNote = ` Critical Failure: ${activeCombatant.name} is off-guard against ${target.name}'s melee attacks until the end of their next turn!`;
      } else {
        spawnFloat(target.x, target.y, 'RESISTED', 'miss');
      }
    } else {
      spawnFloat(target.x, target.y, 'RESISTED', 'miss');
    }

    if(kind==='feint'&&(!overextend||!succeeded)&&scoundrelCanStepAfterFeint(activeCombatant)&&turnOwner?.id===activeCombatant.id&&scoundrelStepOptions(storedCombatants,activeCombatant.id,boardStrikeGeometry()).length){
      setMoveMode('none');
      setScoundrelStepDraft({actorId:activeCombatant.id,round,x:activeCombatant.x,y:activeCombatant.y});
    }
    const modNotes: string[] = [];
    if (mapPenalty !== 0) modNotes.push(`MAP ${mapPenalty}`);
    if (traitWeapon) modNotes.push(traitWeapon.name);
    if (aidCircBonus !== 0) modNotes.push(`${aidCircBonus > 0 ? '+' : ''}${aidCircBonus} Aid (${aidRes.aiderName})`);
    if (noSharedLanguage) modNotes.push('-4 no shared language');
    const modDetail = modNotes.length > 0 ? `, ${modNotes.join(', ')}` : '';
    const rollDetail=fixed?`Assurance ${total}`:`Rolled ${total} (d20=${nat} ${formatMod(effectiveMod)}${modDetail})`;

    showResultBanner({
      actorName: activeCombatant.name,
      actionName: skillMap.label,
      headline: succeeded ? `${skillMap.label} Succeeded on ${target.name}` : `${skillMap.label} ${deg === 'criticalFailure' ? 'Critically Failed!' : 'Failed'}`,
      highlightValue: appliedLabel || `Roll ${total}`,
      detail: `${rollDetail} → ${degreeLabel(deg)}.${extraNote}${statDeducedNote}`,
      tone: succeeded ? 'debuff' : 'miss',
      degree: deg,
    });
    pushLog({
      actorName: activeCombatant.name,
      side: 'pc',
      action: skillMap.label,
      detail: `${rollDetail} → ${degreeLabel(deg)} on ${target.name}.${extraNote}${statDeducedNote}`,
      degree: deg,
    });
    }
}
