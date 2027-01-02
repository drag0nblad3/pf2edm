import {equipmentInterferenceModifiers} from '../integration/combatConditionModifiers';
import {emblazonedShieldSave} from '../integration/emblazonArmament';
import {regaliaSkillBonus} from '../integration/implementAdept';
import {overflowingSaveModifiers} from '../integration/livingNexus';
import {acumenForCheck} from '../integration/theoreticalAcumen';
import {lensDistanceFt} from './distortionLens';
import {runningModifiers} from '../imports/liveEffectRules';
import {borrowedMartialTraining,isUnarmedAttack} from './borrowedTraining';
import {treeSkillModifiers} from '../integration/treeAdaptation';
import {ammunitionAttackModifiers} from '../effects/compiledAmmunition';
import {formModifiers,isBattleFormWeapon} from '../integration/battleFormState';
import {constantSaveDegree} from '../imports/creatureConstants';
import {coatingSkillModifiers} from '../effects/compiledCoatings';
import {combatRollFacts,combatRollSnapshot,weaponRollTraits} from '../integration/combatRuntimeContext';
import {enemyUnlistedSkillBase} from './actorAttributes';
import {mountainMovementDefense} from './monkFeatRules';
import {activeClassStance} from '../../earlyClassFeatures';
import {kineticistSkillJunctionModifiers} from '../integration/kineticistSkillJunctions';
import {metalAuraAttackModifiers} from '../integration/kineticistAuraJunctions';
import {improvisedModifiers} from '../integration/skillSurge';
import {checkDegreeFor,unhurriedModifiers} from './unhurriedCheck';
import {lowHpSkillModifiers,unnaturalWildernessStealthDefense} from '../exploration/lowLevelSkillFeats';
import {investigationCheckModifier,investigationSaveModifiers} from '../integration/investigatorLead';
import {harshJudgementModifiers,creatureSkillModifiers,forebearModifiers,feyTrackerModifiers} from './creatureContextClassFeats';
import {athleticsAttackModifiers,disarmingStance,mediumAwareness,farThrowPenalty,levelSixSaveModifiers} from './levelSixClassFeats';
import {gardenCalmModifiers} from '../integration/vesselActions';
import {entreatSkillModifiers,entreatSaveModifiers} from '../integration/entreatSpirit';
import {chargeBonus,ridingFeat} from '../integration/mountedCombat';
import {strikeLethality} from './strikeLethality';
export {nativeNonlethal,strikeLethality} from './strikeLethality';
import {armorPropertySkillCandidates} from '../integration/propertyRuneCatalog';
import {aquaticAttackModifiers,aquaticRangeIncrement} from './waterMovement';
import {deceptiveTacticsCheck} from '../integration/commanderWarfareLore';
import {sparklingTargeSaveModifiers} from '../integration/magusHybridDefenses';
import {classFeatSaveModifiers,classFeatSaveDegree,classFeatGroundDefense,classFeatMedicineAttributeDelta} from './classFeatPassives';
import {eidolonNatureSaveModifiers,unfetteredModifiers} from '../integration/eidolonFeatures';
import {TUNNEL_WALL,tenaciousActive} from '../integration/fighterStances';
import {inSpiritTrance} from '../integration/spiritTrance';
import {cooperationModifiers,archetypeCheckModifiers,ownedArchetypeGrant} from '../imports/archetypeGrants';
import {deadweightManeuverModifiers,deadweightSaveModifiers,type MovementSaveContext} from '../integration/deadweightMutagenRules';
import {stagedEquipmentArmorClass} from '../integration/stagedEquipmentModifiers';
import {sereneWillModifiers,sereneSaveDegree} from '../integration/sereneMutagenRules';
import {
  timedConsumableOutcomeSaveModifiers,
  timedConsumablePerceptionPenalties,
  timedConsumableManeuverDefense,
  timedConsumableFearSuccessUpgrade,
  timedConsumablePerceptionModifiers,
  timedConsumableSkillModifiers,
  timedConsumableScopedSaveModifiers,
  timedConsumableSaveDrawbacks,
  timedConsumableFortitudeDegree,
  timedConsumableDexAttackModifiers,
  timedConsumableBombCoverReduction,
  timedConsumableWeaponAttackDrawbacks,
  timedConsumableUnarmedAttackModifiers,
  type AfflictionSaveContext
} from '../integration/timedConsumableEffects';
import {lookupEquipment,isPublishedBomb} from '../../equipmentCompendium';
import {constructSpellDefense} from '../integration/constructCompanion';
import {innovationArmorModifiers,innovationArmorSpellDefense} from '../integration/inventorArmorInnovation';
import {hasSuccessfulOverdrive} from '../integration/inventorOverdriveState';
import {livingFortificationAC} from '../integration/gunslingerInitiativeDeeds';
import {weaponInfusionAttack} from './weaponInfusions';
import {scopedClassModifiers,crashWeaponModifiers} from '../imports/scopedClassRules';
import {armorSkillCandidates,armorSaveCandidates} from '../../armorCheckRules';
import {coveringArmor} from '../effects/createdArmor';
import {raisedShieldSkillCandidates} from '../../playerEquipmentRules';
import {weaponParryAC} from '../traits/weaponParry';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {isOffGuardAgainst,creatureCoverBonus} from './defensiveGeometry';
export {isOffGuardAgainst,creatureCoverBonus,isFlankedBy,surpriseAttackApplies,callowMayOffGuard} from './defensiveGeometry';
import { heldImplementBonus } from '../integration/thaumaturge';
import { stanceAcModifiers, stanceFortitudeBonus, stanceAthleticsModifiers, stanceManeuverDefense, stanceDeceptionModifiers } from '../../earlyClassFeatures';
import {overextendingFeintPenalty} from '../integration/feintAttackEffects';
import {normalizeTraits} from '../traits/traitRegistry';
import {publishedKickbackModifiers} from '../imports/publishedKickback';
import {pointBlankActive} from '../integration/fighterStances';
import {clockworkDefenseAC} from '../integration/clockworkSoldier';
import {monsterHunterCandidates} from '../integration/monsterHunter';
import { guidanceBonus, effectiveShieldWeapon, activeSkillStratagem, strikeRangeIncrement, barbarianEffectSaveBonus, adrenalineRushBonus, rangerPreyActive } from '../../playerRules';
import { oracleCurseSaveModifiers, oracleCursePerceptionModifiers, oracleCurseAttackModifiers, oracleWhispersAttackModifiers } from '../../oracleClass';
import {combatAncestrySocialModifiers} from '../../ancestrySocialPassives';
import {projectCombatTemporarySkill} from '../integration/temporaryMutagenSkills';
import {untrainedCheckBonus} from '../exploration/untrainedImprovisation';
import { creatureDistanceFt } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {druidPoisonResistance} from '../../playerRules';
import {liveCompiledModifiers,thicketUntrainedDeception} from '../integration/liveCompiledEffects';
import { heritageManeuverDefense } from '../../ancestryHeritageRules';
import { formationTraining, practicedBrawn, shelteringWingSave } from '../../ancestryCombatPassives';
import { ancestryFeatSaveDegree, ancestrySourceCheckModifiers, ancestryIllusionModifiers, dragonsPresenceDemoralizeModifier, versatileFeatSaveModifiers } from '../../ancestryFeatEffects';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree } from '../imports/inheritedCheckEffects';
import {ancestryAreaSaveDegree,witchSpellSaveDegree,reviewedAncestrySaveModifiers,reviewedAncestrySaveDegree,ancestryWillDefenseModifiers} from '../../ancestrySaveRules';
import {earthbondSaveModifiers,ancestryEscapeModifiers,strixDefenderCheckModifiers,ancestrySenseMotiveModifiers,ancestryConditionSkillModifiers,ancestrySkillActionModifiers,ancestryInitiativeModifiers,twitchyHazardDefenseModifiers,scavengersSearchModifiers,ancestryWeaponAttackModifiers,saocAstrologySkillModifier} from '../../ancestryCombatPassives';
import {itemProvocationWillDefenseModifiers} from '../integration/heldItemVulnerability';
import { wornSaveModifiers,type WornDefenseContext } from '../imports/wornSaveModifiers';
import {wornContextualSaveModifiers} from '../integration/wornResistanceEquipment';
import {wieldedSaveModifiers,wieldedSkillModifiers} from '../imports/wieldedItems';
import {wornSkillModifiers,type WornCheckContext} from '../imports/wornItemModifiers';
import { weaponHistoryProfile } from '../integration/weaponHistory';
import {applyDegreeAdjustments,type DegreeAdjustment} from '../resolution/checks';
import {tauntAttackModifiers} from '../integration/guardianTaunt';
import { circumstancePenaltyAdjustments, stackModifiers, type NumericModifierAdjustment, type NumericModifier } from '../resolution/modifiers';
import { skillPenaltyTag, combatStatusPenalty, combatStatusBonus, combatStatusCandidates, combatConditionCandidates, targetScopedRollModifiers, dockhandSwigModifiers, marshalSaveModifiers, weaponConditionAttribute, type CombatPenaltyTag } from '../integration/combatConditionModifiers';
import { spellParryBonusLeaf as spellParryBonus, esotericWardenBonusLeaf as esotericWardenBonus } from '../integration/priorityClassDefenses';
import { spellProtectionArraySaveBonus, undyingConvictionSaveBonus } from '../integration/l4ClassAuraReaders';
import { projectCombatConditions } from '../integration/combatConditionProjection';
import { conditionModifiers } from '../effects/conditions';
import { sensoryConsequences } from '../effects/conditionChecks';
import {ownedCheckModifiers,liveUntrainedLevel,ownedCheckDegree} from '../imports/ownedCheckRules';
import { ownedCombatFlatModifiers,ownedNativeModifierValue,resolveContextualFeatCheck,type ContextualFeatAction } from '../imports/runtimeModifiers';
import {
  Combatant,
  GridTile,
  WeaponAttack,
} from '../../../types/pf2e';
import { computeMAP, evaluateDegreeOfSuccess } from '../../pf2eRules';
import type { DegreeOfSuccess, SkillKey } from '../../../types/pf2e';
import { hasCondition, getConditionValue, conditionWithinSourceReach } from './conditionState';

