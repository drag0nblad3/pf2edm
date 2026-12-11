import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {deadweightManeuverModifiers,deadweightSaveModifiers,type MovementSaveContext} from '../integration/deadweightMutagenRules';
import {stagedEquipmentArmorClass} from '../integration/stagedEquipmentModifiers';
import {sereneWillModifiers,sereneSaveDegree} from '../integration/sereneMutagenRules';
import {timedPersistentPoisonSaveModifiers,timedConsumableManeuverDefense,timedConsumableFearSuccessUpgrade,timedConsumablePerceptionModifiers,timedConsumableSkillModifiers,timedConsumableScopedSaveModifiers,timedConsumableSaveDrawbacks,timedConsumableFortitudeDegree,timedConsumableDexAttackModifiers,timedConsumableBombCoverReduction,timedConsumableWeaponAttackDrawbacks,timedConsumableUnarmedAttackModifiers,type AfflictionSaveContext} from '../integration/timedConsumableEffects';
import {lookupEquipment,isPublishedBomb} from '../../equipmentCompendium';
import {constructSpellDefense} from '../integration/constructCompanion';
import {innovationArmorModifiers,innovationArmorSpellDefense} from '../integration/inventorArmorInnovation';
import {hasSuccessfulOverdrive} from '../integration/inventorOverdriveState';
import {livingFortificationAC} from '../integration/gunslingerInitiativeDeeds';
import {scopedClassModifiers,crashWeaponModifiers} from '../imports/scopedClassRules';
import {armorSkillCandidates,armorSaveCandidates} from '../../armorCheckRules';
import {weaponParryAC} from '../traits/weaponParry';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {isOffGuardAgainst,creatureCoverBonus} from './defensiveGeometry';
export {isOffGuardAgainst,creatureCoverBonus,isFlankedBy,surpriseAttackApplies,callowMayOffGuard} from './defensiveGeometry';
import { heldImplementBonus } from '../integration/thaumaturge';
import { stanceAcModifiers, stanceFortitudeBonus } from '../../earlyClassFeatures';
import {overextendingFeintPenalty} from '../integration/feintAttackEffects';
import {normalizeTraits} from '../traits/traitRegistry';
import {publishedKickbackModifiers} from '../imports/publishedKickback';
import {pointBlankActive} from '../integration/fighterStances';
import {clockworkDefenseAC} from '../integration/clockworkSoldier';
import {monsterHunterCandidates} from '../integration/monsterHunter';
import { effectiveShieldWeapon, activeSkillStratagem, duelingParryBonus, twinParryBonus, strikeRangeIncrement, outwitAgainst, raisedShieldACBonus, barbarianEffectSaveBonus, adrenalineRushBonus, rangerPreyActive } from '../../playerRules';
import { oracleCurseSaveModifiers, oracleCursePerceptionModifiers, oracleCurseAttackModifiers } from '../../oracleClass';
import {projectCombatTemporarySkill} from '../integration/temporaryMutagenSkills';
import {untrainedCheckBonus} from '../exploration/untrainedImprovisation';
import { creatureDistanceFt } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {druidPoisonResistance} from '../../playerRules';
import {liveCompiledModifiers,thicketUntrainedDeception} from '../integration/liveCompiledEffects';
import { heritageSaveModifiers, heritageSaveDegree, heritageManeuverDefense, heritageAthleticsModifiers, heritageMagicSkillModifiers, heritageSeekModifiers } from '../../ancestryHeritageRules';
import { ancestryFeatSaveDegree, ancestrySourceCheckModifiers, ancestryIllusionModifiers, dragonsPresenceDemoralizeModifier, versatileFeatSaveModifiers } from '../../ancestryFeatEffects';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree } from '../imports/inheritedCheckEffects';
import { monsterEffectSaveModifiers, monsterWillDefenseModifiers, type MonsterWillDefenseAction } from '../imports/monsterSaveModifiers';
import { wornSaveModifiers,type WornDefenseContext } from '../imports/wornSaveModifiers';
import {wornSkillModifiers,type WornCheckContext} from '../imports/wornItemModifiers';
import { weaponHistoryProfile } from '../integration/weaponHistory';
import {applyDegreeAdjustments,type DegreeAdjustment} from '../resolution/checks';
import {tauntAttackModifiers} from '../integration/guardianTaunt';
import { circumstancePenaltyAdjustments, stackModifiers, type NumericModifierAdjustment, type NumericModifier } from '../resolution/modifiers';
import { combatStatusPenalty, combatStatusBonus, combatStatusCandidates, combatConditionCandidates, dockhandSwigModifiers, weaponConditionAttribute, type CombatPenaltyTag } from '../integration/combatConditionModifiers';
import { projectCombatConditions } from '../integration/combatConditionProjection';
import { conditionModifiers } from '../effects/conditions';
import { sensoryConsequences } from '../effects/conditionChecks';
import { ownedCombatFlatModifiers,resolveContextualFeatCheck,type ContextualFeatAction } from '../imports/runtimeModifiers';
import {
  Combatant,
  GridTile,
  WeaponAttack,
} from '../../../types/pf2e';
import { computeMAP, evaluateDegreeOfSuccess } from '../../pf2eRules';
import type { DegreeOfSuccess, SkillKey } from '../../../types/pf2e';
import { hasCondition, getConditionValue, conditionWithinSourceReach } from './conditionState';

