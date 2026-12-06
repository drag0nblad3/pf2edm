import { heldImplementBonus } from '../integration/thaumaturge';
import { stanceAcModifiers, stanceFortitudeBonus } from '../../earlyClassFeatures';
import {feintAttackOffGuard,overextendingFeintPenalty} from '../integration/feintAttackEffects';
import {normalizeTraits} from '../traits/traitRegistry';
import {pointBlankActive} from '../integration/fighterStances';
import { wellVersedModifiers } from '../integration/bardFeatures';
import {clockworkDefenseAC} from '../integration/clockworkSoldier';
import {monsterHunterCandidates} from '../integration/monsterHunter';
import { effectiveShieldWeapon, activeSkillStratagem, duelingParryBonus, twinParryBonus, dreadStrikerOffGuard, strikeRangeIncrement, mastermindOffGuard, unbalancingBlowOffGuard, scoundrelFeintOffGuard, outwitAgainst, raisedShieldACBonus, barbarianEffectSaveBonus, adrenalineRushBonus, rangerPreyActive } from '../../playerRules';
import { meleeReachFt } from './sizeEffects';
import { oracleCurseSaveModifiers, oracleCursePerceptionModifiers, oracleCurseAttackModifiers } from '../../oracleClass';
import {untrainedCheckBonus} from '../exploration/untrainedImprovisation';
import { footprintCenter, footprintWidth, creatureSizeRank } from './gridGeometry';
import { creatureDistanceFt, withinCreatureReach, occupiedSquareKeys, oppositeSides } from './gridGeometry';
import { checkCreatureLine } from './visibility';
import {druidPoisonResistance} from '../../playerRules';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../integration/liveCompiledEffects';
import { heritageSaveModifiers, heritageSaveDegree, heritageManeuverDefense, heritageAthleticsModifiers, heritageMagicSkillModifiers, ownsSureFeet, heritageSeekModifiers } from '../../ancestryHeritageRules';
import { ancestryFeatSaveDegree, ancestrySourceCheckModifiers, ancestryIllusionModifiers, dragonsPresenceDemoralizeModifier, versatileFeatSaveModifiers, ownsAncestryFeat } from '../../ancestryFeatEffects';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree } from '../imports/inheritedCheckEffects';
import { expectedMonsterSaveRoots, monsterEffectSaveModifiers } from '../imports/monsterSaveModifiers';
import { wornSaveModifiers } from '../imports/wornSaveModifiers';
import {projectWornItemStatistics,projectWornSaveState,projectWornSkillState,wornSkillModifiers,expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from '../imports/wornItemModifiers';
import { weaponHistoryProfile } from '../integration/weaponHistory';
import {applyDegreeAdjustments,type DegreeAdjustment} from '../resolution/checks';
import { circumstancePenaltyAdjustments, stackModifiers, type NumericModifierAdjustment, type NumericModifier } from '../resolution/modifiers';
import { combatStatusPenalty, combatStatusBonus, combatStatusCandidates, combatConditionCandidates, dockhandSwigModifiers, weaponConditionAttribute, type CombatPenaltyTag } from '../integration/combatConditionModifiers';
import { combatActionRestrictions, projectCombatConditions } from '../integration/combatConditionProjection';
import { effectiveConditions,conditionModifiers } from '../effects/conditions';
import { sensoryConsequences } from '../effects/conditionChecks';
import { resolveInitiativeModifier,hasImprovedScout,resolveContextualFeatCheck,type ContextualFeatAction,type InitiativeStatistic,type NativeInitiativeObservation } from '../imports/runtimeModifiers';
import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  ConditionInstance,
  ConditionName,
  DarknessZone,
  EnemyStatblock,
  GridTile,
  LightLevel,
  MapLightSource,
  WeaponAttack,
} from '../../../types/pf2e';
import { applySubtierTemplate, computeMAP, rollD20, evaluateDegreeOfSuccess, templateForCreature } from '../../pf2eRules';
import type { DegreeOfSuccess, ProficiencyRank, SkillKey } from '../../../types/pf2e';
import { tileKey, buildTileMap, getTileElevationFt, getPf2eDistanceFt, getPf2eDistanceFt3D } from './gridGeometry';
import { hasCondition, unseenStateFor, getConditionValue, addOrUpdateCondition, removeCondition, tickConditionDurations, cannotAct, conditionWithinSourceReach } from './conditionState';
import { dedicationRageAcModifier, hasHuntPrey, hasSurpriseAttack } from '../integration/dedicationCombatEffects';
import { isWall, isLightBlocker, checkLineAndCover, computeSquareLightLevel, getTargetVisibilityState } from './visibility';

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
  extra: readonly NumericModifier[] = [], action?: ContextualFeatAction|'rolled-skill'|'identify-magic'|'decipher-writing',
) {
  const {base,candidates}=combatStatisticCandidates(c,skill,combatConditionCandidates(c,skillPenaltyTag(skill)),[...extra,...(skill==='athletics'?heritageAthleticsModifiers(c,action):[]),...(['arcana','nature','occultism','religion'].includes(skill)?heritageMagicSkillModifiers(c,action):[]),...liveCompiledModifiers(c,skill),...(skill==='athletics'?songOfStrengthModifiers(c):[]),{source:'feat:adrenaline-rush',type:'status',value:adrenalineRushBonus(c,skill,action)},...(['deception','diplomacy','intimidation'].includes(skill)?[{source:'Regalia implement',type:'circumstance' as const,value:heldImplementBonus(c,'regalia')}]:[])]);
  // Explicit rolled skill checks only; the compatibility accessor also feeds DCs.
  const proficiency=action&&c.side==='pc'&&c.skills[skill]!==undefined?
    untrainedCheckBonus(c,skill,c.skillRanks?.[skill],base,c.playerAttributes):0;
  const applicable:NumericModifier[]=proficiency?[...candidates,{source:'Untrained Improvisation',type:'proficiency',value:proficiency}]:candidates;
  if(action&&action!=='rolled-skill'&&action!=='identify-magic'&&action!=='decipher-writing')return resolveContextualFeatCheck(c,action,skill,base,applicable);
  const result=stackModifiers(applicable);
  return {base,total:base+result.total,trace:result.trace,issues:[]};
}

