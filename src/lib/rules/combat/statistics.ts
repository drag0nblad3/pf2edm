import {liveCompiledModifiers,tickLiveCompiledEffects} from '../integration/liveCompiledEffects';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree } from '../imports/inheritedCheckEffects';
import { expectedMonsterSaveRoots, monsterEffectSaveModifiers } from '../imports/monsterSaveModifiers';
import { wornSaveModifiers } from '../imports/wornSaveModifiers';
import {projectWornItemStatistics,projectWornSaveState,projectWornSkillState,wornSkillModifiers,expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from '../imports/wornItemModifiers';
import { weaponHistoryProfile } from '../integration/weaponHistory';
import { stackModifiers, type NumericModifier } from '../resolution/modifiers';
import { combatStatusPenalty, combatStatusBonus, combatStatusCandidates, combatConditionCandidates, weaponConditionAttribute, type CombatPenaltyTag } from '../integration/combatConditionModifiers';
import { combatActionRestrictions } from '../integration/combatConditionProjection';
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
import { hasCondition, unseenStateFor, getConditionValue, addOrUpdateCondition, removeCondition, tickConditionDurations, cannotAct } from './conditionState';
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
  extra: readonly NumericModifier[] = [], action?: ContextualFeatAction,
) {
  const {base,candidates}=combatStatisticCandidates(c,skill,combatConditionCandidates(c,skillPenaltyTag(skill)),[...extra,...liveCompiledModifiers(c,skill)]);
  if (action) return resolveContextualFeatCheck(c, action, skill, base, candidates);
  const result = stackModifiers(candidates);
  return { base, total: base + result.total, trace: result.trace, issues: [] };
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
   ...extra.map(m=>m.type==='proficiency'||(m.type==='item'&&!worn)
     ? {...m,applicable:false,exclusionReason:'Unknown base contribution provenance'}
     : m),
 ];
 return {base,candidates};
}

/** Sensory facts must come from the executing action. Do not infer the
 * observer's senses from darkvision, damage type or the target's traits. */
export interface PerceptionCheckContext {
 initiative?:boolean;
 hearingBased?:boolean; // mixed-sense check, not a check requiring hearing
 requiresHearing?:boolean;
 requiresVision?:boolean;
 visionOnlyPrecise?:boolean;
 againstActorId?:string;
}
export function resolveCombatPerceptionCheck(c:Combatant,context:PerceptionCheckContext,extra:readonly NumericModifier[]=[]){
 const effects=c.conditions;
 const conditions=conditionModifiers(effects,{kind:'check',selector:'perception',attribute:'wis',
   initiative:context.initiative,hearingBased:context.hearingBased,visionOnlyPrecise:context.visionOnlyPrecise,againstActorId:context.againstActorId});
 const {base,candidates}=combatStatisticCandidates(c,'perception',conditions,[...extra,...liveCompiledModifiers(c,'perception')]);
 const result=stackModifiers(candidates);
 const sensory=sensoryConsequences(effects,{againstActorId:context.againstActorId,
   visionOnlyPrecise:context.visionOnlyPrecise===true,requiresHearing:context.requiresHearing,requiresVision:context.requiresVision});
 return {base,total:base+result.total,trace:result.trace,automaticCriticalFailure:sensory.automaticCriticalFailure};
}
export function resolveRolledPerceptionCheck(c:Combatant,natural:number,dc:number,context:PerceptionCheckContext,extra:readonly NumericModifier[]=[]){
 const result=resolveCombatPerceptionCheck(c,context,extra);
 const rollTotal=natural+result.total;
 const degree:DegreeOfSuccess=result.automaticCriticalFailure?'criticalFailure':evaluateDegreeOfSuccess(natural,rollTotal,dc);
 return {...result,natural,rollTotal,dc,degree};
}
/** Passive Perception DC is not a sensory check. Check-only conditions
 * (deafened, blinded, fascinated) do not reduce it. */
export function resolveCombatPerceptionDC(c:Combatant,againstActorId?:string,extra:readonly NumericModifier[]=[]){
 const conditions=conditionModifiers(c.conditions,{kind:'dc',selector:'perception',attribute:'wis',againstActorId});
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
  return inheritedEffectSaveDegree(c,save,degree,opts?.traits).degree;
}


