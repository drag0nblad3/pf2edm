import {expectedEidolonWeaponLinks,refreshEidolonWeaponLinks} from './rules/imports/eidolonWeaponLink';
import {expectedEidolonArmor} from './rules/imports/eidolonEquipment';
import { mergePersistentCondition } from './rules/integration/persistentDamage';
import {liveCompiledModifiers,tickLiveCompiledEffects} from './rules/integration/liveCompiledEffects';
import {planMonsterSpellTargets} from './rules/integration/monsterSpellTargeting';
import { inheritedEffectSaveModifiers,inheritedEffectSaveDegree } from './rules/imports/inheritedCheckEffects';
import { expectedMonsterSaveRoots, monsterEffectSaveModifiers } from './rules/imports/monsterSaveModifiers';
import { wornSaveModifiers } from './rules/imports/wornSaveModifiers';
import {projectWornItemStatistics,projectWornSaveState,projectWornSkillState,wornSkillModifiers,expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from './rules/imports/wornItemModifiers';
import { weaponHistoryProfile } from './rules/integration/weaponHistory';
import { stackModifiers, type NumericModifier } from './rules/resolution/modifiers';
import { combatStatusPenalty, combatStatusBonus, combatStatusCandidates, combatConditionCandidates, weaponConditionAttribute, type CombatPenaltyTag } from './rules/integration/combatConditionModifiers';
import { combatActionRestrictions, projectCombatConditions } from './rules/integration/combatConditionProjection';
import { effectiveConditions,conditionModifiers } from './rules/effects/conditions';
import { sensoryConsequences } from './rules/effects/conditionChecks';
import { resolveInitiativeModifier,hasImprovedScout,resolveContextualFeatCheck,type ContextualFeatAction,type InitiativeStatistic,type NativeInitiativeObservation } from './rules/imports/runtimeModifiers';
import {selectReviewedInitiative,type ReviewedInitiativeAuthority,type InitiativeSelection} from './rules/integration/reviewedInitiativeReplacement';
import { adjustedSpeed } from './rules/effects/movement';
import { advanceDuration } from './rules/effects/durations';
import { advanceScopedEffects } from './rules/effects/sourceScopedEffects';
import {playerClassFeatures,panacheSpeedBonus,canQuickTemper,initialHeldEquipment} from './playerRules';
import {lookupEquipmentByName} from './equipmentCompendium';
import {classifyImportedFeat} from './pf2eCompendium';
import { publishedMonsterFeatures, followupAbility } from './monsterRules';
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
} from '../types/pf2e';
import { applySubtierTemplate, computeMAP, rollD20, evaluateDegreeOfSuccess, templateForCreature } from './pf2eRules';
import type { DegreeOfSuccess, ProficiencyRank, SkillKey } from '../types/pf2e';
import {
  createInitialEnemyKnowledge,
  getRecallSkillOptions,
  resolveOrganizedPlayRecallKnowledge,
  updateCombatantsWithEnemyIntel,
} from './enemyIntel';
import { isLegacyCodeArtUrl, resolveGeneratedTokenUrl } from '../data/tokenAssets';

export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function buildTileMap(tiles: GridTile[]): Map<string, GridTile> {
  const map = new Map<string, GridTile>();
  for (const t of tiles) {
    map.set(tileKey(t.x, t.y), t);
  }
  return map;
}

export function getTileElevationFt(x: number, y: number, tileMap: Map<string, GridTile>): number {
  return tileMap.get(tileKey(x, y))?.elevationFt ?? 0;
}

/**
 * PF2e alternating 5/10/5/10 diagonal distance in feet (horizontal 2D)
 */
export function getPf2eDistanceFt(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  const diag = Math.min(dx, dy);
  const straight = Math.max(dx, dy) - diag;
  const diagSquares = diag + Math.floor(diag / 2);
  return (straight + diagSquares) * 5;
}

/**
 * PF2e 3D Distance accounting for 2.5-ft granular elevation deltas.
 * Horizontal PF2e distance combined with vertical elevation difference.
 */
export function getPf2eDistanceFt3D(
  ax: number,
  ay: number,
  azFt: number,
  bx: number,
  by: number,
  bzFt: number
): number {
  const horiz = getPf2eDistanceFt(ax, ay, bx, by);
  const dz = Math.abs(azFt - bzFt);
  if (dz <= 2.5) return horiz;
  // In PF2e, elevation counts toward reach/range using max + half min approximation
  const maxD = Math.max(horiz, dz);
  const minD = Math.min(horiz, dz);
  return Math.round((maxD + Math.floor(minD / 10) * 5) / 2.5) * 2.5;
}

export function hasCondition(c: Combatant, name: ConditionName): boolean {
  return c.conditions.some((cond) => cond.name === name);
}

/** How `observer` perceives `c`: Undetected/Hidden apply to everyone, or only to `vsId` when set (Avoid Notice). */
export function unseenStateFor(c: Combatant, observer: Combatant): 'undetected' | 'hidden' | null {
  const applies = (name: ConditionName) => c.conditions.some((k) => k.name === name && (!k.vsId || k.vsId === observer.id));
  if (applies('Undetected')) return 'undetected';
  if (applies('Hidden')) return 'hidden';
  return null;
}

export function getConditionValue(c: Combatant, name: ConditionName): number {
  const found = c.conditions.find((cond) => cond.name === name);
  return found?.value ?? (found ? 1 : 0);
}

export function addOrUpdateCondition(
  conditions: ConditionInstance[],
  incoming: ConditionInstance,
  hasBravery = false
): ConditionInstance[] {
  if(incoming.name==='Persistent Damage')return mergePersistentCondition(conditions,incoming);
  let effectiveValue = incoming.value;
  // Bravery: whenever you gain Frightened, reduce its value by 1.
  if (incoming.name === 'Frightened' && hasBravery && typeof effectiveValue === 'number') {
    effectiveValue = Math.max(0, effectiveValue - 1);
    if (effectiveValue === 0) return conditions;
  }

  // Off-Guard against one creature (Feint) is tracked per creature.
  const sameSlot = (c: ConditionInstance) =>
    c.name === incoming.name &&
    (c.vsId ?? '') === (incoming.vsId ?? '');

  const existing = conditions.find(sameSlot);
  const next = conditions.filter((c) => !sameSlot(c));
  if (existing && typeof existing.value === 'number' && typeof effectiveValue === 'number') {
    next.push({
      ...incoming,
      value: Math.max(existing.value, effectiveValue),
    });
  } else {
    next.push({ ...incoming, value: effectiveValue });
  }
  return next;
}

export function removeCondition(conditions: ConditionInstance[], name: ConditionName): ConditionInstance[] {
  return conditions.filter((c) => c.name !== name);
}

/**
 * Counts down condition durations for the turn that is starting or ending.
 * A condition counts down on the turn of `expiresOnId` (default: its owner) at `expiresAt`
 * (default: end of turn), and is removed when it reaches 0.
 */
export function tickConditionDurations(
  combatants: Combatant[],
  turnOwnerIds: string[],
  phase: 'start' | 'end'
): { combatants: Combatant[]; expired: Array<{ combatantId: string; name: ConditionName }> } {
  const owners = new Set(turnOwnerIds);
  const expired: Array<{ combatantId: string; name: ConditionName }> = [];
  const next = combatants.map((c) => {
    let changed = false;
    const conds: ConditionInstance[] = [];
    for (const cond of c.conditions) {
      if (typeof cond.durationRounds !== 'number') {
        conds.push(cond);
        continue;
      }
      const clockId = cond.expiresOnId ?? c.id;
      const at = cond.expiresAt ?? 'end';
      if (!owners.has(clockId) || at !== phase) {
        conds.push(cond);
        continue;
      }
      changed = true;
      const remaining = advanceDuration({ kind: 'turns', actorId: clockId, boundary: at, remaining: cond.durationRounds },
        { kind: 'turn', actorId: clockId, boundary: phase });
      if (!remaining) expired.push({ combatantId: c.id, name: cond.name });
      else if (remaining.kind === 'turns') conds.push({ ...cond, durationRounds: remaining.remaining });
      else throw Error('Unexpected turn duration');
    }
    let scoped=c.sourceScopedEffects;
    if(scoped?.length){
      for(const actorId of owners)scoped=advanceScopedEffects(scoped,{kind:'turn',actorId,boundary:phase}).active;
      changed=true;
    }
    const updated=changed ? { ...c, conditions: conds, ...(scoped===undefined?{}:{sourceScopedEffects:scoped}) } : c;
    return tickLiveCompiledEffects(updated,turnOwnerIds,phase);
  });
  return { combatants: next, expired };
}

/** True when the creature can't act (for flanking, reactions and turns). */
export function cannotAct(c: Combatant): boolean {
  return (
    c.defeated ||
    hasCondition(c, 'Dying') ||
    hasCondition(c, 'Unconscious') ||
    hasCondition(c, 'Paralyzed') ||
    hasCondition(c, 'Petrified')
  );
}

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
 const effects=projectCombatConditions(c);
 const conditions=conditionModifiers(effects,{kind:'check',selector:'perception',attribute:'wis',
   initiative:context.initiative,hearingBased:context.hearingBased,visionOnlyPrecise:context.visionOnlyPrecise,againstActorId:context.againstActorId});
 const {base,candidates}=combatStatisticCandidates(c,'perception',conditions,[...extra,...liveCompiledModifiers(c,'perception')]);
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
  return inheritedEffectSaveDegree(c,save,degree,opts?.traits).degree;
}