type PenaltyTag=CombatPenaltyTag;
export function statusPenalty(c:Combatant,tag:PenaltyTag):number {
 return combatStatusPenalty(c,tag);
}
export function statusBonus(c:Combatant,tag:'attack'|'damage'|'save-fear'):number {
 return combatStatusBonus(c,tag);
}

export {skillPenaltyTag} from '../integration/combatConditionModifiers';

/** Preserve opaque base item bonuses. */
export function resolveCombatSkillCheck(
  c: Combatant, skill: SkillKey,
  extra: readonly NumericModifier[] = [], action?: ContextualFeatAction|'rolled-skill'|'identify-magic'|'decipher-writing'|'recall-knowledge',
  actionScope?:string,target?:WornCheckContext['target'],effectClock?:CompiledEffectClockContext,
) {
  const {base:rawBase,candidates}=combatStatisticCandidates(c,skill,[
    ...combatConditionCandidates(c,skillPenaltyTag(skill)),
    ...timedConsumableSkillModifiers(c.conditions,skill,actionScope??action),
    ...armorPropertySkillCandidates(c.wornArmorPropertyRunes,skill,actionScope??action),
    ...coatingSkillModifiers(c.conditions,skill,actionScope??action),
    ...kineticistSkillJunctionModifiers(c,skill),
  ],[
    ...extra,
    ...ownedCheckModifiers(c,{kind:'skill',statistic:skill,action:actionScope??action,targetTraits:target?.traits,targetState:target?.state,distanceFt:target?.distanceFt,rank:projectCombatTemporarySkill(c,skill,c.skills[skill]??0)?.rank??c.skillRanks?.[skill]}),
    ...(action?[...lowHpSkillModifiers(c,skill),...improvisedModifiers(c,skill),...unhurriedModifiers(c)]:[]),
    ...(action?raisedShieldSkillCandidates(c,skill,actionScope??action):[]),
    ...(action||actionScope?ancestryConditionSkillModifiers(c,skill,c.conditions):[]),
    ...ancestrySkillActionModifiers(c,skill,actionScope??action),
    ...treeSkillModifiers(c,skill,actionScope??action),
    ...creatureSkillModifiers(c,skill,action||actionScope?target?.traits:undefined),
    ...(action?strixDefenderCheckModifiers(c,skill,target?.traits):[]),
    ...(action?armorSkillCandidates(coveringArmor(c),c.playerAttributes?.str,skill,tenaciousActive(c),{inWater:['swim','basic:swim'].includes(actionScope??action??'')}):[]),
    ...(skill==='athletics'?[...practicedBrawn(c,actionScope??action),...stanceAthleticsModifiers(c,actionScope??action)]:[]),
    ...(skill==='athletics'?[...athleticsAttackModifiers(c,skill,(actionScope??action)?.replace('basic:',''))]:[]),
    ...(['athletics','acrobatics'].includes(skill)?ancestryEscapeModifiers(c,actionScope??action):[]),
    ...(activeClassStance(c)==='Jellyfish Stance'&&(skill==='acrobatics'&&[
      'escape',
      'squeeze',
      'basic:escape',
      'basic:squeeze'
    ].includes(actionScope??action??'')||skill==='athletics'&&['escape','basic:escape'].includes(actionScope??action??''))?[{source:'feats:Jwq5o13uZF3ooln1',type:'circumstance' as const,value:2}]:[]),
    ...liveCompiledModifiers(c,skill,undefined,effectClock),
    ...(skill==='deception'?stanceDeceptionModifiers(c,actionScope??action):[]),
    ...entreatSkillModifiers(c,skill),
    ...(skill==='athletics'?songOfStrengthModifiers(c):[]),
    {source:'feat:adrenaline-rush',type:'status',value:adrenalineRushBonus(c,skill,actionScope??action)},
    ...saocAstrologySkillModifier(c),
    ...(action||actionScope?skillAuraModifiers(c):[]),
    ...(c.conditions.find(k=>k.name==='Dragonet Luck')?.value?[{source:'Dragonet Luck',type:'status' as const,value:c.conditions.find(k=>k.name==='Dragonet Luck')!.value!}]:[]),
    ...(['deception','diplomacy','intimidation'].includes(skill)?[{source:'Regalia implement',type:'circumstance' as const,value:regaliaSkillBonus(c,projectCombatTemporarySkill(c,skill)?.rank??c.skillRanks?.[skill]??0)},{source:'Psychic Rapport',type:'circumstance' as const,value:c.conditions.some(k=>k.name==='Psychic Rapport')?1:0}]:[])
  ],{action:actionScope??action,target:action||actionScope?target:undefined});
  const projected=projectCombatTemporarySkill(c,skill,rawBase),rank=projected?.rank??c.skillRanks?.[skill],unmodifiedBase=projected?.base??rawBase;
  const base=unmodifiedBase+(skill==='medicine'?classFeatMedicineAttributeDelta(c,unmodifiedBase,rank,c.playerAttributes):0);
  // Rolled checks only.
  const proficiency=action&&action!=='recall-knowledge'&&c.side==='pc'&&c.skills[skill]!==undefined?
    untrainedCheckBonus(c,skill,rank,base,c.playerAttributes):0;
  const thicket=action&&skill==='deception'&&c.side==='pc'&&rank===0&&base===c.playerAttributes?.cha&&thicketUntrainedDeception(c,effectClock)?c.level:0;
  const spell=(action||actionScope)&&rank===0?liveUntrainedLevel(c,{kind:'skill',statistic:skill,action:actionScope??action}):0;
  const untrained=Math.max(proficiency,thicket,spell);
  const applicable:NumericModifier[]=untrained?[...candidates,{source:thicket>=untrained?'Thicket of Knives':spell>=untrained?'spell:untrained-level':'Untrained Improvisation',type:'proficiency',value:untrained}]:candidates;
  if(action&&action!=='rolled-skill'&&action!=='identify-magic'&&action!=='decipher-writing'&&action!=='recall-knowledge')return resolveContextualFeatCheck(c,action,skill,base,applicable);
  const result=stackModifiers(applicable);
  const normal={base,total:base+result.total,trace:result.trace,issues:[]};
  const alternative=skill==='deception'&&action?deceptiveTacticsCheck(c,actionScope,extra):undefined;
  return alternative&&(alternative.total>normal.total||(actionScope==='feint'||actionScope==='basic:feint')&&rank===0)?alternative:normal;
}