/**
 * PF2e Flanking: Opposite sides / reach flanking + Rogue Gang Up support!
 */
function tinyHasReach(c: Combatant): boolean {
  return c.weapons.some((w) => !w.isRanged && (w.reachFt >= 10 || w.traits.some((t) => /^reach/i.test(t))));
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
      (c.size !== 'Tiny' || tinyHasReach(c)) &&
      !cannotAct(c) &&
      !hasCondition(c, 'Restrained') &&
      c.weapons.some((w) => !w.isRanged)
  );

  const attackerMelee = attacker.weapons.find((w) => !w.isRanged);
  const attackerReach = attackerMelee?.reachFt ?? 5;
  if (getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, target.x, target.y, target.zFt) > attackerReach) {
    return false;
  }

  // Gang Up: any ally threatening the target in melee grants Off-Guard to attacker!
  if (attacker.hasGangUp) {
    return allies.some((ally) => {
      const allyReach = ally.weapons.find((w) => !w.isRanged)?.reachFt ?? 5;
      return getPf2eDistanceFt3D(ally.x, ally.y, ally.zFt, target.x, target.y, target.zFt) <= allyReach;
    });
  }

  const dxA = Math.sign(attacker.x - target.x);
  const dyA = Math.sign(attacker.y - target.y);

  return allies.some((ally) => {
    const allyReach = ally.weapons.find((w) => !w.isRanged)?.reachFt ?? 5;
    if (getPf2eDistanceFt3D(ally.x, ally.y, ally.zFt, target.x, target.y, target.zFt) > allyReach) {
      return false;
    }
    const dxB = Math.sign(ally.x - target.x);
    const dyB = Math.sign(ally.y - target.y);
    return dxA === -dxB && dyA === -dyB;
  });
}

/** Creatures standing between attacker and target give lesser cover (+1). */
function creatureBetween(attacker: Combatant, target: Combatant, all: Combatant[]): boolean {
  const occupied = new Set(
    all.filter((c) => !c.defeated && c.id !== attacker.id && c.id !== target.id).map((c) => tileKey(c.x, c.y))
  );
  if (occupied.size === 0) return false;
  let x0 = attacker.x;
  let y0 = attacker.y;
  const dx = Math.abs(target.x - attacker.x);
  const dy = Math.abs(target.y - attacker.y);
  const sx = attacker.x < target.x ? 1 : -1;
  const sy = attacker.y < target.y ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === target.x && y0 === target.y)) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
    if (x0 === target.x && y0 === target.y) break;
    if (occupied.has(tileKey(x0, y0))) return true;
  }
  return false;
}

/** Is the target off-guard against this attacker? */
export function isOffGuardAgainst(target: Combatant, attacker: Combatant | null, allCombatants: Combatant[]): {
  offGuard: boolean;
  flanked: boolean;
} {
  const flanked = attacker ? isFlankedBy(target, attacker, allCombatants) : false;
  const names=effectiveConditions(target.conditions,attacker?.id);
  const offGuard=flanked||names.has('off-guard')||names.has('climbing');
  return { offGuard, flanked };
}