export function isWall(x: number, y: number, tileMap: Map<string, GridTile>): boolean {
  return tileMap.get(tileKey(x, y))?.terrain === 'wall';
}

export function isLightBlocker(x: number, y: number, tileMap: Map<string, GridTile>): boolean {
  const tile = tileMap.get(tileKey(x, y));
  if (!tile) return false;
  return tile.blocksLight === true || tile.terrain === 'wall';
}

/**
 * Bresenham grid raycast for Line of Sight & Cover
 */
export function checkLineAndCover(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  tileMap: Map<string, GridTile>,
  checkLightBlockerOnly = false
): { blocked: boolean; coverBonus: number } {
  let x0 = ax;
  let y0 = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx - dy;

  let coverBonus = 0;

  while (!(x0 === bx && y0 === by)) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
    if (x0 === bx && y0 === by) break;

    const tile = tileMap.get(tileKey(x0, y0));
    if (checkLightBlockerOnly) {
      if (tile?.blocksLight || tile?.terrain === 'wall') {
        return { blocked: true, coverBonus: 0 };
      }
    } else {
      if (tile?.terrain === 'wall') {
        return { blocked: true, coverBonus: 0 };
      }
      if (tile?.terrain === 'cover') {
        coverBonus = Math.max(coverBonus, 2);
      }
    }
  }

  return { blocked: false, coverBonus };
}

/**
 * Per-Square Light Level Tracking — ONLY differs from ambient light when there is a real reason!
 * - Evenly lit rooms with ambientLight='bright' and no darkness/overrides return 'bright' everywhere with zero shadows.
 * - Dim/Dark rooms with localized light sources illuminate radii and ONLY cast shadow behind large obstacles (blocksLight: true / walls).
 */
export function computeSquareLightLevel(
  x: number,
  y: number,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  lightSources: MapLightSource[],
  darknessZones: DarknessZone[]
): LightLevel {
  const tile = tileMap.get(tileKey(x, y));
  let level: LightLevel = tile?.lightOverride ?? encounter.ambientLight;

  // Short-circuit: if there are no active light sources or darkness zones, no artificial shadows are computed!
  if (lightSources.length === 0 && darknessZones.length === 0) {
    return level;
  }

  // Localized light sources brighten squares within radius (unless blocked by tall walls/pillars with blocksLight)
  for (const src of lightSources) {
    const dist = getPf2eDistanceFt(src.x, src.y, x, y);
    if (dist > src.dimRadiusFt) continue;
    const ray = checkLineAndCover(src.x, src.y, x, y, tileMap, true);
    if (ray.blocked) continue;
    if (dist <= src.brightRadiusFt) {
      level = 'bright';
    } else if (level === 'dark') {
      level = 'dim';
    }
  }

  // Magical darkness zones suppress light down to dim or dark
  for (const dz of darknessZones) {
    const dist = getPf2eDistanceFt(dz.x, dz.y, x, y);
    if (dist <= dz.radiusFt) {
      level = dz.level;
    }
  }

  return level;
}

/**
 * Resolves the attacker's senses, the target's lighting and Concealed/Hidden/Undetected into a flat check.
 */
export function getTargetVisibilityState(
  attacker: Combatant,
  target: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  lightSources: MapLightSource[],
  darknessZones: DarknessZone[]
): { state: 'observed' | 'concealed' | 'hidden'; flatCheckDC: 0 | 5 | 11; reason?: string } {
  const unseen = unseenStateFor(target, attacker);
  if (unseen === 'undetected') {
    return { state: 'hidden', flatCheckDC: 11, reason: 'Target is Undetected (guess its square; DC 11 flat check)' };
  }
  if (hasCondition(attacker, 'Blinded')) {
    return { state: 'hidden', flatCheckDC: 11, reason: 'Attacker is Blinded (everything is hidden; DC 11 flat check)' };
  }
  if (unseen === 'hidden') {
    return { state: 'hidden', flatCheckDC: 11, reason: 'Target is Hidden (DC 11 flat check)' };
  }

  const sqLight = computeSquareLightLevel(
    target.x,
    target.y,
    encounter,
    tileMap,
    lightSources,
    darknessZones
  );

  if (sqLight === 'dark' && attacker.vision !== 'darkvision') {
    return {
      state: 'hidden',
      flatCheckDC: 11,
      reason: `Target is in Darkness (${attacker.vision} vision → Hidden, DC 11 flat check)`,
    };
  }
  if (hasCondition(target, 'Concealed')) {
    return { state: 'concealed', flatCheckDC: 5, reason: 'Target is Concealed (DC 5 flat check)' };
  }
  if (hasCondition(attacker, 'Dazzled')) {
    return { state: 'concealed', flatCheckDC: 5, reason: 'Attacker is Dazzled (everything is concealed; DC 5 flat check)' };
  }
  if (sqLight === 'dim' && attacker.vision === 'normal') {
    return {
      state: 'concealed',
      flatCheckDC: 5,
      reason: 'Target is in Dim Light (Normal vision → Concealed, DC 5 flat check)',
    };
  }

  return { state: 'observed', flatCheckDC: 0 };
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
  const names=effectiveConditions(projectCombatConditions(target),attacker?.id);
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
  opts?: { ignoreCircumstancePenalties?: boolean; attackAttributeOverride?: WeaponAttack['attackAttribute']; includeGuidance?: boolean; weaponHistoryTurnId?:string; extraModifiers?: readonly NumericModifier[] }
) {
  const isFlurryTarget=attacker.rangerEdge==='flurry'&&Boolean(target&&attacker.huntedPreyId===target.id);
  const mapPenalty=computeMAP(overrideAttacksThisTurn??attacker.attacksThisTurn,weapon.traits,isFlurryTarget);
  const candidates:NumericModifier[]=[
    {source:'MAP',type:'untyped',value:mapPenalty},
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

/**
 * Dijkstra reachability supporting:
 * - 2.5-ft granular elevation deltas!
 *   - 0 < deltaZ <= 2.5 ft = Difficult Terrain (+5 ft extra)
 *   - 2.5 < deltaZ <= 5 ft = Greater Difficult Terrain (+10 ft extra)
 *   - deltaZ > 5 ft = impassable on normal Stride (allowed in 'climb' or 'fly' mode)
 * - Step (5 ft only, no difficult terrain, no upward elevation step)
 * - Tumble Through (allows passing through enemy squares to end in an open square behind them)
 * - Flying ignores ground difficult terrain & elevation step penalties
 */
export interface ReachableCell { cost:number; passedEnemyId?:string; dropFt?:number; path:readonly string[] }
export function computeReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  allCombatants: Combatant[],
  mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly' = 'stride',
  customSpeedFt?: number
): Map<string, ReachableCell> {
  // Use the same inherited movement permission as the transactional planner.
  if(combatActionRestrictions(actor,{id:mode,traits:['move']}).length)return new Map();

  const isFlying = mode === 'fly' || hasCondition(actor, 'Flying');
  // Encumbered: -10 ft Speed (minimum 5 ft).
  const baseSpeed = customSpeedFt ?? actor.speedFt;
  const speed = adjustedSpeed(baseSpeed, (actor.side==='pc'&&hasCondition(actor,'Panache')?panacheSpeedBonus(actor.level):0)
    - (hasCondition(actor,'Encumbered')?10:0) - getConditionValue(actor,'Chilling Spray'));
  if(speed===0)return new Map();
  // Blinded: all normal terrain is difficult terrain.
  const blind = hasCondition(actor, 'Blinded');
  const maxCost =
    mode === 'step'
      ? 5
      : mode === 'climb'
      ? Math.max(5, Math.floor(speed / 2 / 5) * 5)
      : speed;

  const occupiedByEnemy = new Map<string, string>();
  const occupiedByAlly = new Set<string>();

  for (const c of allCombatants) {
    if (c.id === actor.id || c.defeated) continue;
    const k = tileKey(c.x, c.y);
    if ((c.side === 'enemy') !== (actor.side === 'enemy')) {
      occupiedByEnemy.set(k, c.id);
    } else {
      occupiedByAlly.add(k);
    }
  }

  const bestCost = new Map<string, number>();
  const passedEnemy = new Map<string, string | undefined>();
  const maxDropMap = new Map<string, number>();
  const paths = new Map<string, readonly string[]>();
  const startKey = tileKey(actor.x, actor.y);
  bestCost.set(startKey, 0);

  const queue: Array<{ x: number; y: number; cost: number; diagCount: number; enemyPassed?: string; path:readonly string[]; dropFt:number }> = [
    { x: actor.x, y: actor.y, cost: 0, diagCount: 0, path:[startKey], dropFt:0 },
  ];

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const curr = queue.shift()!;
    const currElev = getTileElevationFt(curr.x, curr.y, tileMap);

    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) continue;
      if (isWall(nx, ny, tileMap)) continue;

      const nk = tileKey(nx, ny);
      const enemyIdAtNext = occupiedByEnemy.get(nk);
      if (enemyIdAtNext && mode !== 'tumble') continue;

      const tile = tileMap.get(nk);
      const nextElev = tile?.elevationFt ?? 0;
      const deltaZ = nextElev - currElev;

      // Elevation check (2.5-ft granular rules!)
      if (!isFlying && mode !== 'climb') {
        if (deltaZ > 5) continue; // > 5 ft requires Climb or Fly!
      }
      if (mode === 'step' && deltaZ !== 0) continue; // Cannot Step up an elevation ledge!

      const isDiag = dx !== 0 && dy !== 0;
      const nextDiagCount = isDiag ? curr.diagCount + 1 : curr.diagCount;
      let moveCost = isDiag && nextDiagCount % 2 === 0 ? 10 : 5;

      if (!isFlying) {
        if (tile?.terrain === 'greater_difficult') {
          if (mode === 'step') continue;
          moveCost += 10;
        } else if (tile?.terrain === 'difficult' || tile?.terrain === 'water' || blind) {
          if (mode === 'step') continue;
          moveCost += 5;
        } else if (enemyIdAtNext && mode === 'tumble') {
          // Tumble Through: the enemy's space is difficult terrain.
          moveCost += 5;
        }

        // Granular 2.5-ft elevation movement costs!
        if (deltaZ > 2.5 && deltaZ <= 5) {
          moveCost += 10; // +5 ft step-up = Greater Difficult Terrain
        } else if (deltaZ > 0 && deltaZ <= 2.5) {
          moveCost += 5; // +2.5 ft step-up = Difficult Terrain
        }
      }

      const nextCost = curr.cost + moveCost;
      if (nextCost > maxCost) continue;

      const prevBest = bestCost.get(nk);
      if (prevBest === undefined || nextCost < prevBest) {
        bestCost.set(nk, nextCost);
        const carryEnemy = curr.enemyPassed ?? enemyIdAtNext;
        passedEnemy.set(nk, carryEnemy);
        const dropFt=Math.max(curr.dropFt,!isFlying&&deltaZ<=-5?Math.abs(deltaZ):0);
        const path=[...curr.path,nk];
        if(dropFt)maxDropMap.set(nk,dropFt);else maxDropMap.delete(nk);
        paths.set(nk,path);
        queue.push({ x: nx, y: ny, cost: nextCost, diagCount: nextDiagCount, enemyPassed: carryEnemy,path,dropFt });
      }
    }
  }

  // Cannot END movement on an occupied square or starting square
  const result = new Map<string, ReachableCell>();
  for (const [k, cost] of bestCost.entries()) {
    if (k === startKey) continue;
    if (occupiedByAlly.has(k) || occupiedByEnemy.has(k)) continue;
    const ep = passedEnemy.get(k);
    if (mode === 'tumble' && !ep) continue; // Tumble Through highlights destinations that actually cross an enemy!
    result.set(k, { cost, passedEnemyId: ep, dropFt: maxDropMap.get(k),path:paths.get(k)! });
  }
  return result;
}