export function getEffectiveSkill(c: Combatant, skill: SkillKey,effectClock?:CompiledEffectClockContext): number {
  return resolveCombatSkillCheck(c,skill,[],undefined,undefined,undefined,effectClock).total;
}

/** Shared check and DC decomposition. */
function combatStatisticCandidates(c:Combatant,selector:SkillKey|'perception',conditions:readonly NumericModifier[],extra:readonly NumericModifier[],context:WornCheckContext={}){
 const worn=wornSkillModifiers(c,selector,context);
 const base=(selector==='perception'?c.perception:c.skills[selector]??enemyUnlistedSkillBase(c,selector)??0)-(worn?.included??0);
 const candidates=[
   ...conditions,...(worn?.candidates??[]),...scopedClassModifiers(c,selector),...innovationArmorModifiers(c,selector,hasSuccessfulOverdrive(c)),
   // Curse of Torrential Knowledge: status penalty to Perception equal to cursebound.
   ...(selector==='perception'?oracleCursePerceptionModifiers(c):[]),
   ...[...wieldedSkillModifiers(c,selector,context),...extra].map(m=>m.type==='proficiency'||(m.type==='item'&&!worn)
     ? {...m,applicable:false,exclusionReason:'Unknown base contribution provenance'}
     : m),
 ];
 return {base,candidates};
}