type PenaltyTag=CombatPenaltyTag;
/** Compatibility exports; condition semantics and stacking have a single owner. */
export function statusPenalty(c:Combatant,tag:PenaltyTag):number {
 return combatStatusPenalty(c,tag);
}
export function statusBonus(c:Combatant,tag:'attack'|'damage'|'save-fear'):number {
 return combatStatusBonus(c,tag);
}

export function skillPenaltyTag(skill: SkillKey): PenaltyTag {
  if (skill === 'athletics') return 'skill-str';
  if (skill === 'acrobatics' || skill === 'stealth' || skill === 'thievery') return 'skill-dex';
  if (['arcana', 'crafting', 'occultism', 'society', 'medicine', 'nature', 'religion', 'survival', 'deception', 'diplomacy', 'intimidation', 'performance'].includes(skill)) return 'skill-mental';
  return 'skill';
}

/** Recover verified projected item contributions before adding contextual
 * item bonuses. For unknown legacy bases keep baked totals and suppress new
 * item candidates rather than risk double counting. */
export function resolveCombatSkillCheck(
  c: Combatant, skill: SkillKey,
  extra: readonly NumericModifier[] = [], action?: ContextualFeatAction|'rolled-skill'|'identify-magic'|'decipher-writing'|'recall-knowledge',
  actionScope?:string,
) {
  const {base:rawBase,candidates}=combatStatisticCandidates(c,skill,[...combatConditionCandidates(c,skillPenaltyTag(skill)),...timedConsumableSkillModifiers(c.conditions,skill,actionScope??action)],[...extra,...(action?armorSkillCandidates(c.armorCheck,c.playerAttributes?.str,skill):[]),...(skill==='athletics'?heritageAthleticsModifiers(c,action):[]),...(['arcana','nature','occultism','religion'].includes(skill)?heritageMagicSkillModifiers(c,action):[]),...liveCompiledModifiers(c,skill),...(skill==='athletics'?songOfStrengthModifiers(c):[]),{source:'feat:adrenaline-rush',type:'status',value:adrenalineRushBonus(c,skill,action)},...(['deception','diplomacy','intimidation'].includes(skill)?[{source:'Regalia implement',type:'circumstance' as const,value:heldImplementBonus(c,'regalia')}]:[])],{action:actionScope??action});
  const projected=projectCombatTemporarySkill(c,skill,rawBase),base=projected?.base??rawBase,rank=projected?.rank??c.skillRanks?.[skill];
  // Explicit rolled skill checks only; the compatibility accessor also feeds DCs.
  const proficiency=action&&action!=='recall-knowledge'&&c.side==='pc'&&c.skills[skill]!==undefined?
    untrainedCheckBonus(c,skill,rank,base,c.playerAttributes):0;
  const thicket=action&&skill==='deception'&&c.side==='pc'&&rank===0&&base===c.playerAttributes?.cha&&thicketUntrainedDeception(c)?c.level:0;
  const untrained=Math.max(proficiency,thicket);
  const applicable:NumericModifier[]=untrained?[...candidates,{source:thicket>=untrained?'Thicket of Knives':'Untrained Improvisation',type:'proficiency',value:untrained}]:candidates;
  if(action&&action!=='rolled-skill'&&action!=='identify-magic'&&action!=='decipher-writing'&&action!=='recall-knowledge')return resolveContextualFeatCheck(c,action,skill,base,applicable);
  const result=stackModifiers(applicable);
  return {base,total:base+result.total,trace:result.trace,issues:[]};
}

/** Compatibility numeric accessor; the same conditions feed actual checks. */
export function getEffectiveSkill(c: Combatant, skill: SkillKey): number {
  return resolveCombatSkillCheck(c, skill).total;
}