/** Squares per side a creature occupies (Player Core): Large 2, Huge 3, Gargantuan 4, otherwise 1. Anchored at its top-left square. */
export function sizeSquares(size?: string): number {
  const s = (size ?? '').toLowerCase();
  return s === 'gargantuan' ? 4 : s === 'huge' ? 3 : s === 'large' ? 2 : 1;
}

/** Every square a creature's space covers. */
export function occupiedSquareKeys(c: { x: number; y: number; size?: string }): string[] {
  const n = sizeSquares(c.size);
  const out: string[] = [];
  for (let dy = 0; dy < n; dy++) for (let dx = 0; dx < n; dx++) out.push(tileKey(c.x + dx, c.y + dy));
  return out;
}

/**
 * PF2e grid distance from a point on the grid lines (a corner or a side of a space) to a square:
 * count squares stepped into, every second diagonal counting double (5/10/5 ft...).
 */
function stepsFromPointFt(px: number, py: number, x: number, y: number): number {
  const a = Math.max(0, Math.ceil(Math.abs(x + 0.5 - px) - 1e-9));
  const b = Math.max(0, Math.ceil(Math.abs(y + 0.5 - py) - 1e-9));
  return 5 * (Math.max(a, b) + Math.floor(Math.min(a, b) / 2));
}

/** Distance from a creature's space (any of its squares) to a square, counting squares outside the space. */
function stepsFromSpaceFt(x0: number, y0: number, n: number, x: number, y: number): number {
  const a = x < x0 ? x0 - x : x > x0 + n - 1 ? x - (x0 + n - 1) : 0;
  const b = y < y0 ? y0 - y : y > y0 + n - 1 ? y - (y0 + n - 1) : 0;
  return 5 * (Math.max(a, b) + Math.floor(Math.min(a, b) / 2));
}

/**
 * Where a cone or line leaves the caster's space: the side facing the aim for straight directions,
 * or the facing corner for diagonal ones (Player Core: cones start at a corner or side of your space).
 */
function directionalOrigin(ox: number, oy: number, n: number, aimX: number, aimY: number): { px: number; py: number } {
  const cx = ox + n / 2;
  const cy = oy + n / 2;
  const dx = aimX + 0.5 - cx;
  const dy = aimY + 0.5 - cy;
  const ang = Math.atan2(dy, dx);
  const oct = Math.round(ang / (Math.PI / 4)); // -4..4, multiples of 45°
  const sx = Math.round(Math.cos((oct * Math.PI) / 4));
  const sy = Math.round(Math.sin((oct * Math.PI) / 4));
  return {
    px: sx > 0 ? ox + n : sx < 0 ? ox : cx,
    py: sy > 0 ? oy + n : sy < 0 ? oy : cy,
  };
}

/**
 * PF2e area geometry (Player Core "Areas"), with line of effect blocked by walls:
 * - Burst: from a grid intersection (the chosen square's top-left corner) out to radiusFt.
 * - Cone: a quarter circle from a corner or side of the caster's space toward the aim square.
 * - Line: 5 ft wide, from the side or corner of the caster's space toward the aim square.
 * - Emanation: from every side of the caster's space, so larger creatures emanate further.
 * Distances count squares with alternating diagonals; a square is in the area if its distance is within the size.
 */
export function getBurstCells(
  centerX: number,
  centerY: number,
  radiusFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>
): Set<string> {
  const cells = new Set<string>();
  const rSq = Math.ceil(radiusFt / 5);
  for (let y = Math.max(0, centerY - rSq); y <= Math.min(encounter.gridHeight - 1, centerY + rSq - 1); y++) {
    for (let x = Math.max(0, centerX - rSq); x <= Math.min(encounter.gridWidth - 1, centerX + rSq - 1); x++) {
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (stepsFromPointFt(centerX, centerY, x, y) > radiusFt) continue;
      // Line of effect from the origin corner: trace from the nearest square that touches it.
      const sx = x < centerX ? centerX - 1 : centerX;
      const sy = y < centerY ? centerY - 1 : centerY;
      if (tileMap && !(x === sx && y === sy)) {
        if (isWall(sx, sy, tileMap) || checkLineAndCover(sx, sy, x, y, tileMap).blocked) continue;
      }
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

export function getConeCells(
  originX: number,
  originY: number,
  aimX: number,
  aimY: number,
  lengthFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  casterSize?: string
): Set<string> {
  const cells = new Set<string>();
  const n = sizeSquares(casterSize);
  if (aimX >= originX && aimX < originX + n && aimY >= originY && aimY < originY + n) return cells;
  const { px, py } = directionalOrigin(originX, originY, n, aimX, aimY);
  const aimAngle = Math.atan2(aimY + 0.5 - (originY + n / 2), aimX + 0.5 - (originX + n / 2));
  const snapped = Math.round(aimAngle / (Math.PI / 4)) * (Math.PI / 4);
  const halfSpreadRad = Math.PI / 4 + 1e-6; // 90° cone, 45° each side
  const rSq = Math.ceil(lengthFt / 5) + n;

  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + rSq); x++) {
      if (x >= originX && x < originX + n && y >= originY && y < originY + n) continue; // not the caster's own space
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (stepsFromPointFt(px, py, x, y) > lengthFt) continue;
      const cellAngle = Math.atan2(y + 0.5 - py, x + 0.5 - px);
      let angleDiff = Math.abs(cellAngle - snapped);
      if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;
      if (angleDiff > halfSpreadRad) continue;
      if (tileMap && checkLineAndCover(originX, originY, x, y, tileMap).blocked) continue;
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

export function getLineCells(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  maxRangeFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  casterSize?: string
): Set<string> {
  const cells = new Set<string>();
  const n = sizeSquares(casterSize);
  const { px, py } = directionalOrigin(ax, ay, n, bx, by);
  const dx = bx + 0.5 - px;
  const dy = by + 0.5 - py;
  const len = Math.hypot(dx, dy);
  if (len === 0) return cells;
  const ux = dx / len;
  const uy = dy / len;
  const maxSteps = Math.ceil((maxRangeFt / 5) * 4) + 4;

  for (let i = 1; i <= maxSteps; i++) {
    const t = i / 4;
    const x = Math.floor(px + ux * t);
    const y = Math.floor(py + uy * t);
    if (x >= ax && x < ax + n && y >= ay && y < ay + n) continue;
    if (x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight) break;
    if (stepsFromPointFt(px, py, x, y) > maxRangeFt) break;
    if (tileMap && isWall(x, y, tileMap)) break; // Line stops at solid wall (LoE)!
    cells.add(tileKey(x, y));
  }
  return cells;
}

export function getEmanationCells(
  originX: number,
  originY: number,
  radiusFt: number,
  encounter: CombatEncounterData,
  tileMap?: Map<string, GridTile>,
  includeOrigin = true,
  casterSize?: string
): Set<string> {
  const cells = new Set<string>();
  const n = sizeSquares(casterSize);
  const rSq = Math.ceil(radiusFt / 5);
  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + n - 1 + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + n - 1 + rSq); x++) {
      const inside = x >= originX && x < originX + n && y >= originY && y < originY + n;
      if (inside) {
        if (includeOrigin) cells.add(tileKey(x, y));
        continue;
      }
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (stepsFromSpaceFt(originX, originY, n, x, y) > radiusFt) continue;
      const sx = Math.min(Math.max(x, originX), originX + n - 1);
      const sy = Math.min(Math.max(y, originY), originY + n - 1);
      if (tileMap && checkLineAndCover(sx, sy, x, y, tileMap).blocked) continue;
      cells.add(tileKey(x, y));
    }
  }
  return cells;
}