/** Sensory facts come from the action. */
import {skillAuraModifiers} from './skillAuras';
import {trapFinderModifiers} from './trapFinderModifiers';
import {keenEyesSeekModifiers} from '../integration/keenEyes';
export interface PerceptionCheckContext {
 /** Actual rolled action, never a passive DC or initiative. */
 action?:'seek'|'sense-motive';
 seekTarget?:import('../imports/wornItemModifiers').WornCheckTarget;
 findingTrap?:boolean;
 findingSecretDoor?:boolean;
 /** Actual concealed object as the subject of Seek, not a hidden creature. */
 findingConcealedObject?:boolean;
 initiative?:boolean;
 hearingBased?:boolean; // mixed-sense check, not a check requiring hearing
 requiresHearing?:boolean;
 requiresVision?:boolean;
 visionOnlyPrecise?:boolean;
 againstActorId?:string;
 targetTraits?:readonly string[];
 /** Explicit traits of the effect being examined, not of its creator. */
 effectTraits?:readonly string[];
 effectClock?:CompiledEffectClockContext;
}
export function resolveCombatPerceptionCheck(c:Combatant,context:PerceptionCheckContext={},extra:readonly NumericModifier[]=[]){
 const seek=!context.initiative&&context.action==='seek'?context.seekTarget:undefined;
 const targetTraits=context.initiative?undefined:seek?.traits??context.targetTraits;
 const state=seek?.state,distance=seek?.distanceFt;
 const seekModifiers=typeof distance==='number'&&(state==='hidden'||state==='undetected')
   ?keenEyesSeekModifiers(c,distance,state):[];
 const effects=projectCombatConditions(c);
 const conditions=conditionModifiers(effects,{kind:'check',selector:'perception',attribute:'wis',
   initiative:context.initiative,hearingBased:context.hearingBased,visionOnlyPrecise:context.visionOnlyPrecise,againstActorId:context.againstActorId});
 const timed=timedConsumablePerceptionModifiers(c.conditions,!context.initiative&&(context.findingTrap===true||context.findingSecretDoor===true),context.requiresVision===true);
 const {base,candidates}=combatStatisticCandidates(c,'perception',[...conditions,...timed],[
   ...extra,
   ...(context.initiative&&c.side!=='enemy'?[]:ownedCheckModifiers(c,context.initiative?{kind:'perception',statistic:'perception',initiative:true}:{kind:'perception',statistic:'perception',hazard:context.findingTrap||undefined,finding:context.findingTrap?'trap':context.findingSecretDoor?'secret-door':context.action==='seek'&&context.findingConcealedObject?'concealed-object':undefined,action:context.action,targetTraits,effectTraits:context.effectTraits,targetState:state,distanceFt:distance})),
   ...seekModifiers,
   ...(context.initiative?[]:unhurriedModifiers(c)),
   ...forebearModifiers(c,targetTraits),
   ...feyTrackerModifiers(c,seek?.traits,seek?'seek':undefined,seek?.state),
   ...mediumAwareness(c,context.initiative===true||context.action==='seek'),
   ...liveCompiledModifiers(c,'perception',context.effectTraits,context.effectClock),
   ...trapFinderModifiers(c,context.findingTrap&&!context.initiative),
   ...scavengersSearchModifiers(c,{action:context.initiative?undefined:context.action,findingTrap:context.findingTrap,findingSecretDoor:context.findingSecretDoor,distanceFt:distance,targetTraits}),
   ...(context.initiative?[...ancestryInitiativeModifiers(c,'perception')]:[]),
   ...ancestrySourceCheckModifiers(c,targetTraits),
   ...(!context.initiative?strixDefenderCheckModifiers(c,'perception',targetTraits):[]),
   ...ancestryIllusionModifiers(c,'perception',context.effectTraits),
   ...ancestrySenseMotiveModifiers(c,context.initiative?undefined:context.action),
   ...(!context.initiative&&context.action==='sense-motive'&&c.conditions.some(k=>k.name==='Psychic Rapport')?[{source:'Psychic Rapport',type:'circumstance' as const,value:1}]:[]),
   ...combatAncestrySocialModifiers(c,'perception',context.initiative?undefined:context.action,targetTraits)
 ],{action:context.initiative?undefined:context.action,target:!context.initiative&&context.action==='seek'?context.seekTarget:undefined,auditory:context.hearingBased===true||context.requiresHearing===true,visual:!context.initiative&&context.requiresVision===true});
 const result=stackModifiers(candidates);
 const sensory=sensoryConsequences(effects.filter(e=>e.againstActorId===undefined||e.againstActorId===context.againstActorId),{
   visionOnlyPrecise:context.visionOnlyPrecise===true,requiresHearing:context.requiresHearing,requiresVision:context.requiresVision});
 return {base,total:base+result.total,trace:result.trace,automaticCriticalFailure:sensory.automaticCriticalFailure};
}
export function resolveRolledPerceptionCheck(c:Combatant,natural:number,dc:number,context:PerceptionCheckContext,extra:readonly NumericModifier[]=[]){
 const result=resolveCombatPerceptionCheck(c,context,extra);
 const rollTotal=natural+result.total;
 const rolled:DegreeOfSuccess=result.automaticCriticalFailure?'criticalFailure':checkDegreeFor(c,natural,rollTotal,dc);
 const degree=result.automaticCriticalFailure?rolled:ownedCheckDegree(c,{kind:'perception',statistic:'perception',action:context.action,finding:context.findingConcealedObject?'concealed-object':undefined,targetTraits:context.targetTraits??context.seekTarget?.traits},rolled).degree;
 return {...result,natural,rollTotal,dc,degree};
}
/** Hunt Prey: Seek only. */
export function resolveSeekPerception(c:Combatant,targetId:string,sought?:{distanceFt:number;state:'observed'|'hidden'|'undetected';traits?:readonly string[]},nonAuditory=false,clueBonus=0,effectClock?:CompiledEffectClockContext,lift?:NumericModifier){
 const hunting=rangerPreyActive(c,targetId);
 const investigation=investigationCheckModifier(c,targetId);
 return resolveCombatPerceptionCheck(c,{action:'seek',seekTarget:sought,hearingBased:!nonAuditory,againstActorId:targetId,effectClock},[
  {source:'guidance',type:'status',value:guidanceBonus(c.conditions)},
  {source:'Hunt Prey',type:'circumstance',value:hunting?2:0},
  {source:'Clue In',type:'circumstance',value:clueBonus},
  ...(lift?[lift]:[]),
  ...acumenForCheck(c,targetId,()=>resolveCombatPerceptionCheck(c,{action:'seek',seekTarget:sought,hearingBased:!nonAuditory,againstActorId:targetId,effectClock}).total),
  ...harshJudgementModifiers(c,targetId),
  {source:investigation?'Pursue a Lead':'Skill Stratagem',type:'circumstance',value:investigation+(activeSkillStratagem(c,targetId)?1:0)},
 ]);
}
/** Check-only conditions do not reduce passive Perception DC. */
export function resolveCombatPerceptionDC(c:Combatant,againstActorId?:string,extra:readonly NumericModifier[]=[],against?:SkillKey){
 const conditions=conditionModifiers(projectCombatConditions(c),{kind:'dc',selector:'perception',attribute:'wis',againstActorId});
 const {base,candidates}=combatStatisticCandidates(c,'perception',[...conditions,...timedConsumablePerceptionPenalties(c.conditions,true)],[...extra,...ownedCheckModifiers(c,{kind:'defense',statistic:'perception',against})]);
 const result=stackModifiers(candidates);
 return {base,total:base+result.total,dc:10+base+result.total,trace:result.trace};
}
/** Explicit opposing Stealth check only; other Perception DC consumers stay unchanged. */
export function resolveStealthPerceptionDC(observer:Combatant,opponent:Combatant,extra:readonly NumericModifier[]=[]){
 return resolveCombatPerceptionDC(observer,opponent.id,[...extra,...unnaturalWildernessStealthDefense(observer,opponent)]);
}
/** Mixed-sense legacy accessor, not a DC. */
export function getEffectivePerception(c: Combatant): number {
  return resolveCombatPerceptionCheck(c,{hearingBased:true}).total;
}

type SaveCheckFacts={traits?:readonly string[];originTraits?:readonly string[];inflictedConditions?:readonly string[];magical?:boolean;spell?:boolean;damaging?:boolean};
/** What this creature adds to a save only because the effect is magic. */
export function bonusesAgainstMagic(c:Combatant,save:'fortitude'|'reflex'|'will',traits:readonly string[]|undefined):string[]{
 const plain=new Set(ownedCheckModifiers(c,saveCheck(save,{traits:traits?.filter(t=>!MAGIC.has(t.trim().toLowerCase()))})).map(m=>m.source));
 return [...new Set(ownedCheckModifiers(c,saveCheck(save,{traits,magical:true,spell:true})).filter(m=>m.type==='status'&&m.value>0&&!plain.has(m.source)).map(m=>m.source))];
}
const MAGIC=new Set(['magical','arcane','divine','occult','primal']);
const saveCheck=(save:'fortitude'|'reflex'|'will',f:SaveCheckFacts={})=>({kind:'save' as const,statistic:save,effectTraits:f.traits,originTraits:f.originTraits,
 inflicts:f.inflictedConditions,magical:f.magical,spell:f.spell,damaging:f.damaging});