export function getEffectiveAC(
  target: Combatant,
  attacker: Combatant | null,
  allCombatants: Combatant[],
  tileMap: Map<string, GridTile>,
  opts?: { ranged?: boolean; area?: boolean; extraCircumstanceAC?:number }
) {
  const {offGuard:isOffGuard,flanked}=isOffGuardAgainst(target,attacker,allCombatants);
  // Geometry and legacy effect adapters contribute candidates; C owns the
  // sign-specific typed stacking. Do not count inherited Off-Guard twice.
  const candidates:NumericModifier[]=[
    ...combatConditionCandidates(target,'ac',undefined,attacker?.id).filter(m=>m.source!=='off-guard'),
    ...liveCompiledModifiers(target,'ac'),
    {source:'Lay on Hands penalty',type:'status',value:-getConditionValue(target,'Lay on Hands Penalty')},
    {source:'Lay on Hands AC',type:'status',value:getConditionValue(target,'Lay on Hands AC')},
    {source:'Reinforced',type:'status',value:hasCondition(target,'Reinforced')?1:0},
    {source:flanked?'Off-Guard (Flanked)':'Off-Guard',type:'circumstance',value:isOffGuard?-2:0},
    {source:'Defensive reaction',type:'circumstance',value:opts?.extraCircumstanceAC??0},
  ];
  const shield=target.shield;
  if(hasCondition(target,'Shield Raised')&&shield&&target.shieldHeld!==false&&!isShieldBroken(shield))
    candidates.push({source:'Raised shield',type:'circumstance',value:shield.acBonus});
  else if(hasCondition(target,'Shield Raised')&&!shield)
    candidates.push({source:'Legacy shield spell',type:'circumstance',value:1});
  if(hasCondition(target,'Magic Shield'))candidates.push({source:'Magic Shield',type:'circumstance',value:1});

  // Cover: lesser (+1, a creature in the way), standard (+2, cover terrain), greater (+4, Take Cover behind standard)
  let coverBonus = 0;
  if (attacker) {
    const los = checkLineAndCover(attacker.x, attacker.y, target.x, target.y, tileMap);
    coverBonus = los.coverBonus;
    if (coverBonus === 0 && creatureBetween(attacker, target, allCombatants)) coverBonus = 1;
  }
  if (hasCondition(target, 'Taking Cover')) {
    if (coverBonus >= 2) coverBonus = 4;
    else if (hasCondition(target, 'Prone') && opts?.ranged) coverBonus = 4;
    else coverBonus = Math.max(coverBonus, 2);
  }
  if(coverBonus>0)candidates.push({source:'Cover',type:'circumstance',value:coverBonus});
  const resolved=stackModifiers(candidates);
  const applied=resolved.trace.filter(t=>t.applied).map(t=>t.modifier);
  const circumstanceBonus=applied.filter(m=>m.type==='circumstance'&&m.value>0).reduce((n,m)=>n+m.value,0);
  const breakdown=[`Base ${target.ac}`,...applied.map(m=>`${m.value>0?'+':''}${m.value} ${m.source}`)];
  return {ac:target.ac+resolved.total,isOffGuard,coverBonus,breakdown,circumstanceBonus,modifierTrace:resolved.trace};
}

/** Cover bonus to a Reflex save against an area effect originating from (ox, oy). */
export function getAreaCoverBonus(
  target: Combatant,
  ox: number,
  oy: number,
  tileMap: Map<string, GridTile>
): number {
  let cover = checkLineAndCover(ox, oy, target.x, target.y, tileMap).coverBonus;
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
  opts?: { ignoreCircumstancePenalties?: boolean; attackAttributeOverride?: WeaponAttack['attackAttribute']; includeGuidance?: boolean; weaponHistoryTurnId?:string; extraModifiers?: readonly NumericModifier[]; nonlethal?:boolean }
) {
  const isFlurryTarget=attacker.rangerEdge==='flurry'&&Boolean(target&&attacker.huntedPreyId===target.id);
  const mapPenalty=computeMAP(overrideAttacksThisTurn??attacker.attacksThisTurn,weapon.traits,isFlurryTarget);
  const candidates:NumericModifier[]=[
    {source:'MAP',type:'untyped',value:mapPenalty},
    {source:'Lethality choice',type:'circumstance',value:strikeLethality(weapon,opts?.nonlethal).penalty},
    ...combatConditionCandidates(attacker,weapon.isRanged?'attack-ranged':'attack-melee',opts?.attackAttributeOverride??weaponConditionAttribute(weapon),target?.id),
    ...combatStatusCandidates(attacker,'attack'),
    ...liveCompiledModifiers(attacker,'attack'),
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
    const dist=getPf2eDistanceFt3D(attacker.x,attacker.y,attacker.zFt,target.x,target.y,target.zFt);
    if(weapon.rangeIncrementFt){
      const increments=Math.max(0,Math.ceil(dist/weapon.rangeIncrementFt)-1);
      if(increments)candidates.push({source:'Range',type:'untyped',value:-2*increments});
    }
    const volley=weapon.traits.map(t=>t.trim().toLowerCase().match(/^volley[ -]?(\d+)$/)).find(Boolean);
    if(volley&&dist<=Number(volley[1]))candidates.push({source:'Volley',type:'untyped',value:-2});
  }
  const resolved=stackModifiers(candidates.map(m=>opts?.ignoreCircumstancePenalties&&m.type==='circumstance'&&m.value<0?
    {...m,applicable:false,exclusionReason:'Circumstance penalties ignored'}:m));
  const breakdown=[`Base +${weapon.attackBonus}`,...resolved.trace.filter(t=>t.applied).map(({modifier:m})=>`${m.value>0?'+':''}${m.value} ${m.source}`)];
  return {bonus:weapon.attackBonus+resolved.total,mapPenalty,breakdown,modifierTrace:resolved.trace};
}