export function findOpenTileNear(
  cx: number,
  cy: number,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  existingCombatants: Combatant[],
  maxRadius = 4
): { x: number; y: number } {
  const occupied = new Set(
    existingCombatants.filter((c) => !c.defeated).map((c) => tileKey(c.x, c.y))
  );
  for (let r = 1; r <= maxRadius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight) continue;
        if (isWall(nx, ny, tileMap)) continue;
        if (!occupied.has(tileKey(nx, ny))) return { x: nx, y: ny };
      }
    }
  }
  return { x: Math.min(encounter.gridWidth - 2, cx + 1), y: cy };
}

export interface EncounterInitResult {
  combatants: Combatant[];
  initiativeObservations: NativeInitiativeObservation[];
  initiativeSettlements: Array<{characterId:string;combatantId:string;selection:InitiativeSelection}>;
  explorationLogs: Array<{ actorName: string; summary: string; detail: string }>;
  extraLightSources: MapLightSource[];
}

/** Weapon/attack proficiency rank by class progression (remaster class tables). */
export function attackProfRankFor(className: string, level: number): ProficiencyRank {
  const c = (className || '').toLowerCase();
  if (c.includes('fighter') || c.includes('gunslinger')) return level >= 13 ? 8 : level >= 5 ? 6 : 4;
  const martial = ['barbarian', 'champion', 'monk', 'ranger', 'rogue', 'swashbuckler', 'investigator', 'thaumaturge',
    'magus', 'inventor', 'guardian', 'exemplar', 'commander', 'summoner'];
  if (martial.some((m) => c.includes(m))) return level >= 13 ? 6 : level >= 5 ? 4 : 2;
  if (c.includes('alchemist')) return level >= 7 ? 4 : 2;
  if (c.includes('kineticist')) return level >= 5 ? 4 : 2;
  return level >= 11 ? 4 : 2;
}

/**
 * Whether the class grants critical specialization effects at this level
 * (Fighter Weapon Mastery, Ranger/Inventor Weapon Expertise, Weapon Tricks, Expert Strikes, Brutality, ...).
 * Barbarian's Brutality only applies while raging; the strike code checks that.
 */
export function hasCritSpecializationFor(pc: Pick<CharacterSheet, 'className' | 'level' | 'subclass' | 'feats' | 'specials'>): boolean {
  const c = (pc.className || '').toLowerCase();
  const at5 = ['fighter', 'ranger', 'rogue', 'monk', 'swashbuckler', 'gunslinger', 'inventor', 'commander', 'thaumaturge', 'barbarian'];
  if (at5.some((m) => c.includes(m)) && pc.level >= 5) return true;
  if (c.includes('cleric') && /warpriest/i.test(pc.subclass ?? '') && pc.level >= 7) return true;
  if (c.includes('bard') && pc.level >= 11) return true;
  const names = [...(pc.feats ?? []).map((f) => f.name), ...(pc.specials ?? [])].join('|').toLowerCase();
  return /blessed armament|critical specialization|initiate benefit \(weapon\)/.test(names);
}

function championCauseFrom(subclass?: string): string | undefined {
  const s = (subclass ?? '').toLowerCase();
  return ['justice', 'liberation', 'redemption', 'grandeur', 'obedience', 'desecration', 'iniquity'].find((k) => s.includes(k));
}