/** Compatibility numeric accessor; the same conditions feed actual checks. */
export function getEffectiveSkill(c: Combatant, skill: SkillKey): number {
  return resolveCombatSkillCheck(c, skill).total;
}

/** Shared statistic decomposition for actual checks and passive DCs. */
function combatStatisticCandidates(c:Combatant,selector:SkillKey|'perception',conditions:readonly NumericModifier[],extra:readonly NumericModifier[]){
 const worn=wornSkillModifiers(c,selector);
 const base=(selector==='perception'?c.perception:c.skills[selector]??0)-(worn?.included??0);
 const candidates=[
   ...conditions,...(worn?.candidates??[]),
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
 const {base,candidates}=combatStatisticCandidates(c,'perception',conditions,[...extra,...liveCompiledModifiers(c,'perception'),...trapFinderModifiers(c,context.findingTrap&&!context.initiative),...ancestrySourceCheckModifiers(c,context.targetTraits),...ancestryIllusionModifiers(c,'perception',context.effectTraits)]);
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
  opts?: { fear?: boolean; traits?: readonly string[] }
): DegreeOfSuccess {
  if (save === 'will' && opts?.fear && c.hasBravery && degree === 'success') return 'criticalSuccess';
  const inherited=inheritedEffectSaveDegree(c,save,degree,opts?.traits).degree;
  // Evaluate each degree adjuster against the original degree: upgrades never cascade.
  if(inherited!==degree)return inherited;
  const heritage=heritageSaveDegree(c,degree,opts?.traits);
  if(heritage!==degree)return heritage;
  return ancestryFeatSaveDegree(c,degree,opts?.traits);
}


/**
 * PF2e Flanking: Opposite sides / reach flanking + Rogue Gang Up support!
 */
function tinyHasReach(c: Combatant): boolean {
  return c.weapons.some((w) => !w.isRanged && meleeReachFt(c,w)>0);
}

export function isFlankedBy(
  target: Combatant,
  attacker: Combatant,
  allCombatants: Combatant[]
): boolean {
  // Tiny creatures have 0 reach, so they can flank only with a reach weapon (RAW: the target must be in reach).
  if (attacker.size === 'Tiny' && !tinyHasReach(attacker)) return false;

  const allies = allCombatants.filter(
    (c) =>
      c.side === attacker.side &&
      c.id !== attacker.id &&
      (c.size !== 'Tiny' || tinyHasReach(c) || c.companionKind==='familiar'&&hasCondition(c,'Familiar Flowing Script')) &&
      !cannotAct(c) &&
      !hasCondition(c, 'Restrained') &&
      (c.weapons.some((w) => !w.isRanged)||c.companionKind==='familiar'&&hasCondition(c,'Familiar Flowing Script')&&!target.immunities?.some(i=>i.toLowerCase()==='visual'))
  );

  if(cannotAct(attacker)||hasCondition(attacker,'Restrained'))return false;
  const attackerMelee = attacker.weapons.filter(w=>!w.isRanged);
  if(!attackerMelee.length)return false;
  const attackerReach = Math.max(...attackerMelee.map(w=>meleeReachFt(attacker,w)));
  if (!withinCreatureReach(attacker,target,attackerReach)) {
    return false;
  }

  // Gang Up: any ally threatening the target in melee grants Off-Guard to attacker!
  if (attacker.hasGangUp) {
    return allies.some((ally) => {
      const allyReach = Math.max(ally.companionKind==='familiar'&&hasCondition(ally,'Familiar Flowing Script')?5:0,...ally.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(ally,w)));
      return withinCreatureReach(ally,target,allyReach);
    });
  }


  return allies.some((ally) => {
    const allyReach = Math.max(ally.companionKind==='familiar'&&hasCondition(ally,'Familiar Flowing Script')?5:0,...ally.weapons.filter(w=>!w.isRanged).map(w=>meleeReachFt(ally,w)));
    if (!withinCreatureReach(ally,target,allyReach)) {
      return false;
    }
    return oppositeSides(attacker,ally,target);
  });
}

