import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {hasCondition} from '../combat/conditionState';
import {RENEWABLE_SHIELD,nativePrimitiveRenewableShield} from './nativePrimitiveRenewableShield';
import {ACTION_OBLIGATION,nativePrimitiveActionObligation} from './nativePrimitiveActionObligation';
import {HEAL_SOURCE} from './vitalityRiders';
import {CHARMED_ISSUE,charmedBy} from '../combat/charmed';
import {vanishedAtSpell} from './spellAnswer';
import {SEND_ITEM_LEAF} from './thoughtfulGift';
import {tetheredCreature} from './astralTether';
import {warpedCaster,warpedState,type WarpPoint} from './warpSpace';
import {isOffGuardAgainst} from '../combat/defensiveGeometry';
import {spellReachFt} from '../combat/distortionLens';
import {wieldedHealSpellBonus} from '../imports/wieldedItems';
import {channelersStanceHealingBonus} from './classFeatsL4NonCoreCasters';
import {meddlingSpellDamage} from './meddlingFutures';
import {movementAllowanceFt} from '../combat/reachability';
import {mayChooseSurvival} from '../effects/survivalReaction';
import {checkCreatureLine} from '../combat/visibility';
import {heldItemAttackChange,applyHeldItemAttackChange,HELD_ITEM_VULNERABILITY_DAMAGE} from './heldItemVulnerability';
import {dieRollerFromRandom} from '../resolution/checks';
import {createStrikeWindows} from './strikeWindows';
import {elementalResonanceModifiers} from './lowLevelMonsterPassives';
import {nativePrimitiveAttackWard,type NativeAttackWardReview} from './nativePrimitiveAttackWard';
import {attackWardIssue,attackWardTurnId} from './attackWard';
import {nativePrimitiveWeaponStrikeDamage,type NativeWeaponStrikeDamageReview} from './nativePrimitiveWeaponStrikeDamage';
import {reviewedDamageHealingMark} from './damageTriggeredHealing';
import {creatureAquaticPhysiology} from '../combat/aquaticPhysiology';
import {compiledSpellEventValue,HEALERS_BLESSING_SOURCE,VITALITY_HEALING_INCREMENT} from '../effects/compiledEffects';
import {spellConditionIdentities} from './spellConditionIdentities';
import {nativePrimitiveAffliction,NATIVE_AFFLICTION_CHANGE,type NativeAfflictionReview} from './nativePrimitiveAffliction';
import {nativePrimitiveImpalement,NATIVE_IMPALEMENT_CHANGE,type NativeImpalementReview} from './nativePrimitiveImpalement';
import {spellManeuverOf} from '../spellcasting/spellManeuver';
import {FORBIDDEN_LOCK_CHANGE,immuneToForbiddenThought,nativePrimitiveForbiddenThought} from './forbiddenThoughtLock';
import {isForbiddenThought} from '../spellcasting/forbiddenThought';
import {GRANTED_MOVE,GRANTED_MOVE_CHANGE,nativePrimitiveGrantedMove,type GrantedMove} from './nativePrimitiveGrantedMove';
import {GRANTED_ESCAPE,GRANTED_ESCAPE_CHANGE,HIGHEST_ATTR_CURSE_CHANGE,HIGHEST_ATTR_CURSE_LEAF,RECALL_BURST_CHANGE,RECALL_BURST_LEAF,nativeGrantedEscape,nativeHighestAttributeCurse,nativeRecallBurst} from './nativePrimitiveTacticalLeaves';
import {nativePrimitiveManeuver,NATIVE_MANEUVER_CHANGE} from './nativePrimitiveManeuver';
import {nativePrimitiveLodgedProjectile,NATIVE_LODGED_PROJECTILE_CHANGE,type NativeLodgedProjectileReview} from './nativePrimitiveLodgedProjectile';
import {spellConditionIdentities as ids} from './spellConditionIdentities';
import {armedDefenseModifiers} from './armedDefense';
import {nativePrimitiveSpellImmunity,type NativeSpellImmunityReview} from './nativePrimitiveSpellImmunity';
import {nativePrimitiveLightCounteract,LIGHT_COUNTERACT_CHANGE,type NativeLightCounteractReview} from './nativePrimitiveLightCounteract';
import {planRayLightCounteract} from './lightCounteract';
import {combatConditionCandidates} from './combatConditionModifiers';
import {stackModifiers} from '../resolution/modifiers';
import {primitiveSpellRow} from './primitiveSpellProfile';
export {primitiveSpellRow} from './primitiveSpellProfile';
import type {Combatant,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange} from '../core/contracts';
import type {RuleRegistry} from '../core/ruleRegistry';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../core/primitiveNativeBinding';
import {nativeActionChoice} from '../core/nativeActionChoice';
import {nativeTargetSelection} from '../core/nativeTargetSelection';
import {creatureDistanceFt as chainDistanceFt,creatureSizeRank} from '../combat/gridGeometry';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {maneuverDefenseDC} from '../combat/statistics';
import {isRecord} from '../core/predicates';
import {itemActivationTraits} from '../spellcasting/itemSpellActivation';
import {repeatTraits} from './spellDisruption';
import { SUSTAINED_REPEAT_CHANGE, applySustainedRepeat, heldRepeatTarget, sustainedRepeatChange, repeatCastId } from './sustainedRepeat';
import {FLANKING_ILLUSION_LEAF,FLANKING_ILLUSION_CHANGE,MAGIC_SENSE_LEAF,MAGIC_SENSE_CHANGE,COMMUNICATE_LEAF,COMMUNICATE_CHANGE,SEND_ITEM_CHANGE,nativeSendItem,nativeFlankingIllusion,nativeMagicSense,nativeCommunicate,disbeliefMark,alreadyDisbelieves,type IllusionChoice} from './nativePsychicLeaves';
import {wieldedDamageTypes} from './weaponStrikeProgram';
import {itemSpellAttack,itemSpellDC} from './itemSpellStatistics';
import {hasPrimitiveRecurringHealing,isPrimitiveGroupedAttack} from '../../compendium/primitiveSpellDisplay';
import {resolveSpellDC,spellAttackAC} from './spellChecks';
import {nativePrimitiveConditionCounteract,CONDITION_COUNTERACT_CHANGE,type NativeConditionCounteractReview} from './nativePrimitiveConditionCounteract';
import {JINXED_ATTACK,applyJinxedAttack} from './jinxedAttack';
import {VESSEL_DEFENSE,applyVesselDefense} from './vesselDefenses';
import {settleSpiritShieldDamage,applySpiritShieldDamage,SPIRIT_SHIELD_DAMAGE} from './spiritShieldRetaliation';
import {championDevotionStatistic} from '../progression/champion';
import {athleticsTargetSizeAllowed,targetHasDisarmableWeapon} from '../combat/athleticsManeuvers';
import {nativePrimitiveSpellAttack,type NativeSpellAttackReview} from './nativePrimitiveSpellAttack';
import {nativePrimitiveDamage,type NativeDamageReview} from './nativePrimitiveDamage';
import {nativePrimitiveTimedModifier,type NativeTimedModifierReview} from './nativePrimitiveTimedModifier';
import {nativePrimitiveRecurringHealing,type NativeRecurringHealingReview} from './nativePrimitiveRecurringHealing';
import {nativePrimitiveTimedDefense,type NativeTimedDefenseReview} from './nativePrimitiveTimedDefense';
import {nativePrimitiveHealing,type NativeHealingReview} from './nativePrimitiveHealing';
import {nativePrimitiveCondition,type NativeConditionReview} from './nativePrimitiveCondition';
import {nativePrimitivePredicate,type NativePredicateReview} from './nativePrimitivePredicate';
import {nativePrimitiveSharedRoll,type NativeSharedRollReview} from './nativePrimitiveSharedRoll';
import {nativePrimitiveSave,applyNativeSaveResponseChange,NATIVE_SAVE_RESPONSE,type NativeSaveReview} from './nativePrimitiveSave';
import {nativePrimitiveForcedMovement,type NativeForcedMovementReview} from './nativePrimitiveForcedMovement';
import {nativePrimitiveTeleport,TELEPORT_CHANGE,type NativeTeleportReview} from './nativePrimitiveTeleport';
import {nativePrimitivePersistentRecovery,NATIVE_PERSISTENT_RECOVERY,type NativePersistentRecoveryReview} from './nativePrimitivePersistentRecovery';
import {nativePrimitiveTemporaryHp,type NativeTemporaryHpReview} from './nativePrimitiveTemporaryHp';
import {visualDiversionBinding} from './createDiversion';
import {resolvePaidSkillDefenseChild} from './skillDefenseEffects';
import {nativePrimitiveStabilize,type NativeStabilizeReview} from './nativePrimitiveStabilize';
import {nativePrimitiveIllumination,type NativeIlluminationReview} from './nativePrimitiveIllumination';
import {LINKED_CONDITION_CHANGE,nativePrimitiveLinkedCondition,type NativeLinkedConditionReview} from './nativePrimitiveLinkedCondition';
import {nativePrimitiveArmedCheckBonus,type NativeArmedCheckBonusReview} from './nativePrimitiveArmedCheckBonus';
import {nativePrimitiveNextAttackFortune,type NativeNextAttackFortuneReview} from './nativePrimitiveNextAttackFortune';
import {nativePrimitiveWeaponRuneUpgrade,type NativeWeaponRuneUpgradeReview} from './nativePrimitiveWeaponRuneUpgrade';
import type {SpellCastDebitResult} from './spellCastDebit';
import type {StrikeGeometry} from './atomicStrike';
import {getTargetVisibilityState} from '../../combatEngine';
import {combatLightsForState} from './wispAbilities';
import {validateSpellPoint,validateSpellReach} from './spellTargeting';
import {primitiveLinkedRecipient} from './primitiveSpellRecipients';
export {primitiveEmanationTargets,primitiveLinkedRecipient} from './primitiveSpellRecipients';
import {blessAttackModifiers} from './combatReadProjection';
import {nativeRegenerationIssue} from './nativeRegenerationAuthority';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import {sorcerousPotency,vitalityRecipientMode,isLiving,receivesVoidHealing,vitalSpellDice,canReceiveVitalDamage} from '../../spellEffects';
import {spellStatusBonus} from './spellStatusBonus';
import {saveResponsePossible} from './nativeSaveResponses';
import {reviewedAuraCheckClock,combatEffectClock} from './reviewedAuraBoundary';
import {nativePrimitiveSplash,NATIVE_SPLASH_CHANGE,type NativeSplashReview} from './nativePrimitiveSplash';
import {nativePrimitiveGuardianTree,type NativeGuardianTreeReview} from './nativePrimitiveGuardianTree';
import {SPELL_TREE_CHANGE} from './timberSentinelStock';
import {boundSpellArea,type SpellAreaBinding} from '../imports/compiledSpellAreas';
import {rememberAreaHit} from './creatureSaveAuras';
import {nativePrimitiveTerrain,NATIVE_TERRAIN_CHANGE,type NativeTerrainReview,type NativeTerrainArea} from './nativePrimitiveTerrain';