/** Bravery upgrades successful Will saves against fear. */
export function applySaveFeatures(
  c: Combatant,
  save: 'fortitude' | 'reflex' | 'will',
  degree: DegreeOfSuccess,
  opts?: { fear?: boolean; traits?: readonly string[]; originTraits?:readonly string[]; inflictedConditions?:readonly string[]; hostileEffect?:boolean; magical?:boolean; spell?:boolean; damaging?:boolean }
): DegreeOfSuccess {
  const serene=sereneSaveDegree(c.conditions,save,degree,opts?.traits);if(serene!==degree)return serene;
  if(save==='fortitude'){const upgraded=timedConsumableFortitudeDegree(c.conditions,degree);if(upgraded!==degree)return upgraded;}
  const fear=opts?.fear||opts?.traits?.some(t=>t.trim().toLowerCase()==='fear');
  if(degree==='success'&&fear&&timedConsumableFearSuccessUpgrade(c.conditions))return 'criticalSuccess';
  if (save === 'will' && fear && c.hasBravery && degree === 'success') return 'criticalSuccess';
  const constant=constantSaveDegree(c,save,degree,[...(opts?.traits??[]),...(fear?['fear']:[])]);if(constant!==degree)return constant;
  const inherited=inheritedEffectSaveDegree(c,save,degree,opts?.traits,opts?.originTraits).degree;
  // Degree upgrades never cascade.
  if(inherited!==degree)return inherited;
  const owned=ownedCheckDegree(c,saveCheck(save,opts),degree).degree;
  if(owned!==degree)return owned;
  const classDegree=classFeatSaveDegree(c,degree,opts?.traits);
  if(classDegree!==degree)return classDegree;
  const ancestry=ancestryFeatSaveDegree(c,degree,opts?.traits);
  if(ancestry!==degree)return ancestry;
  return reviewedAncestrySaveDegree(c,save,degree,opts?.traits,other=>applySaveFeatures(other,save,'success',opts)==='criticalSuccess',opts?.inflictedConditions,opts?.originTraits,opts?.hostileEffect===true);
}


export {getEffectiveAC,getAreaCoverBonus,isShieldBroken} from './armorClass';