/** Cover by intervening creatures uses the center-to-center line through
 * their spaces. A creature two or more size categories larger than both
 * participants grants standard cover instead of lesser cover. */
export function creatureCoverBonus(attacker:Combatant,target:Combatant,all:readonly Combatant[]):number {
  const a=footprintCenter(attacker),b=footprintCenter(target);
  let cover=0;
  for(const c of all){
    if(c.id===attacker.id||c.id===target.id||c.defeated||c.mountedOnId)continue;
    if(c.zFt!==attacker.zFt||c.zFt!==target.zFt)continue; // only same-level interveners; 3D volumes remain unsupported
    const n=footprintWidth(c);
    let lo=0,hi=1;
    for(const [start,delta,min,max] of [[a.x,b.x-a.x,c.x,c.x+n],[a.y,b.y-a.y,c.y,c.y+n]]){
      if(Math.abs(delta)<1e-9){if(start<=min||start>=max){lo=1;hi=0;}continue;}
      const t1=(min-start)/delta,t2=(max-start)/delta;
      lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
    }
    if(hi-lo<=1e-9||hi<=0||lo>=1)continue;
    const rank=creatureSizeRank(c.size),largest=Math.max(creatureSizeRank(attacker.size),creatureSizeRank(target.size));
    cover=Math.max(cover,rank-largest>=2?2:1);
  }
  return cover;
}

/** Rogue edge qx6de, class-features:w6rMqmGzhUahdnA7. An actual
 * Stealth/Deception initiative roll and first-round state are required.
 * Old/unknown encounter snapshots do not infer eligibility from initiative totals. */