export function getEffectiveSave(c: Combatant, save: 'fortitude' | 'reflex' | 'will'): number {
  return resolveEffectiveSave(c,save).total;
}

/** The base save already includes sheet/item/proficiency statistics; add only
 * current encounter effects and explicitly provided situational candidates. */
export function resolveEffectiveSave(c:Combatant,save:'fortitude'|'reflex'|'will',extra:readonly NumericModifier[]=[],effectTraits?:readonly string[]){
 const worn=wornSaveModifiers(c,save,effectTraits);
 const resolved=stackModifiers([
   ...worn.candidates,
   ...combatConditionCandidates(c,save),
   {source:'Reinforced',type:'status',value:hasCondition(c,'Reinforced')?1:0},
   ...extra,
 ]);
 return {base:c.saves[save],total:c.saves[save]-worn.included+resolved.total,trace:resolved.trace,wornIssues:worn.issues};
}

/** Only actual saves against a known effect receive effect-specific feat
 * bonuses. Generic getEffectiveSave is also used for static DCs. */
export function resolveEffectSave(c:Combatant,save:'fortitude'|'reflex'|'will',traits?:readonly string[],extra:readonly NumericModifier[]=[]){
 const inherited=inheritedEffectSaveModifiers(c,save,traits);
 const result=resolveEffectiveSave(c,save,[...extra,...inherited.candidates,...liveCompiledModifiers(c,save,traits),...monsterEffectSaveModifiers(c,save,traits)],traits);
 return {...result,issues:[...inherited.issues,...result.wornIssues]};
}


/** Resolve an actual effect save, preserving the unmodified roll degree for
 * deductions and applying inherited degree features only once. No trait
 * inference from a creature, damage type, condition name or effect prose. */
export function resolveRolledEffectSave(c:Combatant,save:'fortitude'|'reflex'|'will',natural:number,dc:number,traits?:readonly string[],extra:readonly NumericModifier[]=[]){
 const normalized=traits?.map(t=>t.trim().toLowerCase());
 const fear=normalized?.includes('fear')??false;
 const mental=normalized?.includes('mental')??false;
 const result=resolveEffectSave(c,save,normalized,[...extra,
   {source:'effect:save-fear',type:'status',value:fear?statusBonus(c,'save-fear'):0},
   {source:'effect:soothe',type:'status',value:mental?getConditionValue(c,'Soothe'):0},
 ]);
 const rollTotal=natural+result.total;
 const rawDegree=evaluateDegreeOfSuccess(natural,rollTotal,dc);
 const degree=applySaveFeatures(c,save,rawDegree,{fear,traits:normalized});
 return {...result,natural,rollTotal,dc,rawDegree,degree};
}

export function nativeNonlethal(weapon:Pick<WeaponAttack,'traits'>):boolean{return weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal');}
/** Reversing the weapon's normal lethality costs -2 circumstance. */
export function strikeLethality(weapon:Pick<WeaponAttack,'traits'>,requested?:boolean){
 const natural=nativeNonlethal(weapon),nonlethal=requested??natural;
 return {nonlethal,penalty:nonlethal===natural?0:-2};
}