/** Shared statistic decomposition for actual checks and passive DCs. */
function combatStatisticCandidates(c:Combatant,selector:SkillKey|'perception',conditions:readonly NumericModifier[],extra:readonly NumericModifier[],context:WornCheckContext={}){
 const worn=wornSkillModifiers(c,selector,context);
 const base=(selector==='perception'?c.perception:c.skills[selector]??0)-(worn?.included??0);
 const candidates=[
   ...conditions,...(worn?.candidates??[]),...scopedClassModifiers(c,selector),...innovationArmorModifiers(c,selector,hasSuccessfulOverdrive(c)),
   // Curse of Torrential Knowledge: status penalty to Perception equal to cursebound.
   ...(selector==='perception'?oracleCursePerceptionModifiers(c):[]),
   ...extra.map(m=>m.type==='proficiency'||(m.type==='item'&&!worn)
     ? {...m,applicable:false,exclusionReason:'Unknown base contribution provenance'}
     : m),
 ];
 return {base,candidates};
}

/** Sensory facts must come from the executing action. Do not infer the
 * observer's senses from darkvision, damage type or the target's traits. */
/** Trap Finder applies only to explicit trap contexts; a generic hazard is not necessarily a trap. */
function trapFinderModifiers(c:Combatant,isTrap:boolean|undefined):NumericModifier[]{
 const owned=c.side==='pc'&&c.level>=1&&c.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='trap finder'&&f.level<=c.level);
 return isTrap===true&&owned?[{source:'Trap Finder',type:'circumstance',value:1}]:[];
}
export interface PerceptionCheckContext {
 findingTrap?:boolean;
 findingSecretDoor?:boolean;
 initiative?:boolean;
 hearingBased?:boolean; // mixed-sense check, not a check requiring hearing
 requiresHearing?:boolean;
 requiresVision?:boolean;
 visionOnlyPrecise?:boolean;
 againstActorId?:string;
 targetTraits?:readonly string[];
 /** Explicit traits of the effect being examined, not of its creator. */
 effectTraits?:readonly string[];
}
export function resolveCombatPerceptionCheck(c:Combatant,context:PerceptionCheckContext={},extra:readonly NumericModifier[]=[]){
 const effects=projectCombatConditions(c);
 const conditions=conditionModifiers(effects,{kind:'check',selector:'perception',attribute:'wis',
   initiative:context.initiative,hearingBased:context.hearingBased,visionOnlyPrecise:context.visionOnlyPrecise,againstActorId:context.againstActorId});
 const timed=timedConsumablePerceptionModifiers(c.conditions,!context.initiative&&(context.findingTrap===true||context.findingSecretDoor===true),context.requiresVision===true);
 // Validated live grants are condition contributions, not unproven baked equipment.
 const {base,candidates}=combatStatisticCandidates(c,'perception',[...conditions,...timed],[...extra,...liveCompiledModifiers(c,'perception'),...trapFinderModifiers(c,context.findingTrap&&!context.initiative),...ancestrySourceCheckModifiers(c,context.targetTraits),...ancestryIllusionModifiers(c,'perception',context.effectTraits)],{auditory:context.hearingBased===true||context.requiresHearing===true});
 const result=stackModifiers(candidates);
 const sensory=sensoryConsequences(effects.filter(e=>e.againstActorId===undefined||e.againstActorId===context.againstActorId),{
   visionOnlyPrecise:context.visionOnlyPrecise===true,requiresHearing:context.requiresHearing,requiresVision:context.requiresVision});
 return {base,total:base+result.total,trace:result.trace,automaticCriticalFailure:sensory.automaticCriticalFailure};
}
export function resolveRolledPerceptionCheck(c:Combatant,natural:number,dc:number,context:PerceptionCheckContext,extra:readonly NumericModifier[]=[]){
 const result=resolveCombatPerceptionCheck(c,context,extra);
 const rollTotal=natural+result.total;
 const degree:DegreeOfSuccess=result.automaticCriticalFailure?'criticalFailure':evaluateDegreeOfSuccess(natural,rollTotal,dc);
 return {...result,natural,rollTotal,dc,degree};
}
/** Hunt Prey: target-scoped circumstance bonus for Seek only, not initiative or passive DC. */
export function resolveSeekPerception(c:Combatant,targetId:string,sought?:{distanceFt:number;state:'observed'|'hidden'|'undetected'}){
 const hunting=rangerPreyActive(c,targetId);
 return resolveCombatPerceptionCheck(c,{hearingBased:true,againstActorId:targetId},[
  {source:'Hunt Prey',type:'circumstance',value:hunting?2:0},
  {source:'Skill Stratagem',type:'circumstance',value:activeSkillStratagem(c,targetId)?1:0},
  ...(sought?heritageSeekModifiers(c,sought.distanceFt,sought.state):[]),
 ]);
}
/** Passive Perception DC is not a sensory check. Check-only conditions
 * (deafened, blinded, fascinated) do not reduce it. */
