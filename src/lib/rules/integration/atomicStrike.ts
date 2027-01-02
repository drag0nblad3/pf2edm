import {bestialProtection,packStrikeIssue} from './beastmasterFeats';
import {ownedAttackMapCandidates} from '../imports/ownedCheckRules';
import {attackResponseModifiers} from './attackResponseSpells';
import {alternatingStrikeOpening,cuttingHeavenSource} from './handwrapsRunes';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {saveResponsePossible} from './nativeSaveResponses';
import {IMPLEMENTS_INTERRUPTION,weaponAdeptMissDamage,withImplementSwap} from './implementAdept';
import {planHostileTargetHistory} from './classFeatsL4NonCoreMartial';
import {visualOriginVisible} from './visualAreaRecipients';
import {ampedGuidanceBonus,ampedGuidanceCasters} from './ampedGuidance';
import type {NumericModifier} from '../resolution/modifiers';
import {STRIKE_MARK_SPENT,strikeMarkId,strikeTargetMarks} from './strikeTargetMarks';
import {hasStoredReaction} from './sustainedGifts';
import {bombMixDamage} from '../combat/loadedShot';
import {misfireChange} from './weaponMisfire';
import {attackMisfortune} from '../combat/attackMisfortune';
import {jinxedAttackChange,jinxedAttackEvent} from './jinxedAttack';
import {fakeOutMark} from './attackAid';
import {driveBackPush,type DriveBack} from './driveBack';
import {CROSSBOW_TERROR,marksCrossbowHit} from './gunslingerReloadDemoralize';
import {activeClassStance,stanceCriticalConditions} from '../../earlyClassFeatures';
import {swordAndPistolOpening} from './feintAttackEffects';
import {nextAttackHelp,nextAttackModifiers} from '../combat/nextAttack';
import {isDispersedSwarm} from '../combat/eidolonTether';
import {ownedCriticalOn19} from '../imports/ownedStrikeRules';
import {weaponCriticalOn19} from './propertyRuneRiders';
import {attackRetaliationModifiers} from './monsterDamageHistory';
import {npcPocketGrip} from './publishedNpcDoses';
import {weaponHeld} from '../../playerEquipmentRules';
import {ownsSharedStratagem,sharedStratagemAlly} from './sharedStratagem';
import {settleVesselDefense} from './vesselDefenses';
import {settleSpiritShieldDamage} from './spiritShieldRetaliation';
import {planStrategicAssessment} from './strategicAssessment';
import {publishedRangedDamageContext} from './strikeTraitAdmission';
import {planPropertyRuneCriticalEffects,propertyRuneDamageSource,ownsCorrosiveShieldEffect} from './propertyRuneRiders';
import {weaponRuneGrants} from './propertyRuneCatalog';
import {DEFLECT_PROJECTILE_AC} from './deflectProjectile';
import {flashyDodgePanacheChange,extravagantParryPanacheChange} from './swashbucklerReactions';
import {VITALITY_RIDER,channelSmiteDamage,channelSmiteSlot} from './vitalityRiders';
import {strikeAttackCount,actionTraitSource,LONG_STRIKE,RESTORATIVE_STRIKE,restorativeAllies,strikeVariant,strikeVariantIssue,variantExtraReachFt,variantFixedRange,variantRangedWeapon,variantFlatCheckDC,variantIgnoresLesserCover,withActivatedDamage,withVariantDamage} from './strikeVariants';
import {bespellStrikeDamage} from './bespellStrikes';
import {afterCastStrike,longStrikeDamage} from './publishedStrikeSeries';
import {guildDuty} from './guildDuty';
import {empoweredStrikeDamage} from './afterHolyCast';
import {retaliationGrip} from './retaliatoryStrike';
import {MORTAL_VOW_SOURCE,mortalVowDamage,duelistDamage,slayerFollowUp} from './bespellStrikes';
import {weaponInfusionDamage} from '../combat/weaponInfusions';
import {divineInfusionDamage} from './spellshapeRiders';
import {preciseStrikeWeaponEligible} from '../../playerRules';
import {IMPALING_FINISHER,finisherIds,finisherIssue,finisherPrecisionDice,confidentFailureDice,confidentFailureDivisor,finisherSpentChange,planRetreatStep} from './swashbucklerFinishers';
import {extravagantParryBonus} from '../../playerRules';
import {heldItemAttackChange,applyHeldItemAttackChange} from './heldItemVulnerability';
import {internalStrikeIssue} from './internalContainment';
import {GORILLA_POUND,settleMonkPrelude} from './monkSkillPrelude';
import {monkStrikeIds,monkStrikeAvailable,monkStrikeExtraDice,monkStrikeDamageWeapon,WOLF_DRAG,TIGER_SLASH_PUSH} from './monkStrikeActions';
import {projectL4ClassWeapon} from './l4WeaponProjections';
import {stumblingSwingOffGuard} from './stumblingStance';
import {DUTIFUL_RETALIATION,dutifulRetaliationEligible} from './dutifulRetaliation';
import {getStrikeVisibilityState,scentReaches} from '../combat/visibility';
import {shootingStarIgnoresConcealment} from './magusShootingStar';
import {draftAssist} from '../combat/mountSupport';
import {settleCriticalWard} from './criticalWard';
import {extraStrikeReactionEligible,strikeReactionDebit} from './extraReactions';
import {submergedWaterFootprint,aquaticNonFireComponents} from '../combat/waterMovement';
import {classFeatMovementReactionDefense,certainStratagemDice} from '../combat/classFeatPassives';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {spiritCompanionBlessed} from './spiritCompanion';
import {armedDefenseModifiers} from './armedDefense';
import {PLAYER_AMMUNITION_CHANGE,ammunitionTracked,playerAmmunitionIssue,playerAmmunitionReceipt} from './playerAmmunition';
import {readyAmmunitionIssue} from './ammunitionActivation';
import { ammunitionStrikeDamage, readyAmmunition } from '../effects/compiledAmmunition';
import {coatingSparesTarget} from '../effects/compiledCoatings';
import { planStrikeAmmunition, settleStrikeAmmunition } from './strikeAmmunition';
import {commonerMobModifiers,elementalResonanceModifiers} from './lowLevelMonsterPassives';
import {springTrapActive} from './gunslingerInitiativeDeeds';
import {STRIKE_CRITICAL_RECHARGE,planPublishedCriticalRecharge} from './publishedCriticalRecharge';
import {verifiedMutagenWeapon} from './mutagenWeapons';
import {actsOnOwnerTurn} from './constructCompanion';
import {ownedEntityActorOnTurn} from './ownedEncounterEntities';
import {versatileStrikeDamageType} from '../traits/weaponProfile';
import {ownsRemorselessLash} from '../../ancestryCombatPassives';
import {guardianTauntContributions} from './guardianActions';
import {scopedIncomingAttackModifiers} from '../imports/scopedClassRules';
import {planStrikeAffliction} from './strikeAffliction';
import {poisonSpentChange} from './injuryPoison';
import {planStrikeSaveRider,ownedStrikeSaveRider} from './strikeSaveRider';
import {magicShieldHardnessFor} from './magicShieldBlock';
import {projectStrikeState} from './combatReadProjection';
import {combatEffectClock} from './reviewedAuraBoundary';
import type {ReviewedAuraAuthority} from './reviewedAuraEffects';
import {STAGGERING_FIRE,staggeringFireAvailable,staggeringFireCondition,staggeringFireSource} from './staggeringFire';
import {ELBOW_BREAKER,elbowBreakerAvailable,elbowBreakerSettlement} from './wrestlerElbowBreaker';
import {SUPLEX,suplexAvailable,suplexSettlement} from './wrestlerSuplex';
import {missileDeflectionReady} from './wornUses';
import {projectAffixedWeaponRunes} from './affixedWeaponActivation';
import {applyStrikeChange} from './strikeChanges';
export {applyStrikeChange} from './strikeChanges';
import {snapshotStrikeDamageContributions,projectStrikeBeforeRoll,type StrikeDamageContributions,type StrikeBeforeRollInput} from './strikeContributions';
import {projectEphemeralModifiers,type EphemeralModifierOccurrence} from './ephemeralModifiers';
import {strikeWeaponEffectIssue,strikeWeaponTraitIssue} from './strikeWeaponCapability';
import {attachedByHit} from './attachedYoung';
import {AUTHORED_NPC_STOCK,authoredNpcStockIssue,authoredNpcStockReceipt,applyAuthoredNpcStockChange} from './npcAttackStock';
import {strikeSplashContextIssue,strikeSplashProjection,settleStrikeSplash,type StrikeSplashFollowup} from './strikeSplashSettlement';
import {publishedCarriedStrikeIssue,publishedReloadBinding} from './publishedReloadStock';
import {combatReactionEligible} from './combatReactionDebit';
import {painFrenzyActive} from './krooth';
import {reactionWeaponAllowed} from './reactionStrikeWeapon';
import {championHitTargetEligible,blessedSwiftnessReactionDefense} from '../progression/champion';
import {phaseFamiliarCandidate} from './witchHexEffects';
import {isSedacthyJaws,reviewedSedacthyJaws} from './sedacthy';
import {meleeReachFt} from '../combat/sizeEffects';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow,guardBoltIssue,npcRangedThreat} from './guardWeapons';
import {isReviewedThrownWeaponId,reviewedCarriedThrow,carriedThrowStockIssue,carriedThrowReceipt} from './dockhandBottle';
import {strikeDamageSource,shadowStrikeLight} from './strikeDamageSource';
import {bindStrikePhysicalDefense,concussiveContextIssue} from './strikePhysicalDefense';
import {combatLightsForState} from './wispAbilities';
import {ownsCleave} from './conditionResponses';
import {bullseyeAimed,improvedPoisonWeapon,ricochets,spiritsInterfere,strikesByScent,studiedDamage} from '../combat/levelSixClassFeats';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {maneuverSizeRank} from '../combat/athleticsManeuvers';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {weaponTurnId,countsAsWeaponStrike,strikeDamageType} from './weaponHistory';
import {hasActionGrant} from '../imports/actionGrants';
import {nimbleDodgeBonus} from '../effects/compiledDefenses';
import {criticalSpecializationActive,criticalSpecializationSupported,planCriticalSpecialization} from './criticalSpecialization';
import {criticalChoice,planCriticalFollowup,type CriticalSpecializationChoice} from './criticalSpecializationFollowups';
import {planPressMove,pressMoveChoice,type PressMoveChoice} from './strikePressMovement';
import type {Combatant,WeaponAttack,DamagePacket,DamageComponent,ConditionInstance} from '../../../types/pf2e';
import type {ActionInstance,RuleContext,Json,RuleEvent,RuleSource,StateChange,RandomSource} from '../core/contracts';
import {getEffectiveAC,getEffectiveAttackBonus,getTargetVisibilityState,hasCondition} from '../../combatEngine';
import {isShieldBroken} from '../../combatEngine';
import {availableHands,canOfferReaction,devisedForStrike,investigatorWeapon,stratagemAttributeDelta,spiritRageGhostTouch,rangerPreyActive} from '../../playerRules';
import {strikeLethality} from '../combat/statistics';
import {validateStrike,rollStrikeCheck,type StrikeCheckContributions} from './strikeCheck';
import {FORCE_FLING,forceFlingWeapon,forceFlingRange,forceFlingMapCandidate,forceFlingDamageType,forceFlingPacket} from './magusForceFling';
import {planStrikeDamage} from './strikeDamage';
import {planBoneArmor,type BoneArmorPlan} from './ruggedTravel';
import {applyCombatDamage,type RegenerationDamageAuthority} from './combatDamage';
import {directRegenerationDamageAuthority,nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {mitigationEventFields} from '../combat/attackVfx';
import {groupDamage} from '../../damagePackets';
import {attackWardIssue,attackWardTurnId} from './attackWard';
import {dieRollerFromRandom,resolveFlatCheck,evaluateCheckDegree,applyDegreeAdjustments,type DegreeAdjustment} from '../resolution/checks';
import {findPreparedAider,planPreparedAid} from './preparedAid';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';

import {combatImmunityClock,sourceImmunityChange} from './combatSourceImmunity';
import {STRIKE} from './strikeFeatEligibility';
export {STRIKE} from './strikeFeatEligibility';

export const strikeSource:RuleSource={id:STRIKE,kind:'basic',name:'Strike'};
import type {ReviewedStrikeRiderAuthority} from './reviewedStrikeRiders';
export interface StrikeGeometry {
 encounter:Parameters<typeof getTargetVisibilityState>[2];
 tileMap:Parameters<typeof getTargetVisibilityState>[3];
 lightSources:Parameters<typeof getTargetVisibilityState>[4];
 darknessZones:Parameters<typeof getTargetVisibilityState>[5];
 round:number;turnOwnerId:string;
 /** Current round start time. */
 nowSeconds?:number;
 /** Independently validated aura inventory. */
 reviewedAuras?:ReviewedAuraAuthority;
 /** Ordinary legacy projection only, never with reviewed auras. */
 defensiveWindows?:boolean;
 outcomeWindows?:boolean;
 /** Only set by the ordinary Strike resolver that owns the pre-roll ranged trigger. */
 nativeRangedReactionWindow?:boolean;
 /** Only a bound subordinate ranged trigger may set this authority. */
 nativeSubordinateRangedReactionWindow?:boolean;
 /** Independent encounter authority, never stored in an action request. */
 regeneration?:RegenerationDamageAuthority;
 reviewedStrikeRiders?:ReviewedStrikeRiderAuthority;
 /** Reconstructed at dispatch from the immediately preceding completed native Strike. */
 immediateFollowupHit?:{actorId:string;targetId:string;weaponId:string;receiptId:string;damageDealt?:boolean};
 /** Trusted last native action's attack history, never supplied by action choices. */
 previousAttackEvidence?:import('./gunslingerClearPath').PreviousAttackEvidence;
 /** Previous completed root movement, derived from current snapshot receipt. */
 previousMovementEvidence?:import('./previousActionEvidence').PreviousMovementEvidence;
 /** Trusted subordinate projection only; never a board request option. */
 ownedEntityStrikeActorId?:string;
}
export {supportedStrikeTraits} from './strikeTraitAdmission';
export type StrikeMode='ordinary'|'reaction'|'subordinate';
export const hasReactiveShield=(actor:Combatant)=>hasActionGrant(actor,'reaction:reactive-shield');
/** An attempt leaves the target immune to the feat, hit or miss. */
const strikeImmunity=(instance:ActionInstance,targetId:string,geometry:StrikeGeometry):StateChange[]=>{
 const v=strikeVariant(instance.actionId);
 return v?.immunizes?[sourceImmunityChange(instance.id+':immunity',v.source,instance.actorId,targetId,combatImmunityClock(geometry))]:[];
};
/** Fail closed on unsupported Strike mechanics. */
export function strikePilotIssues(state:readonly Combatant[],actorId:string,targetId:string,weaponId:string,geometry:StrikeGeometry,mode:StrikeMode,cost:number,reactionPaid=false,actionId=STRIKE,individualDamageWindow=false):string[]{
 const regenerationIssue=nativeRegenerationIssue(state,geometry.encounter.id,geometry.regeneration);
 if(regenerationIssue)return [regenerationIssue];
 if(geometry.regeneration?.grants.length&&(geometry.reviewedAuras||geometry.reviewedStrikeRiders))return ['Regeneration Strike authority requires native damage settlement'];
 // Reaction and outcome windows share validated aura timing.
 if(geometry.reviewedAuras&&(mode!=='ordinary'&&mode!=='reaction'||actionId!==STRIKE))return ['Aura Strike requires an ordinary or reaction Strike'];
 try{combatEffectClock(state,geometry);}catch(e){return [e instanceof Error?e.message:String(e)];}
 if(mode==='reaction')state=withImplementSwap(state,actorId,weaponId);
 state=projectStrikeState(state,geometry.tileMap);
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),w=a?.weapons.find(w=>w.id===weaponId);
 if(!a||!t||!w||a.mergedFamiliar||t.mergedFamiliar||a.id===t.id||t.defeated||((a.side==='enemy')===(t.side==='enemy'))!==(strikeVariant(actionId)?.snapsAllyOut===true))return ['Invalid hostile target or weapon'];
 {const pack=mode==='ordinary'?packStrikeIssue(state,a,t.id,w):undefined;if(pack)return [pack];}
 if(isDispersedSwarm(a))return ['A dispersed swarm eidolon cannot make Strikes'];
 if(npcPocketGrip(a)&&!weaponHeld(a,w))return ['Draw the owned weapon before Striking'];
 {const interior=internalStrikeIssue(a,t,w);if(interior)return [interior];}
 {const ward=attackWardIssue(state,a.id,t.id,attackWardTurnId(geometry.round,geometry.turnOwnerId),true);if(ward)return [ward];}
 if(!verifiedMutagenWeapon(a,w))return ['Exact temporary mutagen Strike unavailable'];
 if(isReviewedThrownWeaponId(w.id)&&(mode!=='ordinary'||reviewedCarriedThrow(a)?.id!==w.id||reviewedCarriedThrow(a)?.loaded!==true||carriedThrowStockIssue(a,{encounterId:geometry.encounter.id,round:geometry.round},w.id)))return ['Held thrown weapon or carried stock unavailable'];
 if(w.id===GUARD_CROSSBOW_ID&&(mode!=='ordinary'||reviewedGuardCrossbow(a)?.loaded!==true||guardBoltIssue(a,{encounterId:geometry.encounter.id,round:geometry.round})))return ['Loaded Crossbow or carried bolt unavailable'];
 const reloadBinding=publishedReloadBinding(a,w.id),carriedIssue=publishedCarriedStrikeIssue(a,w,mode,actionId,geometry);
 if(carriedIssue)return [carriedIssue];
 {const ammo=playerAmmunitionIssue(a,w,ammunitionTracked(geometry.encounter))??readyAmmunitionIssue(state,a,t,w,mode,geometry.outcomeWindows===true);if(ammo)return [ammo];}
 if(isSedacthyJaws(w.id)&&!reviewedSedacthyJaws(a,w))return ['Exact Sedacthy Jaws source unavailable'];
 if(monkStrikeIds.includes(actionId)&&(mode!=='ordinary'||geometry.turnOwnerId!==a.id||!monkStrikeAvailable(a,w,actionId)))return ['Requires acquired Monk feat and eligible attack on own turn'];
 {const finisher=finisherIssue(a,t,w,actionId,mode,geometry.turnOwnerId);if(finisher)return [finisher];}
 if(w.onlyForAction&&w.onlyForAction!==actionId)return ['That attack belongs to another action'];
 if(strikeVariant(actionId)?.hitDamageChoice&&!geometry.outcomeWindows)return ['This Strike requires a post-hit choice window'];
 {const variant=strikeVariantIssue(actionId,a,t,w,mode,geometry.turnOwnerId,cost===0,combatImmunityClock(geometry));if(variant)return [variant];}
 {const rider=strikeVariant(actionId)?.hitSave?.(a,t);if(rider&&(!Number.isSafeInteger(a.classDC)||a.classDC!<=0||saveResponsePossible(t,{save:rider.save,traits:rider.traits,magical:false})))return ['Hit-save needs an unsupported response window or class DC'];if(rider?.traits.includes('manipulate')&&reactiveStrikeCandidates(a,a,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...a,...p},geometry.tileMap).blocked).length)return ['Hit-save needs a manipulation response window'];}
 if(actionId===STAGGERING_FIRE&&(mode!=='ordinary'||!staggeringFireAvailable(a,w)||geometry.turnOwnerId!==a.id))return ['Staggering Fire requires acquired Archer feat and ranged bow or crossbow on own turn'];
 if(actionId===ELBOW_BREAKER&&(mode!=='ordinary'||!elbowBreakerAvailable(a,t,w)||geometry.turnOwnerId!==a.id))return ['Elbow Breaker requires an owned feat, unarmed melee Strike, your held target and one supported enemy weapon'];
 if(actionId===SUPLEX&&(mode!=='ordinary'||!suplexAvailable(a,t,w)||geometry.turnOwnerId!==a.id))return ['Suplex requires an owned feat, unarmed melee Strike and your held target'];
 const retaliation=actionId===DUTIFUL_RETALIATION;
 if(retaliation&&(mode!=='reaction'||!dutifulRetaliationEligible(state,a,t,w,reactionPaid)))return ['Dutiful Retaliation unavailable'];
 if(actionId===FORCE_FLING&&(mode!=='subordinate'||geometry.turnOwnerId!==a.id||!forceFlingWeapon(a,w)||!forceFlingRange(
   a,
   t,
   geometry
 )||a.hasCritSpecialization||w.attackEffects?.length))return ['Force Fling requires a source-owned one-handed weapon, valid grip and target within 15 feet; specialized weapon riders require migration'];
 const legality=validateStrike(a,t,w,state,geometry.tileMap,cost,mode==='ordinary'&&actionId===STRIKE,retaliation?Math.max(0,creatureDistanceFt(a,t)):variantExtraReachFt(actionId,a,w),actionId===FORCE_FLING?15:undefined,geometry.nowSeconds,variantFixedRange(actionId));
 if(!legality.allowed)return [legality.reason];
 if(mode!=='reaction'&&!actsOnOwnerTurn(a,geometry.turnOwnerId)){
  const owner=state.find(c=>c.id===geometry.turnOwnerId);
  if(mode!=='subordinate'||actionId!==STRIKE||geometry.ownedEntityStrikeActorId!==a.id||!ownedEntityActorOnTurn(owner,a,owner?.thralls??[],geometry.encounter.id))return ['Not the acting turn'];
 }
 if(mode==='reaction'&&painFrenzyActive(a))return ['Pain Frenzy prevents reactions'];
 if(mode==='reaction'&&!reactionWeaponAllowed(a,w))return ['Reaction Strike limited to another attack'];
 if(mode==='reaction'&&!combatReactionEligible(a,{id:'strike',traits:['attack']},reactionPaid)&&!extraStrikeReactionEligible(a,w,geometry.encounter.id)&&!(hasStoredReaction(a,'reaction:reactive-strike')&&combatReactionEligible(a,{id:'strike',traits:['attack']},true)))return ['Reaction unavailable'];
 const publishedSave=ownedStrikeSaveRider(a,w);
 if(publishedSave&&mode!=='reaction'&&!planStrikeSaveRider(a,w,geometry))return ['Missing published Strike rider placement or clock'];
 if(w.attackEffects?.length&&publishedSave?.failurePenalty&&
   (!Number.isSafeInteger(geometry.nowSeconds)||geometry.nowSeconds!<0||!planStrikeSaveRider(a,w,geometry)))return ['Missing published penalty placement or clock'];
 const riderCovered=!!geometry.reviewedStrikeRiders&&mode==='ordinary'&&actionId===STRIKE&&!geometry.reviewedAuras&&!geometry.defensiveWindows&&!geometry.outcomeWindows&&geometry.reviewedStrikeRiders.supports(state,a,w,t);
 // A reaction still lands its blow when one of its riders has no rules here yet; losing the whole reaction would be worse.
 if(mode!=='reaction'&&(strikeWeaponEffectIssue(a,w,riderCovered||!!planStrikeAffliction(a,w,t,geometry,mode,actionId))||!criticalSpecializationSupported(a,w,t,getEffectiveAC(t,a,[...state],geometry.tileMap,{ranged:variantRangedWeapon(actionId,w).isRanged,strikeWeapon:w}).isOffGuard)))return ['On-hit or critical specialization not migrated'];
 if(variantRangedWeapon(actionId,w).isRanged&&!springTrapActive(
   a,
   geometry.turnOwnerId,
   geometry.round
 )&&(mode==='reaction'||!((geometry.nativeRangedReactionWindow&&mode==='ordinary'||geometry.nativeSubordinateRangedReactionWindow&&mode==='subordinate')&&(actionId===STRIKE||!!strikeVariant(actionId))))&&((w.id===GUARD_CROSSBOW_ID||isReviewedThrownWeaponId(w.id)||!!reloadBinding)?npcRangedThreat(a,state,geometry.tileMap):state.some(c=>(c.side==='enemy')!==(a.side==='enemy')&&hasActionGrant(c,'reaction:reactive-strike')&&canOfferReaction(c))))return ['Ranged reaction trigger not migrated'];
 {const traitIssue=strikeWeaponTraitIssue(a,w,geometry.encounter,true)??authoredNpcStockIssue(a,w,geometry,mode,actionId)??concussiveContextIssue(a,w,mode,actionId,geometry,individualDamageWindow)??strikeSplashContextIssue(state,a,t,w,geometry,mode,actionId);if(traitIssue)return [traitIssue];}
 // Player Core Hide/Sneak: hidden or undetected attackers make their target off-guard; strike.consume makes the attacker observed.
 if(a.conditions.some(c=>['Confused','Fleeing'].includes(c.name)))return ['Forced action not migrated'];
 if(!geometry.outcomeWindows&&a.heroPoints>0&&a.side==='pc'&&devisedForStrike(a,t.id,w)===undefined&&!hasCondition(a,'Sure Strike'))return ['Hero Point decision window not migrated'];
 if(!geometry.outcomeWindows&&hasReactiveShield(t)&&canOfferReaction(t))return ['Reactive Shield window not migrated'];
 if(variantRangedWeapon(actionId,w).isRanged&&missileDeflectionReady(t,geometry.nowSeconds)&&(!geometry.outcomeWindows||!geometry.defensiveWindows))return ['Missile Deflection outcome window not migrated'];
 if(findPreparedAider(state,a)&& (mode!=='ordinary'||actionId!==STRIKE||geometry.reviewedAuras))return ['Aid window not migrated'];
 const damageWindows=geometry.defensiveWindows&&(mode==='ordinary'||mode==='subordinate'&&individualDamageWindow);
 if(phaseFamiliarCandidate(state,t.id)&&!damageWindows)return ['Phase Familiar reaction window not migrated'];
 if(t.side==='pc'&&canOfferReaction(t)&&((hasCondition(t,'Magic Shield')&&(!damageWindows||magicShieldHardnessFor(t)===undefined))||(!geometry.defensiveWindows&&(hasActionGrant(t,'reaction:nimble-dodge')||hasActionGrant(t,'reaction:flashy-dodge')||hasActionGrant(t,'reaction:shield-block')||ownsAncestryFeat(
   t,
   'kobold',
   'Cringe'
 )))))return ['Defensive reaction window not migrated'];
 if((!geometry.defensiveWindows||mode!=='ordinary'||actionId!==STRIKE)&&t.side==='pc'&&a.side==='enemy'&&state.some(c=>c.side==='pc'&&championHitTargetEligible(c,t.id)&&canOfferReaction(c)))return ['Champion reaction window not migrated'];
 if(state.some(c=>c.masterCombatantId===a.id&&c.supportBenefitActive&&![
   'horse_charge_bonus',
   'antelope_bleed',
   'terror_bird_screech',
   'legchair_cover',
   'draft_assist',
   'triceratops_gore',
   'rhino_clumsy',
   'generic_support',
   'companion_fear',
   'scorpion_poison'
 ].includes(c.supportEffectKey??'')))return ['Companion support effects not migrated'];
 return [];
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
function event(instance:ActionInstance,phase:RuleEvent['type'],targetId:string,data:RuleEvent['data']):RuleEvent{
 return {id:instance.id+':'+phase,type:phase,transactionId:instance.rootId,actorId:instance.actorId,actionId:STRIKE,targetIds:[targetId],instance,data};
}
/** Shared paid Strike calculation; reactions have their own debit. */
export {finishStrikeDamage,type PendingStrikeDamage} from './strikeDamageCompletion';
import {finishStrikeDamage,type PendingStrikeDamage} from './strikeDamageCompletion';
/** Only already-authorized, serializable damage directives cross the check window. */
export {snapshotStrikeDamageContributions,projectStrikeBeforeRoll} from './strikeContributions';
export type {StrikeDamageContributions,StrikeBeforeRollInput} from './strikeContributions';
export interface PendingStrikeCheck {
 /** A misfortune lowered this roll: a failure hurts the attacker (jinxedAttack.ts). */
 jinxed?:true;
 /** A failure jams the weapon (Risky Reload, Alchemical Shot). */
 misfires?:true;
 /** The hit's free activation was already offered and answered. */
 hitActivationSettled?:true;
 /** An accepted activation gives this critical hit the weapon's specialization. */
 grantedCriticalSpecialization?:true;
 circumstanceAC?:number;
 /** A reaction made the result one degree worse. */
 lowered?:true;
 /** A reaction turned the hit, even a critical one, into a failure. */
 missed?:true;
 /** A reaction left a critical hit with only a hit's damage. */
 undoubled?:true;
 /** The attack rolls against this DC instead of AC. */
 targetDc?:number;
 /** Thralls this Strike destroys if it hits. */thrallIds?:readonly string[];
 attacker:Combatant;target:Combatant;weaponId:string;map:number;bonus:number;ac:number;natural:number;criticalOn19?:true;useInt:boolean;offGuard:boolean;dodge:boolean;fanBlock?:boolean;flashyDodge?:boolean;deflectProjectile?:boolean;l4AcBonus?:number;retreatStep?:{x:number;y:number};sharedAllyId?:string;driveBack?:DriveBack;pressMove?:PressMoveChoice;fortune:boolean;heroPoints:number;
 /** Serializable action-local degree directives, reused after AC changes or rerolls. */
 degreeAdjustments?:readonly DegreeAdjustment[];
 combination?:boolean;
 magicalStrike?:boolean;
 damageContributions?:StrikeDamageContributions;
 sharedDamageRolls?:readonly number[];
 previousMovementEvidence?:import('./previousActionEvidence').PreviousMovementEvidence;
 /** What a further +1 status bonus would add, when an ally could still grant one. */
 statusLift?:number;
 nonlethal?:boolean;
 damageTypeChoice?:string;
 hitDamageChoice?:'convert'|'protect';
 /** Where the shooter centers a blast, chosen once the Strike has hit. */
 blastCorner?:{x:number;y:number};
 /** Declared push distance/direction or axe recipient for a critical specialization. */
 criticalChoice?:CriticalSpecializationChoice;
}
export function resolvePilotStrike(
  state:readonly Combatant[],
  instance:ActionInstance,
  targetId:string,
  weaponId:string,
  geometry:StrikeGeometry,
  random:RandomSource,
  options:{/** Aid from a reaction before the roll. */attackAid?:number;driveBack?:DriveBack;/** A reaction made the attack roll against this DC instead of AC. */targetDc?:number;/** A reaction raised the flat check to target the defender. */flatDc?:number;misfires?:boolean;combination?:boolean;magicalStrike?:boolean;dodge?:boolean;fanBlock?:boolean;flashyDodge?:boolean;deflectProjectile?:boolean;l4AcBonus?:number;retreatStep?:{x:number;y:number};thrallIds?:readonly string[];sharedAllyId?:string;expendSlot?:string;pressMove?:unknown;movementReaction?:boolean;individualDamageWindow?:boolean;nonlethal?:boolean;damageTypeChoice?:string;criticalChoice?:unknown;deferDamage?:boolean;reactionPaid?:boolean;deferCheck?:boolean;mapOverride?:number;attackBonusMod?:number;deferMap?:boolean;activityOffGuard?:boolean;presetNatural?:number;sharedDamageRolls?:readonly number[];ignoreLesserCoverActorId?:string;beforeRoll?:StrikeBeforeRollInput;checkContributions?:StrikeCheckContributions;damageContributions?:StrikeDamageContributions;ephemeral?:{context:RuleContext;occurrences:readonly EphemeralModifierOccurrence[]};defensiveEphemeral?:{context:RuleContext;occurrences:readonly EphemeralModifierOccurrence[]}}={}
){

 const mode=instance.mode;
 if(options.nonlethal!==undefined&&(typeof options.nonlethal!=='boolean'||mode!=='ordinary'||instance.actionId!==STRIKE))throw Error('Invalid Strike lethality choice');
 const variant=strikeVariant(instance.actionId);
 const damageContributions=snapshotStrikeDamageContributions(options.damageContributions);
 if(mode==='subordinate'&&(instance.parentId===undefined||options.mapOverride===undefined))throw Error('Subordinate Strike requires an authorized activity plan');
 const issues=strikePilotIssues(state,instance.actorId,targetId,weaponId,geometry,mode,0,!!options.reactionPaid,instance.actionId,options.individualDamageWindow===true);
 if(issues.length)throw Error(issues.join('; '));
 const prelude=instance.actionId===GORILLA_POUND?settleMonkPrelude(state,instance,targetId,'demoralize',random):undefined;
 if(prelude)for(const change of prelude.changes)state=applyStrikeChange(state,change,undefined,undefined,geometry);
 // Fear strikes before the roll, which it makes worse.
 const cowed:StateChange|undefined=bestialProtection(state,instance.actorId,targetId)?{id:instance.id+':bestial-protection',type:'strike.condition',entityId:instance.actorId,source:{id:'feats:bHHBEVmrY61MIgsP',kind:'feat',name:'Bestial Protection'},data:{condition:json({name:'Frightened',value:1,sourceId:targetId})}}:undefined;
 if(cowed)state=applyStrikeChange(state,cowed,undefined,undefined,geometry);
 const readState=projectStrikeState(state,geometry.tileMap);
 const attacker=readState.find(c=>c.id===instance.actorId)!,target=readState.find(c=>c.id===targetId)!,physical=attacker.weapons.find(w=>w.id===weaponId)!,weapon=variantRangedWeapon(instance.actionId,physical);
 if(options.damageTypeChoice!==undefined&&(mode!=='ordinary'||instance.actionId!==STRIKE||attacker.side!=='pc'||!versatileStrikeDamageType(weapon,options.damageTypeChoice)))throw Error('Invalid Strike damage type choice');
 const chosenCritical=options.criticalChoice===undefined?undefined:criticalChoice(options.criticalChoice);
 if(options.criticalChoice!==undefined&&!chosenCritical)throw Error('Invalid critical specialization choice');
 const chosenPress=options.pressMove===undefined?undefined:pressMoveChoice(options.pressMove);
 if(options.pressMove!==undefined&&!chosenPress)throw Error('Invalid press movement choice');
 const effectClock=combatEffectClock(state,geometry);
 const roll=dieRollerFromRandom(random);
 const changes:StateChange[]=[...(prelude?.changes??[]),...(cowed?[cowed]:[])],events:RuleEvent[]=[...(prelude?.events??[])];
 if(cowed)events.push({...event(instance,'condition.apply',instance.actorId,{condition:'Frightened',value:1}),id:cowed.id,actionId:cowed.source.id});
 let working=[...state];
 const append=(type:string,entityId:string,data:StateChange['data'])=>{
   const change={id:instance.id+':'+type,type,entityId,source:strikeSource,data};
   working=type===AUTHORED_NPC_STOCK?applyAuthoredNpcStockChange(working,change,geometry):applyStrikeChange(working,change,undefined,change.type==='strike.reaction'?geometry.encounter.id:undefined,geometry);changes.push(change);
 };
 if(mode==='reaction'&&!options.reactionPaid)append('strike.reaction',attacker.id,strikeReactionDebit(attacker,weapon,geometry.encounter.id));
 if((mode!=='reaction'||actsOnOwnerTurn(attacker,geometry.turnOwnerId))&&!options.deferMap&&!variant?.uncountedOnFailure)append('strike.debit',attacker.id,{cost:0,map:strikeAttackCount(variant,attacker,physical),kind:'strike'});
 if(instance.actionId===GORILLA_POUND||variant?.flourish)append('strike.flourish',attacker.id,{});
 {const slot=channelSmiteSlot(attacker,options.expendSlot);if(slot){append('strike.expend-slot',attacker.id,{optionKey:slot.optionKey,rank:slot.rank});events.push({...event(instance,'check.after',targetId,{kind:'class-feat',label:'Channel Smite',detail:'Expends '+(slot.spell==='heal'?'Heal':'Harm')+', rank '+slot.rank}),id:instance.id+':expend-slot'});}}
 if(variant?.oncePerTurn){const change:StateChange={id:instance.id+':turn-source-use',type:'strike.turn-source-use',entityId:attacker.id,source:variant.source,data:{}};working=applyStrikeChange(working,change,undefined,undefined,geometry);changes.push(change);}
 if(variant?.everySeconds){const change:StateChange={id:instance.id+':timed-use',type:'strike.timed-use',entityId:attacker.id,source:variant.source,data:{nowSeconds:geometry.nowSeconds!,seconds:variant.everySeconds}};working=applyStrikeChange(working,change,undefined,undefined,geometry);changes.push(change);}
 if(weaponId===GUARD_CROSSBOW_ID)append('strike.guard-bolt',attacker.id,{encounterId:geometry.encounter.id,round:geometry.round});
 if(publishedReloadBinding(attacker,weaponId))append('strike.carried-ammo',attacker.id,{weaponId,encounterId:geometry.encounter.id,round:geometry.round});
 {const ammo=playerAmmunitionReceipt(attacker,physical,ammunitionTracked(geometry.encounter));if(ammo)append(PLAYER_AMMUNITION_CHANGE,attacker.id,ammo);}
 const carriedThrow=weaponRuneGrants(weapon,'returning')||ricochets(attacker,weapon,creatureDistanceFt(attacker,target))?undefined:carriedThrowReceipt(weaponId,{encounterId:geometry.encounter.id,round:geometry.round});
 if(carriedThrow)append(carriedThrow.type,attacker.id,carriedThrow.data);
 const stock=authoredNpcStockReceipt(attacker,physical,geometry);if(stock)append(AUTHORED_NPC_STOCK,attacker.id,stock);
 // Each non-reaction Strike attempt replaces the previous hit, including
 // subordinate Strikes that fail their visibility check before rolling to hit.
 append('strike.consume',attacker.id,{...(mode!=='reaction'&&attacker.side==='enemy'?{clearEnemyHit:true}:{}),devised:devisedForStrike(attacker,targetId,weapon)!==undefined,weaponId,reload:weapon.reload>0,targetId,ranged:weapon.isRanged,...(countsAsWeaponStrike(weapon)?{weaponStrikeRound:geometry.round}:{})});
 const taunt=guardianTauntContributions(state,attacker.id,[targetId],true);
 if(taunt.guardians.length)append('strike.taunt',attacker.id,{targetId});
 const historyTurn=weaponTurnId(attacker,geometry.turnOwnerId,geometry.round);
 const ephemeral=options.ephemeral;
 const ephemeralContext=ephemeral?.context;
 if(ephemeralContext&&(ephemeralContext.instance?.id!==instance.id||ephemeralContext.instance.rootId!==instance.rootId||
  ephemeralContext.actorId!==attacker.id||ephemeralContext.actionId!==instance.actionId||
  ephemeralContext.roll?.kind!=='attack'||ephemeralContext.roll.selector!=='attack'||
  ephemeralContext.roll.subjectId!==attacker.id||ephemeralContext.roll.opposingId!==targetId))
  throw Error('Ephemeral Strike context does not match current roll');
 const projected=ephemeral?projectEphemeralModifiers(ephemeral.context,ephemeral.occurrences):{modifiers:[],appliedIds:[]};
 const defense=options.defensiveEphemeral;
 const dc=defense?.context;
 if(dc&&(dc.instance?.id!==instance.id||dc.instance.rootId!==instance.rootId||
  dc.actorId!==attacker.id||dc.actionId!==instance.actionId||
  dc.roll?.kind!=='attack'||dc.roll.selector!=='ac'||
  dc.roll.subjectId!==targetId||dc.roll.opposingId!==attacker.id||
  !dc.targetIds.includes(targetId)))throw Error('Ephemeral AC context does not match current Strike');
 const defensiveProjected=defense?projectEphemeralModifiers(defense.context,defense.occurrences):{modifiers:[],appliedIds:[]};
 const armedBonuses=armedDefenseModifiers(target,'magical-attack');
 const defended=armedBonuses.length>0&&strikeDamageSource(attacker,variant?.weapon?.(physical)??physical)?.magical===true;
 const reaction=variant?.targetAC?.(target,getEffectiveAC(target,attacker,[...readState],geometry.tileMap,{ranged:weapon.isRanged,strikeWeapon:weapon}).coverBonus>0)??[];
 const acInfo=getEffectiveAC(target,attacker,[...readState],geometry.tileMap,{strikeWeapon:weapon,
   effectClock,
   ranged:weapon.isRanged,
   ignoreLesserCover:variantIgnoresLesserCover(instance.actionId),ignoreLesserCoverActorId:options.ignoreLesserCoverActorId,reducesCover:bullseyeAimed(attacker,weapon),
   activityOffGuard:(mode==='subordinate'||mode==='reaction')&&options.activityOffGuard===true||stumblingSwingOffGuard(attacker,targetId,weapon),
   extraCircumstanceAC:Math.max(options.l4AcBonus??0,options.deflectProjectile?DEFLECT_PROJECTILE_AC:options.fanBlock||options.flashyDodge?2:options.dodge?nimbleDodgeBonus(target):0),
   movementReaction:mode==='reaction'&&options.movementReaction===true,
   extraModifiers:[...reaction,...defensiveProjected.modifiers,...(defended?armedBonuses:[]),...classFeatMovementReactionDefense(target,mode==='reaction'&&options.movementReaction===true),...blessedSwiftnessReactionDefense(
     target,
     attacker,
     readState,
     mode==='reaction'&&options.movementReaction===true,
     geometry.encounter,
     geometry.tileMap
   )]
 });
 for(const [index,condition] of (variant?.targetTakes?.(target)??[]).entries()){
  const taken:StateChange={id:instance.id+':variant:taken:'+index,type:'strike.condition',entityId:targetId,source:variant!.source,data:{condition:json({...condition,sourceId:attacker.id})}};
  working=applyStrikeChange(working,taken,undefined,undefined,geometry);changes.push(taken);
 }
 for(const {source,value} of reaction)events.push({...event(instance,'check.after',targetId,{kind:'class-feat',label:source,detail:target.name+' ducks: +'+value+' circumstance to AC against this attack, −2 to ranged attacks until the end of its next turn.'}),id:instance.id+':variant:ducks'});
 // Use one resolved defense for the roll predicates, bonus and comparison.
 const compiledCandidates=options.beforeRoll?projectStrikeBeforeRoll(readState,instance,targetId,weaponId,geometry,options.beforeRoll,acInfo):[];
 const sure=hasCondition(attacker,'Sure Strike');
 const vis=getStrikeVisibilityState(attacker,target,geometry.encounter,geometry.tileMap,combatLightsForState(geometry.lightSources,state),geometry.darknessZones,weapon.isRanged,false,geometry.nowSeconds);
 const sightDC=variantFlatCheckDC(instance.actionId,vis.state,vis.flatCheckDC),seen=sightDC>0&&(vis.state==='concealed'&&bullseyeAimed(attacker,weapon)||strikesByScent(attacker,weapon)&&scentReaches(attacker,target,geometry.tileMap,readState))?0:sightDC,
  // Protective spirits turn aside ranged attacks; one flat check covers them and being hard to see.
  flatDC=Math.max(seen>0?seen+(options.flatDc??0):0,weapon.isRanged&&spiritsInterfere(target)?5:0);
 if(flatDC>0&&!sure&&!shootingStarIgnoresConcealment(readState,target.id,vis)){
   const flat=resolveFlatCheck(flatDC,roll);
   if(!flat.success){
      if(variant?.afterStrike)append('strike.followup-action',attacker.id,{targetId,variantId:instance.actionId});
     if(variant?.releasesOnMiss)append('strike.release-hold',attacker.id,{targetId});
     if(variant?.uncountedOnFailure)append('strike.debit',attacker.id,{cost:0,map:1,kind:'ordinary'});
     if(historyTurn)append('strike.attempt',attacker.id,{turnId:historyTurn,weaponId,targetId,outcome:'failure'});
     for(const history of [...planHostileTargetHistory(working,instance.id,attacker.id,[targetId],strikeSource),...strikeImmunity(instance,targetId,geometry)]){working=applyStrikeChange(working,history,undefined,undefined,geometry);changes.push(history);}
     if(instance.actionId===SUPLEX){const release=suplexSettlement(instance.id,attacker.id,targetId,weaponId,'flatFailure');working=applyStrikeChange(working,release,undefined,undefined,geometry);changes.push(release);}
     events.push(event(instance,'check.after',targetId,{kind:'flat',natural:flat.natural,dc:flat.dc,success:false}));
     return {status:'continue' as const,changes,events,trace:[],state:working};
   }
 }
 const aid=mode==='ordinary'&&instance.actionId===STRIKE?planPreparedAid(readState,attacker,()=>roll(20)):undefined;
 if(aid){
   append('strike.prepared-aid',aid.aider.id,{helpedId:attacker.id,...(target.side!==attacker.side&&ownedArchetypeGrant(aid.aider,'deftCooperation')?{targetId,natural:aid.natural}:{})});
   events.push({...event(instance,'check.after',attacker.id,{kind:'aid',degree:aid.degree,value:aid.value,natural:aid.natural,detail:aid.detail,label:aid.label}),id:instance.id+':prepared-aid',actorId:aid.aider.id,actionId:'basic:aid'});
 }
 const map=mode==='reaction'&&!actsOnOwnerTurn(attacker,geometry.turnOwnerId)?0:options.mapOverride??attacker.attacksThisTurn;
 const useInt=attacker.className?.toLowerCase()==='investigator'&&!!attacker.playerAttributes&&attacker.stratagemUseInt!==false&&devisedForStrike(attacker,targetId,weapon)!==undefined&&investigatorWeapon(weapon,attacker);
 const lizard=draftAssist(readState,attacker.id,target);
  const attackBonus=(late:readonly NumericModifier[]=[])=>getEffectiveAttackBonus(attacker,weapon,target,map,{defense:acInfo,tileMap:geometry.tileMap,combatants:readState,mapCandidates:[...ownedAttackMapCandidates(attacker,weapon,finisherIds.includes(instance.actionId)||instance.actionId===IMPALING_FINISHER),...((instance.actionId===FORCE_FLING?forceFlingMapCandidate(
    attacker,
    target,
    weapon,
    geometry
  ):undefined)??[])],damageTypeChoice:options.damageTypeChoice??strikeDamageType(attacker,weapon,target),effectClock,ignoreCircumstancePenalties:sure,includeGuidance:true,weaponHistoryTurnId:historyTurn,nonlethal:options.nonlethal,...(useInt?{baseStatistic:{sourceId:'devise-a-stratagem',total:weapon.attackBonus+stratagemAttributeDelta(attacker,weapon),attribute:'int' as const}}:{}),modifierAdjustments:variant?.suppresses?[...options.checkContributions?.modifierAdjustments??[],...variant.suppresses.map(source=>({id:variant.id+':'+source,priority:60,target:{source},mode:'suppress' as const,reason:variant.source.name}))]:options.checkContributions?.modifierAdjustments,extraModifiers:[
    ...commonerMobModifiers(attacker,readState,'attack'),
    ...elementalResonanceModifiers(attacker,readState,weapon.traits,geometry.tileMap),
    ...scopedIncomingAttackModifiers(attacker,target,weapon.isRanged,vis.state!=='hidden'),
    ...attackResponseModifiers(attacker,weaponId,weapon.isRanged),
    ...taunt.modifiers,
    {source:'Bullseye',type:'circumstance',value:bullseyeAimed(attacker,weapon)?1:0},
    ...compiledCandidates,
    ...projected.modifiers,
    ...(variant?.attackModifiers?.(attacker,target,weapon)??[]),
    ...(options.checkContributions?.modifiers??[]),
    {source:guildDuty(attacker,weapon,geometry.encounter)?.name??'Guild duty',type:'circumstance',value:guildDuty(attacker,weapon,geometry.encounter)?.attack??0},
    {source:'Prepared Aid',type:'circumstance',value:aid?.value??0},
    {source:'Aid',type:'circumstance',value:options.attackAid??0},
    {source:'Drive Back',type:'circumstance',value:options.driveBack?.held?-1:0},
    {source:'Activity attack modifier',type:'untyped',value:options.attackBonusMod??0},
    {source:'Draft Lizard Support',type:'circumstance',value:lizard?1:0},
    ...nextAttackModifiers(target,attacker,state,!weapon.isRanged,weapon),
    ...late
  ]}).bonus;
 const bonus=attackBonus(),guide=attacker.side==='pc'&&geometry.outcomeWindows&&mode!=='subordinate'?ampedGuidanceCasters(state,attacker.id,geometry.tileMap)[0]:undefined,statusLift=guide?attackBonus([ampedGuidanceBonus(guide)])-bonus:0;
 const ac=options.targetDc??acInfo.ac;
 events.push(event(instance,'check.before',targetId,{kind:'attack',weaponId,map,bonus,ac,ephemeralModifierIds:json(projected.appliedIds),defensiveEphemeralModifierIds:json(defensiveProjected.appliedIds)}));
 const {misfortune,substitution,degreeAdjustments}=options.checkContributions??{};
 const fortune=options.checkContributions?.fortune??(variant?.rollTwice?variant.source.name:undefined);
 // One attack roll compared against several ACs (Swipe): the first d20 is the shared result.
 let preset=mode==='subordinate'?options.presetNatural:undefined;
 const checkRoll:typeof roll=preset===undefined?roll:(sides:number)=>{if(sides===20&&preset!==undefined){const v=preset;preset=undefined;return v;}return roll(sides);};
 const check=rollStrikeCheck(attacker,targetId,weapon,bonus,ac,checkRoll,{fortune,misfortune,substitution,degreeAdjustments});
 if(lizard)append('strike.consume-draft-assist',lizard.id,{});
 if(defended)append('strike.consume-defense',targetId,{});
  if(nextAttackHelp(target,attacker,state,!weapon.isRanged,weapon).length)append('strike.next-attack-spent',targetId,{actorId:attacker.id,melee:!weapon.isRanged,weaponId:weapon.id});
 const afterCast=mode==='ordinary'&&instance.actionId===STRIKE?afterCastStrike(attacker,geometry):undefined;
 if(afterCast){const c:StateChange={id:instance.id+':after-cast',type:'strike.turn-source-use',entityId:attacker.id,source:afterCast.source,data:{}};working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 const plan:PendingStrikeCheck={
   ...(mode==='subordinate'&&options.combination?{combination:true}:{}),
   ...(check.mode==='lower'&&attackMisfortune(attacker)?{jinxed:true as const}:{}),
   ...(options.misfires?{misfires:true as const}:{}),
   attacker,
   target,
   weaponId,
   map,
   bonus,
   ac,
   circumstanceAC:acInfo.circumstanceBonus,
   ...(options.targetDc!==undefined?{targetDc:options.targetDc}:{}),
   ...(statusLift>0?{statusLift}:{}),
   ...(options.sharedDamageRolls?{sharedDamageRolls:[...options.sharedDamageRolls]}:{}),
   natural:check.nat,
   ...(weaponCriticalOn19(weapon)||ownedCriticalOn19(attacker,weapon)?{criticalOn19:true as const}:{}),
   useInt,
   offGuard:acInfo.isOffGuard,
   dodge:!!options.dodge,
   ...(options.fanBlock?{fanBlock:true}:{}),
   ...(options.flashyDodge?{flashyDodge:true}:{}),
   ...(options.deflectProjectile?{deflectProjectile:true}:{}),
   ...(options.l4AcBonus?{l4AcBonus:options.l4AcBonus}:{}),
   ...(options.retreatStep?{retreatStep:{...options.retreatStep}}:{}),
   ...(options.thrallIds?{thrallIds:[...options.thrallIds]}:{}),
   ...(options.sharedAllyId?{sharedAllyId:options.sharedAllyId}:{}),
   ...(options.driveBack?{driveBack:options.driveBack}:{}),
   ...(chosenPress?{pressMove:chosenPress}:{}),
   fortune:check.mode!=='normal'||check.fortuneCancelled,
   heroPoints:attacker.heroPoints,
   ...(options.nonlethal===undefined?{}:{nonlethal:options.nonlethal}),
   ...(options.damageTypeChoice===undefined?{}:{damageTypeChoice:options.damageTypeChoice}),
   ...(chosenCritical?{criticalChoice:chosenCritical}:{}),
   ...(options.magicalStrike?{magicalStrike:true}:{}),
   degreeAdjustments:degreeAdjustments?.map(d=>({...d})),
   damageContributions:withActivatedDamage(withVariantDamage(withVariantDamage(withVariantDamage(damageContributions,variant?.damage?.(attacker,weapon,target)),bespellStrikeDamage(attacker,weapon,target)),duelistDamage(attacker,weapon,target)),[...ammunitionStrikeDamage(attacker,weaponId,target),...bombMixDamage(weapon),...divineInfusionDamage(attacker,weapon),...weaponInfusionDamage(attacker,weaponId),...mortalVowDamage(attacker,target),...studiedDamage(attacker,targetId),...channelSmiteDamage(attacker,target,options.expendSlot),...slayerFollowUp(attacker,target,weapon),...(afterCast?[afterCast.damage]:[]),...empoweredStrikeDamage(attacker),...[guildDuty(attacker,weapon,geometry.encounter)].flatMap(d=>d?[{category:'ordinary' as const,damageType:weapon.damageType,formula:d.formula}]:[]),...(instance.actionId===LONG_STRIKE?longStrikeDamage(attacker,target,readState):[])]),
   ...(mode==='ordinary'&&instance.actionId===STRIKE&&geometry.turnOwnerId===attacker.id&&geometry.previousMovementEvidence?.actorId===attacker.id?{previousMovementEvidence:{...geometry.previousMovementEvidence}}:{})
 };
 if(options.deferCheck)return {status:'continue' as const,changes,events,trace:[],state:working,checkPlan:plan};
 const finished=finishStrikeCheck(working,instance,plan,geometry,random,!!options.deferDamage);
 return {...finished,changes:[...changes,...finished.changes],events:[...events,...finished.events]};
}

/** Reuse scoped contributions when re-evaluating AC or a roll. */
export function settlePendingStrikeRoll(plan:Pick<PendingStrikeCheck,'natural'|'bonus'|'ac'|'degreeAdjustments'|'criticalOn19'|'lowered'|'missed'>,softened=false){
 const total=plan.natural+plan.bonus;
 const rawDegree=evaluateCheckDegree(plan.natural,total,plan.ac);
 const adjusted=applyDegreeAdjustments(rawDegree,plan.degreeAdjustments);
 const sharp=plan.criticalOn19&&plan.natural===19&&adjusted.degree==='success';
 const made=sharp?'criticalSuccess' as const:adjusted.degree;
 const degree=plan.missed?made==='criticalFailure'?made:'failure' as const:!plan.lowered?made:made==='criticalSuccess'?'success' as const:made==='success'?'failure' as const:'criticalFailure' as const;
 return {nat:plan.natural,total,rawDegree,...adjusted,degree:softened&&degree==='criticalSuccess'?'success' as const:degree};
}

/** Reuse pre-consumption inputs across outcome windows. */
export function finishStrikeCheck(state:readonly Combatant[],instance:ActionInstance,plan:PendingStrikeCheck,geometry:StrikeGeometry,random:RandomSource,deferDamage=true){
 const {attacker,target,weaponId,map,useInt,ac}=plan,targetId=target.id;
 const original=attacker.weapons.find(w=>w.id===weaponId);
 if(!original)throw Error('Missing saved Strike weapon');
 if(plan.damageTypeChoice!==undefined&&(instance.mode!=='ordinary'||instance.actionId!==STRIKE||attacker.side!=='pc'||!versatileStrikeDamageType(original,plan.damageTypeChoice)))throw Error('Invalid saved Strike damage type choice');
 // An explicit, validated player choice takes priority over the automatic
 // damage-type recommendation, including after a suspended check resumes.
 const chosenType=plan.damageTypeChoice??strikeDamageType(attacker,original,target);
 const weapon=variantRangedWeapon(instance.actionId,chosenType===original.damageType?original:{...original,damageType:chosenType});
 const roll=dieRollerFromRandom(random),changes:StateChange[]=[],events:RuleEvent[]=[];
 let working=[...state];
 const append=(type:string,entityId:string,data:StateChange['data'])=>{
   const change={id:instance.id+':'+type,type,entityId,source:strikeSource,data};
   working=applyStrikeChange(working,change,undefined,undefined,geometry);changes.push(change);
 };
 const ward=settlePendingStrikeRoll(plan).degree==='criticalSuccess'?settleCriticalWard(working,instance,targetId,roll):undefined;
 if(ward){working=applyStrikeChange(working,ward.spend,undefined,undefined,geometry);changes.push(ward.spend);events.push(ward.event);}
 // Trickster's Mirrors may take the hit in the target's place: nothing else about it lands.
 const rolled=settlePendingStrikeRoll(plan,ward?.softened),defense=settleVesselDefense(working,instance,attacker.id,targetId,rolled.degree,geometry,random,true);
 working=defense.state;changes.push(...defense.changes);events.push(...defense.events);
 const check=defense.intercepted?{...rolled,degree:'failure' as const}:rolled;
 const mode=instance.mode==='reaction'?'reaction':'ordinary';
 const hit=check.degree==='success'||check.degree==='criticalSuccess';
 const hitChoice=strikeVariant(instance.actionId)?.hitDamageChoice;
 if(plan.hitDamageChoice&&!hitChoice)throw Error('Unexpected hit damage choice');
 if(hit&&hitChoice){
  if(!plan.hitDamageChoice)throw Error('A successful Strike requires a damage choice');

 }
 const splash=strikeSplashProjection(state,attacker,target,weapon,check.degree,geometry);
 const splashFollowup:StrikeSplashFollowup|undefined=splash?.recipients.length?{weaponId,primaryId:targetId,recipientIds:splash.recipients}:undefined;
  {const recalls=strikeVariant(instance.actionId)?.recalls;if(hit&&recalls)append('strike.recall-offer',attacker.id,{targetId,bonus:recalls(attacker,targetId,check.degree==='criticalSuccess')});}
  if(strikeVariant(instance.actionId)?.afterStrike)append('strike.followup-action',attacker.id,{targetId,variantId:instance.actionId});
 const outcomeVariant=strikeVariant(instance.actionId);
 for(const [index,{recipient,condition}] of (outcomeVariant?.outcomeConditions?.(attacker,target,check.degree)??[]).entries()){
  const subject=recipient==='attacker'?attacker:target;
  if(explicitConditionImmunity(subject,condition))continue;
  const rider:StateChange={id:instance.id+':outcome:condition:'+index,type:'strike.condition',entityId:subject.id,source:outcomeVariant!.source,data:{condition:json(condition)}};
  working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
  events.push({...event(instance,'condition.apply',subject.id,{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})}),id:rider.id,actionId:instance.actionId});
 }

 // A finisher always ends panache and locks further attack actions this turn.
 if(finisherIds.includes(instance.actionId)){const c=finisherSpentChange(instance.id+':finisher-spent',attacker.id,instance.actionId);working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 // Retreating Finisher failure: the chosen free Step.
 {const step=planRetreatStep(working,instance.id+':retreat-step',attacker.id,instance.actionId,check.degree,plan.retreatStep,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry});if(step){working=applyStrikeChange(working,step,undefined,undefined,geometry);changes.push(step);}}
 const jinx=plan.jinxed?jinxedAttackChange(instance.id+':jinxed',attacker,rolled.degree,roll):undefined;
 if(jinx){working=applyStrikeChange(working,jinx,undefined,undefined,geometry);changes.push(jinx);events.push(jinxedAttackEvent(attacker,jinx,instance.rootId));}
 if(!hit&&plan.misfires){const c=misfireChange(instance.id+':misfire',attacker.id,original,roll);working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);
  events.push({...event(instance,'check.after',targetId,{kind:'class-feat',label:c.source.name,detail:original.name+' misfires and is jammed.'+(c.data.damage?' The bomb deals '+c.data.damage+' '+c.data.damageType+' damage to '+attacker.name+'.':'')}),id:c.id});}
 if(hit){const opening=alternatingStrikeOpening(attacker,original,geometry.turnOwnerId);if(opening){const c:StateChange={id:instance.id+':alternating-opening',type:'strike.condition',entityId:targetId,source:cuttingHeavenSource,data:{condition:json(opening)}};working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}}
 if(hit&&marksCrossbowHit(attacker,original)){const c:StateChange={id:instance.id+':crossbow-hit',type:'strike.turn-source-use',entityId:attacker.id,source:{id:CROSSBOW_TERROR,kind:'feat',name:'Crossbow Terror'},data:{}};working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 if(hit){const mark=fakeOutMark(attacker,targetId,original);if(mark)append('strike.condition',attacker.id,{condition:json(mark)});}
 // An applied injury poison is wasted on a critical failure; a failure keeps it.
 if(check.degree==='criticalFailure'&&attacker.side==='pc'&&original.appliedPoison&&!improvedPoisonWeapon(attacker)){const c=poisonSpentChange(instance.id+':poison-spent',attacker.id,original.id,original.appliedPoison.equipmentId);working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 // Flashy Dodge: a miss (failure or critical failure) grants temporary panache.
 if(plan.flashyDodge&&!hit){const c=flashyDodgePanacheChange(instance.id+':flashy-dodge-panache',targetId,geometry.turnOwnerId);working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 // Extravagant Parry: a Strike that misses while the parry bonus applies grants temporary panache.
 if(!hit&&extravagantParryBonus(target)>0){const c=extravagantParryPanacheChange(instance.id+':extravagant-parry-panache',targetId,geometry.turnOwnerId);working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 if(hit&&mortalVowDamage(attacker,target).length){const c:StateChange={id:instance.id+':mortal-vow',type:'strike.turn-source-use',entityId:attacker.id,source:MORTAL_VOW_SOURCE,data:{}};working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}
 const opening=hit?swordAndPistolOpening(attacker,original,withinCreatureReach(attacker,target,Math.max(5,...attacker.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(attacker,w))))):undefined;
 if(opening)append('strike.sword-and-pistol',attacker.id,{targetId,opening});
 // Shared Stratagem: a hit using the Devise a Stratagem roll marks the target for one ally.
 if(hit&&devisedForStrike(attacker,targetId,original)!==undefined&&ownsSharedStratagem(attacker)){
   const allyId=sharedStratagemAlly(working,attacker,target,plan.sharedAllyId);
   if(allyId)append('strike.shared-stratagem',allyId,{targetId,investigatorId:attacker.id});
 }
 // Restorative Strike: a hit also heals a second willing creature beside the target by the spell's amount.
 if(hit&&instance.actionId===RESTORATIVE_STRIKE&&plan.sharedAllyId){
   const spent=attacker.conditions.find(c=>c.name==='Restorative Strike'),ally=restorativeAllies(working,attacker,target).find(a=>a.id===plan.sharedAllyId);
   if(spent?.value&&ally)append(VITALITY_RIDER,attacker.id,{kind:'restorative-strike',recipientId:ally.id,amount:spent.value,healingPolarity:spent.damageType!});
 }
 // Strategic Assessment: the first stratagem hit on a creature reveals one fact.
 if(hit&&devisedForStrike(attacker,targetId,original)!==undefined){const c=planStrategicAssessment(instance.id+':strategic-assessment',attacker,target,roll);if(c){working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}}
 // Shields of the Spirit: an enemy attacking a shielded ally takes spirit damage, even on a miss.
 {const shield=settleSpiritShieldDamage(working,instance,attacker.id,targetId,geometry,random);working=shield.state;changes.push(...shield.changes);events.push(...shield.events);}
 if(outcomeVariant?.releasesOnMiss&&!hit)append('strike.release-hold',attacker.id,{targetId});
 if(outcomeVariant?.uncountedOnFailure&&check.degree!=='failure')append('strike.debit',attacker.id,{cost:0,map:1,kind:'ordinary'});
 const historyTurn=weaponTurnId(attacker,geometry.turnOwnerId,geometry.round);
 if(historyTurn)append('strike.attempt',attacker.id,{turnId:historyTurn,weaponId,targetId,outcome:check.degree});
 for(const history of [...planHostileTargetHistory(working,instance.id,attacker.id,[targetId],strikeSource),...strikeImmunity(instance,targetId,geometry)]){working=applyStrikeChange(working,history,undefined,undefined,geometry);changes.push(history);}
 if(hit&&hitChoice&&plan.hitDamageChoice==='protect'){
  const receipt:StateChange={id:instance.id+':strike.hit-temporary-hp',type:'strike.hit-temporary-hp',entityId:attacker.id,source:strikeVariant(instance.actionId)!.source,data:{weaponId,targetId,instanceId:instance.id}};
  working=applyStrikeChange(working,receipt,undefined,undefined,geometry);changes.push(receipt);
 }
 append('strike.check',attacker.id,{targetId,weaponId,weaponName:weapon.name,nat:check.nat,total:check.total,degree:check.degree,ac,hit,...(hit&&plan.offGuard?{offGuard:true}:{}),ranged:weapon.isRanged,ordinary:mode!=='reaction',...(splash?{splashRecipients:splash.recipients}: {})});
 events.push(event(instance,'check.after',targetId,{kind:'attack',weaponId,natural:check.nat,total:check.total,dc:ac,degree:check.degree}));
 if(plan.driveBack){const c=driveBackPush(instance.id,working,attacker.id,plan.driveBack,geometry,random);if(c){working=applyStrikeChange(working,c,undefined,undefined,geometry);changes.push(c);}}
 // The attack has actually been rolled, including a miss. Independent
 // vulnerability damage is not multiplied on a critical weapon hit.
 const itemDamage=heldItemAttackChange(working,targetId,attacker.id,instance.id,roll);
 if(itemDamage){
  const before=working.find(c=>c.id===targetId)!;
  const preview=applyHeldItemAttackChange(working,itemDamage,geometry);
  working=applyStrikeChange(working,itemDamage,geometry.regeneration,geometry.encounter.id,geometry);changes.push(itemDamage);
  const after=working.find(c=>c.id===targetId)!;
  events.push({...event(instance,'damage.after',targetId,{label:itemDamage.source.name,amount:preview.damage,hpLost:Math.max(0,before.currentHp-after.currentHp),damageType:'mental'}),id:itemDamage.id+':event',actorId:targetId,actionId:itemDamage.source.id});
  if(after.defeated)return {status:'continue' as const,changes,events,trace:[],state:working};
 }

 if(instance.actionId===STAGGERING_FIRE&&hit){
   const condition=staggeringFireCondition(attacker.id,targetId,check.degree==='criticalSuccess');
   if(!explicitConditionImmunity(target,condition)){
    const rider:StateChange={id:instance.id+':staggering-fire',type:'strike.condition',entityId:targetId,source:staggeringFireSource,data:{condition:json(condition)}};
    working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
    events.push({...event(instance,'condition.apply',targetId,{condition:condition.name,value:condition.value??1}),id:rider.id,actionId:STAGGERING_FIRE});
   }
 }
 if(instance.actionId===ELBOW_BREAKER&&hit){
   const rider=elbowBreakerSettlement(instance.id,attacker,target,weaponId,check.degree==='criticalSuccess');
   working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
   if(!explicitConditionImmunity(target,{name:'Disarmed'}))events.push({...event(instance,'condition.apply',targetId,{condition:'Disarmed',value:check.degree==='criticalSuccess'?2:1}),id:rider.id,actionId:ELBOW_BREAKER});
 }
 if(instance.actionId===SUPLEX){
   const release=suplexSettlement(instance.id,attacker.id,targetId,weaponId,check.degree);
   working=applyStrikeChange(working,release,undefined,undefined,geometry);changes.push(release);
   if(hit&&!explicitConditionImmunity(target,{name:'Prone'}))events.push({...event(instance,'condition.apply',targetId,{condition:'Prone'}),id:release.id+':prone',actionId:SUPLEX});
 }
 if(check.degree==='criticalSuccess'){
   const owner=working.find(c=>c.id===attacker.id);
   const reset=owner&&planPublishedCriticalRecharge(owner,geometry);
   if(reset)append(STRIKE_CRITICAL_RECHARGE,attacker.id,reset);
 }
  if(hit||check.degree==='failure'&&!defense.intercepted&&strikeVariant(instance.actionId)?.damagesOnFailure){
   const critical=check.degree==='criticalSuccess';
   let sharedIndex=0;
   const damageRoll=plan.sharedDamageRolls?(sides:number)=>{
     const n=plan.sharedDamageRolls![sharedIndex++];
     if(n===undefined||!Number.isFinite(n)||n<0||n>=1)throw Error('Shared Strike damage dice unavailable');
     return 1+Math.floor(n*sides);
   }:roll;
   const drains=hit&&plan.thrallIds?.length?strikeVariant(instance.actionId)?.spendsThralls:undefined;
   if(drains){
     append('strike.spend-thralls',attacker.id,{thrallIds:[...plan.thrallIds!],encounterId:geometry.encounter.id});
     events.push({...event(instance,'check.after',targetId,{kind:'class-feat',label:strikeVariant(instance.actionId)!.source.name,detail:attacker.name+' destroys '+(plan.thrallIds!.length===1?'a thrall':plan.thrallIds!.length+' thralls')+'.'}),id:instance.id+':spend-thralls'});
   }
   const damageRollOwner=working.find(c=>c.id===attacker.id)??attacker;
   const retaliation=attackRetaliationModifiers(damageRollOwner,weapon,targetId).length>0;
   const shot=readyAmmunition(attacker,weaponId)?.piece;
   const damage=planStrikeDamage(
     attacker,
     target,
     projectL4ClassWeapon(attacker,strikeVariant(instance.actionId)?.weapon?.(weapon)??monkStrikeDamageWeapon(attacker,weapon,instance.actionId)),
     state,
     geometry.round,
     critical&&!plan.undoubled,
     plan.offGuard,
     useInt,
     {
       ...withActivatedDamage(plan.damageContributions,hit?[...strikeVariant(instance.actionId)?.hitDamage?.(attacker,weapon)??[],...(drains?[{category:'ordinary' as const,damageType:drains.type,formula:plan.thrallIds!.length+'d'+drains.sides}]:[])]:[]),
       damageRollOwner,
       encounterId:geometry.encounter.id,
       constantStrikeOwner:state.find(c=>c.id===attacker.id),
       attackerUnseen:!visualOriginVisible(target,attacker,state,geometry),
       previousMovementEvidence:plan.previousMovementEvidence,
       combination:plan.combination,
       nonlethal:strikeLethality(weapon,plan.nonlethal,attacker).nonlethal,
       mapOverride:map,
       weaponHistoryTurnId:historyTurn,
       tileMap:geometry.tileMap,
       gorillaPound:instance.actionId===GORILLA_POUND,
       ...(finisherIds.includes(instance.actionId)&&preciseStrikeWeaponEligible(attacker,weapon,creatureDistanceFt(attacker,target))?{bonusPrecisionDice:finisherPrecisionDice(attacker)}:{}),
       ...(monkStrikeIds.includes(instance.actionId)?{extraDice:monkStrikeExtraDice(attacker,instance.actionId)}:shot?.extraDice?{extraDice:shot.extraDice}:{})
     },
     damageRoll
   );
   // A damage roll has occurred even if the child packets will be combined
   // later, or the damage is prevented. Spend once on that roll.
   if(retaliation&&historyTurn)append('strike.damage-roll-reward',attacker.id,{weaponId,targetId,turnId:historyTurn});
   if(instance.actionId===WOLF_DRAG&&!explicitConditionImmunity(target,{name:'Prone'})){
     const rider:StateChange={id:instance.id+':wolf-drag-prone',type:'strike.condition',entityId:targetId,source:{id:WOLF_DRAG,kind:'feat',name:'Wolf Drag'},data:{condition:json({name:'Prone'})}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
     events.push({...event(instance,'condition.apply',targetId,{condition:'Prone'}),id:rider.id,actionId:WOLF_DRAG});
   }
   const marks=strikeTargetMarks(attacker,target,state);
   if(marks.length)append(STRIKE_MARK_SPENT,targetId,{ids:marks.map(m=>strikeMarkId(m.condition))});
   if(damage.hunterUpdate)append('strike.hunter',attacker.id,{round:damage.hunterUpdate.hunterHitRound,hits:damage.hunterUpdate.hunterHits});
   // A merciful weapon's wielder may give up the specialization effect for the rune's.
   const declined=plan.criticalChoice?.effect==='merciful'&&weaponRuneGrants(weapon,'merciful'),special=critical&&!declined;
   const ownSpecialization=special&&criticalSpecializationActive(attacker,weapon,target,plan.offGuard),hasCritSpec=ownSpecialization||special&&plan.grantedCriticalSpecialization===true;
   const specialization=special?planCriticalSpecialization(attacker,target,weapon,roll,plan.offGuard,hasCritSpec&&!ownSpecialization,geometry.tileMap):undefined;
   const liveAttacker=working.find(c=>c.id===attacker.id)??attacker,liveTarget=working.find(c=>c.id===targetId)??target;
   const criticalFollowup=hasCritSpec?planCriticalFollowup(working,liveAttacker,liveTarget,weapon,plan.natural+plan.bonus,damage.diceRolled,plan.criticalChoice,geometry):undefined;
   if(specialization?.save){
     const save=specialization.save;
     events.push({...event(instance,'check.after',attacker.id,{kind:'save',saveType:save.type,natural:save.natural,total:save.total,dc:save.dc,degree:save.degree}),id:instance.id+':crit-spec:save',actorId:target.id,actionId:'critical-specialization'});
   }
   const propertyRuneCrit=planPropertyRuneCriticalEffects(attacker,weapon,target,critical,roll,geometry.turnOwnerId,hasCritSpec);
   for(const [index,save] of propertyRuneCrit.saves.entries()){
     events.push({...event(instance,'check.after',attacker.id,{kind:'save',saveType:save.type,natural:save.natural,total:save.total,dc:save.dc,degree:save.degree,rune:save.rune}),id:instance.id+':property-rune:save:'+index,actorId:target.id,actionId:'property-rune:'+save.rune});
   }
   const dreadMarshalCond:ConditionInstance[]=critical&&hasCondition(attacker,'Dread Marshal Aura')&&(target.conditions.find(c=>c.name==='Frightened')?.value??0)<1&&!explicitConditionImmunity(target,{name:'Frightened',value:1})
     ?[{name:'Frightened',value:1,sourceId:'dread-marshal-stance'}]:[];
   // Devrin's Cunning Stance: a successful Strike on an off-guard enemy costs it its reactions until its next turn begins.
   const outwitted:ConditionInstance[]=hit&&plan.offGuard&&attacker.side!==target.side&&hasCondition(attacker,'Devrin Marshal Aura')&&!hasCondition(target,'No Reactions')
     ?[{name:'No Reactions',sourceId:'devrins-cunning-stance',durationRounds:1,expiresOnId:target.id,expiresAt:'start'}]:[];
   for(const [index,condition] of [...(specialization?.conditions??[]),...propertyRuneCrit.conditions,...dreadMarshalCond,...outwitted].entries()){
     const delta:StateChange={id:instance.id+':crit-spec:condition:'+index,type:'strike.condition',entityId:targetId,source:strikeSource,data:{condition:json(condition)}};
     working=applyStrikeChange(working,delta,undefined,undefined,geometry);changes.push(delta);
     events.push({...event(instance,'condition.apply',targetId,{condition:condition.name}),id:instance.id+':crit-spec:condition:'+index,actionId:'critical-specialization'});
   }
   for(const [index,condition] of (critical?stanceCriticalConditions(attacker,weapon):[]).entries()){
     if(explicitConditionImmunity(target,condition))continue;
     const rider:StateChange={id:instance.id+':stance:condition:'+index,type:'strike.condition',entityId:targetId,source:{id:attacker.stanceState!.active!.id,kind:'feat',name:activeClassStance(attacker)!},data:{condition:json(condition)}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
     events.push({...event(instance,'condition.apply',targetId,{condition:condition.name,value:condition.value??1}),id:rider.id,actionId:instance.actionId});
   }
   for(const [index,condition] of (strikeVariant(instance.actionId)?.onHit?.(attacker,critical,geometry.turnOwnerId??'',weapon)??[]).entries()){
     if(explicitConditionImmunity(target,condition))continue;
     const variantSource=strikeVariant(instance.actionId)!.source;
     const rider:StateChange={id:instance.id+':variant:condition:'+index,type:'strike.condition',entityId:targetId,source:variantSource,data:{condition:json(condition)}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
     events.push({...event(instance,'condition.apply',targetId,{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})}),id:rider.id,actionId:instance.actionId});
   }
   {const variant=strikeVariant(instance.actionId),struck=working.find(c=>c.id===targetId);
    if(variant?.snapsAllyOut&&struck&&struck.currentHp+struck.tempHp<target.currentHp+target.tempHp&&hasCondition(struck,'Confused')){
     const rider:StateChange={id:instance.id+':variant:snaps-out',type:'strike.end-confusion',entityId:targetId,source:variant.source,data:{}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
   }}
   {const grip=hit?retaliationGrip(working,instance,attacker,target,weapon):undefined;if(grip){
     const rider:StateChange={id:instance.id+':retaliation-grip',type:'strike.condition',entityId:targetId,source:grip.source,data:{condition:json(grip.condition)}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
     events.push({...event(instance,'condition.apply',targetId,{condition:'Grabbed'}),id:rider.id,actionId:grip.source.id});
   }}
   {const young=hit?attachedByHit(attacker,weapon,target,instance.id,geometry.encounter):undefined;for(const [index,condition] of (young?.conditions??[]).entries()){
     const rider:StateChange={id:instance.id+':attached:'+index,type:'strike.condition',entityId:targetId,source:young!.source,data:{condition:json(condition)}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
     events.push({...event(instance,'condition.apply',targetId,{condition:condition.name,...(condition.value===undefined?{}:{value:condition.value})}),id:rider.id,actionId:young!.source.id});
   }}
   {const variant=strikeVariant(instance.actionId);if(variant?.lowersOwn){
     const rider:StateChange={id:instance.id+':variant:lowers-own',type:'strike.lower-own-condition',entityId:attacker.id,source:variant.source,data:{name:variant.lowersOwn}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
   }
   {const holder=working.find(c=>c.id===attacker.id);if(variant?.raisesShield&&holder?.shield&&holder.shieldHeld!==false&&!isShieldBroken(holder.shield)&&!hasCondition(holder,'Shield Raised'))append('strike.raiseShield',attacker.id,{});}}
   if(!weapon.isRanged&&weapon.weaponCategory!=='unarmed'&&ownsRemorselessLash(attacker)&&hasCondition(target,'Frightened')){
     const condition:ConditionInstance={name:'Remorseless Lash',sourceId:attacker.id,durationRounds:1,expiresOnId:attacker.id,expiresAt:'start'};
     const rider:StateChange={id:instance.id+':remorseless-lash',type:'strike.condition',entityId:targetId,source:{id:'feats:iRztLGEK5OfjZTPg',kind:'feat',name:'Remorseless Lash'},data:{condition:json(condition)}};
     working=applyStrikeChange(working,rider,undefined,undefined,geometry);changes.push(rider);
     events.push({...event(instance,'condition.apply',targetId,{condition:condition.name}),id:rider.id,actionId:'feats:iRztLGEK5OfjZTPg'});
   }
   const primary=Math.max(1,damage.baseDmg+damage.runeBonus+(specialization?.extraDamage??0));
   const converted=strikeVariant(instance.actionId)?.allDamageType??(plan.hitDamageChoice==='convert'?strikeVariant(instance.actionId)?.hitDamageChoice?.type:undefined)??(spiritCompanionBlessed(state,attacker)?'spirit':undefined);
   const primaryType=converted??(instance.actionId===FORCE_FLING?forceFlingDamageType(weapon.damageType):(strikeVariant(instance.actionId)?.weapon?.(weapon)??weapon).damageType);
   const suplexExtra=instance.actionId===SUPLEX&&critical?[{amount:roll(6)+roll(6),type:'bludgeoning' as const}]:[];
   // A Strike whose whole damage is persistent has nothing to roll at once.
   const harmless=!!shot?.noDamage||!!strikeVariant(instance.actionId)?.noDamage;
   const packets=harmless||weapon.damageDice===0?[{amount:0,type:primaryType}]:groupDamage(aquaticNonFireComponents(attacker,geometry.tileMap,[
     {amount:primary,type:primaryType,precision:Math.min(primary,damage.precisionDmg)},
     ...damage.extraPackets,
     ...suplexExtra,
     ...(splash?.primary??[])
   ].map(p=>converted?{...p,type:converted}:instance.actionId===FORCE_FLING?forceFlingPacket(p):p)));
   const amount=packets.reduce((n,p)=>n+p.amount,0);
   const planned=planStrikeAffliction(attacker,weapon,target,geometry,mode,instance.actionId);
   const affliction=planned&&attacker.side==='pc'?{...planned,injury:packets.some(p=>(p.type==='piercing'||p.type==='slashing')&&p.amount>0),critical}:planned;
   const saveRider=planStrikeSaveRider(attacker,weapon,geometry,critical,target);
   const ammunition=planStrikeAmmunition(attacker,weaponId,targetId,critical,plan.blastCorner,plan.natural+plan.bonus);
   const damagePlan:PendingStrikeDamage={
     ...(instance.actionId===TIGER_SLASH_PUSH?{tigerPushWeaponId:weaponId}:{}),
     ...(submergedWaterFootprint(target,geometry.tileMap)?{aquaticResistance:true}:{}),
     ...(affliction?{affliction}:{}),
     ...(saveRider?{saveRider}:{}),
     ...(drains?.heals?{drains:drains.type}:{}),
     ...(ammunition?{ammunition}:{}),
     ...(instance.actionId===STRIKE&&instance.mode!=='subordinate'&&!splash?{crashStrike:{weaponId,targetId}}:{}),
     targetId,
     damageType:primaryType,
     ...(!weapon.isRanged&&ownsCleave(attacker)?{cleaves:true as const}:{}),
     ...(!historyTurn&&retaliation?{strikeWeaponId:weaponId}:{}),
     packets,
     persistent:weaponRuneGrants(weapon,'merciful')||harmless?[]:aquaticNonFireComponents(attacker,geometry.tileMap,[...damage.persistentOnHit,...(specialization?.persistent??[])].map(p=>converted?{...p,type:converted}:instance.actionId===FORCE_FLING?{...p,type:forceFlingDamageType(p.type)}:p)),
     critical,
     attackerId:attacker.id,
     turnOwnerId:geometry.turnOwnerId,
     ...(splashFollowup?{splashFollowup}:{}),
     ...(criticalFollowup?{criticalFollowup}:{}),
     ...(()=>{const press=planPressMove(instance.actionId,attacker,target,weaponId,check.degree,plan.pressMove);return press?{pressMove:press}:{};})(),
     ...(critical&&ownsCorrosiveShieldEffect(attacker,weapon)?{criticalEquipmentWeaponId:weaponId}:{}),
     ...(critical&&!harmless&&damage.shockArcDamage>0?{shockArcDamage:damage.shockArcDamage,...(plan.criticalChoice?.arcTargetIds?{shockArcTargetIds:plan.criticalChoice.arcTargetIds}:{})}:{}),
     boneArmor:packets.some(p=>p.type==='bludgeoning')?planBoneArmor(target,working,geometry.tileMap):undefined,
     nonlethal:weaponRuneGrants(weapon,'merciful')||(strikeLethality(weapon,plan.nonlethal,attacker).nonlethal&&(!damage.extraPackets.length||damage.hallowedOnly||damage.cascadeOnly)&&damage.runeBonus===0&&damage.persistentOnHit.length===0&&!(specialization?.persistent?.length)),
     damageSource:instance.actionId===FORCE_FLING?{magical:true}:bindStrikePhysicalDefense(attacker,original,packets,propertyRuneDamageSource(original,actionTraitSource(strikeDamageSource(attacker,strikeVariant(instance.actionId)?.weapon?.(original)??original,{requireCompleteContext:true,verifiedPublishedRangedContext:publishedRangedDamageContext(attacker,weapon,geometry.encounter),targetId:target.id,mixed:(suplexExtra.length>0&&primaryType!=='bludgeoning')||(damage.extraPackets.length>damage.weaponComponentPackets&&!damage.hallowedOnly&&!damage.enemyRiderOnly&&!(damage.extraPackets.length===1&&damage.extraPackets[0].type==='spirit'&&spiritRageGhostTouch(attacker,weapon))&&!(damage.extraPackets.length>0&&damage.extraPackets.length===damage.propertyRunePackets&&weaponRuneGrants(weapon,'ghostTouch')))||damage.runeBonus>0||damage.supportConditionsToApply.length>0,magicalLight:shadowStrikeLight(
       attacker,
       target,
       state,
       geometry.encounter,
       geometry.tileMap,
       combatLightsForState(geometry.lightSources,state),
       geometry.darknessZones
     )}),attacker,[...strikeVariant(instance.actionId)?.traits??[],...(plan.magicalStrike?['arcane']:[])])),mode,instance.actionId)
   };
   if(coatingSparesTarget(attacker,weaponId,target.traits)){damagePlan.packets=packets.map(p=>({type:p.type,amount:0}));damagePlan.persistent=[];}
   events.push(event(instance,'damage.before',targetId,{amount,packets:json(packets),critical,weaponDiceOverrideIds:json(damage.weaponDiceOverrideIds),damageAlterationTrace:json(damage.damageAlterationTrace??[])}));
   if(deferDamage)return {status:'continue' as const,changes,events,trace:[],state:working,damagePlan};
   const finished=finishStrikeDamage(working,instance,damagePlan,random,geometry.regeneration,geometry);
   changes.push(...finished.changes);events.push(...finished.events);working=finished.state;
 }
 // A piece that goes off where it lands does so on a miss as well.
 const stray=check.degree==='failure'?planStrikeAmmunition(attacker,weaponId,targetId,false,undefined,undefined,true):undefined;
 if(stray){
   const shot=settleStrikeAmmunition(working,instance,stray,{vitality:false,damage:false},geometry,random);
   changes.push(...shot.changes);events.push(...shot.events);working=shot.state;
 }
 // Failure effects that deal half of a precision dice pool: Certain
 // Stratagem and Confident Finisher (each halved separately).
 const missPools=[{dice:certainStratagemDice(attacker,useInt,check.degree),divisor:2},{dice:confidentFailureDice(attacker,instance.actionId,check.degree),divisor:confidentFailureDivisor(attacker)}].filter(p=>p.dice>0);
 // Weapon adept: Implement's Interruption still grazes on a failure.
 const graze=check.degree==='failure'&&instance.mode==='reaction'&&instance.id.includes(IMPLEMENTS_INTERRUPTION)?weaponAdeptMissDamage(attacker):check.degree==='failure'&&!defense.intercepted?strikeVariant(instance.actionId)?.failureDamage?.(attacker,weapon)??0:0;
 if((missPools.length||graze)&&!coatingSparesTarget(attacker,weaponId,target.traits)&&(!splash||attacker.side==='pc')){
   const amount=missPools.reduce((sum,{dice,divisor})=>sum+Math.floor(Array.from({length:dice},()=>roll(6)).reduce((n,v)=>n+v,0)/divisor),0)+graze;
   if(amount>0){
     const packets:DamagePacket[]=[{type:weapon.damageType,amount,precision:amount-graze}];
     const damagePlan:PendingStrikeDamage={
       ...(splashFollowup?{splashFollowup}:{}),
       targetId,
       damageType:weapon.damageType,
       packets,
       persistent:[],
       critical:false,
       attackerId:attacker.id,
       turnOwnerId:geometry.turnOwnerId,
       nonlethal:strikeLethality(weapon,plan.nonlethal,attacker).nonlethal,
       damageSource:strikeDamageSource(attacker,weapon,{targetId,requireCompleteContext:true,verifiedPublishedRangedContext:publishedRangedDamageContext(attacker,weapon,geometry.encounter)})
     };
     events.push(event(instance,'damage.before',targetId,{amount,packets:json(packets),critical:false}));
     if(deferDamage)return {status:'continue' as const,changes,events,trace:[],state:working,damagePlan};
     const finished=finishStrikeDamage(working,instance,damagePlan,random,geometry.regeneration,geometry);
     changes.push(...finished.changes);events.push(...finished.events);working=finished.state;
   }
 }
 if(deferDamage&&splashFollowup)return {status:'continue' as const,changes,events,trace:[],state:working,splashFollowup};
 if(splash?.recipients.length){
   const settled=settleStrikeSplash(working,instance,attacker,target,weapon,splash.recipients,geometry,random);
   changes.push(...settled.changes);events.push(...settled.events);working=settled.state;
 }
 return {status:'continue' as const,changes,events,trace:[],state:working};
}
