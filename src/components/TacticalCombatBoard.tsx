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
import { expectedWornSaveAcquisitions, expectedSharedEidolonSkills } from '../lib/rules/imports/wornItemModifiers';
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
  reviewedInitiativeAuthority?: readonly ReviewedInitiativeAuthority[];
  restrictedSpellAuthority?: RestrictedSpellAuthority;
}

type MapLayerMode = 'art_rules' | 'rules_high' | 'clean_art';
type ActionTab = 'strikes' | 'move' | 'feats' | 'spells' | 'tactics' | 'log';

export const TacticalCombatBoard: React.FC<TacticalCombatBoardProps> = ({
  encounter,
  party,
  worldFlags,
  subtierTemplate = 'none',
  checkpointKey,
  reviewedInitiativeAuthority = [],
  restrictedSpellAuthority,
  onComplete,
}) => {
  const { inspect, longPressProps } = useInspect();
  const { dmMode } = useDmMode();
  const encounterLevel = Math.round(party.reduce((sum, p) => sum + p.level, 0) / Math.max(1, party.length));

  const trustedAncestries=useMemo(()=>expectedAncestryAuthority(party),[party]);
  const trustedWornAcquisitions=useMemo(()=>expectedWornSaveAcquisitions(party),[party]);
  const trustedSharedSkills=useMemo(()=>expectedSharedEidolonSkills(party),[party]);
  const trustedEidolonWeapons=useMemo(()=>expectedEidolonWeaponLinks(party),[party]);
  const trustedEidolonArmor=useMemo(()=>expectedEidolonArmor(party),[party]);
  const trustedMonsterRoots=useMemo(()=>expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects),[encounter.enemies,worldFlags,encounter.flagEffects]);
  const checkpointIdentity=encounterCheckpointIdentity(checkpointKey??'',encounter.id,encounter.creatureTemplates&&Object.keys(encounter.creatureTemplates).length?subtierTemplate+':'+JSON.stringify(Object.entries(encounter.creatureTemplates).sort()):subtierTemplate,party,worldFlags);
  // Freeze trusted encounter-start authority, never derive it from a restored snapshot.
  const [trustedDiehard]=useState(()=>expectedDiehardAcquisitions(party));
  const [initialRestrictedAuthority]=useState<RestrictedSpellAuthority>(()=>restrictedSpellAuthority??new Map());
  const [restoration,setRestoration]=useState(()=>{
    try{return checkpointKey?loadEncounterCheckpoint(localStorage,checkpointKey,checkpointIdentity,trustedMonsterRoots,trustedWornAcquisitions,trustedSharedSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard):{status:'empty' as const};}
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
    return {...base,strike:{encounter,tileMap,lightSources,darknessZones,round,turnOwnerId:pilotOwnerRef.current??turnOwner.id,defensiveWindows:true,outcomeWindows:true}};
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
  const dispatchGroundMove=(actor:Combatant,mode:ResolverMoveMode,x:number,y:number)=>{
    if(resolverPending||pilotBusyRef.current)return true;
    const geometry=boardStrikeGeometry();
    const plan=planGroundMovement(combatantSnapshot.state,actor.id,mode,x,y,geometry);
    if(plan.route==='legacy')return false;
    if(pendingReaction||pendingHeroReroll||battleOutcome!=='active')return true;
    if(plan.route==='rejected'){
      if(actor.side==='enemy')handleEndTurn();
      return true;
    }
    const request=moveRequest('board:move:'+(++pilotSequence.current),actor.id,mode,x,y);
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
      if(receipt.request.actionId.startsWith('spell:compiled-effect:')){
        const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
        const applied=receipt.changes.find(c=>c.type==='spell.compiled-effect');
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const immune=receipt.events.some(e=>e.data.immune===true);
        const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':applied?(target?.name??'Target')+' gains '+String(applied.data.effectName)+' ('+String(applied.data.rounds)+' rounds).':immune?'Target immune.':'Targeting flat check failed.';
        if(applied&&target){
          spawnFloat(target.x,target.y,String(applied.data.effectName),'condition');
          spawnVfx({kind:'debuff_pulse',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
          focusActionAndReturn([actor,target],900);
        }else if(immune&&target){
          spawnImmunityOverlay(target);
          spawnFloat(target.x,target.y,'IMMUNE','miss');
          focusActionAndReturn([actor,target],900);
        }
        playSfx(applied?'hit':'miss');
        pushLog({actorName:actor.name,side:actor.side,action:name,detail});
        showResultBanner({actorName:actor.name,actionName:name,headline:applied?'Effect applied':receipt.status==='disrupted'?'Spell disrupted':immune?'Immune':'No effect',detail,tone:applied?'hit':'info'});
        continue;
      }
      if(receipt.request.actionId.startsWith('spell:direct-save:')){
        const name=receipt.changes.find(c=>c.type==='spell.debit')?.source.name??'Cast a Spell';
        const target=combatantSnapshot.state.find(c=>c.id===receipt.request.targetIds[0]);
        const save=receipt.events.find(e=>e.type==='check.degree');
        const damage=receipt.events.find(e=>e.type==='damage.after');
        const degree=save?.data.degree as DegreeOfSuccess|undefined;
        const amount=Number(damage?.data.amount??0);
        const conditions=receipt.events.filter(e=>e.type==='condition.apply').map(e=>String(e.data.condition)+(e.data.value===undefined?'':' '+e.data.value));
        const immune=receipt.events.some(e=>e.data.immune===true);
        const detail=receipt.status==='disrupted'?'Casting disrupted; actions and resources spent.':immune?'Target immune.':degree
          ?(target?.name??'Target')+': '+degreeLabel(degree)+(damage?' · '+amount+' damage':'')+(conditions.length?' · '+conditions.join(', '):'')
          :'Targeting flat check failed.';
        if(target&&receipt.status==='completed'){
          if(damage){
            const saveDmgType=typeof damage.data.damageType==='string'?damage.data.damageType:'force';
            const saveCol=vfxColorForDamageType(saveDmgType);
            const saveDefenses=defenseOverlayItemsFromEventData(damage.data);
            const damageImmune=saveDefenses.some(d=>d.kind==='immunity')&&amount===0;
            spawnFloat(target.x,target.y,damageImmune?'IMMUNE!':'-'+amount,damageImmune?'miss':degree==='criticalFailure'?'crit':'hit');
            const saveDice=typeof damage.data.diceCount==='number'?damage.data.diceCount:effectiveVfxDiceCount(2,degree==='criticalFailure');
            spawnVfx({kind:'damage_icons',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:saveCol.primary,secondaryColor:saveCol.secondary,damageType:saveDmgType,affectedCells:cellsForCombatant(target),isCrit:degree==='criticalFailure',diceCount:saveDice},degree==='criticalFailure'?860:760);
            if(saveDefenses.length>0)spawnDefenseOverlay(target,saveDefenses);
          }else if(!immune){
            spawnVfx({kind:'debuff_pulse',fromX:actor.x,fromY:actor.y,toX:target.x,toY:target.y,color:'#A78BFA',secondaryColor:'#EDE9FE'},760);
          }
          if(degree&&!immune)spawnSaveOverlay(target,degree);
          if(immune)spawnImmunityOverlay(target);
          for(const condition of conditions)spawnFloat(target.x,target.y,condition,'condition');
          if(immune||!degree)spawnFloat(target.x,target.y,immune?'IMMUNE':'MISS','miss');
          focusActionAndReturn([actor,target],900);
        }
        playSfx(receipt.status==='disrupted'||immune||!degree?'miss':degree==='criticalFailure'?'crit':'hit');
        pushLog({actorName:actor.name,side:actor.side,action:name,detail,degree});
        showResultBanner({actorName:actor.name,actionName:name,headline:receipt.status==='disrupted'?'Spell disrupted':degree?degreeLabel(degree):immune?'Immune':'Missed',detail,tone:receipt.status==='disrupted'||immune||!degree?'info':'hit'});
        continue;
      }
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
    try{saveEncounterCheckpoint(localStorage,checkpointKey,value,trustedMonsterRoots,trustedWornAcquisitions,trustedSharedSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,encounter,trustedAncestries,trustedDiehard);setCheckpointWarning('');}
    catch(e){setCheckpointWarning('Encounter checkpoint not saved: '+(e instanceof Error?e.message:String(e)));}
  },[checkpointKey,checkpointIdentity,trustedAncestries,trustedMonsterRoots,trustedWornAcquisitions,trustedSharedSkills,trustedEidolonWeapons,trustedEidolonArmor,initialRestrictedAuthority,trustedDiehard,checkpointBlocked,combatantSnapshot,turnOwner?.id,round,lightSources,darknessZones,logs,consumablesUsedByPc,adjudicationNotes,battleOutcome,pendingReaction,pendingHeroReroll]);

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
  ): boolean => {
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
    if(!options&&!pendingReaction&&!pendingHeroReroll){
      const geometry=boardStrikeGeometry();
      if(geometry.strike&&!strikePilotIssues(storedCombatants,attacker.id,target.id,weapon.id,geometry.strike,'ordinary',1).length){
        return dispatchBoardTransaction(strikeRequest('board:strike:'+(++pilotSequence.current),attacker.id,target.id,weapon.id),geometry);
      }
    }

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
  };

  /**
   * Handle Tile Click (Movement, Tumble Through, Climb, Fly, Sudden Charge, or Selecting Token)
   */
  const handleTileClick = (x: number, y: number) => {
    if (dragStateRef.current.moved||pendingHeroReroll||resolverPending||pilotBusyRef.current) return;

    // Interactive Spell Target Selection on the Flip-Mat!
    if (pendingSpellCast && activeCombatant) {
      const occupant = combatants.find((c) => !c.defeated && occupiesSquare(c,x,y));
      if (spellTargetingInfo.mode === 'tile') {
        executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, occupant ?? null, { x, y });
        return;
      }
      if (occupant && spellTargetingInfo.validTargets.some((t) => t.id === occupant.id)) {
        executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, occupant, { x, y });
        return;
      }
      return;
    }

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

    executeBoardMovement({ activeCombatant, moveMode, assuranceChoice:moveAssurance, canPay, pushLog, setMoveMode, reachableCells, chargeDraft, boardStrikeGeometry, storedCombatants, setChargeDraft, reloadMoveChoice, dispatchBoardTransaction, pilotSequence, tileMap, dispatchGroundMove, combatants, setCombatants, spendActions, applyDamageToCombatant, triggerUnitSlide, encounterLevel, triggerReactiveStrikes, stealthShelterFrom }, x, y);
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
  ) => {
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
    if(castChoice&&castPlan?.ok&&chosenTarget&&!spellshapeActive&&!selection?.weaponId&&!selection?.targetIds){
      const geometry=boardStrikeGeometry().strike;
      const bloodChoice=bloodMagicSelection&&bloodMagicChoices(activeCombatant,{spell,castKind:castPlan.option.kind,casterIndex:castPlan.option.casterIndex}).some(c=>c.id===bloodMagicSelection)?bloodMagicSelection:undefined;
      const request=directSaveSpellRequest('board:spell:'+(pilotSequence.current+1),{...castChoice,actionCost:cost},chosenTarget.id,bloodChoice);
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
  };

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
  const handleDragonbloodBreath=()=>{
    if(!activeCombatant||!turnOwner||!selectedTarget||checkpointBlocked||pilotBusyRef.current||resolverPending||pendingReaction||pendingHeroReroll||pendingSpellCast||battleOutcome!=='active')return;
    const run=(state:Combatant[])=>planDragonbloodBreath(state,activeCombatant.id,turnOwner.id,round,selectedTarget,encounter,tileMap);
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
  const handlePsiBurst=(mode:PsiBurstMode)=>{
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
  ) => {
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
        else if(dest){triggerUnitSlide([target.id],target.x,target.y,dest.x,dest.y,target.side);setCombatants(prev=>{
          const live=prev.find(c=>c.id===target.id);
          return live&&forcedMovementPermission(prev,live,forceCheck).status==='allowed'?reconcileReachBoundConditions(applyLegacyMovementPlacement(prev,live,dest.x,dest.y,dest.zFt)):prev;
        });appliedLabel='REPOSITIONED '+dest.cost+'FT';extraNote=' Moved to ('+dest.x+', '+dest.y+').';}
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
          const destTile = occupiedSquareKeys({...target,x:destX,y:destY}).map(k=>tileMap.get(k)).find(t=>t?.terrain==='hazard');
          if (destTile?.terrain === 'hazard') {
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
        if(choice&&forcedMovementPermission(combatants,activeCombatant).status==='allowed'){triggerUnitSlide([activeCombatant.id],activeCombatant.x,activeCombatant.y,choice.x,choice.y,activeCombatant.side);setCombatants(prev=>reconcileReachBoundConditions(applyLegacyMovementPlacement(prev,activeCombatant,choice.x,choice.y,choice.zFt)));extraNote=' Target repositions you 5 ft.';}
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
  };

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

    executeBoardTurnTransition({ turnOwner, combatants, sizeGeometry:{encounter,tileMap}, auraGeometry:{encounter,lightSources,darknessZones}, turnIndex, round, setRound, setCombatants, setTurnIndex, applyDamageToCombatant, spawnVfx, spawnFloat, showResultBanner, pushLog });
  };

  /**
   * Dying Recovery Check or Hero Point Stabilize
   */
  const handleDyingRecovery = (spendHeroPoint: boolean) => executeBoardDyingRecovery({ activeCombatant, setCombatants, pushLog, handleEndTurn }, spendHeroPoint);

  /**
   * Resolve Pending PC Reaction (Shield Block / Champion's Reaction)
   */
  const handleResolveReaction = (accept: boolean,choice?:DefensiveReactionChoice) => {
    if (!pendingReaction) return;
    const pr = choice?{...pendingReaction,type:choice.type,reactorId:choice.reactorId}:pendingReaction;
    setPendingReaction(null);
    const reactor = combatants.find((c) => c.id === pr.reactorId);
    if(pr.onDecision){pr.onDecision(accept&&!!reactor&&canOfferReaction(reactor)&&!cannotAct(reactor));return;}
    const targetId = pr.allyProtectedId ?? pr.reactorId;
    let dmg = pr.incomingDamage ?? 0;
    let reactionResistance:number|undefined;
    let reactionDamageIncrease:number|undefined;
    let counterDamage:{amount:number;type:string;targetId:string;name:string;sourceId:string}|undefined;
    let preventTrigger=false;
    let packets=pr.damagePackets??[{amount:dmg,type:pr.damageType??'slashing',precision:pr.precisionDamage}];

    let phaseResistance=0;
    if (accept && reactor&&canOfferReaction(reactor)&&!cannotAct(reactor)) {
      if(pr.type==='phase_familiar'){
        const natural=rollD20(),result=planPhaseFamiliar(combatants,targetId,reactor.id,natural);
        if(result){phaseResistance=result.resistance;setCombatants(prev=>planPhaseFamiliar(prev,targetId,reactor.id,natural)?.state??prev);pushLog({actorName:reactor.name,side:'pc',action:'Phase Familiar',detail:result.disrupted?'Hex disrupted; Focus Point and reaction spent.':'Resistance '+phaseResistance+' to all triggering damage; precision immunity.'});}
      } else if(pr.type==='magic_shield_block'&&reactor.reactionAvailable&&hasCondition(reactor,'Magic Shield')){
        const hard=getConditionValue(reactor,'Magic Shield');packets=reduceDamagePackets(packets,hard,!pr.magicalDamage);dmg=packets.reduce((n,p)=>n+p.amount,0);
        setCombatants(prev=>prev.map(c=>c.id===reactor.id?{...c,reactionAvailable:false,conditions:addOrUpdateCondition(removeCondition(c.conditions,'Magic Shield'),{name:'Shield Spell Immunity',durationRounds:100})}:c));
        pushLog({actorName:reactor.name,side:'pc',action:'Shield spell — Block',detail:'Hardness '+hard+'; '+dmg+' damage remaining. Cannot cast Shield for 10 minutes.'});
      } else if (pr.type === 'shield_block' && reactor.shield&&reactor.shieldHeld!==false&&hasCondition(reactor,'Shield Raised')&&!isShieldBroken(reactor.shield)) {
        const hard = effectiveShieldHardness(reactor);
        packets=reduceDamagePackets(packets,hard,true);
        const shieldDmg=packets.filter(p=>physicalDamage(p.type)).reduce((sum,p)=>sum+p.amount,0);
        dmg=packets.reduce((sum,p)=>sum+p.amount,0);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id && c.shield
              ? {
                  ...c,
                  reactionAvailable: false,
                  shield: { ...c.shield, currentHp: Math.max(0, c.shield.currentHp - shieldDmg) },
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: reactor.x,
            toY: reactor.y,
            color: '#60A5FA',
            secondaryColor: '#DBEAFE',
          },
          820
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Shield Block ↺',
          headline: `Blocked ${hard} Damage!`,
          highlightValue: `-${dmg} HP`,
          detail: `Hardness ${hard} absorbed blow (${dmg} HP to self & shield).`,
          tone: 'buff',
        });
        pushLog({
          actorName: reactor.name,
          side: 'pc',
          action: 'Shield Block ↺',
          detail: `Hardness ${hard} absorbed damage (${dmg} HP to self & shield).`,
        });
      } else if (pr.type === 'champions_reaction') {
        const cause = reactor.championCause;
        const res = cause==='desecration'?championSelfishResistance(reactor.level):championAllyResistance(reactor.level);
        const protectedUnit = combatants.find(c => c.id === targetId);
        const foe = combatants.find(c => c.id === pr.triggerActorId);
        if (protectedUnit && foe && championHitTargetEligible(reactor,protectedUnit.id) && res>0 && resolveDamagePackets(protectedUnit,packets).total>0 &&
            (cause!=='obedience'||ironCommandEligible(foe)) &&
            championReactionInRange(creatureDistanceFt(reactor,protectedUnit),creatureDistanceFt(reactor,foe),
              checkCreatureLine(reactor,protectedUnit,tileMap).blocked,checkCreatureLine(reactor,foe,tileMap).blocked)) {
        const ordinaryDamage=resolveDamagePackets(protectedUnit,packets).total;
        const protectedDamage=resolveDamagePackets({...protectedUnit,resistances:[...(protectedUnit.resistances??[]),{type:'all',value:res}]},packets).total;
        let detail = '';
        let enfeebleFoe = false;
        let kneelFoe=false;
        if (cause==='redemption' && redemptionDecision(!!foe.traits?.some(t=>t.toLowerCase()==='mindless'),protectedDamage)==='repent') {
          dmg=0;packets=[];preventTrigger=true;
          detail = 'Glimpse of Redemption: '+foe.name+' repents; '+protectedUnit.name+' takes no triggering damage.';
        } else if(cause==='obedience'||cause==='iniquity'){
          const dice=championReprisalDice(reactor.level);
          const name=CHAMPION_REACTIONS[cause];
          if(cause==='obedience'){
            kneelFoe=ironCommandDecision(foe,dice)==='kneel';
            if(!kneelFoe)counterDamage={amount:rollFormula(dice+'d6').total,type:'mental',targetId:foe.id,name,sourceId:reactor.id};
            detail=name+': '+foe.name+(kneelFoe?' kneels (Prone).':' refuses and takes '+counterDamage!.amount+' mental damage.')+' Your Strikes against it gain extra spirit damage through your next turn.';
          }else{
            reactionDamageIncrease=rollFormula(dice+'d6').total;
            counterDamage={amount:rollFormula(dice+'d6').total,type:'spirit',targetId:foe.id,name,sourceId:reactor.id};
            detail=name+': take '+reactionDamageIncrease+' additional triggering damage; '+foe.name+' takes '+counterDamage.amount+' spirit damage. Your Strikes against it gain extra spirit damage through your next turn.';
          }
        } else {
          reactionResistance=res;
          if(cause==='redemption'){
            enfeebleFoe=true;
            detail='Glimpse of Redemption: '+foe.name+' refuses; resistance '+res+' and Enfeebled 2 until the end of its next turn.';
          } else if(cause==='desecration'){
            detail='Selfish Shield: resistance '+res+' against triggering damage; extra spirit damage on Strikes against '+foe.name+' until the end of your next turn.';
          } else if(cause==='grandeur'){
            detail='Flash of Grandeur: resistance '+res+'; revealing light surrounds '+foe.name+' through the end of your next turn.';
          } else if(cause==='liberation'){
            detail='Liberating Step: resistance '+res+'. The ally may attempt a free Escape or new save, then Step for free (manual).';
          } else {
            detail='Retributive Strike: '+protectedUnit.name+' gains resistance '+res+' against the triggering damage.';
          }
        }
        const prevented=preventTrigger?ordinaryDamage:reactionResistance===undefined?0:Math.max(0,ordinaryDamage-protectedDamage);
        setCombatants((prev) =>
          prev.map((c) =>
            c.id === reactor.id
              ? { ...recordChampionSelfReaction(c,foe.id,turnOwner?.id===c.id), reactionAvailable: false }
              : c.id === pr.triggerActorId && cause==='grandeur'
              ? grandeurReveal(c,reactor,turnOwner?.id===reactor.id)
              : c.id === pr.triggerActorId && kneelFoe
              ? {...c,conditions:addOrUpdateCondition(c.conditions,{name:'Prone'})}
              : c.id === pr.triggerActorId && enfeebleFoe
              ? {
                  ...c,
                  conditions: addOrUpdateCondition(c.conditions, {
                    name: 'Enfeebled',
                    value: 2,
                    durationRounds: turnOwner?.id===c.id?2:1,
                    expiresOnId: c.id,
                    expiresAt: 'end',
                  }),
                }
              : c
          )
        );
        spawnVfx(
          {
            kind: 'shield_ward',
            fromX: reactor.x,
            fromY: reactor.y,
            toX: protectedUnit.x,
            toY: protectedUnit.y,
            color: '#F5C563',
            secondaryColor: '#FEF9C3',
          },
          840
        );
        showResultBanner({
          actorName: reactor.name,
          actionName: 'Champion’s Reaction ↺',
          headline: cause==='obedience'||cause==='iniquity'?CHAMPION_REACTIONS[cause]:`Shielded ${protectedUnit.name}!`,
          highlightValue: prevented>0?`-${prevented} DMG`:undefined,
          detail,
          tone: 'buff',
        });
        pushLog({ actorName: reactor.name, side: 'pc', action: 'Champion’s Reaction ↺', detail });
        // Retributive Strike: Strike the foe if it's within reach.
        if (cause==='justice' && !foe.defeated) {
          const melee = reactor.weapons.find((w) => !w.isRanged&&weaponReady(reactor,w));
          if (melee && withinCreatureReach(reactor,foe,meleeReachFt(reactor,melee))) {
            window.setTimeout(() => {
              executeStrike(reactor, foe, melee, { actionCost: 0, mapIncrement: 0, mapOverride: 0, labelOverride: 'Retributive Strike' });
            }, 0);
          }
        }
        }
      }
    }

    const attacker = combatants.find((c) => c.id === pr.triggerActorId);
    if (pr.attackSummary) {
      pushLog({
        actorName: attacker?.name ?? 'Enemy',
        side: attacker?.side ?? 'enemy',
        action: 'Strike',
        detail: pr.attackSummary,
        degree: pr.degree,
      });
    }

    if(pr.type!=='shield_block'&&pr.type!=='magic_shield_block'&&pr.type!=='champions_reaction'&&pr.type!=='phase_familiar') packets=reduceDamagePackets(packets,Math.max(0,(pr.incomingDamage??0)-dmg));
    if (!preventTrigger && (dmg > 0 || pr.persistentOnHit?.length || pr.persistentRecovery?.length)) {
      playSfx(pr.isCrit ? 'crit' : 'hit');
      const targetUnit = combatants.find((c) => c.id === targetId);
      if (targetUnit) {
        const reactDmgType = resolveMainDamageType(pr.damageType ?? 'slashing', packets);
        const reactCols = vfxColorForDamageType(reactDmgType);
        spawnVfx(
          {
            kind: 'damage_icons',
            fromX: attacker?.x ?? targetUnit.x,
            fromY: attacker?.y ?? targetUnit.y,
            toX: targetUnit.x,
            toY: targetUnit.y,
            color: reactCols.primary,
            secondaryColor: reactCols.secondary,
            damageType: reactDmgType,
            affectedCells: cellsForCombatant(targetUnit),
            isCrit: Boolean(pr.isCrit),
            diceCount: pr.diceCount ?? effectiveVfxDiceCount(1, Boolean(pr.isCrit)),
          },
          pr.isCrit ? 860 : 760
        );
      }
      applyDamageToCombatant(targetId, dmg, pr.damageType ?? 'slashing', Boolean(pr.isCrit), attacker?.name ?? 'Enemy Strike', { packets, persistent:pr.persistentOnHit,persistentRecovery:pr.persistentRecovery,falling:pr.fallingDamage,attackerId:pr.persistentRecovery?.length||pr.fallingDamage?undefined:attacker?.id,physicalAttack:!!pr.attackSummary,strike:!!pr.attackSummary,criticalAttack:pr.criticalAttack===true,nonlethal:pr.nonlethalDamage===true,magical:pr.magicalDamage,reactionResistance,reactionDamageIncrease,phaseFamiliarResistance:phaseResistance,defensiveReactionResolved:true });
    } else if (accept) {
      playSfx('shieldBlock');
    }
    if(counterDamage)applyDamageToCombatant(counterDamage.targetId,counterDamage.amount,counterDamage.type,false,counterDamage.name,{attackerId:counterDamage.sourceId});
  };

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
  useEffect(() => {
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
      if (decision.type === 'reload' && decision.weapon) {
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
              const dmg = deg === 'criticalSuccess' ? 0 : deg === 'success' ? Math.floor(base / 2) : deg === 'criticalFailure' ? base * 2 : base;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCombatant, combatants, battleOutcome, pendingReaction, pendingHeroReroll,resolverPending]);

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

  return (
    <>
    <div inert={!!resolverPending||checkpointBlocked||!!scoundrelStepDraft} className="combat-workspace gap-1.5 select-none">
      {checkpointWarning&&<div role="alert" className="text-xs text-amber-300 p-2 border border-amber-500/40 rounded">{checkpointWarning}</div>}
      {checkpointKey&&(pendingReaction||pendingHeroReroll)&&<div className="text-xs text-amber-300 p-1">Legacy decision: reloading restores the last stable encounter checkpoint.</div>}
      {/* Slim 1-Row Initiative Ribbon (Zero wrapping on phones; hold any chip to inspect!) */}
      <div className="shrink-0 rounded-lg bg-[#1A1F2B] border border-white/10 px-2 py-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
        <span className="text-[11px] font-mono font-bold text-[#E5B85C] shrink-0 mr-1 tabular-nums">
          R{round}
        </span>
        {combatants.map((c, idx) => {
          if (c.masterCombatantId) return null;
          const isCur = idx === turnIndex;
          const petCount = combatants.filter((p) => p.masterCombatantId === c.id && !p.defeated).length;
          const chipLp = longPressProps(() =>
            buildCombatantInspect(
              c,
              Boolean(activeCombatant && c.side !== activeCombatant.side && isFlankedBy(c, activeCombatant, combatants))
            )
          );
          return (
            <button
              key={c.id}
              type="button"
              {...chipLp}
              onClick={() => {
                setSelectedTargetId(c.id);
                setInspectedTile(null);
                centerCameraOn(c.x, c.y);
              }}
              className={`inline-flex items-center gap-1 pl-1 pr-2 py-0.5 min-h-[30px] rounded-md text-[11px] whitespace-nowrap border transition-colors shrink-0 cursor-pointer ${
                c.defeated
                  ? 'bg-white/5 border-white/5 text-[#6B7280] line-through'
                  : isCur
                  ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-bold'
                  : selectedTargetId === c.id
                  ? 'bg-[#262E40] border-white/50 text-[#F3F4F6]'
                  : c.side === 'pc'
                  ? 'bg-[#11141B] border-[#62C38E]/35 text-[#F3F4F6]'
                  : 'bg-[#11141B] border-[#E26A66]/40 text-[#F3F4F6]'
              }`}
            >
              <CombatAvatarThumb
                src={c.portraitUrl}
                name={c.name}
                color={c.tokenColor}
                className={`w-4 h-4 ${c.defeated ? 'opacity-40 grayscale' : ''}`}
              />
              <span>
                {c.name.split(' ')[0]}
                {petCount > 0 && <span className="ml-0.5 opacity-75">+{petCount}</span>}{' '}
                <span className="font-mono tabular-nums opacity-85">
                  {c.side === 'enemy' ? getEnemyWoundStatus(c).shortLabel : c.currentHp}
                </span>
                {dmMode && c.side === 'enemy' && (
                  <span className={`ml-1 font-mono tabular-nums ${DM_DIM_TEXT_CLASS}`} title="DM Mode: true HP">
                    {c.currentHp}/{c.maxHp}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Main Viewport-Locked Split: Flip-Mat Canvas (Top/Left) + Docked Command Deck (Bottom/Right) */}
      <div className="combat-stage-split">
        {/* 24x30 Official Paizo Flip-Mat Pan/Zoom Viewport */}
        <div className="combat-map-pane">
          <div
            ref={viewportRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onPointerLeave={onPointerUp}
            className="relative flex-1 min-h-0 rounded-xl overflow-hidden border border-white/15 bg-[#0D1017] select-none touch-none overscroll-contain cursor-grab active:cursor-grabbing"
          >
            {/* TOP-LEFT FLOATING COMPACT TARGET HUD (Zero page space wasted between map & controls!) */}
            {selectedTarget && (() => {
              const targetFlanked = Boolean(
                activeCombatant &&
                  selectedTarget.side !== activeCombatant.side &&
                  isFlankedBy(selectedTarget, activeCombatant, combatants)
              );
              const targetSummary = getCombatantConditionSummary(selectedTarget, targetFlanked);
              const distFt =
                activeCombatant && activeCombatant.id !== selectedTarget.id
                  ? creatureDistanceFt(activeCombatant,selectedTarget)
                  : undefined;
              const targetLp = longPressProps(() =>
                buildCombatantInspect(selectedTarget, targetFlanked, distFt)
              );
              return (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute top-2 left-2 z-40 max-w-[calc(100%-136px)] sm:max-w-[290px]"
                >
                  <button
                    type="button"
                    {...targetLp}
                    onClick={(e) => {
                      e.stopPropagation();
                      inspect(buildCombatantInspect(selectedTarget, targetFlanked, distFt));
                    }}
                    title="Tap or hold to inspect target stats & conditions"
                    className="w-full text-left rounded-lg bg-[#11141B]/90 hover:bg-[#161B26]/95 backdrop-blur-md border border-white/15 px-2 py-1.5 shadow-lg cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CombatAvatarThumb
                        src={selectedTarget.portraitUrl}
                        name={selectedTarget.name}
                        color={selectedTarget.tokenColor}
                        className={`w-6 h-6 ring-1 shrink-0 ${
                          selectedTarget.side === 'pc' ? 'ring-[#62C38E]/80' : 'ring-[#E26A66]/80'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] leading-tight">
                          <span className="font-semibold text-[#F3F4F6] truncate">{selectedTarget.name}</span>
                          {distFt !== undefined && (
                            <span className="font-mono text-[10px] text-[#E5B85C] tabular-nums shrink-0">
                              {distFt}ft
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums truncate">
                          {selectedTarget.side === 'enemy' ? (
                            <>
                              {formatEnemyHpStatus(selectedTarget)} · AC {formatEnemyAcLabel(selectedTarget)}
                              {dmMode && (
                                <span className={`ml-1 ${DM_DIM_TEXT_CLASS}`} title="DM Mode: true stats">
                                  [DM: HP {selectedTarget.currentHp}/{selectedTarget.maxHp} · AC {selectedTarget.ac}]
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              HP {selectedTarget.currentHp}/{selectedTarget.maxHp} · AC {selectedTarget.ac}
                            </>
                          )}
                          {selectedTarget.zFt !== 0 ? ` · ${selectedTarget.zFt > 0 ? `+${selectedTarget.zFt}` : selectedTarget.zFt}'` : ''}
                        </div>
                      </div>
                    </div>
                    {(targetSummary.persistentDamages.length > 0 || targetSummary.statBadges.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1 mt-1 pt-1 border-t border-white/10">
                        {targetSummary.persistentDamages.map((pd) => (
                          <PersistentDamageIcon key={pd.id} item={pd} compact />
                        ))}
                        {targetSummary.statBadges.slice(0, 4).map((sb) => (
                          <StatModifierIcon key={sb.id} item={sb} compact />
                        ))}
                      </div>
                    )}
                  </button>
                  {dmMode && selectedTarget.side==='enemy' && npcCombatInventory(selectedTarget,encounter.id).length>0 && (
                    <div className="text-[10px] font-mono mt-1 p-1.5 bg-[#11141B] rounded text-[#E5B85C]">
                      <div className="font-semibold mb-0.5">DM: Encounter supplies</div>
                      {npcCombatInventory(selectedTarget,encounter.id).map(item=><div key={item.id}>{item.name}: {item.remaining}/{item.quantity}{item.ready!==undefined?(item.ready?' · ready':' · stowed/unloaded'):''}</div>)}
                    </div>
                  )}
                  {dmMode && selectedTarget.side === 'enemy' && ((selectedTarget.manualReview?.length ?? 0)>0 || selectedTarget.abilities?.some(a=>a.type==='manual')) && (
                    <details className="text-xs text-[#E5B85C] mt-1 max-h-36 overflow-y-auto p-2 bg-[#11141B] rounded">
                      <summary>DM: published abilities and review notes</summary>
                      {(selectedTarget.manualReview ?? []).map((note,i)=><p key={i}>{note}</p>)}
                      {(selectedTarget.abilities ?? []).filter(a=>a.type==='manual'||a.type==='passive').map((a,i)=><p key={i} className="mt-1"><strong>{a.name}</strong> · {a.actions}: {a.description}</p>)}
                    </details>
                  )}
                </div>
              );
            })()}

            {/* TOP-RIGHT FLOATING COMPACT MAP TOOLS (Center, Fit, Zoom +/-, Layer Cycle) */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-2 right-2 z-40 flex items-center gap-1 rounded-lg bg-[#11141B]/88 backdrop-blur-md border border-white/15 p-1 shadow-lg"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  cycleMapLayerMode();
                }}
                className="h-7 px-1.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-medium text-[#E5B85C] inline-flex items-center gap-1 cursor-pointer"
                title={`Map Overlay: ${mapLayerMode === 'art_rules' ? 'Art + Rules' : mapLayerMode === 'rules_high' ? 'High Rules' : 'Clean Art'} (tap to cycle)`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {mapLayerMode === 'art_rules' ? 'Art+Rules' : mapLayerMode === 'rules_high' ? 'Rules' : 'Art'}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoomAtPoint(tilePx - 6);
                }}
                className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                title="Zoom out"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  applyZoomAtPoint(tilePx + 6);
                }}
                className="w-7 h-7 rounded bg-white/5 hover:bg-white/15 text-[#D1D5DB] flex items-center justify-center cursor-pointer"
                title="Zoom in"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleFitFullMat();
                }}
                className="h-7 px-1.5 rounded bg-white/5 hover:bg-white/15 text-[10px] font-semibold text-[#D1D5DB] cursor-pointer"
                title="Fit full 24×30 Flip-Mat"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (activeCombatant) centerCameraOn(activeCombatant.x, activeCombatant.y);
                }}
                className="w-7 h-7 rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C]/35 text-[#E5B85C] flex items-center justify-center cursor-pointer"
                title="Center on active turn"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* BOTTOM-RIM FLOATING OVERLAY STACK: Reactions, Spell Targets, Move Mode, Tile Info, & Non-Blocking Result Toast */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-2 inset-x-2 z-45 flex flex-col items-center gap-1.5 pointer-events-none"
            >
              {/* Pending Reaction Prompt */}
              {pendingReaction && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1F1215]/95 backdrop-blur-md border border-[#E26A66]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] min-w-0 flex-1">
                    <strong className="text-[#E5B85C]">Reaction ↺:</strong> {pendingReaction.triggerActionLabel}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {pendingReaction.choices?.length?pendingReaction.choices.map(choice=><button key={choice.reactorId+choice.type} type="button" onClick={()=>handleResolveReaction(true,choice)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold">{choice.label}</button>):<button type="button" onClick={()=>handleResolveReaction(true)} className="px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer">{pendingReaction.type==='counter_performance'?'Counter Performance':pendingReaction.type==='phase_familiar'?'Phase Familiar':pendingReaction.type==='nimble_dodge'?'Nimble Dodge':pendingReaction.type==='magic_shield_block'?'Block with Shield spell':pendingReaction.type==='shield_block'?'Shield Block':'Champion reaction'}</button>}
                    <button
                      type="button"
                      onClick={() => handleResolveReaction(false)}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/10 text-xs text-[#F3F4F6] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              )}

              {repositionDraft&&activeCombatant?.id===repositionDraft.actorId&&selectedTarget?.id===repositionDraft.targetId&&!pendingReaction&&!pendingHeroReroll&&!pendingSpellCast&&(()=>{
                const weapon=activeCombatant.weapons.find(w=>!w.isRanged&&weaponReady(activeCombatant,w)&&w.traits.some(t=>t.toLowerCase()==='reposition'));
                const choices=repositionOptions(activeCombatant,selectedTarget,meleeReachFt(activeCombatant,weapon),10,combatants,encounter,tileMap);
                return <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 border border-[#D4A24C]/70 px-3 py-2 text-xs text-[#F3F4F6]">
                  <div className="flex justify-between items-center"><strong>Reposition {selectedTarget.name}{repositionDraft.assuranceSkill?' (Assurance)':''}: choose destination</strong><button type="button" onClick={()=>setRepositionDraft(null)} className="px-2 py-1">Cancel</button></div>
                  <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">{choices.map(p=><button key={tileKey(p.x,p.y)} type="button" onClick={()=>handleTacticalSkill('reposition',tileKey(p.x,p.y),false,false,repositionDraft.assuranceSkill)} className="px-2 py-1 rounded border border-[#D4A24C]/70">({p.x+1}, {p.y+1}) · {p.distanceFt} ft</button>)}{!choices.length&&<span>No legal destinations within reach.</span>}</div>
                </div>;})()}
              {/* Pending Hero Point Reroll */}
              {pendingHeroReroll && (
                <div className="pointer-events-auto w-full max-w-[460px] rounded-lg bg-[#1D1810]/95 backdrop-blur-md border border-[#D4A24C]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xl">
                  <div className="text-xs text-[#F3F4F6] min-w-0 flex-1">
                    <strong className="text-[#E5B85C]">Fortune choice:</strong> {pendingHeroReroll.pcName} rolled{' '}
                    {pendingHeroReroll.previousTotal} (d20={pendingHeroReroll.previousNat}) on {pendingHeroReroll.label} and failed (DC {pendingHeroReroll.dc}). Choose one reroll or keep the result.
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    {pendingHeroReroll.luckOptions?.map(choice=><button key={choice.name} type="button" onClick={()=>{setPendingHeroReroll(null);choice.onUse();}} className="px-3 py-1.5 rounded-md bg-[#62C38E]/20 border border-[#62C38E]/50 text-xs">{choice.name}</button>)}
                    {pendingHeroReroll.heroAvailable!==false&&<button
                      type="button"
                      onClick={() => {
                        const fn = pendingHeroReroll.onReroll;
                        setPendingHeroReroll(null);
                        fn();
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Hero Point</span>
                    </button>}
                    <button
                      type="button"
                      onClick={() => {
                        const keep = pendingHeroReroll.onKeep;
                        setPendingHeroReroll(null);
                        keep?.();
                      }}
                      className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/10 text-xs text-[#F3F4F6] cursor-pointer"
                    >
                      Keep
                    </button>
                  </div>
                </div>
              )}

              {/* Interactive Spell Target Picker (Docked right at bottom rim of map — zero scrolling!) */}
              {pendingSpellCast && activeCombatant && (
                <div className="pointer-events-auto w-full max-w-[520px] rounded-lg bg-[#1A160E]/95 backdrop-blur-md border border-[#F5C563]/75 px-3 py-2 space-y-1.5 shadow-xl">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#F3F4F6] flex items-center gap-1.5 min-w-0">
                      <SpellTargetPromptIcon className="w-3.5 h-3.5 text-[#F5C563] shrink-0" />
                      <span className="truncate">
                        <strong className="text-[#F5C563]">{pendingSpellCast.spell.name}</strong> ({pendingSpellCast.actionCost}◆
                        {spellTargetingInfo.shapeLabel ? ` · ${spellTargetingInfo.shapeLabel}` : ` · ${spellTargetingInfo.effectiveRangeFt}ft`}) —{' '}
                        {pendingSpellCast.spell.targetType === 'aoeCone' || pendingSpellCast.spell.targetType === 'aoeLine'
                          ? 'Aim direction & tap'
                          : spellTargetingInfo.mode === 'tile'
                          ? 'Tap square/foe'
                          : 'Tap target'}
                        {spellTargetingInfo.previewCells.size > 0 && (
                          <span className="ml-1.5 font-mono text-[11px] tabular-nums">
                            ({spellTargetingInfo.previewEnemyCount} foe{spellTargetingInfo.previewEnemyCount === 1 ? '' : 's'}
                            {spellTargetingInfo.previewAllyCount > 0 && (
                              <span className="text-[#FCA5A5]"> · {spellTargetingInfo.previewAllyCount} ally!</span>
                            )}
                            )
                          </span>
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingSpellCast(null);
                        setSpellHoverTile(null);setRunicTargetId(null);setMultiSpellTargetIds([]);castChoiceRef.current=null;
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-semibold text-[#F3F4F6] shrink-0 cursor-pointer"
                    >
                      <X className="w-3 h-3" /> Cancel
                    </button>
                  </div>
                  {(()=>{const selection=castChoiceRef.current;if(!selection)return null;const plan=planCastExecution(activeCombatant,{...selection,actionCost:pendingSpellCast.actionCost});if(!plan.ok)return null;const cast={spell:plan.spell,castKind:plan.option.kind,casterIndex:plan.option.casterIndex};if(!bloodMagicEligible(activeCombatant,cast))return null;const choices=bloodMagicChoices(activeCombatant,cast);return <label className="block text-xs text-[#F5C563]">Blood Magic (direct-save automation only) <select className="bg-[#11141B] text-[#F3F4F6]" value={bloodMagicSelection} onChange={e=>setBloodMagicSelection(e.target.value)}><option value="">Resolve manually</option>{choices.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>;})()}
                  {pendingSpellCast.spell.name.toLowerCase()==='uplifting overture'&&<label className="flex items-center gap-2 text-xs text-[#FDE68A]">Choose skill before tapping an ally <select value={overtureSkill??''} onChange={e=>setOvertureSkill((e.target.value||undefined) as SkillKey|undefined)} className="bg-[#11141B] border border-white/15 rounded p-1"><option value="">Choose</option>{OVERTURE_COMBAT_SKILLS.map(sk=><option key={sk} value={sk}>{sk}</option>)}</select></label>}
                  {runicTargetId&&(()=>{const target=combatants.find(c=>c.id===runicTargetId);return target?<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Choose {target.name}'s weapon: {target.weapons.filter(runicWeaponEligible).map(w=><button key={w.id} type="button" className="px-2 py-1 rounded border border-[#62C38E]" onClick={()=>executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,target,{x:target.x,y:target.y},{weaponId:w.id})}>{w.name}</button>)}</div>:null;})()}
                  {(()=>{const projectileRule=forceBarrageProjectiles(pendingSpellCast.spell,activeCombatant.level,pendingSpellCast.actionCost);if(!projectileRule)return null;
                    const first=combatants.find(c=>c.id===multiSpellTargetIds[0]);
                    const confirmed=planProjectileAllocation(projectileRule,activeCombatant,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
                    return <div className="flex flex-wrap gap-1 items-center text-xs text-[#FDE68A]">
                      <span>Allocate {projectileRule.count} shards ({multiSpellTargetIds.length} assigned). Tap a target to add one.</span>
                      {Array.from(new Set(multiSpellTargetIds)).map(id=><button key={id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={()=>setMultiSpellTargetIds(prev=>{const next=[...prev];const i=next.lastIndexOf(id);if(i>=0)next.splice(i,1);return next;})}>{combatants.find(c=>c.id===id)?.name??id} ×{multiSpellTargetIds.filter(x=>x===id).length} (−1)</button>)}
                      <button type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast allocated shards</button>
                    </div>;})()}
                  {(()=>{const countRule=spellTargetCount(pendingSpellCast.spell);if(!countRule)return null;
                    const first=combatants.find(c=>c.id===multiSpellTargetIds[0]);
                    const confirmed=resolveSpellTargetSelection(activeCombatant,pendingSpellCast.spell,multiSpellTargetIds,combatants,spellTargetingInfo.effectiveRangeFt,encounter,tileMap);
                    return <div className="flex flex-wrap gap-1 text-xs text-[#FDE68A] items-center">
                      <span>Choose {countRule.min===countRule.max?countRule.max:countRule.min+'–'+countRule.max} targets ({multiSpellTargetIds.length} selected).</span>
                      {multiSpellTargetIds.map(id=><button key={id} type="button" className="px-2 py-1 rounded border border-[#E5B85C]" onClick={()=>setMultiSpellTargetIds(prev=>prev.filter(x=>x!==id))}>{combatants.find(c=>c.id===id)?.name??id} ×</button>)}
                      {pendingSpellCast.spell.name.toLowerCase()==='enlarge'&&pendingSpellCast.spell.rank>=6?(['Large','Huge'] as const).map(sizeMode=><button key={sizeMode} type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds,sizeMode});}}>Grow to {sizeMode}</button>):<button type="button" disabled={!confirmed.ok||!first} className="px-2 py-1 rounded border border-[#E5B85C] disabled:opacity-35" onClick={()=>{if(first)executeSpellCast(pendingSpellCast.spell,pendingSpellCast.actionCost,first,{x:first.x,y:first.y},{targetIds:multiSpellTargetIds});}}>Cast on selected</button>}
                    </div>;})()}
                  {spellTargetingInfo.validTargets.length > 0 ? (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {spellTargetingInfo.validTargets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() =>
                            executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, t, { x: t.x, y: t.y })
                          }
                          className={`px-2.5 py-1 min-h-[30px] rounded text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer ${
                            multiSpellTargetIds.includes(t.id)
                              ? 'bg-[#F5C563] text-[#11141B] border-[#F5C563]'
                              : spellTargetingInfo.mode === 'ally'
                              ? 'bg-[#62C38E]/20 hover:bg-[#62C38E] hover:text-[#11141B] border-[#62C38E]/60 text-[#86EFAC]'
                              : 'bg-[#D4A24C]/25 hover:bg-[#F5C563] hover:text-[#11141B] border-[#F5C563]/65 text-[#FDE68A]'
                          }`}
                        >
                          {t.name} (
                          {t.side === 'enemy' ? getEnemyWoundStatus(t).label : `${t.currentHp}/${t.maxHp}`})
                        </button>
                      ))}
                    </div>
                  ) : (
                    spellTargetingInfo.mode !== 'tile' && (
                      <div className="text-[11px] text-[#FCA5A5]">
                        No valid targets within {spellTargetingInfo.effectiveRangeFt} ft &amp; line of sight.
                      </div>
                    )
                  )}
                </div>
              )}

              {/* Active Movement Mode Strip */}
              {!pendingSpellCast && moveMode !== 'none' && activeCombatant && (
                <div className="pointer-events-auto rounded-lg bg-[#0F1E18]/94 backdrop-blur-md border border-[#62C38E]/65 px-3 py-1.5 flex items-center gap-2.5 text-xs shadow-lg">
                  <Footprints className="w-3.5 h-3.5 text-[#62C38E] shrink-0" />
                  <span className="text-[#D1FAE5] font-medium">
                    {moveMode==='sudden_charge'?(chargeDraft?.second?'Choose a melee Strike or finish without attacking.':chargeDraft?.first?'Choose second Stride destination.':'Choose first Stride destination.'):<span>Tap a green square to <strong className="capitalize">{moveMode.replace(/_/g, ' ')}</strong></span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMoveMode('none')}
                    className="px-2 py-0.5 rounded bg-white/10 text-[11px] text-[#F3F4F6] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {!pendingSpellCast&&moveMode==='sudden_charge'&&activeCombatant&&chargeDraft?.actorId===activeCombatant.id&&chargeDraft.first&&chargeDraft.second&&(()=>{
                const selection={actorId:activeCombatant.id,first:chargeDraft.first,second:chargeDraft.second};
                const geometry=boardStrikeGeometry();
                const choices=suddenChargeStrikeChoices(storedCombatants,selection,geometry);
                const submit=(strike?:{targetId:string;weaponId:string})=>{
                  if(dispatchBoardTransaction(suddenChargeRequest('board:charge:'+(++pilotSequence.current),{...selection,strike}),geometry)){setChargeDraft(null);setMoveMode('none');}
                };
                return <div className="pointer-events-auto max-w-[440px] rounded-lg border border-[#62C38E]/65 bg-[#0F1E18]/95 p-2 flex flex-wrap gap-1 text-xs">
                  {choices.map(choice=><button key={choice.targetId+':'+choice.weaponId} className="border border-white/20 rounded px-2 py-2" type="button" onClick={()=>submit(choice)}>{choice.weaponName} → {choice.targetName}</button>)}
                  <button type="button" className="border border-white/20 rounded px-2 py-2" onClick={()=>submit()}>Finish without Strike</button>
                </div>;
              })()}

              {/* Compact Inspected Tile Chip */}
              {inspectedTile && !pendingSpellCast && !pendingReaction && !pendingHeroReroll && (() => {
                const detail = inspectTileDetail(inspectedTile.x, inspectedTile.y);
                return (
                  <div className="pointer-events-auto w-full max-w-[440px] rounded-lg bg-[#11141B]/92 backdrop-blur-md border border-[#D4A24C]/50 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] shadow-lg">
                    <button
                      type="button"
                      onClick={() => inspect(detail)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="font-semibold text-[#E5B85C]">{detail.title}</span>{' '}
                      <span className="text-[#9CA3AF] font-mono">({inspectedTile.x},{inspectedTile.y})</span>{' '}
                      <span className="text-[#D1D5DB]">— {detail.sections[0]?.body.split('\n')[0]}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedTile(null)}
                      className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] shrink-0 cursor-pointer"
                      title="Close"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })()}

              {/* Secondary Combat Objectives Floating Strip */}
              {encounter.objectives && encounter.objectives.length > 0 && battleOutcome === 'active' && !pendingSpellCast && !pendingReaction && !pendingHeroReroll && (
                <div className="pointer-events-auto w-full max-w-[540px] flex flex-wrap items-center justify-center gap-1.5">
                  {encounter.objectives.map((obj) => {
                    const done = completedObjectiveIds.includes(obj.id);
                    const expired = !done && Boolean(obj.maxRound && round > obj.maxRound);
                    const prog = obj.kind === 'survive_rounds' ? Math.min(round, obj.requiredSuccesses ?? 3) : objectiveProgress[obj.id] ?? 0;
                    const req = obj.requiredSuccesses ?? (obj.kind === 'morale_surrender' ? 1 : obj.kind === 'survive_rounds' ? 3 : 2);
                    const cost = obj.actions ?? 1;
                    const isPcTurn = activeCombatant?.side === 'pc' && !activeCombatant.defeated;
                    const inRange =
                      typeof obj.x !== 'number' ||
                      typeof obj.y !== 'number' ||
                      (activeCombatant
                        ? getPf2eDistanceFt3D(activeCombatant.x, activeCombatant.y, activeCombatant.zFt, obj.x, obj.y, 0) <= (obj.rangeFt ?? 10)
                        : false);
                    const totalEnemyMax = combatants.filter((c) => c.side === 'enemy').reduce((s, e) => s + e.maxHp, 0);
                    const totalEnemyCur = combatants.filter((c) => c.side === 'enemy' && !c.defeated).reduce((s, e) => s + Math.max(0, e.currentHp), 0);
                    const enemyHpPct = totalEnemyMax > 0 ? Math.round((totalEnemyCur / totalEnemyMax) * 100) : 100;
                    const moraleUnlocked =
                      obj.kind !== 'morale_surrender' || enemyHpPct <= (obj.unlockWhenEnemyHpPctBelow ?? 55);
                    const canTry =
                      !done &&
                      !expired &&
                      obj.kind !== 'survive_rounds' &&
                      isPcTurn &&
                      (activeCombatant?.actionsRemaining ?? 0) >= cost &&
                      inRange &&
                      moraleUnlocked;

                    return (
                      <div
                        key={obj.id}
                        className={`rounded-lg backdrop-blur-md border px-2.5 py-1.5 flex items-center gap-2 text-[11px] shadow-lg ${
                          done
                            ? 'bg-[#0F1E18]/92 border-[#62C38E]/55 text-[#D1FAE5]'
                            : expired
                            ? 'bg-[#1F1518]/90 border-white/15 text-[#9CA3AF]'
                            : 'bg-[#11141B]/92 border-[#D4A24C]/55 text-[#F3F4F6]'
                        }`}
                        title={obj.description}
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#E5B85C]">{obj.title}</span>{' '}
                          <span className="font-mono text-[#D1D5DB]">
                            {done ? 'DONE' : expired ? 'MISSED' : `${prog}/${req}`}
                          </span>
                          {!done && !expired && obj.maxRound && (
                            <span className="ml-1 text-[10px] text-[#FCA5A5] font-mono">≤R{obj.maxRound}</span>
                          )}
                          {!done && !expired && typeof obj.x === 'number' && typeof obj.y === 'number' && !inRange && (
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              ({obj.x},{obj.y})
                            </span>
                          )}
                          {!done && !expired && obj.kind === 'morale_surrender' && !moraleUnlocked && (
                            <span className="ml-1 text-[10px] text-[#9CA3AF]">
                              (≤{obj.unlockWhenEnemyHpPctBelow ?? 55}% foe HP)
                            </span>
                          )}
                        </div>
                        {canTry && (
                          <button
                            type="button"
                            onClick={() => handleAttemptObjective(obj)}
                            className="px-2 py-0.5 rounded bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] font-bold text-[10px] whitespace-nowrap cursor-pointer"
                          >
                            Attempt ({cost}◆)
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Non-Blocking Bottom-Rim Combat Result Toast (Tap to dismiss; never blocks center battlefield!) */}
              {!pendingSpellCast && !pendingReaction && !pendingHeroReroll && (
                <CombatResultOverlay banner={resultBanner} onDismiss={() => setResultBanner(null)} />
              )}
            </div>

            {/* Map Stage */}
            <div
              style={{
                width: encounter.gridWidth * tilePx,
                height: encounter.gridHeight * tilePx,
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0)`,
              }}
              className="relative will-change-transform"
            >
              {encounter.backgroundMapUrl && (
                <img
                  src={encounter.backgroundMapUrl}
                  alt={encounter.title}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className={`absolute inset-0 w-full h-full object-fill pointer-events-none transition-opacity ${
                    mapLayerMode === 'clean_art'
                      ? 'opacity-100'
                      : mapLayerMode === 'rules_high'
                      ? 'opacity-40'
                      : 'opacity-90'
                  }`}
                />
              )}

              {/* Grid Tiles (24x30) with Functional Terrain Recognition & Long-Press Inspect */}
              <div
                className="absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${encounter.gridWidth}, ${tilePx}px)`,
                  gridTemplateRows: `repeat(${encounter.gridHeight}, ${tilePx}px)`,
                }}
              >
                {Array.from({ length: encounter.gridHeight }).map((_, y) =>
                  Array.from({ length: encounter.gridWidth }).map((__, x) => {
                    const k = tileKey(x, y);
                    const tile = tileMap.get(k);
                    const terrain = tile?.terrain ?? 'open';
                    const elev = tile?.elevationFt ?? 0;
                    const reach = reachableCells.get(k);
                    const sqLight = lightGrid.get(k);
                    const isInspected = inspectedTile?.x === x && inspectedTile?.y === y;
                    const highRules = mapLayerMode === 'rules_high';
                    const cleanArt = mapLayerMode === 'clean_art';

                    const nTile = tileMap.get(tileKey(x, y - 1));
                    const sTile = tileMap.get(tileKey(x, y + 1));
                    const wTile = tileMap.get(tileKey(x - 1, y));
                    const eTile = tileMap.get(tileKey(x + 1, y));
                    const nElev = nTile?.elevationFt ?? 0;
                    const sElev = sTile?.elevationFt ?? 0;
                    const wElev = wTile?.elevationFt ?? 0;
                    const eElev = eTile?.elevationFt ?? 0;
                    const nTerrain = nTile?.terrain ?? 'open';
                    const sTerrain = sTile?.terrain ?? 'open';
                    const wTerrain = wTile?.terrain ?? 'open';
                    const eTerrain = eTile?.terrain ?? 'open';

                    let bgClass = 'bg-transparent';
                    const extraStyle: React.CSSProperties = {};

                    if (!cleanArt) {
                      if (terrain === 'wall') {
                        bgClass = highRules ? 'bg-[#1D2433]/82' : 'bg-[#0B0F1A]/18';
                        if (highRules) {
                          extraStyle.backgroundImage =
                            'repeating-linear-gradient(135deg, rgba(148,163,184,0.22) 0px, rgba(148,163,184,0.22) 3px, transparent 3px, transparent 8px)';
                        }
                        const wallEdge = highRules ? '1.5px solid rgba(148,163,184,0.65)' : '1px solid rgba(203,213,225,0.28)';
                        if (y > 0 && nTerrain !== 'wall') extraStyle.borderTop = wallEdge;
                        if (y < encounter.gridHeight - 1 && sTerrain !== 'wall') extraStyle.borderBottom = wallEdge;
                        if (x > 0 && wTerrain !== 'wall') extraStyle.borderLeft = wallEdge;
                        if (x < encounter.gridWidth - 1 && eTerrain !== 'wall') extraStyle.borderRight = wallEdge;
                      } else if (terrain === 'water') {
                        bgClass = highRules ? 'bg-[#0E4A7A]/62' : 'bg-[#0C4A6E]/14';
                        if (highRules) {
                          extraStyle.backgroundImage =
                            'repeating-linear-gradient(0deg, rgba(125,211,252,0.18) 0px, rgba(125,211,252,0.18) 1px, transparent 1px, transparent 6px)';
                        }
                        const shoreEdge = highRules ? '1.5px solid rgba(56,189,248,0.65)' : '1px solid rgba(125,211,252,0.32)';
                        if (y > 0 && nTerrain !== 'water') extraStyle.borderTop = shoreEdge;
                        if (y < encounter.gridHeight - 1 && sTerrain !== 'water') extraStyle.borderBottom = shoreEdge;
                        if (x > 0 && wTerrain !== 'water') extraStyle.borderLeft = shoreEdge;
                        if (x < encounter.gridWidth - 1 && eTerrain !== 'water') extraStyle.borderRight = shoreEdge;
                      } else if (terrain === 'difficult' || terrain === 'greater_difficult') {
                        bgClass = highRules ? 'bg-[#785121]/45' : 'bg-[#785121]/[0.09]';
                        extraStyle.backgroundImage = highRules
                          ? 'repeating-linear-gradient(45deg, rgba(245,197,99,0.22) 0px, rgba(245,197,99,0.22) 1.5px, transparent 1.5px, transparent 7px)'
                          : 'radial-gradient(rgba(245,197,99,0.24) 0.8px, transparent 0.8px)';
                        if (!highRules) {
                          extraStyle.backgroundSize = '7px 7px';
                        }
                        const roughEdge = highRules ? '1.5px dashed rgba(245,197,99,0.6)' : '1px dashed rgba(245,197,99,0.32)';
                        if (nTerrain !== 'difficult' && nTerrain !== 'greater_difficult') extraStyle.borderTop = roughEdge;
                        if (sTerrain !== 'difficult' && sTerrain !== 'greater_difficult') extraStyle.borderBottom = roughEdge;
                        if (wTerrain !== 'difficult' && wTerrain !== 'greater_difficult') extraStyle.borderLeft = roughEdge;
                        if (eTerrain !== 'difficult' && eTerrain !== 'greater_difficult') extraStyle.borderRight = roughEdge;
                      } else if (terrain === 'cover') {
                        bgClass = highRules ? 'bg-[#3B4B6B]/62' : 'bg-[#1E293B]/18';
                        const covEdge = highRules ? '1.5px solid rgba(252,211,77,0.65)' : '1px solid rgba(252,211,77,0.35)';
                        if (nTerrain !== 'cover') extraStyle.borderTop = covEdge;
                        if (sTerrain !== 'cover') extraStyle.borderBottom = covEdge;
                        if (wTerrain !== 'cover') extraStyle.borderLeft = covEdge;
                        if (eTerrain !== 'cover') extraStyle.borderRight = covEdge;
                      } else if (terrain === 'hazard' && !hazardsDisabled) {
                        bgClass = highRules
                          ? 'bg-[#991B1B]/65 ring-1 ring-inset ring-red-400/80'
                          : 'bg-[#991B1B]/30 ring-1 ring-inset ring-red-400/55';
                      } else if (highRules && elev > 0) {
                        if (elev >= 7.5) bgClass = 'bg-[#3C465C]/55';
                        else if (elev >= 5) bgClass = 'bg-[#343C50]/45';
                        else if (elev >= 2.5) bgClass = 'bg-[#282F40]/35';
                      }

                      if (elev > 0 && terrain !== 'wall') {
                        const stepEdge = highRules
                          ? '1.5px solid rgba(245,197,99,0.68)'
                          : '1.5px solid rgba(245,197,99,0.38)';
                        if (nElev < elev && nTerrain !== 'wall') extraStyle.borderTop = stepEdge;
                        if (sElev < elev && sTerrain !== 'wall') extraStyle.borderBottom = stepEdge;
                        if (wElev < elev && wTerrain !== 'wall') extraStyle.borderLeft = stepEdge;
                        if (eElev < elev && eTerrain !== 'wall') extraStyle.borderRight = stepEdge;
                      }
                    }

                    const isPlateauAnchor =
                      elev !== 0 &&
                      terrain !== 'wall' &&
                      terrain !== 'water' &&
                      (nElev !== elev || nTerrain === 'wall') &&
                      (wElev !== elev || wTerrain === 'wall');

                    const chargeWaypoint=moveMode==='sudden_charge'&&chargeDraft?.actorId===activeCombatant?.id
                      ?chargeDraft?.second?.x===x&&chargeDraft.second.y===y?2:chargeDraft?.first?.x===x&&chargeDraft.first.y===y?1:0:0;
                    const isSpellPreview = spellTargetingInfo.previewCells.has(k);
                    const tileLp = longPressProps(() => inspectTileDetail(x, y));

                    return (
                      <div
                        key={k}
                        {...tileLp}
                        onClick={() => handleTileClick(x, y)}
                        onMouseEnter={() => {
                          if (pendingSpellCast && spellTargetingInfo.mode === 'tile') {
                            setSpellHoverTile({ x, y });
                          }
                        }}
                        style={extraStyle}
                        className={`relative border ${
                          cleanArt ? 'border-white/[0.03]' : highRules ? 'border-white/[0.11]' : 'border-white/[0.06]'
                        } ${bgClass} ${
                          isSpellPreview
                            ? 'ring-2 ring-inset ring-[#F5C563] bg-[#F5C563]/30 cursor-crosshair z-[6]'
                            : reach
                            ? 'ring-2 ring-inset ring-[#62C38E] bg-[#62C38E]/28 cursor-pointer'
                            : pendingSpellCast && spellTargetingInfo.mode === 'tile'
                            ? 'cursor-crosshair'
                            : ''
                        } ${isInspected ? 'ring-2 ring-inset ring-[#E5B85C] z-[5]' : ''}`}
                      >
                        {sqLight === 'dim' && (
                          <div className="absolute inset-0 bg-[#070B14]/35 pointer-events-none" />
                        )}
                        {sqLight === 'dark' && (
                          <div className="absolute inset-0 bg-[#04060C]/70 pointer-events-none" />
                        )}

                        {chargeWaypoint!==0&&<span className="absolute inset-0 z-[7] flex items-center justify-center pointer-events-none">
                          <span className="rounded-full bg-[#0F1E18] border-2 border-[#62C38E] text-[#D1FAE5] w-5 h-5 flex items-center justify-center font-bold text-[11px] shadow-md">{chargeWaypoint}</span>
                        </span>}
                        {encounter.objectives?.some(
                          (o) => !completedObjectiveIds.includes(o.id) && o.x === x && o.y === y
                        ) && (
                          <span className="absolute inset-0 z-[6] flex items-center justify-center pointer-events-none">
                            <span className="w-4 h-4 rounded-full border-2 border-[#F5C563] bg-[#D4A24C]/35 animate-pulse shadow-[0_0_8px_rgba(245,197,99,0.85)]" />
                          </span>
                        )}
                        {!cleanArt &&
                          elev !== 0 &&
                          tilePx >= 20 &&
                          terrain !== 'wall' &&
                          (isPlateauAnchor || isInspected) && (
                            <span
                              className={`absolute top-0.5 left-0.5 text-[8px] font-mono leading-none pointer-events-none select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
                                isInspected
                                  ? 'px-0.5 rounded bg-[#11141B]/85 text-[#F5C563]'
                                  : highRules
                                  ? 'text-[#F5C563]/90'
                                  : 'text-[#F5C563]/65'
                              }`}
                            >
                              {elev > 0 ? `+${elev}'` : `${elev}'`}
                            </span>
                          )}

                        {!cleanArt &&
                          terrain === 'cover' &&
                          tilePx >= 24 &&
                          (highRules || isInspected || (nTerrain !== 'cover' && wTerrain !== 'cover')) && (
                            <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono leading-none text-[#E5B85C]/75 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] pointer-events-none">
                              +2
                            </span>
                          )}
                        {!cleanArt && terrain === 'hazard' && tilePx >= 22 && (
                          <span className="absolute bottom-0.5 right-0.5 px-0.5 rounded bg-[#991B1B]/90 text-[7px] font-mono leading-tight text-white pointer-events-none">
                            !
                          </span>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Localized Light Sources */}
              {lightSources.map((ls) => (
                <div
                  key={ls.id}
                  style={{
                    left: ls.x * tilePx + tilePx / 2 - 7,
                    top: ls.y * tilePx + tilePx / 2 - 7,
                  }}
                  title={ls.label ?? 'Light Source'}
                  className="absolute w-3.5 h-3.5 rounded-full bg-[#F5C563]/85 shadow-[0_0_16px_4px_rgba(245,197,99,0.55)] pointer-events-none"
                />
              ))}

              {/* Whole-Body Transparent Standee Combat Tokens (Long-press any token to inspect!) */}
              {combatants
                .filter((c) => !c.defeated)
                .map((c) => {
                  const isActive = activeCombatant?.id === c.id;
                  const isTarget = selectedTargetId === c.id;
                  const flanked = Boolean(
                    activeCombatant &&
                      c.side !== activeCombatant.side &&
                      isFlankedBy(c, activeCombatant, combatants)
                  );
                  const isSpellTargetable =
                    Boolean(pendingSpellCast) &&
                    spellTargetingInfo.validTargets.some((t) => t.id === c.id);
                  return (
                    <CombatantStandeeToken
                      key={c.id}
                      combatant={c}
                      tilePx={tilePx}
                      tinySlot={c.size==='Tiny'?Math.max(0,combatants.filter(t=>!t.defeated&&t.size==='Tiny'&&t.x===c.x&&t.y===c.y&&!t.mountedOnId).findIndex(t=>t.id===c.id)):0}
                      isActive={isActive}
                      isTarget={isTarget}
                      flanked={flanked}
                      moveTransitionMs={movingUnits[c.id]}
                      isSpellTargetable={isSpellTargetable}
                      spellTargetTone={spellTargetingInfo.mode === 'ally' ? 'ally' : 'enemy'}
                      onSelect={() => {
                        if (pendingSpellCast) {
                          if (isSpellTargetable || spellTargetingInfo.mode === 'tile') {
                            executeSpellCast(pendingSpellCast.spell, pendingSpellCast.actionCost, c, { x: c.x, y: c.y });
                          }
                          return;
                        }
                        setSelectedTargetId(c.id);
                        setInspectedTile(null);
                      }}
                    />
                  );
                })}

              {/* SVG Special Effects Layer */}
              <CombatVfxLayer
                effects={vfxEvents}
                tilePx={tilePx}
                gridWidth={encounter.gridWidth}
                gridHeight={encounter.gridHeight}
              />

              {/* Large Animated Floating Damage / Heal / Condition Numbers */}
              {floatingTexts.map((ft) => (
                <div
                  key={ft.id}
                  style={{ left: (ft.x + 0.5) * tilePx, top: ft.y * tilePx - 6 }}
                  className={`absolute z-45 pointer-events-none font-mono font-extrabold text-base md:text-lg tracking-tight whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] animate-combat-float ${
                    ft.tone === 'crit'
                      ? 'text-[#F5C563] text-lg md:text-xl'
                      : ft.tone === 'heal'
                      ? 'text-[#6EE7B7]'
                      : ft.tone === 'condition'
                      ? 'text-[#D8B4FE] text-sm md:text-base'
                      : ft.tone === 'miss'
                      ? 'text-[#CBD5E1] text-sm md:text-base'
                      : ft.tone === 'info'
                      ? 'text-[#93C5FD] text-sm'
                      : 'text-[#FF7875]'
                  }`}
                >
                  {ft.text}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* DOCKED COMMAND DECK (Zero page scrolling — sits in thumb zone on portrait & side-by-side in landscape/desktop!) */}
        <div className="combat-dock-pane">
          {battleOutcome !== 'active' ? (
            <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/60 p-3.5 space-y-2.5 flex-1 flex flex-col justify-center">
              <div className="flex items-center gap-2 font-display text-base sm:text-lg font-bold text-[#F3F4F6]">
                {battleOutcome === 'victory' ? (
                  <CheckCircle2 className="w-5 h-5 text-[#62C38E]" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-[#E26A66]" />
                )}
                <span>{battleOutcome === 'victory' ? 'Encounter Victory!' : 'Party Overwhelmed'}</span>
              </div>
              <p className="text-xs text-[#B4BAC6]">
                {battleOutcome === 'victory'
                  ? `All hostile forces neutralized in ${round} rounds.`
                  : 'All four Pathfinder agents fell unconscious. Retreat to regroup.'}
              </p>
              <button
                type="button"
                onClick={handleFinishEncounter}
                className="w-full py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold cursor-pointer"
              >
                Continue Chronicle
              </button>
            </div>
          ) : activeCombatant?.side === 'pc' ? (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 flex flex-col flex-1 min-h-0 overflow-hidden">
              {/* Compact Active PC Header + Inline End Turn & Adjudicate */}
              {(() => {
                const activeSummary = getCombatantConditionSummary(activeCombatant, false);
                const heroLp = longPressProps(() => buildCombatantInspect(activeCombatant, false));
                return (
                  <div className="px-2.5 py-1.5 border-b border-white/10 shrink-0 space-y-1 bg-[#161B26]">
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
                            <span className="text-xs font-bold text-[#E5B85C] tracking-wider shrink-0">
                              {'◆'.repeat(Math.min(4, activeActionsRemaining))}
                              <span className="text-white/20">
                                {'◆'.repeat(
                                  Math.max(
                                    0,
                                    (activeCombatant.masterCombatantId && activeCombatant.companionKind !== 'eidolon' ? 2 : 3) -
                                      activeActionsRemaining
                                  )
                                )}
                              </span>
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9CA3AF] font-mono tabular-nums truncate">
                            HP {activeCombatant.currentHp}/{activeCombatant.maxHp} · AC {activeCombatant.ac}
                            {activeCombatant.reactionAvailable ? ' · ↺' : ''}{activeCombatant.quickenedAction?' · +1 '+(liveQuickenedActions(activeCombatant.conditions)?.join('/')??'any action'):''}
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

                    {(activeCombatant.hasReactiveStrike||activeCombatant.preparedAidForId||activeCombatant.conditions.some(c=>c.name==='Uplifting Overture'))&&<div className="flex flex-wrap items-center gap-1 text-xs">{activeCombatant.hasReactiveStrike&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveReactiveStrike:!c.reserveReactiveStrike}:c))}>Reactive Strike: {activeCombatant.reserveReactiveStrike?'reserved':'automatic'}</button>}{(activeCombatant.preparedAidForId||activeCombatant.conditions.some(c=>c.name==='Uplifting Overture'))&&<button type="button" className="border rounded px-2 py-1" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,reserveAid:!c.reserveAid}:c))}>Aid: {activeCombatant.reserveAid?'reserved':'automatic'}</button>}</div>}
                    {activeCombatant.conditions.some(c=>c.name==='Sickened'&&c.spellDC)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!canRetch(activeCombatant)} onClick={()=>retch(activeCombatant)}>Retch (1◆)</button>}
                    {activeCombatant.className?.toLowerCase()==='psychic'&&<div className="flex items-center gap-2 text-xs"><span>Psyche: {activeCombatant.psychicPsyche?.activeTurns?('unleashed ('+activeCombatant.psychicPsyche.activeTurns+' turns)'):activeCombatant.psychicPsyche?.recoveryTurns?('recovering ('+activeCombatant.psychicPsyche.recoveryTurns+' turns)'):'calm'}</span>{canUnleashPsyche(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-[#E5B85C]" disabled={checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{if(pilotBusyRef.current||!canUnleashPsyche(activeCombatant))return;setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?unleashPsyche(c):c));pushLog({actorName:activeCombatant.name,side:'pc',action:'Unleash Psyche',detail:'Psychic damage bonus active for two rounds.'});}}>Unleash Psyche (free)</button>}</div>}
                    {(()=>{const action=ownedPsycheAction(activeCombatant);if(!action||!canUsePsycheAction(activeCombatant,action))return null;const blocked=!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id;return action==='Restore the Mind'?<div className="flex flex-wrap items-center gap-1 text-xs"><span>Restore the Mind (select ally)</span>{(['heal','mental'] as const).map(mode=><button key={mode} type="button" disabled={blocked||!selectedTarget||!restoreMindEligible(activeCombatant,selectedTarget,tileMap)} className="border rounded px-2 py-1 disabled:opacity-35" onClick={()=>handlePsycheAction(action,mode)}>{mode==='heal'?'Heal '+(2+2*activeCombatant.level)+' HP':'+1 mental saves'} · 1◆</button>)}</div>:<button type="button" disabled={blocked} className="border rounded px-2 py-1 text-xs disabled:opacity-35" onClick={()=>handlePsycheAction(action)}>{action} (1◆)</button>;})()}
                    {beastkinOwner(activeCombatant)&&activeCombatant.beastkinForm&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-35" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id} onClick={()=>{const form=activeCombatant.beastkinForm==='hybrid'?'humanoid':'hybrid';const plan=planBeastkinShape(combatants,activeCombatant.id,turnOwner!.id,form);if(!plan)return;setCombatants(prev=>planBeastkinShape(prev,activeCombatant.id,turnOwner!.id,form)??prev);pushLog({actorName:activeCombatant.name,side:'pc',action:'Change Shape',detail:'Assumes '+form+' form.'});}}>Change Shape: {activeCombatant.beastkinForm==='hybrid'?'Humanoid':'Hybrid'} · 1◆</button>}
                    {dragonbloodBreathSpec(activeCombatant)&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-35" disabled={!canDragonbloodBreath(activeCombatant,round)||!canPay(activeCombatant,2)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!selectedTarget} onClick={handleDragonbloodBreath}>Breath of the Dragon · {dragonbloodBreathSpec(activeCombatant)!.range} ft {dragonbloodBreathSpec(activeCombatant)!.shape} · 2◆ (aim at selected creature)</button>}
                    {canPsiBurst(activeCombatant,round)&&<div className="flex flex-wrap gap-1 items-center text-xs"><span>Psi Burst (select foe)</span>{(['bludgeoning','mental'] as const).map(mode=><button key={mode} type="button" className="border rounded px-2 py-1 disabled:opacity-35" disabled={!canPay(activeCombatant,1)||checkpointBlocked||!!pendingReaction||!!pendingHeroReroll||!!resolverPending||!!pendingSpellCast||activeCombatant.id!==turnOwner?.id||!selectedTarget||selectedTarget.side==='pc'||selectedTarget.defeated||creatureDistanceFt(activeCombatant,selectedTarget)>30||checkCreatureLine(activeCombatant,selectedTarget,tileMap).blocked} onClick={()=>handlePsiBurst(mode)}>{mode==='mental'?'Mental (Will)':'Bludgeoning (Reflex)'} · 1◆</button>)}</div>}
                    {activeCombatant.quickTemperAvailable&&<button type="button" className="border rounded px-2 py-1 text-xs text-[#E5B85C]" onClick={()=>handleClassFeat(activeCombatant.feats!.find(f=>f.combatActionKey==='rage')!)}>Quick-Tempered: Rage (free)</button>}
                    {rageChoice?.actorId===activeCombatant.id&&(()=>{const instinct=[activeCombatant.playerSubclass,...(activeCombatant.playerSpecials??[])].join(' ');const elements=elementalRageChoices(activeCombatant),dragon=recordedDragonRageType(instinct);const choices: Array<{mode:'normal'|'spirit'|'dragon'|'elemental';type?:string;label:string}>=elements.length?elements.map(type=>({mode:'elemental' as const,type,label:type})):[{mode:'normal',label:'Weapon type'},...(/spirit instinct/i.test(instinct)?[{mode:'spirit' as const,label:'Spirit'}]:[]),...(dragon?[{mode:'dragon' as const,type:dragon,label:dragon}]:[])];return <div className="flex flex-wrap gap-1 text-xs">Choose Rage damage: {choices.flatMap(choice=>(canSecondWind(activeCombatant)?[false,true]:[false]).map(wind=><button key={choice.mode+(choice.type??'')+String(wind)} type="button" className="border rounded px-2 py-1" onClick={()=>startRage(choice.mode,choice.type,rageChoice.free,wind)}>{choice.label}{wind?' · Second Wind':''}</button>))}<button type="button" className="border rounded px-2 py-1" onClick={()=>setRageChoice(null)}>Cancel</button></div>;})()}
                    {activeCombatant.className?.toLowerCase()==='kineticist'&&<div className="flex gap-1 items-center text-xs"><span>Kinetic aura: {activeCombatant.kineticAuraActive?'active':'inactive'}</span><button type="button" className="border rounded px-2 py-1" disabled={!activeCombatant.kineticAuraActive&&!canPay(activeCombatant,1)} onClick={()=>{if(activeCombatant.kineticAuraActive){setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:false}:c));}else setBlastChoice({actorId:activeCombatant.id,channel:true,targetId:selectedTarget?.side==='enemy'?selectedTarget.id:null});}}>{activeCombatant.kineticAuraActive?'Dismiss aura':'Channel Elements'}</button></div>}
                    {blastChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">{blastChoice.channel?'Channel Elements (1◆)':'Elemental Blast'} {blastChoice.channel&&<button className="border rounded px-2 py-1" type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{spendActions(activeCombatant.id,1);setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,kineticAuraActive:true}:c));setBlastChoice(null);}}>Activate only</button>}{blastChoice.targetId&&knownKineticElements([activeCombatant.playerSubclass??'',...(activeCombatant.playerSpecials??[])]).flatMap(el=>blastElements[el].types.flatMap(type=>(['melee','ranged'] as const).flatMap(mode=>(blastChoice.channel?[1] as const:[1,2] as const).map(cost=><button type="button" key={el+type+mode+cost} className="border rounded px-2 py-1" disabled={!canPay(activeCombatant,cost)} onClick={()=>castElementalBlast(el,type,mode,cost)}>{el} {type} {mode} {cost}◆</button>))))}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setBlastChoice(null)}>Cancel</button></div>}
                    {activeCombatant.stratagemMode==='pending'&&<div className="flex flex-wrap items-center gap-1 text-xs text-[#86EFAC]">Stratagem d20: {activeCombatant.devisedRoll}. Choose {(['attack','skill'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border rounded" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemMode:mode}:c))}>{mode==='attack'?'Attack Stratagem':'Skill Stratagem'}</button>)}</div>}
                    {activeCombatant.stratagemMode==='attack'&&activeCombatant.devisedRoll!=null&&<button type="button" className="px-2 py-1 rounded border text-xs" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,stratagemUseInt:c.stratagemUseInt===false}:c))}>Stratagem {activeCombatant.devisedRoll} · {activeCombatant.stratagemUseInt===false?'normal attribute':'INT if eligible'} (toggle)</button>}
                    {activeCombatant.thaumaturgeImplement==='lantern'&&<button type="button" className="border rounded px-2 py-1 text-xs disabled:opacity-40" disabled={!implementHeld(activeCombatant)||cannotAct(activeCombatant)||!!resolverPending||combatActionRestrictions(activeCombatant,{id:'class:lantern-toggle',traits:['concentrate']}).length>0||['Confused','Fleeing','Controlled','Raging'].some(n=>activeCombatant.conditions.some(c=>c.name===n))} onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,lanternLit:!c.lanternLit}:c))}>{activeCombatant.lanternLit?'Extinguish':'Light'} lantern (free)</button>}
                    {activeCombatant.thaumaturgeImplement==='chalice'&&<div className="flex flex-wrap gap-1 text-xs"><span>Chalice · {chaliceCanDrain(activeCombatant,round)?'full':'refilling'} · {selectedTarget?.side==='pc'?selectedTarget.name:'self'}</span>{(['sip','drain'] as const).map(mode=><button key={mode} type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)||activeCombatant.chaliceUsedRound===round||mode==='drain'&&!chaliceCanDrain(activeCombatant,round)||selectedTarget?.side==='pc'&&creatureDistanceFt(activeCombatant,selectedTarget)>5} onClick={()=>dispatchBoardTransaction(drinkChaliceRequest('board:chalice:'+(++pilotSequence.current),activeCombatant.id,selectedTarget?.side==='pc'?selectedTarget.id:activeCombatant.id,mode),boardStrikeGeometry())}>{mode==='sip'?'Sip':'Drain'} (1◆)</button>)}</div>}
                    {activeCombatant.thaumaturgeImplement==='wand'&&<div className="flex flex-wrap gap-1 text-xs"><span>Wand · {activeCombatant.thaumaturgeWandType??'attunement required'}</span>{[false,true].map(boost=><button key={String(boost)} type="button" className="border rounded px-2 py-1 disabled:opacity-40" disabled={!selectedTarget||selectedTarget.side!=='enemy'||!canPay(activeCombatant,2)||!implementHeld(activeCombatant)||!activeCombatant.thaumaturgeWandType||boost&&!wandBoostAvailable(activeCombatant,round)} onClick={()=>selectedTarget&&dispatchBoardTransaction(flingMagicRequest('board:wand:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,boost),boardStrikeGeometry())}>{boost?'Boosted':'Fling Magic'} (2◆)</button>)}</div>}
                    {activeCombatant.diverseLorePending&&<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Diverse Lore — free fact: {RECALL_QUESTIONS.map(q=><button key={q.key} type="button" className="px-2 py-1 rounded border" onClick={()=>setCombatants(prev=>chooseDiverseLore(prev,activeCombatant.id,q.key))}>{q.label}</button>)}</div>}
                    {activeCombatant.exploitPending&&<div className="flex flex-wrap gap-1 text-xs text-[#86EFAC]">Exploit Vulnerability: {activeCombatant.exploitPending.choices.map(choice=><button key={choice.mode+choice.type} type="button" className="px-2 py-1 rounded border" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?chooseExploit(c,choice):c))}>{choice.mode==='personal'?'Personal Antithesis':'Mortal Weakness: '+choice.type} {choice.amount}</button>)}</div>}
                    {activeCombatant.exploitedVulnerability&&<p className="text-xs text-[#86EFAC]">Exploited: {combatants.find(c=>c.id===activeCombatant.exploitedVulnerability?.targetId)?.name??'Creature'} · {activeCombatant.exploitedVulnerability.mode==='personal'?'Personal Antithesis':activeCombatant.exploitedVulnerability.type} {activeCombatant.exploitedVulnerability.amount}</p>}
                    {medicineChoice?.actorId===activeCombatant.id&&<div className="flex flex-wrap gap-1 items-center text-xs text-[#86EFAC]">Battle Medicine: choose DC {medicineChoices(activeCombatant.skillRanks?.medicine??0).map(t=><button key={t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc)}>DC {t.dc} (+{t.bonus} HP)</button>)}{assuranceResult(activeCombatant,'medicine',activeCombatant.level,activeCombatant.skillRanks?.medicine??0)!==undefined&&medicineChoices(activeCombatant.skillRanks?.medicine??0).map(t=><button key={'assurance-'+t.dc} type="button" className="px-2 py-1 border rounded border-[#62C38E]" onClick={()=>handleClassFeat(medicineChoice.feat,t.dc,true)}>Assurance {assuranceResult(activeCombatant,'medicine',activeCombatant.level,activeCombatant.skillRanks?.medicine??0)} vs DC {t.dc}</button>)}<button type="button" className="px-2 py-1 rounded bg-white/10" onClick={()=>setMedicineChoice(null)}>Cancel</button></div>}
                    {hasCondition(activeCombatant,'Guidance')&&<button type="button" className="px-2 py-1 rounded border border-[#62C38E]/60 text-xs text-[#86EFAC]" onClick={()=>setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,conditions:hasCondition(c,'Guidance Armed')?removeCondition(c.conditions,'Guidance Armed'):addOrUpdateCondition(c.conditions,{name:'Guidance Armed',durationRounds:1})}:c))}>{hasCondition(activeCombatant,'Guidance Armed')?'Guidance armed — tap to cancel':'Use Guidance on next attack / maneuver'}</button>}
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
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Dismiss '+choice.name,detail:'The selected effect ends.'});
                    }}>Dismiss {choice.name} · {choice.targetName} (1◆)</button>)}
                    {sustainConditionChoices(combatants,activeCombatant.id).map(choice=><React.Fragment key={choice.key}><button key={choice.key} type="button" className="px-2 py-1 rounded border border-[#E5B85C]/60 text-xs text-[#E5B85C] disabled:opacity-40" disabled={!turnOwner||!planSustainCondition(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId)||checkpointBlocked||!!resolverPending||!!pendingReaction||!!pendingHeroReroll} onClick={()=>{
                      if(checkpointBlocked||resolverPending||pilotBusyRef.current||pendingReaction||pendingHeroReroll||battleOutcome!=='active'||!turnOwner)return;
                      if(!planSustainCondition(combatants,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId))return;
                      setCombatants(prev=>{const next=planSustainCondition(prev,activeCombatant.id,turnOwner.id,choice.targetId,choice.name,choice.applicationId);return next?(choice.patronTrigger?openWitchPatronTrigger(next,activeCombatant.id,round):next):prev;});
                      pushLog({actorName:activeCombatant.name,side:'pc',action:'Sustain '+choice.name,detail:choice.targetName+' remains affected.'});
                    }}>Sustain {choice.name} · {choice.targetName}{choice.applicationId?' · '+choice.applicationId:''} (1◆)</button>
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
              })()}

              {/* Slim Companion Switcher Strip (only when active hero has companions/eidolons) */}
              {turnOwner && linkedCompanions.length > 0 && !hasCondition(turnOwner, 'Dying') && (
                <div className="px-2 py-1 border-b border-white/10 bg-[#11141B] shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setControlledUnitId(null);
                      setMoveMode('none');
                      centerCameraOn(turnOwner.x, turnOwner.y);
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCombatant.id === turnOwner.id
                        ? 'bg-[#D4A24C] text-[#11141B]'
                        : 'bg-[#1A1F2B] text-[#B4BAC6] border border-white/10'
                    }`}
                  >
                    {turnOwner.name.split(' ')[0]} ({ownerActionsRemaining}◆)
                  </button>
                  {linkedCompanions.map((comp) => {
                    const isSel = activeCombatant.id === comp.id;
                    const compActs = getEffectiveActions(comp);
                    const needsSustain = !!turnOwner&&summonSustainReady(comp,turnOwner.id);
                    const compLp = longPressProps(() => buildCombatantInspect(comp, false));
                    return (
                      <button
                        key={comp.id}
                        type="button"
                        {...compLp}
                        onClick={() => {
                          setControlledUnitId(comp.id);
                          setMoveMode('none');
                          centerCameraOn(comp.x, comp.y);
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          isSel
                            ? 'bg-[#D4A24C] text-[#11141B]'
                            : needsSustain
                            ? 'bg-[#E26A66]/20 text-[#F3F4F6] border border-[#E26A66]/50'
                            : 'bg-[#1A1F2B] text-[#F3F4F6] border border-white/10'
                        }`}
                      >
                        {comp.name.split(' ')[0]} {comp.companionKind === 'eidolon' ? 'EID' : needsSustain ? '!Sus' : `${compActs}◆`}
                      </button>
                    );
                  })}
                  {linkedCompanions.some((c) => c.companionKind === 'eidolon') && !turnOwner.actTogetherUsedThisTurn && (
                    <button
                      type="button"
                      onClick={handleActTogether}
                      className="px-2 py-1 rounded bg-[#D4A24C]/20 text-[#E5B85C] text-[10px] font-semibold border border-[#D4A24C]/40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Act Together +1◆
                    </button>
                  )}
                  {linkedCompanions
                    .filter((c) => c.companionKind !== 'eidolon' && !c.commandedThisTurn)
                    .map((comp) => (
                      <button
                        key={`cmd-${comp.id}`}
                        type="button"
                        disabled={comp.isSummoned?(!turnOwner||!planSustainSummon(combatants,turnOwner.id,turnOwner.id,comp.id)):ownerActionsRemaining < 1}
                        onClick={() => handleCommandOrSustainMinion(comp)}
                        className="px-2 py-1 rounded bg-[#62C38E]/20 text-[#62C38E] text-[10px] font-semibold border border-[#62C38E]/40 whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer"
                      >
                        {comp.isSummoned ? 'Sustain' : 'Command'} {comp.name.split(' ')[0]}
                      </button>
                    ))}
                </div>
              )}

              {/* Dying Recovery Override OR 6-Tab Command Deck */}
              {hasCondition(activeCombatant, 'Dying') ? (
                <div className="p-3 space-y-2 flex-1 overflow-y-auto">
                  <p className="text-xs text-[#E26A66]">
                    {activeCombatant.name} is Dying {getConditionValue(activeCombatant, 'Dying')}! Roll a Recovery Check or spend Hero Points to stabilize.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDyingRecovery(false)}
                      className="py-2.5 min-h-[44px] rounded-md bg-[#E26A66]/20 border border-[#E26A66]/50 text-xs font-semibold text-[#F3F4F6] cursor-pointer"
                    >
                      Roll Recovery Check
                    </button>
                    {activeCombatant.heroPoints > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDyingRecovery(true)}
                        className="py-2.5 min-h-[44px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
                      >
                        Hero Point Stabilize
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* 6-Tab Command Bar (includes Log tab so no scrolling below the dock!) */}
                  <div className="grid grid-cols-6 gap-0.5 p-1 border-b border-white/10 bg-[#141822] shrink-0">
                    {(
                      [
                        { id: 'strikes', label: 'Strike', icon: <Swords className="w-3.5 h-3.5" /> },
                        { id: 'move', label: 'Move', icon: <Footprints className="w-3.5 h-3.5" /> },
                        { id: 'feats', label: 'Feats', icon: <Zap className="w-3.5 h-3.5" /> },
                        { id: 'spells', label: 'Spells', icon: <Sparkles className="w-3.5 h-3.5" /> },
                        { id: 'tactics', label: 'Tactics', icon: <Eye className="w-3.5 h-3.5" /> },
                        { id: 'log', label: 'Log', icon: <ScrollText className="w-3.5 h-3.5" /> },
                      ] as Array<{ id: ActionTab; label: string; icon: React.ReactNode }>
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setActionTab(t.id);
                          setShowAdjudicate(false);
                          if (t.id !== 'move') setMoveMode('none');
                        }}
                        className={`flex flex-col items-center justify-center gap-0.5 py-1 min-h-[38px] rounded text-[10px] font-medium transition-colors cursor-pointer ${
                          actionTab === t.id && !showAdjudicate
                            ? 'bg-[#D4A24C] text-[#11141B] font-bold'
                            : 'text-[#B4BAC6] hover:bg-white/5'
                        }`}
                      >
                        {t.icon}
                        <span className="leading-none">{t.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Scrollable Action Area (Inner scroll only — outer page NEVER scrolls!) */}
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-1.5">
                    {showAdjudicate ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#E5B85C]">Adjudicate Custom Stunt / Ruling</span>
                          <button
                            type="button"
                            onClick={() => setShowAdjudicate(false)}
                            className="text-[#9CA3AF] hover:text-white cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                        <p className="text-[11px] text-[#9CA3AF]">
                          Applies to <strong>{selectedTarget?.name ?? activeCombatant?.name}</strong> and logs to Post-Session Report.
                        </p>
                        <input
                          type="text"
                          value={adjNote}
                          onChange={(e) => setAdjNote(e.target.value)}
                          placeholder="Ruling note (e.g. Swung from sconce chain)"
                          className="w-full px-2.5 py-1.5 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            value={adjHpDelta}
                            onChange={(e) => setAdjHpDelta(parseInt(e.target.value || '0', 10))}
                            placeholder="HP delta"
                            className="px-2.5 py-1.5 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                          />
                          <select
                            value={adjCondition}
                            onChange={(e) => setAdjCondition(e.target.value as '' | ConditionName)}
                            className="px-2.5 py-1.5 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
                          >
                            <option value="">No Condition</option>
                            <option value="Off-Guard">Off-Guard</option>
                            <option value="Prone">Prone</option>
                            <option value="Frightened">Frightened 1</option>
                            <option value="Slowed">Slowed 1</option>
                            <option value="Dazzled">Dazzled</option>
                            <option value="Concealed">Concealed</option>
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={handleApplyAdjudication}
                          className="w-full py-2 min-h-[38px] rounded bg-[#D4A24C] text-[#11141B] font-semibold cursor-pointer"
                        >
                          Apply &amp; Log Ruling
                        </button>
                      </div>
                    ) : (
                      <>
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
                            {lightningSwapAcquired(activeCombatant)&&activeCombatant.heldWeaponHands&&<div className="rounded-lg border border-[#D4A24C]/40 p-2 space-y-1">
                              <p className="text-xs font-semibold text-[#E5B85C]">Lightning Swap (1◆ · Flourish)</p>
                              <p className="text-[10px] text-[#9CA3AF]">Choose your final held equipment.</p>
                              <div className="flex flex-wrap gap-1">{lightningSwapChoices(activeCombatant).map(({selection,label})=><button key={JSON.stringify(selection)} type="button" className="text-xs rounded border border-white/20 px-2 py-2 disabled:opacity-40"
                                disabled={!canPay(activeCombatant,1)||activeCombatant.flourishUsed||planLightningSwap(storedCombatants,activeCombatant.id,selection,boardStrikeGeometry()).route!=='resolver'}
                                onClick={()=>dispatchBoardTransaction(lightningSwapRequest('board:lightning-swap:'+(++pilotSequence.current),activeCombatant.id,selection),boardStrikeGeometry())}>{label}</button>)}</div>
                            </div>}
                            {isThaumaturge(activeCombatant)&&activeCombatant.thaumaturgeImplement&&activeCombatant.thaumaturgeImplement!=='weapon'&&<button type="button" className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40" disabled={!canPay(activeCombatant,1)||!implementHeld(activeCombatant)&&availableHands(activeCombatant)<1} onClick={()=>dispatchEquipment(activeCombatant,implementHeld(activeCombatant)?'basic:stow':'basic:draw',{kind:'implement'})}>{implementHeld(activeCombatant)?'Stow':'Draw'} {activeCombatant.thaumaturgeImplement} implement (1◆)</button>}
                            {activeCombatant.heldWeaponHands&&<p className="text-xs text-[#9CA3AF]">Hands free: {availableHands(activeCombatant)}/2 · Draw and stow equipment for 1 action.</p>}
                            <label className="flex items-center gap-2 text-xs text-[#9CA3AF]"><input type="checkbox" checked={nonlethalStrikes} onChange={e=>setNonlethalStrikes(e.target.checked)}/>Nonlethal attacks (−2 with a weapon that lacks the nonlethal trait)</label>
                            {activeCombatant.weapons.filter(w=>!w.requiresBeastkinHybrid||activeCombatant.beastkinForm==='hybrid').filter(w=>!w.bestialRageAttack||hasCondition(activeCombatant,'Raging')).filter(w=>!w.requiresStance||activeClassStance(activeCombatant)===w.requiresStance).map((w) => {
                              const lethality = nonlethalStrikes!==nativeNonlethal(w)?{nonlethal:nonlethalStrikes}:undefined;
                              const atkInfo = getEffectiveAttackBonus(activeCombatant, w, selectedTarget,undefined,{weaponHistoryTurnId:weaponTurnId(activeCombatant,turnOwner?.id,round),nonlethal:lethality?.nonlethal});
                              const needsReload = w.reload > 0 && w.loaded === false;
                              const held=weaponHeld(activeCombatant,w);const ready=weaponReady(activeCombatant,w);
                              const grip=activeCombatant.heldWeaponHands?.[w.id],gripTraits=weaponGripTraits(w);
                              const gripAction=grip===1?'basic:grip-two':gripTraits.fatalAim?'basic:grip-one':'basic:release-grip';
                              const wLp = longPressProps(() =>
                                buildWeaponInspect(w, atkInfo.bonus, atkInfo.breakdown)
                              );
                              return (
                                <div key={w.id} className="flex gap-1.5">
                                  <button
                                    type="button"
                                    {...wLp}
                                    disabled={!canPay(activeCombatant,1,'strike')||activeCombatant.finisherUsed || !selectedTarget || selectedTarget.side !== 'enemy' || needsReload||!ready||!!stanceStrikeProblem(activeCombatant,w)}
                                    onClick={() => selectedTarget && executeStrike(activeCombatant, selectedTarget, w, lethality)}
                                    className="flex-1 text-left px-2.5 py-2 min-h-[44px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between gap-2 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="font-semibold text-[#F3F4F6] truncate">{w.name} (1◆) {!held?' · Stowed':!ready?' · Needs free hand':''}</div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">
                                        {w.damageDice}d{effectiveShieldWeapon(activeCombatant,w).damageDie}
                                        {w.damageBonus >= 0 ? `+${w.damageBonus}` : w.damageBonus} {w.damageType}
                                        {w.isRanged ? ` · ${w.rangeIncrementFt ?? 30}ft` : ''}
                                      </div>
                                    </div>
                                    <span className="font-mono font-bold text-[#E5B85C] tabular-nums shrink-0">
                                      {formatMod(atkInfo.bonus)}
                                    </span>
                                  </button>
                                  {activeCombatant.heldWeaponHands&&weaponHands(w)>0&&!isShieldAttachment(w)&&<button type="button" disabled={!canPay(activeCombatant,1)||!held&&availableHands(activeCombatant)<weaponHands(w)} onClick={()=>changeHeldEquipment(w,!held)} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{held?'Stow':'Draw'} (1◆)</button>}
                                  {held&&(grip===1||grip===2)&&weaponHands(w)===1&&(gripTraits.twoHand||gripTraits.fatalAim)&&<button type="button" disabled={gripAction!=='basic:release-grip'&&!canPay(activeCombatant,1)||grip===1&&availableHands(activeCombatant)<1||cannotAct(activeCombatant)||hasCondition(activeCombatant,'Restrained')} onClick={()=>{
                                    if(!dispatchEquipment(activeCombatant,gripAction,{kind:'weapon',weaponId:w.id}))pushLog({actorName:activeCombatant.name,side:'pc',action:'Grip unavailable',detail:'Unsupported reaction window; no action spent.'});
                                  }} className="px-2 min-h-[44px] rounded border border-white/20 text-xs disabled:opacity-40">{grip===1?'1H → 2H (1◆)':gripTraits.fatalAim?'2H → 1H (1◆)':'2H → 1H (free)'}</button>}
                                  {!held&&hasActionGrant(activeCombatant,QUICK_DRAW)&&(
                                    <button type="button" className="px-2 min-h-[44px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40"
                                      disabled={!selectedTarget||!canPay(activeCombatant,1)||quickDrawIssues(storedCombatants,activeCombatant.id,selectedTarget.id,w.id,boardStrikeGeometry()).length>0}
                                      onClick={()=>selectedTarget&&dispatchBoardTransaction(quickDrawRequest('board:quick-draw:'+(++pilotSequence.current),activeCombatant.id,selectedTarget.id,w.id),boardStrikeGeometry())}>Quick Draw (1◆)</button>
                                  )}
                                  {needsReload&&w.reload===1&&hasActionGrant(activeCombatant,RUNNING_RELOAD)&&(
                                    <div className="flex flex-col gap-1">
                                      {(['stride','step'] as const).map(mode=><button key={mode} type="button" className="px-2 py-1 border border-[#D4A24C]/60 rounded text-[10px] disabled:opacity-40"
                                        disabled={!canPay(activeCombatant,1)||!canReloadWeapon(activeCombatant,w)||!boardStrikeGeometry().strike}
                                        onClick={()=>{setReloadMoveChoice({actorId:activeCombatant.id,weaponId:w.id});setMoveMode(mode==='stride'?'running_reload_stride':'running_reload_step');}}>Reload + {mode}</button>)}
                                    </div>
                                  )}
                                  {needsReload&&w.group==='crossbow'&&w.reload===1&&hasCrossbowAce(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:w.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>dispatchEquipment(activeCombatant,CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:w.id})}>Crossbow Ace: Cover + Reload (1◆)</button>}
                                  {needsReload&&w.group==='crossbow'&&w.reload===1&&hasCrossbowAce(activeCombatant)&&<button type="button" className="px-2 min-h-[40px] rounded border border-[#D4A24C]/60 text-xs disabled:opacity-40" disabled={!selectedTarget||!canPay(activeCombatant,1)||planEquipmentAction(storedCombatants,activeCombatant.id,CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id},boardStrikeGeometry()).route!=='resolver'} onClick={()=>selectedTarget&&dispatchEquipment(activeCombatant,CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:w.id,diversionTargetId:selectedTarget.id})}>Crossbow Ace: Distract + Reload (1◆)</button>}
                                  {needsReload && (
                                    <button
                                      type="button"
                                      disabled={!canPay(activeCombatant,w.reload)||!canReloadWeapon(activeCombatant,w)}
                                      onClick={() => {
                                        if(!canReloadWeapon(activeCombatant,w)||!canPay(activeCombatant,w.reload))return;
                                        if(dispatchEquipment(activeCombatant,'basic:reload',{kind:'weapon',weaponId:w.id}))return;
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
                                      Reload ({w.reload}◆)
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                            {activeCombatant.shield&&activeCombatant.heldWeaponHands&&<button type="button" disabled={!canPay(activeCombatant,1)||!activeCombatant.shieldHeld&&availableHands(activeCombatant)<1} onClick={()=>changeHeldEquipment(null,!activeCombatant.shieldHeld)} className="w-full text-xs border rounded px-2 py-2 disabled:opacity-40">{activeCombatant.shieldHeld?'Stow':'Draw'} {activeCombatant.shield.name} (1◆)</button>}
                            {activeCombatant.shield && (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: `Raise ${activeCombatant.shield!.name} (1◆)`,
                                  subtitle: 'Defensive Shield Action',
                                  badge: `+${activeCombatant.shield!.acBonus} AC`,
                                  accent: 'blue',
                                  stats: [
                                    { label: 'Circ. Bonus', value: `+${activeCombatant.shield!.acBonus} AC` },
                                    { label: 'Hardness', value: `${effectiveShieldHardness(activeCombatant)}` },
                                    { label: 'Shield HP', value: `${activeCombatant.shield!.currentHp}/${activeCombatant.shield!.maxHp}` },
                                  ],
                                  sections: [
                                    {
                                      heading: 'PF2e Rule',
                                      body: 'Gain the shield’s circumstance bonus to AC until the start of your next turn and enable your Shield Block ↺ reaction.',
                                    },
                                  ],
                                }))}
                                disabled={!canRaiseShield}
                                onClick={raiseShield}
                                className="w-full px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border border-white/10 text-xs flex items-center justify-between cursor-pointer"
                              >
                                <span className="inline-flex items-center gap-1.5 text-[#F3F4F6] font-medium truncate">
                                  <Shield className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" /> Raise {activeCombatant.shield.name} (1◆)
                                </span>
                                <span className="text-[#E5B85C] font-mono shrink-0">+{activeCombatant.shield.acBonus} AC</span>
                              </button>
                            )}
                          </div>
                        )}

                        {/* TAB: Movement */}
                        {actionTab === 'move' && (
                          <div className="grid grid-cols-3 sm:grid-cols-2 gap-1.5">
                            {movementActions.filter(m=>hasCondition(activeCombatant,'Prone')?m.mode==='crawl':m.mode!=='crawl'&&(m.mode!=='quick_jump'||quickJumpAvailable(activeCombatant))&&(m.mode!=='leap'||horizontalLeapDistance(activeCombatant)>0)).map((m) => (
                              <button
                                key={m.mode}
                                type="button"
                                {...longPressProps(() => ({
                                  title: `${m.label} (1◆)`,
                                  subtitle: 'Movement Action',
                                  badge: m.shortDesc,
                                  accent: 'green',
                                  sections: [{ heading: 'PF2e Movement Rule', body: m.rules }],
                                }))}
                                disabled={!canPay(activeCombatant,1,m.mode)}
                                onClick={() => setMoveMode(moveMode === m.mode&&!moveAssurance ? 'none' : m.mode)}
                                className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs cursor-pointer ${
                                  moveMode === m.mode&&!moveAssurance
                                    ? 'bg-[#62C38E]/20 border-[#62C38E] text-[#F3F4F6]'
                                    : 'bg-[#11141B] border-white/10 text-[#F3F4F6]'
                                }`}
                              >
                                <div className="font-semibold leading-tight truncate">{m.label}</div>
                                <div className="text-[10px] text-[#9CA3AF] truncate">{m.shortDesc}</div>
                              </button>
                            ))}
                            {!hasCondition(activeCombatant,'Prone')&&(['climb','tumble','quick_jump'] as const).map(mode=>{
                              const skill=mode==='tumble'?'acrobatics':'athletics';
                              if(mode==='quick_jump'&&!quickJumpAvailable(activeCombatant))return null;
                              const fixed=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
                              if(fixed===undefined)return null;
                              const chosen=moveAssurance?.actorId===activeCombatant.id&&moveAssurance.mode===mode&&moveMode===mode;
                              return <button key={'assurance-'+mode} type="button" disabled={!canPay(activeCombatant,1)} onClick={()=>{if(chosen){setMoveMode('none');return;}setMoveModeRaw(mode);setMoveAssurance({actorId:activeCombatant.id,mode});}} className={`px-2 py-2 min-h-[44px] rounded-lg text-left border text-xs disabled:opacity-40 ${chosen?'bg-[#62C38E]/20 border-[#62C38E]':'bg-[#D4A24C]/10 border-[#D4A24C]/50'}`}><div className="font-semibold">{mode==='climb'?'Climb':mode==='tumble'?'Tumble':'Quick Jump'} Assurance</div><div className="text-[10px] text-[#E5B85C]">{skill} · {fixed}</div></button>;
                            })}
                            {hasCondition(activeCombatant, 'Prone') ? (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: 'Stand Up (1◆)',
                                  subtitle: 'Move Action',
                                  accent: 'gold',
                                  sections: [{ heading: 'PF2e Rule', body: 'Remove Prone if your space is not occupied by another non-Tiny creature. Crawl or Shove to clear your space first. Triggers Reactive Strike from foes within reach.' }],
                                }))}
                                disabled={!canStand}
                                onClick={stand}
                                className="px-2 py-2 min-h-[44px] rounded-lg bg-[#D4A24C]/20 border border-[#D4A24C]/50 text-xs font-semibold text-[#E5B85C] cursor-pointer"
                              >
                                Stand (1◆)
                              </button>
                            ) : (
                              <button
                                type="button"
                                {...longPressProps(() => ({
                                  title: 'Take Cover (1◆)',
                                  subtitle: 'Defensive Action',
                                  badge: '+2/+4 AC',
                                  accent: 'blue',
                                  sections: [{ heading: 'PF2e Rule', body: 'Take Cover raises standard cover to greater cover (+4 circumstance to AC, Reflex and Stealth), or gives +2 when you have no cover (or +4 against ranged attacks while prone). Lasts until you move, attack, become unconscious, or end it.' }],
                                }))}
                                disabled={activeActionsRemaining < 1}
                                onClick={() => {
                                  spendActions(activeCombatant.id, 1);
                                  setCombatants((prev) =>
                                    prev.map((c) =>
                                      c.id === activeCombatant.id
                                        ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Taking Cover' }) }
                                        : c
                                    )
                                  );
                                  pushLog({ actorName: activeCombatant.name, side: 'pc', action: 'Take Cover (1◆)', detail: 'Taking Cover: +4 behind standard cover (or prone vs ranged), otherwise +2.' });
                                }}
                                className="px-2 py-2 min-h-[44px] rounded-lg bg-[#11141B] border border-white/10 text-left text-xs text-[#F3F4F6] cursor-pointer"
                              >
                                <div className="font-semibold leading-tight truncate">Cover</div>
                                <div className="text-[10px] text-[#9CA3AF]">+2/+4 AC</div>
                              </button>
                            )}
                          </div>
                        )}

                        {/* TAB: Class Feats */}
                        {actionTab === 'feats' && (
                          <div className="space-y-1.5">
                            <AlchemistOracleActions
                              actor={activeCombatant}
                              actionsRemaining={activeActionsRemaining}
                              hasTarget={Boolean(selectedTarget && !selectedTarget.defeated)}
                              onQuickAlchemy={handleQuickAlchemy}
                              onQuickBomber={handleQuickBomber}
                              onVialHeal={handleVialHeal}
                              onImproviseAdmixture={handleImproviseAdmixture}
                              onNudgeTheScales={handleNudgeTheScales}
                              onWhispersOfWeakness={handleWhispersOfWeakness}
                            />
                            <ArchetypeItemCounters
                              daily={activeCombatant.daily}
                              onUse={(key, label) => {
                                setCombatants((prev) => prev.map((c) => (c.id === activeCombatant.id ? { ...c, daily: spendArchetypeItem(c.daily, key) } : c)));
                                pushLog({ actorName: activeCombatant.name, side: 'pc', action: label, detail: `Used one of today's ${label.toLowerCase()}. Resolve its effect with Adjudicate.` });
                              }}
                            />
                            {(activeCombatant.daily?.preparedTactics ?? []).map((name) => {
                              const tactic = lookupTactic(name);
                              const cost = tactic && /^[123]$/.test(tactic.a) ? Number(tactic.a) : tactic?.a === 'f' ? 0 : 1;
                              return (
                                <div key={`tactic-${name}`} className="flex items-stretch gap-1">
                                  <button
                                    type="button"
                                    {...longPressProps(() => ({
                                      title: name,
                                      subtitle: `Tactic${tactic?.t.length ? ` · ${tactic.t.join(', ')}` : ''}`,
                                      badge: tactic ? (tactic.a === 'f' ? 'Free' : tactic.a === 'r' ? 'Reaction' : `${tactic.a}◆`) : undefined,
                                      accent: 'blue',
                                      sections: [{ heading: 'Rules', body: tactic?.d ?? 'Prepared tactic.' }],
                                    }))}
                                    disabled={activeActionsRemaining < cost}
                                    onClick={() => {
                                      if (cost > 0) spendActions(activeCombatant.id, cost);
                                      pushLog({
                                        actorName: activeCombatant.name,
                                        side: 'pc',
                                        action: `${name}${cost ? ` (${cost}◆)` : ''}`,
                                        detail: `Tactic signalled. ${(tactic?.d ?? '').slice(0, 220)}`,
                                      });
                                    }}
                                    className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-[#7C8CF0]/35 text-xs cursor-pointer disabled:opacity-40"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#F3F4F6] truncate">{name}</span>
                                      <span className="font-mono text-[#9DB4FF] shrink-0">{tactic?.a ?? ''} · tactic</span>
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{tactic?.d ?? ''}</div>
                                  </button>
                                </div>
                              );
                            })}
                            {activeFeats.length > 5 && (
                              <CombatActionFilter
                                query={actionQuery}
                                onChange={setActionQuery}
                                actionKeys={['1', '2', '3', 'f']}
                                shown={visibleFeats.length}
                                total={activeFeats.length}
                                placeholder="Search feats & abilities"
                              />
                            )}
                            {activeFeats.length === 0 ? (
                              activeCombatant.daily?.vials || activeCombatant.daily?.archetypeItems?.length || activeCombatant.daily?.preparedTactics?.length ? null : <p className="text-xs text-[#9CA3AF]">
                                No active combat feats bound yet. Hold any action to inspect or use Adjudicate (gavel icon).
                              </p>
                            ) : visibleFeats.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No feats match these filters.</p>
                            ) : (
                              visibleFeats.map((ft) => (
                                <div key={ft.id} className="flex items-stretch gap-1">
                                  <button
                                    type="button"
                                    {...longPressProps(() => buildFeatInspect(ft))}
                                    onClick={() => handleClassFeat(ft)}
                                    className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[42px] rounded-lg bg-[#11141B] hover:bg-white/5 border border-white/10 text-xs cursor-pointer"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-semibold text-[#F3F4F6] truncate">{ft.name}</span>
                                      <span className="font-mono text-[#E5B85C] shrink-0">{ft.actions}</span>
                                    </div>
                                    <div className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{ft.summary}</div>
                                  </button>
                                  <PinButton pinned={pinnedSet.has(`feat:${ft.name}`)} onToggle={() => togglePin(`feat:${ft.name}`)} />
                                </div>
                              ))
                            )}
                          </div>
                        )}

                        {/* TAB: Spells & Focus (Compact 1-row cards; hold any spell for full description!) */}
                        {actionTab === 'spells' && (
                          <div className="space-y-1.5">
                            {spellstrikeTarget?.actorId===activeCombatant.id&&<div className="flex justify-between items-center bg-[#243024] rounded p-2 text-xs text-[#86EFAC]">Choose a spell attack for Spellstrike (2◆)<button type="button" className="px-2 py-1 bg-white/10 rounded" onClick={()=>setSpellstrikeTarget(null)}>Cancel</button></div>}
                            {castOptions.length > 5 && (
                              <CombatActionFilter
                                query={actionQuery}
                                onChange={setActionQuery}
                                actionKeys={['1', '2', '3', 'r', 'v']}
                                ranks={spellRanksPresent}
                                shown={visibleCasts.length}
                                total={castOptions.length}
                                placeholder="Search spells"
                              />
                            )}
                            {(activeCombatant.spellcasters ?? []).some((sc) => sc.castingType !== 'innate' && Object.keys(sc.slotsMax ?? {}).length > 0) && (
                              <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[#9CA3AF]">
                                {(activeCombatant.spellcasters ?? []).map((sc, i) =>
                                  sc.castingType === 'innate' ? null : (
                                    <span key={i} className="inline-flex items-center gap-1">
                                      <span className="text-[#B4BAC6]">{sc.castingType === 'prepared' ? 'Prepared' : 'Spontaneous'}:</span>
                                      {slotSummary(sc).map((r) => (
                                        <span key={r.rank} className={`tabular-nums ${r.free === 0 ? 'text-[#6B7280] line-through' : ''}`}>
                                          R{r.rank} {r.free}/{r.max}
                                        </span>
                                      ))}
                                    </span>
                                  )
                                )}
                                {(activeCombatant.focusPointsMax ?? 0) > 0 && (
                                  <span className="tabular-nums">Focus {activeCombatant.focusPointsCurrent ?? 0}/{activeCombatant.focusPointsMax}</span>
                                )}
                                {activeCombatant.daily?.staff && (
                                  <span className="tabular-nums">
                                    {activeCombatant.daily.staff.name}: {activeCombatant.daily.staff.charges}/{activeCombatant.daily.staff.maxCharges} charges
                                  </span>
                                )}
                              </div>
                            )}
                            {castOptions.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No spells prepared or known for this character.</p>
                            ) : visibleCasts.length === 0 ? (
                              <p className="text-xs text-[#9CA3AF]">No spells match these filters.</p>
                            ) : (
                              visibleCasts.filter(opt=>!spellstrikeTarget||eligibleSpellstrike(opt)).map((opt) => {
                                const chosenRank = castRankChoice[opt.key] ?? opt.defaultRank ?? undefined;
                                const sp=chosenRank!==undefined&&chosenRank!==opt.spell.rank?heightenSpell(opt.spell,chosenRank):opt.spell;
                                const isVar=sp.actions==='variable';
                                const castCosts=availableCastCosts(sp,activeCombatant.level);
                                const spLp = longPressProps(() => buildSpellInspect(sp));
                                const chosen = opt.ranks.find((r) => r.rank === chosenRank);
                                const canCast = opt.ranks.length ? (chosen?.free ?? 0) > 0 : opt.usable;
                                const badge =
                                  opt.bondedRecall ? `R${opt.defaultRank} · ${activeCombatant.daily?.arcaneBond?.familiarId?'Drain Familiar':'Drain Bonded Item'}` :
                                  opt.psiAmp ? `Amp · ${opt.remaining} FP` : opt.kind === 'cantrip'
                                    ? 'C'
                                    : opt.kind === 'focus'
                                    ? 'Focus'
                                    : opt.kind === 'innate'
                                    ? (opt.remaining===Infinity?'Innate · manual uses':`Innate · ${opt.remaining} left`)
                                    : opt.kind === 'staff'
                                    ? `Staff${opt.staffCost ? ` · ${opt.staffCost} ch` : ''}`
                                    : opt.kind === 'prepared'
                                    ? `R${opt.defaultRank} · ${opt.remaining}/${opt.prepared} ${opt.preparedPool === 'divine-font' ? 'font' : opt.preparedPool === 'curriculum' ? 'curriculum' : 'prep'}`
                                    : `R${chosenRank} · ${chosen?.free ?? 0} slot${(chosen?.free ?? 0) === 1 ? '' : 's'}`;
                                const isPending = pendingSpellCast?.spell.name === sp.name;
                                return (
                                  <div
                                    key={opt.key}
                                    {...spLp}
                                    className={`px-2 py-1.5 rounded-lg bg-[#11141B] border border-white/10 text-xs flex items-center justify-between gap-1.5 ${
                                      opt.usable ? '' : 'opacity-50'
                                    }`}
                                  >
                                    <PinButton pinned={pinnedSet.has(`spell:${sp.name}`)} onToggle={() => togglePin(`spell:${sp.name}`)} />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-semibold text-[#F3F4F6] truncate">{sp.name}</span>
                                        {sp.manualOnly && <span className="text-[10px] text-[#E5B85C]">Manual</span>}
                                        {opt.isSignature && <span className="text-[10px] text-[#E5B85C]" title="Signature spell">✦</span>}
                                        <span className="text-[10px] font-mono text-[#E5B85C] shrink-0">{badge}</span>
                                      </div>
                                      <div className="text-[10px] text-[#9CA3AF] truncate">{sp.description}</div>
                                    </div>
                                    {opt.ranks.length > 1 && (
                                      <select
                                        value={chosenRank}
                                        onClick={(e) => e.stopPropagation()}
                                        onChange={(e) => setCastRankChoice((prev) => ({ ...prev, [opt.key]: Number(e.target.value) }))}
                                        title="Cast from a higher slot to heighten"
                                        className="px-1 py-1 min-h-[32px] rounded bg-[#1A1F2B] border border-white/15 text-[10px] text-[#F3F4F6] shrink-0"
                                      >
                                        {opt.ranks.map((r) => (
                                          <option key={r.rank} value={r.rank} disabled={r.free === 0}>
                                            R{r.rank} ({r.free})
                                          </option>
                                        ))}
                                      </select>
                                    )}
                                    {!spellstrikeTarget&&supportsLingeringComposition(sp)&&castOptions.some(o=>o.kind==='focus'&&o.spell.name.toLowerCase()==='lingering composition'&&o.usable)&&(
                                      <button type="button" disabled={!canCast||!canPay(activeCombatant,1)||activeCombatant.compositionUsedThisTurn||reachSpellActive} className="px-2 py-1 text-[10px] rounded border border-[#E5B85C] text-[#E5B85C] disabled:opacity-35" onClick={()=>{castChoiceRef.current={actorId:activeCombatant.id,optionKey:opt.key,rank:opt.spell.rank};executeSpellCast(opt.spell,1,null,null,{lingering:true});}}>Lingering + Cast</button>
                                    )}
                                    {isVar ? (
                                      <div className="flex items-center gap-1 shrink-0">
                                        {!castCosts.length&&<span className="text-[10px] text-[#E5B85C]">Variant unavailable</span>}
                                        {castCosts.map((a) => (
                                          <button
                                            key={a}
                                            type="button"
                                            disabled={!canPay(activeCombatant,a) || !canCast}
                                            onClick={() => initiateSpellCast(opt, a, chosenRank)}
                                            className={`px-2 py-1.5 min-h-[34px] rounded text-[11px] font-semibold disabled:opacity-35 cursor-pointer ${
                                              isPending && pendingSpellCast?.actionCost === a
                                                ? 'bg-[#F5C563] text-[#11141B]'
                                                : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                            }`}
                                          >
                                            {a}◆
                                          </button>
                                        ))}
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={!canPay(activeCombatant,spellstrikeTarget?2:typeof sp.actions === 'number'?sp.actions:sp.actions==='reaction'||sp.actions==='free'?0:2) || !canCast}
                                        onClick={() => initiateSpellCast(opt, undefined, chosenRank)}
                                        className={`px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-35 cursor-pointer ${
                                          isPending
                                            ? 'bg-[#F5C563] text-[#11141B]'
                                            : 'bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C]'
                                        }`}
                                      >
                                        {spellstrikeTarget?'Channel 2◆':sp.manualOnly ? (typeof sp.actions === 'number' ? `Manual ${sp.actions}◆` : 'Rules') : isPending ? 'Target…' : `Cast ${sp.actions}◆`}
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}

                        {/* TAB: Tactics, Secret Checks & Consumables */}
                        {actionTab === 'tactics' && (
                          <div className="space-y-2">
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
                                      activeActionsRemaining < 1 ||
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

                            {ownsBardFeat(activeCombatant,'Versatile Performance')&&<button type="button" disabled={activeActionsRemaining<1||selectedTarget?.side!=='enemy'||Boolean(selectedTarget&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill('demoralize',undefined,false,true)} className="w-full px-2 py-1.5 min-h-[38px] rounded-lg border border-[#E5B85C]/40 text-xs text-[#E5B85C] disabled:opacity-40">Demoralize with Performance (1◆)</button>}

                            {(['athletics','acrobatics','deception','intimidation'] as const).map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
                              if(total===undefined)return null;
                              const held=hasCondition(activeCombatant,'Grabbed')||hasCondition(activeCombatant,'Restrained')||hasCondition(activeCombatant,'Immobilized');
                              const kinds=skill==='athletics'?(['trip','shove','reposition','grapple','disarm',...(held?['escape' as const]:[])] as const):skill==='acrobatics'?(held?['escape' as const]:[]):skill==='deception'?['feint' as const]:['demoralize' as const];
                              return kinds.length>0?<div key={skill} className="space-y-1"><div className="text-[10px] text-[#E5B85C] font-semibold">Assurance · {skill} {total}</div><div className="grid grid-cols-2 gap-1">{kinds.map(kind=><button key={kind} type="button" disabled={!canPay(activeCombatant,1)||(kind==='escape'?activeCombatant.escapeLockedThisTurn:!selectedTarget||selectedTarget.defeated||kind!=='reposition'&&selectedTarget.side!=='enemy'||hasCondition(activeCombatant,'Restrained')||kind==='demoralize'&&activeCombatant.demoralizedTargetIds?.includes(selectedTarget.id))} onClick={()=>handleTacticalSkill(kind,undefined,false,false,skill)} className="px-2 py-1.5 min-h-[34px] rounded border border-[#D4A24C]/45 text-xs text-[#E5B85C] capitalize disabled:opacity-40">{kind} · {total}</button>)}</div></div>:null;
                            })}

                            {AID_ASSURANCE_SKILLS.map(skill=>{
                              const total=assuranceResult(activeCombatant,skill,activeCombatant.level,activeCombatant.skillRanks?.[skill]??0);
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
                                  .map((item) => (
                                    <button
                                      key={item.id}
                                      type="button"
                                      {...longPressProps(() => buildConsumableInspect(item))}
                                      disabled={activeActionsRemaining < 1}
                                      onClick={() => handleUseConsumable(item.id)}
                                      className="w-full px-2.5 py-1.5 min-h-[38px] rounded-lg bg-[#62C38E]/15 border border-[#62C38E]/35 text-xs text-[#62C38E] flex items-center justify-between gap-2 disabled:opacity-40 cursor-pointer"
                                    >
                                      <span className="inline-flex items-center gap-1.5 truncate">
                                        <Heart className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{item.name}</span>
                                      </span>
                                      <span className="font-mono shrink-0">×{item.quantity - item.usedThisSession}</span>
                                    </button>
                                  ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* TAB: Integrated Combat Log */}
                        {actionTab === 'log' && (
                          <div className="space-y-1.5">
                            {logs.map((l) => (
                              <div key={l.id} className="text-[11px] leading-snug border-b border-white/5 pb-1">
                                <span className="text-[#6B7280] font-mono">R{l.round}</span>{' '}
                                <strong className={l.side === 'pc' ? 'text-[#62C38E]' : l.side === 'enemy' ? 'text-[#E26A66]' : 'text-[#E5B85C]'}>
                                  {l.actorName}
                                </strong>{' '}
                                <span className="text-[#9CA3AF]">[{l.action}]</span>{' '}
                                <span className={l.isSecret ? 'text-[#E5B85C] italic' : l.degree ? degreeColorClass(l.degree) : 'text-[#D1D5DB]'}>
                                  {l.detail}
                                </span>
                                {dmMode && l.gmDetail && (
                                  <span className={`block mt-0.5 ${DM_DIM_TEXT_CLASS}`}>
                                    <DmTag /> {l.gmDetail}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3 flex flex-col justify-between gap-2 flex-1 min-h-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 text-xs text-[#B4BAC6]">
                  <Flame className="w-4 h-4 text-[#E26A66] shrink-0" />
                  <span className="truncate font-medium">
                    Resolving {activeCombatant?.name}’s turn…
                  </span>
                </div>
                {battleOutcome === 'active' && !pendingReaction && (
                  <button
                    type="button"
                    onClick={handleEndTurn}
                    className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] shrink-0 cursor-pointer"
                  >
                    Skip Enemy Turn
                  </button>
                )}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1 border-t border-white/10 pt-1.5">
                {logs.slice(0, 8).map((l) => (
                  <div key={l.id} className="text-[11px] leading-snug text-[#D1D5DB]">
                    <span className="text-[#6B7280] font-mono">R{l.round}</span>{' '}
                    <strong className={l.side === 'pc' ? 'text-[#62C38E]' : l.side === 'enemy' ? 'text-[#E26A66]' : 'text-[#E5B85C]'}>
                      {l.actorName}
                    </strong>{' '}
                    <span className={l.degree ? degreeColorClass(l.degree) : ''}>{l.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PF2e Remastered / Organized Play Recall Knowledge Modal */}
      {activeCombatant && (recallModalTargetId||activeCombatant.combatAssessmentOffer) && (() => {
        const rkTarget = combatants.find(
          (c) => c.id === (activeCombatant.combatAssessmentOffer?.targetId??recallModalTargetId) && c.side === 'enemy' && (!!activeCombatant.combatAssessmentOffer||!c.defeated)
        );
        if (!rkTarget) return null;
        return (
          <RecallKnowledgeModal
            combatants={combatants}
            actor={activeCombatant}
            target={rkTarget}
            assessmentBonus={activeCombatant.combatAssessmentOffer?.bonus}
            freeCheck={recallSelection?.hunterId===activeCombatant.id}
            tellableAllies={activeCombatant.className?.toLowerCase()==='ranger'&&activeCombatant.huntedPreyId===rkTarget.id&&activeCombatant.feats?.some(f=>f.name.toLowerCase()==='monster hunter')?combatants.filter(c=>c.id!==activeCombatant.id&&canTellMonsterHunter(activeCombatant,c)&&!alreadyGrantedMonsterHunter(activeCombatant,rkTarget)):[]}
            etudeOptions={loremasterEtudeOptions(activeCombatant,combatants,tileMap)}
            onCancel={() => {setRecallModalTargetId(null);if(activeCombatant.combatAssessmentOffer)setCombatants(prev=>prev.map(c=>c.id===activeCombatant.id?{...c,combatAssessmentOffer:undefined}:c));}}
            onConfirm={handleConfirmRecallKnowledge}
          />
        );
      })()}
    </div>
    {checkpointBlocked&&<div role="alertdialog" aria-modal="true" className="fixed inset-0 z-[210] bg-black/75 flex items-center justify-center p-4"><div className="w-full max-w-sm rounded-xl p-4 bg-[#1A1F2B] border border-amber-500/60 space-y-3"><h2 className="font-semibold text-white">Encounter checkpoint cannot be restored</h2><p className="text-sm text-amber-200">{checkpointWarning}. Your saved encounter was not overwritten. Restart this encounter only if you intend to discard its saved combat progress.</p><button type="button" className="rounded bg-amber-500 text-black font-semibold px-3 py-2" onClick={()=>{try{if(checkpointKey)localStorage.removeItem(checkpointKey);setRestoration({status:'empty'});setCheckpointWarning('');}catch(e){setCheckpointWarning('Could not remove checkpoint: '+String(e));}}}>Discard checkpoint and restart encounter</button></div></div>}
    {scoundrelStepDraft&&!resolverPending&&!checkpointBlocked&&(()=>{
      const actor=storedCombatants.find(c=>c.id===scoundrelStepDraft.actorId);
      const valid=actor&&turnOwner?.id===actor.id&&round===scoundrelStepDraft.round&&actor.x===scoundrelStepDraft.x&&actor.y===scoundrelStepDraft.y&&battleOutcome==='active';
      const choices=valid?scoundrelStepOptions(storedCombatants,actor.id,boardStrikeGeometry()):[];
      return <div role="dialog" aria-modal="true" aria-label="Scoundrel free Step" className="fixed inset-0 z-[200] bg-black/65 flex items-center justify-center p-3">
        <div className="w-full max-w-sm rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/70 p-4 space-y-3">
          <h2 className="text-sm font-bold text-[#E5B85C]">Scoundrel · Free Step</h2>
          <p className="text-xs text-[#F3F4F6]">Immediately after Feint, choose a legal adjacent square or stay in place. No actions spent.</p>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({length:9},(_,i)=>{
              const x=scoundrelStepDraft.x+i%3-1,y=scoundrelStepDraft.y+Math.floor(i/3)-1;
              const choice=choices.find(p=>p.x===x&&p.y===y);
              return <button key={i} type="button" disabled={!choice} className="rounded px-2 py-3 text-xs border border-white/15 disabled:opacity-30 bg-[#11141B] text-white" onClick={()=>{
                if(!actor||!choice||!valid)return;
                const geometry=boardStrikeGeometry();
                setScoundrelStepDraft(null);
                triggerUnitSlide([actor.id],actor.x,actor.y,x,y,actor.side);
                setCombatants(prev=>settleScoundrelStep(prev,actor.id,x,y,geometry));
                pushLog({actorName:actor.name,side:'pc',action:'Scoundrel · Step (free)',detail:'Moved 5 ft after Feint.'});
              }}>{i===4?'Current':choice?['↖','↑','↗','←','','→','↙','↓','↘'][i]+' ('+(x+1)+','+(y+1)+')':'—'}</button>;
            })}
          </div>
          <button autoFocus type="button" className="w-full rounded px-3 py-2 bg-white/10 text-sm text-white" onClick={()=>setScoundrelStepDraft(null)}>Stay in place</button>
        </div>
      </div>;
    })()}
    {resolverPending&&!checkpointBlocked&&(
      <div role="dialog" aria-modal="true" aria-label="Combat reaction" className="fixed inset-0 z-[200] bg-black/65 flex items-center justify-center p-3">
        <div className="w-full max-w-sm rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/70 p-4 shadow-2xl space-y-3">
          <div className="text-xs uppercase tracking-wide text-[#E5B85C] font-bold">{resolverPending.choices.some(c=>c.actionId==='fortune:hero-point')?'Hero Point':'Reaction window'}</div>
          <div className="text-sm text-[#F3F4F6]"><strong>{resolverPending.reactorName}</strong> may {resolverPending.choices.some(c=>c.actionId==='fortune:hero-point')?'reroll the failed attack':'react'} during {resolverPending.rootActorName}'s {resolverPending.actionLabel}.</div>
          {resolverPending.roll&&<div className="text-xs text-[#F3F4F6]">Original d20: {resolverPending.roll.natural} · Total: {resolverPending.roll.total}. The new result must be used.</div>}
          {resolverPending.position&&['basic:stride','basic:crawl'].includes(resolverPending.actionId)&&<div className="text-xs text-[#B4BAC6]">Movement paused at square ({resolverPending.position.x}, {resolverPending.position.y}).</div>}
          {pilotError&&<div role="alert" className="text-xs text-red-300">{pilotError}</div>}
          {resolverPending.reactorSide==='enemy'&&!pilotError?<div className="text-xs text-[#B4BAC6]">Resolving enemy reaction…</div>:(
            <div className="flex flex-wrap gap-2">
              {resolverPending.choices.map((choice,i)=><button autoFocus={i===0} key={choice.id} type="button" className="px-4 py-2 rounded bg-[#D4A24C] text-[#11141B] text-sm font-bold" onClick={()=>respondToPilot(choice.id)}>{choice.label}</button>)}
              <button type="button" className="px-4 py-2 rounded bg-white/10 text-sm text-white" onClick={()=>respondToPilot(null)}>{resolverPending.roll?'Keep roll':'Decline'}</button>
            </div>
          )}
        </div>
      </div>
    )}
    </>
  );
};