export function resolveCombatPerceptionDC(c:Combatant,againstActorId?:string,extra:readonly NumericModifier[]=[]){
 const conditions=conditionModifiers(projectCombatConditions(c),{kind:'dc',selector:'perception',attribute:'wis',againstActorId});
 const {base,candidates}=combatStatisticCandidates(c,'perception',conditions,extra);
 const result=stackModifiers(candidates);
 return {base,total:base+result.total,dc:10+base+result.total,trace:result.trace};
}
/** Historical numeric accessor retains mixed-sense check semantics for
 * unmigrated callers. DC consumers must use resolveCombatPerceptionDC. */
export function getEffectivePerception(c: Combatant): number {
  return resolveCombatPerceptionCheck(c,{hearingBased:true}).total;
}

/**
 * Bravery: a success on a Will save against a fear effect becomes a critical success.
 */
export function applySaveFeatures(
  c: Combatant,
  save: 'fortitude' | 'reflex' | 'will',
  degree: DegreeOfSuccess,
  opts?: { fear?: boolean; traits?: readonly string[]; originTraits?:readonly string[] }
): DegreeOfSuccess {
  const serene=sereneSaveDegree(c.conditions,save,degree,opts?.traits);if(serene!==degree)return serene;
  if(save==='fortitude'){const upgraded=timedConsumableFortitudeDegree(c.conditions,degree);if(upgraded!==degree)return upgraded;}
  if(degree==='success'&&(opts?.fear||opts?.traits?.some(t=>t.trim().toLowerCase()==='fear'))&&timedConsumableFearSuccessUpgrade(c.conditions))return 'criticalSuccess';
  if (save === 'will' && opts?.fear && c.hasBravery && degree === 'success') return 'criticalSuccess';
  const inherited=inheritedEffectSaveDegree(c,save,degree,opts?.traits,opts?.originTraits).degree;
  // Evaluate each degree adjuster against the original degree: upgrades never cascade.
  if(inherited!==degree)return inherited;
  const heritage=heritageSaveDegree(c,degree,opts?.traits);
  if(heritage!==degree)return heritage;
  return ancestryFeatSaveDegree(c,degree,opts?.traits);
}