export function surpriseAttackApplies(attacker:Combatant,target:Combatant):boolean{
 return attacker.id!==target.id&&attacker.side==='pc'&&hasSurpriseAttack(attacker)&&
  attacker.level>=1&&attacker.firstRoundActive===true&&target.firstRoundActive===true&&
  target.firstTurnStarted===false&&(attacker.initiativeStatistic==='stealth'||attacker.initiativeStatistic==='deception');
}
/** Callow May applies only against a foe that has not taken its first turn. */
export function callowMayOffGuard(attacker:Combatant,target:Combatant):boolean{
 return attacker.id!==target.id&&attacker.side!==target.side&&target.side==='enemy'&&attacker.initiativeStatistic==='deception'&&attacker.firstRoundActive===true&&target.firstRoundActive===true&&target.firstTurnStarted===false&&ownsAncestryFeat(attacker,'changeling','Callow May');
}
/** Is the target off-guard against this attacker? */
export function isOffGuardAgainst(target: Combatant, attacker: Combatant | null, allCombatants: Combatant[], meleeAttack=false): {
  offGuard: boolean;
  flanked: boolean;
} {
  // Rogue level 3, progression edge sjjee, class-features:PNpmVmD21zViDtGC.
  // This protects against the individual attacker, not against the geometry
  // they provide to a higher-level ally. Explicit Off-Guard remains separate.
  const denies=!!attacker&&target.side==='pc'&&target.className?.trim().toLowerCase()==='rogue'&&
    Number.isSafeInteger(target.level)&&target.level>=3&&Number.isSafeInteger(attacker.level)&&attacker.level<=target.level;
  // Player Core: a flanked creature is off-guard only to melee attacks from its flankers.
  const flanked = attacker&&meleeAttack ? !denies&&isFlankedBy(target, attacker, allCombatants) : false;
  const hidden=!!attacker&&!denies&&unseenStateFor(attacker,target)!==null;
  const names=effectiveConditions(projectCombatConditions({...target,conditions:target.conditions.filter(k=>conditionWithinSourceReach(target,k,allCombatants))}),attacker?.id);
  const surprise=!!attacker&&!denies&&surpriseAttackApplies(attacker,target);
  const offGuard=flanked||hidden||surprise||!!attacker&&callowMayOffGuard(attacker,target)||!!attacker&&(mastermindOffGuard(attacker,target.id)||unbalancingBlowOffGuard(attacker,target.id))||!!attacker&&meleeAttack&&scoundrelFeintOffGuard(target.id,attacker,allCombatants)||!!attacker&&feintAttackOffGuard(target,attacker,meleeAttack)||!!attacker&&dreadStrikerOffGuard(attacker,names.has('frightened'))||names.has('off-guard')||names.has('climbing')&&!ownsSureFeet(target);
  return { offGuard, flanked };
}