export function initializeEncounterWithExploration(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none',
  reviewedInitiativeAuthority: readonly ReviewedInitiativeAuthority[] = []
): EncounterInitResult {
  const wornSaveStates=new Map(party.map(pc=>[pc.id,projectWornSaveState(pc)]));
  const wornSaveAcquisitions=expectedWornSaveAcquisitions(party);
  const wornSkillStates=new Map(party.map(pc=>[pc.id,projectWornSkillState(pc)]));
  const sharedSkillStates=expectedSharedEidolonSkills(party);
  const eidolonWeaponLinks=expectedEidolonWeaponLinks(party);
  const eidolonArmor=expectedEidolonArmor(party);
  party=party.map(projectWornItemStatistics);
  const tileMap = buildTileMap(encounter.terrainTiles);
  const flagSet = new Set(worldFlags);
  let combatants: Combatant[] = [];
  const explorationLogs: Array<{ actorName: string; summary: string; detail: string }> = [];
  const extraLightSources: MapLightSource[] = [];
  const initiativeObservations: NativeInitiativeObservation[] = [];
  const initiativeSettlements: EncounterInitResult['initiativeSettlements'] = [];

  const bonusInit = encounter.flagEffects?.some(
    (f) => f.effectType === 'pc_bonus_initiative' && flagSet.has(f.flag)
  );
  const startBlessed = encounter.flagEffects?.some(
    (f) => f.effectType === 'pc_start_blessed' && flagSet.has(f.flag)
  );
  const enemiesOffGuard = encounter.flagEffects?.some(
    (f) => f.effectType === 'enemies_off_guard_round1' && flagSet.has(f.flag)
  );
  const removeConstructRes = encounter.flagEffects?.some(
    (f) => f.effectType === 'remove_construct_resistance' && flagSet.has(f.flag)
  );

  // PF2e RAW: ANY ally using Scout grants the ENTIRE party +1 circumstance bonus to initiative!
  const scoutPc = party.find((p) => p.explorationActivity === 'Scout');
  const hasPartyScout = Boolean(scoutPc);
  const improvedScoutIds = new Set(party.filter(p=>p.explorationActivity==='Scout'&&hasImprovedScout(p)).map(p=>p.id));
  if (scoutPc) {
    explorationLogs.push({
      actorName: scoutPc.name,
      summary: improvedScoutIds.size ? 'Exploration · Scout (Eye of Ozem)' : 'Exploration · Scout (+1 Party Initiative)',
      detail: improvedScoutIds.size ? 'Scouting grants +1 circumstance to initiative, or +2 to allies of an Eye of Ozem scout.' : `${scoutPc.name} scouts ahead, granting every Pathfinder ally a +1 circumstance bonus to Initiative.`,
    });
  }

  // Find best expert ally for Follow the Expert (prefers Avoid Notice Stealth expert, else highest Perception)
  const avoidNoticeExpert = [...party]
    .filter((p) => p.explorationActivity === 'Avoid Notice' && (p.skills?.stealth?.profRank ?? 0) >= 4)
    .sort((a, b) => (b.skills?.stealth?.modifier ?? 0) - (a.skills?.stealth?.modifier ?? 0))[0];

  // Track PCs needing post-enemy-spawn exploration triggers (Avoid Notice vs Perception DC, Investigate, Search, Detect Magic)
  const avoidNoticeRolls: Array<{ combatantId: string; pcName: string; stealthTotal: number }> = [];
  const repeatSpellPartyBuffs: Array<{ name: 'Courageous' | 'Blessed'; casterName: string }> = [];

  party.forEach((pc, idx) => {
    const spawn = encounter.pcSpawns[idx] ?? {
      x: Math.min(encounter.gridWidth - 2, 10 + idx),
      y: encounter.gridHeight - 3,
    };

    const activity = pc.explorationActivity;
    const conditions: ConditionInstance[] = (pc.persistentConditions ?? []).map((c) => ({ ...c }));
    if (startBlessed) {
      conditions.push({ name: 'Blessed', durationRounds: 3 });
    }

    // Circumstance bonus to initiative (doesn't stack: Scout +1, flag +2, Follow the Expert +2)
    let initCircBonus = [...improvedScoutIds].some(id=>id!==pc.id) ? 2 : hasPartyScout ? 1 : 0;
    if (bonusInit) initCircBonus = Math.max(initCircBonus, 2);

    // The sheet carries final Perception/skill modifiers, not initiative's
    // separate acquired-feat bonuses. Stack with Scout, flags and Follow the Expert.
    const initiative=(base:number,circ:number,statistic:InitiativeStatistic='perception')=>{
      const die=rollD20();
      const result=resolveInitiativeModifier(pc,base,[{source:'encounter:initiative',type:'circumstance',value:circ}],statistic);
      const total=die+result.total;
      const observation={characterId:pc.id,combatantId:`comb-pc-${pc.id}`,statistic,die,total,result};
      initiativeObservations.push(observation);
      const selection=selectReviewedInitiative(pc,observation,reviewedInitiativeAuthority);
      initiativeSettlements.push({characterId:pc.id,combatantId:observation.combatantId,selection});
      return selection.total;
    };
    let initBaseMod = pc.perception;
    let rolledInitTotal: number;

    if (activity === 'Avoid Notice') {
      initBaseMod = pc.skills?.stealth?.modifier ?? pc.perception;
      rolledInitTotal = initiative(initBaseMod,initCircBonus,typeof pc.skills?.stealth?.modifier==='number'?'stealth':'perception');
      avoidNoticeRolls.push({
        combatantId: `comb-pc-${pc.id}`,
        pcName: pc.name,
        stealthTotal: rolledInitTotal,
      });
    } else if (activity === 'Follow the Expert') {
      if (avoidNoticeExpert && avoidNoticeExpert.id !== pc.id) {
        // Follow the Expert (RAW): the leader must be at least expert. An untrained follower adds their level,
        // and the follower gets a circumstance bonus of +2 (expert), +3 (master) or +4 (legendary).
        const expertRank = avoidNoticeExpert.skills?.stealth?.profRank ?? 4;
        const followCirc = expertRank >= 8 ? 4 : expertRank >= 6 ? 3 : 2;
        const ownStealth = pc.skills?.stealth;
        const effectiveStealth =
          ownStealth && ownStealth.profRank > 0
            ? ownStealth.modifier
            : (ownStealth?.modifier ?? 0) + pc.level;
        const totalCirc = Math.max(initCircBonus, followCirc);
        rolledInitTotal = initiative(effectiveStealth,totalCirc,'stealth');
        avoidNoticeRolls.push({
          combatantId: `comb-pc-${pc.id}`,
          pcName: pc.name,
          stealthTotal: rolledInitTotal,
        });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Follow the Expert (${avoidNoticeExpert.name})`,
          detail: `${pc.name} shadows ${avoidNoticeExpert.name}’s lead, rolling Stealth (${rolledInitTotal}, +${totalCirc} circ) for Initiative.`,
        });
      } else {
        // No ally is an expert in Stealth using Avoid Notice: Follow the Expert grants nothing.
        rolledInitTotal = initiative(pc.perception,initCircBonus);
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Follow the Expert (no expert to follow)',
          detail: `${pc.name} had no expert ally using Avoid Notice to follow, so it grants no bonus.`,
        });
      }
    } else {
      rolledInitTotal = initiative(initBaseMod,initCircBonus);
    }

    // Defend: start with Shield Raised (or Taking Cover if adjacent to cover without shield)
    if (activity === 'Defend') {
      if (pc.shield) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Defend (${pc.shield.name} Raised)`,
          detail: `${pc.name} enters combat with ${pc.shield.name} already raised (+${pc.shield.acBonus} circ AC; Shield Block ready).`,
        });
      } else {
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Defend (no shield)',
          detail: `${pc.name} has no shield to hold raised, so Defend has no effect.`,
        });
      }
    }

    // Repeat a Spell: automatically sustain a cantrip/ward entering combat!
    if (activity === 'Repeat a Spell') {
      const allKnownSpells = [
        ...pc.spellcasters.flatMap((sc) => sc.spells),
        ...pc.focusSpells,
      ];
      const hasSpell = (key: string) =>
        allKnownSpells.some((s) => s.rank === 0 && s.name.toLowerCase().trim() === key);

      // RAW: you repeatedly cast one cantrip. Only cantrips whose effect is still running when combat starts matter.
      if (hasSpell('shield')) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1, expiresAt: 'start' });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Shield)',
          detail: `${pc.name} keeps casting Shield, so it is up when combat starts (+1 circumstance AC until their first turn).`,
        });
      } else if (hasSpell('light')) {
        extraLightSources.push({
          id: `exp-light-${pc.id}`,
          label: `${pc.name}’s Light`,
          x: spawn.x,
          y: spawn.y,
          brightRadiusFt: 20,
          dimRadiusFt: 40,
          attachedToCombatantId: `comb-pc-${pc.id}`,
        });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Light)',
          detail: `${pc.name} maintains an active Light cantrip (20-ft bright / 40-ft dim illumination).`,
        });
      } else {
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell',
          detail: `${pc.name} was repeating a cantrip with no lasting effect, so nothing carries into combat.`,
        });
      }
    }

    const armorNames=pc.equipment.map(n=>n.replace(/^\+\d+\s+/,'').replace(/\s*\(×\d+\)$/,''));
    const armorRecords=armorNames.map(lookupEquipmentByName).filter(a=>a?.type==='armor');
    const heavyArmor=armorRecords.some(a=>a?.category==='heavy')||/\b(full plate|half plate|splint mail|banded mail)\b/i.test(armorNames.join(' '));
    const quickTemperAvailable=pc.className.toLowerCase()==='barbarian'&&canQuickTemper(heavyArmor,conditions);
    const playerWeapons=pc.weapons.map(w=>{
      const name=w.name.replace(/^\+\d+\s*/,'').replace(/^(?:major |greater )?striking\s+/i,'').trim();
      const item=lookupEquipmentByName(name),usage=item?.usage??'';
      const hands=usage==='held-in-two-hands'?2:usage==='held-in-one-hand'||usage==='held-in-one-plus-hands'?1:undefined;
      return {...w,handsRequired:w.handsRequired??hands,attackHands:w.attackHands??(usage==='held-in-one-plus-hands'?2:hands),loaded:true} as WeaponAttack;
    });
    const held=initialHeldEquipment(playerWeapons,!!pc.shield);
    combatants.push({
      id: `comb-pc-${pc.id}`,
      sourceCharacterId: pc.id,
      name: pc.name,
      side: 'pc',
      level: pc.level,
      vision: pc.vision,
      explorationActivity: activity,
      x: spawn.x,
      y: spawn.y,
      zFt: getTileElevationFt(spawn.x, spawn.y, tileMap),
      maxHp: pc.maxHp,
      currentHp: Math.max(1, pc.currentHp),
      tempHp: pc.tempHp,
      ac: pc.ac,
      speedFt: pc.speedFt,
      perception: pc.perception,
      initiative: rolledInitTotal,
      saves: { ...pc.saves },
      wornSaveState:wornSaveStates.get(pc.id),
      wornSaveAcquisition:wornSaveAcquisitions.get(`comb-pc-${pc.id}`),
      wornSkillState:wornSkillStates.get(pc.id),
      skills: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.modifier])
      ) as Partial<Record<keyof CharacterSheet['skills'], number>>,
      lores: (pc.lores ?? []).map((l) => ({ name: l.name, modifier: l.modifier })),
      weapons: playerWeapons,
      ...held,
      shield: pc.shield ? { ...pc.shield } : undefined,
      spellcasters: pc.spellcasters.map((sc) => ({
        ...sc,
        slotsUsed: { ...sc.slotsUsed },
        spells: [...sc.spells],
      })),
      focusPointsMax: pc.focusPointsMax,
      focusPointsCurrent: pc.focusPointsCurrent,
      focusSpells: [...pc.focusSpells],
      daily: pc.daily ? { ...pc.daily } : undefined,
      feats: [...pc.feats,...playerClassFeatures(pc.className).filter(name=>!pc.feats.some(f=>f.name.toLowerCase()===name.toLowerCase())).map(name=>classifyImportedFeat(name,'Feature',1))],
      consumables: pc.consumables.map((c) => ({ ...c })),
      hasReactiveStrike: pc.hasReactiveStrike,
      hasShieldBlock: pc.hasShieldBlock,
      hasNimbleDodge: pc.hasNimbleDodge,
      hasChampionsReaction: pc.hasChampionsReaction,
      hasBattleMedicine: pc.hasBattleMedicine,
      hasGangUp: pc.hasGangUp,
      hasCatFall: pc.hasCatFall,
      hasBravery: pc.hasBravery,
      battleMedicineUsedOn: party
        .filter((patient) => (patient.battleMedicineImmuneFrom ?? []).includes(pc.id))
        .map((patient) => `comb-pc-${patient.id}`),
      demoralizedTargetIds: [],
      skillRanks: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.profRank])
      ) as Partial<Record<SkillKey, ProficiencyRank>>,
      attackProfRank: attackProfRankFor(pc.className, pc.level),
      hasCritSpecialization: hasCritSpecializationFor(pc),
      classDC: pc.classDC,
      conMod: pc.attributes?.con ?? 0,
      className: pc.className,
      playerAttributes:{...pc.attributes},playerSpecials:[...(pc.specials??[])],playerSubclass:pc.subclass,heavyArmor,quickTemperAvailable,
      languages: pc.languages,
      championCause: /champion/i.test(pc.className) ? championCauseFrom(pc.subclass) ?? 'justice' : undefined,
      sneakAttackDice: pc.sneakAttackDice,
      sneakAttackDie: pc.sneakAttackDie,
      rangerEdge: pc.rangerEdge,
      devisedRoll: null,
      actionsRemaining: 3,
      reactionAvailable: true,
      attacksThisTurn: 0,
      conditions:held.shieldHeld?conditions:conditions.filter(c=>c.name!=='Shield Raised'),
      heroPoints: Math.max(0, Math.min(3, pc.heroPoints ?? 0)),
      tokenColor: pc.portraitColor,
      portraitUrl:
        (pc.portraitUrl && !isLegacyCodeArtUrl(pc.portraitUrl) ? pc.portraitUrl : undefined) ??
        resolveGeneratedTokenUrl({ id: pc.id, name: pc.name, className: pc.className }),
      subtitle: `Lvl ${pc.level} ${pc.className}`,
      defeated: false,
      size: 'Medium',
    });

    // Spawn any attached Animal Companions, Eidolons, or Familiars adjacent to their Master!
    if (pc.companions && pc.companions.length > 0) {
      const masterId = `comb-pc-${pc.id}`;
      for (const comp of pc.companions) {
        const pos = findOpenTileNear(spawn.x, spawn.y, encounter, tileMap, combatants, 3);
        const isEidolon = comp.kind === 'eidolon';
        const sharedSaveProof=wornSaveAcquisitions.get(`comb-comp-${comp.id}`);
        const sharedResilient=sharedSaveProof?.resilient??0;
        const sharedSkills=sharedSkillStates.get(`comb-comp-${comp.id}`);
        combatants.push({
          id: `comb-comp-${comp.id}`,
          name: comp.name,
          side: 'pc',
          level: pc.level,
          vision: comp.vision,
          size: comp.size,
          x: pos.x,
          y: pos.y,
          zFt: getTileElevationFt(pos.x, pos.y, tileMap),
          maxHp: isEidolon ? pc.maxHp : comp.maxHp,
          currentHp: isEidolon ? Math.max(1, pc.currentHp) : comp.maxHp,
          tempHp: 0,
          // Familiars use the master's AC and save modifiers; Perception, Acrobatics and Stealth are level + spellcasting modifier.
          ac: comp.kind === 'familiar' ? pc.ac : (eidolonArmor.get(`comb-comp-${comp.id}`)?.ac??comp.ac),
          speedFt: comp.speedFt,
          perception: comp.kind === 'familiar' ? pc.level + (pc.attributes?.[pc.keyAbility] ?? 3) : comp.perception+(sharedSkills?.included.perception??0),
          wornSkillState:sharedSkills,
          eidolonWeaponLink:eidolonWeaponLinks.get(`comb-comp-${comp.id}`),
          initiative: combatants[combatants.length - 1].initiative,
          saves: comp.kind === 'familiar' ? { ...pc.saves } : {fortitude:comp.saves.fortitude+sharedResilient,reflex:comp.saves.reflex+sharedResilient,will:comp.saves.will+sharedResilient},
          wornSaveState:sharedSaveProof?{resilient:sharedResilient,sourceIds:[]}:undefined,
          wornSaveAcquisition:sharedSaveProof,
          skills:
            comp.kind === 'familiar'
              ? {
                  ...comp.skills,
                  acrobatics: pc.level + (pc.attributes?.[pc.keyAbility] ?? 3),
                  stealth: pc.level + (pc.attributes?.[pc.keyAbility] ?? 3),
                }
              : Object.fromEntries(Object.entries(comp.skills).map(([key,value])=>[key,value+(sharedSkills?.included[key as SkillKey]??0)])),
          weapons: comp.weapons.map((w) => ({ ...w, loaded: true })),
          hasReactiveStrike: false,
          hasShieldBlock: false,
          hasNimbleDodge: false,
          hasChampionsReaction: false,
          hasBattleMedicine: false,
          hasGangUp: false,
          hasCatFall: false,
          hasBravery: false,
          battleMedicineUsedOn: [],
          demoralizedTargetIds: [],
          sneakAttackDice: 0,
          actionsRemaining: 0,
          reactionAvailable: false,
          attacksThisTurn: 0,
          conditions: [],
          heroPoints: 0,
          tokenColor: comp.portraitColor,
          portraitUrl:
            (comp.portraitUrl && !isLegacyCodeArtUrl(comp.portraitUrl) ? comp.portraitUrl : undefined) ??
            resolveGeneratedTokenUrl({ id: comp.id, name: comp.name }),
          subtitle:
            comp.kind === 'eidolon'
              ? `${comp.subtype} (Shared HP)`
              : comp.kind === 'familiar'
              ? 'Familiar Minion'
              : `${comp.subtype} Companion${comp.isMature ? ' · Mature' : ''}`,
          defeated: false,
          companionKind: comp.kind,
          masterCombatantId: masterId,
          isMature: comp.isMature,
          isMount: comp.isMount,
          supportEffectKey: comp.supportEffectKey,
          supportBenefitText: comp.supportBenefit,
          commandedThisTurn: false,
          matureFreeActionUsed: false,
          supportBenefitActive: false,
        });
      }
    }
  });

  // Apply party-wide Repeat a Spell buffs (Courageous Anthem / Bless) to all PCs
  if (repeatSpellPartyBuffs.length > 0) {
    combatants = combatants.map((c) => {
      if (c.side !== 'pc') return c;
      let nextConds = c.conditions;
      for (const buff of repeatSpellPartyBuffs) {
        nextConds = addOrUpdateCondition(nextConds, { name: buff.name, durationRounds: 1 });
      }
      return { ...c, conditions: nextConds };
    });
  }

  const monsterSaveRoots=expectedMonsterSaveRoots(encounter.enemies,worldFlags,encounter.flagEffects);
  encounter.enemies.forEach((rawEnemy: EnemyStatblock, idx: number) => {
    if (rawEnemy.conditionalFlag) {
      const hasFlag = flagSet.has(rawEnemy.conditionalFlag);
      if (rawEnemy.spawnOnlyIfFlag && !hasFlag) return;
      if (!rawEnemy.spawnOnlyIfFlag && hasFlag) return;
    }

    const enemy = applySubtierTemplate(rawEnemy, templateForCreature(rawEnemy, encounter.creatureTemplates, subtierTemplate));
    const features=publishedMonsterFeatures(enemy.abilities??[]);
    const conditions: ConditionInstance[] = features.innateSlow?[{name:'Slowed',value:1}]:[];
    if (enemiesOffGuard) {
      conditions.push({ name: 'Off-Guard', durationRounds: 1 });
    }

    const resistances =
      removeConstructRes && enemy.traits.some((t) => t.toLowerCase() === 'construct')
        ? []
        : enemy.resistances;

    combatants.push({
      id: `comb-en-${enemy.id}-${idx}`,
      sourceEnemyId: rawEnemy.id,
      monsterSaveRoot: monsterSaveRoots.get(`comb-en-${enemy.id}-${idx}`),
      name: enemy.name,
      side: 'enemy',
      level: enemy.level,
      traits: [...enemy.traits],
      vision: enemy.vision ?? 'low-light',
      x: enemy.spawnX,
      y: enemy.spawnY,
      zFt: enemy.spawnElevationFt ?? getTileElevationFt(enemy.spawnX, enemy.spawnY, tileMap),
      maxHp: enemy.maxHp,
      currentHp: enemy.maxHp,
      tempHp: 0,
      ac: enemy.ac,
      speedFt: enemy.speedFt,
      perception: enemy.perception,
      // Ambushers use Stealth for initiative (RAW: the activity you were doing sets the initiative skill).
      initiative: rollD20() + (encounter.isAmbush && typeof enemy.skills?.stealth === 'number' ? enemy.skills.stealth : enemy.perception),
      saves: { ...enemy.saves },
      skills: { ...enemy.skills },
      weapons: enemy.weapons.map((w) => ({ ...w, loaded: true })),
      abilities: enemy.abilities,
      ...features,
      manualReview: enemy.manualReview ? [...enemy.manualReview] : undefined,
      weaknesses: enemy.weaknesses,
      resistances,
      immunities: enemy.immunities ? [...enemy.immunities] : undefined,
      recallKnowledgeDC: enemy.recallKnowledgeDC,
      recallKnowledgeSkills: enemy.recallKnowledgeSkills,
      falseRecallFact: enemy.falseRecallFact,
      recalledIntel: [],
      intel: createInitialEnemyKnowledge(),
      hasReactiveStrike: Boolean(enemy.hasReactiveStrike),
      hasShieldBlock: false,
      hasNimbleDodge: false,
      hasChampionsReaction: false,
      hasBattleMedicine: false,
      hasGangUp: false,
      hasCatFall: false,
      hasBravery: false,
      battleMedicineUsedOn: [],
      demoralizedTargetIds: [],
      sneakAttackDice: 0,
      actionsRemaining: features.innateSlow?2:3,
      reactionAvailable: !features.innateSlow,
      attacksThisTurn: 0,
      conditions,
      heroPoints: 0,
      tokenColor: enemy.tokenColor,
      portraitUrl:
        (enemy.portraitUrl && !isLegacyCodeArtUrl(enemy.portraitUrl) ? enemy.portraitUrl : undefined) ??
        resolveGeneratedTokenUrl({ id: enemy.id, name: enemy.name, traits: enemy.traits }),
      tactics: enemy.tactics,
      subtitle: `Lvl ${enemy.level} ${enemy.traits.slice(0, 2).join(' ')}`,
      defeated: false,
    });
  });

  // Post-spawn Exploration Activity triggers against live enemies!
  const spawnedEnemies = combatants.filter((c) => c.side === 'enemy');
  const highestEnemyPerceptionDc = spawnedEnemies.reduce(
    (max, e) => Math.max(max, 10 + e.perception),
    14
  );

  // 0. Ambush: each ambusher starts undetected by PCs whose Perception DC its Stealth initiative meets.
  if (encounter.isAmbush) {
    const pcs = combatants.filter((c) => c.side === 'pc' && !c.masterCombatantId);
    combatants = combatants.map((c) => {
      if (c.side !== 'enemy' || typeof c.skills?.stealth !== 'number') return c;
      const unaware = pcs.filter((p) => c.initiative >= 10 + p.perception);
      if (unaware.length === 0) return c;
      return { ...c, conditions: [...c.conditions, ...unaware.map((p) => ({ name: 'Undetected' as ConditionName, vsId: p.id }))] };
    });
  }

  // 1. Avoid Notice (and Follow the Expert): compare the Stealth initiative to each enemy's Perception DC.
  // Enemies it meets or beats start with the PC undetected; it lasts until the PC does something that reveals it.
  for (const entry of avoidNoticeRolls) {
    const unaware = spawnedEnemies.filter((e) => entry.stealthTotal >= 10 + e.perception);
    if (unaware.length > 0) {
      combatants = combatants.map((c) =>
        c.id === entry.combatantId
          ? {
              ...c,
              conditions: [
                ...c.conditions,
                ...unaware.map((e) => ({ name: 'Undetected' as ConditionName, vsId: e.id })),
              ],
            }
          : c
      );
    }
    explorationLogs.push({
      actorName: entry.pcName,
      summary: unaware.length > 0 ? `Exploration · Avoid Notice (undetected by ${unaware.length})` : 'Exploration · Avoid Notice (Spotted)',
      detail:
        unaware.length > 0
          ? `${entry.pcName} rolled Stealth ${entry.stealthTotal}: undetected by ${unaware.map((e) => e.name).join(', ')} until they act.`
          : `${entry.pcName} rolled Stealth ${entry.stealthTotal}, which didn't beat any foe's Perception DC.`,
    });
  }
  void highestEnemyPerceptionDc;

  // 2. Investigate: Free Round-0 Organized Play Recall Knowledge check against highest-level enemy!
  const leadEnemy = [...spawnedEnemies].sort((a, b) => b.level - a.level)[0];
  if (leadEnemy) {
    for (const pc of party.filter((p) => p.explorationActivity === 'Investigate')) {
      const pcComb = combatants.find((c) => c.id === `comb-pc-${pc.id}`);
      const targetComb = combatants.find((c) => c.id === leadEnemy.id);
      if (!pcComb || !targetComb) continue;
      const skillOpts = getRecallSkillOptions(pcComb, targetComb);
      const bestOpt = skillOpts[0];
      if (!bestOpt) continue;
      const rkResult = resolveOrganizedPlayRecallKnowledge(
        pcComb,
        targetComb,
        'lowest_save',
        'weaknesses',
        bestOpt
      );
      combatants = updateCombatantsWithEnemyIntel(combatants, targetComb.id, rkResult.applyToIntel);
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Investigate (Free Recall Knowledge · ${bestOpt.label})`,
        detail: rkResult.logText,
      });
    }
  }

  // 3. Search: Reveal Hidden enemies & warn of battlefield hazards!
  const hazardTiles = encounter.terrainTiles.filter((t) => t.terrain === 'hazard');
  for (const pc of party.filter((p) => p.explorationActivity === 'Search')) {
    const isUnseen = (c: Combatant) => hasCondition(c, 'Hidden') || hasCondition(c, 'Undetected');
    const hiddenEnemies = combatants.filter((c) => c.side === 'enemy' && isUnseen(c));
    if (hiddenEnemies.length > 0) {
      combatants = combatants.map((c) =>
        c.side === 'enemy' && isUnseen(c)
          ? { ...c, conditions: c.conditions.filter((k) => k.name !== 'Hidden' && k.name !== 'Undetected') }
          : c
      );
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Search (Exposed ${hiddenEnemies.length} Hidden Foe${hiddenEnemies.length > 1 ? 's' : ''})`,
        detail: `${pc.name}’s sharp sweep spots hidden ambusher(s) (${hiddenEnemies.map((e) => e.name).join(', ')}) immediately!`,
      });
    } else if (hazardTiles.length > 0) {
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Search (${hazardTiles.length} Hazard Square${hazardTiles.length > 1 ? 's' : ''} Marked)`,
        detail: `${pc.name} spots ${hazardTiles.length} dangerous terrain hazard square(s) on the Flip-Mat before initiative.`,
      });
    } else {
      // Grant +1 circumstance bonus to Perception / spot enemy starting positions & vision
      if (leadEnemy) {
        combatants = updateCombatantsWithEnemyIntel(combatants, leadEnemy.id, (intel) => ({
          ...intel,
          knownVision: true,
          observedWeapons: Array.from(
            new Set([...intel.observedWeapons, ...leadEnemy.weapons.map((w) => w.name)])
          ),
        }));
      }
      explorationLogs.push({
        actorName: pc.name,
        summary: 'Exploration · Search (Tactical Sweep)',
        detail: `${pc.name} scans the room for ambushes & traps — confirms no hidden snares and sizes up ${leadEnemy?.name ?? 'enemy'} armament.`,
      });
    }
  }

  // 4. Detect Magic: Sense magical auras on magical creatures/constructs & reveal magical traits!
  const magicTraitKeys = ['arcane', 'divine', 'primal', 'occult', 'construct', 'fey', 'fiend', 'undead', 'magical'];
  for (const pc of party.filter((p) => p.explorationActivity === 'Detect Magic')) {
    const magicalEnemies = combatants.filter(
      (c) =>
        c.side === 'enemy' &&
        ((c.traits ?? []).some((t) => magicTraitKeys.includes(t.toLowerCase())) ||
          (c.abilities ?? []).some((a) => a.type === 'aoe' || a.type === 'debuff'))
    );
    if (magicalEnemies.length > 0) {
      for (const me of magicalEnemies) {
        const magTraits = (me.traits ?? []).filter((t) => magicTraitKeys.includes(t.toLowerCase()));
        combatants = updateCombatantsWithEnemyIntel(combatants, me.id, (intel) => ({
          ...intel,
          knownTraits: Array.from(new Set([...(intel.knownTraits ?? []), ...magTraits])),
        }));
      }
      explorationLogs.push({
        actorName: pc.name,
        summary: `Exploration · Detect Magic (${magicalEnemies.length} Aura${magicalEnemies.length > 1 ? 's' : ''} Sensed)`,
        detail: `${pc.name} detects active magical signatures radiating from ${magicalEnemies.map((e) => e.name).join(', ')}.`,
      });
    } else {
      explorationLogs.push({
        actorName: pc.name,
        summary: 'Exploration · Detect Magic (No Active Auras)',
        detail: `${pc.name} sweeps the chamber with Detect Magic — confirms no active magical auras on nearby foes.`,
      });
    }
  }

  combatants.sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (Boolean(a.masterCombatantId) !== Boolean(b.masterCombatantId)) {
      return a.masterCombatantId ? 1 : -1;
    }
    return a.side === 'enemy' ? -1 : 1;
  });

  return { combatants:refreshEidolonWeaponLinks(combatants), explorationLogs, extraLightSources, initiativeObservations, initiativeSettlements };
}

export function initializeCombatants(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none'
): Combatant[] {
  return initializeEncounterWithExploration(party, encounter, worldFlags, subtierTemplate).combatants;
}

export interface EnemyDecision {
  type: 'stand' | 'escape' | 'regrip' | 'move' | 'strike' | 'reload' | 'ability' | 'followup' | 'end';
  followup?: 'grab'|'knockdown';
  targetId?: string;
  destX?: number;
  destY?: number;
  weapon?: WeaponAttack;
  abilityIndex?: number;
}

/**
 * Tactical Enemy AI adapted for 24x30 Flip-Mat distances & 2.5-ft elevation
 */
export function decideEnemyAction(
  enemy: Combatant,
  allCombatants: Combatant[],
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>
): EnemyDecision {
  if (enemy.actionsRemaining <= 0 || enemy.defeated) return { type: 'end' };

  // Restrained creatures cannot attack or move — must Escape first!
  if (hasCondition(enemy, 'Restrained')) {
    return enemy.escapeLockedThisTurn ? { type: 'end' } : { type: 'escape' };
  }

  if (hasCondition(enemy, 'Prone') && !hasCondition(enemy, 'Grabbed') && !hasCondition(enemy, 'Immobilized')) {
    return { type: 'stand' };
  }

  // A crit Disarm knocked the weapon to the ground: spend 1◆ Interact to pick it up before striking.
  // (A weakened grip, value 1, ends on its own at the start of this turn, so no action is spent on it.)
  if (getConditionValue(enemy, 'Disarmed') >= 2 && enemy.actionsRemaining >= 1) {
    return { type: 'regrip' };
  }

  const livePcs = allCombatants.filter(
    (c) => c.side === 'pc' && !c.defeated && !hasCondition(c, 'Dying')
  );
  if (livePcs.length === 0) return { type: 'end' };

  // If Grabbed/Immobilized and ranged skirmisher (or no foe in melee reach), attempt Escape!
  if (hasCondition(enemy, 'Grabbed') || hasCondition(enemy, 'Immobilized')) {
    const meleeWep = enemy.weapons.find((w) => !w.isRanged);
    const hasMeleeTarget =
      meleeWep &&
      livePcs.some(
        (pc) => getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, pc.x, pc.y, pc.zFt) <= meleeWep.reachFt
      );
    if (!hasMeleeTarget || enemy.tactics === 'ranged_skirmisher') {
      if (!enemy.escapeLockedThisTurn) return { type: 'escape' };
    }
  }

  const sortedByDist = [...livePcs].sort(
    (a, b) =>
      getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, a.x, a.y, a.zFt) -
      getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, b.x, b.y, b.zFt)
  );
  const nearestPc = sortedByDist[0];
  const distToNearest = getPf2eDistanceFt3D(
    enemy.x,
    enemy.y,
    enemy.zFt,
    nearestPc.x,
    nearestPc.y,
    nearestPc.zFt
  );

  const lastTarget=livePcs.find(c=>c.id===enemy.lastStrikeHit?.targetId);
  const lastWeapon=enemy.weapons.find(w=>w.id===enemy.lastStrikeHit?.weaponId);
  if(lastTarget&&lastWeapon&&getPf2eDistanceFt3D(enemy.x,enemy.y,enemy.zFt,lastTarget.x,lastTarget.y,lastTarget.zFt)<=lastWeapon.reachFt&&!checkLineAndCover(enemy.x,enemy.y,lastTarget.x,lastTarget.y,tileMap).blocked){
    const followup=followupAbility(enemy,lastTarget,lastWeapon);
    if(followup)return {type:'followup',targetId:lastTarget.id,followup};
  }
  // Use special AoE / debuff ability if 2+ actions available and in range
  if (enemy.abilities && enemy.abilities.length > 0 && enemy.attacksThisTurn === 0) {
    for (let i = 0; i < enemy.abilities.length; i++) {
      const ab = enemy.abilities[i];
      if (typeof ab.actions === 'number' && ab.actions <= enemy.actionsRemaining) {
        if(ab.type==='spell'&&ab.spell){
          const plan=planMonsterSpellTargets(enemy,ab.spell,allCombatants,encounter,tileMap);
          if(plan)return {type:'ability',abilityIndex:i,targetId:plan.aimTargetId??plan.targets[0]?.id};
        }
        if (ab.type === 'aoe' && distToNearest <= (ab.rangeFt ?? 25)) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
        if (ab.type === 'debuff' && distToNearest <= (ab.rangeFt ?? 30) && !hasCondition(nearestPc, 'Frightened')) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
      }
    }
  }

  const meleeWeapons = enemy.weapons.filter(w => !w.isRanged).sort((a,b) => b.attackBonus-a.attackBonus || b.reachFt-a.reachFt);
  const meleeWeapon = meleeWeapons[0];
  const rangedWeapon = enemy.weapons.find((w) => w.isRanged);
  const rangedNeedsReload = Boolean(rangedWeapon && rangedWeapon.reload > 0 && rangedWeapon.loaded === false);
  const rangedMaxRangeFt = rangedWeapon ? (rangedWeapon.rangeIncrementFt ?? 60) * 6 : 0;

  // Ranged skirmisher / caster prefers shooting from high ground or range (and reloading crossbows!)
  if (rangedWeapon && (enemy.tactics === 'ranged_skirmisher' || enemy.tactics === 'caster_support')) {
    const losTarget = sortedByDist.find((pc) => {
      const d = getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, pc.x, pc.y, pc.zFt);
      return (
        d <= Math.min(rangedMaxRangeFt, (rangedWeapon.rangeIncrementFt ?? 60) * 2) &&
        !checkLineAndCover(enemy.x, enemy.y, pc.x, pc.y, tileMap).blocked
      );
    });
    if (losTarget) {
      if (rangedNeedsReload) {
        if (enemy.actionsRemaining >= rangedWeapon.reload) {
          return { type: 'reload', weapon: rangedWeapon };
        }
      } else if (enemy.attacksThisTurn < 2) {
        return { type: 'strike', targetId: losTarget.id, weapon: rangedWeapon };
      }
    }
  }

  // Melee strike if within reach
  for (const meleeWeapon of meleeWeapons) {
    const inReach = sortedByDist.filter(
      (pc) =>
        getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, pc.x, pc.y, pc.zFt) <= meleeWeapon.reachFt && !checkLineAndCover(enemy.x, enemy.y, pc.x, pc.y, tileMap).blocked
    );
    if (inReach.length > 0 && enemy.attacksThisTurn < 2) {
      const flankedTarget = inReach.find((pc) => isFlankedBy(pc, enemy, allCombatants));
      const target = flankedTarget ?? inReach.sort((a, b) => a.currentHp - b.currentHp)[0];
      return { type: 'strike', targetId: target.id, weapon: meleeWeapon };
    }
  }

  // Reload ranged weapon even if repositioning or preparing for next round
  if (rangedWeapon && rangedNeedsReload && enemy.actionsRemaining >= rangedWeapon.reload) {
    return { type: 'reload', weapon: rangedWeapon };
  }

  // Move to close distance (or set up a flank on the 24x30 Flip-Mat!)
  const reachable = computeReachableCells(enemy, encounter, tileMap, allCombatants, 'stride');
  if (reachable.size > 0) {
    let bestCell: { x: number; y: number; score: number } | null = null;
    const reach = meleeWeapon?.reachFt ?? 5;

    for (const [k] of reachable.entries()) {
      const [cx, cy] = k.split(',').map(Number);
      const cz = getTileElevationFt(cx, cy, tileMap);
      const d = getPf2eDistanceFt3D(cx, cy, cz, nearestPc.x, nearestPc.y, nearestPc.zFt);

      let score = -d;
      if (enemy.tactics === 'ranged_skirmisher' && rangedWeapon) {
        const hasLos = !checkLineAndCover(cx, cy, nearestPc.x, nearestPc.y, tileMap).blocked;
        score = (hasLos ? 40 : -30) + cz * 2 - Math.abs(d - 30);
      } else {
        if (d <= reach) {
          score += 50;
          const virtualEnemy = { ...enemy, x: cx, y: cy, zFt: cz };
          if (isFlankedBy(nearestPc, virtualEnemy, allCombatants)) {
            score += 35;
          }
        }
      }

      if (!bestCell || score > bestCell.score) {
        bestCell = { x: cx, y: cy, score };
      }
    }

    if (bestCell) {
      const currentHasLos = !checkLineAndCover(enemy.x, enemy.y, nearestPc.x, nearestPc.y, tileMap).blocked;
      const currentScore =
        enemy.tactics === 'ranged_skirmisher' && rangedWeapon
          ? (currentHasLos ? 40 : -30) + enemy.zFt * 2 - Math.abs(distToNearest - 30)
          : -distToNearest + (distToNearest <= reach ? 50 : 0);
      if (bestCell.score > currentScore + 2) {
        return { type: 'move', destX: bestCell.x, destY: bestCell.y };
      }
    }
  }

  // Fallback ranged attack if stuck on balcony or out of melee (validating reload & max range!)
  if (rangedWeapon && !rangedNeedsReload && enemy.attacksThisTurn < 2) {
    const losTarget = sortedByDist.find(
      (pc) =>
        getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, pc.x, pc.y, pc.zFt) <= rangedMaxRangeFt &&
        !checkLineAndCover(enemy.x, enemy.y, pc.x, pc.y, tileMap).blocked
    );
    if (losTarget) {
      return { type: 'strike', targetId: losTarget.id, weapon: rangedWeapon };
    }
  }

  return { type: 'end' };
}
