import type {DamageSacrifice} from './protectorsSacrifice';
import {spendConstantStrikeHit} from '../imports/creatureConstants';
import {ATTACK_RESPONSE_CAST,applyAttackResponseChange} from './attackResponseSpells';
import {CANCEL_MISFORTUNE_CHANGE,consumeMisfortuneCancellation} from './nativePrimitiveNextAttackFortune';
import {TAIL_TOXIN_READY} from './ancestryActionIds';
import {DELIVERY_DEBIT,DELIVERY_SAVE,applyDeliveredSpellDebit,applyWeaponDeliveredSave} from './weaponDeliveredSave';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {CAPTURE_MAGIC,amplifyCapturedMagic} from './magusFollowups';
import {COUNTERSPELL_CHANGE,applyCounterspellChange} from './counterspell';
import {COUNTER_ELEMENT_CHANGE,applyCounterElement} from './classFeatsL4Kineticist';
import {IMPLEMENT_SWAP_CHANGE,RING_BELL_CHANGE,applyImplementSwap,applyRingBell} from './implementAdept';
import {projectAdjacentSwap} from './delegatedTacticMovement';
import {ownsNonCoreMartialFeat,NONCORE_MARTIAL_FEAT_SPECS,OBSERVED_TARGET_CHANGE,applyHostileTargetHistory,observationalAssessmentBonus} from './classFeatsL4NonCoreMartial';
import {spendCombatReaction as spendSwapReaction} from './combatReactionDebit';
import {useForgedWeapon} from './flashforge';
import {LIVING_NEXUS} from './skillFeatIds';
import {drainOverflow} from './livingNexus';
import {usedByAttackRoll} from '../combat/attackMisfortune';
import {spendWeaponInfusions} from '../combat/weaponInfusions';
import {noteCast} from './recentCasts';
import {brokenAt,markBrokenShield,markStoppedBlow,settleArmedMiss} from './conditionResponses';
import {strikeVariant} from './strikeVariants';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {spendFlankingIllusion} from '../combat/defensiveGeometry';
import {STRIKE_MARK_SPENT,spendStrikeMarks} from './strikeTargetMarks';
import {hasStoredReaction,spendStoredReaction} from './sustainedGifts';
import {WOUNDED_RAGE_CHANGE,applyWoundedRage} from './rage';
import {JINXED_ATTACK,applyJinxedAttack} from './jinxedAttack';
import {STRIKE_MISFIRE,applyMisfire,applyBackup} from './weaponMisfire';
import {CRACK_SHOT} from '../combat/loadedShot';
import {CROP_WARD} from './cropProtection';
import {DRIVE_BACK_SHOVE,applyDriveBack} from './driveBack';
import {ATTACK_AID,applyAttackAid} from './attackAid';
import {spendEsotericWarden} from './priorityClassDefenses';
import {spendNextAttackHelp} from '../combat/nextAttack';
import {applyVitalityRider,VITALITY_RIDER} from './vitalityRiders';
import {planCastResources} from './spellCastResources';
import {settleEquipmentHp} from '../resolution/equipmentDurability';
import {CHAMPION_REACTION_CHANGE,applyChampionReactionChange} from './championStrikeReaction';
import {recordSharedStratagem} from './feintAttackEffects';
import {STRATEGIC_ASSESSMENT_CHANGE,applyStrategicAssessment} from './strategicAssessment';
import {HELD_ITEM_VULNERABILITY_DAMAGE,applyHeldItemAttackChange} from './heldItemVulnerability';
import {settleContainmentDamageRupture,syncContainmentPositions} from './internalContainment';
import type {ResistanceIgnore} from '../resolution/damage';
import {corrosiveShieldResult,corrosiveShieldDice,ownsCorrosiveShieldEffect} from './propertyRuneRiders';
import {prepareAutomaticShieldBlock} from './automaticShieldBlock';
import {strikeDamageInput} from './strikeDamageInput';
import {UNEXPECTED_SHIFT_PAYMENT,applyUnexpectedShiftPayment,payResilientChassis} from './ancestryDamageReactions';
import {SPEAKERS_PRIVILEGE,applySpeakerPrivilegeChange} from './speakerPrivilege';
import {AFFIXED_WEAPON_ACTIVATION,applyAffixedWeaponActivation} from './affixedWeaponActivation';
import {INNER_FIRE_CONTACT,applyInnerFireStrike} from './innerFireContact';
import {TIGER_PUSH,applyTigerPush} from './tigerSlashPush';
import {STRIKE_HIT_PUSH,applyHitPush} from './strikeHitPush';
import {CRITICAL_PUSH,CRITICAL_AXE,applyCriticalFollowupChange,HIT_SAVE_RIDER,applyHitSaveRider} from './criticalSpecializationFollowups';
import {PRESS_MOVE,applyPressMoveChange} from './strikePressMovement';
import {pressDown} from './forcedDescent';
import {AGGRESSIVE_BLOCK,applyAggressiveBlock} from './aggressiveBlock';
import {MONK_SKILL_PRELUDE,applyMonkPrelude} from './monkSkillPrelude';
import {grantStumblingOpening,consumeStumblingOpening} from './stumblingStance';
import {TRICKSTERBANE_COUNTERACT,applyTricksterbaneChange} from './tricksterbaneCounteract';
import {FAN_BLOCK_PAYMENT,applySweepingFanBlockPayment} from './sweepingFanBlock';
import {EXPLOIT_BLUNDER_STEP,applyExploitBlunderStep} from './exploitBlunder';
import {FINISHER_SPENT,FINISHER_AFTERMATH,RETREAT_STEP,applyFinisherSpent,applyFinisherAftermath,applyRetreatStep} from './swashbucklerFinishers';
import {AMPED_GUIDANCE_PAYMENT,applyAmpedGuidancePayment} from './ampedGuidance';
import {GUARDIANS_DEFLECTION_PAYMENT,applyGuardiansDeflectionPayment} from './guardiansDeflection';
import {SCARS_OF_STEEL_PAYMENT,applyScarsOfSteelPayment} from './scarsOfSteel';
import {INTERPOSE_PAYMENT,applyInterposePayment} from './interpose';
import {ENTRY_DEFENSE_PAYMENT,ENTRY_DEFENSE_STEP,applyEntryDefensePayment,applyEntryDefenseStep} from './entryDefenseReactions';
import {markCleave,markDeed,markRolledStrike} from './conditionResponses';
import {madeAsReactiveStrike} from './legacyReactiveStrike';
import {spendStrikeStudy} from '../combat/levelSixClassFeats';
import {markHostileAct,PUBLISHED_REACTION_PAYMENT,applyPublishedReaction} from './publishedReactions';
import {payReactiveDismissal} from './eidolonActions';
import {L4_DEFENSIVE_REACTION_PAYMENT,applyL4DefensiveReactionPayment} from './l4DefensiveReactions';
import {DEFLECT_PROJECTILE_PAYMENT,applyDeflectProjectilePayment} from './deflectProjectile';
import {FLASHY_DODGE_PAYMENT,FLASHY_DODGE_PANACHE,EXTRAVAGANT_PARRY_PANACHE,applyFlashyDodgePayment,applyFlashyDodgePanache,applyExtravagantParryPanache} from './swashbucklerReactions';
import {consumeCriticalCooperation} from '../imports/archetypeGrants';
import {spendStrikeReaction} from './extraReactions';
import {settleMetalContact} from './metalJunctionContact';
import {VESSEL_DEFENSE,applyVesselDefense} from './vesselDefenses';
import {SPIRIT_SHIELD_DAMAGE,applySpiritShieldDamage} from './spiritShieldRetaliation';
import {WEAPON_STUCK,applyWeaponStuck} from './stuckWeapon';
import {CONTACT_SAVE,CRITICAL_RECOIL,CRITICAL_VULNERABILITY,applyContactSave,applyCriticalRecoil,applyCriticalVulnerability} from './criticalRecoil';
import {STRIKE_CONTACT_RETALIATION,applyStrikeContactRetaliation} from './strikeContactRetaliation';
import {applySubmergedAirLoss} from './aquaticBreath';
import {payLifelink} from './damageReactionEligibility';
import {ELBOW_BREAKER_SETTLE,applyElbowBreakerSettlement} from './wrestlerElbowBreaker';
import {SUPLEX_SETTLE,applySuplexSettlement} from './wrestlerSuplex';
import {DEATH_PLACEMENT_CHANGE,applyDeathPlacementChange} from './ownedDeathReaction';
import {YOURE_NEXT_CHANGE,applyYoureNextChange} from './youreNext';
import {RAPID_RESPONSE_CHANGE,applyRapidResponseChange} from './rapidResponse';
import {CLEVER_GAMBIT_CHANGE,applyCleverGambitChange} from './cleverGambit';
import {consumeArmedDefense} from './armedDefense';
import {PLAYER_AMMUNITION_CHANGE,applyPlayerAmmunitionChange} from './playerAmmunition';
import {STRIKE_CRITICAL_RECHARGE,applyPublishedCriticalRecharge} from './publishedCriticalRecharge';
import {applyCrashReverberation} from './exemplarCrash';
import {CRASH_AGAINST_ME} from '../imports/scopedClassRules';
import {applyHostileConditionExpiry,HOSTILE_CONDITION_EXPIRY} from './hostileConditionExpiry';
import {applyAttackWardSave,ATTACK_WARD_SAVE} from './attackWard';
import type {StrikeGeometry} from './atomicStrike';
import {settleTauntedHostileAction,applyGuardianRedirectChange,settlePaidTaunt,TAUNT,tauntMode} from './guardianActions';
import {consumeSuccessfulStrikeRiders} from '../imports/strikeDamageRiders';
import {POISON_SPENT,spendAppliedPoison} from './injuryPoison';
import {STRIKE_AFFLICTION,applyStrikeAfflictionChange,RESERVOIR_SPEND,applyReservoirSpend} from './strikeAffliction';
import {STRIKE_AMMUNITION,applyStrikeAmmunition} from './strikeAmmunition';
import {STRIKE_SAVE_RIDER,applyStrikeSaveRiderChange} from './strikeSaveRider';
import {SPINNING_STAFF_DEBIT,applySpinningStaffDebit} from './magusSpinningStaff';
import {INNER_UPHEAVAL_DEBIT,applyInnerUpheavalDebit} from './monkInnerUpheaval';
import {PAIRED_RECHARGE,applyPairedRecharge} from './pairedActivityRecharge';
import {planPreparedAid,settlePreparedAid} from './preparedAid';
import {applyPhaseFamiliarReactionChange} from './witchHexEffects';
import {REACTION_SPELL_CAST,applyReactionSpellChange,strikeSpellGround} from './reactionSpells';
import type {ReactionResistance} from './combatDamageInput';
import {SACRIFICE_PAYMENT,applySacrificePayment} from './protectorsSacrifice';
import {DELIBERATE_DEATH_PAYMENT,applyDeliberateDeath} from './deliberateDeath';
import {consumeMagicShieldBlock} from './magicShieldBlock';
import {SOURCE_IMMUNITY_EFFECT,applySourceImmunity} from './combatSourceImmunity';
import type {Combatant,DamagePacket,DamageComponent,ConditionInstance,TurnWeaponAttempt} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {validateStrikePhysicalDefenseReceipt} from './strikePhysicalDefense';
import type {BoneArmorPlan} from './ruggedTravel';
import {spendGuardianRestrictedReaction} from './guardianReactionTime';
import {hasActionGrant} from '../imports/actionGrants';
import {WORN_REACTION_SPEND,applyWornReactionSpend} from './wornUses';
import {spendCombatReaction} from './combatReactionDebit';
import {ownedStrikeFocusReroll} from '../imports/archetypeGrants';
import {consumeWhispersOfWeakness} from '../../oracleClass';
import {recordSwordAndPistol,consumeFeintAttackEffects,consumeOverextendingFeint} from './feintAttackEffects';
import {FORCED_STEP_EFFECT,applyPikeForcedStep} from './bosunPike';
import {spendGuardBolt} from './guardWeapons';
import {spendPublishedReloadRound} from './publishedReloadStock';
import {publishedPhysicalThrowBinding,spendPhysicalThrow} from './physicalWeaponModes';
import {isStandaloneThrownId} from './standaloneThrownProfiles';
import {spendCarriedThrow,SCAVENGER_DAGGER_ID,ORC_JAVELIN_ID,DOCKHAND_BOTTLE_ID} from './dockhandBottle';
import {isReviewedWispShock} from './wispAbilities';
import {revealWispShock} from './wispVisibility';
import {consumeMonsterHunterReward} from './monsterHunter';
import {recordWeaponAttempt,weaponTurnId} from './weaponHistory';
import {attackRetaliationModifiers,consumeAttackRetaliation} from './monsterDamageHistory';
import {hasCondition,isShieldBroken,removeCondition} from '../../combatEngine';
import {consumeGuidance} from '../../playerRules';
import {liveThrallSnapshot,settleThrallDestruction,storeThrallSnapshot} from './thrallLifecycle';
import {applyCombatHealing} from './combatHealing';
import {spendAbsoluteAction} from './timedActionCooldown';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {directRegenerationDamageAuthority,assertRegenerationMutation} from './nativeRegenerationAuthority';
import {mergeBound,deduceBaseTargetFromRoll,updateCombatantsWithEnemyIntel} from '../../enemyIntel';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {reconcileReachBoundConditions} from '../combat/conditionState';

