import { createManeuverFlurryHandler } from './maneuverFlurry';
import { createStrikeIntoManeuverHandler } from './strikeIntoManeuver';
import {terrainConsumableHandler,terrainConsumableReady} from './terrainConsumables';
import {TERRAIN_CONSUMABLE} from './terrainConsumableSources';
import {createDiversionThenSneakHandler} from './diversionThenSneak';
import { createPartingShotHandler } from './partingShot';
import { MOVE_RIDER,applyMoveRider,BARREL_CHANGE,applyBarrelChange,createMoveActivityHandler } from './moveActivities';
import {createBattlefieldObjectStrikeHandler} from './battlefieldObjectStrike';
import {createInnateSelfSizeHandler,INNATE_SELF_SIZE,innateSizeCast,innateSizeStock} from './reviewedInnateSizeSpell';
import {clearDebrisReady,createClearDebrisHandler} from './clearDebris';
import {createHideHandler} from './combatHide';
import {createPoisonToothHandler} from './poisonTooth';
import {createSwimTogetherHandler} from './swimTogether';
import {rushGeometry,wrigglingRushBinding,RUSH_USE,applyWrigglingRushUse} from './wrigglingRush';
import {ANIMAL_SHIELD,animalShieldRecipient} from './animalShield';
import {createAreaFireExtinguishHandler} from './areaFireExtinguish';
import {createStealShadowHandler} from './stealShadow';
import {monkStrikeIds,monkStrikeCost} from './monkStrikeActions';
import {createMonkPoisonRecoveryHandler} from './monkDefenseActions';
import {createWingBounceHandler} from './wingBounce';
import {creatureFormHandler} from './creatureForms';
import {mountHandler} from './mountAction';
import {createEntreatHandler} from './entreatSpirit';
import {familiarInteract} from './familiarItemIds';
import {itemPlan} from './familiarItems';
import {MEDIC,medicEligible} from './minionCommand';
import {checkCreatureLine as medicLine} from '../combat/visibility';
import {createMaskTransformHandler} from './maskFamiliarAction';
import {createUtilityHandler,utilityEligible,EXTRA_VIAL} from './minionCommand';
import {REFILL_RESERVOIR,reservoirRefillIssue} from './strikeAffliction';
import {recoveryHandler,RECOVERY_CHECK,USE_INTERVAL} from './recoveryActions';
import {mutagenEndHandler} from './revivifyingMutagen';
import {createConsecutiveStrideHandler} from './consecutiveStrideActivity';
import {finalSurgeBinding} from './ownedDoseActivity';
import {basicCombatContext} from './basicCombatContext';
import {combatRepairIds,combatRepairEligible,createCombatRepairHandler} from './combatRepair';
import {RESUSCITATE,nativeResuscitateEligible,createResuscitateHandler} from './nativeResuscitate';
import {TREAT_POISON,nativePoisonTreatmentEligible,createPoisonTreatmentHandler} from './nativePoisonTreatment';
import {FIRST_AID,nativeFirstAidEligible,createFirstAidHandler} from './nativeFirstAid';
import {TREAT_CONDITION,PREPARE_CONDITION,nativeConditionTreatmentEligible,createConditionTreatmentHandler} from './nativeConditionTreatment';
import {DOCTORS_VISITATION,DOCTORS_CONDITION_VISIT,DOCTORS_FIRST_AID_VISIT,DOCTORS_POISON_VISIT,doctorsVisitIds} from './medicActions';
import {createMoveThenActionHandler} from './moveThenAction';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {BATTLE_MEDICINE,nativeBattleMedicineEligible,createBattleMedicineHandler} from './nativeBattleMedicine';
import {LONG_JUMP,createRunUpJumpHandler} from './runUpJump';
import {createConstructFirstAidHandler} from './constructFirstAid';
import {actsOnOwnerTurn} from './constructCompanion';
import {createFocusGrantHandler,createMinionCommandHandler} from './minionCommand';
import {createSpiritCompanionHandler} from './spiritCompanion';
import {versatileStrikeDamageType} from '../traits/weaponProfile';
import {EXPLODE} from './inventorInnovation';
import {explodeIssue} from './inventorExplode';
import {createUnstableHandler,applyUnstableChange,UNSTABLE_EFFECT} from './inventorUnstable';
import {TAUNT} from './guardianActions';
import {createTauntHandler,applyTauntChange,TAUNT_EFFECT} from './guardianTauntAction';
import {createOverdriveHandler} from './inventorOverdriveAction';
import {CIRCLE_OF_SPIRITS,createCircleHandler} from './animistCircle';
import {commanderTacticIds,commanderPrepared,commanderTacticBannerReady,createCommanderTacticHandler,applyDelegatedTacticDefense,applyDrilledReaction,applyGatherTactic,applyCommanderTraining,applyPassageOfLines} from './commanderTactics';
import {CLEAN_PENALTY,cleanPenaltyEligible,createPenaltyRecoveryHandler} from './compiledPenaltyInteract';
import {RECOVER_CONDITION_INTERACT,conditionInteractEligible,createConditionInteractHandler} from './conditionInteractRecovery';
import {createOrdinaryAthleticsHandler,ordinaryAthleticsIds} from './ordinaryAthleticsActions';
import {createOrdinaryTacticalHandler} from './ordinaryTacticalActions';
import {createRadialFollowupHandler} from './radialStrikeFollowup';
import {planFirstActionExpiry} from '../effects/firstActionCondition';
import {GUARDIAN_TAUNT,guardianTauntReady} from './guardianTaunt';
import {createWeaponParryHandler} from './weaponParryAction';
import {WEAPON_PARRY} from '../traits/weaponParry';
import { projectCombatReadState } from './combatReadProjection';
import {createBoardMovementHandler} from './boardMovementHandler';
import { planMidTurnStunSettlement } from './combatTurnSettlement';
import {EQUIPMENT_MODE_EFFECT} from './equipmentModeDefinitions';
import {createEquipmentModeHandler} from './equipmentModeEffects';
import { createExploitHandler, FLING_MAGIC, createWandHandler, DRINK_CHALICE, createChaliceHandler } from './thaumaturgeActions';
import { BURNING_CASCADE_EFFECT, applyBurningCascade, createStanceEnterHandler, combatStanceActionIds, combatStancePlan } from './classStanceActions';
import {BON_MOT,FASCINATING_PERFORMANCE} from './socialSkillActions';
import {CREATE_DIVERSION,DISTRACTING_PERFORMANCE} from './createDiversion';
import {createDeathBlastHandler,applyDeathBlast,DEATH_BLAST_CHANGE} from './deathBlast';
import {createSustainTerrainHandler,applyTerrainSustain,TERRAIN_SUSTAIN_CHANGE} from './terrainSustain';
import { GOBLIN_SONG, SCAMPER, createSkillDefenseHandler, createScamperHandler, createInvigoratingMelodyHandler, createPlaneSteppingDashHandler, createElementalAssaultHandler, createHowlingAspectHandler, createWarpedReflectionHandler, createOniFormHandler, createAncestryLightToggleHandler, createEmitDefensiveOdorHandler, createSuddenTerrorHandler, createTerrifyingCroakHandler, createPlayDeadHandler, createDecomposeHandler, createAskTheBonesHandler, createDanceOfTheMousedeerHandler } from './ancestryActions';
import { registerBatchAncestryEffectHandlers } from './ancestryActionsBatch';
import {createFanFeintHandler} from './fanDancerFeint';
import {createScoutsChargeHandler} from './scoutsCharge';
import {createUnderhandedAssaultHandler} from './underhandedAssault';
import {createTrailStrideHandler} from './trailStride';
import {createEngulfHandler} from './engulf';
import {createRushHandler} from './rush';
import {createDustFormHandler} from './dustForm';
import {LANDING_STRIKE,createLandingStrikeHandler,landingCast} from './landingStrike';
import {createCreatureCloudHandler} from './creatureCloud';
import { SUDDEN_CHARGE, createSuddenChargeHandler } from './suddenCharge';
import { RUNNING_RELOAD, createRunningReloadHandler } from './runningReload';
import { QUICK_DRAW, createQuickDrawHandler } from './quickDraw';
import { RESTRICTED_FOCUS_GRANT, createRestrictedFocusHandler, applyRestrictedFocusGrant } from './desperatePrayer';
import { EVEN_THE_ODDS_CHANGE, createEvenTheOddsHandler, applyEvenTheOdds } from './evenTheOdds';
import { BESPELL_STRIKES_CHANGE, createBespellStrikesHandler, applyBespellStrikes } from './bespellStrikes';
import { RELOADING_STRIKE,createReloadingStrikeHandler } from './reloadingStrike';
import {THRALL_EFFECT,createNativeThrallHandler,applyNativeThrallChange} from './thrallCommands';
import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,CAPTIVATING_CHARM,CRASH_AGAINST_ME,exemplarSparkIssue,createExemplarSparkHandler} from './exemplarSpark';
import {classPrimitivePorts} from './classPrimitivePorts';
import {createStationaryMoveHandler} from './stationaryMoveReactions';
import { LIGHTNING_SWAP, equipmentActionIds, createEquipmentHandler } from './equipmentActions';
import { combatContextOptions } from './combatContextOptions';
import { ACTIVATE_DEFENSES, clockworkDefenseRecipient } from './clockworkSoldier';
import { BOSUN_COMMAND, createBosunCommandHandler } from './bosunCommand';
import { PACK_SEEK, createPackSeekHandler } from './packAnimalSeek';
import {createBurrowHandler} from './burrowMovementHandler';
import {createContainmentActionHandler,containmentActionDefinitions} from './internalContainmentActions';
import {ENEMY_ESCAPE} from './enemyEscape';
import {createEnemyEscapeActivity} from './enemyEscapeActivity';
import {createEnemyRetchHandler} from './enemyRetch';
import { WOLF_WORRY, createHeldTargetDamageHandler } from './monsterConstrict';
import {createStrikeFollowupHandler} from './strikeFollowup';
import { ASTRAL_POUNCE, createAstralPounceHandler } from './astralPounce';
import {createJetHandler} from './grindylowJet';
import { ASTRAL_BLINK, INNATE_TRANSLOCATE, createTeleportHandler,innateTeleportCast,innateTeleportStock } from './astralBlink';
import { HEFT_CRATE,CLEAR_DEBRIS } from './battlefieldObjects';
import { createHeftCrateHandler,readHeftCratePlan } from './dockhandHeftCrate';
import { ACTIVATE_OBJECT_ITEM,createObjectItemHandler,objectItemReady,objectItemFacts } from './transformedObjectItems';
import { GUARD_RELOAD, guardReloadIssue,npcRangedThreat } from './guardWeapons';
import {publishedReloadIssue} from './publishedReloadStock';
import { DOCKHAND_DRAW_BOTTLE, bottleDrawIssue } from './dockhandBottle';
import { DOCKHAND_SWIG,DOCKHAND_SWIG_LOOSE,ownsSwig,dockhandSwigIssue } from './dockhandSwig';
import {createWornTimedGrantHandler,wornUseActionIds,wornUseEligible} from './wornUses';
import {createManipulateSequenceHandler} from './manipulateSequence';
import {PERSON_OF_INTEREST,personOfInterestReady} from './personOfInterest';
import {MEDDLING_FUTURES_CHANGE,applyMeddlingFutures,createMeddlingFuturesHandler} from './meddlingFutures';
import type {PreparedAction} from '../core/actionResolver';
import {createSurmountHandler} from './forbiddenThoughtLock';
import {snareActionIssue,snareDefinitions,snareHandlers} from './snares';
import {ACTIVATE_AFFIXED,ACTIVATE_AFFIXED_CHANGE,activateAffixedIssue,applyActivateAffixed,createActivateAffixedHandler} from './affixedArmorActivation';
import {ACTIVATE_AMMUNITION_CHANGE,activateAmmunitionIssue,ammunitionFacts,applyActivateAmmunition,createActivateAmmunitionHandler,isAmmunitionActivation} from './ammunitionActivation';
import {isApplyCoating,APPLY_COATING_CHANGE,applyCoatingChange,applyCoatingIssue,coatingFacts,createApplyCoatingHandler} from './itemCoating';
import {isApplyPoison,APPLY_POISON_CHANGE,applyPoisonChange,applyPoisonIssue,createApplyPoisonHandler} from './injuryPoison';
import { WISP_FEED, wispFeedIssue, createWispGoDarkHandler } from './wispAbilities';
import { WISP_DARK } from './wispVisibility';
import { pairedActivityIds, pairedActionId, createPairedActivityHandler } from './pairedActivities';
import { COMBAT_RULESET_VERSION } from './encounterCheckpoint';
import {createRangedStrikeStart,rootStrike} from './rangedStrikeTrigger';
import {withInnateCastStart,DISRUPTED_INNATE_USE,applyDisruptedInnateUse} from './rootInnateCastStart';
import { createStrikeWindows } from './strikeWindows';
import {retreatStepChoice} from './swashbucklerFinishers';
import {
  STRIKE,
  EXACTING_STRIKE,
  HUNTERS_AIM,
  huntersAimAvailable,
  UNITED_ASSAULT,
  COMBAT_ASSESSMENT,
  BRUTISH_SHOVE,
  DRAGGING_STRIKE,
  COMBAT_GRAB,
  ASSISTING_SHOT,
  VICIOUS_SWING,
  INTIMIDATING_STRIKE,
  LEECH_CLIP,
  SNAGGING_STRIKE,
  LUNGE_STRIKE,
  snaggingStrikeAvailable,
  intimidatingStrikeAvailable,
  leechClipAvailable,
  viciousSwingAvailable,
  exactingStrikeAvailable,
  strikePilotIssues
} from './atomicStrike';
import {openingMoveProfile,openingMoveDestination} from './gunslingerOpeningMove';
import {L4_CLASS_FEAT_EFFECT,applyL4ClassFeatChange,createL4ClassFeatHandler} from './l4ClassFeatActions';
import { planGroundMovement, type GroundGeometry } from './groundMovement';
import {physicalLandingChoiceIssue} from './physicalGroundInventory';
import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition } from '../../combatEngine';
import { ActionResolver, type ResolverPorts } from '../core/actionResolver';
import type { StateChange } from '../core/contracts';
import { EffectRegistry } from '../core/effectRegistry';
import { contributeActionTraits } from '../traits/coreContributions';
import { combatActionRestrictions } from './combatConditionProjection';
import { DEVOTED_GUARDIAN, devotedGuardianReady, ANOINT_ALLY, anointAllyReady, STEP, STRIDE, SNEAK, LEAP, FLY, SWIM, movementMode, getBasicCombatRegistry } from './basicCombatRegistry';
import { createAbilitySpendHandler } from './abilityResources';
import {createConditionTransitionHandler} from './conditionTransitions';
import {createWeaponReadyHandler} from './weaponReadiness';
import { actorFor, actionIssues, validateBasicAction, payBasicAction, mutate as mutateCombatState, resourceSpendEligible, reviewedOrdinaryHealing, reviewedWornTimedModifier, conditionTransitionWeapon, reviewedReadinessWeapon } from './basicCombatState';