export function getEffectiveAC(
  target: Combatant,
  attacker: Combatant | null,
  allCombatants: Combatant[],
  tileMap: Map<string, GridTile>,
  opts?: { ranged?: boolean; area?: boolean; extraCircumstanceAC?:number; activityOffGuard?:boolean; trapAttack?:boolean; ignoreLesserCover?:boolean; extraModifiers?:readonly NumericModifier[]; modifierAdjustments?:readonly NumericModifierAdjustment[] }
) {
  const {offGuard,flanked}=isOffGuardAgainst(target,attacker,allCombatants,opts?.ranged===false&&!opts?.area);
  const isOffGuard=offGuard||opts?.activityOffGuard===true;
  // Geometry and legacy effect adapters contribute candidates; C owns the
  // sign-specific typed stacking. Do not count inherited Off-Guard twice.
  const candidates:NumericModifier[]=[
    ...combatConditionCandidates(target,'ac',undefined,attacker?.id).filter(m=>m.source!=='off-guard'),
    ...liveCompiledModifiers(target,'ac'),
    ...(!opts?.area?monsterHunterCandidates(target,'Monster Warden',attacker?.id):[]),
    ...trapFinderModifiers(target,opts?.trapAttack&&!opts?.area),
    {source:'Lay on Hands penalty',type:'status',value:-getConditionValue(target,'Lay on Hands Penalty')},
    {source:'Lay on Hands AC',type:'status',value:getConditionValue(target,'Lay on Hands AC')},
    {source:'Reinforced',type:'status',value:hasCondition(target,'Reinforced')?1:0},
    {source:'Magic Hide',type:'status',value:hasCondition(target,'Magic Hide')?1:0},
    dedicationRageAcModifier(target),
    {source:'Familiar of Balanced Luck',type:'status',value:hasCondition(target,'Familiar Luck Bonus')?1:0},
    {source:'Familiar of Balanced Luck penalty',type:'status',value:hasCondition(target,'Familiar Luck Penalty')?-1:0},
    {source:flanked?'Off-Guard (Flanked)':'Off-Guard',type:'circumstance',value:isOffGuard?-2:0},
    {source:'Defensive reaction',type:'circumstance',value:opts?.extraCircumstanceAC??0},
    {source:'Scamper',type:'circumstance',value:hasCondition(target,'Scamper')?2:0},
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
  if(coverBonus>0)candidates.push({source:'Cover',type:'circumstance',value:coverBonus});
  const resolved=stackModifiers([...candidates,...(opts?.extraModifiers??[])],opts?.modifierAdjustments);
  const applied=resolved.trace.filter(t=>t.applied).map(t=>t.modifier);
  const circumstanceBonus=applied.filter(m=>m.type==='circumstance'&&m.value>0).reduce((n,m)=>n+m.value,0);
  const breakdown=[`Base ${target.ac}`,...applied.map(m=>`${m.value>0?'+':''}${m.value} ${m.source}`)];
  return {ac:target.ac+resolved.total,isOffGuard,coverBonus,breakdown,circumstanceBonus,modifierTrace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace};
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
  opts?: { ignoreCircumstancePenalties?: boolean; attackAttributeOverride?: WeaponAttack['attackAttribute']; includeGuidance?: boolean; weaponHistoryTurnId?:string; extraModifiers?: readonly NumericModifier[]; nonlethal?: boolean; mapCandidates?:Parameters<typeof computeMAP>[3]; modifierAdjustments?:readonly NumericModifierAdjustment[]; baseStatistic?:{sourceId:string;total:number;attribute:NonNullable<WeaponAttack['attackAttribute']>} }
) {
  weapon=effectiveShieldWeapon(attacker,weapon);
  const alternate=opts?.baseStatistic;
  if(alternate&&(!alternate.sourceId||!Number.isSafeInteger(alternate.total)||!['str','dex','con','int','wis','cha'].includes(alternate.attribute)))throw Error('Invalid alternate Strike statistic');
  if(alternate&&opts?.attackAttributeOverride&&opts.attackAttributeOverride!==alternate.attribute)throw Error('Conflicting Strike statistic attribute');
  const base=alternate?.total??weapon.attackBonus;
  const isFlurryTarget=attacker.rangerEdge==='flurry'&&rangerPreyActive(attacker,target?.id);
  const mapPenalty=computeMAP(overrideAttacksThisTurn??attacker.attacksThisTurn,weapon.traits,isFlurryTarget,opts?.mapCandidates);
  const candidates:NumericModifier[]=[
    {source:'MAP',type:'untyped',value:mapPenalty},
    {source:'Overextending Feint',type:'circumstance',value:overextendingFeintPenalty(attacker,target)},
    {source:'Lethality choice',type:'circumstance',value:strikeLethality(weapon,opts?.nonlethal).penalty},
    ...combatConditionCandidates(attacker,weapon.isRanged?'attack-ranged':'attack-melee',alternate?.attribute??opts?.attackAttributeOverride??weaponConditionAttribute(weapon),target?.id),
    ...combatStatusCandidates(attacker,'attack'),
    ...liveCompiledModifiers(attacker,'attack'),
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
  return {bonus:base+resolved.total,mapPenalty,breakdown,modifierTrace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,baseStatisticSource:alternate?.sourceId};
}

/** Song of Strength applies only to Athletics checks and defenses against Athletics actions. */
export function songOfStrengthModifiers(c:Pick<Combatant,'conditions'>):NumericModifier[]{
 return c.conditions.some(e=>e.name==='Song of Strength')?[{source:'song-of-strength',type:'status',value:1}]:[];
}
export function resolveAthleticsDefenseDC(c:Combatant,save:'fortitude'|'reflex'):number{
 return 10+resolveEffectiveSave(c,save,songOfStrengthModifiers(c)).total;
}
export function maneuverDefenseDC(c:Combatant,save:'fortitude'|'reflex',action:'shove'|'trip'|'reposition'):number{
 return 10+resolveEffectiveSave(c,save,[...heritageManeuverDefense(c,action),...songOfStrengthModifiers(c)]).total;
}
export function getEffectiveSave(c: Combatant, save: 'fortitude' | 'reflex' | 'will', context?:{trap?:boolean}): number {
  return resolveEffectiveSave(c,save,trapFinderModifiers(c,context?.trap)).total;
}

/** The base save already includes sheet/item/proficiency statistics; add only
 * current encounter effects and explicitly provided situational candidates. */
export function resolveEffectiveSave(c:Combatant,save:'fortitude'|'reflex'|'will',extra:readonly NumericModifier[]=[],effectTraits?:readonly string[],adjustments?:readonly NumericModifierAdjustment[]){
 const worn=wornSaveModifiers(c,save,effectTraits);
 const resolved=stackModifiers([
   ...worn.candidates,
   ...combatConditionCandidates(c,save),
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
 return {base:c.saves[save],total:c.saves[save]-worn.included+resolved.total,trace:resolved.trace,modifierAdjustmentTrace:resolved.adjustmentTrace,wornIssues:worn.issues};
}

/** Only actual saves against a known effect receive effect-specific feat
 * bonuses. Generic getEffectiveSave is also used for static DCs. */
export function resolveEffectSave(c:Combatant,save:'fortitude'|'reflex'|'will',traits?:readonly string[],extra:readonly NumericModifier[]=[],originTraits?:readonly string[],adjustments?:readonly NumericModifierAdjustment[]){
 const inherited=inheritedEffectSaveModifiers(c,save,traits);
 const poison=traits?.some(t=>t.trim().toLowerCase()==='poison')&&druidPoisonResistance(c)>0;
 const result=resolveEffectiveSave(c,save,[...extra,...inherited.candidates,...heritageSaveModifiers(c,traits,save),...versatileFeatSaveModifiers(c,save,traits),...ancestrySourceCheckModifiers(c,originTraits),...ancestryIllusionModifiers(c,save,traits),...liveCompiledModifiers(c,save,traits),...monsterEffectSaveModifiers(c,save,traits),...(poison?[{source:'Poison Resistance',type:'status' as const,value:1}]:[]),{source:'barbarian:effect-save',type:'status',value:barbarianEffectSaveBonus(c,traits)},...wellVersedModifiers(c,traits)],traits,adjustments);
 return {...result,issues:[...inherited.issues,...result.wornIssues]};
}


/** Resolve an actual effect save, preserving the unmodified roll degree for
 * deductions and applying inherited degree features only once. No trait
 * inference from a creature, damage type, condition name or effect prose. */
export function resolveRolledEffectSave(c:Combatant,save:'fortitude'|'reflex'|'will',natural:number,dc:number,traits?:readonly string[],extra:readonly NumericModifier[]=[],originTraits?:readonly string[],contributions: {modifierAdjustments?:readonly NumericModifierAdjustment[];degreeAdjustments?:readonly DegreeAdjustment[]}={}){
 const normalized=traits?.map(t=>t.trim().toLowerCase());
 const fear=normalized?.includes('fear')??false;
 const mental=normalized?.includes('mental')??false;
 const result=resolveEffectSave(c,save,normalized,[...extra,
   {source:'effect:save-fear',type:'status',value:fear?Math.max(statusBonus(c,'save-fear'),heldImplementBonus(c,'regalia')):0},
   {source:'effect:soothe',type:'status',value:mental?getConditionValue(c,'Soothe'):0},
 ],originTraits,contributions.modifierAdjustments);
 const rollTotal=natural+result.total;
 const rawDegree=evaluateDegreeOfSuccess(natural,rollTotal,dc);
 const degree=applySaveFeatures(c,save,rawDegree,{fear,traits:normalized});
 return {...result,natural,rollTotal,dc,rawDegree,preAdjustmentDegree:degree,...applyDegreeAdjustments(degree,contributions.degreeAdjustments)};
}

/** Player Core: a weapon with the nonlethal trait deals nonlethal damage.
 * Attacking nonlethally with a lethal weapon, or lethally with a nonlethal
 * one, takes a -2 circumstance penalty. Ported from stale PR #205. */
export function nativeNonlethal(weapon:Pick<WeaponAttack,'traits'>):boolean{
  return weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal');
}
export function strikeLethality(weapon:Pick<WeaponAttack,'traits'>,requested?:boolean):{nonlethal:boolean;penalty:number}{
  const natural=nativeNonlethal(weapon),nonlethal=requested??natural;
  return {nonlethal,penalty:nonlethal===natural?0:-2};
}

/** The targeted skill boundary supplies real action and target context. Only a
 * rolled Intimidation Demoralize check receives the ancestry modifier. Fixed
 * Assurance totals are settled separately by the caller. */
export function resolveTargetedCombatSkillCheck(
 actor:Combatant,skill:SkillKey,target:Pick<Combatant,'level'>,kind:string,
 extra:readonly NumericModifier[]=[]
){
 const bonus=kind==='demoralize'&&skill==='intimidation'?dragonsPresenceDemoralizeModifier(actor,target):undefined;
 return resolveCombatSkillCheck(actor,skill,[...extra,...(bonus?[bonus]:[])],kind==='disarm'||kind==='feint'?undefined:'rolled-skill');
}
