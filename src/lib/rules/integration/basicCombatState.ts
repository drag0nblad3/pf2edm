import {satisfyActionObligations} from './nativePrimitiveActionObligation';
import {markLanding,markMagic} from './conditionResponses';
import {isWarpedMove,spendWarpedStride} from '../combat/warpStep';
import {RIVER_BED,layRiverBed} from './riverBed';
import {giftPaying,spendGift} from './sustainedGifts';
import {VITALITY_RIDER} from './vitalityRiders';
import {NPC_POCKET_ROUND,npcPocketDraw} from './publishedNpcDoses';
import {RETRIEVE_ITEM} from './retrievalBelt';
import {applyTerrainConsumable} from './terrainConsumables';
import {TERRAIN_CONSUMABLE_EFFECT} from './terrainConsumableSources';
import {diversionThenSneakSource,ownsDiversionThenSneak} from './diversionThenSneak';
import {PICKUP_ITEM,RELEASE_ITEM,CONSUME_LOOSE_ITEM,DISCOVER_LOOSE_ITEM,applyLooseDiscovery,applyLooseItemChange} from './unattendedItems';
import {OBJECT_STRIKE_CHANGE,STRIKE_WALL_CHANGE,applyBattlefieldObjectStrikeChange,applyStrikeWallChange,LADDER_CHANGE,applyLadderChange} from './battlefieldObjectStrike';
import {settleItemInteractionVulnerabilities} from './heldItemVulnerability';
import {CREATURE_RESIZE,applyInnateSelfSizeChange} from './reviewedInnateSizeSpell';
import {PERSON_OF_INTEREST,personOfInterestReady} from './personOfInterest';
import {applyClearDebrisChange} from './clearDebris';
import {DEBRIS_CLEAR_CHANGE} from './battlefieldObjects';
import {applyNativeHideChange} from './combatHide';
import {POISON_TOOTH,POISON_TOOTH_EFFECT,applyPoisonToothChange} from './poisonTooth';
import {ANIMAL_SHIELD,animalShieldRecipient} from './animalShield';
import {AREA_FIRE_EXTINGUISH,applyAreaFireExtinguish} from './areaFireExtinguish';
import {STEAL_SHADOW,applyStealShadowChange} from './stealShadow';
import {MONK_POISON_RECOVERY,applyMonkPoisonRecovery} from './monkDefenseActions';
import {BUCK,applyBuck} from './buck';
import {placeSeparated} from './mountedCombat';
import {settleSplits} from './creatureSplit';
import {CREATURE_FORM_EFFECT,applyCreatureForm} from './creatureForms';
import {MOUNT_EFFECT,applyMount} from './mountAction';
import {ENTREAT_EFFECT,applyEntreatChange} from './entreatSpirit';
import {MASK_TRANSFORM_EFFECT,applyMaskTransformChange} from './maskFamiliarAction';
import {familiarAid,spendFamiliarAid} from './familiarAid';
import {FAMILIAR_UTILITY,applyUtility} from './minionCommand';
import {reconcileWaterbound} from './monsterWaterbound';
import {reconcileAquaticBreath} from './aquaticBreath';
import {extinguishSubmergedFire} from './persistentDamage';
import {waterSprintRank} from '../combat/waterSprint';
import {REFILL_RESERVOIR,reservoirWeapon,reservoirRefillIssue} from './strikeAffliction';
import {nativePrimitiveTimedModifier} from './nativePrimitiveTimedModifier';
import {wornModifierSource,wornUseOf,wornUseEligible,applyWornUseSpend,applyWornTimedGrant,WORN_TIMED_GRANT,WORN_USE_SPEND} from './wornUses';
import {TUNNEL_WALL} from './fighterStances';
import {tranceActions,bindTranceAction} from './spiritTrance';
import {repelSource} from './armedDefense';
import {ownsRecovery,recoveryFormula,applyRecoveryChange,ADMINISTER_AMBIENT,RECOVERY_CHECK,USE_INTERVAL} from './recoveryActions';
import {REVIVIFYING_MUTAGEN,MUTAGEN_END,ownsRevivifyingMutagen,revivifyingMutagenFormula,applyMutagenEnd} from './revivifyingMutagen';
import {CONSUME_THRALL} from './dailyOwnedResources';
import {actionIssues} from './basicCombatActionIssues';
export {shieldIssues,standIssues,parryIssues,twinParryIssues,conditionTransitionWeapon,actionIssues} from './basicCombatActionIssues';
import {conditionTransitionWeapon} from './basicCombatActionIssues';
import {isPrototypeConstruct,constructDebitAllowed,actsOnOwnerTurn} from './constructCompanion';
import {isConstructFirstAidChange,applyConstructFirstAidChange} from './constructFirstAid';
import {MEDIC,medicEligible,FOCUS_GRANT,applyFocusGrant,RESTORATIVE_FAMILIAR,restorativeEligible,MINION_ACTION_GRANT,applyMinionCommandChange,AUTONOMOUS_CONSTRUCT,INDEPENDENT_FAMILIAR} from './minionCommand';
import {SPIRIT_COMPANION_EFFECT,applySpiritCompanionChange} from './spiritCompanion';
import {EXPLODE} from './inventorInnovation';
import {explodeIssue} from './inventorExplode';
import {applyOverdriveChange,OVERDRIVE_EFFECT} from './inventorOverdriveAction';
import {applyCircleChange} from './animistCircle';
import {TORCH_CONTACT,applyTorchContact} from './innerFireContact';
import {RADIAL_FOLLOWUP,isRadialFollowup,applyRadialFollowup} from './radialStrikeFollowup';
import {settleActionStart} from './combatActionDebit';
import {openingMoveProfile,openingMoveReady} from './gunslingerOpeningMove';
import {FIRST_ACTION_EXPIRY,applyFirstActionExpiry} from '../effects/firstActionCondition';
import {INTERCEPT_CHANGE,INTERCEPT_CLEAR,applyInterceptChange} from './guardianIntercept';
import {GUARDIAN_TAUNT,guardianTauntReady} from './guardianTaunt';
import {EXPIRE_BOUND_DOSE,applyBoundDoseExpiration} from './ownedDoseActivity';
import {WEAPON_PARRY,reconcileWeaponParry} from '../traits/weaponParry';
import {applyWeaponParryChange} from './weaponParryAction';
import {assertRegenerationMutation} from './nativeRegenerationAuthority';
import {FORCED_STEP_EFFECT} from './bosunPike';
import {SOURCE_IMMUNITY_EFFECT,applySourceImmunity} from './combatSourceImmunity';
import {applySpecialMovementChange} from './specialMovementChecks';
import {applyBalanceFall,BALANCE_FALL} from './terrainBalance';
import {applyLegacyMovementPlacement} from '../combat/legacyBoardMovement';
import {applyAuraMet,AURA_MET} from './creatureSaveAuras';
import {SURMOUNT_CHANGE,applySurmount} from './forbiddenThoughtLock';
import {applySnareAction,applySprungSnare,SNARE_PLACE,SNARE_REMOVE,SNARE_SPRUNG} from './snares';
import {applyMovementEntryDamage} from './movementEntryConsequences';
import { applyMidTurnStunSettlement } from './combatTurnSettlement';
import { CONDITION_TRANSITION, applyConditionTransition, applyTargetConditionTransition } from './conditionTransitions';
import {EQUIPMENT_MODE_EFFECT} from './equipmentModeDefinitions';
import {applyEquipmentModeChange} from './equipmentModeEffects';
import { applyExploitChange, applyWandChange, applyChaliceChange } from './thaumaturgeActions';
import { duelingParryWeapon, twinParryWeapons } from '../../playerRules';
import { STANCE_ENTER_EFFECT, applyStanceEnterChange } from './classStanceActions';
import { applyAncestryActionChange, INVIGORATING_MELODY, ownsInvigoratingMelody, HOWLING_ASPECT, ownsHowlingAspect, WARPED_REFLECTION, ownsWarpedReflection, ONI_FORM, ownsOniForm } from './ancestryActions';
import { applyBatchAncestryActionChange } from './ancestryActionsBatch';
import {isActionBoundDetection,actionBreaksBoundDetection,breakBoundDetection} from '../combat/stealthDetection';
import type {PreparedAction} from '../core/actionResolver';
import type {GroundGeometry} from './groundMovement';
import {nativeRegenerationIssue,regenerationBasicActionSupported} from './nativeRegenerationAuthority';
import {isFreeStrikeFollowup} from './strikeFollowupDefinitions';
import {STRIKE} from './atomicStrike';
import { diagonalSteps } from '../combat/gridGeometry';
import {applyClearPathShove} from './gunslingerClearPath';
import {applyThoughtfulRecall} from './gunslingerThoughtfulReload';
import { applyEquipmentChange,applyCoveredHide } from './equipmentActions';
import {applyDrifterReload} from './reloadingStrike';
import {applyExemplarSparkChange} from './exemplarSpark';
import { ACTIVATE_DEFENSES, clockworkDefenseRecipient, reconcileClockworkPlates } from './clockworkSoldier';
import { applyBosunCommandChange } from './bosunCommand';
import { applyPackSeekChange } from './packAnimalSeek';
import {BURROW,applyBurrowChange} from './burrowMovement';
import {applyContainmentAction,SWALLOW_WHOLE,CUT_FREE} from './internalContainmentActions';
import {applyEnemyEscapeChange} from './enemyEscape';
import {applyEnemyRetchChange} from './enemyRetch';
import type {StrikeGeometry as RetchGeometry} from './atomicStrike';
import {HELD_TARGET_DAMAGE} from './heldDamageDefinitions';
import {applyHeldTargetDamage} from './monsterConstrict';
import { MONSTER_GRAB, reconcileReviewedMonsterHolds } from './monsterGrab';
import {STRIKE_FOLLOWUP} from './strikeFollowupDefinitions';
import {applyStrikeFollowup} from './strikeFollowup';
import {REPAIR_ITEM,applyCombatRepairChange} from './combatRepair';
import {REVIVAL_TREATMENT,applyResuscitateChange} from './nativeResuscitate';
import {POISON_TREATMENT,applyPoisonTreatmentChange} from './nativePoisonTreatment';
import {FIRST_AID_TREATMENT,applyFirstAidChange} from './nativeFirstAid';
import {CONDITION_TREATMENT,applyConditionTreatmentChange} from './nativeConditionTreatment';
import {MEDICINE_TREATMENT,applyBattleMedicineChange} from './nativeBattleMedicine';
import {RECOVER_PENALTY,applyPenaltyRecoveryChange} from './compiledPenaltyInteract';
import {CONDITION_INTERACT_EFFECT,applyConditionInteractChange} from './conditionInteractRecovery';
import {ORDINARY_ATHLETICS,applyOrdinaryAthleticsChange} from './ordinaryAthleticsActions';
import {ORDINARY_TACTICAL,applyOrdinaryTacticalChange} from './ordinaryTacticalActions';
import { WOLF_KNOCKDOWN } from './packAnimals';
import {JET_EFFECT,applyJetChange} from './grindylowJet';
import { TELEPORT_EFFECT, applyTeleportChange } from './astralBlink';
import { CRATE_TERRAIN_CHANGE } from './battlefieldObjects';
import { applyHeftCrateChange } from './dockhandHeftCrate';
import { OBJECT_TERRAIN_CHANGE,applyObjectItemChange } from './transformedObjectItems';
import { GUARD_RELOAD, reviewedGuardCrossbow, guardBoltIssue } from './guardWeapons';
import {publishedReloadWeapon,publishedReloadIssue} from './publishedReloadStock';
import { DOCKHAND_DRAW_BOTTLE, reviewedCarriedThrow, carriedThrowStockIssue } from './dockhandBottle';
import {isPublishedPhysicalThrowId} from './physicalWeaponModes';
import { WEAPON_READY_EFFECT, applyWeaponReadyChange } from './weaponReadiness';
import { nativePrimitiveHealing } from './nativePrimitiveHealing';
import { ABILITY_SPEND_EFFECT, applyAbilitySpendChange } from './abilityResources';
import { DOCKHAND_SWIG,DOCKHAND_SWIG_LOOSE, ownsSwig } from './dockhandSwig';
import { applyWispGoDarkChange, WISP_FEED, ownsFeed, hasReviewedWispGlow } from './wispAbilities';
import { afterWispMove } from './wispVisibility';
import type {RegenerationDamageAuthority} from './combatDamage';
import { applyStrikeChange } from './atomicStrike';
import {STRIKE_SPLASH,applyStrikeSplashChange} from './strikeSplashSettlement';
import {TRAIL_LAID,applyTrailLaid} from './trailStride';
import {ENGULFED,applyEngulfed} from './engulf';
import {RUSHED,applyRushed} from './rush';
import {MOVE_TRIP_CHANGE,applyMoveTrip} from './movementDepartureReactions';
import {FOLLOWUP_BLEED_CHANGE,applyFollowupBleed} from './followupBleed';
import {DUST_FORM,applyDustForm} from './dustForm';
import {LANDED,applyLanded} from './landingStrike';
import {applyCreatureCloud} from './creatureCloud';
import {WEAPON_STUCK,applyWeaponStuck} from './stuckWeapon';
import {SPELL_ANSWER,applySpellAnswer} from './spellAnswer';
import {CREATURE_CLOUD} from './temporaryBattlefieldTerrain';
import {AUTHORED_NPC_STOCK,applyAuthoredNpcStockChange} from './npcAttackStock';
import { canStandInFootprint } from '../../combatEngine';
import { updateCombatantsWithEnemyIntel } from '../../enemyIntel';
import { getPf2eDistanceFt3D } from '../../combatEngine';
import type { Combatant, GridTile } from '../../../types/pf2e';
import { hasCondition, isShieldBroken } from '../../combatEngine';
import type { RuleIssue, RuleSource, StateChange } from '../core/contracts';
import { combatActionRestrictions } from './combatConditionProjection';
import {SCUTTLE_STEP,applyScuttleChange} from './publishedScuttle';
import {NO_ESCAPE,applyNoEscapeChange} from './noEscape';
import {skillFreeActionAvailable} from '../combat/skillActionContributions';
import {ancestryFlight} from '../combat/ancestryFlight';
import {spendRoundUse} from './abilityResources';
import { getBasicCombatRegistry, FLY, KIP_UP, kipUpSource, DEVOTED_GUARDIAN, devotedGuardianReady, ANOINT_ALLY, anointAllyReady, RAISE_SHIELD, STAND, source, DUELING_PARRY, parrySource, TWIN_PARRY, twinParrySource, standSource } from './basicCombatRegistry';

