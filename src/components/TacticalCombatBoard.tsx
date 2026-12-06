import {presentSpellReceipt} from './presentSpellReceipt';
import { executeLegacyBoardStrike } from './executeLegacyBoardStrike';
import { executeLegacyBoardSpell } from './executeLegacyBoardSpell';
import { executeLegacyBoardSkill } from './executeLegacyBoardSkill';
import { executeLegacyBoardReaction } from './executeLegacyBoardReaction';
import { executeLegacyEnemyTurn } from './executeLegacyEnemyTurn';
import {tacticalSkillAction,combatActionRestrictions as tacticalRestrictions} from '../lib/rules/integration/combatConditionProjection';
import {settleCombatConditionGrants,applyCombatConditionGrants} from '../lib/rules/integration/combatConditionGrants';
import {beastkinOwner,planBeastkinShape} from '../lib/rules/integration/beastkinShape';
import {canDragonbloodBreath,dragonbloodBreathSpec,planDragonbloodBreath,spendDragonbloodBreath} from '../lib/rules/integration/dragonbloodBreath';
import {liveQuickenedActions} from '../lib/rules/combat/conditionState';
import {reconcileReachBoundConditions} from '../lib/rules/combat/conditionState';
import {effectiveShieldHardness,effectiveShieldWeapon,isShieldAttachment} from '../lib/playerRules';
import {lightningSwapAcquired,lightningSwapChoices,lightningSwapRequest,planLightningSwap} from '../lib/rules/integration/equipmentActions';
import { criticalSpecializationActive } from '../lib/rules/integration/criticalSpecialization';
import { classCriticalEligibility } from '../lib/rules/integration/classCriticalPredicates';
import {heldImplementBonus} from '../lib/rules/integration/thaumaturge';
import {combatActionRestrictions} from '../lib/rules/integration/combatConditionProjection';
import { chooseExploit, implementHeld, isThaumaturge, wandBoostAvailable } from '../lib/rules/integration/thaumaturge';
import { EXPLOIT_VULNERABILITY, FLING_MAGIC, flingMagicRequest, chooseDiverseLore, DRINK_CHALICE, drinkChaliceRequest, chaliceCanDrain } from '../lib/rules/integration/thaumaturgeActions';
import { RECALL_QUESTIONS } from '../lib/rules/combat/recallKnowledge';
import {maneuverDefenseDC,strikeLethality,nativeNonlethal,resolveTargetedCombatSkillCheck} from '../lib/rules/combat/statistics';
import {ancestryFallingDamage} from '../lib/ancestryHeritageRules';
import {expectedAncestryAuthority} from '../lib/rules/integration/ancestryAuthority';
import {openWitchPatronTrigger,witchPatronChoices,planWitchPatronBenefit} from '../lib/rules/integration/witchPatronEffects';
import {sustainedHexCondition,lifeBoostCondition,witchConditionValue,planFreeWitchHex,planCompiledCackle,phaseFamiliarCandidate,planPhaseFamiliar,evilEyeSickenedFloor} from '../lib/rules/integration/witchHexEffects';
import {planRetch,escapeChoices,settleEscapeConditions} from '../lib/rules/integration/conditionRecoveryActions';
import {witchHex} from '../lib/rules/integration/witchPatrons';
import { repositionOptions, repositionResult } from '../lib/rules/combat/reposition';
import { tacticalSkillTrainingAllows } from '../lib/rules/exploration/skillTrainingFeats';
import type { StealthShelter } from '../lib/rules/combat/stealthDetection';
import { footprintCenter } from '../lib/rules/combat/gridGeometry';
import { isSizeSpell, sizeSpellMode, planSizeSpell, applySizeSpellPlan, meleeReachFt } from '../lib/rules/combat/sizeEffects';
import { createBoardClassActions } from '../lib/rules/integration/boardClassActions';
import { createBoardSecretChecks } from '../lib/rules/integration/boardSecretChecks';
import { executeBoardConsumable, presentBombPlan, replayableRandom } from '../lib/rules/integration/boardConsumableActions';
import { planQuickAlchemy, planQuickBomber, planVialHeal, planImproviseAdmixture, combatResearchField, type QuickAlchemyChoice } from '../lib/rules/integration/alchemistActions';
import { planNudgeTheScales, planWhispersOfWeakness } from '../lib/rules/integration/oracleActions';
import { AlchemistOracleActions } from './AlchemistOracleActions';
import {encounterRoundSeconds,encounterTimeScope} from '../lib/rules/integration/encounterTime';
import { executeBoardTurnTransition, executeBoardDyingRecovery } from '../lib/rules/integration/boardTurnLifecycle';
import { createBoardEffectActions } from '../lib/rules/integration/boardEffectActions';
import { initiateBoardSpellCast, createBoardAuraActions } from '../lib/rules/integration/boardSpellEntry';
import {quickJumpAvailable,horizontalLeapDistance} from '../lib/rules/combat/jumping';
import { executeBoardMovement } from '../lib/rules/integration/boardMovementActions';
import { createBoardCompanionActions } from '../lib/rules/integration/boardCompanionActions';
import { createBoardCheckActions, AID_ASSURANCE_SKILLS, type HeroCheckTask } from '../lib/rules/integration/boardCheckActions';
import { buildSpellTargetingPreview, buildReachableMovementPreview, buildCombatLightGrid, type BoardMoveMode, type ChargePreviewDraft } from '../lib/rules/integration/combatTargetingPreview';
import { isBoardWallTile, applyLegacyMovementPlacement, settleRadialForcedMovement, forcedMovementPermission } from '../lib/rules/combat/legacyBoardMovement';
import { createEnemyDeductionActions } from '../lib/rules/combat/enemyDeductionUpdates';
import { buildAreaWaveCells, cellsForCombatant, computeVfxDurationMs, countFormulaDice, countSpellDice, defenseOverlayItemsFromEventData, effectiveVfxDiceCount, footprintCenter as vfxFootprintCenter, resolveMainDamageType, type DefenseOverlayItem } from '../lib/rules/combat/attackVfx';
import { useTacticalCamera } from './useTacticalCamera';
import { weaponGripTraits, canDemoralizeWhileRaging, demoralizeHasIntimidatingGlare, recordedDragonRageType, spiritRageGhostTouch, elementalRageChoices, canSecondWind, recordSuperstitionWitness } from '../lib/playerRules';
import {monsterHunterCandidates,consumeMonsterHunterReward,canTellMonsterHunter,alreadyGrantedMonsterHunter} from '../lib/rules/integration/monsterHunter';
import { recordWeaponAttempt, weaponTurnId, countsAsWeaponStrike } from '../lib/rules/integration/weaponHistory';
import type { TurnWeaponAttempt } from '../types/pf2e';
import { suddenChargeRequest } from '../lib/rules/integration/basicCombatActions';
import { SUDDEN_CHARGE, planSuddenCharge, suddenChargeStrikeChoices } from '../lib/rules/integration/suddenCharge';
import { runningReloadRequest } from '../lib/rules/integration/basicCombatActions';
import { RUNNING_RELOAD, planRunningReload } from '../lib/rules/integration/runningReload';
import { quickDrawRequest } from '../lib/rules/integration/basicCombatActions';
import { QUICK_DRAW, quickDrawIssues } from '../lib/rules/integration/quickDraw';
import { hasActionGrant } from '../lib/rules/imports/actionGrants';
import { resolveScopedModifier } from '../lib/rules/imports/scopedModifiers';
import { equipmentRequest } from '../lib/rules/integration/basicCombatActions';
import { planEquipmentAction, CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,hasCrossbowAce, type EquipmentActionId, type EquipmentSelection } from '../lib/rules/integration/equipmentActions';
import { pairedActivityIssues,type PairedActivityId } from '../lib/rules/integration/pairedActivities';
import { pairedActivityRequest } from '../lib/rules/integration/basicCombatActions';
import {ACTIVATE_DEFENSES,clockworkDefenseRequest} from '../lib/rules/integration/clockworkSoldier';
import {bosunCommandRequest} from '../lib/rules/integration/bosunCommand';
import {PACK_SEEK,packSeekRequest} from '../lib/rules/integration/packAnimalSeek';
import {MIST_CONSTRICT,WOLF_WORRY,mistConstrictRequest,wolfWorryRequest} from '../lib/rules/integration/monsterConstrict';
import {MORAY_PHARYNGEAL_JAWS,morayJawsRequest} from '../lib/rules/integration/morayJaws';
import {MONSTER_GRAB,monsterGrabRequest,pharyngealJawsBonus} from '../lib/rules/integration/monsterGrab';
import {WOLF_KNOCKDOWN,reviewedWolfJaws,wolfKnockdownRequest} from '../lib/rules/integration/packAnimals';
import {ASTRAL_POUNCE,astralPounceRequest} from '../lib/rules/integration/astralPounce';
import {ASTRAL_BLINK,astralBlinkRequest} from '../lib/rules/integration/astralBlink';
import {npcCombatInventory} from '../lib/rules/integration/npcCombatInventory';
import {projectBattlefieldTiles,HEFT_CRATE} from '../lib/rules/integration/battlefieldObjects';
import {heftCrateRequest} from '../lib/rules/integration/dockhandHeftCrate';
import {GUARD_CROSSBOW_ID,GUARD_RELOAD,guardReloadRequest} from '../lib/rules/integration/guardWeapons';
import {isReviewedThrownWeaponId,dockhandBottleDrawRequest} from '../lib/rules/integration/dockhandBottle';
import {dockhandSwigRequest} from '../lib/rules/integration/dockhandSwig';
import {combatLightsForState,wispFeedRequest,wispGoDarkRequest,isReviewedWispShock} from '../lib/rules/integration/wispAbilities';
import {revealWispShock,wispDarkState} from '../lib/rules/integration/wispVisibility';
import {expectedEidolonWeaponLinks,refreshEidolonWeaponLinks} from '../lib/rules/imports/eidolonWeaponLink';
import {expectedEidolonArmor} from '../lib/rules/imports/eidolonEquipment';
import { expectedWornSaveAcquisitions, expectedEncounterWornSkills } from '../lib/rules/imports/wornItemModifiers';
import { enemyAbilityIssue, spendEnemyAbility, enemyMendingTargets } from '../lib/rules/combat/enemyAbilityLimits';
import { followupAbility } from '../lib/monsterRules';
import { settleDyingRecovery } from '../lib/rules/integration/dyingState';
import {strikeDamageSource, shadowStrikeLight} from '../lib/rules/integration/strikeDamageSource';
import type { DamageSourceContext } from '../lib/rules/imports/monsterDamageDefenses';
import { expectedMonsterSaveRoots } from '../lib/rules/imports/monsterSaveModifiers';
import {expectedDiehardAcquisitions} from '../lib/rules/integration/dyingState';
import { loadEncounterCheckpoint, saveEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../lib/rules/integration/encounterCheckpoint';
import { dispatchCombatAction, resumeCombatAction, strikeRequest } from '../lib/rules/integration/basicCombatActions';
import { strikePilotIssues } from '../lib/rules/integration/atomicStrike';
import { pendingCombatPrompt, combatPromptDecision } from '../lib/rules/integration/combatPrompt';
import { SeededRandom } from '../lib/rules/core/transactionSupport';
import {canRouteDirectSaveSpell,directSaveSpellRequest,executeDirectSaveSpell} from '../lib/rules/integration/atomicSpellSave';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../lib/rules/integration/atomicSpellEffect';
import type { ActionRequest } from '../lib/rules/core/contracts';
import type { GroundGeometry } from '../lib/rules/integration/groundMovement';
import { planCombatActionDebit, applyCombatActionDebit } from '../lib/rules/integration/combatActionDebit';
import { validateStrike, rollStrikeCheck } from '../lib/rules/integration/strikeCheck';
import { planStrikeDamage } from '../lib/rules/integration/strikeDamage';
import {recordBasicFeint,consumeFeintAttackEffects,ownsOverextendingFeint,recordOverextendingFeint,consumeOverextendingFeint} from '../lib/rules/integration/feintAttackEffects';
import { outwitSkillBonus, recordScoundrelFeint, applyDistractingFeint, scoundrelCanStepAfterFeint } from '../lib/playerRules';
import { applyCombatDamage } from '../lib/rules/integration/combatDamage';
import { applyCombatHealing } from '../lib/rules/integration/combatHealing';
import { planGroundMovement, scoundrelStepOptions, settleScoundrelStep, type BoardMoveMode as ResolverMoveMode } from '../lib/rules/integration/groundMovement';
import { reactiveStrikeCandidates, type LegacyTriggerPhase } from '../lib/rules/integration/legacyReactiveStrike';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initialCombatantSnapshot, updateLegacyCombatants, previewBasicAction, executeBasicAction, shieldRequest, standRequest, moveRequest } from '../lib/rules/integration/basicCombatActions';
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
import {canPsiBurst,planPsiBurst,type PsiBurstMode} from '../lib/rules/integration/psychicFeats';
import {ownedPsycheAction,canUsePsycheAction,planPsycheAction,restoreMindEligible,type PsycheAction} from '../lib/rules/integration/psychicActions';
import {canUnleashPsyche,unleashPsyche,recordPsychicCast,psycheDamageBonus} from '../lib/rules/integration/psychicPsyche';
import { basicDamage, vitalSpellMode,vitalSpellDice,panicTheDeadConditions,rollSpellDamagePackets,scaleSpellAttackPackets,addSpellStatusDamage,sorcerousPotency } from '../lib/spellEffects';
import {bloodMagicChoices,bloodMagicEligible} from '../lib/rules/integration/sorcererBloodMagic';
import { effectiveSpellRank,resolveSpellAttackRoll,resolveSpellSave,resolveSpellDC,applySpellIncapacitation } from '../lib/rules/integration/spellChecks';
import {validateSpellSaveOutcomes,resolveSpellSaveOutcome,settleSpellOutcomeConditions} from '../lib/rules/integration/spellSaveOutcomes';
import {validateSpellImmunity,isImmuneToSpell,applySpellSaveImmunity} from '../lib/rules/integration/spellImmunity';
import {resolveSpellArea,spellAreaShape,spellAreaTargets,validateSpellPoint} from '../lib/rules/integration/spellTargeting';
import {spellActionTraits,rollSpellDisruption,spellEffectImmunity,spellCastingIssue} from '../lib/rules/integration/spellDisruption';
import { loremasterEtudeOptions, counterPerformanceModes, planCounterPerformance, betterCounterResult, type CounterPerformanceResult } from '../lib/rules/integration/bardReactions';
import { bardSkillForAction, ownsBardFeat } from '../lib/rules/integration/bardFeatures';
import { beginHymn } from '../lib/rules/integration/bardHymn';
import {planSustainSummon,summonSustainReady,sustainConditionChoices,planSustainCondition,dismissSustainChoices,planNativeEffectLifecycle,compiledSustainChoices,planLiveCompiledSustain,eligibleAuraSustain} from '../lib/rules/integration/combatSustain';
import { OVERTURE_COMBAT_SKILLS, isBardComposition, clearBardComposition, applyBardCompositionCondition, lingeringCompositionOutcome, supportsLingeringComposition } from '../lib/rules/integration/bardComposition';
import {explicitConditionImmunity} from '../lib/rules/integration/creatureImmunity';
import {spellTargetCount,validateSpellTargetCount,resolveSpellTargetSelection} from '../lib/rules/integration/spellTargetSelection';
import {planMonsterSpellTargets} from '../lib/rules/integration/monsterSpellTargeting';
import {forceBarrageProjectiles,planProjectileAllocation,rollAllocatedProjectiles} from '../lib/rules/integration/spellAllocation';
import type {PlayerActionKind,BlastElement} from '../lib/playerRules';
import { CHAMPION_REACTIONS, championHitTargetEligible, championSelfishResistance, recordChampionSelfReaction, championReprisalDice, ironCommandEligible, ironCommandDecision, grandeurReveal, championDevotionStatistic, championAllyResistance, redemptionDecision } from '../lib/rules/progression/champion';
import { resolveContextualFeatCheck } from '../lib/rules/imports/runtimeModifiers';
import { maneuverWeaponItemModifier } from '../lib/rules/imports/wornItemModifiers';
import { inheritedActionCheckDegree,receivedAidBonus,waivesAidFailurePenalty } from '../lib/rules/imports/inheritedCheckEffects';
import {activeClassStance,stanceStrikeProblem} from '../lib/earlyClassFeatures';
import {eligibleSpellstrike,devisedForStrike,canDualWield,lowerFrightened,guidanceBonus,consumeGuidance,effectiveRunicWeapon,runicWeaponEligible,playerTurnActions,combineStrikePackets,baneAffected,withinSpellAura,medicineChoices,investigatorWeapon,strategicDice,stratagemAttributeDelta,swashbucklerPrecision,panacheAfterBravado,swashbucklerBravado,rangerPrecisionDice,knownKineticElements,blastElements,blastDamageDice,playerRecoveryDC,stylishBonus,rageDamageProfile,activeSkillStratagem,canOfferReaction,championReactionInRange,weaponHands,weaponHeld,weaponReady,availableHands,equipWeapon,equipShield,canReloadWeapon} from '../lib/playerRules';
import { assuranceResult, resolveSkillAssurance } from '../lib/rules/exploration/medicineFeats';
import { CastOption, buildCastOptions, heightenSpell, slotSummary } from '../lib/spellcasting';
import {applyWidenSpell} from '../lib/rules/spellcasting/wizardSpellshape';
import {planCastResources,planCastExecution,type CastSelection} from '../lib/rules/integration/spellCastResources';
import {availableCastCosts,resolveCastVariant} from '../lib/rules/integration/spellCastVariants';
import { spendArchetypeItem } from '../lib/dailyResources';
import { ArchetypeItemCounters } from './ArchetypeItemCounters';
import { withMarshalAura, stylishCombatantBonus } from '../lib/rules/integration/dedicationCombatEffects';
import { lookupTactic } from '../lib/pf2eRulesCompendium';
import { ActionListQuery, DEFAULT_ACTION_LIST_QUERY, matchesActionQuery } from '../lib/rulesFilter';
import { CombatActionFilter, PinButton, loadPinnedActions, savePinnedActions } from './CombatActionFilter';
import { getCharacterInitials, useTransparentTokenSrc } from '../lib/portraitRenderer';
import { getCombatantConditionSummary } from '../lib/conditionBadges';
import { RecallKnowledgeModal } from './RecallKnowledgeModal';
import { DM_DIM_TEXT_CLASS, DmTag, useDmMode } from '../lib/dmMode';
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
import {
  buildCombatantInspect,
  buildConsumableInspect,
  buildFeatInspect,
  buildSpellInspect,
  buildWeaponInspect,
  useInspect,
} from './InspectOverlay';