export function getEffectiveAC(
  target: Combatant,
  attacker: Combatant | null,
  allCombatants: Combatant[],
  tileMap: Map<string, GridTile>,
  opts?: { spell?:boolean; ranged?: boolean; area?: boolean; extraCircumstanceAC?:number; activityOffGuard?:boolean; trapAttack?:boolean; ignoreLesserCover?:boolean; bombSourceId?:string; effectClock?:CompiledEffectClockContext; extraModifiers?:readonly NumericModifier[]; modifierAdjustments?:readonly NumericModifierAdjustment[] }
) {
  const {offGuard,flanked}=isOffGuardAgainst(target,attacker,allCombatants,opts?.ranged===false&&!opts?.area);
  const isOffGuard=offGuard||opts?.activityOffGuard===true;
  const owned=ownedCombatFlatModifiers(target,'ac',{raging:hasCondition(target,'Raging')});
  // Geometry and legacy effect adapters contribute candidates; C owns the
  // sign-specific typed stacking. Do not count inherited Off-Guard twice.
  const candidates:NumericModifier[]=[
    ...owned.candidates,
    ...constructSpellDefense(target,opts?.spell===true),...innovationArmorSpellDefense(target,opts?.spell===true),
    ...scopedClassModifiers(target,'ac',{ranged:opts?.area?undefined:opts?.ranged,originTraits:attacker?.traits}),
    ...livingFortificationAC(target),
    ...combatConditionCandidates(target,'ac',undefined,attacker?.id).filter(m=>m.source!=='off-guard'),
    ...liveCompiledModifiers(target,'ac',undefined,opts?.effectClock),
    ...(!opts?.area?monsterHunterCandidates(target,'Monster Warden',attacker?.id):[]),
    ...trapFinderModifiers(target,opts?.trapAttack&&!opts?.area),
    {source:'Lay on Hands penalty',type:'status',value:-getConditionValue(target,'Lay on Hands Penalty')},
    {source:'Lay on Hands AC',type:'status',value:getConditionValue(target,'Lay on Hands AC')},
    {source:'Reinforced',type:'status',value:hasCondition(target,'Reinforced')?1:0},
    {source:'Magic Hide',type:'status',value:hasCondition(target,'Magic Hide')?1:0},
    {source:'Familiar of Balanced Luck',type:'status',value:hasCondition(target,'Familiar Luck Bonus')?1:0},
    {source:'Familiar of Balanced Luck penalty',type:'status',value:hasCondition(target,'Familiar Luck Penalty')?-1:0},
    {source:flanked?'Off-Guard (Flanked)':'Off-Guard',type:'circumstance',value:isOffGuard?-2:0},
    {source:'Defensive reaction',type:'circumstance',value:opts?.extraCircumstanceAC??0},
    {source:'Scamper',type:'circumstance',value:hasCondition(target,'Scamper')?2:0},
    ...weaponParryAC(target),
    {source:'Dueling Parry',type:'circumstance',value:duelingParryBonus(target)},
    {source:'Twin Parry',type:'circumstance',value:twinParryBonus(target)},
    ...target.conditions.filter(c=>c.name==='Devoted Guardian'&&conditionWithinSourceReach(target,c,allCombatants)).map(c=>({source:'Devoted Guardian',type:'circumstance' as const,value:c.value===2?2:1})),
    {source:'Calculate Threats',type:'circumstance',value:hasCondition(target,'Calculate Threats')?2:0},
    {source:'Outwit',type:'circumstance',value:!opts?.area&&outwitAgainst(target,attacker?.id)?1:0},
    {source:'Activate Defenses',type:'circumstance',value:clockworkDefenseAC(target,allCombatants)},
    // Mountain Stance (+4 item, Dex cap +0) and Crane Stance (+1 circumstance).
    {source:'Stance (item AC, Dex cap)',type:'untyped',value:target.side==='pc'?stanceAcModifiers(target).item:0},
    {source:'Stance',type:'circumstance',value:target.side==='pc'?stanceAcModifiers(target).circumstance:0},
  ];
  const shield=target.shield;
  if(hasCondition(target,'Shield Raised')&&shield&&target.shieldHeld!==false&&!isShieldBroken(shield))
    candidates.push({source:'Raised shield',type:'circumstance',value:raisedShieldACBonus(target)});
  else if(hasCondition(target,'Shield Raised')&&!shield)
    candidates.push({source:'Legacy shield spell',type:'circumstance',value:1});
  if(hasCondition(target,'Magic Shield'))candidates.push({source:'Magic Shield',type:'circumstance',value:1});

  // Cover: lesser (+1, a creature in the way), standard (+2, cover terrain), greater (+4, Take Cover behind standard)
  let coverBonus = 0;
  if (attacker) {
    const los = checkCreatureLine(attacker,target,tileMap);
    coverBonus = los.coverBonus;
    coverBonus=Math.max(coverBonus,creatureCoverBonus(attacker,target,allCombatants));
  }
  if (hasCondition(target, 'Taking Cover')) {
    if (coverBonus >= 2) coverBonus = 4;
    else if (hasCondition(target, 'Prone') && opts?.ranged) coverBonus = 4;
    else coverBonus = Math.max(coverBonus, 2);
  }
  if(opts?.ignoreLesserCover&&coverBonus===1)coverBonus=0;
  if(attacker&&opts?.ranged&&!opts.area&&opts.bombSourceId){
    const bomb=lookupEquipment(opts.bombSourceId);
    if(isPublishedBomb(bomb)&&bomb.t.includes('alchemical'))coverBonus=Math.max(0,coverBonus-timedConsumableBombCoverReduction(attacker.conditions));
  }
  if(coverBonus>0)candidates.push({source:'Cover',type:'circumstance',value:coverBonus});
  const composed=stagedEquipmentArmorClass(target,[...candidates,...(opts?.extraModifiers??[])],opts?.modifierAdjustments);
  const resolved=composed??stackModifiers([...candidates,...(opts?.extraModifiers??[])],opts?.modifierAdjustments);
  const applied=resolved.trace.filter(t=>t.applied).map(t=>t.modifier);
  const circumstanceBonus=applied.filter(m=>m.type==='circumstance'&&m.value>0).reduce((n,m)=>n+m.value,0);
  const baseAC=composed?.base??target.ac;
  const breakdown=[`Base ${baseAC}`,...applied.map(m=>`${m.value>0?'+':''}${m.value} ${m.source}`)];
  return {ac:baseAC+resolved.total,isOffGuard,coverBonus,breakdown,circumstanceBonus,modifierTrace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,featIssues:owned.issues};
}

/** Cover bonus to a Reflex save against an area effect originating from (ox, oy). */
export function getAreaCoverBonus(
  target: Combatant,
  ox: number,
  oy: number,
  tileMap: Map<string, GridTile>
): number {
  let cover = checkCreatureLine({x:ox,y:oy},target,tileMap).coverBonus;
  if (hasCondition(target, 'Taking Cover')) cover = cover >= 2 ? 4 : Math.max(cover, 2);
  return cover;
}