type Review=NativeTeleportReview&NativePersistentRecoveryReview&NativeSplashReview&NativeGuardianTreeReview&NativeAfflictionReview&NativeLinkedConditionReview&NativeConditionCounteractReview&NativeWeaponStrikeDamageReview&NativeAttackWardReview&NativeLodgedProjectileReview&NativeImpalementReview&NativeSpellAttackReview&NativeDamageReview&NativeHealingReview&NativeConditionReview&NativeSaveReview&NativeTimedModifierReview&NativeTimedDefenseReview&NativeRecurringHealingReview&NativePredicateReview&NativeSharedRollReview&NativeForcedMovementReview&NativeTemporaryHpReview&NativeTerrainReview&NativeStabilizeReview&NativeLightCounteractReview&NativeIlluminationReview&NativeArmedCheckBonusReview&NativeNextAttackFortuneReview&NativeWeaponRuneUpgradeReview&NativeSpellImmunityReview;
type BoundPlan=NonNullable<ReturnType<typeof primitiveSpellRow>>;
type Debit=Extract<SpellCastDebitResult,{ok:true}>;
/** Focus casts use the primary or class-owned devotion statistic; never fabricate a DC. */
function ownedSpellStatistic(actor:Combatant,plan:Debit):{attackBonus:number;ability?:SpellcasterProfile['ability'];spellDC?:number}|undefined{
 if(plan.spell.itemActivation)return itemSpellAttack(plan.spell,actor);
 if(plan.publishedStatistic)return plan.publishedStatistic;
 if(plan.spell.isInnate){
  const sc=actor.spellcasters?.[plan.casterIndex];
  return sc?.castingType==='innate'&&(plan.castKind==='innate'||plan.castKind==='cantrip')?sc:undefined;
 }
 const devotion=championDevotionStatistic(actor.className,plan.spell.name,plan.spell.isFocus===true,actor.level,actor.playerAttributes?.cha);
 return devotion??actor.spellcasters?.[plan.casterIndex>=0?plan.casterIndex:plan.castKind==='focus'||(plan.castKind==='cantrip'||plan.castKind==='repeat')&&plan.spell.isFocus?actor.spellcasters.findIndex(c=>!c.activates):-1];
}
/** A counteract modifier is the spell attack modifier. An item that states only a spell DC gives it as that DC minus 10. */
function counteractModifier(origin:Combatant,plan:Debit):number|undefined{
 const own=ownedSpellStatistic(origin,plan)?.attackBonus;
 if(own!==undefined||!plan.spell.itemActivation)return own;
 const dc=itemSpellDC(plan.spell,origin,true);
 return dc===undefined?undefined:dc-10;
}
/** Unknown respiration is not equivalent to breathing or not breathing. */
// A sanctified spell from a holy or unholy caster gains that trait. Only a recipient
// with a weakness or resistance to the gained trait needs more than that.
const sanctifiedVsHoly=(traits:readonly string[],caster:Pick<Combatant,'traits'>,target:Pick<Combatant,'weaknesses'|'resistances'>)=>{
 const kind=sanctifiedTrait(traits,caster);
 return !!kind&&[...(target.weaknesses??[]),...(target.resistances??[])].some(w=>String(w.type).trim().toLowerCase()===kind);
};
export const sanctifiedTrait=(traits:readonly string[],caster:Pick<Combatant,'traits'>):'holy'|'unholy'|undefined=>{
 if(!traits.includes('sanctified'))return;
 const t=caster.traits?.map(x=>x.toLowerCase())??[];
 return t.includes('holy')&&!t.includes('unholy')?'holy':t.includes('unholy')&&!t.includes('holy')?'unholy':undefined;
};
export function recipientBreathing(actor:Combatant):boolean|undefined{
 const physiology=actor.aquaticBreathing??creatureAquaticPhysiology(actor);
 return physiology===undefined?undefined:physiology!=='none';
}
/** Only single-recipient attack programs have a shared root ward window. */
export function supportsNativeSpellAttackWard(profile:BoundPlan,deliveryId?:string):boolean{
 return profile.row.traits.includes('attack')&&profile.maxTargets===1&&!profile.area&&!profile.emanation&&!profile.areaTerrain&&!profile.linkedRecipient&&!profile.secondaryRecipientId&&!deliveryId;
}
export function primitiveSpellIssue(state:readonly Combatant[],caster:Combatant,target:Combatant,spell:SpellEntry,plan:Debit,profile:BoundPlan,g:StrikeGeometry,deliveryId?:string){
 // Single-recipient spell attacks use the same ward save owner as Strikes.
 // Other attack programs still fail closed rather than ignoring the ward.
 if(caster.side!==target.side&&charmedBy(caster,target.id))return CHARMED_ISSUE;
 if(profile.row.traits.includes('attack')){const ward=attackWardIssue(state,caster.id,target.id,attackWardTurnId(g.round,g.turnOwnerId),supportsNativeSpellAttackWard(profile,deliveryId));if(ward)return ward;}
 if(profile.row.areaBreathingOnly===true&&recipientBreathing(target)===undefined)return 'Unknown recipient respiration';
 if(('conditionalDice' in profile.row||profile.row.areaTraitPersistent===true||!!profile.row.areaWorseSaveTraits)&&(!Array.isArray(target.traits)||!target.traits.every(t=>typeof t==='string')))return 'Unknown recipient traits';
 if(profile.row.lightCounteraction==='ray'){try{planRayLightCounteract(state,caster,target,g.lightSources,g.tileMap);}catch(e){return e instanceof Error?e.message:String(e);}}
 if(profile.secondaryRecipientId){
  const ally=state.find(a=>a.id===profile.secondaryRecipientId);
  if(!isLiving(target)||!ally||ally.defeated||ally.side!==caster.side||ally.masterCombatantId||ally.id!==caster.id&&!validateSpellPoint(caster,ally,profile.rangeFt,g.encounter,g.tileMap).ok)return 'Invalid damage-conditioned healing recipient';
 }
 if(profile.chosenFoeId){
  const foe=state.find(a=>a.id===profile.chosenFoeId);
  if(!foe||foe.defeated||(foe.side==='enemy')===(caster.side==='enemy')||!validateSpellPoint(caster,foe,profile.rangeFt,g.encounter,g.tileMap).ok)return 'Choose an enemy in range';
 }
 if((profile.row.delivery||profile.row.linkedCondition&&profile.row.targetText==='1 ally and 1 enemy')&&target.id===caster.id)return 'Requires an ally other than the caster';
 if(profile.linkedRecipient&&primitiveLinkedRecipient(state,caster.id,profile)?.id!==target.id)return 'Requires owned linked recipient';
 if(profile.row.target==='self'&&target.id!==caster.id)return 'Requires self recipient';
 if('weaponEcho' in profile.row&&profile.row.weaponEcho===true&&!spell.sustainedRepeat){const types=wieldedDamageTypes(caster);if(!types.length||profile.programChoice!=='spirit'&&!types.includes(profile.programChoice!))return 'You have no weapon of that damage type';}
 if(spell.itemActivation?.recipient==='bearer'&&target.id!==caster.id)return 'The activated item affects only its bearer';
 if((caster.side!=='pc'&&!plan.publishedStatistic)||(profile.vitality?vitalityRecipientMode(profile.vitality.energy,target,target.side===caster.side,profile.emanation,profile.vitality.castigation)==='none':profile.area||profile.spellEffectCounteract?false:profile.row.target==='enemy'?((target.side==='enemy')===(caster.side==='enemy'))||caster.id===target.id:profile.row.target==='creature'?caster.id===target.id:target.side!==caster.side)||!profile.linkedRecipient&&!profile.emanation&&!profile.area&&caster.id!==target.id&&!deliveryId&&!validateSpellReach(spell,caster,target,spellReachFt(state,caster,target,spell,profile.rangeFt),g.encounter,g.tileMap).ok)return 'Invalid primitive spell target';
 if('livingRecipientOnly' in profile.row&&profile.row.livingRecipientOnly===true&&!isLiving(target))return 'Requires living recipient for the implemented spell profile';
 if('requiresPerceivingOrigin' in profile.row&&profile.row.requiresPerceivingOrigin===true&&hasCondition(target,'Blinded')&&hasCondition(target,'Deafened'))return 'Target must be able to see, hear, or otherwise understand you';
 if(profile.row.targetText==='1 creature that is undead or otherwise has void healing'&&!(spell.damageType==='vitality'?canReceiveVitalDamage('vitality',target):receivesVoidHealing(target)))return 'Requires undead or void-healing recipient';
 if(profile.row.targetText==='1 creature with a land Speed greater than yours'&&movementAllowanceFt(target,state,'stride',undefined,5,g.nowSeconds)<=movementAllowanceFt(caster,state,'stride',undefined,5,g.nowSeconds))return 'Requires a target faster than the caster';
 if(profile.row.targetText==='1 living or undead creature'&&!isLiving(target)&&!target.traits?.some(t=>t.toLowerCase()==='undead'))return 'Requires living or undead recipient';
 if(['1 willing undead creature','1 undead creature'].includes(profile.row.targetText)&&!target.traits?.some(t=>t.toLowerCase()==='undead'))return 'Requires undead recipient';
 if(('actionTargets' in profile.row&&profile.row.actionTargets||['1 living creature','1 willing living creature','1 living creature that has a soul'].includes(profile.row.targetText))&&!isLiving(target)&&!(profile.row.target==='enemy'&&profile.row.targetText==='1 living creature'&&spell.damageType==='void'&&canReceiveVitalDamage('void',target)))return 'Requires living recipient';
 if(profile.row.targetText==='1 creature of Medium size or smaller'&&creatureSizeRank(target.size)>creatureSizeRank('Medium'))return 'Requires a Medium or smaller creature';
 const held=heldRepeatTarget(caster,spell);
 if(held!==undefined&&held!==target.id)return 'Only the creature this spell already holds';
 if(isForbiddenThought(profile.row.sourceId)&&immuneToForbiddenThought(target,caster.id,g.encounter.id))return 'Temporarily immune to Forbidden Thought';
 const maneuver=spellManeuverOf(profile.steps);
 if(maneuver&&!target.saves)return 'Target save statistics unavailable';
 if(maneuver&&maneuver!=='disarm'&&!athleticsTargetSizeAllowed(caster,target,maneuver))return 'The target is more than one size larger than you';
 if(maneuver==='disarm'&&!targetHasDisarmableWeapon(target))return 'The target holds nothing to Disarm';
 // Companions, familiars, eidolons, mounts and riders are ordinary casters and recipients; shared
 // Hit Points take one effect once in the damage owner, and a rider's Reflex penalty is a statistic.
 if(target.mergedFamiliar)return 'Linked actors not migrated';
 // Recheck aura membership after commit.
 if(state.some(a=>a.compiledEffects?.groups.some(k=>k.auraParent))&&!g.reviewedAuras)return 'Missing reviewed aura authority';
 // Regeneration runs through the damage owner when the encounter supplies its grants.
 const regen=nativeRegenerationIssue(state,g.encounter?.id,g.regeneration);if(regen)return regen;
 const damaging=profile.vitality?vitalityRecipientMode(profile.vitality.energy,target,target.side===caster.side,profile.emanation,profile.vitality.castigation)==='damage':profile.row.target==='enemy'&&!profile.spellEffectCounteract||!!profile.area;
 if(profile.vitality&&!profile.vitality.touch&&damaging&&caster.feats?.some(f=>f.name.toLowerCase()==='panic the dead')&&profile.vitality.energy==='vitality')return 'Owned damage rider not migrated';
 // Before-damage reactions and Orc Ferocity open the ordinary damage windows when the board offers them.
 // Party spell attacks only target enemies, who are never offered Nimble Dodge.
 if(damaging&&(unresolvedDamageReaction(state,target.id,true,g.defensiveWindows===true)||!g.defensiveWindows&&mayChooseSurvival(target)))return 'Defensive response needs reaction windows';
 if(profile.row.traits.includes('attack')){
  const sc=ownedSpellStatistic(caster,plan);
  if(!sc||!Number.isSafeInteger(sc.attackBonus)||sanctifiedVsHoly(profile.row.traits,caster,target))return 'Attack statistic or sanctification not migrated';
  // Failed targeting must still count as an attack. Retain the existing route
  // until the native gate has that shared attack-attempt transition.
  // A target that this very cast turned invisible has had its flat check already.
  if(!vanishedAtSpell(target)&&getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).flatCheckDC)return 'Attack targeting flat check not migrated';
 }
 const saveType=profile.vitality?(damaging?'fortitude':undefined):spell.saveType;
 // Save responses open the ordinary save windows when the board offers them.
 if(saveType&&!g.outcomeWindows&&saveResponsePossible(target,{save:saveType,traits:spell.traits??[],magical:true,spell:true}))return 'Save response needs reaction windows';
}
/** The compiled ActionResolver owns payment and publication. */
export function bindPrimitiveSpellAction(rules:RuleRegistry,actionId:string,profile:BoundPlan,plan:Debit,owner:Combatant,g:StrikeGeometry,allocatedCounts?:ReadonlyMap<string,number>,areaCover?:ReadonlyMap<string,number>,areaCells?:NativeTerrainArea,deliveryId?:string,gustingTail?:EffectDefinition,areaGroupCover?:ReadonlyMap<string,ReadonlyMap<string,number>>,extraActions=0,chosen:{bonusType?:string;aim?:{x:number;y:number};grantedMove?:GrantedMove;illusion?:IllusionChoice;warpFrom?:WarpPoint;tether?:boolean;sendItem?:string}={}){
 const {row,rank,steps}=profile,spell=plan.spell;
 const statistic=spell.itemActivation?undefined:ownedSpellStatistic(owner,plan);
 const castDC=spell.itemActivation?itemSpellDC(spell,owner,row.target==='enemy'||!!profile.area&&!profile.vitality):statistic?.spellDC!==undefined?resolveSpellDC(owner,statistic.spellDC,statistic.ability,[],row.target==='enemy'||!!profile.area&&!profile.vitality).total:undefined;
 const sharedStep=steps.find(s=>isRecord(s)&&s.primitive==='check.roll'&&isRecord(s.input)&&s.input.kind==='amount');
 const sharedRollInput=isRecord(sharedStep)&&isRecord(sharedStep.input)?sharedStep.input:undefined;
 const sharedFormula=typeof sharedRollInput?.formula==='string'?[sharedRollInput.formula]:Array.isArray(sharedRollInput?.formulas)?sharedRollInput.formulas as string[]:undefined;
 const traits=spell.itemActivation&&spell.itemActivation.mode!=='spellheart'?itemActivationTraits(row.traits,spell.itemActivation):[...new Set([...repeatTraits(spell,row.traits),...(row.castTraits??[]),...(profile.vitality&&profile.cost>=2?['concentrate']:[]),...(sanctifiedTrait(row.traits,owner)?[sanctifiedTrait(row.traits,owner)!]:[])])];
 const action:PrimitiveActionReview['action']={id:actionId,source:{id:row.sourceId,kind:'spell',name:row.name,origin:row.publication},traits:{spell:traits.map(id=>({id})),action:traits.map(id=>({id}))},target:{kind:profile.areaTerrain||profile.area||profile.emanation?'area':'creature',min:profile.minTargets,max:profile.maxTargets,...(profile.multiArea?{groups:profile.multiArea.keys.map(key=>({key,min:0,max:128})),groupOverlap:profile.multiArea.overlap}:{})},costs:[{id:actionId+':actions',resource:'actions',amount:profile.cost}]};
 const lookup=(id:string)=>rules.action(id);
 const eligible=(state:readonly Combatant[],originId:string,targetId:string)=>{
  state=warpedState(state,owner.id,chosen.warpFrom,g.tileMap);
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  return !!origin&&!!target&&!primitiveSpellIssue(state,origin,target,spell,plan,profile,g,deliveryId);
 };
 const attack=nativePrimitiveSpellAttack(lookup,(state,origin,target,_source,rangeMode,offGuard,defense)=>{
  if(!eligible(state,origin.id,target.id))return;
  const sc=ownedSpellStatistic(origin,plan);if(!sc)return;
  const effectClock=g.reviewedAuras?reviewedAuraCheckClock(state,g.encounter,g.tileMap,g.reviewedAuras):{encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
  const against=defense&&maneuverDefenseDC(target,defense==='trip'||defense==='disarm'?'reflex':'fortitude',defense);
  const ac=against!==undefined?{ac:against,circumstanceBonus:0}:
   // Cover is measured from a warped square; flanking still needs the caster beside the target.
   chosen.warpFrom?spellAttackAC(target,warpedCaster(origin,chosen.warpFrom,g.tileMap),[...warpedState(state,origin.id,chosen.warpFrom,g.tileMap)],g.tileMap,spell,effectClock,true,armedDefenseModifiers(target,'targeted-spell'),offGuard||rangeMode==='melee'&&isOffGuardAgainst(target,origin,[...state],true).offGuard):
   spellAttackAC(target,origin,[...state],g.tileMap,spell,effectClock,rangeMode==='ranged',armedDefenseModifiers(target,'targeted-spell'),offGuard);
  return {ordinaryRollAuthorized:true,attackBonus:sc.attackBonus,...(sc.ability?{attribute:sc.ability}:{}),ac:ac.ac,circumstanceBonus:ac.circumstanceBonus,context:{onOwnTurn:true,effectClock,extra:[...elementalResonanceModifiers(origin,state,traits,g.tileMap),...blessAttackModifiers(state,origin,g.tileMap)]}};
 },g);
 const damage=nativePrimitiveDamage(lookup,(state,origin,target)=>{
  if(!eligible(state,origin.id,target.id))return;
  const amount=spellStatusBonus(state,origin,spell,plan,rank,traits,g.tileMap);
  const damageHealingMark=reviewedDamageHealingMark(row.sourceId,row.sourceFingerprint,rank);
  return {ordinarySettlementAuthorized:true,area:!!(profile.area||profile.emanation),responseWindows:g.defensiveWindows===true,...(supportsNativeSpellAttackWard(profile,deliveryId)&&!spell.saveType?{automaticShieldAttack:g}:{}),...(g.regeneration?.grants.length?{regeneration:g.regeneration}:{}),...(damageHealingMark?{damageHealingMark}:{}),saveType:profile.vitality?'fortitude':spell.saveType,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds,spellDamageBonus:{amount,rank,...(chosen.bonusType?{type:chosen.bonusType}:{})},...(plan.publishedStatistic?{templateDamageAdjustment:plan.publishedDamageAdjustment}:{}),...(castDC!==undefined?{persistentSource:{kind:'spell' as const,rank,dc:castDC}}:{}),...(sharedFormula?{sharedFormula:sharedFormula.map(f=>profile.vitality&&f===rank+'d8'?vitalSpellDice(origin,row.name,rank):f)}:{}),...(profile.emanation||profile.area?{finishSharedArea:true as const}:{}),...(profile.vitality&&!profile.vitality.touch?{formulaOverride:{from:rank+'d8',to:vitalSpellDice(origin,row.name,rank)}}:{}),...(allocatedCounts?{allocatedCount:allocatedCounts.get(target.id)}:{})};
 },undefined,g.defensiveWindows?g:undefined,g);
 const healing=nativePrimitiveHealing(lookup,eligible,undefined,(state,originId,recipientId,source)=>{
  const target=state.find(a=>a.id===recipientId);
  // Heal's reviewed native program settles one instantaneous healing leaf per
  // recipient; repeated/recurring spells need cast-instance evidence first.
  const blessed=source.id===HEAL_SOURCE&&profile.vitality&&target&&isLiving(target)?compiledSpellEventValue(target.compiledEffects,target.id,HEALERS_BLESSING_SOURCE,VITALITY_HEALING_INCREMENT,{nowSeconds:g.nowSeconds,encounterId:g.encounter.id}):0;
  const healer=state.find(a=>a.id===originId)!;
  return Math.max(sorcerousPotency(healer,plan.castKind,rank),channelersStanceHealingBonus(healer,spell,rank),meddlingSpellDamage(healer,rank))+(source.id===HEAL_SOURCE?wieldedHealSpellBonus(healer,plan.castKind):0)+blessed;
 },(state,originId,recipientId,source,formula)=>{
  const caster=state.find(a=>a.id===originId),recipient=state.find(a=>a.id===recipientId);
  if(source.id==='spells:zNN9212H2FGfM7VS'&&formula===String(6*rank)&&caster&&recipient?.isMount&&recipient.masterCombatantId===caster.id&&ownsReviewedClassFeat(caster,{source:'feats:LnSMRHjMArCkE4w1',name:'Heal Mount',className:'champion',level:8},true))return String(10*rank);
  if(!profile.vitality||profile.vitality.touch)return formula;
  const base=rank+'d8',actor=state.find(a=>a.id===originId);
  if(!actor||!formula.startsWith(base))throw Error('Unbound vitality healing formula');
  return vitalSpellDice(actor,row.name,rank)+formula.slice(base.length);
 },g.nowSeconds);
 const predicate=nativePrimitivePredicate(lookup,(state,origin,recipient,actionId,source)=>{
  const actor=state.find(a=>a.id===recipient),caster=state.find(a=>a.id===origin);
 if(!(profile.vitality||profile.area)||!actor||!caster||!eligible(state,origin,recipient))return;
  // For single-recipient Heal/Harm, select exactly one branch using the
  // same polarity admission as targeting. Area and non-vitality facts retain
  // actual physiology; do not turn the Oracle into an undead creature.
  const mode=profile.vitality&&!profile.emanation?vitalityRecipientMode(profile.vitality.energy,actor,actor.side===caster.side,false,profile.vitality.castigation):undefined;
  // Divine Castigation: an opposing-trait recipient of an area cast takes the damage branch.
  const castigated=!!profile.vitality?.castigation&&!mode&&vitalityRecipientMode(profile.vitality.energy,actor,false,true,profile.vitality.castigation)==='damage'&&isLiving(actor)===(profile.vitality.energy==='vitality');
  const living=mode?mode==='heal'?(profile.vitality!.energy==='vitality'):(profile.vitality!.energy==='void'):castigated?profile.vitality!.energy==='void':isLiving(actor);
  const undead=mode?mode==='heal'?(profile.vitality!.energy==='void'):(profile.vitality!.energy==='vitality'):castigated?profile.vitality!.energy==='vitality':receivesVoidHealing(actor);
   return {context:{actorId:origin,targetIds:[recipient],actionId,source,traits:{},options:[],facts:{'composition:recipient-id':recipient,'composition:recipient-living':living,...(profile.row.areaBreathingOnly===true&&recipientBreathing(actor)!==undefined?{'composition:recipient-breathes':recipientBreathing(actor)!}:{}),'composition:recipient-undead':undead,...(Array.isArray(actor.traits)?{'composition:recipient-undead-trait':actor.traits.some(t=>t.toLowerCase()==='undead')}:{}),'composition:recipient-willing':actor.side===caster.side,'composition:recipient-self':recipient===origin}},selectors:[],knownOptions:[],completeTraits:[]};
 });
 const movement=nativePrimitiveForcedMovement(lookup,eligible,g,!!profile.area,undefined,profile.area?.type==='burst'?chosen.aim:undefined);
 // Astral Tether: the amp's benefit goes to the tethered creature.
 const tethered=chosen.tether?tetheredCreature:undefined;
 const temporaryHp=nativePrimitiveTemporaryHp(lookup,eligible,tethered,{nowSeconds:g.nowSeconds,encounterId:g.encounter.id});
 const teleport=nativePrimitiveTeleport(lookup,eligible,g);
 const assistedRecovery=nativePrimitivePersistentRecovery(lookup,eligible,{encounterId:g.encounter.id,round:g.round??1,nowSeconds:g.nowSeconds});
 const stabilize=nativePrimitiveStabilize(lookup,eligible);
 const illumination=nativePrimitiveIllumination(lookup,eligible);
 const armedBonus=nativePrimitiveArmedCheckBonus(lookup,eligible);
 const linked=nativePrimitiveLinkedCondition(lookup,eligible,g.turnOwnerId,profile.chosenFoeId,castDC);
 const splash=nativePrimitiveSplash(lookup,g);
 const ward=nativePrimitiveAttackWard(lookup,eligible,()=>castDC);
 const weaponDamage=nativePrimitiveWeaponStrikeDamage(lookup,eligible,g,caster=>ownedSpellStatistic(caster,plan)?.ability);
 const fortune=nativePrimitiveNextAttackFortune(lookup,eligible);
 const runes=nativePrimitiveWeaponRuneUpgrade(lookup,eligible),infusion=nativePrimitiveWeaponRuneUpgrade(lookup,eligible,'infusion'),property=nativePrimitiveWeaponRuneUpgrade(lookup,eligible,'property'),endTurnWeapon=nativePrimitiveWeaponRuneUpgrade(lookup,eligible,'end-turn-damage');
 const terrain=nativePrimitiveTerrain(lookup,eligible,g,areaCells,castDC,chosen.aim);
 const guardianTree=nativePrimitiveGuardianTree(lookup,g,areaCells,castDC);
 const conditionCounteract=nativePrimitiveConditionCounteract(lookup,eligible,rank,origin=>counteractModifier(origin,plan),profile.counteractEffectId);
 const lightCounteract=nativePrimitiveLightCounteract(lookup,g,rank,origin=>{const sc=ownedSpellStatistic(origin,plan);return sc?sc.attackBonus+stackModifiers(combatConditionCandidates(origin,'attack-spell',sc.ability).filter(m=>m.source!=='baned')).total:undefined;});
 const immunity=nativePrimitiveSpellImmunity(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const modifier=nativePrimitiveTimedModifier(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds},!!profile.area||!!spell.saveType||!!row.sustainRepeat);
 const recurring=nativePrimitiveRecurringHealing(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const defense=nativePrimitiveTimedDefense(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,nowSeconds:g.nowSeconds},!!profile.area);
 const affliction=nativePrimitiveAffliction(lookup,eligible,g.nowSeconds);
 const impalement=nativePrimitiveImpalement(lookup,eligible,g);
 const renewableShield=nativePrimitiveRenewableShield(lookup,eligible,g.turnOwnerId);
 const obligation=nativePrimitiveActionObligation(lookup,eligible);
 const forbidden=nativePrimitiveForbiddenThought(lookup,eligible,()=>castDC,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const grantedMove=nativePrimitiveGrantedMove(lookup,eligible,g,chosen.grantedMove);
 const grantedEscape=nativeGrantedEscape(lookup,eligible);
 const attrCurse=nativeHighestAttributeCurse(lookup,eligible,()=>castDC);
 const recallBurst=nativeRecallBurst(lookup,g);
 const spellManeuver=nativePrimitiveManeuver(lookup,eligible);
 const lodgedProjectile=nativePrimitiveLodgedProjectile(lookup,eligible);
 const condition=nativePrimitiveCondition(lookup,eligible,()=>({kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}),!!profile.area||isPrimitiveGroupedAttack(steps),false,g.nowSeconds,(state,recipient,grant)=>grant.name==='Invisible'?{...grant,affectedIds:state.filter(observer=>observer.id!==recipient.id&&!observer.defeated&&!checkCreatureLine(observer,recipient,g.tileMap).blocked&&getTargetVisibilityState(observer,recipient,g.encounter,g.tileMap,g.lightSources,g.darknessZones).state!=='hidden').map(a=>a.id)}:grant);
 const save=nativePrimitiveSave(lookup,(state,origin,target,_source,_statistic,invocation)=>{
  if(!eligible(state,origin.id,target.id))return;
  if(castDC===undefined)return;
  const dc=profile.vitality&&statistic?.spellDC!==undefined?resolveSpellDC(origin,statistic.spellDC,statistic.ability,[],vitalityRecipientMode(profile.vitality.energy,target,target.side===origin.side,profile.emanation,profile.vitality.castigation)==='damage').total:castDC;
  const groupCover=invocation.effect.recipientGroup&&areaGroupCover?.get(invocation.effect.recipientGroup);
  if(profile.multiArea&&(!groupCover||!groupCover.has(target.id)))return;
  const cover=groupCover||areaCover;
  const worseTraits=row.areaWorseSaveTraits;
  if(worseTraits&&(!Array.isArray(target.traits)||!target.traits.every(t=>typeof t==='string')))return;
  const recipientTraits=new Set((target.traits??[]).map(t=>t.toLowerCase()));
  const worse=!!worseTraits&&(worseTraits.any?.some(t=>recipientTraits.has(t))||worseTraits.all?.every(t=>recipientTraits.has(t)));
  const spellProfile=row.saveModifiers?{...spell,saveModifiers:[...(spell.saveModifiers??[]),...row.saveModifiers]}:spell;
  return {ordinaryRollAuthorized:true,dc,spellProfile,responseWindows:g.outcomeWindows===true,adjustments:{effectClock:combatEffectClock(state,g),...(worse?{degreeAdjustments:[{source:row.sourceId,shift:-1 as const}]}:{})},extra:cover?[{source:'area:cover',type:'circumstance' as const,value:cover.get(target.id)??0}]:profile.area||profile.emanation?[]:armedDefenseModifiers(target,'targeted-spell')};
 },g);
 const sharedRoll=nativePrimitiveSharedRoll(lookup,(state,origin,_source,formula)=>{if(!profile.shared)return;const actor=state.find(c=>c.id===origin);return profile.vitality&&actor&&formula===rank+'d8'?vitalSpellDice(actor,row.name,rank):formula;});
 const native=new PrimitiveNativeRegistry<Combatant[],Review>();
 native.register('choice.select',nativeActionChoice<Combatant[],Review>());
 native.register('target.select',nativeTargetSelection<Combatant[],Review>((state,v)=>state.filter(t=>!t.defeated&&eligible(state,v.action.context.actorId,t.id)).map(t=>({id:t.id,label:t.name})),(state,from,to)=>{const a=state.find(t=>t.id===from),b=state.find(t=>t.id===to);return a&&b?chainDistanceFt(a,b):undefined;}));
 native.register('roll.shared-amount',sharedRoll.contract);
 native.register('check.spell-attack',attack.contract);
 native.register('damage.apply',damage.contract);
 native.register('damage.splash',splash.contract);
 native.register('vitality.healing',healing.contract);
 native.register('condition.apply',condition.contract);
 native.register('affliction.expose',affliction.contract);
 native.register('condition.impalement',impalement.contract);
 native.register('effect.renewable-shield',renewableShield.contract);
 native.register('effect.action-obligation',obligation.contract);
 native.register('effect.forbidden-action',forbidden.contract);
 native.register(GRANTED_MOVE,grantedMove.contract);
 native.register(GRANTED_ESCAPE,grantedEscape.contract);
 native.register(HIGHEST_ATTR_CURSE_LEAF,attrCurse.contract);
 native.register(RECALL_BURST_LEAF,recallBurst.contract);
 native.register('maneuver.outcome',spellManeuver.contract);
 native.register('condition.lodged-projectile',lodgedProjectile.contract);
 native.register('check.save',save);
 native.register('context.predicate',predicate);
 native.register('modifier.timed',modifier.contract);
 native.register('effect.immunity-window',immunity.contract);
 native.register('defense.timed',defense.contract);
 native.register('healing.recurring',recurring.contract);
 native.register('movement.forced',movement.contract);
 native.register('vitality.temporary-hp',temporaryHp.contract);
 native.register('effect.assisted-persistent-recovery',assistedRecovery.contract);
 native.register('movement.teleport',teleport.contract);
 native.register('vitality.stabilize',stabilize.contract);
 // The transaction that casts it names this casting of the figment, for whoever disbelieves it.
 const figment=(v:{action:{context:{targetIds:readonly string[];instance?:{rootId:string}}}})=>repeatCastId(spell,v.action.context.instance!.rootId,v.action.context.targetIds[0]);
 let castId='';
 const illusion=nativeFlankingIllusion(lookup,g,profile.rangeFt,chosen.illusion,()=>castId),sense=nativeMagicSense(lookup,g,tethered),words=nativeCommunicate(lookup),sending=nativeSendItem(lookup,chosen.sendItem);
 native.register(FLANKING_ILLUSION_LEAF,{...illusion.contract,handler:{...illusion.contract.handler,begin(state,v,random){castId=figment(v);return illusion.contract.handler.begin(state,v,random);}}});
 native.register(MAGIC_SENSE_LEAF,sense.contract);
 native.register(COMMUNICATE_LEAF,words.contract);
 native.register(SEND_ITEM_LEAF,sending.contract);
 const diverts=chosen.illusion?.divert!==false;
 const diversion=visualDiversionBinding(2,profile.row.rangeFt,(id,actor,target,degree)=>degree==='failure'||degree==='criticalFailure'?{id,type:'ancestry.condition',entityId:target.id,source:{id:row.sourceId,kind:'spell',name:row.name},data:{condition:JSON.parse(JSON.stringify(disbeliefMark(actor.id,castId)))}}:undefined);
 native.register('check.skill-diversion',{maxPlanOccurrences:1,bind(op){return 'skillDiversion' in row&&row.skillDiversion===true&&op.scope==='action'&&op.data.mode==='visual'&&op.data.circumstanceBonus===2?{ok:true,data:op.data}:{ok:false,reason:'Requires reviewed illusion diversion'};},handler:{type:'primitive.native-skill-diversion',
  validate(state,v){const c=v.action.context;if(!diverts)return [];if(c.instance&&c.targetIds.some(id=>alreadyDisbelieves(state,id,figment(v))))return [{code:'diversion-disbelieved',ruleId:v.effect.id,message:'That creature disbelieves the figment'}];return c.instance&&c.targetIds.length===1&&c.targetIds.every(id=>eligible(state,c.actorId,id))&&!diversion.admit(state,c,g)?[]:[{code:'diversion-target',ruleId:v.effect.id,message:'Choose an opponent able to see the illusion'}];},
  begin(state,v,random){if(!diverts)return {status:'continue',changes:[],events:[],trace:[]};castId=figment(v);return resolvePaidSkillDefenseChild(state,v.action.context.instance!,diversion,v.action.context.targetIds,g,random,v.occurrenceId+':diversion');}
 }});

 native.register('effect.illumination',illumination.contract);
 native.register('effect.armed-check-bonus',armedBonus.contract);
 native.register('effect.linked-condition',linked.contract);
 native.register('effect.attack-ward',ward.contract);
 native.register('damage.weapon-strike',weaponDamage);
 native.register('effect.next-attack-fortune',fortune.contract);
 native.register('effect.weapon-rune-upgrade',runes.contract);
 native.register('effect.weapon-infusion',infusion.contract);
 native.register('effect.weapon-property-rune',property.contract);
 native.register('effect.weapon-end-turn-damage',endTurnWeapon.contract);
 native.register('terrain.zone',terrain.contract);
 native.register('object.guardian-tree',guardianTree.contract);
 native.register('counteract.light',lightCounteract.contract);
 native.register('counteract.condition',conditionCounteract.contract);
 const operations=compilePrimitiveSteps(steps,{namespace:actionId}).operations;
 if(profile.multiArea&&(!areaGroupCover||operations.some(o=>o.scope==='target'&&(!o.recipientGroup||!profile.multiArea!.keys.includes(o.recipientGroup)))||profile.multiArea.keys.some(key=>!operations.some(o=>o.scope==='target'&&o.recipientGroup===key))))return;
 const durations:NonNullable<NativeConditionReview['durations']>=Object.fromEntries(operations.filter(o=>o.type==='condition.apply'&&o.data.duration).map(o=>[o.id,{kind:'explicit',policy:{roundPolicy:'origin-start-or-elapsed',maximumPolicy:'sustained'}}]));
 const review:PrimitiveActionReview={sourceId:row.sourceId,sourceFingerprint:row.sourceFingerprint,fullActionReview:'approved',steps,action,...(profile.maxTargets>1?{targetFanout:'independent' as const,...(profile.shared||profile.areaTerrain||profile.multiArea&&operations.some(o=>o.scope==='action')||compilePrimitiveSteps(steps).operations.some(o=>o.type==='choice.select'||o.type==='target.select')?{targetOrder:'effect-major' as const}:{})}:{})};
 const permanentConditions=operations.filter(o=>o.type==='condition.apply'&&o.data.duration===null).map(o=>o.id);
 const interactRecoveryConditions=operations.filter(o=>o.type==='condition.apply'&&(o.data.interactRecovery==='self'||row.sourceId==='spells:dQ7LrD2HxJoCzi2M'&&o.data.interactRecovery==='self-athletics')).map(o=>o.id);
 const result=native.bind({sourceId:row.sourceId,sourceFingerprint:row.sourceFingerprint,steps},review,{sharedAmountRoll:true,ordinaryGuardianTree:true,...(profile.shared?{sharedDamage:true as const,sharedHealing:true as const}:{}),recipientPredicates:true,ordinaryForcedMovement:true,ordinaryTemporaryHp:true,ordinaryAssistedPersistentRecovery:true,ordinaryTeleport:true,...('destinationChoice' in profile.row&&profile.row.destinationChoice?{teleportDestination:profile.programChoice}:{}),ordinaryStabilize:true,ordinarySplash:true,ordinaryIllumination:true,ordinaryArmedCheckBonus:true,ordinaryLinkedCondition:true,ordinaryAttackWard:true,ordinaryWeaponStrikeDamage:true,ordinaryNextAttackFortune:true,ordinaryWeaponRuneUpgrade:true,...(profile.chosenWeaponId?{chosenWeaponId:profile.chosenWeaponId}:{}),...(row.lightCounteraction==='ray'?{ordinaryLightCounteract:true as const}:{}),ordinaryConditionCounteract:true,ordinaryTargetTerrain:true,...(profile.areaTerrain?{ordinaryAreaTerrain:true as const}:{}),ordinaryTimedModifier:true,ordinaryTimedDefense:true,ordinaryRecurringHealing:true,...(profile.secondaryRecipientId?{secondaryRecipientId:profile.secondaryRecipientId}:{}),ordinarySpellAttack:true,castRank:rank,ordinaryDamage:true,...(profile.allocation?{allocatedDamage:true as const}:{}),ordinaryHealing:true,normalSpellSave:true,rollPolicy:'individual',magical:true,identities:spellConditionIdentities,durations,permanentConditions,interactRecoveryConditions,...(row.allDegreeImmunity?{ordinarySpellImmunity:true as const}:{}),...(castDC!==undefined?{recoveryDC:castDC,counteractTarget:{kind:'spell' as const,rank,dc:castDC}}:{})});
 if(!result.ok)return;
 // Creature leaves retain the existing eligibility dependency.
 const gate:EffectDefinition={id:'recipient',type:'recipient.eligibility',scope:'target',data:{}};
 const effects=result.definition.effects.map(e=>e.scope!=='target'?e:({...e,when:e.when?{...e.when,and:[...(e.when.and??[]),{effectId:gate.id,outcomes:['eligible']}]}:{effectId:gate.id,outcomes:['eligible']}}));
 // Append one generic response after an actual, completed single-target
 // spell attack, gated on the exact native producer (including misses).
 // Never treat a save, flat-check failure, disrupted spell or damage leaf
 // as an attack. Multi-recipient attack programs need per-recipient timing.
 const attackProducers=effects.filter(e=>e.type==='primitive.native-spell-attack'&&e.scope==='target');
 const heldItemTail:EffectDefinition|undefined=profile.maxTargets===1&&attackProducers.length===1?
  {id:'held-item-vulnerability',type:'damage.held-item-vulnerability',scope:'target',data:{},when:{effectId:attackProducers[0].id,outcomes:['criticalFailure','failure','success','criticalSuccess']}}:undefined;
 if(heldItemTail)native.effects.register({type:heldItemTail.type,targetScoped:true,
  validate(_state,v){return v.action.definition.source.kind==='spell'&&v.targetId&&v.effect.id===heldItemTail.id&&v.effect.when?.effectId===attackProducers[0].id?[]:[{code:'held-item-attack-source',ruleId:v.effect.id,message:'Exact completed spell attack required'}];},
  begin(state,v,random){
   const instance=v.action.context.instance!;
   const change=heldItemAttackChange(state,v.targetId!,instance.actorId,v.occurrenceId,dieRollerFromRandom(random));
   if(!change)return {status:'continue',changes:[],events:[],trace:[]};
   const before=state.find(c=>c.id===v.targetId)!;
   const preview=applyHeldItemAttackChange(state,change,g);
   const after=preview.state.find(c=>c.id===v.targetId)!;
   return {status:'continue',changes:[change],trace:[],events:[{id:change.id+':event',type:'damage.after',transactionId:instance.rootId,actorId:before.id,actionId:change.source.id,instance,targetIds:[before.id],data:{label:change.source.name,amount:preview.damage,hpLost:Math.max(0,before.currentHp-after.currentHp),damageType:'mental'}}]};
  }
 });
 // Shields of the Spirit: every completed spell attack roll against a shielded creature, hit or miss.
 const spiritTail:EffectDefinition|undefined=attackProducers.length===1?
  {id:'spirit-shield-damage',type:'damage.spirit-shield',scope:'target',data:{},when:{effectId:attackProducers[0].id,outcomes:['criticalFailure','failure','success','criticalSuccess']}}:undefined;
 if(spiritTail)native.effects.register({type:spiritTail.type,targetScoped:true,
  validate(_state,v){return v.action.definition.source.kind==='spell'&&v.targetId&&v.effect.id===spiritTail.id?[]:[{code:'spirit-shield-source',ruleId:v.effect.id,message:'Exact completed spell attack required'}];},
  begin(state,v,random){
   const instance=v.action.context.instance!;
   const shield=settleSpiritShieldDamage(state,{id:v.occurrenceId,rootId:instance.rootId},instance.actorId,v.targetId!,g,random);
   return {status:'continue',changes:shield.changes,events:shield.events,trace:[]};
  }
 });
 // A spell whose Sustain repeats the attack, or moves an ally again, stays with its caster, hit or miss.
 const repeatTail:EffectDefinition|undefined='sustainRepeat' in row&&(attackProducers.length===1||'skillDiversion' in row||row.target==='ally'&&'directionChoice' in row)?
  {id:'sustained-repeat',type:SUSTAINED_REPEAT_CHANGE,scope:'target',data:{},...(attackProducers.length?{when:{effectId:attackProducers[0].id,outcomes:['criticalFailure','failure','success','criticalSuccess']}}:{})}:undefined;
 if(repeatTail)native.effects.register({type:repeatTail.type,targetScoped:true,
  validate(_state,v){return v.effect.id===repeatTail.id?[]:[{code:'sustained-repeat-source',ruleId:v.effect.id,message:'Exact completed spell attack required'}];},
  begin(state,v){
   const caster=state.find(c=>c.id===v.action.context.actorId),change=caster&&!caster.defeated&&!caster.conditions.some(c=>c.carriesFromId===v.targetId&&c.applicationId?.includes(v.action.context.instance!.rootId))&&sustainedRepeatChange(caster,v.targetId,row,spell,spell.rank,plan.casterIndex,row.castChoice?profile.programChoice:undefined,v.occurrenceId,v.action.definition.source);
   return {status:'continue',changes:change?[change]:[],events:[],trace:[]};
  }
 });
 // One tail for a miss and one for a hit, which some creatures answer.
 const attackTails:EffectDefinition[]=g.defensiveWindows&&profile.maxTargets===1&&attackProducers.length===1?
  ([['attack-response',['criticalFailure','failure']],['attack-response-hit',['success','criticalSuccess']]] as const).map(([id,outcomes])=>({id,type:'reaction.after-attack',scope:'target' as const,data:{},when:{effectId:attackProducers[0].id,outcomes:[...outcomes]}})):[];
 if(attackTails.length){
  const windows=createStrikeWindows(g);
  native.effects.register({type:attackTails[0].type,targetScoped:true,
   validate(_state,v){return v.action.definition.source.kind==='spell'&&v.targetId&&attackTails.some(t=>t.id===v.effect.id)&&v.effect.when?.effectId===attackProducers[0].id?[]:[{code:'attack-response-source',ruleId:v.effect.id,message:'Exact completed spell attack required'}];},
   begin(state,v,random){return windows.afterSpellAttack(state,v.action,v.targetId!,v.occurrenceId,random,v.effect.id==='attack-response-hit');},
   resume(state,v,continuation,decision,random){return windows.resume(state,v.action,continuation,decision,random);}
  });
 }
 const added=(gustingTail?1:0)+extraActions;
 const definition:ActionDefinition={...result.definition,...(added?{costs:result.definition.costs.map(c=>c.resource==='actions'?{...c,amount:c.amount+added}:c)}:{}),effects:[...(profile.terrainOnly?effects:[gate,...effects]),...(heldItemTail?[heldItemTail]:[]),...(spiritTail?[spiritTail]:[]),...(repeatTail?[repeatTail]:[]),...attackTails,...(gustingTail?[gustingTail]:[])]};
 rules.registerAction(definition);
 return {effects:native.effects,mutate(state:readonly Combatant[],change:StateChange){
  switch(change.type){
   case HELD_ITEM_VULNERABILITY_DAMAGE:return applyHeldItemAttackChange(state,change,g).state;
   case JINXED_ATTACK:return applyJinxedAttack(state,change,g.turnOwnerId);
   case VESSEL_DEFENSE:return applyVesselDefense(state,change,g);
   case SPIRIT_SHIELD_DAMAGE:return applySpiritShieldDamage(state,change,g);
   case SUSTAINED_REPEAT_CHANGE:return applySustainedRepeat(state,change,row);
   case 'primitive.shared-amount-roll':return sharedRoll.mutate(state,change);
   case 'primitive.native-spell-attack':return attack.mutate(state,change);
   case NATIVE_SPLASH_CHANGE:return splash.mutate(state,change);
   case 'primitive.native-damage':{
    const next=damage.mutate(state,change),area=lookup(String(change.data.actionId))?.effects.find(e=>e.type===NATIVE_TERRAIN_CHANGE),contact=isRecord(area?.data)?area.data.contact:undefined;
    // An area that hurts a creature only once in a round remembers whom the cast hurt.
    if(!area||Number(change.data.damage)<=0||!isRecord(contact)||boundSpellArea(contact as unknown as SpellAreaBinding)?.data.once!=='damage')return next;
    return rememberAreaHit(next,JSON.stringify([change.data.transactionId,area.id]),String(change.data.originId),change.entityId,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds});
   }
   case NATIVE_SAVE_RESPONSE:return applyNativeSaveResponseChange(state,change);
   case 'primitive.native-healing':return healing.mutate(state,change);
   case 'primitive.native-condition':return condition.mutate(state,change);
   case NATIVE_AFFLICTION_CHANGE:return affliction.mutate(state,change);
   case NATIVE_IMPALEMENT_CHANGE:return impalement.mutate(state,change);
   case RENEWABLE_SHIELD:return renewableShield.mutate(state,change);
   case ACTION_OBLIGATION:return obligation.mutate(state,change);
   case FORBIDDEN_LOCK_CHANGE:return forbidden.mutate(state,change);
   case FLANKING_ILLUSION_CHANGE:return illusion.mutate(state,change);
   case MAGIC_SENSE_CHANGE:return sense.mutate(state,change);
   case COMMUNICATE_CHANGE:return words.mutate(state,change);
   case SEND_ITEM_CHANGE:return sending.mutate(state,change);
   case GRANTED_MOVE_CHANGE:return grantedMove.mutate(state,change);
   case GRANTED_ESCAPE_CHANGE:return grantedEscape.mutate(state,change);
   case HIGHEST_ATTR_CURSE_CHANGE:return attrCurse.mutate(state,change);
   case RECALL_BURST_CHANGE:return recallBurst.mutate(state,change);
   case NATIVE_MANEUVER_CHANGE:return spellManeuver.mutate(state,change);
   case NATIVE_LODGED_PROJECTILE_CHANGE:return lodgedProjectile.mutate(state,change);
   case 'primitive.native-forced-movement':return movement.mutate(state,change);
   case 'primitive.native-temporary-hp':return temporaryHp.mutate(state,change);
   case NATIVE_PERSISTENT_RECOVERY:return assistedRecovery.mutate(state,change);
   case TELEPORT_CHANGE:return teleport.mutate(state,change);
   case 'primitive.native-stabilize':return stabilize.mutate(state,change);
   case 'primitive.native-illumination':return illumination.mutate(state,change);
   case LINKED_CONDITION_CHANGE:return linked.mutate(state,change);
   case 'primitive.native-armed-check-bonus':return armedBonus.mutate(state,change);
   case 'primitive.native-attack-ward':return ward.mutate(state,change);
   case 'primitive.native-next-attack-fortune':return fortune.mutate(state,change);
   case 'primitive.native-weapon-rune-upgrade':return runes.mutate(state,change);
   case 'primitive.native-weapon-infusion':return infusion.mutate(state,change);
   case 'primitive.native-weapon-end-turn-damage':return endTurnWeapon.mutate(state,change);
   case 'primitive.native-property-rune':return property.mutate(state,change);
   case NATIVE_TERRAIN_CHANGE:return terrain.mutate(state,change);
   case SPELL_TREE_CHANGE:return guardianTree.mutate(state,change);
   case LIGHT_COUNTERACT_CHANGE:return lightCounteract.mutate(state,change);
   case CONDITION_COUNTERACT_CHANGE:return conditionCounteract.mutate(state,change);
   case 'primitive.native-immunity-window':return immunity.mutate(state,change);
   case 'primitive.native-timed-modifier':return modifier.mutate(state,change);
    case 'primitive.native-timed-defense':return defense.mutate(state,change);
    case 'primitive.native-recurring-healing':return recurring.mutate(state,change);
   default:throw Error('Unregistered primitive mutation '+change.type);
  }
 }};
}