/** Apply deterministic deltas emitted by the planner. No live dice or UI
 * calls here. Damage reuses the same post-reaction state transition. */
import {tauntOffGuard} from './guardianTaunt';
/** Disorienting Opening: a creature hit by a Reactive Strike is off-guard until the fighter's next turn. */
const DISORIENTING_OPENING='feats:j4zGMRiTi5t6guMF';

/** A hit brought a flying target down (strikeVariants fellsFt). */
export const STRIKE_FELLS='strike.fells';
export function shockArcDamageInput(targetId:string,amount:number,attackerId:string,resistanceIgnores:readonly ResistanceIgnore[]=[]):import('./combatDamageInput').CombatDamageInput{
 return {targetId,rawDamage:amount,damageType:'electricity',isCrit:false,extra:{packets:[{amount,type:'electricity'}],attackerId,magical:true,damageSource:{magical:true,...(resistanceIgnores.length?{resistanceIgnores}:{})}}};
}
export function applyStrikeChange(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority,encounterId?:string,geometry?:StrikeGeometry):Combatant[]{
 const next=reconcileReachBoundConditions(syncContainmentPositions(applyStrikeChangeUnchecked(state,change,regeneration,encounterId,geometry)));
 assertRegenerationMutation(state,next,change,regeneration);
 return next;
}
function applyStrikeChangeUnchecked(state:readonly Combatant[],change:StateChange,regeneration?:RegenerationDamageAuthority,encounterId?:string,geometry?:StrikeGeometry):Combatant[]{
 if(change.type===OBSERVED_TARGET_CHANGE)return applyHostileTargetHistory(state,change);
 if(change.type==='strike.target-swap'){
  const a=state.find(c=>c.id===change.entityId),allyId=change.data.allyId;
  if(!geometry||!a||!ownsNonCoreMartialFeat(a,'defensiveSwap')||change.source.id!==NONCORE_MARTIAL_FEAT_SPECS.defensiveSwap.id||typeof allyId!=='string'||change.data.originalId!==a.id&&change.data.originalId!==allyId)throw Error('Invalid target swap receipt');
  const projected=projectAdjacentSwap(state,a.id,allyId,geometry);
  if(!projected)throw Error('Invalid target swap placement');
  return projected.map(c=>c.id===a.id?spendSwapReaction(c,{id:change.source.id,traits:[]}):c);
 }
 if(change.type===HELD_ITEM_VULNERABILITY_DAMAGE){if(!geometry)throw Error('Missing held-item vulnerability geometry');return applyHeldItemAttackChange(state,change,geometry).state;}
 if(change.type===FAN_BLOCK_PAYMENT)return applySweepingFanBlockPayment(state,change);
 if(change.type===EXPLOIT_BLUNDER_STEP){if(!geometry)throw Error('Missing Exploit Blunder geometry');return applyExploitBlunderStep(state,change,geometry);}
 if(change.type===FINISHER_SPENT)return applyFinisherSpent(state,change);
 if(change.type===FINISHER_AFTERMATH)return applyFinisherAftermath(state,change);
 if(change.type===RETREAT_STEP){if(!geometry)throw Error('Missing Retreating Finisher geometry');return applyRetreatStep(state,change,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry});}
 if(change.type===FLASHY_DODGE_PAYMENT)return applyFlashyDodgePayment(state,change);
 if(change.type===AMPED_GUIDANCE_PAYMENT)return applyAmpedGuidancePayment(state,change);
 if(change.type===GUARDIANS_DEFLECTION_PAYMENT)return applyGuardiansDeflectionPayment(state,change);
 if(change.type===UNEXPECTED_SHIFT_PAYMENT)return applyUnexpectedShiftPayment(state,change);
 if(change.type===SCARS_OF_STEEL_PAYMENT)return applyScarsOfSteelPayment(state,change);
 if(change.type===INTERPOSE_PAYMENT)return applyInterposePayment(state,change);
 if(change.type===ENTRY_DEFENSE_PAYMENT)return applyEntryDefensePayment(state,change);
 if(change.type===ENTRY_DEFENSE_STEP){if(!geometry)throw Error('Missing AC reaction step geometry');return applyEntryDefenseStep(state,change,geometry);}
 if(change.type===L4_DEFENSIVE_REACTION_PAYMENT)return change.data.key==='reactiveDismissal'?payReactiveDismissal(state,change.entityId,geometry?.turnOwnerId):applyL4DefensiveReactionPayment(state,change);
 if(change.type==='strike.release-hold')return state.map(c=>c.id===change.data.targetId?{...c,conditions:c.conditions.filter(x=>!(['Grabbed','Restrained'].includes(x.name)&&x.sourceId===change.entityId))}:c);
 if(change.type==='strike.end-confusion')return state.map(c=>c.id===change.entityId?{...c,conditions:removeCondition(c.conditions,'Confused')}:c);
 if(change.type==='strike.lower-own-condition'){
  if(!state.some(c=>c.id===change.entityId&&c.conditions.some(k=>k.name===change.data.name&&(k.value??0)>0)))throw Error('Invalid condition reduction');
  return state.map(c=>c.id!==change.entityId?c:{...c,conditions:c.conditions.flatMap(k=>k.name!==change.data.name?[k]:(k.value??1)>1?[{...k,value:(k.value??1)-1}]:[])});
 }
 if(change.type===PUBLISHED_REACTION_PAYMENT)return applyPublishedReaction(state,change);
 if(change.type===DEFLECT_PROJECTILE_PAYMENT)return applyDeflectProjectilePayment(state,change);
 if(change.type===FLASHY_DODGE_PANACHE)return applyFlashyDodgePanache(state,change);
 if(change.type===EXTRAVAGANT_PARRY_PANACHE)return applyExtravagantParryPanache(state,change);
 if(change.type===ATTACK_RESPONSE_CAST){if(!geometry)throw Error('Missing attack response geometry');return applyAttackResponseChange(state,change,geometry);}
 if(change.type===CANCEL_MISFORTUNE_CHANGE)return consumeMisfortuneCancellation(state,change);
 if(change.type===AFFIXED_WEAPON_ACTIVATION){if(!geometry)throw Error('Missing affixed activation geometry');return applyAffixedWeaponActivation(state,change,geometry);}
 if(change.type===STRIKE_HIT_PUSH)return applyHitPush(state,change,geometry);
 if(change.type===TIGER_PUSH){if(!geometry)throw Error('Missing Tiger Slash geometry');return applyTigerPush(state,change,geometry);}
 if(change.type===AGGRESSIVE_BLOCK){if(!geometry)throw Error('Missing Aggressive Block geometry');return applyAggressiveBlock(state,change,geometry);}
 if(change.type===PRESS_MOVE){if(!geometry)throw Error('Missing press movement geometry');return applyPressMoveChange(state,change,geometry);}
 if(change.type===HIT_SAVE_RIDER){if(!geometry)throw Error('Missing hit-save geometry');return applyHitSaveRider(state,change,geometry);}
 if(change.type===CRITICAL_PUSH||change.type===CRITICAL_AXE){if(!geometry)throw Error('Missing critical specialization geometry');return applyCriticalFollowupChange(state,change,geometry);}
 if(change.type===MONK_SKILL_PRELUDE)return applyMonkPrelude(state,change);
 if(change.type===INNER_FIRE_CONTACT){if(!geometry)throw Error('Missing Inner Fire geometry');return applyInnerFireStrike(state,change,geometry);}
 if(change.type===VESSEL_DEFENSE){if(!geometry)throw Error('Missing vessel defense geometry');return applyVesselDefense(state,change,geometry);}
 if(change.type===SPIRIT_SHIELD_DAMAGE){if(!geometry)throw Error('Missing spirit shield geometry');return applySpiritShieldDamage(state,change,geometry);}
 if(change.type===WEAPON_STUCK)return applyWeaponStuck(state,change);
 if(change.type===CRITICAL_RECOIL)return applyCriticalRecoil(state,change);
 if(change.type===CRITICAL_VULNERABILITY)return applyCriticalVulnerability(state,change);
 if(change.type===CONTACT_SAVE)return applyContactSave(state,change);
 if(change.type===STRIKE_CONTACT_RETALIATION){if(!geometry)throw Error('Missing contact retaliation geometry');return applyStrikeContactRetaliation(state,change,geometry);}
 if(change.type===DEATH_PLACEMENT_CHANGE)return applyDeathPlacementChange(state,change,geometry);
 if(change.type===CLEVER_GAMBIT_CHANGE){if(!geometry)throw Error('Missing Clever Gambit geometry');return applyCleverGambitChange(state,change,geometry);}
 if(change.type===RAPID_RESPONSE_CHANGE){if(!geometry)throw Error('Missing Rapid Response geometry');return applyRapidResponseChange(state,change,geometry);}
 if(change.type===YOURE_NEXT_CHANGE){if(!geometry)throw Error("Missing You're Next geometry");return applyYoureNextChange(state,change,geometry.tileMap);}
 if(change.type===RESERVOIR_SPEND)return applyReservoirSpend(state,change);
 if(change.type===POISON_SPENT)return spendAppliedPoison(state,change);
 if(change.type===STRIKE_AFFLICTION)return applyStrikeAfflictionChange(state,change);
 if(change.type===STRIKE_AMMUNITION){if(!geometry)throw Error('Missing ammunition geometry');return applyStrikeAmmunition(state,change,geometry);}
 if(change.type===STRIKE_SAVE_RIDER)return applyStrikeSaveRiderChange(state,change);
 if(change.type===DELIVERY_DEBIT||change.type===DELIVERY_SAVE){if(!geometry)throw Error('Delivered spell geometry required');return change.type===DELIVERY_DEBIT?applyDeliveredSpellDebit(state,change,geometry):applyWeaponDeliveredSave(state,change,geometry);}
 if(change.type===SPINNING_STAFF_DEBIT)return applySpinningStaffDebit(state,change);
 if(change.type===INNER_UPHEAVAL_DEBIT)return applyInnerUpheavalDebit(state,change);
 if(change.type===PAIRED_RECHARGE)return applyPairedRecharge(state,change);
 if(change.type===STRIKE_CRITICAL_RECHARGE)return applyPublishedCriticalRecharge(state,change);
 const d=change.data;
 if(change.type===TRICKSTERBANE_COUNTERACT)return applyTricksterbaneChange(state,change,geometry);
 if(change.type===SOURCE_IMMUNITY_EFFECT)return applySourceImmunity(state,change);
 if(change.type===HOSTILE_CONDITION_EXPIRY)return applyHostileConditionExpiry(state,change);
 if(change.type===ATTACK_WARD_SAVE)return applyAttackWardSave(state,change);
 if(change.type===COUNTERSPELL_CHANGE)return applyCounterspellChange(state,change);
 if(change.type===COUNTER_ELEMENT_CHANGE)return applyCounterElement(state,change);
 if(change.type===IMPLEMENT_SWAP_CHANGE)return applyImplementSwap(state,change);
 if(change.type===RING_BELL_CHANGE)return applyRingBell(state,change);
 if(change.type===REACTION_SPELL_CAST)return applyReactionSpellChange(state,change,strikeSpellGround(geometry));
 if(change.type===DELIBERATE_DEATH_PAYMENT)return applyDeliberateDeath(state,change);
 if(change.type===SACRIFICE_PAYMENT)return applySacrificePayment(state,change);
 if(change.type==='strike.redirect-recipient')return change.source.id===SPEAKERS_PRIVILEGE?applySpeakerPrivilegeChange(state,change):applyGuardianRedirectChange(state,change,encounterId,geometry);
 if(change.type==='strike.taunt'){
   if(typeof d.targetId!=='string')throw Error('Missing Taunt hostile target');
   const next=settleTauntedHostileAction(state,change.entityId,[d.targetId],true,change.id);
   if(!next)throw Error('Invalid Taunt settlement');
   return next;
 }
 if(change.type==='strike.debit'){
   const debit=planCombatActionDebit(state,change.entityId,Number(d.cost),Number(d.map),d.kind==='strike'?'strike':'ordinary');
   if(!debit)throw Error('Strike debit unavailable');
   return applyCombatActionDebit(state,debit);
 }
 if(change.type==='strike.double-slice-record'){
   return state.map(c=>c.id===change.entityId?{...c,lastActionStrike:{targetId:String(d.targetId),weaponId:String(d.weaponId??'double-slice'),hit:d.bothHit===true,doubleSlice:{round:Number(d.round),bothHit:d.bothHit===true,maxDamageDice:Number(d.maxDamageDice)}}}:c);
 }
 if(change.type==='strike.resilient-chassis'){
    const actor=state.find(a=>a.id===change.entityId);
    if(!actor||change.source.id!=='basic:strike'||typeof d.amount!=='number'||Object.keys(d).length!==1)throw Error('Invalid Resilient Chassis payment');
    const amount=d.amount;
    return state.map(a=>a.id===actor.id?payResilientChassis(a,amount):a);
  }
  if(change.type==='strike.ferocity-choice'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||actor.orcFerocityChoice!==undefined||d.talisman!==undefined&&typeof d.talisman!=='string')throw Error('Invalid Ferocity choice');
   return state.map(c=>c.id===actor.id?{...c,orcFerocityChoice:typeof d.talisman==='string'?d.talisman:true}:c);
 }
 if(change.type==='strike.cringe-choice'){
   const actor=state.find(c=>c.id===change.entityId);
   const penalty=Number(d.penalty);
   if(!actor||!Number.isSafeInteger(penalty)||penalty!==Math.max(1,actor.level)+2||actor.cringePenaltyAmount!==undefined)throw Error('Invalid Cringe choice');
   return state.map(c=>c.id===actor.id?{...c,cringePenaltyAmount:penalty}:c);
 }
 if(change.type==='strike.cringe-clear'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor)throw Error('Missing Cringe actor');
   return state.map(c=>c.id===actor.id?{...c,cringePenaltyAmount:undefined}:c);
 }
 if(change.type==='strike.restricted-reaction'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a||d.actionId!=='reaction:shield-block'||!encounterId||d.encounterId!==encounterId||!hasActionGrant(a,'reaction:shield-block'))throw Error('Invalid restricted Shield Block debit');
   return state.map(c=>c.id===a.id?spendGuardianRestrictedReaction(c,{id:'reaction:shield-block',traits:[]},encounterId):c);
 }
 if(change.type==='strike.lifelink')return payLifelink(state,String(d.targetId),Number(d.amount),change.entityId);
 if(change.type===WORN_REACTION_SPEND)return applyWornReactionSpend(state,change);
 if(change.type==='strike.capture-magic'){
   const a=state.find(c=>c.id===change.entityId),origin=state.find(c=>c.id===d.originId);
   if(!a||!origin||change.source.id!==CAPTURE_MAGIC||!geometry||d.turnOwnerId!==geometry.turnOwnerId)throw Error('Invalid Capture Magic reaction');
   return state.map(c=>c.id===a.id?amplifyCapturedMagic(c,origin,geometry.turnOwnerId):c);
 }
 if(change.type==='strike.reaction'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a)throw Error('Reaction unavailable');
   if(d.stored===true){
    if(!hasStoredReaction(a,'reaction:reactive-strike'))throw Error('No stored reaction');
    return state.map(c=>c.id===a.id?spendStoredReaction(c):c);
   }
   if(d.weaponId!==undefined||d.encounterId!==undefined){
    if(change.source.id!=='basic:strike'||typeof d.weaponId!=='string'||typeof d.encounterId!=='string'||encounterId!==undefined&&d.encounterId!==encounterId||Object.keys(d).length!==2)throw Error('Invalid restricted Strike debit');
    return state.map(c=>c.id===a.id?spendStrikeReaction(c,d.weaponId as string,d.encounterId as string):c);
   }
   return state.map(c=>c.id===a.id?spendCombatReaction(c,{id:'strike',traits:['attack']}):c);
 }
 if(change.type===JINXED_ATTACK)return applyJinxedAttack(state,change,geometry?.turnOwnerId);
 if(change.type===STRIKE_MISFIRE)return applyMisfire(state,change,geometry);
 if(change.type===WOUNDED_RAGE_CHANGE)return applyWoundedRage(state,change,geometry?.nowSeconds);
 if(change.type==='strike.instant-backup')return applyBackup(state,change);
 if(change.type===CROP_WARD)return [...state];
 if(change.type===DRIVE_BACK_SHOVE)return applyDriveBack(state,change,geometry);
 if(change.type===ATTACK_AID)return applyAttackAid(state,change);
 if(change.type==='strike.spend-thralls'){
  const spent=settleThrallDestruction(liveThrallSnapshot(state),change.data.thrallIds as string[],String(change.data.encounterId));
  if(!spent||spent.destroyed.some(t=>t.ownerId!==change.entityId))throw Error('Thralls unavailable');
  // Flesh terrain is optional; this route declines it.
  return storeThrallSnapshot(spent);
 }
 if(change.type==='strike.drain-heal')return applyCombatHealing([...state],change.entityId,Number(change.data.amount),{magical:true}).state;
 if(change.type==='strike.minute-temporary-hp')return state.map(c=>c.id===change.entityId?grantCombatTemporaryHp(c,Number(d.amount),change.source.id,undefined,undefined,undefined,{kind:'turns',actorId:c.id,boundary:'start',remaining:10}):c);
 if(change.type==='strike.timed-use')return state.map(c=>c.id===change.entityId?{...c,daily:spendAbsoluteAction(c.daily,change.source.id,Number(change.data.nowSeconds),Number(change.data.seconds))}:c);
 if(change.type==='strike.turn-source-use'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a||a.turnSourceUses?.includes(change.source.id))throw Error('Already used this turn');
   return state.map(c=>c.id===a.id?{...(change.source.id===LIVING_NEXUS?drainOverflow(c):c),turnSourceUses:[...c.turnSourceUses??[],change.source.id]}:c);
 }
 if(change.type==='strike.recharge-spellstrike')return state.map(c=>c.id===change.entityId?{...c,spellstrikeSpent:false}:c);
 if(change.type==='strike.flourish'){
   const a=state.find(c=>c.id===change.entityId);
   if(!a||a.flourishUsed)throw Error('Flourish already used');
   return state.map(c=>c.id===a.id?{...c,flourishUsed:true}:c);
 }
 if(change.type==='strike.focus-reroll'){
   const actor=state.find(c=>c.id===change.entityId);
   const focus=actor&&typeof d.weaponId==='string'&&typeof d.spellId==='string'&&typeof d.eventId==='string'&&change.source.id==='basic:strike'?ownedStrikeFocusReroll(actor,d.weaponId,d.spellId):undefined;
   if(!actor||!focus)throw Error('Strike focus reroll unavailable');
   const paid=spendCombatReaction(actor,{id:focus.sourceId,traits:focus.spell.traits??['concentrate']});
   return noteCast(state.map(c=>c.id===actor.id?{...paid,focusPointsCurrent:(actor.focusPointsCurrent??0)-1}:c),actor.id);
 }
 if(change.type==='strike.hero'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||actor.side!=='pc'||actor.heroPoints<1)throw Error('Hero Point unavailable');
   return state.map(c=>c.id===actor.id?{...c,heroPoints:c.heroPoints-1}:c);
 }
 if(change.type==='strike.raiseShield'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor?.shield||actor.shieldHeld===false||isShieldBroken(actor.shield)||hasCondition(actor,'Shield Raised'))throw Error('Shield unavailable');
   return settleCombatConditionGrants(state,actor.id,[{name:'Shield Raised',durationRounds:1,expiresOnId:actor.id,expiresAt:'start'}],undefined,false,geometry?.nowSeconds);
 }
 if(change.type===PLAYER_AMMUNITION_CHANGE)return applyPlayerAmmunitionChange(state,change);
 if(change.type==='strike.carried-ammo'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||change.source.id!=='basic:strike'||Object.keys(d).length!==3||typeof d.weaponId!=='string'||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid carried ammunition expenditure');
   const next=spendPublishedReloadRound(actor,d.weaponId,{encounterId:d.encounterId,round:d.round});
   return state.map(c=>c.id===actor.id?next:c);
 }
 if(change.type==='strike.physical-throw'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||change.source.id!=='basic:strike'||Object.keys(d).length!==3||typeof d.weaponId!=='string'||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid physical thrown expenditure');
   const pair=publishedPhysicalThrowBinding(actor,d.weaponId);
   if(!pair||pair.thrownId!==d.weaponId)throw Error('Unbound physical thrown expenditure');
   const next=spendPhysicalThrow(actor,pair,{encounterId:d.encounterId,round:d.round});
   return state.map(c=>c.id===actor.id?next:c);
 }
 if(change.type==='strike.guard-bolt'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid Guard bolt expenditure');
   const next=spendGuardBolt(actor,{encounterId:d.encounterId,round:d.round});
   return state.map(c=>c.id===actor.id?next:c);
 }
 if(change.type==='strike.stock-throw'){
   const actor=state.find(c=>c.id===change.entityId);
   if(!actor||change.source.id!=='basic:strike'||Object.keys(d).length!==3||typeof d.weaponId!=='string'||!isStandaloneThrownId(d.weaponId)||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid carried throw receipt');
   const next=spendCarriedThrow(actor,{encounterId:d.encounterId,round:d.round},d.weaponId);
   return state.map(c=>c.id===actor.id?next:c);
 }
 if(change.type==='strike.bottle-throw'||change.type==='strike.javelin-throw'||change.type==='strike.dagger-throw'){
    const actor=state.find(c=>c.id===change.entityId);
    if(!actor||typeof d.encounterId!=='string'||typeof d.round!=='number')throw Error('Invalid Bottle throw');
    const next=spendCarriedThrow(actor,{encounterId:d.encounterId,round:d.round},change.type==='strike.dagger-throw'?SCAVENGER_DAGGER_ID:change.type==='strike.javelin-throw'?ORC_JAVELIN_ID:DOCKHAND_BOTTLE_ID);
    return state.map(c=>c.id===actor.id?next:c);
  }
  if(change.type===ELBOW_BREAKER_SETTLE)return applyElbowBreakerSettlement(state,change);
  if(change.type===SUPLEX_SETTLE)return applySuplexSettlement(state,change);
  if(change.type===CHAMPION_REACTION_CHANGE)return applyChampionReactionChange(state,change,geometry);
  if(change.type===STRATEGIC_ASSESSMENT_CHANGE)return applyStrategicAssessment([...state],change);
  if(change.type===VITALITY_RIDER)return applyVitalityRider(state,change,geometry?.nowSeconds);
  if(change.type==='strike.expend-slot'){
    const a=state.find(c=>c.id===change.entityId),paid=a&&typeof d.optionKey==='string'&&typeof d.rank==='number'?planCastResources(a,{actorId:a.id,optionKey:d.optionKey,rank:d.rank}):undefined;
    if(!paid?.ok||!paid.resources.spellcasters)throw Error('Spell slot unavailable');
    return state.map(c=>c.id===change.entityId?{...c,...paid.resources}:c);
  }
  if(change.type==='strike.shared-stratagem'){
    const targetId=d.targetId,investigatorId=d.investigatorId;
    if(typeof targetId!=='string'||typeof investigatorId!=='string')throw Error('Invalid Shared Stratagem receipt');
    return state.map(c=>c.id===change.entityId?recordSharedStratagem(c,targetId,investigatorId):c);
  }
  if(change.type==='strike.sword-and-pistol'){
    const {targetId,opening}=d;
    if(typeof targetId!=='string'||opening!=='next-melee'&&opening!=='next-ranged')throw Error('Invalid Sword and Pistol receipt');
    return state.map(c=>c.id===change.entityId?recordSwordAndPistol(c,targetId,opening):c);
  }
  if(change.type==='strike.consume'){
   return state.map(c=>c.id===change.entityId?{...consumeStumblingOpening(consumeFeintAttackEffects(c,String(d.targetId),d.ranged===false),String(d.targetId),c.weapons.find(w=>w.id===d.weaponId)),...(d.clearEnemyHit===true&&c.side==='enemy'?{lastStrikeHit:undefined}:{}),...(c.chargeStrike?{chargeStrike:undefined}:{}),...(c.lastRideFt?{lastRideFt:0}:{}),
     conditions:consumeWhispersOfWeakness(spendWeaponInfusions((c.weapons.some(w=>w.id===d.weaponId&&isReviewedWispShock(c,w))?revealWispShock(c,removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')):removeCondition(removeCondition(c.conditions,'Sure Strike'),'Aided').filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')),String(d.weaponId),c.weapons.find(w=>w.id===d.weaponId)).filter(k=>(k.name!==CRACK_SHOT||k.weaponId!==d.weaponId)&&!usedByAttackRoll(k)&&k.name!=='Misfortune Cancellation Active'&&!(k.name==='Reactive Attack Penalty'&&k.weaponId===d.weaponId&&k.value===1&&d.ranged===true)),String(d.targetId)),
     lastWeaponStrikeRound:typeof d.weaponStrikeRound==='number'?d.weaponStrikeRound:c.lastWeaponStrikeRound,
     devisedRoll:d.devised===true?null:c.devisedRoll,devisedTargetId:d.devised===true?undefined:c.devisedTargetId,aidBonus:undefined,
     weapons:c.weapons.map(w=>{if(w.id!==d.weaponId||d.reload!==true&&!w.bombMix)return w;const {bombMix:_fired,...rest}=w;return d.reload===true?{...rest,loaded:false}:rest;}),
   }:c);
 }
 if(change.type==='strike.attempt'){
   const actor=state.find(c=>c.id===change.entityId);
   const outcome=d.outcome;
   if(!actor||typeof d.turnId!=='string'||typeof d.weaponId!=='string'||typeof d.targetId!=='string'||(outcome!=='success'&&outcome!=='criticalSuccess'&&outcome!=='failure'&&outcome!=='criticalFailure'))throw Error('Invalid weapon attempt');
   const entry:TurnWeaponAttempt={id:change.id,turnId:d.turnId,weaponId:d.weaponId,targetId:d.targetId,outcome};
   return state.map(c=>c.id===actor.id?{...c,...(c.lastRideFt?{lastRideFt:0}:{}),weaponAttemptsThisTurn:recordWeaponAttempt(c,entry)}:c);
 }
 if(change.type==='strike.hit-temporary-hp'){
   const actor=state.find(c=>c.id===change.entityId),weapon=actor?.weapons.find(w=>w.id===d.weaponId),target=state.find(c=>c.id===d.targetId),variant=strikeVariant(change.source.id);
   if(!actor||!weapon||!target||!geometry||!variant?.hitDamageChoice||variant.issue(actor,target,weapon)||typeof d.instanceId!=='string'||
      Object.keys(d).length!==3||change.id!==d.instanceId+':strike.hit-temporary-hp'||
      !actor.weaponAttemptsThisTurn?.some(h=>h.id===d.instanceId+':strike.attempt'&&h.turnId===weaponTurnId(actor,geometry.turnOwnerId,geometry.round)&&h.weaponId===weapon.id&&h.targetId===target.id&&['success','criticalSuccess'].includes(h.outcome)))throw Error('Unbound Strike temporary HP grant');
   return state.map(c=>c.id===actor.id?grantCombatTemporaryHp(c,variant.hitDamageChoice!.temporaryHp(c),variant.source.id,undefined,undefined,c.id):c);
 }
 if(change.type==='strike.damage-roll-reward'){
   const actor=state.find(c=>c.id===change.entityId),w=actor?.weapons.find(w=>w.id===d.weaponId);
   const attemptId=change.id.replace(/:strike\.damage-roll-reward$/,':strike.attempt');
   if(!actor||!w||!geometry||change.source.id!=='basic:strike'||Object.keys(d).length!==3||typeof d.targetId!=='string'||
      typeof d.turnId!=='string'||d.turnId!==weaponTurnId(actor,geometry.turnOwnerId,geometry.round)||
      !change.id.endsWith(':strike.damage-roll-reward')||
      !actor.weaponAttemptsThisTurn?.some(h=>h.id===attemptId&&h.turnId===d.turnId&&h.weaponId===w.id&&h.targetId===d.targetId&&['success','criticalSuccess'].includes(h.outcome))||
      !attackRetaliationModifiers(actor,w,d.targetId).length)throw Error('Unbound weapon damage roll reward');
   return state.map(c=>c.id===actor.id?consumeAttackRetaliation(c,w.id,String(d.targetId)):c);
 }
 if(change.type==='strike.crash-reverberation'){
   if(change.source.id!==CRASH_AGAINST_ME||typeof d.targetId!=='string'||typeof d.weaponId!=='string')throw Error('Invalid Crash Against Me receipt');
   return applyCrashReverberation(state,change.entityId,d.targetId,d.weaponId);
 }
 if(change.type==='strike.check'){
   state=state.map(c=>c.id===change.entityId?useForgedWeapon(c,d.weaponId):c);
   if(typeof d.targetId==='string')state=markHostileAct(state,change.entityId,[d.targetId]);
   if(d.ranged!==true&&typeof d.targetId==='string')state=spendFlankingIllusion(state,d.targetId,change.entityId);
   const hitTarget=d.hit===true?state.find(c=>c.id===d.targetId):undefined;
   // Attacking again with the weapon that locks a creature down lets it go.
   if(state.some(c=>c.conditions.some(k=>k.staysWithin&&k.sourceId===change.entityId&&k.staysWithin.weaponId===d.weaponId)))
     state=state.map(c=>({...c,conditions:c.conditions.filter(k=>!(k.staysWithin&&k.sourceId===change.entityId&&k.staysWithin.weaponId===d.weaponId))}));
   let next=state.map(original=>{
     const strikeWeapon=original.id===change.entityId&&hitTarget?original.weapons.find(w=>w.id===d.weaponId):undefined;
     const spent=strikeWeapon&&geometry&&['success','criticalSuccess'].includes(String(d.degree))?spendConstantStrikeHit(original,strikeWeapon,{encounterId:geometry.encounter.id,round:geometry.round}):original;
     const c=original.id===change.entityId&&hitTarget?consumeSuccessfulStrikeRiders(spent,hitTarget,strikeWeapon):spent;
     if(c.id===change.entityId)return {...c,conditions:consumeMonsterHunterReward(removeCondition((c.side==='pc'?consumeGuidance(consumeCriticalCooperation(c,String(d.targetId))):c.conditions).filter(k=>k.name!==TAIL_TOXIN_READY&&!(k.name==='Weapon Venom'&&d.hit===true)||k.weaponId!==d.weaponId),'Taking Cover'),'Monster Hunter',String(d.targetId)),
       targetsAttackedThisTurn:d.ordinary===true?[...new Set([...(c.targetsAttackedThisTurn??[]),String(d.targetId)])]:c.targetsAttackedThisTurn,
       ...(c.side==='pc'&&d.ordinary===true?{lastActionStrike:{targetId:String(d.targetId),weaponId:String(d.weaponId),hit:d.hit===true,...(d.offGuard===true?{offGuard:true as const}:{})}}:{}),
       ...(c.side==='enemy'&&d.ordinary===true?{lastStrikeHit:d.hit===true?{targetId:String(d.targetId),weaponId:String(d.weaponId)}:undefined}:{})};
     if(c.id===d.targetId){const next=spendEsotericWarden(consumeOverextendingFeint(c,change.entityId),change.entityId,'ac');const conditions=d.ranged===true?next.conditions:next.conditions.filter(k=>!(k.consumeOnAttack&&k.vsId===change.entityId));return {...next,conditions:consumeMonsterHunterReward(conditions,'Monster Warden',change.entityId)};}
     return c;
   });
   const attacker=next.find(c=>c.id===change.entityId),target=next.find(c=>c.id===d.targetId);
   if(attacker&&target)next=settleArmedMiss(next,attacker.id,target.id,d.hit===false);
   if(attacker&&target)next=next.map(c=>c.id===attacker.id?spendStrikeStudy(c,target.id,attacker.weapons.find(w=>w.id===d.weaponId),d.hit===true&&d.offGuard===true):c);
   if(attacker&&target&&d.hit===true&&d.ordinary!==true&&madeAsReactiveStrike(change.id)&&ownsPublishedFeat(attacker,DISORIENTING_OPENING,['Class','Archetype']))
    next=settleCombatConditionGrants(next,target.id,[{name:'Off-Guard',durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'}],{sourceId:attacker.id,applicationId:DISORIENTING_OPENING+':'+attacker.id});
   if(attacker&&target)next=markRolledStrike(next,{attackerId:attacker.id,targetId:target.id,weaponId:String(d.weaponId),degree:String(d.degree),ranged:d.ranged===true});
   if(attacker&&target&&d.hit===true&&d.degree==='criticalSuccess'&&attacker.side!==target.side)next=markDeed(next,'crits',attacker.id,target.id,d.ranged===true);
   if(attacker&&target)next=next.map(c=>c.id===attacker.id?tauntOffGuard(c,[target]):c.id===target.id?grantStumblingOpening(c,attacker,attacker.weapons.find(w=>w.id===d.weaponId),d.hit===true):c);
   if(attacker?.side==='enemy')next=updateCombatantsWithEnemyIntel(next,attacker.id,intel=>({...intel,observedWeapons:[...new Set([...intel.observedWeapons,String(d.weaponName)])]}));
   if(target?.side==='enemy'){
     const incoming=deduceBaseTargetFromRoll(Number(d.nat),Number(d.total),d.degree as Parameters<typeof deduceBaseTargetFromRoll>[2],Number(d.ac)-target.ac);
     next=updateCombatantsWithEnemyIntel(next,target.id,intel=>({...intel,baseAc:mergeBound(intel.baseAc,incoming)}));
   }
   return d.hit===false&&(d.degree==='failure'||d.degree==='criticalFailure')&&typeof d.targetId==='string'&&typeof d.weaponId==='string'?applyCrashReverberation(next,change.entityId,d.targetId,d.weaponId):next;
 }
 if(change.type==='strike.prepared-aid'){
   if(typeof d.helpedId!=='string')throw Error('Invalid Aid recipient');
   let outcome,bravado;
   if(d.targetId!==undefined){
     const helped=state.find(c=>c.id===d.helpedId),target=state.find(c=>c.id===d.targetId);
     const natural=d.natural;
     if(!helped||!target||helped.side===target.side||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Invalid Aid evidence');
     const plan=planPreparedAid(state,helped,()=>natural);
     if(!plan||plan.aider.id!==change.entityId)throw Error('Invalid Aid source');
     outcome={degree:plan.degree,task:{targetId:target.id,action:'strike'}};
     bravado=plan.bravado?plan.degree:undefined;
   }
   const next=settlePreparedAid(state,d.helpedId,change.entityId,undefined,outcome,bravado);
   if(!next)throw Error('Prepared Aid unavailable');
   return next;
 }
 if(change.type==='strike.phase-familiar')return applyPhaseFamiliarReactionChange(state,change);
 if(change.type==='strike.magic-shield'){
   if(d.nowSeconds!==undefined&&typeof d.nowSeconds!=='number')throw Error('Invalid Shield cooldown receipt');
   const next=typeof d.hardness==='number'&&consumeMagicShieldBlock(state,change.entityId,d.hardness,typeof d.nowSeconds==='number'?d.nowSeconds:undefined);
   if(!next)throw Error('Magic Shield block unavailable');
   return next;
 }
 if(change.type==='strike.shield'){
   const t=state.find(c=>c.id===change.entityId),hp=Number(d.hp);
   if(!t?.shield||!Number.isSafeInteger(hp)||hp<0||hp>t.shield.currentHp)throw Error('Invalid shield delta');
   if(change.id.endsWith(':corrosive:shield')||d.dice!==undefined){
     const attacker=state.find(c=>c.id===d.attackerId),weapon=attacker?.weapons.find(w=>w.id===d.weaponId);
     if(!attacker||!weapon||!ownsCorrosiveShieldEffect(attacker,weapon)||!Array.isArray(d.dice)||t.shieldHeld===false)throw Error('Invalid corrosive shield source');
     const result=corrosiveShieldResult(t,d.dice as number[],corrosiveShieldDice(weapon));
     if(hp!==result.hp||d.broken!==result.broken)throw Error('Invalid corrosive shield durability result');
   }
   const struck={...t,shield:settleEquipmentHp(t.shield,hp)};
   const blocked=state.map(c=>c.id===t.id?t.shield!.currentHp>brokenAt(t.shield!)?markBrokenShield(struck):struck:c);
   return typeof d.stopped==='string'&&typeof d.stoppedFrom==='string'?markStoppedBlow(blocked,'blocks',t.id,d.stoppedFrom,d.stopped):blocked;
 }
 if(change.type==='strike.shock-arc'){
   const amount=Number(d.amount);
   if(!Number.isSafeInteger(amount)||amount<=0||typeof d.attackerId!=='string'||typeof d.turnOwnerId!=='string')throw Error('Invalid shock arc damage receipt');
   if(!Array.isArray(d.recoveryDice))throw Error('Missing shock arc recovery dice');
   const ignores=(d.resistanceIgnores??[]) as unknown as ResistanceIgnore[];
   const tape=[...d.recoveryDice];
   const result=applyCombatDamage([...state],shockArcDamageInput(change.entityId,amount,d.attackerId,ignores),d.turnOwnerId,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid shock arc recovery die');return n;},directRegenerationDamageAuthority(regeneration,change.entityId,false));
   if(tape.length)throw Error('Unused shock arc recovery die');
   return result.state;
 }
 if(change.type===STRIKE_FELLS){
   const felling=strikeVariant(change.source.id)?.fellsFt,a=state.find(c=>c.id===d.attackerId);
   if(!geometry||!felling||!a||typeof d.critical!=='boolean')throw Error('Invalid felling receipt');
   return pressDown(state,change.entityId,felling,geometry,d.critical?{name:'Grounded',sourceId:a.id,durationRounds:geometry.turnOwnerId===a.id?2:1,expiresOnId:a.id,expiresAt:'end'}:undefined);
 }
 if(change.type==='strike.followup-action'){
   const variant=typeof d.variantId==='string'?strikeVariant(d.variantId):undefined;
   const action=variant?.afterStrike,actor=state.find(c=>c.id===change.entityId),target=state.find(c=>c.id===d.targetId);
   if(!geometry||!variant||!action||!actor||!target||change.source.id!=='basic:strike'||!ownsPublishedFeat(actor,variant.source.id)||Object.keys(d).length!==2)throw Error('Invalid subordinate Strike action');
   // Taunt owns perception, range, class grant and replacement of the previous target.
   // A legal Strike can finish even if its subordinate action cannot affect the target.
   if(action.actionId===TAUNT&&tauntMode(action.mode))return settlePaidTaunt(state,actor.id,target.id,geometry.turnOwnerId,geometry,action.mode)??[...state];
   throw Error('Unsupported subordinate Strike action');
 }
 if(change.type==='strike.recall-offer'){
    const actor=state.find(c=>c.id===change.entityId),bonus=Number(d.bonus);
    if(!actor||!state.some(c=>c.id===d.targetId)||![0,2,4].includes(bonus)||bonus===4&&!observationalAssessmentBonus(actor,String(d.targetId)))throw Error('Invalid Recall Knowledge offer');
    return state.map(c=>c.id===change.entityId?{...c,combatAssessmentOffer:{id:change.id,targetId:String(d.targetId),bonus:Number(d.bonus)}}:c);
 }
  if(change.type==='strike.consume-draft-assist')return state.map(c=>c.id===change.entityId&&c.supportEffectKey==='draft_assist'?{...c,supportBenefitActive:false}:c);
  if(change.type==='strike.consume-defense')return state.map(c=>c.id===change.entityId?consumeArmedDefense(c,'magical-attack'):c);
  if(change.type==='strike.next-attack-spent'){
    const attacker=state.find(c=>c.id===d.actorId);
    if(!attacker||d.melee!==undefined&&typeof d.melee!=='boolean')throw Error('Invalid next attack receipt');
    return state.map(c=>c.id===change.entityId?spendNextAttackHelp(c,attacker,state,d.melee===true,attacker.weapons.find(w=>w.id===d.weaponId)):c);
  }
  if(change.type==='strike.condition'){
   const condition=d.condition as unknown as ConditionInstance;
   if(!condition?.name)throw Error('Missing critical condition');
   return settleCombatConditionGrants(state,change.entityId,[condition],undefined,false,geometry?.nowSeconds);
 }
 if(change.type===FORCED_STEP_EFFECT)return applyPikeForcedStep(state,change);
 if(change.type===STRIKE_MARK_SPENT)return state.map(c=>c.id===change.entityId?spendStrikeMarks(c,d.ids as string[]):c);
 if(change.type==='strike.hunter')return state.map(c=>c.id===change.entityId?{...c,hunterHitRound:Number(d.round),hunterHits:Number(d.hits)}:c);
 if(change.type==='strike.damage'){
   validateStrikePhysicalDefenseReceipt(state,String(d.attackerId),change.entityId,d.packets as unknown as DamagePacket[],d.damageSource as unknown as DamageSourceContext|undefined);
   const authority=directRegenerationDamageAuthority(regeneration,change.entityId,d.boneArmor!==undefined);
   if((d.regenerationBound===true)!==!!authority)throw Error('Strike regeneration receipt authority mismatch');
   const tape=[...(d.recoveryDice as readonly number[])];
   if(d.strikeWeaponId!==undefined){
    const attacker=state.find(c=>c.id===d.attackerId);
    if(typeof d.strikeWeaponId!=='string'||!attacker||attacker.weapons.filter(w=>w.id===d.strikeWeaponId).length!==1)throw Error('Invalid Strike weapon receipt');
    if(d.turnOwnerId===attacker.id||d.turnOwnerId===attacker.masterCombatantId){
     const attemptId=change.id.replace(/:strike\.damage$/,':strike.attempt');
     if(!attacker.weaponAttemptsThisTurn?.some(h=>h.id===attemptId&&h.weaponId===d.strikeWeaponId&&h.targetId===change.entityId&&['success','criticalSuccess'].includes(h.outcome)))throw Error('Strike damage weapon does not match its attempt');
    }
   }
   const input=strikeDamageInput({targetId:change.entityId,damageType:String(d.damageType),critical:d.critical===true,strikeWeaponId:typeof d.strikeWeaponId==='string'?d.strikeWeaponId:undefined,
     aquaticResistance:d.aquaticResistance===true,lifelinkOwnerId:typeof d.lifelinkOwnerId==='string'?d.lifelinkOwnerId:undefined,packets:d.packets as unknown as DamagePacket[],persistent:d.persistent as unknown as DamageComponent[],attackerId:String(d.attackerId),turnOwnerId:String(d.turnOwnerId),criticalAttack:d.criticalAttack===true,nonlethal:d.nonlethal===true,orcFerocity:d.orcFerocity===true||typeof d.orcFerocity==='string'&&d.orcFerocity?d.orcFerocity:undefined,boneArmor:d.boneArmor as unknown as BoneArmorPlan|undefined,damageSource:d.damageSource as unknown as DamageSourceContext|undefined,blockHardness:typeof d.blockHardness==='number'?d.blockHardness:undefined,magicShieldHardness:typeof d.magicShieldHardness==='number'?d.magicShieldHardness:undefined,phaseFamiliarResistance:typeof d.phaseFamiliarResistance==='number'?d.phaseFamiliarResistance:undefined,reactionResistance:typeof d.reactionResistance==='number'?d.reactionResistance:undefined,reactionResistances:d.reactionResistances as unknown as readonly ReactionResistance[]|undefined,reactionDamageIncrease:typeof d.reactionDamageIncrease==='number'?d.reactionDamageIncrease:undefined,sacrifice:d.sacrifice as unknown as DamageSacrifice|undefined},geometry?.nowSeconds,geometry?.tileMap);
   if(input.rawDamage!==Number(d.amount))throw Error('Strike damage receipt amount differs from its packets');
   const interception=prepareAutomaticShieldBlock(state,input,geometry);
   if((d.automaticShieldBlock===true)!==interception.applied)throw Error('Automatic Shield Block receipt authority mismatch');
   const result=applyCombatDamage(interception.state,interception.input,
     String(d.turnOwnerId),sides=>{const n=tape.shift();if(n===undefined||n<1||n>sides)throw Error('Invalid recovery die');return n;},authority);
   if(tape.length)throw Error('Unused recovery die');
   let settled=result.state;
   if(d.metalContactWeaponId!==undefined){
    if(!geometry||typeof d.metalContactWeaponId!=='string'||!change.id.endsWith(':strike.damage')||!Array.isArray(d.metalDice)||d.lifelinkOwnerId||d.sacrifice)throw Error('Invalid Metal contact receipt');
    const dice=[...d.metalDice] as number[];
    const metal=settleMetalContact(state,result,change.id.slice(0,-':strike.damage'.length),String(d.attackerId),change.entityId,d.metalContactWeaponId,geometry,sides=>{const n=dice.shift();if(n===undefined||!Number.isSafeInteger(n)||n<1||n>sides)throw Error('Invalid Metal contact recovery die');return n;});
    if(!metal||dice.length)throw Error('Unbound Metal contact receipt');
    settled=metal.result.state;
   }
   if(d.cleaves===true)settled=markCleave(state,settled,String(d.attackerId),change.entityId);
   settled=settleContainmentDamageRupture(state,settled,String(d.attackerId),change.entityId,result,geometry);
   return d.criticalAttack===true&&d.aquaticResistance===true?settled.map(a=>a.id===change.entityId?applySubmergedAirLoss(a,true,change.id,'critical-hit'):a):settled;
 }
 throw Error('Unknown Strike change '+change.type);
}