// Pilot owns combatant state, not legacy windows, geometry or persistence.
export {initialCombatantSnapshot,updateLegacyCombatants,type CombatantSnapshot} from './basicCombatSnapshots';
const issue = (code: string, message: string): RuleIssue => ({ code, ruleId: RAISE_SHIELD, message, source });
import {actorFor} from './basicCombatPayment';
export {actorFor,payment,validateBasicAction,payBasicAction} from './basicCombatPayment';

import {reconcileCombatMutation} from './combatMutationReconciliation';
export {reconcileCombatMutation} from './combatMutationReconciliation';
export function mutate(state: Readonly<Combatant[]>, change: StateChange,regeneration?:RegenerationDamageAuthority,geometry?:RetchGeometry,tiles:Map<string,GridTile>|undefined=geometry?.tileMap,board:import('../../../types/pf2e').CombatEncounterData|undefined=geometry?.encounter): Combatant[] {
  const next=settleSplits(placeSeparated(state,reconcileCombatMutation(state,mutateRaw(state,change,regeneration,geometry,tiles,board),geometry?.nowSeconds),board,tiles).map(a=>reconcileWaterbound(a,tiles)),board,tiles);
  assertRegenerationMutation(state,next,change,regeneration);
  return next;
}
/** Reviewed source eligibility is independent of the ledger policy. */
export function reviewedReadinessWeapon(actor:Combatant,id:string){
 if(id===REFILL_RESERVOIR)return reservoirWeapon(actor);
 if(id===DOCKHAND_DRAW_BOTTLE){const w=reviewedCarriedThrow(actor);return w&&!isPublishedPhysicalThrowId(w.id)?w:undefined;}
 return id===GUARD_RELOAD?reviewedGuardCrossbow(actor):publishedReloadWeapon(actor,id);
}
import {TWISTING_TREE_REGRIP,twistingTreeRegripOwner} from './magusTwistingTree';
export function resourceSpendEligible(actor:Combatant,source:RuleSource):boolean{
 return source.id===diversionThenSneakSource.id?ownsDiversionThenSneak(actor):source.id===TWISTING_TREE_REGRIP?twistingTreeRegripOwner(actor):source.id===INVIGORATING_MELODY?ownsInvigoratingMelody(actor):source.id===HOWLING_ASPECT?ownsHowlingAspect(actor):source.id===WARPED_REFLECTION?ownsWarpedReflection(actor):source.id===ONI_FORM?ownsOniForm(actor):source.id===DOCKHAND_SWIG?ownsSwig(actor):
   source.id===WISP_FEED&&ownsFeed(actor)&&hasReviewedWispGlow(actor);
}
// Reuse the compiler's native healing port, not a second dice/HP implementation.
// Built on first use: this module and the port import each other.
let ordinaryHealing:ReturnType<typeof nativePrimitiveHealing>|undefined;
export const reviewedOrdinaryHealing=()=>ordinaryHealing??=nativePrimitiveHealing(id=>getBasicCombatRegistry().action(id),
 (
   state,
   origin,
   recipient,
   source
 )=>wornUseOf(source.id)?wornUseEligible(state,origin,recipient,wornUseOf(source.id)!):source.id===MEDIC?medicEligible(state,origin,recipient):source.id===RESTORATIVE_FAMILIAR?restorativeEligible(state,origin,recipient):origin===recipient&&state.some(a=>a.id===origin&&
   (source.id===ADMINISTER_AMBIENT?ownsRecovery(a):source.id===REVIVIFYING_MUTAGEN?ownsRevivifyingMutagen(a):source.id===WISP_FEED&&resourceSpendEligible(a,source))),
 undefined,undefined,(state,origin,_recipient,source,formula)=>source.id===MEDIC?state.find(a=>a.id===origin)!.medicRank+'d8':
 source.id===RESTORATIVE_FAMILIAR?state.find(a=>a.id===origin)!.restorativeFamiliarDice+'d8':source.id===ADMINISTER_AMBIENT?
   recoveryFormula(state.find(c=>c.id===origin)!):source.id===REVIVIFYING_MUTAGEN?revivifyingMutagenFormula(state.find(c=>c.id===origin)!):formula);