export function isShieldBroken(shield: { currentHp: number; maxHp: number; brokenThreshold?: number }): boolean {
  const bt = shield.brokenThreshold ?? Math.floor(shield.maxHp / 2);
  return shield.currentHp <= bt;
}

export function getEffectiveAttackBonus(
  attacker: Combatant,
  weapon: WeaponAttack,
  target: Combatant | null,
  overrideAttacksThisTurn?: number,
  opts?: { ignoreCircumstancePenalties?: boolean; attackAttributeOverride?: WeaponAttack['attackAttribute']; includeGuidance?: boolean; effectClock?:CompiledEffectClockContext; weaponHistoryTurnId?:string; extraModifiers?: readonly NumericModifier[]; nonlethal?: boolean; mapCandidates?:Parameters<typeof computeMAP>[3]; modifierAdjustments?:readonly NumericModifierAdjustment[]; baseStatistic?:{sourceId:string;total:number;attribute:NonNullable<WeaponAttack['attackAttribute']>} }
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
  const mapPenalty=computeMAP(overrideAttacksThisTurn??attacker.attacksThisTurn,weapon.traits,isFlurryTarget,opts?.mapCandidates);
  const owned=ownedCombatFlatModifiers(attacker,'attack');
  const candidates:NumericModifier[]=[
    ...owned.candidates,
    ...kickback.attack,
    ...projectedDexItem,
    ...timedConsumableWeaponAttackDrawbacks(attacker.conditions),
    ...(includedPotency?[{source:'baked-weapon-potency',type:'item' as const,value:includedPotency}]:[]),
    ...tauntAttackModifiers(attacker,target),
    ...crashWeaponModifiers(attacker,weapon.id),
    {source:'MAP',type:'untyped',value:mapPenalty},
    {source:'Overextending Feint',type:'circumstance',value:overextendingFeintPenalty(attacker,target)},
    {source:'Lethality choice',type:'circumstance',value:strikeLethality(weapon,opts?.nonlethal,attacker).penalty},
    ...combatConditionCandidates(attacker,weapon.isRanged?'attack-ranged':'attack-melee',alternate?.attribute??opts?.attackAttributeOverride??weaponConditionAttribute(weapon),target?.id),
    ...combatStatusCandidates(attacker,'attack'),
    ...liveCompiledModifiers(attacker,'attack',undefined,opts?.effectClock),
    ...monsterHunterCandidates(attacker,'Monster Hunter',target?.id),
    ...oracleCurseAttackModifiers(attacker,weapon.isRanged),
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
  // Target-scoped next attack bonus.
  if(target&&attacker.conditions.some(k=>k.name==='Whispers of Weakness'&&k.vsId===target.id))candidates.push({source:'Whispers of Weakness',type:'status',value:2});
  if(hasCondition(attacker,'Aided'))candidates.push({source:'Aided',type:'circumstance',value:getConditionValue(attacker,'Aided')||attacker.aidBonus||1});
  if(weapon.isRanged&&target){
    const dist=creatureDistanceFt(attacker,target);
    const rangeIncrement=strikeRangeIncrement(attacker,weapon);
    if(rangeIncrement){
      const increments=Math.max(0,Math.ceil(dist/rangeIncrement)-1);
      // Hunt Prey: waive the second increment only.
      const huntedSecond=rangerPreyActive(attacker,target.id)&&increments===1;
      if(increments&&!huntedSecond)candidates.push({source:'Range',type:'untyped',value:-2*increments});
    }
    const volley=normalizeTraits(weapon.traits,'weapon').active.find(t=>t.id==='volley')?.parameter;
    if(volley?.kind==='feet'&&dist<=volley.value&&!pointBlankActive(attacker,weapon))candidates.push({source:'Volley',type:'untyped',value:-2});
  }
  const resolved=stackModifiers(candidates,[...circumstancePenaltyAdjustments(opts?.ignoreCircumstancePenalties),...(opts?.modifierAdjustments??[])]);
  const breakdown=[`Base +${base}`,...resolved.trace.filter(t=>t.applied).map(({modifier:m})=>`${m.value>0?'+':''}${m.value} ${m.source}`)];
  return {bonus:base+resolved.total,mapPenalty,breakdown,modifierTrace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,baseStatisticSource:alternate?.sourceId,featIssues:owned.issues};
}

/** Song of Strength applies only to Athletics checks and defenses against Athletics actions. */
export function songOfStrengthModifiers(c:Pick<Combatant,'conditions'>):NumericModifier[]{
 return c.conditions.some(e=>e.name==='Song of Strength')?[{source:'song-of-strength',type:'status',value:1}]:[];
}
export function resolveAthleticsDefenseDC(c:Combatant,save:'fortitude'|'reflex'):number{
 return 10+resolveEffectiveSave(c,save,[...songOfStrengthModifiers(c),...(save==='fortitude'&&ownedArchetypeGrant(c,'wrestler')?[{source:'feats:5npovgLMUlvtot2J',type:'circumstance' as const,value:2}]:[])]).total;
}
export function maneuverDefenseDC(c:Combatant,save:'fortitude'|'reflex',action:'shove'|'trip'|'reposition'|'disarm'):number{
 return 10+resolveEffectiveSave(c,save,[...deadweightManeuverModifiers(c.conditions,action),...timedConsumableManeuverDefense(c.conditions,save,action),...(action==='disarm'?[]:heritageManeuverDefense(c,action)),...songOfStrengthModifiers(c)],undefined,undefined,undefined,{defenseDC:true,forcedMovement:action==='shove'||action==='reposition',inflictsProne:action==='trip'}).total;
}
/** Action-specific Will DC uses the ordinary typed defense stack. It does
 * not alter the creature's actual saving throws or its general Will DC. */
export function resolveWillDefenseDC(c:Combatant,action:MonsterWillDefenseAction,extra:readonly NumericModifier[]=[]):number{
 return 10+resolveEffectiveSave(c,'will',[...monsterWillDefenseModifiers(c,action),...extra]).total;
}
export function getEffectiveSave(c: Combatant, save: 'fortitude' | 'reflex' | 'will', context?:{trap?:boolean}): number {
  return resolveEffectiveSave(c,save,[],context?.trap===true?['trap']:undefined).total;
}

/** The base save already includes sheet/item/proficiency statistics; add only
 * current encounter effects and explicitly provided situational candidates. */
export function resolveEffectiveSave(c:Combatant,save:'fortitude'|'reflex'|'will',extra:readonly NumericModifier[]=[],effectTraits?:readonly string[],adjustments?:readonly NumericModifierAdjustment[],originTraits?:readonly string[],wornContext?:WornDefenseContext){
 const worn=wornSaveModifiers(c,save,effectTraits,wornContext);
 const owned=effectTraits===undefined?{candidates:[],issues:[]}:inheritedEffectSaveModifiers(c,save,effectTraits);
 const resolved=stackModifiers([
   ...owned.candidates,
   ...worn.candidates,
   ...scopedClassModifiers(c,save,{originTraits}),
   ...combatConditionCandidates(c,save,undefined,undefined,effectTraits),
   ...timedConsumableSaveDrawbacks(c.conditions,save,effectTraits),
   ...sereneWillModifiers(c.conditions,save,effectTraits),
   ...trapFinderModifiers(c,effectTraits?.some(t=>t.trim().toLowerCase()==='trap')),
   {source:'Amped Daze',type:'status',value:save==='will'&&hasCondition(c,'Daze Weakness')?-1:0},
   {source:'Calculate Threats',type:'circumstance',value:save==='reflex'&&hasCondition(c,'Calculate Threats')?2:0},
   {source:'Restore the Mind',type:'status',value:effectTraits?.some(t=>t.trim().toLowerCase()==='mental')&&hasCondition(c,'Restore the Mind')?1:0},
   ...(effectTraits?.some(t=>t.trim().toLowerCase()==='fear')?dockhandSwigModifiers(c,'fear-save'):[]),
   {source:'Reinforced',type:'status',value:hasCondition(c,'Reinforced')?1:0},
   {source:'Cobra Stance',type:'circumstance',value:save==='fortitude'?stanceFortitudeBonus(c):0},
   ...oracleCurseSaveModifiers(c,save),
   ...extra,
 ],adjustments);
 return {base:c.saves[save],total:c.saves[save]-worn.included+resolved.total,trace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,wornIssues:worn.issues,featIssues:owned.issues};
}

/** Only actual saves against a known effect receive effect-specific feat
 * bonuses. Generic getEffectiveSave is also used for static DCs. */
export function resolveEffectSave(c:Combatant,save:'fortitude'|'reflex'|'will',traits?:readonly string[],extra:readonly NumericModifier[]=[],originTraits?:readonly string[],adjustments?:readonly NumericModifierAdjustment[],effectClock?:CompiledEffectClockContext,affliction?:AfflictionSaveContext,wornContext?:WornDefenseContext){
 const poison=traits?.some(t=>t.trim().toLowerCase()==='poison')&&druidPoisonResistance(c)>0;
 const result=resolveEffectiveSave(c,save,[...extra,...timedConsumableScopedSaveModifiers(c.conditions,originTraits,affliction,effectClock?.nowSeconds),...heritageSaveModifiers(c,traits,save),...versatileFeatSaveModifiers(c,save,traits),...ancestrySourceCheckModifiers(c,originTraits),...ancestryIllusionModifiers(c,save,traits),...liveCompiledModifiers(c,save,traits,effectClock),...monsterEffectSaveModifiers(c,save,traits),...(poison?[{source:'Poison Resistance',type:'status' as const,value:1}]:[]),{source:'barbarian:effect-save',type:'status',value:barbarianEffectSaveBonus(c,traits)}],traits,adjustments,originTraits,wornContext);
 return {...result,issues:[...result.featIssues,...result.wornIssues]};
}


/** Resolve an actual effect save, preserving the unmodified roll degree for
 * deductions and applying inherited degree features only once. No trait
 * inference from a creature, damage type, condition name or effect prose. */
export function resolveRolledEffectSave(c:Combatant,save:'fortitude'|'reflex'|'will',natural:number,dc:number,traits?:readonly string[],extra:readonly NumericModifier[]=[],originTraits?:readonly string[],contributions: {modifierAdjustments?:readonly NumericModifierAdjustment[];degreeAdjustments?:readonly DegreeAdjustment[];effectClock?:CompiledEffectClockContext;damaging?:boolean;affliction?:AfflictionSaveContext;movement?:MovementSaveContext;inflictsPersistentPoison?:boolean;magical?:boolean}={}){
 const normalized=traits?.map(t=>t.trim().toLowerCase());
 const fear=normalized?.includes('fear')??false;
 const mental=normalized?.includes('mental')??false;
 const result=resolveEffectSave(c,save,normalized,[...extra,...deadweightSaveModifiers(c.conditions,contributions.movement),...timedPersistentPoisonSaveModifiers(c.conditions,save,contributions.inflictsPersistentPoison===true),...armorSaveCandidates(c.armorCheck,c.playerAttributes?.dex,save,contributions.damaging===true),
   {source:'effect:save-fear',type:'status',value:fear?Math.max(statusBonus(c,'save-fear'),heldImplementBonus(c,'regalia')):0},
   {source:'effect:soothe',type:'status',value:mental?getConditionValue(c,'Soothe'):0},
 ],originTraits,contributions.modifierAdjustments,contributions.effectClock,contributions.affliction,{...contributions.movement,magical:contributions.magical});
 const rollTotal=natural+result.total;
 const rawDegree=evaluateDegreeOfSuccess(natural,rollTotal,dc);
 const degree=applySaveFeatures(c,save,rawDegree,{fear,traits:normalized,originTraits});
 return {...result,natural,rollTotal,dc,rawDegree,preAdjustmentDegree:degree,...applyDegreeAdjustments(degree,contributions.degreeAdjustments)};
}

/** Player Core: a weapon with the nonlethal trait deals nonlethal damage.
 * Attacking nonlethally with a lethal weapon, or lethally with a nonlethal
 * one, takes a -2 circumstance penalty. Ported from stale PR #205. */
export function nativeNonlethal(weapon:Pick<WeaponAttack,'traits'>):boolean{
  return weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal');
}
export function strikeLethality(weapon:Pick<WeaponAttack,'traits'>,requested?:boolean,actor?:Pick<Combatant,'side'|'level'|'feats'>):{nonlethal:boolean;penalty:number}{
  const natural=nativeNonlethal(weapon),nonlethal=requested??natural;
  // Stage Fighting waives the penalty only for choosing nonlethal.
  const stageFighting=nonlethal&&!natural&&actor&&ownedArchetypeGrant(actor,'stageFighting');
  const lethalUnarmed=natural&&!nonlethal&&weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&actor&&
    (ownedArchetypeGrant(actor,'wrestler')||ownedArchetypeGrant(actor,'martialArtist'));
  return {nonlethal,penalty:nonlethal===natural||stageFighting||lethalUnarmed?0:-2};
}

/** The targeted skill boundary supplies real action and target context. Only a
 * rolled Intimidation Demoralize check receives the ancestry modifier. Fixed
 * Assurance totals are settled separately by the caller. */
export function resolveTargetedCombatSkillCheck(
 actor:Combatant,skill:SkillKey,target:Pick<Combatant,'level'>,kind:string,
 extra:readonly NumericModifier[]=[]
){
 const bonus=kind==='demoralize'&&skill==='intimidation'?dragonsPresenceDemoralizeModifier(actor,target):undefined;
 return resolveCombatSkillCheck(actor,skill,[...extra,...(bonus?[bonus]:[])],'rolled-skill',kind);
}