export function getEffectiveAttackBonus(
  attacker: Combatant,
  weapon: WeaponAttack,
  target: Combatant | null,
  overrideAttacksThisTurn?: number,
  opts?: { defense?:{flanked:boolean;isOffGuard:boolean;coverBonus:number};tileMap?:Map<string,GridTile>; combatants?:readonly Combatant[]; damageTypeChoice?:string; ignoreCircumstancePenalties?: boolean; attackAttributeOverride?: WeaponAttack['attackAttribute']; includeGuidance?: boolean; effectClock?:CompiledEffectClockContext; weaponHistoryTurnId?:string; extraModifiers?: readonly NumericModifier[]; nonlethal?: boolean; mapCandidates?:Parameters<typeof computeMAP>[3]; modifierAdjustments?:readonly NumericModifierAdjustment[]; baseStatistic?:{sourceId:string;total:number;attribute:NonNullable<WeaponAttack['attackAttribute']>} }
) {
  weapon=effectiveShieldWeapon(attacker,weapon);
  const alternate=opts?.baseStatistic;
  if(alternate&&(!alternate.sourceId||!Number.isSafeInteger(alternate.total)||!['str','dex','con','int','wis','cha'].includes(alternate.attribute)))throw Error('Invalid alternate Strike statistic');
  if(alternate&&opts?.attackAttributeOverride&&opts.attackAttributeOverride!==alternate.attribute)throw Error('Conflicting Strike statistic attribute');
  const kickback=publishedKickbackModifiers(attacker,weapon);
  const attribute=alternate?.attribute??opts?.attackAttributeOverride??weaponConditionAttribute(weapon);
  const dexItem=[...timedConsumableDexAttackModifiers(attacker.conditions,attribute),...timedConsumableUnarmedAttackModifiers(attacker.conditions,weapon.traits)];
  const knownPotency=!alternate&&Number.isSafeInteger(weapon.potency)&&weapon.potency!>=0&&weapon.potency!<=4;
  const projectedDexItem=dexItem.length&&knownPotency?dexItem:[];
  const includedPotency=projectedDexItem.length&&knownPotency?weapon.potency!:0;
  const base=(alternate?.total??weapon.attackBonus)+(alternate?0:kickback.baseAttackAdjustment)-includedPotency;
  const isFlurryTarget=attacker.rangerEdge==='flurry'&&rangerPreyActive(attacker,target?.id);
  const mapPenalty=weapon.hazardRoutine?0:computeMAP(overrideAttacksThisTurn??attacker.attacksThisTurn,weapon.traits,isFlurryTarget,opts?.mapCandidates);
  const owned=ownedCombatFlatModifiers(attacker,'attack',{
    snapshot:{...combatRollSnapshot(attacker,target,weapon,opts?.tileMap),traits:{weapon:weaponRollTraits(weapon)},
      flanking:opts?.defense?.flanked,targetOffGuard:opts?.defense?.isOffGuard,coverBonus:opts?.defense?.coverBonus},
    facts:combatRollFacts(attacker),
  });
  const candidates:NumericModifier[]=[
    ...owned.candidates,
    ...kickback.attack,
    ...(opts?.tileMap&&opts.combatants?metalAuraAttackModifiers(attacker,weapon,opts.combatants,opts.tileMap):[]),
    ...projectedDexItem,
    ...timedConsumableWeaponAttackDrawbacks(attacker.conditions),
    ...(target&&opts?.tileMap?aquaticAttackModifiers(attacker,target,weapon,opts.tileMap,opts.damageTypeChoice):[]),
    ...(includedPotency?[{source:'baked-weapon-potency',type:'item' as const,value:includedPotency}]:[]),
    ...tauntAttackModifiers(attacker,target),
    ...ammunitionAttackModifiers(attacker,weapon.id,target??undefined),
    ...crashWeaponModifiers(attacker,weapon.id),
    ...weaponInfusionAttack(attacker,weapon.id),
    ...ancestryWeaponAttackModifiers(attacker,weapon.id),
    {source:'MAP',type:'untyped',value:mapPenalty},
    {source:'Overextending Feint',type:'circumstance',value:overextendingFeintPenalty(attacker,target)},
    {source:'Lethality choice',type:'circumstance',value:strikeLethality(weapon,opts?.nonlethal,attacker).penalty},
    ...combatConditionCandidates(attacker,weapon.isRanged?'attack-ranged':'attack-melee',alternate?.attribute??opts?.attackAttributeOverride??weaponConditionAttribute(weapon),target?.id),
    ...combatStatusCandidates(attacker,'attack'),
    ...liveCompiledModifiers(attacker,'attack',undefined,opts?.effectClock),
    ...equipmentInterferenceModifiers(attacker,weapon.id,'attack'),
    ...runningModifiers(attacker,isUnarmedAttack(weapon)?'unarmed-attack-roll':'weapon-attack-roll'),
    ...borrowedMartialTraining(attacker,weapon),
    ...cooperationModifiers(attacker,target?.id),
    ...monsterHunterCandidates(attacker,'Monster Hunter',target?.id),
    ...oracleCurseAttackModifiers(attacker,weapon.isRanged),
    ...oracleWhispersAttackModifiers(attacker,target?.id),
    ...chargeBonus(attacker),
    ...(attacker.conditions.find(k=>k.name==='Dragonet Luck')?.value?[{source:'Dragonet Luck',type:'status' as const,value:attacker.conditions.find(k=>k.name==='Dragonet Luck')!.value!}]:[]),
    ...(opts?.extraModifiers??[]),
  ];
  if(target&&opts?.weaponHistoryTurnId){
    const history=weaponHistoryProfile(attacker,weapon,target.id,opts.weaponHistoryTurnId);
    if(history.sweep)candidates.push({source:'Sweep',type:'circumstance',value:1});
    if(history.backswing)candidates.push({source:'Backswing',type:'circumstance',value:1});
  }
  const disarm=attacker.conditions.find(c=>c.name==='Disarmed');
  if(disarm&&(disarm.value??1)===1&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed'))
    candidates.push({source:'Disarmed',type:'circumstance',value:-2});
  if(opts?.includeGuidance&&attacker.side==='pc'&&hasCondition(attacker,'Guidance')&&hasCondition(attacker,'Guidance Armed'))
    candidates.push({source:'Guidance',type:'status',value:1});
  if(hasCondition(attacker,'Aided'))candidates.push({source:'Aided',type:'circumstance',value:getConditionValue(attacker,'Aided')||attacker.aidBonus||1});
  if(weapon.isRanged&&target){
    const dist=creatureDistanceFt(attacker,target),shot=Math.max(0,dist+lensDistanceFt(opts?.combatants,attacker,target));
    const ordinaryIncrement=strikeRangeIncrement(attacker,weapon);
    const rangeIncrement=opts?.tileMap?aquaticRangeIncrement(attacker,target,ordinaryIncrement,opts.tileMap,weapon):ordinaryIncrement;
    if(rangeIncrement){
      const increments=Math.max(0,Math.ceil(shot/rangeIncrement)-1);
      const huntedSecond=rangerPreyActive(attacker,target.id)&&increments===1;
      if(increments&&!huntedSecond){
        const penalty=farThrowPenalty(attacker,weapon,increments);
        candidates.push({source:'Range',type:'untyped',value:weapon.group==='bow'?ownedNativeModifierValue(attacker,'bow-range-penalty',penalty):penalty});
      }
    }
    const volley=normalizeTraits(weapon.traits,'weapon').active.find(t=>t.id==='volley')?.parameter;
    if(volley?.kind==='feet'&&dist<=volley.value&&!pointBlankActive(attacker,weapon))candidates.push({source:'Volley',type:'untyped',value:-2});
  }
  const resolved=stackModifiers(isBattleFormWeapon(weapon)?formModifiers(attacker,candidates):candidates,[...circumstancePenaltyAdjustments(opts?.ignoreCircumstancePenalties),...(opts?.modifierAdjustments??[])]);
  const breakdown=[`Base +${base}`,...resolved.trace.filter(t=>t.applied).map(({modifier:m})=>`${m.value>0?'+':''}${m.value} ${m.source}`)];
  return {bonus:base+resolved.total,mapPenalty,breakdown,modifierTrace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,baseStatisticSource:alternate?.sourceId,featIssues:owned.issues};
}

/** Song of Strength applies only to Athletics checks and defenses against Athletics actions. */
export function songOfStrengthModifiers(c:Pick<Combatant,'conditions'>):NumericModifier[]{
 return c.conditions.some(e=>e.name==='Song of Strength')?[{source:'song-of-strength',type:'status',value:Math.max(1,...c.conditions.filter(e=>e.name==='Song of Strength').map(e=>e.value??1))}]:[];
}
const maneuverPenalties=(c:Combatant,action:'disarm'|'grapple'|'reposition'|'shove'|'trip'):NumericModifier[]=>c.conditions.flatMap(k=>{
 const value=k.maneuverPenalties?.[action];
 return value?[{source:k.name,type:'circumstance' as const,value}]:[];
});
export function resolveAthleticsDefenseDC(c:Combatant,save:'fortitude'|'reflex',action?:'grapple'):number{
 return 10+resolveEffectiveSave(c,save,[
   ...heritageManeuverDefense(c,action??''),
   ...(action==='grapple'?unfetteredModifiers(c,['grabbed']):[]),
   ...(action?maneuverPenalties(c,action):[]),
   ...(action?ownedCheckModifiers(c,{kind:'defense',statistic:save,action}):[]),
   ...songOfStrengthModifiers(c),
   ...(save==='fortitude'&&ownedArchetypeGrant(c,'wrestler')?[{source:'feats:5npovgLMUlvtot2J',type:'circumstance' as const,value:2}]:[])
 ]).total;
}
export function tumbleThroughDC(c:Combatant){
 const anchored=c.conditions.some(k=>k.name==='Tunnel Wall'&&k.sourceId===TUNNEL_WALL&&k.expiresOnId===c.id&&k.durationRounds===1)&&ownedArchetypeGrant(c,'tunnelWall');
 return 10+resolveEffectiveSave(c,'reflex',anchored?[{source:TUNNEL_WALL,type:'circumstance',value:4}]:[]).total;
}
export function maneuverDefenseDC(c:Combatant,save:'fortitude'|'reflex',action:'shove'|'trip'|'reposition'|'disarm'):number{
 return 10+resolveEffectiveSave(c,save,[
   ...((action==='shove'||action==='trip')&&tenaciousActive(c)?[{source:'Tenacious Stance',type:'circumstance' as const,value:2}]:[]),
   ...(action==='disarm'&&save==='reflex'&&ownedArchetypeGrant(c,'swordmaster')?[{source:'Swordmaster Dedication',type:'circumstance' as const,value:2}]:[]),
   ...(action==='disarm'&&save==='reflex'&&disarmingStance(c)?[{source:'Disarming Stance',type:'circumstance' as const,value:2}]:[]),
   ...deadweightManeuverModifiers(c.conditions,action),
   ...(action==='reposition'?unfetteredModifiers(c,['grabbed']):[]),
   ...classFeatGroundDefense(c,action),
   ...stanceManeuverDefense(c,save,action),
   ...timedConsumableManeuverDefense(c.conditions,save,action),
   ...heritageManeuverDefense(c,action),
   ...maneuverPenalties(c,action),
   ...ownedCheckModifiers(c,{kind:'defense',statistic:save,action}),
   ...songOfStrengthModifiers(c)
 ],undefined,undefined,undefined,{defenseDC:true,action,forcedMovement:action==='shove'||action==='reposition',inflictsProne:action==='trip'}).total;
}
/** Action-specific Will DC modifiers leave ordinary saves and DCs unchanged. */
/** "Your class DC or spell DC, whichever is higher." */
export const classOrSpellDC=(actor:Pick<Combatant,'classDC'|'level'|'spellcasters'>)=>Math.max(actor.classDC??10+actor.level+2,...(actor.spellcasters??[]).map(s=>s.spellDC));
export function resolveWillDefenseDC(c:Combatant,action:'coerce'|'demoralize'|'make-an-impression'|'request',extra:readonly NumericModifier[]=[]):number{
 return 10+resolveEffectiveSave(c,'will',[...itemProvocationWillDefenseModifiers(c,action),...ancestryWillDefenseModifiers(c,action),...ownedCheckModifiers(c,{kind:'defense',statistic:'will',action}),...extra]).total;
}
export function getEffectiveSave(c: Combatant, save: 'fortitude' | 'reflex' | 'will', context?:{trap?:boolean}): number {
  return resolveEffectiveSave(c,save,[],context?.trap===true?['trap']:undefined).total;
}

/** Add only current effects to the projected base save. */
export function resolveEffectiveSave(c:Combatant,save:'fortitude'|'reflex'|'will',extra:readonly NumericModifier[]=[],effectTraits?:readonly string[],adjustments?:readonly NumericModifierAdjustment[],originTraits?:readonly string[],wornContext?:WornDefenseContext){
 const worn=wornSaveModifiers(c,save,effectTraits,wornContext,originTraits);
 const owned=effectTraits===undefined?{candidates:[],issues:[]}:inheritedEffectSaveModifiers(c,save,effectTraits);
 const resolved=stackModifiers([
   ...(save==='reflex'&&c.mountedOnId?[{source:'Mounted',type:'circumstance' as const,value:ridingFeat(c,'Born in the Saddle')?-1:-2}]:[]),
   ...owned.candidates,
   ...classFeatSaveModifiers(c,effectTraits,originTraits),...eidolonNatureSaveModifiers(c,effectTraits,wornContext),...unfetteredModifiers(c,wornContext?.inflictedConditions),
   ...sparklingTargeSaveModifiers(c,wornContext?.magical),
   ...worn.candidates,...wieldedSaveModifiers(c,save,effectTraits,wornContext,originTraits),
   ...wornContextualSaveModifiers(c,save,effectTraits,wornContext?.spellOrigin),
   ...scopedClassModifiers(c,save,{originTraits}),
   ...combatConditionCandidates(c,save,undefined,undefined,effectTraits),
   ...timedConsumableSaveDrawbacks(c.conditions,save,effectTraits),
   ...sereneWillModifiers(c.conditions,save,effectTraits),
   {source:'Amped Daze',type:'status',value:save==='will'&&hasCondition(c,'Daze Weakness')?-1:0},
   {source:'Calculate Threats',type:'circumstance',value:save==='reflex'&&hasCondition(c,'Calculate Threats')?2:0},
   {source:'Restore the Mind',type:'status',value:effectTraits?.some(t=>t.trim().toLowerCase()==='mental')&&hasCondition(c,'Restore the Mind')?1:0},
   ...(effectTraits?.some(t=>t.trim().toLowerCase()==='fear')?dockhandSwigModifiers(c,'fear-save'):[]),
   {source:'Reinforced',type:'status',value:hasCondition(c,'Reinforced')?1:0},
   {source:'Cobra Stance',type:'circumstance',value:save==='fortitude'?stanceFortitudeBonus(c):0},
   ...oracleCurseSaveModifiers(c,save,{effectTraits,forcedMovement:wornContext?.forcedMovement}),
   ...((wornContext?.forcedMovement||wornContext?.inflictsProne)&&hasCondition(c,'Anchor')?[{source:'actions:xpsD4DsYHKXCB4ac',type:'circumstance' as const,value:getConditionValue(c,'Anchor')||2}]:[]),
   ...extra,
 ],adjustments);
 return {base:c.saves[save],total:c.saves[save]-worn.included+resolved.total,trace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,wornIssues:worn.issues,featIssues:owned.issues};
}

/** Actual effect saves, not DCs. */
export function resolveEffectSave(
  c:Combatant,
  save:'fortitude'|'reflex'|'will',
  traits?:readonly string[],
  extra:readonly NumericModifier[]=[],
  originTraits?:readonly string[],
  adjustments?:readonly NumericModifierAdjustment[],
  effectClock?:CompiledEffectClockContext,
  affliction?:AfflictionSaveContext,
  wornContext?:WornDefenseContext
){
 const poison=traits?.some(t=>t.trim().toLowerCase()==='poison')&&druidPoisonResistance(c)>0;
 const result=resolveEffectiveSave(c,save,[...extra,{
   source:'Jellyfish Stance',
   type:'circumstance',
   value:save==='reflex'&&activeClassStance(c)==='Jellyfish Stance'?2:0
 },{source:'Tributary Circulation',type:'circumstance',value:hasCondition(c,'Tributary Circulation')&&(save==='will'||traits?.some(t=>t.trim().toLowerCase()==='poison'))?2:0},...entreatSaveModifiers(c,traits),...gardenCalmModifiers(c,traits),...overflowingSaveModifiers(c,traits,!!wornContext?.magical||!!wornContext?.spellOrigin),...levelSixSaveModifiers(c,save,wornContext?.inflictedConditions),
   ...(save!=='reflex'&&inSpiritTrance(c)?[{source:'Spirit Trance',type:'status' as const,value:1}]:[]),
   ...ownedCheckModifiers(c,saveCheck(save,{traits,originTraits,inflictedConditions:wornContext?.inflictedConditions,magical:wornContext?.magical,spell:wornContext?.spellOrigin?true:undefined})),
   ...((wornContext?.magical||wornContext?.spellOrigin||traits?.some(t=>['magical','arcane','divine','occult','primal'].includes(t.trim().toLowerCase())))&&c.feats?.some(f=>f.publishedFeatSourceId==='feats:zsubK6PaY58fOYCb'||f.name.trim().toLowerCase()==='lucky keepsake')?[{source:'Lucky Keepsake',type:'circumstance' as const,value:1}]:[]),
   ...archetypeCheckModifiers(c,'effect-save',{effect:traits,inflicts:wornContext?.inflictedConditions}),
   ...timedConsumableScopedSaveModifiers(c.conditions,originTraits,affliction,effectClock?.nowSeconds),...timedConsumableOutcomeSaveModifiers(c.conditions,wornContext?.inflictedConditions,save),...versatileFeatSaveModifiers(c,save,traits),...reviewedAncestrySaveModifiers(c,save,traits,originTraits,wornContext?.inflictedConditions),...twitchyHazardDefenseModifiers(c,traits?.some(t=>['hazard','trap'].includes(t.trim().toLowerCase()))||originTraits?.some(t=>['hazard','trap'].includes(t.trim().toLowerCase()))),...ancestrySourceCheckModifiers(c,originTraits),...ancestryIllusionModifiers(c,save,traits),...liveCompiledModifiers(c,save,traits,effectClock),...(poison?[{source:'Poison Resistance',type:'status' as const,value:1}]:[]),{source:'barbarian:effect-save',type:'status',value:barbarianEffectSaveBonus(c,traits)}],traits,adjustments,originTraits,affliction?.kind==='exposure'?{...wornContext,initialDiseaseExposure:true}:wornContext);
 return {...result,issues:[...result.featIssues,...result.wornIssues]};
}


/** Apply degree features once using explicit traits and the original roll degree. */
export function resolveRolledEffectSave(
  c:Combatant,
  save:'fortitude'|'reflex'|'will',
  natural:number,
  dc:number,
  traits?:readonly string[],
  extra:readonly NumericModifier[]=[],
  originTraits?:readonly string[],
  contributions: {modifierAdjustments?:readonly NumericModifierAdjustment[];degreeAdjustments?:readonly DegreeAdjustment[];effectClock?:CompiledEffectClockContext;damaging?:boolean;affliction?:AfflictionSaveContext;movement?:MovementSaveContext;magical?:boolean;hostileEffect?:boolean;spellOrigin?:WornDefenseContext['spellOrigin'];originId?:string;allCombatants?:readonly Combatant[];/** The size of whoever made an area effect. */areaOriginSize?:Combatant['size'];/** A witch or hag cast this spell. */witchSpell?:boolean}={}
){
 const normalized=traits?.map(t=>t.trim().toLowerCase());
 const fear=normalized?.includes('fear')??false;
 const mental=normalized?.includes('mental')??false;
 const result=resolveEffectSave(c,save,normalized,[...extra,...investigationSaveModifiers(c,contributions.originId),...deadweightSaveModifiers(c.conditions,contributions.movement),...mountainMovementDefense(activeClassStance(c),contributions.movement?.forcedMovement===true||contributions.movement?.inflictsProne===true),...((contributions.movement?.forcedMovement===true||contributions.movement?.inflictsProne===true)&&hasCondition(c,'Anchor')?[{source:'actions:xpsD4DsYHKXCB4ac',type:'circumstance' as const,value:getConditionValue(c,'Anchor')||2}]:[]),...earthbondSaveModifiers(c,contributions.movement?.forcedMovement),...(contributions.movement?.inflictsProne?classFeatGroundDefense(c,'prone-save'):[]),...armorSaveCandidates(
   coveringArmor(c),
   c.playerAttributes?.dex,
   save,
   contributions.damaging===true,c
 ),
   {source:'effect:save-fear',type:'status',value:fear?Math.max(statusBonus(c,'save-fear'),heldImplementBonus(c,'regalia')):0},
   {source:'effect:soothe',type:'status',value:mental?getConditionValue(c,'Soothe'):0},
   {source:'Sheltering Wing',type:'circumstance',value:shelteringWingSave(c,!!contributions.spellOrigin)},
   ...formationTraining(c,contributions.allCombatants,save==='reflex'&&contributions.areaOriginSize!==undefined),
   {source:'Spell Parry',type:'circumstance',value:contributions.magical===true||!!contributions.spellOrigin?spellParryBonus(c):0},
   {source:'Emblazon Energy',type:'circumstance',value:emblazonedShieldSave(c,normalized)},
   {source:'Esoteric Warden',type:'status',value:esotericWardenBonus(c,contributions.originId,'save')},
   {source:'Spell Protection Array',type:'status',value:spellProtectionArraySaveBonus(c,contributions.allCombatants,contributions.magical===true||!!contributions.spellOrigin)},
   {source:'Undying Conviction',type:'status',value:undyingConvictionSaveBonus(c,contributions.allCombatants,save,normalized)},
   ...marshalSaveModifiers(c,save,mental,originTraits),
 ],originTraits,contributions.modifierAdjustments,contributions.effectClock,contributions.affliction,{...contributions.movement,magical:contributions.magical,spellOrigin:contributions.spellOrigin});
 const rollTotal=natural+result.total;
 const rawDegree=evaluateDegreeOfSuccess(natural,rollTotal,dc);
 const featured=applySaveFeatures(c,save,rawDegree,{fear,traits:normalized,originTraits,inflictedConditions:contributions.movement?.inflictedConditions,hostileEffect:contributions.hostileEffect,magical:contributions.magical,spell:contributions.spellOrigin?true:undefined,damaging:contributions.damaging});
 const sized=ancestryAreaSaveDegree(c,save,rawDegree,contributions.areaOriginSize);
 const degree=featured!==rawDegree?featured:sized!==rawDegree?sized:witchSpellSaveDegree(c,rawDegree,traits,contributions.witchSpell===true);
 return {...result,natural,rollTotal,dc,rawDegree,preAdjustmentDegree:degree,...applyDegreeAdjustments(degree,contributions.degreeAdjustments)};
}

/** Rolled targeted checks; Assurance is separate. */
export function resolveTargetedCombatSkillCheck(
 actor:Combatant,skill:SkillKey,target:Pick<Combatant,'level'>&Partial<Pick<Combatant,'id'|'traits'>>,kind:string,
 extra:readonly NumericModifier[]=[],effectClock?:CompiledEffectClockContext
){
 const bonus=kind==='demoralize'&&skill==='intimidation'?dragonsPresenceDemoralizeModifier(actor,target):undefined;
 return resolveCombatSkillCheck(actor,skill,[...extra,...cooperationModifiers(actor,target.id,kind,skill),...(bonus?[bonus]:[]),...(kind==='demoralize'&&skill==='intimidation'?harshJudgementModifiers(actor,target.id):[]),...targetScopedRollModifiers(actor,'skill',target.id)],'rolled-skill',kind,{traits:target.traits},effectClock);
}