export function createResolver(geometry?:GroundGeometry){
 const registry=getBasicCombatRegistry();
 const composedClass=classPrimitivePorts(id=>registry.action(id),geometry?.strike);
 const innateStock=(actor:Combatant,id:string)=>id===INNATE_TRANSLOCATE||id===LANDING_STRIKE?innateTeleportStock(actor):id===INNATE_SELF_SIZE&&geometry?.strike?innateSizeStock(actor,geometry.strike):undefined;
 const mutate=(s:Readonly<Combatant[]>,c:StateChange)=>c.type===DISRUPTED_INNATE_USE?applyDisruptedInnateUse(s,c,geometry,innateStock):c.type===RUSH_USE?applyWrigglingRushUse(
   s,
   c,
   geometry
 )
  :c.type===THRALL_EFFECT?applyNativeThrallChange(s,c,geometry)
  :c.type===TAUNT_EFFECT?applyTauntChange(s,c,geometry?.strike)
  :c.type===BURNING_CASCADE_EFFECT?applyBurningCascade(s,c)
  :c.type===MOVE_RIDER?applyMoveRider(s,c,geometry)
  :c.type===BARREL_CHANGE?applyBarrelChange(s,c)
  :c.type===L4_CLASS_FEAT_EFFECT?applyL4ClassFeatChange(s,c,geometry?.strike)
  :c.type==='tactic.swap'?applyPassageOfLines(s,c,geometry?.strike)
  :c.type==='tactic.training'?applyCommanderTraining(s,c,geometry?.strike)
  :c.type==='tactic.gather'?applyGatherTactic(s,c,geometry?.strike)
  :(c.type==='tactic.drilled-reaction'||c.type==='tactic.restricted-reaction')?applyDrilledReaction(s,c,geometry?.strike)
  :c.type==='tactic.delegated-defense'?applyDelegatedTacticDefense(
   s,
   c,
   geometry?.strike,
   id=>registry.action(id)
 )
  :c.type===RESTRICTED_FOCUS_GRANT?applyRestrictedFocusGrant(s,c)
  :c.type===EVEN_THE_ODDS_CHANGE?applyEvenTheOdds(s,c)
  :c.type===BESPELL_STRIKES_CHANGE?applyBespellStrikes(s,c)
  :c.type===ACTIVATE_AFFIXED_CHANGE?applyActivateAffixed(s,c,geometry?.strike)
  :c.type===ACTIVATE_AMMUNITION_CHANGE?applyActivateAmmunition(s,c,geometry?.strike)
  :c.type===APPLY_COATING_CHANGE?applyCoatingChange(s,c,geometry?.strike)
  :c.type===APPLY_POISON_CHANGE?applyPoisonChange(s,c,geometry?.strike?.turnOwnerId)
  :c.type===MEDDLING_FUTURES_CHANGE?applyMeddlingFutures(s,c,geometry?.strike?.turnOwnerId)
  :c.type===TERRAIN_SUSTAIN_CHANGE?applyTerrainSustain(s,c,geometry)
  :c.type===DEATH_BLAST_CHANGE?applyDeathBlast(s,c,geometry)
  :c.type===UNSTABLE_EFFECT?applyUnstableChange(s,c,geometry?.strike)
  :c.type===composedClass.sharedRoll.contract.handler.type?composedClass.sharedRoll.mutate([...s],c)
  :c.type===composedClass.damage.contract.handler.type?composedClass.damage.mutate([...s],c)
  :c.type===composedClass.condition.contract.handler.type?composedClass.condition.mutate([...s],c):mutateCombatState(
   s,
   c,
   geometry?.strike?.regeneration,
   geometry?.strike,
   geometry?.tileMap,
   geometry?.encounter
 );
const localEffects=new EffectRegistry<Combatant[]>();
localEffects.register(createUtilityHandler(geometry?.strike));
localEffects.register(createBurrowHandler(geometry,mutate));
localEffects.register(mountHandler(geometry?.strike));
localEffects.register(creatureFormHandler(geometry?.strike));
localEffects.register(terrainConsumableHandler(geometry?.strike));
for(const h of snareHandlers(geometry?.strike))localEffects.register(h);
localEffects.register(createSurmountHandler(geometry?.strike));
localEffects.register(createMaskTransformHandler(geometry?.strike));
localEffects.register(createFocusGrantHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createRestrictedFocusHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createEvenTheOddsHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createBespellStrikesHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createActivateAffixedHandler(geometry?.strike));
localEffects.register(createApplyCoatingHandler(geometry?.strike));
localEffects.register(createActivateAmmunitionHandler(geometry?.strike));
localEffects.register(createApplyPoisonHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createMeddlingFuturesHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createMinionCommandHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createSpiritCompanionHandler(geometry?.strike?.turnOwnerId));
localEffects.register(createEntreatHandler(geometry?.strike));
localEffects.register(createConstructFirstAidHandler(geometry?.strike));
localEffects.register(createWeaponParryHandler(geometry?.strike&&{encounterId:geometry.strike.encounter.id,turnOwnerId:geometry.strike.turnOwnerId}));
 localEffects.register(createEquipmentModeHandler(id=>registry.action(id),geometry?.strike?.turnOwnerId,geometry?.strike));
 localEffects.register(createEquipmentHandler(geometry,mutate));
 localEffects.register(createStationaryMoveHandler(geometry,mutate));
localEffects.register(createManipulateSequenceHandler(geometry,mutate,id=>registry.action(id),(state,i)=>{
 const actor=actorFor(state,i.action.context.actorId),g=geometry?.strike;
 if(wornUseActionIds.includes(i.action.definition.id))return !!g&&wornUseEligible(state,i.action.context.actorId,i.action.context.targetIds[0],i.action.definition.id,g);
 if(i.action.definition.id===RESUSCITATE)return nativeResuscitateEligible(state,i,g);
 if(i.action.definition.id===TREAT_POISON)return nativePoisonTreatmentEligible(state,i,g);
 if(i.action.definition.id===FIRST_AID)return nativeFirstAidEligible(state,i,g);
 if(i.action.definition.id===TREAT_CONDITION||i.action.definition.id===PREPARE_CONDITION)return nativeConditionTreatmentEligible(state,i,g);
 if(i.action.definition.id===MEDIC){
  const owner=actorFor(state,i.action.context.targetIds[0]);
  return !!actor&&!!owner&&owner.id===g?.turnOwnerId&&medicEligible(state,actor.id,owner.id)&&
    (!!actor.mergedFamiliar||!medicLine(actor,owner,g.tileMap,5,true).blocked);
 }
 if(familiarInteract.includes(i.action.definition.id))return !!g&&!!itemPlan(state,i.action.definition.id,i.action.context.actorId,i.action.context.targetIds[0],g,i.action.context.facts.itemKey);
 if(i.action.definition.id===EXTRA_VIAL)return utilityEligible(state,EXTRA_VIAL,i.action.context.actorId,i.action.context.targetIds[0],g);
 if(i.action.definition.id===CLEAN_PENALTY)return cleanPenaltyEligible(state,i.action.context.actorId,i.action.context.targetIds[0],g);
 if(i.action.definition.id===RECOVER_CONDITION_INTERACT)return conditionInteractEligible(state,i,g);
 if(i.action.definition.id===BATTLE_MEDICINE)return nativeBattleMedicineEligible(state,i,g);
 if(combatRepairIds.includes(i.action.definition.id))return combatRepairEligible(state,i.action.context.actorId,i.action.context.targetIds[0],i.action.definition.id,i.action.context.facts['repair.assured']===true,g);
 if(i.action.definition.id===ACTIVATE_AFFIXED)return !activateAffixedIssue(state,i.action.context.actorId,i.action.context.facts['affixed.itemId'],g?.turnOwnerId,i.action.context.facts['affixed.material']);
 if(isAmmunitionActivation(i.action.definition.id)){const f=ammunitionFacts(i.action.context.facts);return !activateAmmunitionIssue(state,i.action.context.actorId,f.itemId,f.weaponId,g);}
 if(isApplyCoating(i.action.definition.id)){const f=coatingFacts(i.action.context.facts);return !applyCoatingIssue(state,i.action.context.actorId,f.itemId,f,g,i.action.definition.id);}
 if(isApplyPoison(i.action.definition.id))return !applyPoisonIssue(actor,i.action.context.facts['poison.itemId'],i.action.context.facts['poison.weaponId'],g?.turnOwnerId,i.action.definition.id);
 const id=i.action.definition.id,groundId=i.action.context.facts['looseConsumable.id'];
 return (id===DOCKHAND_SWIG||id===DOCKHAND_SWIG_LOOSE&&typeof groundId==='string')&&!!actor&&!!g&&!dockhandSwigIssue(actor,state,{encounterId:g.encounter.id,round:g.round},g.tileMap,geometry,id===DOCKHAND_SWIG_LOOSE?groundId as string:undefined);
}));
localEffects.register(createCombatRepairHandler(geometry));
localEffects.register(createBattleMedicineHandler(geometry));
localEffects.register(createConditionTreatmentHandler(geometry));
localEffects.register(createFirstAidHandler(geometry));
 localEffects.register(recoveryHandler(USE_INTERVAL,geometry?.strike));
 localEffects.register(recoveryHandler(RECOVERY_CHECK,geometry?.strike));
 localEffects.register(mutagenEndHandler(geometry?.strike));
localEffects.register(createPoisonTreatmentHandler(geometry));
localEffects.register(createResuscitateHandler(geometry));
localEffects.register(createPenaltyRecoveryHandler(geometry));
 localEffects.register(createMonkPoisonRecoveryHandler(geometry?.strike));
localEffects.register(createConditionInteractHandler(geometry));
localEffects.register(createClearDebrisHandler(geometry));
localEffects.register(createExploitHandler(geometry,mutate));
localEffects.register(createWandHandler(geometry,mutate));
localEffects.register(createChaliceHandler(geometry,mutate));
localEffects.register(createQuickDrawHandler(geometry,mutate));
localEffects.register(createReloadingStrikeHandler(geometry,mutate));
localEffects.register(createExemplarSparkHandler(geometry));
localEffects.register(createNativeThrallHandler(geometry));
localEffects.register(createCircleHandler(geometry));
localEffects.register(createOverdriveHandler(geometry?.strike));
localEffects.register(createTauntHandler(geometry?.strike));
localEffects.register(createL4ClassFeatHandler(geometry?.strike));
localEffects.register(composedClass.save.handler);
localEffects.register(composedClass.sharedRoll.contract.handler);
localEffects.register(composedClass.damage.contract.handler);
localEffects.register(createUnstableHandler(geometry?.strike));
localEffects.register(composedClass.condition.contract.handler);
localEffects.register(createCommanderTacticHandler(geometry?.strike,id=>registry.action(id)));
const rangedStart=createRangedStrikeStart(geometry,mutate,{...Object.fromEntries(snareDefinitions.map(d=>[d.id,(state:readonly Combatant[],action:PreparedAction)=>!snareActionIssue(state,d.id,action.context.actorId,action.context.facts,geometry?.strike)])),[TERRAIN_CONSUMABLE]:(state,action)=>terrainConsumableReady(state,action,geometry?.strike),[CLEAR_DEBRIS]:(state,action)=>clearDebrisReady(state,action,geometry),[HEFT_CRATE]:(state,action)=>!!geometry?.strike&&!!readHeftCratePlan(state,action,geometry.strike),[ACTIVATE_OBJECT_ITEM]:(state,action)=>!!geometry?.strike&&objectItemReady(state,action,geometry.strike)});
const strikeWindows=geometry?.strike?createStrikeWindows(rangedStart.strikeGeometry!):undefined;
localEffects.register(createConditionTransitionHandler(id=>registry.action(id),(state,actionId,actorId,targetId,phase)=>{
  const actor=actorFor(state,actorId);
  if(actionId===GUARDIAN_TAUNT){
   const g=geometry?.strike,target=targetId?actorFor(state,targetId):undefined;
   return g?.turnOwnerId===actorId&&guardianTauntReady(actor,target,g.tileMap)?[]:[{code:'taunt-unavailable',ruleId:actionId,message:'Owned Taunt and enemy within 30 feet required'}];
  }
  if(actionId===ANIMAL_SHIELD){const g=geometry?.strike;return g&&targetId&&animalShieldRecipient(state,actorId,targetId,g)?[]:[{code:'animal-shield-unavailable',ruleId:actionId,message:'Adjacent Large or larger animal ally required'}];}
  if(actionId===PERSON_OF_INTEREST){
   const g=geometry?.strike,target=targetId?actorFor(state,targetId):undefined;
   return g?.turnOwnerId===actorId&&personOfInterestReady(state,actor,target,g.tileMap)?[]:[{code:'condition-target-unavailable',ruleId:actionId,message:'Owned Person of Interest, a creature you can see outside your investigation, and no other mark'}];
  }
  if(actionId===ANOINT_ALLY){
   const g=geometry?.strike,target=targetId?actorFor(state,targetId):undefined;
   return g?.turnOwnerId===actorId&&anointAllyReady(actor,target)?[]:[{code:'condition-target-unavailable',ruleId:actionId,message:'Owned Anoint Ally and an adjacent ally required'}];
  }
  if(actionId===DEVOTED_GUARDIAN||actionId===ACTIVATE_DEFENSES){
   const g=geometry?.strike,target=targetId&&actorFor(state,targetId);
   const valid=!!g&&!!actor&&g.turnOwnerId===actorId&&!!target&&
    (actionId===DEVOTED_GUARDIAN?devotedGuardianReady(actor,target)&&(phase==='execute'||actor.lastRaiseShieldAction===true):
      clockworkDefenseRecipient(state,actorId,target.id,g));
   return valid?[]:[{code:'condition-target-unavailable',ruleId:actionId,message:'Reviewed source, adjacent recipient and required action window unavailable'}];
  }
  if(actionId===DOCKHAND_SWIG_LOOSE)return actor&&ownsSwig(actor)&&geometry?.strike?.turnOwnerId===actorId?[]:[{code:'condition-transition-unavailable',ruleId:actionId,message:'Owned Swig and active turn required'}];
  if(actionId!==DOCKHAND_SWIG&&actionId!==WISP_FEED)return actionIssues(state,actionId,actorId);
  const g=geometry?.strike;
  const clock=g&&{encounterId:g.encounter.id,round:g.round};
  const issue=!actor||!g||!clock||g.turnOwnerId!==actorId?'Actor not on its turn':actionId===DOCKHAND_SWIG
   ?dockhandSwigIssue(actor,state,clock,g.tileMap,geometry):wispFeedIssue(actor,state,clock,g.tileMap);
  return issue?[{code:'condition-transition-unavailable',ruleId:actionId,message:issue}]:[];
 },conditionTransitionWeapon));
if(geometry?.strike){
 localEffects.register(reviewedOrdinaryHealing().contract.handler);
 localEffects.register(reviewedWornTimedModifier(geometry.strike).contract.handler);
 localEffects.register(createWornTimedGrantHandler(geometry.strike));
 localEffects.register(createAbilitySpendHandler(id=>registry.action(id),resourceSpendEligible,{encounterId:geometry.strike.encounter.id,round:geometry.strike.round},geometry.strike.turnOwnerId));
 for(const d of containmentActionDefinitions)localEffects.register(createContainmentActionHandler(d.id,geometry.strike));
 localEffects.register(createPackSeekHandler(geometry.strike,geometry));
 localEffects.register(createHideHandler(geometry.strike));
 localEffects.register(createOrdinaryAthleticsHandler(geometry.strike));
 localEffects.register(createOrdinaryTacticalHandler(geometry.strike));
 localEffects.register(createEnemyRetchHandler(geometry.strike));
 localEffects.register(createStrikeFollowupHandler(geometry.strike));
 localEffects.register(createPoisonToothHandler(geometry.strike));
 localEffects.register(createStealShadowHandler(geometry.strike));
 localEffects.register(createRadialFollowupHandler(geometry.strike));
 localEffects.register(createHeldTargetDamageHandler(geometry.strike));
 localEffects.register(createPairedActivityHandler(geometry.strike));
 localEffects.register(createBosunCommandHandler(geometry.strike));
 localEffects.register(createWeaponReadyHandler(id=>registry.action(id),reviewedReadinessWeapon,
  (state,actor,id,clock)=>id===GUARD_RELOAD?guardReloadIssue(actor,state,clock,geometry.strike!.tileMap):
   id===DOCKHAND_DRAW_BOTTLE?bottleDrawIssue(actor,state,clock,geometry.strike!.tileMap):
   id===REFILL_RESERVOIR?(npcRangedThreat(actor,state,geometry.strike!.tileMap)?'Interact reaction not migrated':reservoirRefillIssue(actor)):
    npcRangedThreat(actor,state,geometry.strike!.tileMap)?'Reload reaction not migrated':publishedReloadIssue(actor,id,clock,geometry.strike!.encounter),
  {encounterId:geometry.strike.encounter.id,round:geometry.strike.round},geometry.strike.turnOwnerId));
 localEffects.register(createHeftCrateHandler(geometry.strike));
 localEffects.register(createBattlefieldObjectStrikeHandler(geometry.strike));
 localEffects.register(createObjectItemHandler(geometry.strike));
 localEffects.register(createTeleportHandler(geometry.strike));
 localEffects.register(createInnateSelfSizeHandler(geometry.strike));
 localEffects.register(createJetHandler(geometry.strike));
 localEffects.register(createAreaFireExtinguishHandler(geometry.strike));
 localEffects.register(createWispGoDarkHandler(geometry.strike));
 localEffects.register(createSkillDefenseHandler(geometry.strike));
 localEffects.register(createInvigoratingMelodyHandler(geometry.strike));
 localEffects.register(createElementalAssaultHandler(geometry.strike));
 localEffects.register(createHowlingAspectHandler(geometry.strike));
 localEffects.register(createWarpedReflectionHandler(geometry.strike));
 localEffects.register(createOniFormHandler(geometry.strike));
 localEffects.register(createAncestryLightToggleHandler(geometry.strike));
 localEffects.register(createEmitDefensiveOdorHandler(geometry.strike));
 localEffects.register(createSuddenTerrorHandler(geometry.strike));
 localEffects.register(createTerrifyingCroakHandler(geometry.strike));
 localEffects.register(createPlayDeadHandler(geometry.strike));
 localEffects.register(createDecomposeHandler(geometry.strike));
 localEffects.register(createAskTheBonesHandler(geometry.strike));
 localEffects.register(createDanceOfTheMousedeerHandler(geometry.strike));
 registerBatchAncestryEffectHandlers(h=>localEffects.register(h),geometry.strike);
}
localEffects.register({
 type:'strike.resolve',
 validate:(state,invocation)=>{
   const a=invocation.action.context;
   const weaponId=a.facts['strike.weaponId'];
   const issues=!geometry?.strike||typeof weaponId!=='string'||a.targetIds.length!==1?['Strike geometry or weapon unavailable']:
     strikePilotIssues(state,a.actorId,a.targetIds[0],weaponId,rangedStart.strikeGeometry!,'ordinary',monkStrikeIds.includes(a.actionId)?monkStrikeCost(a.actionId):(a.actionId===VICIOUS_SWING||a.actionId===INTIMIDATING_STRIKE||a.actionId===LEECH_CLIP)?2:1,false,a.actionId);
   if(rootStrike(a.actionId)&&typeof weaponId==='string')issues.push(...rangedStart.issues(state,a.actorId,weaponId));
   if(a.facts['strike.invalidChoice']===true)issues.push('Invalid Strike choice');
   if(a.actionId===EXACTING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!exactingStrikeAvailable(actor)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Exacting Strike requires an acquired feat, prior attack and own turn');
   }
   if(a.actionId===VICIOUS_SWING){
     const actor=actorFor(state,a.actorId);
     if(!actor||!viciousSwingAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Vicious Swing requires an acquired feat, melee weapon and unused Flourish on own turn');
   }
   if(a.actionId===INTIMIDATING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!intimidatingStrikeAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Intimidating Strike requires an acquired feat and melee weapon on own turn');
   }
   if(a.actionId===LEECH_CLIP){
     const actor=actorFor(state,a.actorId);
     if(!actor||!leechClipAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Leech-Clip requires an eligible Hobgoblin owner and melee flail weapon on own turn');
   }
   if(a.actionId===SNAGGING_STRIKE){
     const actor=actorFor(state,a.actorId),target=actorFor(state,a.targetIds[0]);
     if(!actor||!snaggingStrikeAvailable(actor,target)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Snagging Strike requires an acquired feat, free hand and target within hand reach on own turn');
   }
   if(a.actionId===HUNTERS_AIM){
     const actor=actorFor(state,a.actorId);
     if(!actor||!huntersAimAvailable(actor,a.targetIds[0],actor.weapons.find(w=>w.id===weaponId))||
       combatActionRestrictions(actor,{id:HUNTERS_AIM,traits:['concentrate','attack']}).length||hasCondition(actor,'Raging'))
       issues.push("Hunter's Aim requires the acquired feat, a ranged weapon and current prey; the actor must be able to concentrate and Strike");
   }
   return issues.map(message=>({code:'unsupported-strike',ruleId:a.actionId,message,source:invocation.action.definition.source}));
 },
 begin:(state,invocation,random)=>{
   const a=invocation.action.context;
   if(!geometry?.strike||!a.instance)throw Error('Strike geometry unavailable');
   return strikeWindows!.begin(state,invocation.action,{
     instance:a.instance,
     targetId:a.targetIds[0],
     weaponId:String(a.facts['strike.weaponId']),
     ...(typeof a.facts['strike.nonlethal']==='boolean'?{nonlethal:a.facts['strike.nonlethal']}:{}) ,
     ...(typeof a.facts['strike.damageTypeChoice']==='string'?{damageTypeChoice:a.facts['strike.damageTypeChoice']}:{}),
     ...(a.facts['strike.criticalChoice']!==undefined?{criticalChoice:a.facts['strike.criticalChoice']}:{}),
     ...(retreatStepChoice(a.facts['strike.retreatStep'])?{retreatStep:retreatStepChoice(a.facts['strike.retreatStep'])}:{}),
     ...(a.facts['strike.pressMove']!==undefined?{pressMove:a.facts['strike.pressMove']}:{}),
     ...(typeof a.facts['strike.sharedAllyId']==='string'?{sharedAllyId:a.facts['strike.sharedAllyId']}:{}),
     ...(typeof a.facts['strike.expendSlot']==='string'?{expendSlot:a.facts['strike.expendSlot']}:{})
   },random);
 },
 resume:(state,invocation,continuation,decision,random)=>{
   if(!strikeWindows)throw Error('Strike continuation geometry unavailable');
   return strikeWindows.resume(state,invocation.action,continuation,decision,random);
 },
});
// Every action uses one effect registry; geometry-dependent handlers retain
// their own preflight requirements.
const movementHandler=createBoardMovementHandler(geometry);
localEffects.register(createStanceEnterHandler(geometry?.strike?.turnOwnerId));
localEffects.register(movementHandler);
localEffects.register(createSwimTogetherHandler(geometry,mutate,registry.action('basic:swim')!,createBoardMovementHandler));
if(geometry?.strike)localEffects.register(createEnemyEscapeActivity(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createPartingShotHandler(geometry,mutate,movementHandler,registry.action(STEP)!));
localEffects.register(createManeuverFlurryHandler(geometry?.strike,mutate,id=>registry.action(id),()=>localEffects.ports(mutate)));
localEffects.register(createStrikeIntoManeuverHandler(geometry?.strike,mutate,id=>registry.action(id),()=>localEffects.ports(mutate)));
localEffects.register(createMoveActivityHandler(geometry,mutate,movementHandler,id=>registry.action(id),()=>localEffects.ports(mutate)));
localEffects.register(createRunningReloadHandler(geometry,mutate,movementHandler,{step:registry.action(STEP)!,stride:registry.action(STRIDE)!}));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,true));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,'authored'));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,'defensive'));
localEffects.register(createTrailStrideHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
 localEffects.register(createEngulfHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
 localEffects.register(createRushHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
 localEffects.register(createCreatureCloudHandler(geometry));
 localEffects.register(createDustFormHandler(geometry));
 localEffects.register(createLandingStrikeHandler(geometry,mutate));
localEffects.register(createScoutsChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createUnderhandedAssaultHandler(geometry,mutate,movementHandler,registry.action(SNEAK)!));
localEffects.register(createDiversionThenSneakHandler(geometry,mutate,movementHandler,registry.action(SNEAK)!));
localEffects.register(createFanFeintHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createWingBounceHandler(geometry,mutate,movementHandler,{leap:registry.action(LEAP)!,fly:registry.action(FLY)!}));
localEffects.register(createConsecutiveStrideHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,finalSurgeBinding));
const rush=geometry&&rushGeometry(geometry);
localEffects.register(createConsecutiveStrideHandler(rush,mutate,createBoardMovementHandler(rush),registry.action(STRIDE)!,wrigglingRushBinding(geometry),registry.action(SWIM)!));
localEffects.register(createRunUpJumpHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createAstralPounceHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createScamperHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createScamperHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,true));
localEffects.register(createPlaneSteppingDashHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createSustainTerrainHandler(geometry));
 localEffects.register(createDeathBlastHandler(geometry));
localEffects.register(createMoveThenActionHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!,id=>registry.action(id),()=>localEffects.ports(mutate),(actor,definition)=>doctorsVisitIds.includes(definition.id)&&!!ownedArchetypeGrant(actor,'doctorsVisitation')));
const effectPorts=localEffects.ports(mutate);
const start=withInnateCastStart(geometry,mutate,(state,action)=>geometry?.strike?(innateTeleportCast(state,action,geometry.strike)??landingCast(state,action,geometry)??innateSizeCast(state,action,geometry.strike)):undefined,rangedStart);
const riderOwner=geometry?.strike?.reviewedStrikeRiders;
const ports: ResolverPorts<Combatant[]> = {
  context: (state,d,r,_instance,phase)=>basicCombatContext(state,d,r,geometry,phase),
  contribute: (_state, _d, context, phase) => contributeActionTraits(context, phase),
  validate:(state,action)=>validateBasicAction(state,action,geometry),
  pay:(state,action)=>payBasicAction(state,action,geometry?.strike?.nowSeconds),
  mutate:(state,change)=>riderOwner?.ownsChange(change)?riderOwner.apply(state,change):mutate(state,change),
  ...(riderOwner?{settleLifecycle:riderOwner.settle}:{}),
  finalize:(initial,state,request,action)=>[
    ...planMidTurnStunSettlement(initial,state,geometry?.strike?.turnOwnerId,request,action.definition.source),
    ...planFirstActionExpiry(initial,state,request,action.definition.source,action.costs.filter(c=>c.resource==='actions').reduce((n,c)=>n+c.amount,0)),
    ...(openingMoveProfile(request.actionId)?[{id:request.id+':opening-spent',type:'action.spent',entityId:request.actorId,source:action.definition.source,data:{}}]:[])
  ],
  effectSupport:effectPorts.effectSupport,
  effectOutcomeSupport:effectPorts.effectOutcomeSupport,
  resolvePhased:effectPorts.resolvePhased,
  resumeResolution:effectPorts.resumeResolution,
  onStart:start.onStart,
  resumeStart:start.resumeStart,
  resolve: () => { throw Error('Registered effects are the only pilot executor'); },
};
return new ActionResolver(registry, ports, COMBAT_RULESET_VERSION);
}