import {applyFanFeintChange,FAN_FEINT_CHANGE} from './fanDancerFeint';
import {applyScoutFeintChange,SCOUT_FEINT_CHANGE} from './scoutsCharge';
export function reviewedWornTimedModifier(g:RetchGeometry){
 return nativePrimitiveTimedModifier(id=>getBasicCombatRegistry().action(id),(state,origin,recipient,source)=>!!wornUseOf(source.id)&&wornUseEligible(state,origin,recipient,wornUseOf(source.id)!,g),{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,...(g.nowSeconds===undefined?{}:{nowSeconds:g.nowSeconds})},false,wornModifierSource);
}
function mutateRaw(state: Readonly<Combatant[]>, change: StateChange,regeneration?:RegenerationDamageAuthority,geometry?:RetchGeometry,tiles:Map<string,GridTile>|undefined=geometry?.tileMap,board:import('../../../types/pf2e').CombatEncounterData|undefined=geometry?.encounter): Combatant[] {
  if(change.type===AREA_FIRE_EXTINGUISH)return applyAreaFireExtinguish(state,change,geometry);
  if(change.type===WORN_USE_SPEND)return applyWornUseSpend(state,change,geometry);
  if(change.type===WORN_TIMED_GRANT)return applyWornTimedGrant(state,change,geometry);
  if(change.type==='primitive.native-timed-modifier'){
   if(!geometry)throw Error('Missing worn modifier clock');
   return reviewedWornTimedModifier(geometry).mutate([...state],change);
  }
  if(change.type===MONK_POISON_RECOVERY)return applyMonkPoisonRecovery(state,change,geometry);
  if(change.type===FAN_FEINT_CHANGE)return applyFanFeintChange(state,change,geometry);
  if(change.type===SCOUT_FEINT_CHANGE)return applyScoutFeintChange(state,change,geometry);
  if(change.type===INTERCEPT_CHANGE||change.type===INTERCEPT_CLEAR){if(!geometry)throw Error('Missing intercept geometry');return applyInterceptChange(state,change,geometry);}
  if(isConstructFirstAidChange(change))return applyConstructFirstAidChange(state,change,geometry);
  if(change.type===FAMILIAR_UTILITY)return applyUtility(state,change,geometry);
  if(change.type==='familiar.spend-aid'){
    const owner=actorFor(state,change.entityId);
    const aid=owner&&familiarAid(state,owner,change.data.skill as import('../../../types/pf2e').SkillKey);
    if(!aid||aid.aider.id!==change.data.aider||aid.ability.id!==change.data.ability)throw Error('Invalid familiar Aid');
    return spendFamiliarAid(state,aid.aider.id,aid.ability.id);
  }
  if(change.type===BUCK)return applyBuck(state,change);
  if(change.type===TERRAIN_CONSUMABLE_EFFECT)return applyTerrainConsumable(state,change,geometry);
  if(change.type===CREATURE_FORM_EFFECT)return applyCreatureForm(state,change,geometry);
  if(change.type===MOUNT_EFFECT)return applyMount(state,change,geometry);
  if(change.type===MASK_TRANSFORM_EFFECT)return applyMaskTransformChange(state,change,geometry);
  if(change.type===FOCUS_GRANT)return applyFocusGrant(state,change,geometry?.turnOwnerId);
  if(change.type===MINION_ACTION_GRANT)return applyMinionCommandChange(state,change,geometry?.turnOwnerId);
  if(change.type===SPIRIT_COMPANION_EFFECT)return applySpiritCompanionChange(state,change,geometry?.turnOwnerId);
  if(change.type===ENTREAT_EFFECT)return applyEntreatChange(state,change,geometry);
  if(change.type===WEAPON_PARRY)return applyWeaponParryChange(state,change);
  if(change.type===SOURCE_IMMUNITY_EFFECT)return applySourceImmunity(state,change);
  if(change.type===USE_INTERVAL||change.type===RECOVERY_CHECK)return applyRecoveryChange(state,change,id=>getBasicCombatRegistry().action(id),geometry);
  if(change.type===MUTAGEN_END)return applyMutagenEnd(state,change);
  if(change.type===reviewedOrdinaryHealing().contract.handler.type){
    if(wornUseOf(change.source.id)&&(!geometry||!wornUseEligible(state,String(change.data.originId),change.entityId,wornUseOf(change.source.id)!,geometry)))throw Error('Worn healing target unavailable');
    const healed=reviewedOrdinaryHealing().mutate([...state],change);
    if(change.source.id===MEDIC){
      if(geometry?.turnOwnerId!==change.entityId)throw Error('Medic requires the master’s turn');
      return healed.map(c=>c.id===change.entityId?{...c,daily:{...c.daily,familiarMedicUsed:true}}:c);
    }
    if(change.source.id!==RESTORATIVE_FAMILIAR)return healed;
    if(geometry?.turnOwnerId!==change.entityId)throw Error('Restorative Familiar requires the master’s turn');
    return healed.map(c=>c.id===change.entityId?{...c,daily:{...c.daily,restorativeFamiliarUsed:true}}:c);
  }
  if(change.type===POISON_TOOTH_EFFECT)return applyPoisonToothChange(state,change,geometry);
  if(change.type===ABILITY_SPEND_EFFECT)return applyAbilitySpendChange(state,change,id=>getBasicCombatRegistry().action(id),resourceSpendEligible);
  if (!actorFor(state, change.entityId)) throw Error('Missing mutation entity');
  if(change.type===EQUIPMENT_MODE_EFFECT)return applyEquipmentModeChange(state,change,id=>getBasicCombatRegistry().action(id));
  if(change.type==='combat.midturn-stun')return applyMidTurnStunSettlement(state,change);
  if(change.type===FIRST_ACTION_EXPIRY)return applyFirstActionExpiry(state,change);
  if(change.type===EXPIRE_BOUND_DOSE)return applyBoundDoseExpiration(state,change);
  if(change.type==='stealth.hide')return applyNativeHideChange(state,change,geometry);
  if(change.type===DISCOVER_LOOSE_ITEM){if(!board||!tiles)throw Error('Discovery requires battlefield authority');return applyLooseDiscovery(state,change,{encounter:board,tileMap:tiles});}
  if(change.type==='pack.seek')return applyPackSeekChange(state,change);
  if(change.type===BURROW)return applyBurrowChange(state,change,geometry&&{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry});
  if(change.type===SWALLOW_WHOLE||change.type===CUT_FREE)return applyContainmentAction(state,change,geometry);
  if(change.type==='enemy.escape')return applyEnemyEscapeChange(state,change,geometry?.nowSeconds,geometry);
  if(change.type==='enemy.retch')return applyEnemyRetchChange(state,change,geometry);
  if(change.type===HELD_TARGET_DAMAGE)return applyHeldTargetDamage(state,change,regeneration);
  if(change.type===TORCH_CONTACT)return applyTorchContact(state,change);
  if(change.type===STRIKE_FOLLOWUP)return applyStrikeFollowup(state,change,regeneration,geometry);
  if(change.type==='condition.cumulative-elapsed')return applyStealShadowChange(state,change,geometry);
  if(change.type===REVIVAL_TREATMENT)return applyResuscitateChange(state,change,geometry);
  if(change.type===POISON_TREATMENT)return applyPoisonTreatmentChange(state,change,geometry);
  if(change.type===FIRST_AID_TREATMENT)return applyFirstAidChange(state,change,geometry);
  if(change.type===CONDITION_TREATMENT)return applyConditionTreatmentChange(state,change,geometry);
  if(change.type===MEDICINE_TREATMENT)return applyBattleMedicineChange(state,change,geometry);
  if(change.type===REPAIR_ITEM)return applyCombatRepairChange(state,change,geometry as import('./atomicStrike').StrikeGeometry|undefined);
  if(change.type===RECOVER_PENALTY)return applyPenaltyRecoveryChange(state,change,geometry);
  if(change.type===CONDITION_INTERACT_EFFECT)return applyConditionInteractChange(state,change,geometry);
  if(change.type===ORDINARY_ATHLETICS)return applyOrdinaryAthleticsChange(state,change,geometry as import('./atomicStrike').StrikeGeometry|undefined);
  if(change.type===ORDINARY_TACTICAL)return applyOrdinaryTacticalChange(state,change,geometry as import('./atomicStrike').StrikeGeometry|undefined);
  if(change.type===RADIAL_FOLLOWUP)return applyRadialFollowup(state,change,geometry);
  if(change.type===JET_EFFECT)return applyJetChange(state,change,geometry);
  if(change.type===CREATURE_RESIZE)return applyInnateSelfSizeChange(state,change,geometry);
  if(change.type===TELEPORT_EFFECT)return applyTeleportChange(state,change,geometry as import('./atomicStrike').StrikeGeometry|undefined);
  if(change.type==='wisp.dark')return applyWispGoDarkChange(state,change);
  if(change.type===OBJECT_STRIKE_CHANGE)return applyBattlefieldObjectStrikeChange(state,change,geometry);
  if(change.type===STRIKE_WALL_CHANGE)return applyStrikeWallChange(state,change,geometry);
  if(change.type===LADDER_CHANGE)return applyLadderChange(state,change,geometry);
  if(change.type===DEBRIS_CLEAR_CHANGE)return applyClearDebrisChange(state,change,board&&tiles?{encounter:board,tileMap:tiles,strike:geometry}:undefined);
 if(change.type===CRATE_TERRAIN_CHANGE||change.type==='dockhand.crate-damage')return applyHeftCrateChange(state,change);
  if(change.type===OBJECT_TERRAIN_CHANGE)return applyObjectItemChange(state,change);
  if(change.type===WEAPON_READY_EFFECT)return applyWeaponReadyChange(state,change,id=>getBasicCombatRegistry().action(id),reviewedReadinessWeapon,
    (actor,id,clock)=>id===GUARD_RELOAD?guardBoltIssue(actor,clock):id===DOCKHAND_DRAW_BOTTLE?carriedThrowStockIssue(actor,clock):id===REFILL_RESERVOIR?reservoirRefillIssue(actor):publishedReloadIssue(actor,id,clock));
  if(change.type.startsWith('bosun.command-'))return applyBosunCommandChange(state,change);
  if(change.type.startsWith('thaumaturge.wand-'))return applyWandChange(state,change,regeneration);
  if(change.type==='thaumaturge.chalice')return applyChaliceChange(state,change);
  if(change.type==='thaumaturge.exploit')return applyExploitChange(state,change);
  if(change.type.startsWith('ancestry.batch-'))return applyBatchAncestryActionChange(state,change,regeneration,geometry);
  if(change.type.startsWith('ancestry.'))return applyAncestryActionChange(state,change,regeneration,geometry);
   if(change.type==='detection.break-action')return state.map(c=>c.id===change.entityId?{...c,conditions:breakBoundDetection(c.conditions,c.id)}:c);
  if(change.type===CONDITION_TRANSITION&&change.data.targetId!==undefined)
    return applyTargetConditionTransition(state,change,id=>getBasicCombatRegistry().action(id),
      (s,id,origin,target)=>id===GUARDIAN_TAUNT?guardianTauntReady(actorFor(s,origin),actorFor(s,target),geometry?.tileMap):id===DEVOTED_GUARDIAN?devotedGuardianReady(actorFor(s,origin),actorFor(s,target)):id===ANOINT_ALLY?anointAllyReady(actorFor(s,origin),actorFor(s,target)):id===PERSON_OF_INTEREST?personOfInterestReady(s.filter(c=>c.id!==target),actorFor(s,origin),actorFor(s,target)):
       id===ANIMAL_SHIELD?animalShieldRecipient(s,origin,target,geometry):id===ACTIVATE_DEFENSES&&clockworkDefenseRecipient(s,origin,target),
      (actor,binding)=>binding==='held-shield-protection'&&actor.shield?actor.shield.name.trim().toLowerCase()==='tower shield'?2:1:undefined);
  if(change.type===OVERDRIVE_EFFECT)return applyOverdriveChange(state,change,geometry);
  if(change.type==='class.primary-apparition')return applyCircleChange(state,change);
  if(change.type==='exemplar.spark')return applyExemplarSparkChange(state,change,geometry);
  if(change.type==='equipment.drifter-reload')return applyDrifterReload(state,change);
  if(change.type==='equipment.clear-path-shove')return applyClearPathShove(state,change,geometry);
  if(change.type==='equipment.thoughtful-recall')return applyThoughtfulRecall(state,change,geometry);
  if(change.type==='equipment.covered-hide')return applyCoveredHide(state,change,geometry);
  if(change.type==='equipment.change'&&(change.data.actionId===PICKUP_ITEM||change.data.actionId===RELEASE_ITEM||change.data.actionId===CONSUME_LOOSE_ITEM)){if(!board||!tiles)throw Error('Unattended item requires battlefield authority');return state.map(a=>a.id===change.entityId?applyLooseItemChange(a,change,{encounter:board,tileMap:tiles},id=>getBasicCombatRegistry().action(id)):a);}
  if(change.type==='equipment.change'||change.type==='equipment.swap-flourish'||change.type==='equipment.cover'||change.type==='equipment.diversion'||change.type==='equipment.raconteur-demoralize'){let after=applyEquipmentChange(state,change);if(change.type==='equipment.change'&&(change.data.actionId==='basic:draw'||change.data.actionId===RETRIEVE_ITEM)&&change.data.kind==='item'&&state.some(a=>a.id===change.entityId&&npcPocketDraw(a,change.data.itemId))){if(!geometry)throw Error('Hidden Pockets requires round authority');after=after.map(a=>a.id===change.entityId?spendRoundUse(a,NPC_POCKET_ROUND,{encounterId:geometry.encounter.id,round:geometry.round}):a);}return geometry?settleItemInteractionVulnerabilities(state,after,change,geometry):after;}
  if(change.type===STRIKE_SPLASH){if(!geometry)throw Error('Missing splash geometry');return applyStrikeSplashChange(state,change,geometry);}
  if(change.type===AUTHORED_NPC_STOCK){if(!geometry)throw Error('Missing authored stock geometry');return applyAuthoredNpcStockChange(state,change,geometry);}
  if(change.type===FOLLOWUP_BLEED_CHANGE)return applyFollowupBleed(state,change);
  if(change.type==='combat.hostile-target-history'||change.type.startsWith('strike.')||change.type===FORCED_STEP_EFFECT||change.type===VITALITY_RIDER)return applyStrikeChange(state,change,regeneration,geometry?.encounter.id,geometry);
  if(change.type===SURMOUNT_CHANGE)return applySurmount(state,change,geometry&&{...geometry,regeneration});
  if(change.type===SNARE_PLACE||change.type===SNARE_REMOVE)return applySnareAction(state,change,geometry);
  if(change.type===SNARE_SPRUNG){if(!geometry)throw Error('Missing snare geometry');return applySprungSnare(state,change,{...geometry,regeneration});}
  if(change.type===AURA_MET){if(!geometry)throw Error('Missing aura geometry');return applyAuraMet(state,change,{...geometry,regeneration});}
  if(change.type===ENGULFED){if(!geometry||!board||!tiles)throw Error('Missing Engulf geometry');return applyEngulfed(state,change,{encounter:board,tileMap:tiles,strike:geometry});}
  if(change.type===RUSHED||change.type===CREATURE_CLOUD||change.type===LANDED||change.type===DUST_FORM){if(!geometry||!board||!tiles)throw Error('Missing geometry for a creature activity');return (change.type===RUSHED?applyRushed:change.type===LANDED?applyLanded:change.type===DUST_FORM?applyDustForm:applyCreatureCloud)(state,change,{encounter:board,tileMap:tiles,strike:geometry});}
  if(change.type===MOVE_TRIP_CHANGE)return applyMoveTrip(state,change);
  if(change.type===WEAPON_STUCK)return applyWeaponStuck(state,change);
  if(change.type===SPELL_ANSWER){if(!geometry)throw Error('Missing clock for an answer to a spell');return applySpellAnswer(state,change,geometry);}
  if(change.type===TRAIL_LAID){if(!geometry||!board||!tiles)throw Error('Missing trail geometry');return applyTrailLaid(state,change,{encounter:board,tileMap:tiles,strike:geometry});}
  if(change.type==='magic.nearby')return [...markMagic(state,change.entityId)];
  if(change.type==='movement.landing'){if(typeof change.data.drop!=='number'||change.data.drop<5)throw Error('Invalid landing receipt');return markLanding(state,change.entityId,change.data.drop);}
  if(change.type==='movement.entry-damage')return applyMovementEntryDamage(state,change,regeneration,tiles,board,geometry?.nowSeconds);
  if(change.type==='movement.reveal'||change.type==='movement.skill-result'||change.type==='movement.sneak'||change.type==='movement.landing-prone'||change.type==='movement.boost-spent')return applySpecialMovementChange(state,change,geometry?.nowSeconds);
  if(change.type===BALANCE_FALL)return applyBalanceFall(state,change,geometry?.nowSeconds);
  if(change.type===NO_ESCAPE){
    if(!board||!tiles)throw Error('Missing No Escape geometry');
    return applyNoEscapeChange(state,change,{encounter:board,tileMap:tiles,strike:geometry});
  }
  if(change.type===SCUTTLE_STEP){
    if(!board||!tiles)throw Error('Missing reaction Step geometry');
    return applyScuttleChange(state,change,{encounter:board,tileMap:tiles,strike:geometry});
  }
  if(change.type==='movement.extinguish-fire'||change.type==='movement.reconcile-breath'){
    if(!tiles)throw Error('Missing immersion geometry');
    return state.map(c=>c.id===change.entityId?reconcileAquaticBreath(extinguishSubmergedFire(c,tiles),tiles):c);
  }
  if(change.type===RIVER_BED)return layRiverBed(state,change,board);
  if(change.type==='ground.move'){
    const actor=actorFor(state,change.entityId)!;
    const {x,y,zFt}=change.data;
    if(typeof x!=='number'||typeof y!=='number'||typeof zFt!=='number')throw Error('Invalid movement delta');
    const jumpDiagonals=change.data.diagonalTranslations;
    const moved=applyLegacyMovementPlacement(
      [...state],
      actor,
      x,
      y,
      zFt,
      typeof jumpDiagonals==='number'?undefined:[actor.x+','+actor.y,x+','+y],
      board&&tiles?{encounter:board,tileMap:tiles}:undefined
    ).map(c=>c.id===actor.id?{...c,...(typeof jumpDiagonals==='number'?{diagonalStepsThisTurn:diagonalSteps(actor)+jumpDiagonals}:{}),conditions:afterWispMove(c,c.conditions)}:c).map(c=>c.id===actor.id&&!(change.data.mode==='stride'&&waterSprintRank(actor))?reconcileAquaticBreath(extinguishSubmergedFire(c,tiles),tiles):c);
    const settled=(geometry?.turnOwnerId===actor.id||!!actor.masterCombatantId&&geometry?.turnOwnerId===actor.masterCombatantId)?moved.map(c=>c.id===actor.id?satisfyActionObligations(c,change.data.mode):c):moved;
    if(actor.side!=='enemy')return settled;
    const distance=getPf2eDistanceFt3D(Number(change.data.originX??actor.x),Number(change.data.originY??actor.y),Number(change.data.originZ??actor.zFt),x,y,zFt);
    return updateCombatantsWithEnemyIntel(settled,actor.id,intel=>({...intel,observedSpeedFt:Math.max(intel.observedSpeedFt??0,distance)}));
  }
  return state.map(c => {
    if(c.chargeStrike&&change.type==='action.spent'&&c.id===change.entityId&&change.source.id!=='basic:strike')c={...c,chargeStrike:undefined};
    if(change.type==='action.spent'&&c.lastRideFt&&(c.mountedOnId===change.entityId||c.id===change.entityId&&change.source.id!=='basic:strike'))c={...c,lastRideFt:0};
    if (c.id !== change.entityId) return c;
    switch (change.type) {
      case 'actions.set': {
        const amount = change.data.remaining;
        if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0 || amount > c.actionsRemaining) throw Error('Invalid action debit');
        return { ...c, actionsRemaining: amount };
      }
      case 'action.spent': {
        const burst=change.source.id===FLY&&ancestryFlight(c);
        if(burst){
          if(!geometry)throw Error('Missing flight clock');
          c=spendRoundUse(c,burst.key,{encounterId:geometry.encounter.id,round:geometry.round});
        }
        if(change.data.warped===true){
          if(!isWarpedMove(c,change.source.id))throw Error('Warped Stride already spent');
          c=spendWarpedStride(c);
        }
        if(typeof change.data.gift==='string'){
          if(giftPaying(c,change.source.id)!==change.data.gift)throw Error('Free action already used');
          c=spendGift(c,change.data.gift,change.source.id);
        }
        return {
          ...settleActionStart(c,change.data.paid===true,
            change.source.id===POISON_TOOTH||change.source.id===WOLF_KNOCKDOWN||change.source.id===MONSTER_GRAB||change.source.id===STEAL_SHADOW||isRadialFollowup(change.source.id)),
          tandemBonusAction: change.data.tandem === true ? false : c.tandemBonusAction,
          quickenedAction:change.data.quickened===true?false:c.quickenedAction
        };
      }
      case STANCE_ENTER_EFFECT: return applyStanceEnterChange(c,change);
      case CONDITION_TRANSITION: {
        const actionId=change.data.actionId;
        if(typeof actionId!=='string'||(actionId===DOCKHAND_SWIG||actionId===DOCKHAND_SWIG_LOOSE||actionId===WISP_FEED
          ?!resourceSpendEligible(c,change.source):actionIssues(state,actionId,c.id).length>0))
          throw Error('Condition transition owner unavailable');
        const next=bindTranceAction(applyConditionTransition(c,change,id=>getBasicCombatRegistry().action(id),conditionTransitionWeapon),actionId,change.id);
        // Preserve the existing immediate-action eligibility for Devoted Guardian.
        if(actionId===TUNNEL_WALL)return {...next,lastRaiseShieldAction:true,conditions:[...next.conditions,
          {name:'Tunnel Wall',sourceId:TUNNEL_WALL,applicationId:change.id,expiresOnId:c.id,expiresAt:'start',durationRounds:1}]};
        return actionId===RAISE_SHIELD?{...next,lastRaiseShieldAction:true}:next;
      }
      default: throw Error('Unsupported pilot mutation ' + change.type);
    }
  });
}