import { CombatAvatarThumb, CombatantStandeeToken } from './CombatBoardTokens';

export type { CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';
import { settleEncounter, type CombatCompletionPayload } from '../lib/rules/integration/encounterSettlement';

import type {ReviewedInitiativeAuthority} from '../lib/rules/integration/reviewedInitiativeReplacement';
import type {RestrictedSpellAuthority} from '../lib/rules/integration/restrictedSpellAuthority';

interface TacticalCombatBoardProps {
  encounter: CombatEncounterData;
  party: CharacterSheet[];
  worldFlags: string[];
  subtierTemplate?: 'none' | 'weak' | 'elite';
  onComplete: (payload: CombatCompletionPayload) => void;
  /** Scoped session checkpoint key; omitted for transient boards. */
  checkpointKey?: string;
  encounterStartSeconds?:number;
  reviewedInitiativeAuthority?: readonly ReviewedInitiativeAuthority[];
  restrictedSpellAuthority?: RestrictedSpellAuthority;
}

type MapLayerMode = 'art_rules' | 'rules_high' | 'clean_art';
type ActionTab = 'strikes' | 'move' | 'feats' | 'spells' | 'tactics' | 'log';

function useTacticalBoardController({
  encounter,
  party,
  worldFlags,
  subtierTemplate = 'none',
  checkpointKey,
  encounterStartSeconds,
  reviewedInitiativeAuthority = [],
  restrictedSpellAuthority,
  onComplete,
}: TacticalCombatBoardProps) {
  const { inspect, longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const encounterLevel = Math.round(party.reduce((sum, p) => sum + p.level, 0) / Math.max(1, party.length));

  const trustedAncestries=useMemo(()=>expectedAncestryAuthority(party),[party]);
  const trustedWornAcquisitions=useMemo(()=>expectedWornSaveAcquisitions(party),[party]);
  const trustedWornSkills=useMemo(()=>expectedEncounterWornSkills(party),[party]);
  const trustedEidolonWeapons=useMemo(()=>expectedEidolonWeaponLinks(party),[party]);
  const trustedEidolonArmor=useMemo(()=>expectedEidolonArmor(party),[party]);
  const trustedMonsterRoots=useMemo(()=>expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects),[encounter.enemies,worldFlags,encounter.flagEffects]);
  const [trustedStartSeconds]=useState(()=>encounterRoundSeconds(encounterStartSeconds,1));
  const checkpointIdentity=encounterCheckpointIdentity(encounterTimeScope(checkpointKey??'',trustedStartSeconds),encounter.id,encounter.creatureTemplates&&Object.keys(encounter.creatureTemplates).length?subtierTemplate+':'+JSON.stringify(Object.entries(encounter.creatureTemplates).sort()):subtierTemplate,party,worldFlags);
  // Freeze trusted encounter-start authority, never derive it from a restored snapshot.
  const [trustedDiehard]=useState(()=>expectedDiehardAcquisitions(party));
  const [initialRestrictedAuthority]=useState<RestrictedSpellAuthority>(()=>restrictedSpellAuthority??new Map());
  const [restoration,setRestoration]=useState(()=>{
    try{return checkpointKey?loadEncounterCheckpoint(localStorage,checkpointKey,checkpointIdentity,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard):{status:'empty' as const};}
    catch(e){return {status:'invalid' as const,reason:e instanceof Error?e.message:String(e)};}
  });
  const restored=restoration.status==='loaded'?restoration.value:undefined;
  const [checkpointWarning,setCheckpointWarning]=useState(restoration.status==='invalid'?restoration.reason:'');
  const [initBundle] = useState(() =>
    initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate, reviewedInitiativeAuthority)
  );
  const [combatantSnapshot, setCombatantSnapshot] = useState(() => restored?.snapshot??initialCombatantSnapshot(initBundle.combatants));
  const storedCombatants = combatantSnapshot.state;
  const tileMap=useMemo(()=>projectBattlefieldTiles(encounter,combatantSnapshot.receipts,storedCombatants),[encounter,combatantSnapshot.receipts,storedCombatants]);
  const setCombatants = useCallback((update: React.SetStateAction<Combatant[]>) => {
    setCombatantSnapshot(previous => updateLegacyCombatants(previous, state => typeof update === 'function' ? update(state) : update));
  }, []);
  const pilotSequence = useRef(restored?.sequence??0);
  const presentedPilotReceipts = useRef(restored?.presentedReceipts??0);
  const pilotBusyRef=useRef(false);
  const pilotOwnerRef=useRef<string|undefined>(restored?.snapshot.pending?restored.ownerId:undefined);
  const [pilotError,setPilotError]=useState('');
  const resolverPending=useMemo(()=>pendingCombatPrompt(combatantSnapshot),[combatantSnapshot]);
  // A moving Bless aura is derived from current positions, not copied into lasting buffs.
  const combatants=useMemo(()=>storedCombatants.map(c=>{
    if(c.defeated)return c;
    const inAura=(a:Combatant,r:number)=>withinSpellAura(r,creatureDistanceFt(a,c),checkCreatureLine(a,c,tileMap).blocked);
    const bane=storedCombatants.find(a=>a.side==='pc'&&c.side==='enemy'&&!a.defeated&&a.conditions.some(k=>k.name==='Bane Aura'&&k.affectedIds?.includes(c.id)&&inAura(a,k.auraRadiusFt??10)));
    if(c.side!=='pc')return bane?{...c,conditions:[...c.conditions,{name:'Baned' as const,value:1,sourceId:bane.id}]}:c;
    const marshal=(x:Combatant)=>withMarshalAura(x,storedCombatants,inAura);
    const aura=!hasCondition(c,'Blessed')&&storedCombatants.find(a=>a.side==='pc'&&!a.defeated&&a.conditions.some(k=>k.name==='Bless Aura'&&inAura(a,k.auraRadiusFt??15)));
    const runic=c.conditions.filter(k=>k.name==='Runic Weapon');
    const weapons=runic.length?c.weapons.map(w=>{const effects=runic.filter(k=>k.weaponId===w.id);return effects.length?effectiveRunicWeapon(w,Math.max(...effects.map(k=>k.value??1))):w;}):c.weapons;
    return marshal(aura||runic.length?{...c,weapons,conditions:aura?[...c.conditions,{name:'Blessed' as const,sourceId:aura.id}]:c.conditions}:c);
  }),[storedCombatants,tileMap]);
  const [turnIndex, setTurnIndex] = useState(()=>restored?restored.snapshot.state.findIndex(c=>c.id===restored.ownerId):0);
  const turnIndexRef = useRef<number>(turnIndex);
  turnIndexRef.current = turnIndex;
  const [round, setRound] = useState(restored?.round??1);
  const [selectedTargetId, setSelectedTargetId] = useState<string | null>(null);
  const [scoundrelStepDraft,setScoundrelStepDraft]=useState<{actorId:string;round:number;x:number;y:number}|null>(null);
  const [repositionDraft,setRepositionDraft]=useState<{actorId:string;targetId:string;assuranceSkill?:SkillKey}|null>(null);
  const [moveMode, setMoveModeRaw] = useState<BoardMoveMode>('none');
  /** Player's lethality choice for Strikes; a weapon used against its own nonlethal trait takes -2. */
  const [nonlethalStrikes, setNonlethalStrikes] = useState(false);
  const [moveAssurance,setMoveAssurance]=useState<{actorId:string;mode:'climb'|'tumble'|'quick_jump'}|null>(null);
  const setMoveMode=useCallback((mode:BoardMoveMode)=>{setMoveAssurance(null);setMoveModeRaw(mode);},[]);
  const [chargeDraft,setChargeDraft]=useState<ChargePreviewDraft|null>(null);
  const [reloadMoveChoice,setReloadMoveChoice]=useState<{actorId:string;weaponId:string}|null>(null);
  const [actionTab, setActionTab] = useState<ActionTab>('strikes');
  const [spellshapeActive,setSpellshapeActive]=useState<'reach'|'widen'|null>(null);
  const reachSpellActive=spellshapeActive==='reach',widenSpellActive=spellshapeActive==='widen';
  const setReachSpellActive=(active:boolean)=>setSpellshapeActive(active?'reach':null);
  const setWidenSpellActive=(active:boolean)=>setSpellshapeActive(active?'widen':null);
  const [rageChoice,setRageChoice]=useState<{actorId:string;free:boolean}|null>(null);
  const [blastChoice,setBlastChoice]=useState<{actorId:string;channel:boolean;targetId:string|null}|null>(null);
  const [medicineChoice,setMedicineChoice]=useState<{actorId:string;targetId:string;feat:ImportedFeat}|null>(null);
  const [runicTargetId,setRunicTargetId]=useState<string|null>(null);
  const [multiSpellTargetIds,setMultiSpellTargetIds]=useState<string[]>([]);
  const [spellstrikeTarget,setSpellstrikeTarget]=useState<{actorId:string;targetId:string;weaponId:string}|null>(null);

  // Dynamic per-square lighting state (mutable via Light & Darkness spells + Exploration Repeat a Spell!)
  const [storedLightSources, setLightSources] = useState<MapLightSource[]>(() => restored?.lightSources??[
    ...(encounter.lightSources ?? []),
    ...initBundle.extraLightSources,
  ]);
  const lightSources=useMemo(()=>combatLightsForState(storedLightSources,storedCombatants),[storedLightSources,storedCombatants]);
  const [darknessZones, setDarknessZones] = useState<DarknessZone[]>(() => restored?.darknessZones??encounter.darknessZones??[]);
  const [objectiveProgress, setObjectiveProgress] = useState<Record<string, number>>({});
  const [completedObjectiveIds, setCompletedObjectiveIds] = useState<string[]>([]);
  const [hazardsDisabled, setHazardsDisabled] = useState(false);

  // Pan & Pinch-Zoom Flip-Mat Viewport + Map Layer & Tile Inspector
  const { viewportRef, tilePx, pan, dragStateRef, centerCameraOn, focusActionAndReturn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp } = useTacticalCamera(encounter);
  const [mapLayerMode, setMapLayerMode] = useState<MapLayerMode>('art_rules');
  const [inspectedTile, setInspectedTile] = useState<{ x: number; y: number } | null>(null);

  // Collapsible UI Sections
  const [showCombatLog, setShowCombatLog] = useState<boolean>(true);
  const [showCompanionsBar, setShowCompanionsBar] = useState<boolean>(true);

  // Combat UX state (seeded with Exploration Activity Round-0 triggers!)
  const [logs, setLogs] = useState<CombatLogEntry[]>(() => restored?.logs??[
    {
      id: 'init-log',
      round: 1,
      actorName: 'Encounter',
      side: 'system',
      action: 'Initiative Rolled',
      detail: `${encounter.title} (${encounter.gridWidth}×${encounter.gridHeight} Flip-Mat · Ambient Light: ${encounter.ambientLight}).`,
    },
    ...initBundle.explorationLogs.map((entry, idx) => ({
      id: `exp-init-${idx}`,
      round: 1,
      actorName: entry.actorName,
      side: 'pc' as const,
      action: entry.summary,
      detail: entry.detail,
    })),
  ]);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [movingUnits, setMovingUnits] = useState<Record<string, number>>({});
  const [vfxEvents, setVfxEvents] = useState<CombatVfxEvent[]>([]);
  const [resultBanner, setResultBanner] = useState<CombatResultBanner | null>(null);
  const [overtureSkill,setOvertureSkill]=useState<SkillKey|undefined>();
  const [pendingSpellCast, setPendingSpellCast] = useState<{ spell: SpellEntry; actionCost: 1 | 2 | 3 } | null>(null);
  const [bloodMagicSelection,setBloodMagicSelection]=useState('');
  /** Which caster/slot the pending spell is cast from (set by initiateSpellCast, read when it resolves). */
  const [castRankChoice, setCastRankChoice] = useState<Record<string, number>>({});
  const castChoiceRef = useRef<CastSelection | null>(null);
  const [actionQuery, setActionQuery] = useState<ActionListQuery>(DEFAULT_ACTION_LIST_QUERY);
  const [pinnedActions, setPinnedActions] = useState<Record<string, string[]>>(() => loadPinnedActions());
  const [abilityAimDraft,setAbilityAimDraft]=useState<{kind:'breath'|'psi';mode?:PsiBurstMode;aim:{x:number;y:number}|null}|null>(null);
  const [boardAim,setBoardAim]=useState<{x:number;y:number}|null>(null);
  const [spellHoverTile, setSpellHoverTile] = useState<{ x: number; y: number } | null>(null);

  const bannerTimerRef = useRef<number | null>(null);
  const enemyStepDelayRef = useRef<number>(620);

  const [reactionQueue,setReactionQueue]=useState<PendingReaction[]>([]);
  const pendingReaction=reactionQueue[0]??null;
  const setPendingReaction=(reaction:PendingReaction|null)=>setReactionQueue(prev=>reaction?[...prev,reaction]:prev.slice(1));
  const [pendingHeroReroll, setPendingHeroReroll] = useState<PendingHeroReroll | null>(null);
  const [consumablesUsedByPc, setConsumablesUsedByPc] = useState<Record<string, string[]>>(restored?.consumablesUsedByPc??{});
  const [adjudicationNotes, setAdjudicationNotes] = useState<string[]>(restored?.adjudicationNotes??[]);
  const [showAdjudicate, setShowAdjudicate] = useState(false);
  const [adjNote, setAdjNote] = useState('');
  const [adjHpDelta, setAdjHpDelta] = useState<number>(0);
  const [adjCondition, setAdjCondition] = useState<'' | ConditionName>('');
  const [controlledUnitId, setControlledUnitId] = useState<string | null>(null);
  const [recallSelection,setRecallSelection]=useState<{targetId:string;hunterId?:string}|null>(null);
  const recallModalTargetId=recallSelection?.targetId??null;
  const setRecallModalTargetId=(id:string|null)=>setRecallSelection(id?{targetId:id}:null);
  const [battleOutcome, setBattleOutcome] = useState<'active' | 'victory' | 'defeat'>(restored?.outcome??'active');

  const turnOwner = (pilotOwnerRef.current?combatants.find(c=>c.id===pilotOwnerRef.current):undefined)??combatants[turnIndex];
  const checkpointBlocked=restoration.status==='invalid';
  const linkedCompanions = useMemo(
    () =>
      turnOwner && turnOwner.side === 'pc' && !turnOwner.masterCombatantId
        ? combatants.filter((c) => c.masterCombatantId === turnOwner.id && !c.defeated)
        : [],
    [combatants, turnOwner]
  );
  const activeCombatant = useMemo(() => {
    if (turnOwner && turnOwner.side === 'pc' && controlledUnitId) {
      const match = linkedCompanions.find((c) => c.id === controlledUnitId);
      if (match) return match;
    }
    return turnOwner;
  }, [turnOwner, controlledUnitId, linkedCompanions]);

  const getEffectiveActions = (unit: Combatant | undefined): number => {
    if (!unit) return 0;
    if (unit.companionKind === 'eidolon') {
      const master = combatants.find((c) => c.id === unit.masterCombatantId);
      return (master?.actionsRemaining ?? 0) + (unit.tandemBonusAction ? 1 : 0);
    }
    return unit.actionsRemaining + (unit.tandemBonusAction ? 1 : 0);
  };

  const activeActionsRemaining = getEffectiveActions(activeCombatant);
  const canPay=(unit:Combatant,cost:number,kind:PlayerActionKind='ordinary')=>!!planCombatActionDebit(combatants,unit.id,cost,0,kind);
  const ownerActionsRemaining = getEffectiveActions(turnOwner);
  const selectedTarget = combatants.find((c) => c.id === selectedTargetId) ?? null;

  const pushLog = (entry: Omit<CombatLogEntry, 'id' | 'round'>) => {
    setLogs((prev) => [
      { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, round },
      ...prev.slice(0, 80),
    ]);
  };

  const previewRaiseShield = useMemo(() => activeCombatant?.shield && !pendingReaction && !pendingHeroReroll && battleOutcome === 'active'
    ? previewBasicAction(combatantSnapshot, shieldRequest('preview:shield', activeCombatant.id)) : null,
    [activeCombatant, pendingReaction, pendingHeroReroll, battleOutcome, combatantSnapshot]);
  const canRaiseShield = previewRaiseShield?.route === 'resolver' && previewRaiseShield.result.allowed;
  const raiseShield = () => {
    if (!activeCombatant || !canRaiseShield) return;
    const request = shieldRequest('board:shield:' + (++pilotSequence.current), activeCombatant.id);
    const expectedRevision = combatantSnapshot.revision;
    setSpellshapeActive(null);
    setCombatantSnapshot(previous => executeBasicAction(previous, request, expectedRevision));
  };
  const previewStand = useMemo(() => activeCombatant && hasCondition(activeCombatant,'Prone') && !pendingReaction && !pendingHeroReroll && battleOutcome==='active'
    ? previewBasicAction(combatantSnapshot,standRequest('preview:stand',activeCombatant.id)) : null,
    [activeCombatant,pendingReaction,pendingHeroReroll,battleOutcome,combatantSnapshot]);
  const canStand = previewStand?.route==='resolver' && previewStand.result.allowed;
  const stand = () => {
    if(!activeCombatant||!canStand)return;
    const request=standRequest('board:stand:'+(++pilotSequence.current),activeCombatant.id);
    const expectedRevision=combatantSnapshot.revision;
    setSpellshapeActive(null);
    setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision));
  };
  // Ownership is classified before dispatch, never after a failed execution.
  // Aura and Runic Weapon are still render projections. Do not route a
  // transaction through raw state when it would miss a dynamic modifier.
  const boardStrikeGeometry=():GroundGeometry=>{
    const base={encounter,tileMap};
    if(!turnOwner||storedCombatants.some(c=>c.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return base;
    return {...base,strike:{encounter,tileMap,lightSources,darknessZones,round,nowSeconds:encounterRoundSeconds(trustedStartSeconds,round),turnOwnerId:pilotOwnerRef.current??turnOwner.id,defensiveWindows:true,outcomeWindows:true}};
  };
  const dispatchBoardTransaction=(request:ActionRequest,geometry:GroundGeometry)=>{
    if(checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||battleOutcome!=='active')return false;
    const expected=combatantSnapshot.revision;
    const result=dispatchCombatAction(combatantSnapshot,request,expected,geometry,new SeededRandom(Math.floor(Math.random()*0x100000000)));
    if(result.route.route!=='resolver'||!['completed','pending','disrupted'].includes(result.route.result.status)){
      pushLog({actorName:'Rules engine',side:'system',action:'Action rejected',detail:result.route.route==='resolver'&&result.route.result.status==='rejected'?result.route.result.issues.map(i=>i.message).join('; '):'Action was not committed.'});
      return false;
    }
    pilotBusyRef.current=true;
    pilotOwnerRef.current=turnOwner?.id;
    setPilotError('');
    setSpellshapeActive(null);
    setCombatantSnapshot(previous=>previous.revision===expected?result.snapshot:previous);
    return true;
  };
  const respondToPilot=(choiceId:string|null)=>{
    if(!resolverPending||pilotBusyRef.current)return;
    const geometry=boardStrikeGeometry();
    if(!geometry.strike){setPilotError('Reaction geometry is unavailable. No changes have been committed.');return;}
    const decision=combatPromptDecision(resolverPending,choiceId);
    const result=resumeCombatAction(combatantSnapshot,decision,resolverPending.revision,geometry,new SeededRandom(0));
    if(result.route.route!=='resolver'||!['completed','pending','disrupted'].includes(result.route.result.status)){
      setPilotError(result.route.route==='resolver'&&result.route.result.status==='rejected'?result.route.result.issues.map(i=>i.message).join('; '):'Reaction could not be committed.');
      return;
    }
    pilotBusyRef.current=true;setPilotError('');
    setCombatantSnapshot(previous=>previous.revision===resolverPending.revision?result.snapshot:previous);
  };
  // Preserve the actual turn owner across a Dying initiative reorder.
  useEffect(()=>{
    pilotBusyRef.current=false;
    if(!resolverPending&&pilotOwnerRef.current){
      const index=storedCombatants.findIndex(c=>c.id===pilotOwnerRef.current);
      if(index>=0){turnIndexRef.current=index;setTurnIndex(index);}
      pilotOwnerRef.current=undefined;
    }
  },[combatantSnapshot]);
  // Enemy reactions follow the existing automatic policy. Player reactions
  // use explicit choices; never call the old callback-based reaction queue.
  useEffect(()=>{
    if(resolverPending?.reactorSide==='enemy'&&!pilotError){
      const timer=setTimeout(()=>respondToPilot(resolverPending.choices[0].id),180);
      return ()=>clearTimeout(timer);
    }
  },[resolverPending?.windowId,resolverPending?.revision,pilotError]);
  const dispatchGroundMove=(actor:Combatant,mode:ResolverMoveMode,x:number,y:number,path?:readonly string[])=>{
    if(resolverPending||pilotBusyRef.current)return true;
    const geometry=boardStrikeGeometry();
    const plan=planGroundMovement(combatantSnapshot.state,actor.id,mode,x,y,geometry,path);
    if(plan.route==='legacy')return false;
    if(pendingReaction||pendingHeroReroll||battleOutcome!=='active')return true;
    if(plan.route==='rejected'){
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const request=moveRequest('board:move:'+(++pilotSequence.current),actor.id,mode,x,y,path);
    const preview=previewBasicAction(combatantSnapshot,request,geometry);
    if(preview.route!=='resolver'||!preview.result.allowed){
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const expectedRevision=combatantSnapshot.revision;
    if(geometry.strike){if(!dispatchBoardTransaction(request,geometry)&&actor.side==='enemy')handleEndTurn();}
    else setCombatantSnapshot(previous=>executeBasicAction(previous,request,expectedRevision,geometry));
    return true;
  };
  // Publish presentation only after React commits the authoritative snapshot.
  useEffect(() => {
    const receipts = combatantSnapshot.receipts.slice(presentedPilotReceipts.current);
    presentedPilotReceipts.current = combatantSnapshot.receipts.length;
    for (const receipt of receipts) {
      const actor = combatantSnapshot.state.find(c => c.id === receipt.request.actorId);
      if(!actor)continue;
      setReachSpellActive(false);
      // Presentation is derived from newly committed events, including nested
      // reactions. Enemy AC is deliberately not printed in player-facing logs.
      for(const change of receipt.changes){
        if(change.type!=='strike.shield')continue;
        const defender=combatantSnapshot.state.find(c=>c.id===change.entityId);
        if(defender){
          playSfx('shieldBlock');
          pushLog({actorName:defender.name,side:defender.side,action:'Shield Block',detail:'Shield HP: '+change.data.hp+(change.data.broken?' (broken)':'')+'.'});
        }
      }
      for(const event of receipt.events){
        const a=combatantSnapshot.state.find(c=>c.id===event.actorId),t=combatantSnapshot.state.find(c=>c.id===event.targetIds[0]);
        if(event.type==='check.after'&&event.actionId==='basic:strike'&&a&&t){
          const degree=event.data.degree as DegreeOfSuccess|undefined;
          const detail=degree?'Rolled '+event.data.total+' — '+degreeLabel(degree):'Visibility flat check failed.';
          pushLog({actorName:a.name,side:a.side,action:event.instance?.mode==='reaction'?'Reactive Strike':'Strike',detail,degree});
          if(!degree||degree==='failure'||degree==='criticalFailure'){playSfx('miss');spawnFloat(t.x,t.y,'MISS','miss');}
        }
        if(event.actionId==='critical-specialization'&&event.type==='condition.apply'&&a&&t){
          spawnFloat(t.x,t.y,String(event.data.condition),'condition');
          pushLog({actorName:a.name,side:a.side,action:'Critical specialization',detail:t.name+' gains '+String(event.data.condition)+'.'});
        }
        if(event.type==='damage.after'&&event.actionId==='creature:bone-armor'&&a&&t){
          const amount=Number(event.data.amount);
          const col=vfxColorForDamageType('piercing');
          spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:t.x,toY:t.y,color:col.primary,secondaryColor:col.secondary,damageType:'piercing',affectedCells:cellsForCombatant(t),diceCount:2},760);
          spawnFloat(t.x,t.y,'-'+amount,amount?'hit':'miss');
          pushLog({actorName:a.name,side:a.side,action:'Bone Armor',detail:t.name+' takes '+amount+' piercing damage.'});
        }
        if(event.type==='damage.after'&&event.actionId==='basic:strike'&&a&&t){
          const amount=Number(event.data.amount);
          const strikeDmgType=typeof event.data.damageType==='string'?event.data.damageType:a.weapons[0]?.damageType??'slashing';
          const strikeCol=vfxColorForDamageType(strikeDmgType);
          const strikeDice=Math.max(1,a.weapons[0]?.damageDice??1);
          const strikeDefenses=defenseOverlayItemsFromEventData(event.data);
          const strikeImmune=strikeDefenses.some(d=>d.kind==='immunity')&&amount===0;
          spawnVfx({kind:'damage_icons',fromX:a.x,fromY:a.y,toX:t.x,toY:t.y,color:strikeCol.primary,secondaryColor:strikeCol.secondary,damageType:strikeDmgType,affectedCells:cellsForCombatant(t),diceCount:strikeDice},760);
          if(strikeDefenses.length>0)spawnDefenseOverlay(t,strikeDefenses);
          playSfx(strikeImmune?'miss':'hit');spawnFloat(t.x,t.y,strikeImmune?'IMMUNE!':'-'+amount,strikeImmune?'miss':'hit');
          pushLog({actorName:a.name,side:a.side,action:'Damage',detail:strikeImmune?t.name+' is immune to the damage.':t.name+' takes '+amount+' damage.'});
          showResultBanner({actorName:a.name,actionName:event.instance?.mode==='reaction'?'Reactive Strike':'Strike',headline:strikeImmune?t.name+' Immune':'Hit '+t.name,highlightValue:strikeImmune?'IMMUNE':'-'+amount+' HP',detail:strikeImmune?t.name+' is immune to the damage.':t.name+' takes '+amount+' damage.',tone:strikeImmune?'info':'hit'});
        }
      }
      if(receipt.request.actionId===DRINK_CHALICE){
        const change=receipt.changes.find(c=>c.type==='thaumaturge.chalice');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        pushLog({actorName:actor.name,side:actor.side,action:'Drink from the Chalice',detail:receipt.status==='disrupted'?'Action disrupted.':(target?.name??'Ally')+(change?.data.mode==='drain'?' drinks deeply (up to '+(3*actor.level)+' HP restored).':' sips (up to '+Math.max(3,actor.level)+' temporary HP).')});
      }
      if(receipt.request.actionId===FLING_MAGIC){
        const save=receipt.events.find(e=>e.actionId===FLING_MAGIC&&e.type==='check.degree');
        const damage=receipt.events.find(e=>e.actionId===FLING_MAGIC&&e.type==='damage.after');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const detail=receipt.status==='disrupted'?'Action disrupted.':save?degreeLabel(save.data.degree as DegreeOfSuccess)+' Reflex save · '+String(damage?.data.amount??0)+' '+String(damage?.data.damageType??'')+' damage.':'Visibility flat check failed.';
        if(target&&damage){const type=String(damage.data.damageType);const col=vfxColorForDamageType(type);spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType:type,affectedCells:cellsForCombatant(target),diceCount:1},760);spawnFloat(target.x,target.y,'-'+String(damage.data.amount),Number(damage.data.amount)?'hit':'miss');}
        pushLog({actorName:actor.name,side:actor.side,action:'Fling Magic',detail});
      }
      if(receipt.request.actionId===EXPLOIT_VULNERABILITY){
        const result=receipt.events.find(e=>e.actionId===EXPLOIT_VULNERABILITY&&e.data.kind==='skill');
        const degree=result?.data.degree as DegreeOfSuccess|undefined;
        pushLog({actorName:actor.name,side:actor.side,action:'Exploit Vulnerability',detail:degree?degreeLabel(degree)+' '+String(result?.data.discovery??'')+(actor.exploitPending?' — choose vulnerability.':actor.exploitedVulnerability?' — '+actor.exploitedVulnerability.type+'.':' — Off-Guard until next turn.'): 'Action disrupted.',degree});
      }
      if(presentSpellReceipt(receipt,actor,combatantSnapshot.state,{pushLog,spawnFloat,spawnVfx,spawnSaveOverlay,spawnDefenseOverlay,spawnImmunityOverlay,focusActionAndReturn,showResultBanner}))continue;
      if(receipt.request.actionId==='basic:raise-shield'&&receipt.status==='completed')
        pushLog({actorName:actor.name,side:actor.side,action:'Raise Shield (1◆)',detail:'+'+(actor.shield?.acBonus??0)+' circumstance AC.'});
      else if(receipt.request.actionId===SUDDEN_CHARGE){
        const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
        if(move&&typeof move.fromX==='number'&&typeof move.fromY==='number'){triggerUnitSlide([actor.id],move.fromX,move.fromY,actor.x,actor.y,actor.side);playSfx('move');}
        pushLog({actorName:actor.name,side:actor.side,action:'Sudden Charge (2◆)',detail:receipt.status==='disrupted'?'Interrupted; completed movement retained.':'Charge ended at ('+actor.x+', '+actor.y+').'});
      }
      else if(receipt.request.actionId===RUNNING_RELOAD){
        const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
        const reload=receipt.changes.find(c=>c.type==='equipment.change');
        if(move&&typeof move.fromX==='number'&&typeof move.fromY==='number'){triggerUnitSlide([actor.id],move.fromX,move.fromY,actor.x,actor.y,actor.side);playSfx('move');}
        pushLog({actorName:actor.name,side:actor.side,action:'Running Reload (1◆)',detail:receipt.status==='disrupted'?'Interrupted; completed movement retained.':'Moved and reloaded '+String(reload?.data.name??'weapon')+'.'});
      }
      else if(receipt.request.actionId===QUICK_DRAW){
        const drawn=receipt.changes.find(c=>c.type==='equipment.change');
        pushLog({actorName:actor.name,side:actor.side,action:'Quick Draw (1◆)',detail:receipt.status==='disrupted'?(drawn?'Weapon drawn; Strike interrupted.':'Draw disrupted; action spent.'):'Drew '+String(drawn?.data.name??'weapon')+' and made a Strike.'});
      }
      else if([CROSSBOW_ACE_COVER,CROSSBOW_ACE_DIVERSION,'basic:draw','basic:stow','basic:reload','basic:grip-two','basic:grip-one','basic:release-grip'].includes(receipt.request.actionId)){
        const change=receipt.changes.find(c=>c.type==='equipment.change');
        const action=receipt.request.actionId===CROSSBOW_ACE_DIVERSION?'Crossbow Ace (Spoken Diversion + Reload)':receipt.request.actionId===CROSSBOW_ACE_COVER?'Crossbow Ace (Take Cover + Reload)':receipt.request.actionId==='basic:draw'?'Draw':receipt.request.actionId==='basic:stow'?'Stow':receipt.request.actionId==='basic:reload'?'Reload':receipt.request.actionId==='basic:grip-two'?'Two-hand grip (1◆)':receipt.request.actionId==='basic:grip-one'?'One-hand grip (1◆)':'Release grip (free)';
        if(receipt.request.actionId===CROSSBOW_ACE_DIVERSION){
          const diversion=receipt.events.find(e=>e.data.kind==='diversion');
          if(diversion)pushLog({actorName:actor.name,side:actor.side,action:'Create a Diversion',detail:diversion.data.disrupted===true?'Distracting words disrupted.':`Deception ${diversion.data.total} vs Perception DC ${diversion.data.dc}: ${diversion.data.success?'attention diverted; observed again before reload':'failed to distract'}. Target is alert to further attempts for 1 minute.`});
        }
        pushLog({actorName:actor.name,side:actor.side,action,detail:receipt.status==='disrupted'?(receipt.request.actionId==='basic:release-grip'?'Release disrupted.':'Manipulate action disrupted; action spent.'):String(change?.data.name??'Equipment updated')});
      }
      else if(['basic:step','basic:stride','basic:fly','basic:crawl'].includes(receipt.request.actionId)){
        const move=receipt.changes.find(c=>c.type==='ground.move')?.data;
        if(!move||typeof move.fromX!=='number'||typeof move.fromY!=='number'){
          if(receipt.status==='disrupted')pushLog({actorName:actor.name,side:actor.side,action:'Movement interrupted',detail:'Could not leave the starting square.'});
          continue;
        }
        const ms=triggerUnitSlide([actor.id],move.fromX,move.fromY,actor.x,actor.y,actor.side);
        if(actor.side==='enemy')enemyStepDelayRef.current=ms+260;
        playSfx('move');
        pushLog({actorName:actor.name,side:actor.side,action:receipt.request.actionId==='basic:step'?'Step':receipt.request.actionId==='basic:fly'?'Fly':receipt.request.actionId==='basic:crawl'?'Crawl':'Stride',
          detail:(receipt.status==='disrupted'?'Interrupted at (':'Moved to (')+actor.x+', '+actor.y+') at '+actor.zFt+' ft elevation.'});
      }
      else if(receipt.request.actionId===PACK_SEEK){
        pushLog({actorName:actor.name,side:actor.side,action:'Seek (1◆)',detail:'Searches the nearby area.',isSecret:true,gmDetail:receipt.changes.filter(c=>c.type==='pack.seek').map(c=>String(c.data.next)+' '+c.entityId).join('; ')||'No new detection.'});
      }
      else if(receipt.request.actionId===MONSTER_GRAB){
        const result=receipt.changes.find(c=>c.type==='monster.grab');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const outcome=String(result?.data.degree??'unresolved'),renew=result?.data.renew===true;
        const success=outcome==='success'||outcome==='criticalSuccess';
        if(target&&success)spawnFloat(target.x,target.y,renew?'HOLD RENEWED':outcome==='criticalSuccess'?'RESTRAINED':'GRABBED','condition');
        pushLog({actorName:actor.name,side:actor.side,action:'Grab (1◆)',detail:(target?.name??'Creature')+': '+(renew?'hold renewed without a check':outcome)+'.'});
      }
      else if([MIST_CONSTRICT,WOLF_WORRY,MORAY_PHARYNGEAL_JAWS].includes(receipt.request.actionId)){
        const moray=receipt.request.actionId===MORAY_PHARYNGEAL_JAWS,worry=receipt.request.actionId===WOLF_WORRY;
        const action=moray?'Pharyngeal Jaws (2◆)':worry?'Worry (1◆)':'Constrict (1◆)';
        const damageType=moray||worry?'piercing':'bludgeoning';
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const amount=Number(receipt.events.find(e=>e.type==='damage.after')?.data.amount??0);
        const save=receipt.events.find(e=>e.type==='check.degree')?.data.degree;
        if(target){const col=vfxColorForDamageType(damageType);spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:col.primary,secondaryColor:col.secondary,damageType,affectedCells:cellsForCombatant(target),diceCount:1},760);spawnFloat(target.x,target.y,'-'+amount,amount?'hit':'miss');}
        pushLog({actorName:actor.name,side:actor.side,action,detail:(target?.name??'Creature')+' takes '+amount+' '+damageType+' damage.'+(save?' Fortitude: '+String(save)+'.':'')+(moray&&target&&pharyngealJawsBonus(actor,target)?' Escape DC increases by 2 while held.':'')});
      }
      else if(receipt.request.actionId===ACTIVATE_DEFENSES){
        const target=combatantSnapshot.state.find(c=>c.id===(receipt.request.targetIds[0]??actor.id));
        if(target)spawnFloat(target.x,target.y,'+2 AC','condition');
        pushLog({actorName:actor.name,side:actor.side,action:'Activate Defenses (1◆)',detail:(target?.name??actor.name)+' gains +2 circumstance AC until the source’s next turn or separation.'});
      }
      else if(receipt.request.actionId===WOLF_KNOCKDOWN){
        const result=receipt.changes.find(c=>c.type==='wolf.knockdown');
        pushLog({actorName:actor.name,side:actor.side,action:'Knockdown (1◆)',detail:String(result?.data.degree??'Resolved')+'; '+String(result?.data.amount??0)+' rolled bludgeoning damage.'});
      }
      else if(receipt.request.actionId===ASTRAL_POUNCE){
        const hits=receipt.events.filter(e=>e.type==='damage.after');
        pushLog({actorName:actor.name,side:actor.side,action:'Astral Pounce (2◆)',detail:(receipt.status==='disrupted'?'Interrupted; ':'')+hits.map(e=>String(combatants.find(c=>c.id===e.targetIds[0])?.name??'Creature')+': '+String(e.data.amount)+' damage; ').join('')+'Ended at ('+actor.x+', '+actor.y+').'});
      }
      else if(receipt.request.actionId===ASTRAL_BLINK){
        spawnFloat(actor.x,actor.y,'ASTRAL BLINK','info');
        pushLog({actorName:actor.name,side:actor.side,action:'Astral Blink (1◆)',detail:'Teleported to ('+actor.x+', '+actor.y+').'});
      }
      else if(receipt.request.actionId===HEFT_CRATE){
        const hits=receipt.events.filter(e=>e.type==='damage.after');
        pushLog({actorName:actor.name,side:actor.side,action:'Heft Crate (2◆)',detail:'Crate breaks; area is difficult terrain. '+hits.map(e=>String(combatants.find(c=>c.id===e.targetIds[0])?.name??'Creature')+': '+String(e.data.amount)+' damage').join('; ')});
      }
      else if(receipt.request.actionId===GUARD_RELOAD){
        playSfx('click');pushLog({actorName:actor.name,side:actor.side,action:'Reload (1◆)',detail:'Reloaded Crossbow with a carried bolt.'});
      }
      else if(receipt.request.actionId==='creature:dockhand-draw-bottle'){
        const weaponId=receipt.changes.find(c=>c.type==='dockhand.bottle-draw')?.data.weaponId;
        const label=actor.weapons.find(w=>w.id===weaponId)?.name??'Bottle';
        pushLog({actorName:actor.name,side:actor.side,action:'Draw '+label+' (1◆)',detail:'Draws one carried '+label.toLowerCase()+'.'});
      }
      else if(receipt.request.actionId==='creature:wisp-go-dark'){
        pushLog({actorName:actor.name,side:actor.side,action:'Go Dark (1◆)',detail:wispDarkState(actor)?'Glow extinguished; Wisp is invisible.':'Glow reignited.'});
      }
      else if(receipt.request.actionId==='creature:wisp-feed-on-fear'){
        const amount=receipt.changes.find(c=>c.type==='wisp.feed')?.data.amount;
        playSfx('heal');pushLog({actorName:actor.name,side:actor.side,action:'Feed on Fear (1◆)',detail:'Rolled '+String(amount??0)+' healing (limited by maximum HP).'});
      }
      else if(receipt.request.actionId==='basic:stand'){
        spawnFloat(actor.x,actor.y,'STOOD UP','info');
        pushLog({actorName:actor.name,side:actor.side,action:'Stand (1◆)',detail:'Stood up from Prone.'});
        // Stationary move triggers at completion. Legacy reaction execution is
        // still outside the resolver; do not pretend this is a resumable window.
        triggerReactiveStrikes(actor,actor,'Stand','stationary');
      }
    }
  }, [combatantSnapshot]);

  // Checkpoint after committed state and receipt presentation. Callback-based
  // legacy decisions cannot be serialized; keep the last stable checkpoint.
  useEffect(()=>{
    if(!checkpointKey||checkpointBlocked||!turnOwner||pendingReaction||pendingHeroReroll)return;
    const value:EncounterCheckpoint={version:1,identity:checkpointIdentity,snapshot:combatantSnapshot,
      ownerId:pilotOwnerRef.current??turnOwner.id,round,sequence:pilotSequence.current,
      presentedReceipts:presentedPilotReceipts.current,lightSources:storedLightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,outcome:battleOutcome};
    try{saveEncounterCheckpoint(localStorage,checkpointKey,value,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard);setCheckpointWarning('');}
    catch(e){setCheckpointWarning('Encounter checkpoint not saved: '+(e instanceof Error?e.message:String(e)));}
  },[checkpointKey,checkpointIdentity,trustedAncestries,trustedMonsterRoots,trustedWornAcquisitions,trustedWornSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,trustedDiehard,checkpointBlocked,combatantSnapshot,turnOwner?.id,round,lightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,battleOutcome,pendingReaction,pendingHeroReroll]);

  const spawnFloat = (x: number, y: number, text: string, tone: FloatingText['tone']) => {
    const id = `ft-${Date.now()}-${Math.random()}`;
    setFloatingTexts((prev) => [...prev, { id, x, y, text, tone }]);
    window.setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((f) => f.id !== id));
    }, 1650);
  };

  const spawnVfx = (fx: Omit<CombatVfxEvent, 'id'>, durationMs = 760) => {
    const id = `vfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const totalDurationMs = computeVfxDurationMs(fx.affectedCells, durationMs, fx.diceCount);
    setVfxEvents((prev) => [...prev, { ...fx, id }]);
    window.setTimeout(() => {
      setVfxEvents((prev) => prev.filter((e) => e.id !== id));
    }, totalDurationMs);
  };

  const spawnSaveOverlay = (
    unit: Pick<Combatant, 'x' | 'y' | 'size' | 'spaceSquares'>,
    degree: DegreeOfSuccess,
    saveType?: 'fortitude' | 'reflex' | 'will',
    delayMs = 0
  ) => {
    const center = vfxFootprintCenter(unit);
    spawnVfx(
      {
        kind: 'save_badge',
        fromX: center.x,
        fromY: center.y,
        toX: center.x,
        toY: center.y,
        color: '#38BDF8',
        saveDegree: degree,
        saveType,
        ...(delayMs > 0 ? { affectedCells: [{ x: center.x, y: center.y, delayMs }] } : {}),
      },
      1240
    );
  };

  const spawnDefenseOverlay = (
    unit: Pick<Combatant, 'x' | 'y' | 'size' | 'spaceSquares'>,
    defenseItems: DefenseOverlayItem[]
  ) => {
    if (defenseItems.length === 0) return;
    const center = vfxFootprintCenter(unit);
    spawnVfx(
      {
        kind: 'defense_badge',
        fromX: center.x,
        fromY: center.y,
        toX: center.x,
        toY: center.y,
        color:
          defenseItems[0].kind === 'weakness'
            ? '#FB923C'
            : defenseItems[0].kind === 'resistance'
            ? '#60A5FA'
            : '#C084FC',
        defenseItems,
      },
      1240
    );
  };

  const spawnImmunityOverlay = (unit: Pick<Combatant, 'x' | 'y' | 'size' | 'spaceSquares'>) => {
    spawnDefenseOverlay(unit, [{ kind: 'immunity', label: 'IMMUNE' }]);
  };

  const showResultBanner = (banner: Omit<CombatResultBanner, 'id'>, durationMs = 2600) => {
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    const id = `ban-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setResultBanner({ ...banner, id });
    bannerTimerRef.current = window.setTimeout(() => {
      setResultBanner((cur) => (cur?.id === id ? null : cur));
    }, durationMs);
  };

  // Strict Map Edge Clamping — never allows dragging or zooming past the Flip-Mat border!

  // Trigger smooth sliding token animation + fading path trail + camera framing
  const triggerUnitSlide = (
    unitIds: string[],
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    side: 'pc' | 'enemy' | 'ally'
  ): number => {
    const distTiles = Math.hypot(toX - fromX, toY - fromY);
    const durMs = Math.round(Math.min(950, Math.max(420, distTiles * 125)));
    setMovingUnits((prev) => {
      const next = { ...prev };
      for (const id of unitIds) next[id] = durMs;
      return next;
    });
    window.setTimeout(() => {
      setMovingUnits((prev) => {
        const next = { ...prev };
        for (const id of unitIds) {
          if (next[id] === durMs) delete next[id];
        }
        return next;
      });
    }, durMs + 90);

    spawnVfx(
      {
        kind: 'move_trail',
        fromX,
        fromY,
        toX,
        toY,
        color: side === 'enemy' ? '#E26A66' : '#62C38E',
      },
      durMs + 360
    );
    focusActionAndReturn([{ x: fromX, y: fromY }, { x: toX, y: toY }], durMs + 340);
    return durMs;
  };

  // Clean up banner timer on unmount
  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setControlledUnitId(null);
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    if (turnOwner && !turnOwner.defeated) {
      centerCameraOn(turnOwner.x, turnOwner.y);
      if (turnOwner.side === 'pc' && (!selectedTarget || selectedTarget.defeated)) {
        const nearestEnemy = combatants
          .filter((c) => c.side === 'enemy' && !c.defeated)
          .sort(
            (a, b) =>
              creatureDistanceFt(turnOwner,a) -
              creatureDistanceFt(turnOwner,b)
          )[0];
        if (nearestEnemy) setSelectedTargetId(nearestEnemy.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnIndex]);


  // Spell Target Selection helper info (valid tokens & live AoE/Cone/Line/Emanation preview cells with LoE!)
  const spellTargetingInfo = useMemo(() => buildSpellTargetingPreview({ pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile }), [pendingSpellCast, activeCombatant, combatants, tileMap, encounter, reachSpellActive, widenSpellActive, spellHoverTile]);

  // Check victory / defeat (only primary PCs count toward party defeat, not minions/companions)
  useEffect(() => {
    if (battleOutcome !== 'active') return;
    const liveEnemies = combatants.filter((c) => c.side === 'enemy' && !c.defeated);
    const livePcs = combatants.filter(
      (c) => c.side === 'pc' && !c.masterCombatantId && !c.defeated && !hasCondition(c, 'Dying') && !(c.currentHp===0&&hasCondition(c,'Unconscious'))
    );
    if (liveEnemies.length === 0) {
      setBattleOutcome('victory');
      playSfx('victory');
    } else if (livePcs.length === 0) {
      setBattleOutcome('defeat');
    }
  }, [combatants, battleOutcome]);

  // Survive-rounds secondary objectives auto-complete once the target round is reached
  useEffect(() => {
    if (battleOutcome !== 'active' || !encounter.objectives?.length) return;
    for (const obj of encounter.objectives) {
      if (obj.kind !== 'survive_rounds' || completedObjectiveIds.includes(obj.id)) continue;
      const targetRounds = obj.requiredSuccesses ?? 3;
      if (round >= targetRounds) {
        setCompletedObjectiveIds((prev) => (prev.includes(obj.id) ? prev : [...prev, obj.id]));
        pushLog({
          actorName: 'Objective Complete',
          side: 'system',
          action: obj.title,
          detail: obj.completionText,
        });
        if (obj.tacticalReward === 'pc_blessed') {
          setCombatants((prev) =>
            prev.map((c) =>
              c.side === 'pc' && !c.defeated
                ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Blessed' }) }
                : c,
            ),
          );
        }
        if (obj.endsCombatOnComplete) {
          setBattleOutcome('victory');
          playSfx('victory');
        }
      }
    }
  }, [round, battleOutcome, encounter.objectives, completedObjectiveIds]);

  const handleAttemptObjective = (obj: CombatObjective) => {
    if (!activeCombatant || activeCombatant.side !== 'pc' || battleOutcome !== 'active') return;
    if (completedObjectiveIds.includes(obj.id)) return;
    if (obj.maxRound && round > obj.maxRound) return;
    const cost = obj.actions ?? 1;
    if (activeCombatant.actionsRemaining < cost) return;

    if (typeof obj.x === 'number' && typeof obj.y === 'number') {
      const dist = creatureDistanceFt(activeCombatant,{x:obj.x,y:obj.y,zFt:0});
      if (dist > (obj.rangeFt ?? 10)) return;
    }

    const skills = obj.skills && obj.skills.length > 0 ? obj.skills : (['thievery'] as const);
    let chosenSkill = skills[0];
    let bestMod = -99;
    for (const sk of skills) {
      const m = getEffectiveSkill(activeCombatant, sk);
      if (m > bestMod) {
        bestMod = m;
        chosenSkill = sk;
      }
    }
    const dc = obj.dc ?? 18;
    const nat = rollD20();
    const total = nat + bestMod;
    const deg = evaluateDegreeOfSuccess(nat, total, dc);
    const gain = deg === 'criticalSuccess' ? 2 : deg === 'success' ? 1 : 0;
    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : 2);
    const nextProg = (objectiveProgress[obj.id] ?? 0) + gain;
    const nowComplete = gain > 0 && nextProg >= req;

    setCombatants((prev) =>
      prev.map((c) => {
        let updated = c.id === activeCombatant.id ? { ...c, actionsRemaining: Math.max(0, c.actionsRemaining - cost) } : c;
        if (nowComplete) {
          if (obj.tacticalReward === 'strip_enemy_resistance' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, resistances: [] };
          } else if (obj.tacticalReward === 'enemies_frightened_1' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Frightened', value: 1 }) };
          } else if (obj.tacticalReward === 'pc_blessed' && updated.side === 'pc' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Blessed' }) };
          } else if (obj.tacticalReward === 'enemy_boss_off_guard' && updated.side === 'enemy' && !updated.defeated) {
            updated = { ...updated, conditions: addOrUpdateCondition(updated.conditions, { name: 'Off-Guard', durationRounds: 2 }) };
          }
        }
        return updated;
      })
    );

    setObjectiveProgress((prev) => ({ ...prev, [obj.id]: nextProg }));
    if (nowComplete) {
      setCompletedObjectiveIds((prev) => (prev.includes(obj.id) ? prev : [...prev, obj.id]));
      if (obj.tacticalReward === 'disable_hazards') setHazardsDisabled(true);
      playSfx('victory');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: obj.title,
        degree: deg,
        detail: `${chosenSkill.toUpperCase()} ${total} vs DC ${dc} (${degreeLabel(deg)}) — Objective Complete! ${obj.completionText}`,
      });
      if (obj.endsCombatOnComplete) {
        setBattleOutcome('victory');
      }
    } else {
      if (gain > 0) playSfx('click');
      pushLog({
        actorName: activeCombatant.name,
        side: 'pc',
        action: obj.title,
        degree: deg,
        detail: `${chosenSkill.toUpperCase()} ${total} vs DC ${dc} (${degreeLabel(deg)}) — ${
          gain > 0 ? `Progress ${nextProg}/${req}.` : 'No progress on the objective yet.'
        }`,
      });
    }
  };

  // Reachable cells for active PC movement mode
  const reachableCells = useMemo(() => buildReachableMovementPreview({ activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, quickJumpAssuranceActorId:moveAssurance?.mode==='quick_jump'?moveAssurance.actorId:undefined }), [activeCombatant, moveMode, encounter, tileMap, combatants, chargeDraft, moveAssurance]);

  const lightGrid = useMemo(() => buildCombatLightGrid({ encounter, tileMap, lightSources, darknessZones }), [encounter, tileMap, lightSources, darknessZones]);

  const { recordEnemyAcDeduction, recordEnemySaveOrPercDeduction } = createEnemyDeductionActions(setCombatants);

  const isWallTile = (x: number, y: number) => isBoardWallTile(x, y, encounter, tileMap);
  const forcedMoveAway = (targetId:string,originId:string,feet:number,label:string) => {
    const preview=settleRadialForcedMovement(combatants,originId,targetId,{direction:'away',feet},encounter,tileMap);
    const target=combatants.find(c=>c.id===targetId),destination=preview.state.find(c=>c.id===targetId);
    if(preview.status==='manual'){setAdjNote(label+': '+preview.reason);setShowAdjudicate(true);return;}
    if(preview.status!=='moved'||!target||!destination)return;
    triggerUnitSlide([target.id],target.x,target.y,destination.x,destination.y,target.side);
    setCombatants(prev=>settleRadialForcedMovement(prev,originId,targetId,{direction:'away',feet},encounter,tileMap).state);
  };

  const { applyDamageToCombatant, healCombatant, spendActions } = createBoardEffectActions({ combatants, activeCombatant, setCombatants, setPendingReaction, turnIndexRef, setTurnIndex, setLogs, round, tileMap, spawnFloat, spawnVfx, setReachSpellActive });

  /**
   * Core Strike Executor (handles Sure Strike, Devise a Stratagem, Concealed/Hidden flat checks,
   * Property Runes, Sneak Attack, Rage bonus, Weapon Crit Specializations, Hero Point Rerolls,
   * and Reactive Shield Block / Nimble Dodge / Champion's Reaction!)
   */
  const { runChecksWithHeroPoints, resolvePreparedAid } = createBoardCheckActions({ combatants, setCombatants, setPendingHeroReroll, pushLog });

  /**
   * Reactive Strike (RAW): triggers when a creature within reach uses a manipulate or move action,
   * makes a ranged attack, or leaves a square during a move action. Every foe (PC or enemy) with the
   * reaction available and in reach responds with a melee Strike.
   */
  const triggerReactiveStrikes = (
    actor: Combatant,
    from: { x: number; y: number; zFt: number },
    reason: string,
    phase: LegacyTriggerPhase,
    strikeTarget: Combatant = actor
  ) => {
    const reactors=reactiveStrikeCandidates(actor,from,combatants,phase,(r,p)=>!checkCreatureLine(r,p,tileMap).blocked);
    for(const {reactor:r,weapon:melee} of reactors){
      setCombatants((prev) => prev.map((c) => (c.id === r.id ? { ...c, reactionAvailable: false } : c)));
      pushLog({ actorName: r.name, side: r.side, action: 'Reactive Strike ↺', detail: `Triggered by ${actor.name}’s ${reason}!` });
      executeStrike({ ...r, reactionAvailable: false }, strikeTarget, melee, {
        actionCost: 0,
        mapIncrement: 0,
        mapOverride: 0,
        skipHeroPrompt: true,
        labelOverride: `Reactive Strike (${melee.name})`,
      });
    }
  };

  /** One Performance check per accepted reaction, shared across qualifying saves.
   * The pending reaction owns the explicit opt-in before any save settles. */
  const runCounterSaveBatch=(tasks:HeroCheckTask[],traits:readonly string[]|undefined,label:string,sourceId:string,results:Map<string,CounterPerformanceResult>,done?:()=>void)=>{
    const modes=counterPerformanceModes(traits);
    const offers=combatants.flatMap(c=>modes.map(mode=>({caster:c,mode,plan:planCounterPerformance(c,tasks.map(t=>t.pc),combatants,tileMap,mode)}))).filter(o=>o.plan);
    const proceed=(index:number)=>{
      const offer=offers[index];
      if(!offer){runChecksWithHeroPoints(tasks,done);return;}
      const {caster,mode,plan}=offer;
      if(!plan){proceed(index+1);return;}
      let decided=false;
      setPendingReaction({type:'counter_performance',reactorId:caster.id,triggerActorId:sourceId,triggerActionLabel:caster.name+' can use Counter Performance ('+mode+', 1 Focus Point) against '+label+' for '+plan.recipientIds.length+' eligible saving throw(s).',onDecision:accept=>{
        if(decided)return;decided=true;
        if(!accept){proceed(index+1);return;}
        const disrupted=!rollSpellDisruption(caster,plan.spell,()=>rollD20()).success;
        setCombatants(prev=>{
          const next=prev.map(c=>c.id===caster.id?{...c,...plan.resources,reactionAvailable:false,compositionUsedThisTurn:true}:c);
          return disrupted?next:clearBardComposition(next,caster.id);
        });
        if(!disrupted){
          const natural=rollD20(),total=natural+resolveCombatSkillCheck(caster,'performance').total;
          for(const id of plan.recipientIds)results.set(id,{natural,total});
          pushLog({actorName:caster.name,side:'pc',action:'Counter Performance',detail:'Performance '+total+'; eligible allies use the better saving throw result.'});
        }else pushLog({actorName:caster.name,side:'pc',action:'Counter Performance',detail:'Composition disrupted; reaction and focus point spent.'});
        runChecksWithHeroPoints(tasks,done);
      }});
    };
    proceed(0);
  };

  const executeStrike = (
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
  ): boolean => executeLegacyBoardStrike({ encounter, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, resolverPending, combatants, round, lightSources, darknessZones, focusActionAndReturn, pendingReaction, setPendingReaction, pendingHeroReroll, setPendingHeroReroll, turnOwner, pushLog, boardStrikeGeometry, dispatchBoardTransaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, spendActions, resolvePreparedAid, triggerReactiveStrikes, executeStrike },attacker, target, weapon, options);

  /**
   * Handle Tile Click (Movement, Tumble Through, Climb, Fly, Sudden Charge, or Selecting Token)
   */
  // Drafts are presentation state only; confirmation re-enters the live resolver.
  const lastMoveTap=useRef<{key:string;time:number}|null>(null);
  const [drawnPath,setDrawnPath]=useState<readonly string[]|null>(null);
  const [movementAim,setMovementAim]=useState<{x:number;y:number}|null>(null);
  useEffect(()=>{setBoardAim(null);setSpellHoverTile(null);},[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  useEffect(()=>{setAbilityAimDraft(null);},[pendingSpellCast,activeCombatant?.id,round,turnIndex]);
  useEffect(()=>{if(moveMode!=='none')setAbilityAimDraft(null);},[moveMode]);
  useEffect(()=>{setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;},[moveMode,activeCombatant?.id,activeCombatant?.x,activeCombatant?.y,round,turnIndex,chargeDraft,pendingSpellCast]);
  const canDrawMovement=!!activeCombatant&&(moveMode==='stride'||moveMode==='step'||moveMode==='crawl'||moveMode==='climb'||moveMode==='tumble'||moveMode==='fly'||moveMode==='sneak');
  const movementPreview=useMemo(()=>{
    if(!movementAim)return;
    const key=tileKey(movementAim.x,movementAim.y);
    if(!drawnPath)return reachableCells.get(key);
    if(!activeCombatant||!canDrawMovement||moveMode==='none'||moveMode==='sudden_charge'||moveMode==='running_reload_stride'||moveMode==='running_reload_step'||moveMode==='leap'||moveMode==='quick_jump')return;
    return computeReachableCells(activeCombatant,encounter,tileMap,combatants,moveMode,undefined,false,drawnPath).get(key);
  },[movementAim,drawnPath,activeCombatant,canDrawMovement,moveMode,reachableCells,encounter,tileMap,combatants]);
  const previewDrawnMovement=(path:readonly string[])=>{
    if(!canDrawMovement||!activeCombatant||interactionBlocked()||!path.length)return;
    const [x,y]=path[path.length-1].split(',').map(Number);
    setDrawnPath(path);setMovementAim({x,y});lastMoveTap.current=null;
  };
  const interactionBlocked=()=>checkpointBlocked||battleOutcome!=='active'||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||pilotBusyRef.current;
  const selectSpellAim=(x:number,y:number,allocate=true)=>{
    if(interactionBlocked()||!pendingSpellCast||!activeCombatant)return;
    const occupant=combatants.find(c=>!c.defeated&&occupiesSquare(c,x,y));
    if(spellTargetingInfo.mode==='tile'){
      setBoardAim({x,y});setSpellHoverTile({x,y});return;
    }
    if(!occupant||!spellTargetingInfo.validTargets.some(t=>t.id===occupant.id))return;
    if(runicTargetId&&runicTargetId!==occupant.id)setRunicTargetId(null);
    setBoardAim({x,y});
    if(allocate&&(forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost)||(!pendingSpellCast.spell.manualOnly&&spellTargetCount(pendingSpellCast.spell)))){
      // Existing allocation branch is read-only until its dedicated confirm button.
      executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,occupant,{x,y});
    }
  };
  const spellAimTarget=boardAim?combatants.find(c=>!c.defeated&&occupiesSquare(c,boardAim.x,boardAim.y)&&spellTargetingInfo.validTargets.some(t=>t.id===c.id)):undefined;
  const spellAimReady=!!pendingSpellCast&&!!activeCombatant&&(
    spellTargetingInfo.mode==='fixed'||(spellTargetingInfo.mode==='tile'?!!boardAim&&spellTargetingInfo.previewCells.size>0:!!spellAimTarget)
  )&&!forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost)&&(pendingSpellCast.spell.manualOnly||!spellTargetCount(pendingSpellCast.spell));
  const confirmSpellAim=()=>{
    if(interactionBlocked()||!spellAimReady||!pendingSpellCast)return;
    executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,spellAimTarget??null,boardAim);
  };
  const previewMovementAim=(x:number,y:number)=>{
    if(interactionBlocked()||!reachableCells.has(tileKey(x,y)))return;
    if(movementAim?.x!==x||movementAim?.y!==y)setDrawnPath(null);
    setMovementAim({x,y});
  };
  const confirmMovementAim=()=>{
    if(interactionBlocked()||!movementAim||!movementPreview)return;
    const {x,y}=movementAim;
    const confirmedCells=new Map(reachableCells);confirmedCells.set(tileKey(x,y),movementPreview);
    setMovementAim(null);setDrawnPath(null);lastMoveTap.current=null;
    executeBoardMovement({ activeCombatant, moveMode, assuranceChoice:moveAssurance, canPay, pushLog, setMoveMode, reachableCells:confirmedCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, applyDamageToCombatant, triggerUnitSlide, encounterLevel, triggerReactiveStrikes, stealthShelterFrom }, x, y);
  };
  const handleTileClick = (x: number, y: number) => {
    if (dragStateRef.current.moved||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;

    if(abilityAimDraft){selectAbilityAim(x,y);return;}
    if(pendingSpellCast){selectSpellAim(x,y);return;}
    const occupant = combatants.find((c) => !c.defeated && occupiesSquare(c,x,y));
    if (occupant && moveMode === 'none') {
      setSelectedTargetId(occupant.id);
      setInspectedTile(null);
      return;
    }

    if (moveMode === 'none') {
      setInspectedTile({ x, y });
      return;
    }

    if(interactionBlocked()||!reachableCells.has(tileKey(x,y)))return;
    const key=tileKey(x,y),time=Date.now(),previous=lastMoveTap.current;
    if(previous?.key===key&&time-previous.time<=400&&movementAim?.x===x&&movementAim.y===y&&movementPreview){
      confirmMovementAim();return;
    }
    lastMoveTap.current={key,time};previewMovementAim(x,y);
  };

  /**
   * Spell Casting Entry Point: enters interactive target selection on the Flip-Mat
   * for targeted / AoE / Darkness / Summon / Single-Ally spells, or casts immediately for Self/Emanation/Light.
   */
  const initiateSpellCast = (spellOrOption: SpellEntry | CastOption, actionOverride?: 1 | 2 | 3, slotRank?: number) => {
    setBloodMagicSelection('');
    setOvertureSkill(undefined);
    initiateBoardSpellCast({ activeCombatant, combatants, spellstrikeTarget, activeActionsRemaining, executeStrike, setCombatants, setSpellstrikeTarget, pushLog, canPay, castChoiceRef, executeSpellCast, setAdjNote, setShowAdjudicate, setPendingSpellCast, setSpellHoverTile, setMoveMode, setRunicTargetId, setMultiSpellTargetIds, focusActionAndReturn }, spellOrOption, actionOverride, slotRank);
  };

  /**
   * Spell Casting Execution Engine (called after target selection or immediately for Self/Emanation spells)
   */
  const { rollBaneSaves, sustainAura,canSustainAura,cackleAura } = createBoardAuraActions({ combatants,turnOwnerId:turnOwner?.id, tileMap, pushLog, round, canPay, spendActions, setCombatants });
  const executeSpellCast = (
    spell: SpellEntry,
    cost: 1 | 2 | 3,
    chosenTarget?: Combatant | null,
    chosenTile?: { x: number; y: number } | null,
    selection?: {weaponId?:string;targetIds?:readonly string[];sizeMode?:'Large'|'Huge';lingering?:boolean}
  ): void => executeLegacyBoardSpell({ encounter, restored, combatantSnapshot, setCombatantSnapshot, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotOwnerRef, setPilotError, resolverPending, combatants, round, spellshapeActive, reachSpellActive, widenSpellActive, setReachSpellActive, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, setLightSources, lightSources, darknessZones, setDarknessZones, focusActionAndReturn, overtureSkill, setPendingSpellCast, bloodMagicSelection, castChoiceRef, setSpellHoverTile, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, setControlledUnitId, battleOutcome, turnOwner, checkpointBlocked, activeCombatant, canPay, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, recordEnemyAcDeduction, forcedMoveAway, applyDamageToCombatant, healCombatant, spendActions, runChecksWithHeroPoints, triggerReactiveStrikes, rollBaneSaves },spell, cost, chosenTarget, chosenTile, selection);

  /**
   * Class Feats Execution (Sudden Charge, Vicious Swing, Double Slice, Slam Down,
   * Intimidating Strike, Rage, Hunt Prey, Hunted Shot, Flurry of Blows, Confident Finisher,
   * Spellstrike, Elemental Blast, Exploit Vulnerability, Devise a Stratagem, Reach Spell, Custom Resolved!)
   */
  const dispatchEquipment=(actor:Combatant,id:EquipmentActionId,selection:EquipmentSelection)=>{
    const geometry=boardStrikeGeometry();
    const plan=planEquipmentAction(combatantSnapshot.state,actor.id,id,selection,geometry);
    if(plan.route==='legacy')return false;
    if(plan.route==='rejected'){pushLog({actorName:actor.name,side:actor.side,action:'Equipment unavailable',detail:plan.reason});return true;}
    dispatchBoardTransaction(equipmentRequest('board:equipment:'+(++pilotSequence.current),actor.id,id,selection),geometry);
    return true;
  };
  const changeHeldEquipment=(weapon:WeaponAttack|null,draw:boolean)=>{
    const actor=activeCombatant;if(!actor||actor.side!=='pc'||!canPay(actor,1)||cannotAct(actor)||hasCondition(actor,'Restrained'))return;
    if(dispatchEquipment(actor,draw?'basic:draw':'basic:stow',weapon?{kind:'weapon',weaponId:weapon.id}:{kind:'shield'}))return;
    const next=weapon?equipWeapon(actor,weapon,draw):equipShield(actor,draw);if(!next)return;
    spendActions(actor.id,1);
    if(hasCondition(actor,'Grabbed')&&rollD20()<5){pushLog({actorName:actor.name,side:'pc',action:'Interact',detail:'Failed Grabbed flat check.'});return;}
    triggerReactiveStrikes(actor,actor,'Interact with equipment','manipulate');
    setCombatants(prev=>refreshEidolonWeaponLinks(prev.map(c=>c.id===actor.id?{...c,...next,conditions:!weapon&&!draw?removeCondition(c.conditions,'Shield Raised'):c.conditions}:c)));
    pushLog({actorName:actor.name,side:'pc',action:draw?'Draw (1◆)':'Stow (1◆)',detail:weapon?.name??actor.shield?.name??'Shield'});
  };
  const resolveDragonbloodBreath=(aim:{x:number;y:number})=>{
    if(!activeCombatant||!turnOwner||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planDragonbloodBreath(state,activeCombatant.id,turnOwner.id,round,aim,encounter,tileMap);
    const plan=run(combatants);if(!plan)return;
    const recharge=rollFormula('1d4').total;
    setCombatants(prev=>{const current=run(prev);return current?spendDragonbloodBreath(prev,current,round,recharge):prev;});
    setReachSpellActive(false);
    const damage=rollFormula(plan.spec.dice+'d4').total;
    const notes:string[]=[];
    for(const item of plan.targets){
      const foe=combatants.find(c=>c.id===item.id);if(!foe)continue;
      const save=resolveRolledEffectSave(foe,plan.spec.save,rollD20(),plan.spec.dc,plan.spec.traits,[{source:'area:cover',type:'circumstance',value:item.cover}],activeCombatant.traits);
      const amount=basicDamage(damage,save.degree);
      if(amount>0)applyDamageToCombatant(foe.id,amount,plan.spec.damageType,save.degree==='criticalFailure','Breath of the Dragon',{magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
      notes.push(foe.name+' '+degreeLabel(save.degree)+' ('+amount+')');
    }
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Breath of the Dragon',detail:plan.spec.range+' ft '+plan.spec.shape+', '+plan.spec.dc+' '+plan.spec.save+' DC; '+(notes.join('; ')||'no creatures affected')+'; recharge '+recharge+' rounds.'});
  };
  const resolvePsiBurst=(mode:PsiBurstMode,selectedTarget:Combatant)=>{
    if(!activeCombatant||!turnOwner||!selectedTarget||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planPsiBurst(state,activeCombatant.id,selectedTarget.id,turnOwner.id,round,mode,encounter,tileMap);
    const plan=run(combatants);if(!plan)return;
    setCombatants(prev=>run(prev)?.state??prev);setReachSpellActive(false);
    const visibility=getTargetVisibilityState(activeCombatant,selectedTarget,encounter,tileMap,lightSources,darknessZones);
    if(visibility.flatCheckDC&&rollD20()<visibility.flatCheckDC){pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:'Targeting flat check failed.'});return;}
    if(mode==='mental'&&selectedTarget.immunities?.some(i=>i.toLowerCase()==='mental')){pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:selectedTarget.name+' is immune to mental effects.'});return;}
    const save=resolveRolledEffectSave(selectedTarget,plan.save,rollD20(),plan.dc,plan.traits);
    const amount=basicDamage(rollFormula(plan.dice+'d4').total,save.degree);
    if(amount>0)applyDamageToCombatant(selectedTarget.id,amount,plan.damageType,save.degree==='criticalFailure','Psi Burst',{magical:true,attackerId:activeCombatant.id,damageSource:{magical:true,ghostTouch:false}});
    pushLog({actorName:activeCombatant.name,side:'pc',action:'Psi Burst',detail:selectedTarget.name+' '+degreeLabel(save.degree)+' vs '+plan.save+' DC '+plan.dc+'; '+amount+' '+mode+' damage.',degree:save.degree});
  };
  const selectAbilityAim=(x:number,y:number)=>{
    if(interactionBlocked()||!abilityAimDraft)return;
    setAbilityAimDraft({...abilityAimDraft,aim:{x,y}});
  };
  const abilityAimTarget=abilityAimDraft?.aim?combatants.find(c=>!c.defeated&&occupiesSquare(c,abilityAimDraft.aim!.x,abilityAimDraft.aim!.y)):undefined;
  const abilityAimPreview=abilityAimDraft?.aim&&activeCombatant&&turnOwner?
    abilityAimDraft.kind==='breath'?planDragonbloodBreath(combatants,activeCombatant.id,turnOwner.id,round,abilityAimDraft.aim,encounter,tileMap):undefined:undefined;
  const abilityAimReady=!!abilityAimDraft&&!!activeCombatant&&!!turnOwner&&(abilityAimDraft.kind==='breath'?!!abilityAimPreview:!!abilityAimTarget&&!!abilityAimDraft.mode&&!!planPsiBurst(combatants,activeCombatant.id,abilityAimTarget.id,turnOwner.id,round,abilityAimDraft.mode,encounter,tileMap));
  const confirmAbilityAim=()=>{
    if(interactionBlocked()||!abilityAimDraft?.aim||!abilityAimReady)return;
    if(abilityAimDraft.kind==='breath')resolveDragonbloodBreath(abilityAimDraft.aim);
    else if(abilityAimDraft.mode&&abilityAimTarget)resolvePsiBurst(abilityAimDraft.mode,abilityAimTarget);
    setAbilityAimDraft(null);
  };
  const handleDragonbloodBreath=()=>{
    if(interactionBlocked()||!activeCombatant||!canDragonbloodBreath(activeCombatant,round)||pendingSpellCast)return;
    setMoveMode('none');setAbilityAimDraft({kind:'breath',aim:selectedTarget?{x:selectedTarget.x,y:selectedTarget.y}:null});
  };
  const handlePsiBurst=(mode:PsiBurstMode)=>{
    if(interactionBlocked()||!activeCombatant||pendingSpellCast)return;
    setMoveMode('none');setAbilityAimDraft({kind:'psi',mode,aim:selectedTarget?{x:selectedTarget.x,y:selectedTarget.y}:null});
  };
  const handlePsycheAction=(action:PsycheAction,mode?:'heal'|'mental')=>{
    if(!activeCombatant||!turnOwner||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planPsycheAction(state,activeCombatant.id,turnOwner.id,action,tileMap,selectedTarget?.id,mode);
    const result=run(combatants);
    if(!result.ok){pushLog({actorName:activeCombatant.name,side:'pc',action,detail:result.reason});return;}
    setCombatants(prev=>{const next=run(prev);return next.ok?next.state:prev;});
    setReachSpellActive(false);
    pushLog({actorName:activeCombatant.name,side:'pc',action,detail:result.detail});
  };
  const alchemyBusy=()=>!activeCombatant||!turnOwner||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active';
  /** Dispatch a rules-engine plan against the rendered state, then commit it against the latest state. */
  const runEnginePlan=<R extends {ok:true;state:Combatant[];detail:string}|{ok:false;reason:string}>(action:string,run:(state:Combatant[])=>R):Extract<R,{ok:true}>|undefined=>{
    if(alchemyBusy()||!activeCombatant)return;
    const first=run(combatants);
    if(!first.ok){pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action,detail:(first as {reason:string}).reason});return;}
    setCombatants(prev=>{const next=run(prev);return next.ok?(next as Extract<R,{ok:true}>).state:prev;});
    setReachSpellActive(false);
    return first as Extract<R,{ok:true}>;
  };
  const handleQuickAlchemy=(choice:QuickAlchemyChoice)=>{
    if(!activeCombatant||!turnOwner)return;
    const r=runEnginePlan('Quick Alchemy (1◆)',s=>planQuickAlchemy(s,activeCombatant.id,turnOwner.id,choice,round));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Quick Alchemy (1◆)',detail:r.detail+' '+(r.item.effectNote??'')});
  };
  const handleQuickBomber=(choice:QuickAlchemyChoice)=>{
    if(!activeCombatant||!turnOwner||!selectedTarget)return;
    const rnd=replayableRandom(),target=selectedTarget;
    const opts={damageType:choice.mode==='quick-vial'?choice.damageType:undefined,selectiveSplash:combatResearchField(activeCombatant)==='Bomber'};
    const r=runEnginePlan('Quick Bomber (1◆)',s=>planQuickBomber(s,activeCombatant.id,turnOwner.id,target.id,choice,round,rnd(),tileMap,opts));
    if(r)presentBombPlan({spawnVfx,applyDamageToCombatant,pushLog,showResultBanner,setCombatants,recordEnemyAcDeduction,focusActionAndReturn},activeCombatant,target,r.item.name,r.plan,'Quick Bomber (1◆)');
  };
  const handleVialHeal=(itemId:string)=>{
    if(!activeCombatant||!turnOwner)return;
    const target=selectedTarget&&selectedTarget.side===activeCombatant.side?selectedTarget:activeCombatant;
    const rnd=replayableRandom();
    const r=runEnginePlan('Healing vial (1◆)',s=>planVialHeal(s,activeCombatant.id,turnOwner.id,target.id,itemId,rnd()));
    if(r){spawnFloat(target.x,target.y,'+'+r.restored,'heal');pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Healing vial (1◆)',detail:r.detail});}
  };
  const handleImproviseAdmixture=()=>{
    if(!activeCombatant||!turnOwner)return;
    const rnd=replayableRandom();
    const r=runEnginePlan('Improvise Admixture (1◆)',s=>planImproviseAdmixture(s,activeCombatant.id,turnOwner.id,rnd()));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Improvise Admixture (1◆)',detail:r.detail,degree:r.degree});
  };
  const handleNudgeTheScales=()=>{
    if(!activeCombatant||!turnOwner)return;
    const target=selectedTarget&&selectedTarget.side===activeCombatant.side?selectedTarget:activeCombatant;
    const r=runEnginePlan('Nudge the Scales (1◆)',s=>planNudgeTheScales(s,activeCombatant.id,turnOwner.id,target.id,tileMap));
    if(r){spawnFloat(target.x,target.y,'+'+r.restored,'heal');pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Nudge the Scales (1◆)',detail:r.detail+' Cursebound +1.'});}
  };
  const handleWhispersOfWeakness=()=>{
    if(!activeCombatant||!turnOwner||!selectedTarget)return;
    const target=selectedTarget;
    const r=runEnginePlan('Whispers of Weakness (1◆)',s=>planWhispersOfWeakness(s,activeCombatant.id,turnOwner.id,target.id));
    if(r)pushLog({actorName:activeCombatant.name,side:activeCombatant.side,action:'Whispers of Weakness (1◆)',detail:r.detail+' Cursebound +1.'});
  };
  const { castElementalBlast, startRage, handleClassFeat } = createBoardClassActions({ activeCombatant, blastChoice, canPay, combatants, tileMap, setAdjNote, setShowAdjudicate, spendActions, setCombatants, setBlastChoice, encounter, lightSources, darknessZones, applyDamageToCombatant, pushLog, setRageChoice, pendingHeroReroll, initiateSpellCast, selectedTarget, activeActionsRemaining, boardStrikeGeometry, setChargeDraft, setMoveMode, reachSpellActive, setReachSpellActive, widenSpellActive, setWidenSpellActive, medicineChoice, setMedicineChoice, healCombatant, storedCombatants, dispatchBoardTransaction, pilotSequence, executeStrike, round, setSpellstrikeTarget, setActionQuery, setActionTab, openHuntRecall:(actorId,targetId)=>setRecallSelection({targetId,hunterId:actorId}), spawnVfx });

  /**
   * PF2e Remastered / Organized Play Recall Knowledge confirmation handler
   */
  /** Cover and concealment a creature's position gives it against one observer,
   * ignoring its current Hidden/Undetected state. */
  const stealthShelterFrom=(actor:Combatant,observer:Combatant):StealthShelter=>{
    const seen={...actor,conditions:actor.conditions.filter(c=>c.name!=='Hidden'&&c.name!=='Undetected')};
    return {cover:getEffectiveAC(seen,observer,combatants,tileMap,{ranged:true}).coverBonus,
      concealed:getTargetVisibilityState(observer,seen,encounter,tileMap,lightSources,darknessZones).state!=='observed'};
  };
  const { handleConfirmRecallKnowledge, handleSecretCombatCheck } = createBoardSecretChecks({ activeCombatant, activeActionsRemaining, recallModalTargetId, huntRecallActorId:recallSelection?.hunterId, combatants, tileMap, setRecallModalTargetId, spendActions, setCombatants, showResultBanner, pushLog, pendingHeroReroll, selectedTarget,
    stealthShelterFrom });

  /**
   * PF2e Remastered Tactical Maneuvers & Skill Actions:
   * Demoralize (10-min immunity), Trip, Shove (hazard/fall trigger), Grapple, Disarm,
   * Feint, Escape (MAP + Crit Fail lock), Aid (DC 15 -> +1/+2/+3/+4 circ), Take Cover, Regrip!
   * Full MAP, Agile/Flurry/Weapon Maneuver Traits, Status penalties, and RAW Crit Failure penalties!
   */
  const handleTacticalSkill = (
    kind: 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    repositionKey?:string,
    overextend=false,
    choosePerformance=false,
    assuranceSkill?:SkillKey
  ): void => executeLegacyBoardSkill({ encounter, encounterLevel, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, setScoundrelStepDraft, repositionDraft, setRepositionDraft, setMoveMode, focusActionAndReturn, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, turnOwner, checkpointBlocked, activeCombatant, canPay, selectedTarget, pushLog, boardStrikeGeometry, spawnFloat, spawnVfx, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, recordEnemySaveOrPercDeduction, applyDamageToCombatant, spendActions, runChecksWithHeroPoints, resolvePreparedAid },kind, repositionKey, overextend, choosePerformance, assuranceSkill);

  /**
   * Use Consumable (tracks expended items for Post-Session Character Changes!)
   */
  const handleUseConsumable = (itemId: string) => executeBoardConsumable({ pendingHeroReroll, activeCombatant, activeActionsRemaining, combatants, selectedTarget, showResultBanner, spendActions, focusActionAndReturn, spawnVfx, applyDamageToCombatant, pushLog, tileMap, recordEnemyAcDeduction, setCombatants, healCombatant, spawnFloat, setConsumablesUsedByPc }, itemId);

  /**
   * PF2e Remastered Companion, Eidolon & Minion RAW Controls
   */
  const { handleCommandOrSustainMinion, handleMatureFreeAction, handleActTogether, handleCompanionSupport, handleToggleMount } = createBoardCompanionActions({ turnOwner, ownerActionsRemaining, linkedCompanions, activeCombatant, encounter, tileMap, combatants, spendActions, setCombatants, setControlledUnitId, setMoveMode, centerCameraOn, pushLog });

  /**
   * End Turn: Handles Persistent Damage + DC 15 Flat Check, Frightened decay,
   * Auto-Dismissal of unsustained Summons, and Turn Advance (skipping minions/companions/eidolons!)
   */
  const retchSight=(source:Combatant,target:Combatant)=>!checkCreatureLine(source,target,tileMap).blocked&&['observed','concealed'].includes(getTargetVisibilityState(source,target,encounter,tileMap,lightSources,darknessZones).state);
  const retchFloor=(state:readonly Combatant[],actorId:string)=>evilEyeSickenedFloor(state,actorId,retchSight);
  const canRetch=(actor:Combatant)=>!!turnOwner&&!!planRetch(combatants,actor.id,turnOwner.id,20,retchFloor);
  const retch=(actor:Combatant)=>{
    if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return false;
    if(!canRetch(actor))return false;
    const natural=rollD20();
    const result=planRetch(combatants,actor.id,turnOwner.id,natural,retchFloor);
    if(!result)return false;
    setCombatants(prev=>planRetch(prev,actor.id,turnOwner.id,natural,retchFloor)?.state??prev);
    pushLog({actorName:actor.name,side:actor.side,action:'Retch',degree:result.degree,detail:'Fortitude save vs DC '+result.dc+'; '+(result.remaining?'Sickened '+result.remaining+' remains.':'Sickened removed.')});
    return true;
  };
  const handleEndTurn = () => {
    if (checkpointBlocked||!turnOwner || battleOutcome !== 'active'||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;
    setMoveMode('none');
    setPendingSpellCast(null);
    setSpellHoverTile(null);
    setPendingHeroReroll(null);
    setReachSpellActive(false);
    setSpellstrikeTarget(null);setRunicTargetId(null);setMultiSpellTargetIds([]);setMedicineChoice(null);setBlastChoice(null);setRageChoice(null);
    setControlledUnitId(null);

    executeBoardTurnTransition({ turnOwner, combatants, sizeGeometry:{encounter,tileMap}, auraGeometry:{encounter,lightSources,darknessZones}, encounterStartSeconds:trustedStartSeconds, turnIndex, round, setRound, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog });
  };

  /**
   * Dying Recovery Check or Hero Point Stabilize
   */
  const handleDyingRecovery = (spendHeroPoint: boolean) => executeBoardDyingRecovery({ activeCombatant, setCombatants, pushLog, handleEndTurn }, spendHeroPoint);

  /**
   * Resolve Pending PC Reaction (Shield Block / Champion's Reaction)
   */
  const handleResolveReaction = (accept: boolean,choice?:DefensiveReactionChoice): void => executeLegacyBoardReaction({ tileMap, setCombatants, combatants, pendingReaction, setPendingReaction, turnOwner, pushLog, spawnVfx, showResultBanner, applyDamageToCombatant, executeStrike },accept, choice);

  /**
   * Safety auto-advance if the current turn owner becomes defeated mid-turn
   */
  useEffect(() => {
    if (checkpointBlocked || battleOutcome !== 'active' || pendingReaction || pendingHeroReroll || resolverPending || pilotBusyRef.current) return;
    if (!turnOwner || !turnOwner.defeated) return;
    const timer = setTimeout(() => {
      handleEndTurn();
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnOwner?.id, turnOwner?.defeated, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending]);

  /**
   * Automated Enemy AI Turn Step
   */
  useEffect(() => executeLegacyEnemyTurn({ encounter, restored, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, resolverPending, combatants, round, moveMode, lightSources, darknessZones, focusActionAndReturn, enemyStepDelayRef, pendingReaction, pendingHeroReroll, setShowAdjudicate, setAdjNote, battleOutcome, checkpointBlocked, activeCombatant, pushLog, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, dispatchGroundMove, spawnFloat, spawnVfx, spawnSaveOverlay, spawnImmunityOverlay, showResultBanner, triggerUnitSlide, applyDamageToCombatant, healCombatant, spendActions, triggerReactiveStrikes, runCounterSaveBatch, executeStrike, retch, handleEndTurn }), [activeCombatant, combatants, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending]);

  /**
   * Inline GM Adjudication Drawer Apply
   */
  const handleApplyAdjudication = () => {
    if(pendingHeroReroll)return;
    if (!adjNote.trim() && adjHpDelta === 0 && !adjCondition) return;
    const target = selectedTarget ?? activeCombatant;
    if (target && adjHpDelta !== 0) {
      if (adjHpDelta > 0) healCombatant(target.id, adjHpDelta);
      else applyDamageToCombatant(target.id, Math.abs(adjHpDelta), 'untyped', false, 'Adjudicated');
    }
    if (target && adjCondition) {
      const origin={sourceId:'gm',applicationId:'adjudication:'+(++pilotSequence.current)};
      setCombatants(prev=>settleCombatConditionGrants(prev,target.id,[{name:adjCondition,value:1}],origin));
    }
    const noteLine = `R${round} (${activeCombatant?.name ?? 'Party'} → ${target?.name ?? 'Scene'}): ${adjNote.trim() || 'Custom Ruling'}${adjHpDelta !== 0 ? ` [${adjHpDelta > 0 ? `+${adjHpDelta}` : adjHpDelta} HP]` : ''}${adjCondition ? ` [${adjCondition}]` : ''}`;
    setAdjudicationNotes((prev) => [...prev, noteLine]);
    pushLog({ actorName: 'Adjudicated', side: 'system', action: 'Table Ruling', detail: noteLine });
    setAdjNote('');
    setAdjHpDelta(0);
    setAdjCondition('');
    setShowAdjudicate(false);
  };

  const handleFinishEncounter = () => {
    if(checkpointBlocked||pendingReaction||pendingHeroReroll||resolverPending||pilotBusyRef.current)return;
    const result = settleEncounter({ party, combatants, initialRestrictedAuthority, encounter, completedObjectiveIds, battleOutcome, round, consumablesUsedByPc, adjudicationNotes });
    if (!result.ok) { setCheckpointWarning('Encounter settlement rejected: ' + result.reason); return; }
    onComplete(result.payload);
  };


  const castOptions: CastOption[] = activeCombatant && activeCombatant.side === 'pc' ? buildCastOptions(activeCombatant) : [];
  const activeFeats = (activeCombatant?.feats ?? []).filter(
    (f) => f.combatActionKey && !['reactive_strike', 'shield_block', 'nimble_dodge', 'champions_reaction'].includes(f.combatActionKey)
  );
  const pinKey = activeCombatant?.sourceCharacterId ?? activeCombatant?.name ?? '';
  const pinnedSet = new Set(pinnedActions[pinKey] ?? []);
  const togglePin = (name: string) => {
    setPinnedActions((prev) => {
      const list = prev[pinKey] ?? [];
      const next = { ...prev, [pinKey]: list.includes(name) ? list.filter((n) => n !== name) : [...list, name] };
      savePinnedActions(next);
      return next;
    });
  };
  const actionCostOf = (a: unknown) => (typeof a === 'number' ? a : a === 'reaction' || a === 'free' ? 0 : 2);
  const visibleFeats = activeFeats
    .filter((f) =>
      matchesActionQuery(
        {
          name: f.name,
          actions: f.customRule?.actions ?? f.actions,
          text: `${f.summary} ${f.rulesText ?? ''}`,
          traits: f.traits,
          usable: activeActionsRemaining >= actionCostOf(f.customRule?.actions ?? f.actions),
        },
        actionQuery
      )
    )
    .sort((a, b) => Number(pinnedSet.has(`feat:${b.name}`)) - Number(pinnedSet.has(`feat:${a.name}`)));
  const castRankKey = (o: CastOption) => (o.kind === 'cantrip' ? 0 : o.kind === 'focus' ? -1 : o.defaultRank ?? o.spell.rank);
  const spellRanksPresent = Array.from(new Set(castOptions.map(castRankKey))).sort((a, b) => (a < 0 ? 99 : a) - (b < 0 ? 99 : b));
  const visibleCasts = castOptions
    .filter((o) =>
      matchesActionQuery(
        {
          name: o.spell.name,
          actions: o.spell.actions,
          text: o.spell.description,
          usable: o.usable && activeActionsRemaining >= (typeof o.spell.actions === 'number' ? o.spell.actions : 1),
          rank: castRankKey(o),
        },
        actionQuery
      )
    )
    .sort(
      (a, b) =>
        Number(pinnedSet.has(`spell:${b.spell.name}`)) - Number(pinnedSet.has(`spell:${a.spell.name}`)) ||
        Number(b.usable) - Number(a.usable) ||
        castRankKey(b) - castRankKey(a) ||
        a.spell.name.localeCompare(b.spell.name)
    );

  const cycleMapLayerMode = () => {
    setMapLayerMode((prev) =>
      prev === 'art_rules' ? 'rules_high' : prev === 'rules_high' ? 'clean_art' : 'art_rules'
    );
  };

  const inspectTileDetail = (x: number, y: number) => {
    const tile = tileMap.get(tileKey(x, y));
    const terrain = tile?.terrain ?? 'open';
    const elev = tile?.elevationFt ?? 0;
    const light = computeSquareLightLevel(x, y, encounter, tileMap, lightSources, darknessZones);
    const rulesList: string[] = [];
    if (terrain === 'wall') {
      rulesList.push('Impassable obstacle — blocks movement and Line of Sight.');
      if (tile?.blocksLight !== false) rulesList.push('Blocks light sources and casts shadow.');
    } else if (terrain === 'water') {
      rulesList.push('Aquatic difficult terrain (10 ft per square; Swim or Wade).');
    } else if (terrain === 'cover') {
      rulesList.push('Low Cover (+2 circumstance bonus to AC against ranged/reach attacks).');
    } else if (terrain === 'difficult') {
      rulesList.push('Difficult Terrain (costs 10 ft of movement per square).');
    } else if (terrain === 'greater_difficult') {
      rulesList.push('Greater Difficult Terrain (costs 15 ft of movement per square).');
    } else if (terrain === 'hazard') {
      rulesList.push(`Hazard: Reflex DC ${tile?.hazardDC ?? getLevelDC(encounterLevel)} (${tile?.hazardDamage ?? '1d8'} damage).`);
    } else {
      rulesList.push('Open floor (5 ft movement per square).');
    }
    if (elev > 0) rulesList.push(`Elevated +${elev} ft (+2.5 ft counts as difficult step-up; +7.5 ft requires Climb).`);
    else if (elev < 0) rulesList.push(`Sunken ${elev} ft below baseline.`);
    return {
      title: tile?.label ?? (terrain === 'open' ? 'Open Floor' : terrain.replace('_', ' ')),
      subtitle: `Flip-Mat Square (${x}, ${y})`,
      badge: elev !== 0 ? `${elev > 0 ? '+' : ''}${elev} ft` : '0 ft',
      accent: terrain === 'hazard' ? ('red' as const) : ('gold' as const),
      stats: [
        { label: 'Terrain', value: terrain.replace('_', ' ') },
        { label: 'Elevation', value: `${elev >= 0 ? `+${elev}` : elev} ft` },
        { label: 'Light Level', value: light },
      ],
      sections: [{ heading: 'PF2e Tactical Rules', body: rulesList.join('\n') }],
    };
  };

  const movementActions: Array<{
    mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly' | 'crawl' | 'leap' | 'quick_jump' | 'sneak';
    label: string;
    shortDesc: string;
    rules: string;
  }> = [
    {
      mode: 'stride',
      label: 'Stride',
      shortDesc: `${activeCombatant?.speedFt ?? 25} ft`,
      rules: `Move up to your Speed (${activeCombatant?.speedFt ?? 25} ft). Difficult terrain and +2.5 ft step-ups cost 10 ft per square. Triggers Reactive Strike if leaving a threatened square.`,
    },
    {
      mode: 'step',
      label: 'Step',
      shortDesc: '5 ft Safe',
      rules: 'Carefully move 5 feet into an open square without triggering reactions such as Reactive Strike. Cannot Step into difficult terrain.',
    },
    {
      mode: 'sneak',
      label: 'Sneak',
      shortDesc: `${Math.max(5, Math.floor((activeCombatant?.speedFt ?? 25) / 10) * 5)} ft · Stealth`,
      rules: 'Stride up to half your Speed. Against each creature you were hidden from or undetected by, the GM rolls Stealth in secret: with cover or concealment at the end, success keeps you undetected, failure leaves you hidden; otherwise you become observed. Any other move except Step reveals you.',
    },
    {
      mode: 'crawl',
      label: 'Crawl',
      shortDesc: 'Prone · speed-based',
      rules: 'While prone with Speed at least 10 feet, move 5 feet (or farther with Nimble Crawl or Skitter). Remain prone. This can leave an occupied space so you can stand on a later action. Triggers movement reactions.',
    },
    {
      mode: 'tumble',
      label: 'Tumble',
      shortDesc: 'Acrobatics',
      rules: 'Stride up to your Speed and attempt an Acrobatics check vs an enemy’s Reflex DC to move through their space. On a failure, movement ends and triggers reactions.',
    },
    {
      mode: 'climb',
      label: 'Climb',
      shortDesc: 'Scale +7.5ft',
      rules: 'Scale steep ledges or +7.5 ft elevation drops using Athletics.',
    },
    {
      mode:'leap',label:'Leap',shortDesc:activeCombatant?horizontalLeapDistance(activeCombatant)+' ft':'Horizontal',rules:'Jump horizontally in a straight line without an Athletics check. This board supports level-ground trajectories.'
    },
    {mode:'quick_jump',label:'Quick Jump',shortDesc:'Long Jump · 1 action',rules:'Long Jump without a running start. Athletics DC 15; distance depends on result. Critical failure lands Prone.'},
    {
      mode: 'fly',
      label: 'Fly',
      shortDesc: 'Ignore floor',
      rules: 'Move through the air ignoring ground difficult terrain, hazards, and elevation step-ups.',
    },
  ];

  const tacticalSkillInfos: Record<
    'recall' | 'hide' | 'seek' | 'demoralize' | 'trip' | 'shove' | 'reposition' | 'grapple' | 'disarm' | 'feint' | 'overextending_feint' | 'escape' | 'aid' | 'take_cover' | 'regrip',
    { title: string; subtitle: string; body: string }
  > = {
    recall: {
      title: 'Recall Knowledge (1◆)',
      subtitle: 'Secret Check · PFS Organized Play Rules',
      body: 'Choose a specific question (Lowest/Highest Save, Weaknesses, Resistances/Immunities, Special Abilities, Armor/AC, Attacks, or Speed/Senses) and roll a secret Knowledge or Lore check (-2 Unspecific / -5 Specific Lore). Critical Success answers 2 questions. Repeat checks escalate (+0 → +2 → +5 → +10); a failed PC cannot retry on the same foe.',
    },
    hide: {
      title: 'Hide (1◆)',
      subtitle: 'Secret Stealth vs Enemy Perception DC',
      body: 'Attempt to become Hidden while behind cover or concealed. Hidden targets require a DC 11 flat check to target and make foes Off-Guard against your next attack.',
    },
    seek: {
      title: 'Seek (1◆)',
      subtitle: 'Secret Perception Check',
      body: 'Scan the area for Hidden or Undetected foes, hazards, or concealed details.',
    },
    demoralize: {
      title: 'Demoralize (1◆)',
      subtitle: 'Intimidation vs Target Will DC (30 ft)',
      body: 'Success: Target becomes Frightened 1 (-1 status penalty to all checks & AC). Critical Success: Frightened 2. Target becomes temporarily immune to your Demoralize for 10 minutes.',
    },
    trip: {
      title: 'Trip (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Success: Target falls Prone (-2 circ attacks, Off-Guard, must spend 1◆ to Stand). Crit Success: +1d6 bludgeoning. Crit Failure: You fall Prone!',
    },
    shove: {
      title: 'Shove (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Push a foe 5 ft away (10 ft on Crit Success), triggering hazards or ledge falls. Crit Failure: You fall Prone!',
    },
    reposition:{title:'Reposition (1◆)',subtitle:'Athletics vs Target Fortitude DC (Attack · MAP)',body:'Choose a legal destination. Success moves the target up to 5 ft along the route; critical success up to 10 ft. The target must remain within reach and avoid obstacles. Critical failure lets the target move you.'},
    grapple: {
      title: 'Grapple (1◆)',
      subtitle: 'Athletics vs Target Fortitude DC (Attack · MAP)',
      body: 'Success: Target is Grabbed (Off-Guard & Immobilized). Crit Success: Restrained. Crit Failure: You become Off-Guard!',
    },
    disarm: {
      title: 'Disarm (1◆)',
      subtitle: 'Athletics vs Target Reflex DC (Attack · MAP)',
      body: 'Remastered Disarm: Success inflicts Disarmed (-2 circ to weapon attacks until 1◆ Interact regrip, and +2 to further Disarms). Crit Success: Disarmed & Off-Guard. Crit Failure: You become Off-Guard!',
    },
    feint: {
      title: 'Feint (1◆)',
      subtitle: 'Deception vs Target Perception DC (Melee)',
      body: 'Success: Target is Off-Guard (-2 AC) against your next melee Strike. Crit Success: Off-Guard until end of next turn. Crit Failure: You become Off-Guard!',
    },
    overextending_feint: {
      title:'Overextending Feint (1◆)',subtitle:'Deception vs Perception DC · Alternate Feint',body:'Success: target takes -2 circumstance to its next attack against you before the end of its next turn. Critical success: penalty applies to all those attacks. Replaces normal successful Feint effects.'
    },
    escape: {
      title: 'Escape (1◆)',
      subtitle: 'Athletics or Acrobatics vs Grappler DC (Attack · MAP)',
      body: 'Break free of Grabbed, Restrained, or Immobilized. Crit Failure: You cannot attempt Escape again this turn.',
    },
    aid: {
      title: 'Aid Ally (1◆)',
      subtitle: 'Remastered DC 15 · Grants +1/+2/+3/+4 Circ',
      body: 'Roll against DC 15 to assist an ally’s next Strike or maneuver (+1 circumstance bonus on Success, +2/+3/+4 on Critical Success).',
    },
    take_cover: {
      title: 'Take Cover (1◆)',
      subtitle: 'Defensive Stance · +4 Circ AC',
      body: 'Press behind cover to gain Greater Cover (+4 circumstance bonus to AC) until you move or strike.',
    },
    regrip: {
      title: 'Interact · Regrip (1◆)',
      subtitle: 'Clears Disarmed (-2 Attack Penalty)',
      body: 'Adjust your grip on a loosened weapon to immediately remove the Disarmed condition.',
    },
  };

  return { encounter, checkpointKey, inspect, longPressProps, dmMode, setRestoration, restored, checkpointWarning, setCheckpointWarning, storedCombatants, tileMap, setCombatants, pilotSequence, pilotBusyRef, pilotError, resolverPending, combatants, turnIndex, round, selectedTargetId, setSelectedTargetId, scoundrelStepDraft, setScoundrelStepDraft, repositionDraft, setRepositionDraft, moveMode, setMoveModeRaw, nonlethalStrikes, setNonlethalStrikes, moveAssurance, setMoveAssurance, setMoveMode, chargeDraft, setChargeDraft, setReloadMoveChoice, actionTab, setActionTab, reachSpellActive, rageChoice, setRageChoice, blastChoice, setBlastChoice, medicineChoice, setMedicineChoice, runicTargetId, setRunicTargetId, multiSpellTargetIds, setMultiSpellTargetIds, spellstrikeTarget, setSpellstrikeTarget, lightSources, darknessZones, objectiveProgress, completedObjectiveIds, hazardsDisabled, viewportRef, tilePx, pan, centerCameraOn, applyZoomAtPoint, handleFitFullMat, onPointerDown, onPointerMove, onPointerUp, mapLayerMode, inspectedTile, setInspectedTile, logs, floatingTexts, movingUnits, vfxEvents, resultBanner, setResultBanner, overtureSkill, setOvertureSkill, pendingSpellCast, setPendingSpellCast, bloodMagicSelection, setBloodMagicSelection, castRankChoice, setCastRankChoice, castChoiceRef, actionQuery, setActionQuery, setSpellHoverTile, pendingReaction, pendingHeroReroll, setPendingHeroReroll, showAdjudicate, setShowAdjudicate, adjNote, setAdjNote, adjHpDelta, setAdjHpDelta, adjCondition, setAdjCondition, setControlledUnitId, recallSelection, recallModalTargetId, setRecallModalTargetId, battleOutcome, turnOwner, checkpointBlocked, linkedCompanions, activeCombatant, getEffectiveActions, activeActionsRemaining, canPay, ownerActionsRemaining, selectedTarget, pushLog, canRaiseShield, raiseShield, canStand, stand, boardStrikeGeometry, dispatchBoardTransaction, respondToPilot, triggerUnitSlide, spellTargetingInfo, abilityAimDraft, setAbilityAimDraft, selectAbilityAim, abilityAimPreview, abilityAimReady, confirmAbilityAim, boardAim, selectSpellAim, spellAimReady, confirmSpellAim, movementAim, movementPreview, drawnPath, canDrawMovement, previewDrawnMovement, previewMovementAim, confirmMovementAim, handleAttemptObjective, reachableCells, lightGrid, spendActions, triggerReactiveStrikes, executeStrike, handleTileClick, initiateSpellCast, sustainAura, canSustainAura, cackleAura, executeSpellCast, dispatchEquipment, changeHeldEquipment, handleDragonbloodBreath, handlePsiBurst, handlePsycheAction, handleQuickAlchemy, handleQuickBomber, handleVialHeal, handleImproviseAdmixture, handleNudgeTheScales, handleWhispersOfWeakness, castElementalBlast, startRage, handleClassFeat, handleConfirmRecallKnowledge, handleSecretCombatCheck, handleTacticalSkill, handleUseConsumable, handleCommandOrSustainMinion, handleActTogether, canRetch, retch, handleEndTurn, handleDyingRecovery, handleResolveReaction, handleApplyAdjudication, handleFinishEncounter, castOptions, activeFeats, pinnedSet, togglePin, visibleFeats, spellRanksPresent, visibleCasts, cycleMapLayerMode, inspectTileDetail, movementActions, tacticalSkillInfos, pilotOwnerRef, focusActionAndReturn, setPendingReaction, spawnFloat, spawnVfx, showResultBanner, recordEnemyAcDeduction, recordEnemySaveOrPercDeduction, isWallTile, forcedMoveAway, applyDamageToCombatant, resolvePreparedAid, combatantSnapshot, setCombatantSnapshot, setPilotError, spellshapeActive, widenSpellActive, setReachSpellActive, setLightSources, setDarknessZones, spawnSaveOverlay, spawnImmunityOverlay, healCombatant, runChecksWithHeroPoints, rollBaneSaves, encounterLevel, enemyStepDelayRef, dispatchGroundMove, runCounterSaveBatch };
}

export type TacticalBoardViewContext = ReturnType<typeof useTacticalBoardController>;
import { CombatBoardInitiative } from './CombatBoardInitiative';
import { CombatBoardMapPane } from './CombatBoardMapPane';
import { CombatBoardCommandDeck } from './CombatBoardCommandDeck';
import { CombatBoardRecallDialog } from './CombatBoardRecallDialog';
import { CombatBoardDialogs } from './CombatBoardDialogs';

export const TacticalCombatBoard: React.FC<TacticalCombatBoardProps> = (props) => {
  const context = useTacticalBoardController(props);
  const { encounter, checkpointKey, checkpointWarning, resolverPending, scoundrelStepDraft, pendingReaction, pendingHeroReroll, checkpointBlocked } = context;
  return (<>
    <div inert={!!resolverPending||checkpointBlocked||!!scoundrelStepDraft} className="combat-workspace gap-1.5 select-none">
      {checkpointWarning&&<div role="alert" className="text-xs text-amber-300 p-2 border border-amber-500/40 rounded">{checkpointWarning}</div>}
      {checkpointKey&&(pendingReaction||pendingHeroReroll)&&<div className="text-xs text-amber-300 p-1">Legacy decision: reloading restores the last stable encounter checkpoint.</div>}
<CombatBoardInitiative context={context}/>
<div className="combat-stage-split">
<CombatBoardMapPane context={context}/>
<CombatBoardCommandDeck context={context}/>
</div>
<CombatBoardRecallDialog context={context}/>
</div>
<CombatBoardDialogs context={context}/>
  </>);
};
