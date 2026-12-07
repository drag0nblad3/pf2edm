import {settleCombatConditionGrants,applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {reconcileReachBoundConditions} from '../lib/rules/combat/conditionState';
import {heldImplementBonus} from '../lib/rules/integration/thaumaturge';
import {planRetch,escapeChoices,settleEscapeConditions} from '../lib/rules/integration/conditionRecoveryActions';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { createBoardCheckActions, AID_ASSURANCE_SKILLS, type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { isBoardWallTile, applyLegacyMovementPlacement, settleRadialForcedMovement, forcedMovementPermission } from '../lib/rules/combat/legacyBoardMovement';
import { buildAreaWaveCells, cellsForCombatant, computeVfxDurationMs, countFormulaDice, countSpellDice, defenseOverlayItemsFromEventData, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType, type DefenseOverlayItem } from '../lib/rules/combat/attackVfx';
import { weaponGripTraits, canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare, recordedDragonRageType, spiritRageGhostTouch, elementalRageChoices, canSecondWind, recordSuperstitionWitness } from '../lib/playerRules';
import {monsterHunterCandidates,consumeMonsterHunterReward,canTellMonsterHunter,alreadyGrantedMonsterHunter} from '../lib/rules/integration/monsterHunter';
import { pairedActivityIssues,type PairedActivityId } from '../lib/rules/integration/pairedActivities';
import { pairedActivityRequest,equipmentRequest } from '../lib/rules/integration/basicCombatActions';
import {ACTIVATE_DEFENSES,clockworkDefenseRequest} from '../lib/rules/integration/clockworkSoldier';
import {bosunCommandRequest} from '../lib/rules/integration/bosunCommand';
import {PACK_SEEK,packSeekRequest} from '../lib/rules/integration/packAnimalSeek';
import {MIST_CONSTRICT,WOLF_WORRY,mistConstrictRequest,wolfWorryRequest} from '../lib/rules/integration/monsterConstrict';
import {MORAY_PHARYNGEAL_JAWS,morayJawsRequest} from '../lib/rules/integration/morayJaws';
import {MONSTER_GRAB,monsterGrabRequest,pharyngealJawsBonus} from '../lib/rules/integration/monsterGrab';
import {WOLF_KNOCKDOWN,reviewedWolfJaws,wolfKnockdownRequest} from '../lib/rules/integration/packAnimals';
import {ASTRAL_POUNCE,astralPounceRequest} from '../lib/rules/integration/astralPounce';
import {ASTRAL_BLINK,astralBlinkRequest} from '../lib/rules/integration/astralBlink';
import {heftCrateRequest} from '../lib/rules/integration/dockhandHeftCrate';
import {GUARD_CROSSBOW_ID,GUARD_RELOAD,guardReloadRequest} from '../lib/rules/integration/guardWeapons';
import {isPublishedReloadWeaponId,publishedReloadRequest} from '../lib/rules/integration/publishedReloadStock';
import {isReviewedThrownWeaponId,dockhandBottleDrawRequest} from '../lib/rules/integration/dockhandBottle';
import {dockhandSwigRequest} from '../lib/rules/integration/dockhandSwig';
import {combatLightsForState,wispFeedRequest,wispGoDarkRequest,isReviewedWispShock} from '../lib/rules/integration/wispAbilities';
import { enemyAbilityIssue, spendEnemyAbility, enemyMendingTargets } from '../lib/rules/combat/enemyAbilityLimits';
import { followupAbility } from '../lib/monsterRules';
import { planCombatActionDebit, applyCombatActionDebit } from '../lib/rules/integration/combatActionDebit';
import {recordBasicFeint,consumeFeintAttackEffects,ownsOverextendingFeint,recordOverextendingFeint,consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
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
import type { DamagePacket, DamageComponent, DefensiveReactionChoice } from '../types/pf2e';
import { basicDamage, vitalSpellMode,vitalSpellDice,panicTheDeadConditions,rollSpellDamagePackets,scaleSpellAttackPackets,addSpellStatusDamage,sorcerousPotency } from '../lib/spellEffects';
import { effectiveSpellRank,resolveSpellAttackRoll,resolveSpellSave,resolveSpellDC,applySpellIncapacitation } from '../lib/rules/integration/spellChecks';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,settleSpellOutcomeConditions} from '../lib/rules/integration/spellSaveOutcomes';
import {validateSpellImmunity,isImmuneToSpell,applySpellSaveImmunity} from '../lib/rules/integration/spellImmunity';
import {spellActionTraits,rollSpellDisruption,spellEffectImmunity,spellCastingIssue} from '../lib/rules/integration/spellDisruption';
import { loremasterEtudeOptions, counterPerformanceModes, planCounterPerformance, betterCounterResult, type CounterPerformanceResult } from '../lib/rules/integration/bardReactions';
import {explicitConditionImmunity} from '../lib/rules/integration/creatureImmunity';
import {planMonsterSpellTargets} from '../lib/rules/integration/monsterSpellTargeting';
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

type Ports = Pick<TacticalBoardViewContext,"encounter"|"restored"|"storedCombatants"|"tileMap"|"setCombatants"|"pilotSequence"|"pilotBusyRef"|"resolverPending"|"combatants"|"round"|"moveMode"|"lightSources"|"darknessZones"|"focusActionAndReturn"|"enemyStepDelayRef"|"pendingReaction"|"pendingHeroReroll"|"setShowAdjudicate"|"setAdjNote"|"battleOutcome"|"checkpointBlocked"|"activeCombatant"|"pushLog"|"canStand"|"stand"|"boardStrikeGeometry"|"dispatchBoardTransaction"|"dispatchGroundMove"|"spawnFloat"|"spawnVfx"|"spawnSaveOverlay"|"spawnImmunityOverlay"|"showResultBanner"|"triggerUnitSlide"|"applyDamageToCombatant"|"healCombatant"|"spendActions"|"triggerReactiveStrikes"|"runCounterSaveBatch"|"executeStrike"|"retch"|"handleEndTurn">;
export function executeLegacyEnemyTurn(ports:Ports): void|(()=>void) {
  const { encounter, restored, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, moveMode, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, dispatchGroundMove, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, applyDamageToCombatant, healCombatant, spendActions, triggerReactiveStrikes, runCounterSaveBatch, executeStrike, retch, handleEndTurn } = ports;
    if (checkpointBlocked || battleOutcome !== 'active' || pendingReaction || pendingHeroReroll || resolverPending || pilotBusyRef.current) return;
    if (!activeCombatant || activeCombatant.side !== 'enemy' || activeCombatant.defeated) return;

    const delayMs = enemyStepDelayRef.current;
    enemyStepDelayRef.current = 620;

    const timer = setTimeout(() => {
      if(activeCombatant.conditions.some(c=>c.name==='Sickened'&&c.spellDC)&&retch(activeCombatant))return;
      const decision = decideEnemyAction(activeCombatant, combatants, encounter, tileMap,round,lightSources,darknessZones,boardStrikeGeometry());
      if (decision.type === 'end') {
        handleEndTurn();
        return;
      }
      if(decision.type==='stand'){
        if(canStand)stand();
        else handleEndTurn();
        return;
      }
      if (decision.type === 'regrip') {
        spendActions(activeCombatant.id, 1);
        // Interact is a manipulate action: grabbed creatures need a DC 5 flat check.
        if (hasCondition(activeCombatant, 'Grabbed')) {
          const flat = rollD20();
          if (flat < 5) {
            pushLog({ actorName: activeCombatant.name, side: 'enemy', action: 'Interact (Pick Up)', detail: `Grabbed: flat check ${flat} vs DC 5 failed.` });
            return;
          }
        }
        setCombatants((prev) =>
          prev.map((c) => (c.id === activeCombatant.id ? { ...c, conditions: removeCondition(c.conditions, 'Disarmed') } : c))
        );
        playSfx('click');
        spawnFloat(activeCombatant.x, activeCombatant.y, 'PICKS UP WEAPON', 'info');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Interact (Pick Up)',
          detail: 'Spent 1◆ to pick its dropped weapon back up from its space.',
        });
        return;
      }
      if (decision.type === 'escape') {
        const choice=escapeChoices(activeCombatant,combatants,source=>10+resolveCombatSkillCheck(source,'athletics',[]).total+pharyngealJawsBonus(source,activeCombatant))[0];
        if(!choice){pushLog({actorName:activeCombatant.name,side:'enemy',action:'Escape',detail:'No source-backed Escape DC; adjudication required.'});handleEndTurn();return;}
        const escapeDc=choice.dc;
        const mapPen=computeMAP(activeCombatant.attacksThisTurn,[]);
        const bestMod=Math.max(resolveCombatSkillCheck(activeCombatant,'athletics',[],'escape').total,resolveCombatSkillCheck(activeCombatant,'acrobatics',[],'escape').total)+mapPen;
        spendActions(activeCombatant.id, 1, 1);
        const nat = rollD20();
        const total = nat + bestMod;
        const deg = evaluateDegreeOfSuccess(nat, total, escapeDc);
        const freed = deg === 'success' || deg === 'criticalSuccess';
        playSfx(freed ? 'hit' : 'miss');
        setCombatants(prev=>reconcileReachBoundConditions(prev.map(c=>c.id===activeCombatant.id?settleEscapeConditions(c,choice.condition,deg):c)));
        spawnFloat(activeCombatant.x,activeCombatant.y,freed?'ESCAPED':'STILL HELD',freed?'condition':'miss');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: 'Escape (1◆)',
          detail: `Rolled ${total} vs Athletics DC ${escapeDc} → ${degreeLabel(deg)}.`,
          degree: deg,
        });
        return;
      }
      if((decision.type==='stow'||decision.type==='draw')&&decision.weapon){
        if(!dispatchBoardTransaction(equipmentRequest('board:equipment:'+(++pilotSequence.current),activeCombatant.id,decision.type==='stow'?'basic:stow':'basic:draw',{kind:'weapon',weaponId:decision.weapon.id}),boardStrikeGeometry()))handleEndTurn();return;
      }
      if (decision.type === 'reload' && decision.weapon) {
        if(isPublishedReloadWeaponId(decision.weapon.id)){const request=publishedReloadRequest('board:finite-reload:'+(++pilotSequence.current),activeCombatant,decision.weapon.id);if(!request||!dispatchBoardTransaction(request,boardStrikeGeometry()))handleEndTurn();return;}
        if(decision.weapon.id===GUARD_CROSSBOW_ID){if(!dispatchBoardTransaction(guardReloadRequest('board:guard-reload:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry()))handleEndTurn();return;}
        const reloadCost = Math.max(1, decision.weapon.reload);
        spendActions(activeCombatant.id, reloadCost);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === activeCombatant.id
              ? {
                  ...c,
                  weapons: c.weapons.map((w) => (w.id === decision.weapon!.id ? { ...w, loaded: true } : w)),
                }
              : c
          )
        );
        playSfx('click');
        spawnFloat(activeCombatant.x, activeCombatant.y, 'RELOAD', 'info');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: `Reload (${reloadCost}◆)`,
          detail: `Reloaded ${decision.weapon.name}.`,
        });
        return;
      }
      if(decision.type==='fly'&&decision.destX!==undefined&&decision.destY!==undefined){
        // Never downgrade a reviewed Fly request to a legacy Stride.
        if(!dispatchGroundMove(activeCombatant,'fly',decision.destX,decision.destY))handleEndTurn();
        return;
      }
      if (decision.type === 'move' && decision.destX !== undefined && decision.destY !== undefined) {
        if(dispatchGroundMove(activeCombatant,decision.moveMode??'stride',decision.destX,decision.destY))return;
        const route=computeReachableCells(activeCombatant,encounter,tileMap,combatants,decision.moveMode??'stride').get(tileKey(decision.destX,decision.destY));
        if(!route){handleEndTurn();return;}
        const nz = getTileElevationFt(decision.destX, decision.destY, tileMap);
        const movedDistFt = getPf2eDistanceFt3D(
          activeCombatant.x,
          activeCombatant.y,
          activeCombatant.zFt,
          decision.destX,
          decision.destY,
          nz
        );
        const slideMs = triggerUnitSlide(
          [activeCombatant.id],
          activeCombatant.x,
          activeCombatant.y,
          decision.destX,
          decision.destY,
          'enemy'
        );
        enemyStepDelayRef.current = slideMs + 260;
        spendActions(activeCombatant.id, 1);
        triggerReactiveStrikes(activeCombatant, activeCombatant, 'movement','departure');
        setCombatants((prev) => {
          const moved = applyLegacyMovementPlacement(prev,activeCombatant,decision.destX!,decision.destY!,nz,route.path);
          if (movedDistFt <= 0) return moved;
          return updateCombatantsWithEnemyIntel(moved, activeCombatant.id, (intel) => ({
            ...intel,
            observedSpeedFt: Math.max(intel.observedSpeedFt ?? 0, movedDistFt),
          }));
        });
        playSfx('move');
        pushLog({
          actorName: activeCombatant.name,
          side: 'enemy',
          action: decision.moveMode==='crawl'?'Crawl':'Stride',
          detail: `Moved ${movedDistFt} ft to (${decision.destX}, ${decision.destY}) at ${nz >= 0 ? `+${nz}` : nz} ft.`,
        });
        return;
      }
      if(decision.type==='moray-jaws'&&decision.targetId){
        if(!dispatchBoardTransaction(morayJawsRequest('board:moray-jaws:'+(++pilotSequence.current),activeCombatant.id,decision.targetId),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='wolf-worry'&&decision.targetId){
        if(!dispatchBoardTransaction(wolfWorryRequest('board:wolf-worry:'+(++pilotSequence.current),activeCombatant.id,decision.targetId),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='mist-constrict'&&decision.targetId){
        if(!dispatchBoardTransaction(mistConstrictRequest('board:mist-constrict:'+(++pilotSequence.current),activeCombatant.id,decision.targetId),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='monster-grab'&&decision.targetId){
        if(!dispatchBoardTransaction(monsterGrabRequest('board:monster-grab:'+(++pilotSequence.current),activeCombatant.id,decision.targetId),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='followup'&&decision.targetId&&decision.followup){
        const target=combatants.find(c=>c.id===decision.targetId);
        if(target){
          const kind=decision.followup;
          const weapon=activeCombatant.weapons.find(w=>w.id===activeCombatant.lastStrikeHit?.weaponId);
          if(!weapon||followupAbility(activeCombatant,target,weapon)!==kind||!withinCreatureReach(activeCombatant,target,meleeReachFt(activeCombatant,weapon))||checkCreatureLine(activeCombatant,target,tileMap,meleeReachFt(activeCombatant,weapon),true).blocked){handleEndTurn();return;}
          if(kind==='knockdown'&&reviewedWolfJaws(activeCombatant,weapon)){
            if(!dispatchBoardTransaction(wolfKnockdownRequest('board:wolf-knockdown:'+(++pilotSequence.current),activeCombatant.id,target.id),boardStrikeGeometry()))handleEndTurn();return;
          }
          const nat=rollD20();const total=nat+getEffectiveSkill(activeCombatant,'athletics');
          const dc=resolveAthleticsDefenseDC(target,kind==='grab'?'fortitude':'reflex');
          const deg=evaluateDegreeOfSuccess(nat,total,dc);
          spendActions(activeCombatant.id,1); // monster Grab/Knockdown checks neither apply nor increase MAP
          setCombatants(prev=>prev.map(c=>{
            if(c.id===activeCombatant.id)return {...c,lastStrikeHit:undefined,conditions:kind==='knockdown'&&deg==='criticalFailure'?addOrUpdateCondition(c.conditions,{name:'Prone'}):c.conditions};
            if(c.id!==target.id||!['success','criticalSuccess'].includes(deg))return c;
            return applyCombatConditionGrants(c,[kind==='grab'?{name:deg==='criticalSuccess'?'Restrained':'Grabbed',sourceId:activeCombatant.id,holdingReachFt:meleeReachFt(activeCombatant,weapon),durationRounds:2,expiresOnId:activeCombatant.id,expiresAt:'end'}:{name:'Prone'}]);
          }));
          if(kind==='knockdown'&&deg==='criticalSuccess')applyDamageToCombatant(target.id,rollDie(6),'bludgeoning',false,'Knockdown');
          pushLog({actorName:activeCombatant.name,side:'enemy',action:kind==='grab'?'Grab':'Knockdown',detail:'Athletics '+total+' vs DC '+dc+' — '+degreeLabel(deg),degree:deg});
          enemyStepDelayRef.current=900;return;
        }
      }
      if(decision.type==='go-dark'){
        if(!dispatchBoardTransaction(wispGoDarkRequest('board:go-dark:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='feed'){
        if(!dispatchBoardTransaction(wispFeedRequest('board:feed:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='clockwork-defense'){
         if(!dispatchBoardTransaction(clockworkDefenseRequest('board:clockwork-defense:'+(++pilotSequence.current),activeCombatant.id,decision.targetId),boardStrikeGeometry()))handleEndTurn();return;
       }
       if(decision.type==='pack-seek'){
        if(!dispatchBoardTransaction(packSeekRequest('board:pack-seek:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='astral-pounce'&&decision.pounce){
        if(!dispatchBoardTransaction(astralPounceRequest('board:astral-pounce:'+(++pilotSequence.current),decision.pounce),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='astral-blink'&&decision.destX!==undefined&&decision.destY!==undefined){
        if(!dispatchBoardTransaction(astralBlinkRequest('board:astral-blink:'+(++pilotSequence.current),activeCombatant.id,decision.destX,decision.destY),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='heft-crate'&&decision.crateThrow){
        if(!dispatchBoardTransaction(heftCrateRequest('board:heft-crate:'+(++pilotSequence.current),activeCombatant.id,decision.crateThrow),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='draw-bottle'){
        if(!dispatchBoardTransaction(dockhandBottleDrawRequest('board:draw-bottle:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry()))handleEndTurn();return;
      }
      if(decision.type==='swig'){
        dispatchBoardTransaction(dockhandSwigRequest('board:swig:'+(++pilotSequence.current),activeCombatant.id),boardStrikeGeometry());return;
      }
      if(decision.type==='command'&&decision.targetId&&decision.commandMode){
        const geometry=boardStrikeGeometry();
        dispatchBoardTransaction(bosunCommandRequest('board:command:'+(++pilotSequence.current),activeCombatant.id,decision.targetId,decision.commandMode),geometry);return;
      }
      if(decision.type==='pike'&&decision.targetId&&decision.weapon){
        const geometry=boardStrikeGeometry();
        const target=combatants.find(c=>c.id===decision.targetId);
        const weapons=[decision.weapon.id,...(decision.followupWeaponId?[decision.followupWeaponId]:[])];
        if(geometry.strike&&!pairedActivityIssues(storedCombatants,'pike-and-strike',activeCombatant.id,decision.targetId,weapons,geometry.strike).length){
          // An admitted transaction owns its outcome; never retry a failed
          // dispatch through the legacy Strike path.
          dispatchBoardTransaction(pairedActivityRequest('board:pike:'+(++pilotSequence.current),'pike-and-strike',activeCombatant.id,decision.targetId,weapons),geometry);return;
        }
        if(target)executeStrike(activeCombatant,target,decision.weapon);
        return;
      }
      if (decision.type === 'strike' && decision.targetId && decision.weapon) {
        const target = combatants.find((c) => c.id === decision.targetId);
        if (target) {
          enemyStepDelayRef.current = 880;
          const acted = executeStrike(activeCombatant, target, decision.weapon);
          if (acted) return;
        }
      }
      if (decision.type === 'ability' && decision.abilityIndex !== undefined) {
        const ab = activeCombatant.abilities?.[decision.abilityIndex];
        if (ab) {
          const cost = typeof ab.actions === 'number' ? ab.actions : 2;
          const monsterSpellPlan=ab.type==='spell'&&ab.spell?planMonsterSpellTargets(activeCombatant,ab.spell,combatants,encounter,tileMap):undefined;
          if(ab.type==='spell'&&ab.spell&&!monsterSpellPlan){handleEndTurn();return;}
          const outcomeIssue=ab.type==='spell'&&ab.spell?(validateSpellSaveOutcomes(ab.spell,activeCombatant.level)??validateSpellImmunity(ab.spell)):undefined;
          if(outcomeIssue){pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:outcomeIssue+' — manual resolution required.'});handleEndTurn();return;}
          const castingIssue=ab.type==='spell'&&ab.spell?spellCastingIssue(activeCombatant,ab.spell):undefined;
          if(castingIssue){pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:castingIssue});handleEndTurn();return;}
          const index=decision.abilityIndex;
          if(typeof ab.actions!=='number'||cost>activeCombatant.actionsRemaining||enemyAbilityIssue(activeCombatant,ab,index,encounter.id,round,decision.targetId)){handleEndTurn();return;}
          const mendTarget=ab.type==='heal'&&ab.frequency?enemyMendingTargets(activeCombatant,ab,combatants,tileMap).find(c=>c.id===decision.targetId):undefined;
          if(ab.type==='heal'&&!mendTarget){handleEndTurn();return;}
          const abilityOrigin={sourceId:activeCombatant.id,applicationId:'legacy:ability:'+(++pilotSequence.current)};
          const spent=spendEnemyAbility(activeCombatant,ab,index,encounter.id,round,decision.targetId,sides=>rollDie(sides));
          enemyStepDelayRef.current = 940;
          if(spent!==activeCombatant){
            // Debit the action and persist the resource in the same state transition.
            setCombatants(prev=>{
              const debit=planCombatActionDebit(prev,activeCombatant.id,cost,0);
              if(!debit)return prev;
              return applyCombatActionDebit(prev,debit).map(c=>c.id===activeCombatant.id?{...c,abilityResources:spent.abilityResources}:c);
            });
          }else spendActions(activeCombatant.id,cost);
          setCombatants((prev) =>
            updateCombatantsWithEnemyIntel(prev, activeCombatant.id, (intel) => ({
              ...intel,
              observedAbilities: Array.from(new Set([...intel.observedAbilities, ab.name])),
            }))
          );
          if(ab.type==='spell'&&ab.spell){
            const spell=ab.spell;
            if(!monsterSpellPlan)return;
            const manipulate=spellActionTraits(spell).includes('manipulate');
            if(manipulate)triggerReactiveStrikes(activeCombatant,activeCombatant,'casting '+spell.name,'manipulate');
            const disruption=rollSpellDisruption(activeCombatant,spell,()=>rollD20());
            if(!disruption.success){pushLog({actorName:activeCombatant.name,side:'enemy',action:spell.name,detail:disruption.sources.join(', ')+': flat check '+(disruption.natural??'automatic failure')+' vs DC '+disruption.dc+' failed; spell lost.'});return;}
            setCombatants(prev=>prev.map(observer=>recordSuperstitionWitness(observer,activeCombatant.id,round,
               !checkCreatureLine(observer,activeCombatant,tileMap).blocked&&getTargetVisibilityState(observer,activeCombatant,encounter,tileMap,lightSources,darknessZones).state==='observed')));
             const candidates=monsterSpellPlan.targets;
            const area=monsterSpellPlan.area;
            const enemySpellHasDamage = Boolean(spell.damageFormula || spell.damageComponents?.length || spell.damageType);
            const enemySpellBaseDice = enemySpellHasDamage ? countSpellDice(spell) : 1;
            if(area){
              const enemySpellDmgType = enemySpellHasDamage ? resolveMainDamageType(spell.damageType ?? 'force') : undefined;
              const col=vfxColorForDamageType(enemySpellDmgType ?? 'force');
              const waveOrigin = area.shape === 'burst' ? area.origin : vfxFootprintCenter(activeCombatant);
              const waveCells = enemySpellHasDamage ? buildAreaWaveCells(area.shape, area.cells, waveOrigin) : undefined;
              spawnVfx({kind:enemySpellHasDamage?'damage_icons':area.shape==='cone'?'spell_cone':area.shape==='line'?'spell_line':'spell_burst',fromX:activeCombatant.x,fromY:activeCombatant.y,toX:area.aim.x,toY:area.aim.y,color:col.primary,secondaryColor:col.secondary,radiusFt:area.sizeFt,...(enemySpellHasDamage?{damageType:enemySpellDmgType,affectedCells:waveCells,diceCount:enemySpellBaseDice}:{})},800);
            }
            const spellPackets=rollSpellDamagePackets(spell,f=>rollFormula(f).total);
            const notes:string[]=[];
            let pushPreviewState= combatants;
            if(spell.isSpellAttack)spendActions(activeCombatant.id,0,1);
            const caster=activeCombatant;
            const spellTasks:HeroCheckTask[]=[];
            const counterSpellResults=new Map<string,CounterPerformanceResult>();
            for(const pc of candidates){
              if(isImmuneToSpell(pc,spell,caster.id,encounter.id)){spawnImmunityOverlay(pc);spawnFloat(pc.x,pc.y,'IMMUNE','miss');notes.push(pc.name+' temporarily immune');continue;}
              const immunities=spellEffectImmunity(pc,spell);
              if(immunities.length){spawnImmunityOverlay(pc);spawnFloat(pc.x,pc.y,'IMMUNE','miss');notes.push(pc.name+' immune ('+immunities.join(', ')+')');continue;}
              const vis=getTargetVisibilityState(caster,pc,encounter,tileMap,lightSources,darknessZones);
              if(!area&&vis.flatCheckDC&&rollD20()<vis.flatCheckDC){notes.push(pc.name+' missed (flat check)');continue;}
              const save=spell.saveType??'will';
              const cover=!spell.isSpellAttack&&area&&save==='reflex'?getAreaCoverBonus(pc,area.origin.x,area.origin.y,tileMap):0;
              const spellDcTotal=resolveSpellDC(caster,ab.dc??0).total;
              const saveOf=(n:number)=>betterCounterResult(resolveSpellSave(caster,pc,spell,save,n,spellDcTotal,[{source:'area:cover',type:'circumstance',value:cover}]),counterSpellResults.get(pc.id),(nat,total)=>applySpellIncapacitation(spell,caster.level,pc.level,'save',evaluateDegreeOfSuccess(nat,total,spellDcTotal)).degree);
              const applyFor=(nat:number)=>{
                let deg:DegreeOfSuccess;
                let packets:DamagePacket[];
                let saveOutcome:ReturnType<typeof resolveSpellSaveOutcome>|undefined;
                if(spell.isSpellAttack){
                  deg=resolveSpellAttackRoll(caster,pc,spell,ab.spellAttackBonus??0,nat,getEffectiveAC(pc,caster,combatants,tileMap,{ranged:true}).ac,{onOwnTurn:true}).degree;
                  setCombatants(prev=>prev.map(c=>c.id===pc.id?consumeOverextendingFeint(c,caster.id):c));
                  packets=scaleSpellAttackPackets(spellPackets,deg);
                }else{
                  deg=saveOf(nat).degree;
                  spawnSaveOverlay(pc,deg,save);
                  saveOutcome=resolveSpellSaveOutcome(spell,deg,spellPackets,{casterId:caster.id,casterLevel:caster.level,targetId:pc.id,spellDC:spellDcTotal});
                  packets=saveOutcome.packets;
                }
                setCombatants(prev=>prev.map(c=>c.id===pc.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',caster.id)}:c.id===caster.id&&spell.isSpellAttack?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Hunter',pc.id)}:c));
                const damage=packets.reduce((sum,p)=>sum+p.amount,0);
                const persistent=saveOutcome?saveOutcome.persistent:deg==='criticalSuccess'&&spell.persistentDamage?[spell.persistentDamage]:[];
                const isSpellCrit = spell.isSpellAttack ? deg === 'criticalSuccess' : deg === 'criticalFailure';
                if(!area&&(damage>0||persistent.length)){
                  const mainType = resolveMainDamageType(spell.damageType ?? 'force', packets);
                  const mainCol = vfxColorForDamageType(mainType);
                  spawnVfx({kind:'damage_icons',fromX:caster.x,fromY:caster.y,toX:pc.x,toY:pc.y,color:mainCol.primary,secondaryColor:mainCol.secondary,damageType:mainType,affectedCells:cellsForCombatant(pc),isCrit:isSpellCrit,diceCount:effectiveVfxDiceCount(enemySpellBaseDice,isSpellCrit)},isSpellCrit?860:760);
                }
                if(damage>0||persistent.length)applyDamageToCombatant(pc.id,damage,spell.damageType??'force',isSpellCrit,spell.name,{spell:true,packets,persistent,magical:true,attackerId:caster.id,criticalAttack:spell.isSpellAttack===true&&deg==='criticalSuccess'});
                if(saveOutcome&&(saveOutcome.conditions.length||spell.saveImmunity)){
                  const conditions=saveOutcome.conditions;
                  if(conditions.some(condition=>Boolean(explicitConditionImmunity(pc,condition))))spawnImmunityOverlay(pc);
                  setCombatants(prev=>settleSpellOutcomeConditions(prev,pc.id,conditions,abilityOrigin).map(c=>c.id===pc.id?applySpellSaveImmunity(c,spell,deg,caster.id,encounter.id):c));
                }
                let pushNote='';
                if(saveOutcome?.forcedMovement){
                  const movement=saveOutcome.forcedMovement;
                  const preview=settleRadialForcedMovement(pushPreviewState,caster.id,pc.id,movement,encounter,tileMap);
                  pushPreviewState=preview.state;
                  setCombatants(prev=>settleRadialForcedMovement(prev,caster.id,pc.id,movement,encounter,tileMap).state);
                  pushNote=' · '+(movement.direction==='toward'?'Pull':'Push')+' '+movement.feet+' ft (subject to obstacles)';
                  if(preview.status==='manual'){
                    pushNote+=' — GM: '+preview.reason;
                    setAdjNote(spell.name+' / '+pc.name+': '+(movement.direction==='toward'?'pull':'push')+' '+movement.feet+' ft; '+preview.reason);
                    setShowAdjudicate(true);
                  }
                }
                notes.push(pc.name+' '+degreeLabel(deg)+' ('+damage+' damage)'+pushNote);
              };
              const nat=rollD20();
              // The caster's spell attack roll isn't the PC's check; a saving throw is, so it can be rerolled with a Hero Point.
              if(spell.isSpellAttack){applyFor(nat);continue;}
              spellTasks.push({pc,luckContext:{kind:'save',save},label:spell.name+' ('+save+' save)',dc:spellDcTotal,nat,fortuneApplied:()=>counterSpellResults.has(pc.id),totalOf:n=>saveOf(n).rollTotal,degreeOf:n=>saveOf(n).degree,apply:applyFor});
            }
            runCounterSaveBatch(spellTasks,spell.traits,spell.name,caster.id,counterSpellResults,()=>{
              pushLog({actorName:caster.name,side:'enemy',action:spell.name,detail:notes.join(' · ')});
              showResultBanner({actorName:caster.name,actionName:spell.name,headline:spell.name+' cast',detail:notes.join(' · '),tone:'hit'});
            });
            return;
          }
          if(mendTarget){
            const amount=rollFormula(ab.damageFormula??'0').total;
            healCombatant(mendTarget.id,amount);
            pushLog({actorName:activeCombatant.name,side:'enemy',action:ab.name,detail:mendTarget.name+' restored up to '+amount+' HP.'});
            showResultBanner({actorName:activeCombatant.name,actionName:ab.name,headline:mendTarget.name+' mended',detail:'Restores up to '+amount+' HP.',tone:'hit'});
            return;
          }
          if (ab.type === 'aoe') {
            const centerTarget = decision.targetId ? combatants.find((c) => c.id === decision.targetId) : null;
            const shape = ab.areaShape ?? ((ab.rangeFt ?? 0) > (ab.areaRadiusFt ?? 15) ? 'burst' : 'emanation');
            const radiusFt = ab.areaRadiusFt ?? 15;
            const aimPoint = centerTarget
              ? { x: centerTarget.x, y: centerTarget.y, zFt: centerTarget.zFt }
              : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };
            const origin =
              shape === 'burst' && centerTarget
                ? aimPoint
                : { x: activeCombatant.x, y: activeCombatant.y, zFt: activeCombatant.zFt };

            const affectedCells =
              shape === 'cone'
                ? getConeCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, radiusFt, encounter, tileMap, activeCombatant.size,activeCombatant.spaceSquares)
                : shape === 'line'
                ? getLineCells(activeCombatant.x, activeCombatant.y, aimPoint.x, aimPoint.y, ab.rangeFt ?? 30, encounter, tileMap, activeCombatant.size,activeCombatant.spaceSquares)
                : shape === 'emanation'
                ? getEmanationCells(activeCombatant.x, activeCombatant.y, radiusFt, encounter, tileMap, false, activeCombatant.size,activeCombatant.spaceSquares)
                : getBurstCells(origin.x, origin.y, radiusFt, encounter, tileMap);

            const victims = combatants.filter(
              (c) => c.side === 'pc' && !c.defeated && occupiedSquareKeys(c).some((k) => affectedCells.has(k))
            );
            const abDmgType = resolveMainDamageType(ab.damageType ?? 'fire');
            const abCol = vfxColorForDamageType(abDmgType);
            const abWaveOrigin = shape === 'burst' ? origin : vfxFootprintCenter(activeCombatant);
            const abWaveCells = buildAreaWaveCells(shape, affectedCells, abWaveOrigin);
            const abDiceCount = Math.max(1, countFormulaDice(ab.damageFormula));
            spawnVfx(
              {
                kind: 'damage_icons',
                fromX: activeCombatant.x,
                fromY: activeCombatant.y,
                toX: shape === 'cone' || shape === 'line' ? aimPoint.x : origin.x,
                toY: shape === 'cone' || shape === 'line' ? aimPoint.y : origin.y,
                color: abCol.primary,
                secondaryColor: abCol.secondary,
                radiusFt,
                damageType: abDmgType,
                affectedCells: abWaveCells,
                diceCount: abDiceCount,
              },
              800
            );
            focusActionAndReturn(
              [{ x: activeCombatant.x, y: activeCombatant.y }, { x: origin.x, y: origin.y }, ...victims.map((v) => ({ x: v.x, y: v.y }))],
              1050
            );

            // PF2e Summoner RAW: If Summoner & Eidolon are both caught in an AoE, both roll saves and their Shared HP pool takes ONLY the worse damage once!
            const poolResults = new Map<string, { targetId: string; dmg: number; isCritFail: boolean; notes: string[] }>();
            const persistentVictimIds: string[] = [];
            const conditionVictimIds: string[] = [];
            const sharedAbilityDamage=rollFormula(ab.damageFormula??'0').total;
            const aoeTasks:HeroCheckTask[]=[];
            const counterAoeResults=new Map<string,CounterPerformanceResult>();
            for (const pc of victims) {
              const saveKey=ab.saveType??'reflex';
              const cover=saveKey==='reflex'?getAreaCoverBonus(pc,origin.x,origin.y,tileMap):0;
              const regaliaBonus=ab.traits?.includes('fear')&&combatants.some(c=>c.side===pc.side&&!c.defeated&&heldImplementBonus(c,'regalia')&&creatureDistanceFt(c,pc)<=15&&!hasCondition(pc,'Blinded')&&!checkCreatureLine(pc,c,tileMap).blocked&&getTargetVisibilityState(pc,c,encounter,tileMap,lightSources,darknessZones).state!=='hidden'&&!pc.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase())))?1:0;
              const saveOf=(n:number)=>betterCounterResult(resolveRolledEffectSave(pc,saveKey,n,ab.dc??17,ab.traits,[{source:'area:cover',type:'circumstance',value:cover},{source:'Regalia aura',type:'status',value:regaliaBonus},...monsterHunterCandidates(pc,'Monster Warden',activeCombatant.id)]),counterAoeResults.get(pc.id),(nat,total)=>evaluateDegreeOfSuccess(nat,total,ab.dc??17));
              aoeTasks.push({pc,luckContext:{kind:'save',save:saveKey},label:ab.name+' ('+saveKey+' save)',dc:ab.dc??17,nat:rollD20(),fortuneApplied:()=>counterAoeResults.has(pc.id),totalOf:n=>saveOf(n).rollTotal,degreeOf:n=>saveOf(n).degree,apply:(n)=>{
              const deg=saveOf(n).degree;
              setCombatants(prev=>prev.map(c=>c.id===pc.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',activeCombatant.id)}:c));
              spawnSaveOverlay(pc,deg,saveKey);
              if(ab.frequency&&ab.conditionApplied&&(deg==='failure'||deg==='criticalFailure'))conditionVictimIds.push(pc.id);
              const base = sharedAbilityDamage;
              const dmg = basicDamage(base,deg);
              if (ab.persistentDamage && (deg === 'failure' || deg === 'criticalFailure')) {
                persistentVictimIds.push(pc.id);
              }
              const poolKey =
                pc.companionKind === 'eidolon' && pc.masterCombatantId
                  ? pc.masterCombatantId
                  : combatants.some((x) => x.masterCombatantId === pc.id && x.companionKind === 'eidolon')
                  ? pc.id
                  : pc.id;
              const prevRes = poolResults.get(poolKey);
              if (!prevRes) {
                poolResults.set(poolKey, {
                  targetId: pc.id,
                  dmg,
                  isCritFail: deg === 'criticalFailure',
                  notes: [`${pc.name} ${degreeLabel(deg)} (${dmg})`],
                });
              } else {
                prevRes.notes.push(`${pc.name} ${degreeLabel(deg)} (${dmg} — Shared HP takes worse once)`);
                if (dmg > prevRes.dmg) {
                  prevRes.dmg = dmg;
                  prevRes.isCritFail = deg === 'criticalFailure';
                }
              }
              }});
            }
            const abilityName=ab.name;
            runCounterSaveBatch(aoeTasks,ab.traits,ab.name,activeCombatant.id,counterAoeResults,()=>{
            const parts: string[] = [];
            let maxDmg = 0;
            for (const res of poolResults.values()) {
              if (res.dmg > 0) {
                maxDmg = Math.max(maxDmg, res.dmg);
                applyDamageToCombatant(res.targetId, res.dmg, ab.damageType ?? 'fire', res.isCritFail, ab.name);
              }
              parts.push(res.notes.join(' / '));
            }
            if(ab.conditionApplied&&conditionVictimIds.length){
              const applied=ab.conditionApplied;
              const ids=new Set(conditionVictimIds);
              setCombatants(prev=>prev.filter(c=>ids.has(c.id)).reduce((state,c)=>settleCombatConditionGrants(state,c.id,[applied.name==='Dazzled'?{...applied,durationRounds:1,expiresOnId:activeCombatant.id,expiresAt:'start'}:applied],abilityOrigin),prev));
            }
            if (ab.persistentDamage && persistentVictimIds.length > 0) {
              const pIds = new Set(persistentVictimIds);
              setCombatants((prev) =>
                prev.map((c) =>
                  pIds.has(c.id)
                    ? {
                        ...c,
                        conditions: addOrUpdateCondition(c.conditions, {
                          name: 'Persistent Damage',
                          damageFormula: ab.persistentDamage!.formula,
                          damageType: ab.persistentDamage!.type,
                        }),
                      }
                    : c
                )
              );
              victims
                .filter((v) => pIds.has(v.id))
                .forEach((v) =>
                  spawnFloat(v.x, v.y, `+${ab.persistentDamage!.formula} ${ab.persistentDamage!.type.toUpperCase()}`, 'condition')
                );
            }
            playSfx('hit');
            showResultBanner({
              actorName: activeCombatant.name,
              actionName: ab.name,
              headline: `${ab.name} Caught ${victims.length} Hero${victims.length === 1 ? '' : 'es'}!`,
              highlightValue: maxDmg > 0 ? `Up to -${maxDmg}` : `DC ${ab.dc ?? 16}`,
              detail: parts.join(' · ') || 'No targets caught.',
              tone: 'hit',
            });
            pushLog({ actorName: activeCombatant.name, side: 'enemy', action: abilityName, detail: parts.join(' · ') });
            });
            return;
          }
          if (ab.type === 'debuff' && decision.targetId && ab.conditionApplied) {
            const pc = combatants.find((c) => c.id === decision.targetId);
            const applied = ab.conditionApplied;
            if (pc) {
              const regaliaBonus=ab.traits?.includes('fear')&&combatants.some(c=>c.side===pc.side&&!c.defeated&&heldImplementBonus(c,'regalia')&&creatureDistanceFt(c,pc)<=15&&!hasCondition(pc,'Blinded')&&!checkCreatureLine(pc,c,tileMap).blocked&&getTargetVisibilityState(pc,c,encounter,tileMap,lightSources,darknessZones).state!=='hidden'&&!pc.immunities?.some(i=>['mental','emotion','visual'].includes(i.toLowerCase())))?1:0;
              const counterDebuffResults=new Map<string,CounterPerformanceResult>();
              const debuffSaveOf=(n:number)=>betterCounterResult(resolveRolledEffectSave(pc,ab.saveType??'will',n,ab.dc??16,ab.traits,[{source:'Regalia aura',type:'status',value:regaliaBonus},...monsterHunterCandidates(pc,'Monster Warden',activeCombatant.id)]),counterDebuffResults.get(pc.id),(nat,total)=>evaluateDegreeOfSuccess(nat,total,ab.dc??16));
              const firstNat=rollD20();
              runCounterSaveBatch([{pc,luckContext:{kind:'save',save:ab.saveType??'will'},label:ab.name+' ('+(ab.saveType??'will')+' save)',dc:ab.dc??16,nat:firstNat,fortuneApplied:()=>counterDebuffResults.has(pc.id),totalOf:n=>debuffSaveOf(n).rollTotal,degreeOf:n=>debuffSaveOf(n).degree,apply:(nat)=>{
              const {total:saveMod,degree:deg}=debuffSaveOf(nat);
              setCombatants(prev=>prev.map(c=>c.id===pc.id?{...c,conditions:consumeMonsterHunterReward(c.conditions,'Monster Warden',activeCombatant.id)}:c));
              const failed = deg === 'failure' || deg === 'criticalFailure';
              spawnSaveOverlay(pc, deg, ab.saveType ?? 'will');
              spawnVfx(
                {
                  kind: 'debuff_pulse',
                  fromX: activeCombatant.x,
                  fromY: activeCombatant.y,
                  toX: pc.x,
                  toY: pc.y,
                  color: failed ? '#C084FC' : '#94A3B8',
                },
                760
              );
              focusActionAndReturn([{ x: activeCombatant.x, y: activeCombatant.y }, { x: pc.x, y: pc.y }], 900);
              if (failed) {
                setCombatants(prev=>settleCombatConditionGrants(prev,pc.id,[applied],abilityOrigin));
                spawnFloat(
                  pc.x,
                  pc.y,
                  `${applied.name.toUpperCase()}${applied.value ? ` ${applied.value}` : ''}`,
                  'condition'
                );
              } else {
                spawnFloat(pc.x, pc.y, 'RESISTED', 'miss');
              }
              showResultBanner({
                actorName: activeCombatant.name,
                actionName: ab.name,
                headline: failed
                  ? `${pc.name} Afflicted: ${applied.name}${applied.value ? ` ${applied.value}` : ''}`
                  : `${pc.name} Resisted ${ab.name}`,
                highlightValue: `${nat + saveMod} vs DC ${ab.dc ?? 16}`,
                detail: `${pc.name} ${ab.saveType ?? 'Will'} save → ${degreeLabel(deg)}.`,
                tone: failed ? 'debuff' : 'miss',
                degree: deg,
              });
              pushLog({
                actorName: activeCombatant.name,
                side: 'enemy',
                action: ab.name,
                detail: `${pc.name} ${ab.saveType ?? 'Will'} ${nat + saveMod} vs DC ${ab.dc ?? 16} → ${degreeLabel(deg)}.`,
                degree: deg,
              });
              }}],ab.traits,ab.name,activeCombatant.id,counterDebuffResults);
              return;
            }
          }
        }
      }
      handleEndTurn();
    }, delayMs);

    return () => clearTimeout(timer);
}
