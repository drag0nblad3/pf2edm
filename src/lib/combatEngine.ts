import {
  CharacterSheet,
  Combatant,
  CombatEncounterData,
  ConditionInstance,
  ConditionName,
  DarknessZone,
  EnemyStatblock,
  ImportedFeat,
  GridTile,
  LightLevel,
  MapLightSource,
  WeaponAttack,
} from '../types/pf2e';
import { applySubtierTemplate, computeMAP, rollD20 } from './pf2eRules';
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

/** Replace detection state for one observer without revealing the creature to others. */
export function setObserverDetection(conditions: ConditionInstance[], observerId: string, observers: string[], state: 'hidden' | 'undetected' | 'observed'): ConditionInstance[] {
  const next: ConditionInstance[] = [];
  for (const cond of conditions) {
    if (cond.name !== 'Hidden' && cond.name !== 'Undetected') { next.push(cond); continue; }
    if (cond.vsId && cond.vsId !== observerId) next.push(cond);
    if (!cond.vsId) for (const id of observers) if (id !== observerId) next.push({...cond,vsId:id});
  }
  if (state !== 'observed') next.push({name:state === 'hidden' ? 'Hidden' : 'Undetected',vsId:observerId});
  return next;
}

export function getConditionValue(c: Combatant, name: ConditionName): number {
  const values = c.conditions.filter((cond) => cond.name === name).map((cond) => cond.value ?? 1);
  return values.length ? Math.max(...values) : 0;
}

export function addOrUpdateCondition(
  conditions: ConditionInstance[],
  incoming: ConditionInstance,
  hasBravery = false
): ConditionInstance[] {
  let effectiveValue = incoming.value;
  // Bravery: whenever you gain Frightened, reduce its value by 1.
  if (incoming.name === 'Frightened' && hasBravery && typeof effectiveValue === 'number') {
    effectiveValue = Math.max(0, effectiveValue - 1);
    if (effectiveValue === 0) return conditions;
  }

  // Persistent damage of different types are separate instances; the same type keeps the higher one.
  // Off-Guard against one creature (Feint) is tracked per creature.
  const sameSlot = (c: ConditionInstance) =>
    c.name === incoming.name &&
    (incoming.name !== 'Persistent Damage' || (c.damageType ?? 'bleed').toLowerCase() === (incoming.damageType ?? 'bleed').toLowerCase()) &&
    (c.vsId ?? '') === (incoming.vsId ?? '') &&
    (incoming.name === 'Persistent Damage' || ['Dying', 'Wounded', 'Frightened', 'Stunned'].includes(incoming.name) ||
      (c.expiresOnId === incoming.expiresOnId && c.expiresAt === incoming.expiresAt &&
        (c.value === effectiveValue || c.durationRounds === incoming.durationRounds)));

  const existing = conditions.find(sameSlot);
  const next = conditions.filter((c) => !sameSlot(c));
  // A shorter reapplication of an identical condition must not shorten it.
  if (existing && incoming.name !== 'Persistent Damage' && existing.value === effectiveValue && existing.expiresOnId === incoming.expiresOnId && existing.expiresAt === incoming.expiresAt &&
      (existing.durationRounds ?? Infinity) >= (incoming.durationRounds ?? Infinity)) return conditions;
  if (incoming.name === 'Persistent Damage' && existing?.damageFormula && incoming.damageFormula) {
    const avg = (f: string) => {
      const m = f.replace(/\s+/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/i);
      if (!m) return Number(f) || 0;
      return (Number(m[1]) * (Number(m[2]) + 1)) / 2 + Number(m[3] ?? 0);
    };
    next.push(avg(existing.damageFormula) >= avg(incoming.damageFormula) ? existing : incoming);
    return next;
  }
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

/** Lower existing values without reapplying a condition (which keeps the higher value). */
export function reduceConditionValue(conditions: ConditionInstance[], name: ConditionName, amount: number): ConditionInstance[] {
  return conditions.flatMap((cond) => {
    if (cond.name !== name || (name === 'Stunned' && cond.value === undefined)) return [cond];
    const value = (cond.value ?? 1) - amount;
    return value > 0 ? [{ ...cond, value }] : [];
  });
}

/** Actions lost to Stunned count toward Slowed, rather than ignoring Slowed. */
export function regainTurnActions(slowed: number, stunned: number, quickened = false, stunnedForDuration = false): { actions: number; stunSpent: number } {
  const regain = 3 + Number(quickened);
  const stunSpent = Math.min(regain, Math.max(0, stunned));
  return { actions: stunnedForDuration ? 0 : Math.max(0, regain - Math.max(stunSpent, slowed)), stunSpent };
}

/** Apply the first-turn action economy as well as later turns. A duration-based Stun
 * is not a numerical counter. Reactions are gated by canReact at the time of use. */
export function restoreTurnEconomy(c: Combatant): Combatant {
  const durationStun = c.conditions.some((k) => k.name === 'Stunned' && k.value === undefined);
  const stunned = Math.max(0, ...c.conditions.filter((k) => k.name === 'Stunned').map((k) => k.value ?? 0));
  const { actions, stunSpent } = regainTurnActions(getConditionValue(c, 'Slowed'), stunned, hasCondition(c, 'Quickened'), durationStun);
  const conditions = stunSpent > 0 ? reduceConditionValue(c.conditions, 'Stunned', stunSpent) : c.conditions;
  return { ...c, conditions, actionsRemaining: actions, reactionAvailable: !(c.masterCombatantId && c.companionKind !== 'eidolon') };
}

/** Recovery checks change Dying by degree, then either stabilize or reach the death threshold. */
export function resolveDyingRecovery(c: Combatant, degree: DegreeOfSuccess): Combatant {
  if (!hasCondition(c, 'Dying') || c.defeated) return c;
  const deathAt = Math.max(1, 4 - getConditionValue(c, 'Doomed'));
  const adjustment = degree === 'criticalSuccess' ? -2 : degree === 'success' ? -1 : degree === 'failure' ? 1 : 2;
  const value = Math.max(0, Math.min(deathAt, getConditionValue(c, 'Dying') + adjustment));
  let conditions = removeCondition(c.conditions, 'Dying');
  if (value > 0) conditions = addOrUpdateCondition(conditions, { name: 'Dying', value });
  else conditions = addOrUpdateCondition(conditions, { name: 'Wounded', value: getConditionValue(c, 'Wounded') + 1 });
  return { ...c, conditions, defeated: value >= deathAt };
}

export function swashbucklerBravado(c: Pick<Combatant,'className'|'subclass'>, action: string): boolean {
  if (c.className?.toLowerCase() !== 'swashbuckler') return false;
  const style = c.subclass?.toLowerCase() ?? '';
  return action === 'tumble' || (style.includes('braggart') && action === 'demoralize') ||
    (style.includes('fencer') && action === 'feint') ||
    (style.includes('gymnast') && ['grapple','shove','trip','reposition'].includes(action));
}
export function gainPanache(c: Combatant, degree: DegreeOfSuccess): Combatant {
  if (c.className?.toLowerCase() !== 'swashbuckler' || degree === 'criticalFailure') return c;
  if (degree === 'failure' && hasCondition(c,'Panache')) return c;
  const conditions = removeCondition(c.conditions,'Panache');
  return {...c, conditions: addOrUpdateCondition(conditions, degree === 'failure' ? {name:'Panache',durationRounds:2} : {name:'Panache'})};
}
export function swashbucklerSpeedBonus(c: Combatant): number {
  if (c.className?.toLowerCase() !== 'swashbuckler') return 0;
  const full = c.level < 3 ? 5 : 10 + 5 * Math.floor((c.level-3)/4);
  return hasCondition(c,'Panache') ? full : c.level < 3 ? 0 : 5 * Math.floor(full/10);
}
export function preciseStrike(c: Pick<Combatant,'className'|'level'>, w: WeaponAttack): number {
  if (c.className?.toLowerCase() !== 'swashbuckler' || w.isRanged || !w.traits.some(t => /^(agile|finesse)$/i.test(t))) return 0;
  return 2 + Math.floor((Math.max(1,c.level)-1)/4);
}
export function rageDamage(c: Combatant, agile: boolean): number {
  if (!hasCondition(c,'Raging')) return 0;
  const fury = /fury/i.test(c.subclass ?? '');
  const damage = fury ? (c.level >= 15 ? 13 : c.level >= 7 ? 7 : 3) : (c.level >= 15 ? 12 : c.level >= 7 ? 6 : 2);
  return agile ? Math.floor(damage/2) : damage;
}
export function rageAllowsAction(c: Combatant, traits: string[], action: string): boolean {
  if (!hasCondition(c,'Raging')) return true;
  const names = traits.map(t=>t.toLowerCase());
  return action.toLowerCase() === 'seek' || !names.includes('concentrate') || names.includes('rage');
}
export function enterRage(c: Combatant, round: number): Combatant {
  if (hasCondition(c,'Raging') || hasCondition(c,'Fatigued') || cannotAct(c)) return c;
  const temp = round < (c.rageCooldownUntilRound ?? 0) ? 0 : Math.max(0,c.level+(c.conMod ?? 0));
  return {...c, tempHp:Math.max(c.tempHp,temp),rageTempActive:temp > c.tempHp,conditions:addOrUpdateCondition(c.conditions,{name:'Raging',durationRounds:10})};
}
export function endRage(c: Combatant, round: number): Combatant {
  return {...c,conditions:removeCondition(c.conditions,'Raging'),tempHp:c.rageTempActive ? 0 : c.tempHp,rageTempActive:false,rageCooldownUntilRound:round+10};
}
export function vulnerabilityFor(c: Combatant, target: Combatant): {type:string;value:number} | undefined {
  const v = c.vulnerability;
  if (!v) return undefined;
  if (v.mode === 'personal' && v.targetId === target.id) return {type:'personal antithesis',value:v.amount};
  if (v.mode === 'mortal' && (v.targetId === target.id || Boolean(v.sourceEnemyId && v.sourceEnemyId === target.sourceEnemyId))) return {type:v.type ?? 'mortal weakness',value:v.amount};
  return undefined;
}
export function chooseVulnerability(actor: Combatant, target: Combatant, degree: DegreeOfSuccess): Combatant['vulnerability'] {
  if (degree === 'criticalFailure') return undefined;
  const amount = 2+Math.floor(actor.level/2);
  const highest = [...(target.weaknesses ?? [])].sort((a,b)=>b.value-a.value)[0];
  if ((degree === 'success' || degree === 'criticalSuccess') && highest && highest.value >= amount)
    return {targetId:target.id,sourceEnemyId:target.sourceEnemyId,mode:'mortal',amount:highest.value,type:highest.type};
  return {targetId:target.id,mode:'personal',amount};
}

export function criticalDamageMultiplier(target: Pick<Combatant, 'immunities'>, critical: boolean): number {
  return critical && !(target.immunities ?? []).some((im) => /^critical(?:[ -]hits?)?$/i.test(im.trim())) ? 2 : 1;
}

export function isPhysicalDamageType(type: string): boolean {
  return ['slashing', 'piercing', 'bludgeoning', 'bleed'].includes(type.trim().toLowerCase());
}

export function canReact(c: Combatant): boolean {
  return c.reactionAvailable && !cannotAct(c) && !hasCondition(c, 'Confused') && !(c.masterCombatantId && c.companionKind !== 'eidolon');
}

export function removePersistentDamageType(conditions: ConditionInstance[], damageType: string): ConditionInstance[] {
  return conditions.filter((cond) => cond.name !== 'Persistent Damage' || (cond.damageType ?? 'bleed').toLowerCase() !== damageType.toLowerCase());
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
      const left = cond.durationRounds - 1;
      if (left <= 0) expired.push({ combatantId: c.id, name: cond.name });
      else conds.push({ ...cond, durationRounds: left });
    }
    return changed ? { ...c, conditions: conds } : c;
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
    hasCondition(c, 'Petrified') ||
    hasCondition(c, 'Stunned')
  );
}

type PenaltyTag =
  | 'ac'
  | 'fortitude'
  | 'reflex'
  | 'will'
  | 'perception'
  | 'attack-melee'
  | 'attack-ranged'
  | 'attack-spell'
  | 'spell-dc'
  | 'damage-str'
  | 'skill-str'
  | 'skill-dex'
  | 'skill-mental'
  | 'skill';

/**
 * The single largest status penalty that applies to a check or DC (status penalties don't stack).
 * Frightened and Sickened hit everything; Clumsy hits Dex-based rolls and DCs (AC, Reflex,
 * ranged attacks, Acrobatics/Stealth/Thievery); Enfeebled hits Str-based rolls and damage;
 * Drained hits Fortitude; Stupefied hits Will, Perception, spell attacks and DCs and mental skills;
 * Unconscious is -4 to AC, Perception and Reflex; Fatigued is -1 to AC and saves; Encumbered
 * counts as Clumsy 1; Fascinated is -2 to Perception and skills; Deafened is -2 to Perception.
 */
export function statusPenalty(c: Combatant, tag: PenaltyTag): number {
  const v = (n: ConditionName) => getConditionValue(c, n);
  const candidates: number[] = [];
  if (tag !== 'damage-str') {
    candidates.push(v('Frightened'), v('Sickened'));
  }
  if (['ac', 'reflex', 'attack-ranged', 'skill-dex'].includes(tag)) {
    candidates.push(v('Clumsy'), hasCondition(c, 'Encumbered') ? 1 : 0);
  }
  if (hasCondition(c, 'Fascinated') && (tag === 'perception' || tag.startsWith('skill'))) candidates.push(2);
  if (hasCondition(c, 'Deafened') && tag === 'perception') candidates.push(2);
  if (['attack-melee', 'damage-str', 'skill-str'].includes(tag)) candidates.push(v('Enfeebled'));
  if (tag === 'fortitude') candidates.push(v('Drained'));
  if (['will', 'perception', 'attack-spell', 'spell-dc', 'skill-mental'].includes(tag)) candidates.push(v('Stupefied'));
  if (hasCondition(c, 'Unconscious') && ['ac', 'perception', 'reflex'].includes(tag)) candidates.push(4);
  if (hasCondition(c, 'Fatigued') && ['ac', 'fortitude', 'reflex', 'will'].includes(tag)) candidates.push(1);
  return Math.max(0, ...candidates);
}

/** Largest status bonus to attack rolls / damage (Bless, Courageous Anthem). */
export function statusBonus(c: Combatant, tag: 'attack' | 'damage' | 'save-fear'): number {
  let b = 0;
  if (tag === 'attack' && hasCondition(c, 'Blessed')) b = Math.max(b, 1);
  if (hasCondition(c, 'Courageous')) b = Math.max(b, 1);
  return b;
}

export function skillPenaltyTag(skill: SkillKey): PenaltyTag {
  if (skill === 'athletics') return 'skill-str';
  if (skill === 'acrobatics' || skill === 'stealth' || skill === 'thievery') return 'skill-dex';
  if (['arcana', 'crafting', 'occultism', 'society', 'medicine', 'nature', 'religion', 'survival', 'deception', 'diplomacy', 'intimidation', 'performance'].includes(skill)) return 'skill-mental';
  return 'skill';
}

/** A skill check modifier with status penalties applied. */
export function getEffectiveSkill(c: Combatant, skill: SkillKey): number {
  return (c.skills[skill] ?? 0) - statusPenalty(c, skillPenaltyTag(skill));
}

export function getEffectivePerception(c: Combatant): number {
  return c.perception - statusPenalty(c, 'perception');
}

/**
 * Bravery: a success on a Will save against a fear effect becomes a critical success.
 */
export function applySaveFeatures(
  c: Combatant,
  save: 'fortitude' | 'reflex' | 'will',
  degree: DegreeOfSuccess,
  opts?: { fear?: boolean }
): DegreeOfSuccess {
  if (save === 'will' && opts?.fear && c.hasBravery && degree === 'success') return 'criticalSuccess';
  return degree;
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

/** Does a segment cross opposite edges (including corners) of a unit grid square? */
export function crossesOppositeSquareSides(ax: number, ay: number, bx: number, by: number, tx: number, ty: number): boolean {
  const dx = bx - ax, dy = by - ay;
  const crosses = (start: number, delta: number, other: number, otherDelta: number, center: number, otherCenter: number) => {
    if (delta === 0) return false;
    const a = (center - 0.5 - start) / delta;
    const b = (center + 0.5 - start) / delta;
    return [a, b].every((t) => t >= 0 && t <= 1 && Math.abs(other + t * otherDelta - otherCenter) <= 0.5 + 1e-9);
  };
  return crosses(ax, dx, ay, dy, tx, ty) || crosses(ay, dy, ax, dx, ty, tx);
}

export function isFlankedBy(
  target: Combatant,
  attacker: Combatant,
  allCombatants: Combatant[]
): boolean {
  // Both flankers must be able to attack the target in melee.
  if (attacker.side === target.side || cannotAct(attacker) || hasCondition(attacker, 'Restrained') || !attacker.weapons.some((w) => !w.isRanged)) return false;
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

  const meleeReach = (c: Combatant) => Math.max(...c.weapons.filter((w) => !w.isRanged).map((w) => w.reachFt ?? 5));
  const attackerReach = meleeReach(attacker);
  if (getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, target.x, target.y, target.zFt) > attackerReach) {
    return false;
  }

  // Gang Up: any ally threatening the target in melee grants Off-Guard to attacker!
  if (attacker.hasGangUp) {
    return allies.some((ally) => {
      const allyReach = meleeReach(ally);
      return getPf2eDistanceFt3D(ally.x, ally.y, ally.zFt, target.x, target.y, target.zFt) <= allyReach;
    });
  }

  // Trace the line between the two creature centers through the target's square.
  // The current board represents a creature by a single occupied square.
  return allies.some((ally) => {
    const allyReach = meleeReach(ally);
    if (getPf2eDistanceFt3D(ally.x, ally.y, ally.zFt, target.x, target.y, target.zFt) > allyReach) {
      return false;
    }
    return crossesOppositeSquareSides(attacker.x, attacker.y, ally.x, ally.y, target.x, target.y);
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
export function isOffGuardAgainst(target: Combatant, attacker: Combatant | null, allCombatants: Combatant[], ranged = false): {
  offGuard: boolean;
  flanked: boolean;
} {
  const flanked = attacker && !ranged ? isFlankedBy(target, attacker, allCombatants) : false;
  const offGuardCond = target.conditions.some(
    (c) => c.name === 'Off-Guard' && (!c.vsId || (attacker && c.vsId === attacker.id))
  );
  const offGuard =
    flanked ||
    Boolean(attacker && unseenStateFor(attacker, target)) ||
    hasCondition(target, 'Blinded') ||
    offGuardCond ||
    hasCondition(target, 'Prone') ||
    hasCondition(target, 'Grabbed') ||
    hasCondition(target, 'Restrained') ||
    hasCondition(target, 'Unconscious') ||
    hasCondition(target, 'Paralyzed') ||
    hasCondition(target, 'Climbing');
  return { offGuard, flanked };
}

export function getEffectiveAC(
  target: Combatant,
  attacker: Combatant | null,
  allCombatants: Combatant[],
  tileMap: Map<string, GridTile>,
  opts?: { ranged?: boolean; area?: boolean; attackerUnseen?: boolean; circumstanceBonus?: number }
): { ac: number; isOffGuard: boolean; coverBonus: number; breakdown: string[] } {
  let ac = target.ac;
  const breakdown: string[] = [`Base ${target.ac}`];

  const statusPen = statusPenalty(target, 'ac');
  if (statusPen > 0) {
    ac -= statusPen;
    breakdown.push(`-${statusPen} Status`);
  }

  // A ranged Strike does not benefit from flanking, but other off-guard sources still apply.
  const { offGuard, flanked } = isOffGuardAgainst(target, attacker, allCombatants, Boolean(opts?.ranged));
  const isOffGuard = offGuard || Boolean(opts?.attackerUnseen);

  if (isOffGuard) {
    ac -= 2;
    breakdown.push(flanked ? '-2 Off-Guard (Flanked)' : '-2 Off-Guard');
  }

  let circBonus = Math.max(0, opts?.circumstanceBonus ?? 0, attacker ? outwitBonus(target, attacker.id, 'ac') : 0);
  const shield = target.shield;
  if (hasCondition(target, 'Shield Raised') && shield && !isShieldBroken(shield)) {
    circBonus = Math.max(circBonus, shield.acBonus);
  } else if (hasCondition(target, 'Shield Raised') && !shield) {
    // Shield cantrip
    circBonus = Math.max(circBonus, 1);
  }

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
    else if (!hasCondition(target, 'Prone')) coverBonus = Math.max(coverBonus, 2);
  }
  if (coverBonus > 0) {
    circBonus = Math.max(circBonus, coverBonus);
  }
  if (circBonus > 0) {
    ac += circBonus;
    breakdown.push(`+${circBonus} Circ`);
  }

  return { ac, isOffGuard, coverBonus, breakdown };
}

/** Cover bonus to a Reflex save against an area effect originating from (ox, oy). */
export function getAreaCoverBonus(
  target: Combatant,
  ox: number,
  oy: number,
  tileMap: Map<string, GridTile>
): number {
  let cover = checkLineAndCover(ox, oy, target.x, target.y, tileMap).coverBonus;
  if (hasCondition(target, 'Taking Cover')) {
    if (cover >= 2) cover = 4;
    else if (!hasCondition(target, 'Prone')) cover = Math.max(cover, 2);
  }
  return cover;
}

export function isShieldBroken(shield: { currentHp: number; maxHp: number; brokenThreshold?: number }): boolean {
  const bt = shield.brokenThreshold ?? Math.floor(shield.maxHp / 2);
  return shield.currentHp <= bt;
}

export function huntPreyRangePenalty(attacker: Pick<Combatant,'huntedPreyId'>, targetId: string, distance: number, increment: number): number {
  if (increment <= 0) return 0;
  if (attacker.huntedPreyId === targetId && distance <= 2 * increment) return 0;
  return -2 * Math.max(0, Math.ceil(distance / increment) - 1);
}

export function rangerPrecisionDice(attacker: Pick<Combatant,'rangerEdge'|'huntedPreyId'|'level'>, targetId: string, hitsThisRound: number): number {
  if (attacker.rangerEdge !== 'precision' || attacker.huntedPreyId !== targetId) return 0;
  if (hitsThisRound === 0) return attacker.level >= 19 ? 3 : attacker.level >= 11 ? 2 : 1;
  if (hitsThisRound === 1 && attacker.level >= 17) return attacker.level >= 19 ? 2 : 1;
  return hitsThisRound === 2 && attacker.level >= 19 ? 1 : 0;
}

export function outwitBonus(actor: Pick<Combatant,'rangerEdge'|'huntedPreyId'>, targetId: string, kind: 'ac'|'skill'): number {
  return actor.rangerEdge === 'outwit' && actor.huntedPreyId === targetId ? (kind === 'ac' ? 1 : 2) : 0;
}

export function usesAttackStratagem(actor: Pick<Combatant,'devisedRoll'|'devisedTargetId'>, targetId: string): boolean {
  return actor.devisedRoll != null && actor.devisedTargetId === targetId;
}

export function strategicStrikeModifier(actor: Pick<Combatant,'className'|'intMod'|'strMod'|'dexMod'|'level'>, weapon: WeaponAttack): { attackDelta:number; precisionDice:number } {
  if (actor.className?.toLowerCase() !== 'investigator' || actor.intMod == null || actor.strMod == null || actor.dexMod == null) return {attackDelta:0,precisionDice:0};
  const traits = weapon.traits.map((t) => t.toLowerCase());
  const agileOrFinesse = traits.includes('agile') || traits.includes('finesse');
  const thrown = traits.some((t) => t.startsWith('thrown'));
  if ((!weapon.isRanged || thrown) && !agileOrFinesse) return {attackDelta:0,precisionDice:0};
  const normal = weapon.isRanged ? actor.dexMod : traits.includes('finesse') ? Math.max(actor.strMod,actor.dexMod) : actor.strMod;
  return {attackDelta:actor.intMod-normal, precisionDice:1+Math.floor((Math.max(1,actor.level)-1)/4)};
}

export function getEffectiveAttackBonus(
  attacker: Combatant,
  weapon: WeaponAttack,
  target: Combatant | null,
  overrideAttacksThisTurn?: number,
  opts?: { ignoreCircumstancePenalties?: boolean; circumstanceModifiers?: number[] }
): { bonus: number; mapPenalty: number; breakdown: string[] } {
  let bonus = weapon.attackBonus;
  const breakdown: string[] = [`Base +${weapon.attackBonus}`];

  const isFlurryTarget =
    attacker.rangerEdge === 'flurry' && Boolean(target && attacker.huntedPreyId === target.id);
  const atkCount = overrideAttacksThisTurn ?? attacker.attacksThisTurn;
  const mapPenalty = computeMAP(atkCount, weapon.traits, isFlurryTarget);
  if (mapPenalty !== 0) {
    bonus += mapPenalty;
    breakdown.push(`${mapPenalty} MAP${isFlurryTarget ? ' (Flurry)' : ''}`);
  }

  const statusPen = statusPenalty(attacker, weapon.isRanged ? 'attack-ranged' : 'attack-melee');
  if (statusPen > 0) {
    bonus -= statusPen;
    breakdown.push(`-${statusPen} Status`);
  }

  const circ = [...(opts?.circumstanceModifiers ?? [])];
  if (hasCondition(attacker, 'Prone')) circ.push(-2);
  const disarm = attacker.conditions.find((c) => c.name === 'Disarmed');
  if (disarm && (disarm.value ?? 1) === 1 && !weapon.traits.some((t) => t.toLowerCase().includes('unarmed'))) circ.push(-2);
  if (hasCondition(attacker, 'Aided')) circ.push(getConditionValue(attacker, 'Aided') || attacker.aidBonus || 1);
  const circBonus = Math.max(0, ...circ);
  const circPenalty = opts?.ignoreCircumstancePenalties ? 0 : Math.min(0, ...circ);
  bonus += circBonus + circPenalty;
  if (circBonus) breakdown.push(`+${circBonus} Circ`);
  if (circPenalty) breakdown.push(`${circPenalty} Circ`);
  const sBonus = statusBonus(attacker, 'attack');
  if (sBonus > 0) {
    bonus += sBonus;
    breakdown.push(`+${sBonus} Status`);
  }

  // Range increment penalty for ranged weapons (max 6 increments)
  if (weapon.isRanged && weapon.rangeIncrementFt && target) {
    const dist = getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, target.x, target.y, target.zFt);
    const rangePen = huntPreyRangePenalty(attacker, target.id, dist, weapon.rangeIncrementFt);
    if (rangePen < 0) {
      bonus += rangePen;
      breakdown.push(`${rangePen} Range`);
    }
  }

  return { bonus, mapPenalty, breakdown };
}

export function getEffectiveSave(c: Combatant, save: 'fortitude' | 'reflex' | 'will'): number {
  return c.saves[save] - statusPenalty(c, save);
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
export type MovementMode = 'stride' | 'step' | 'tumble' | 'climb' | 'fly' | 'crawl';
export interface ReachableCell { cost: number; passedEnemyId?: string; dropFt?: number; path?: Array<{ x: number; y: number }>; }

export function canUseMovementMode(actor: Combatant, mode: MovementMode): boolean {
  if (cannotAct(actor) || ['Immobilized', 'Grabbed', 'Restrained'].some((name) => hasCondition(actor, name as ConditionName))) return false;
  if (hasCondition(actor, 'Prone') !== (mode === 'crawl')) return false;
  const speed = Math.max(5, actor.speedFt + swashbucklerSpeedBonus(actor) - (hasCondition(actor, 'Encumbered') ? 10 : 0));
  if ((mode === 'step' || mode === 'crawl') && speed < 10) return false;
  if (mode === 'fly' && !hasCondition(actor, 'Flying')) return false;
  return true;
}

export function computeReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  allCombatants: Combatant[],
  mode: MovementMode = 'stride',
  customSpeedFt?: number
): Map<string, ReachableCell> {
  if (!canUseMovementMode(actor, mode)) return new Map();
  const isFlying = mode === 'fly';
  const speed = Math.max(5, (customSpeedFt ?? actor.speedFt) + swashbucklerSpeedBonus(actor) - (hasCondition(actor, 'Encumbered') ? 10 : 0));
  const blind = hasCondition(actor, 'Blinded');
  const maxCost = mode === 'step' || mode === 'crawl' ? 5
    : mode === 'climb' ? Math.max(5, Math.floor(speed / 2 / 5) * 5) : speed;
  const occupiedByEnemy = new Map<string, string>();
  const occupiedByAlly = new Set<string>();
  for (const c of allCombatants) {
    if (c.id === actor.id || c.defeated) continue;
    const k = tileKey(c.x, c.y);
    if (c.side !== actor.side) occupiedByEnemy.set(k, c.id);
    else occupiedByAlly.add(k);
  }
  // Diagonal parity and enemy already traversed both affect legal future movement.
  type Node = { x: number; y: number; cost: number; parity: number; enemyPassed?: string; dropFt: number; path: Array<{x:number;y:number}> };
  const key = (n: Node) => `${n.x},${n.y}:${n.parity}:${n.enemyPassed ?? ''}`;
  const initial: Node = { x: actor.x, y: actor.y, cost: 0, parity: 0, dropFt: 0, path: [] };
  const best = new Map<string, number>([[key(initial), 0]]);
  const queue: Node[] = [initial];
  const result = new Map<string, ReachableCell>();
  const startKey = tileKey(actor.x, actor.y);
  const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  while (queue.length) {
    queue.sort((a,b) => a.cost - b.cost || a.dropFt - b.dropFt);
    const curr = queue.shift()!;
    if (curr.cost !== best.get(key(curr))) continue;
    const currKey = tileKey(curr.x,curr.y);
    if (currKey !== startKey && !occupiedByEnemy.has(currKey) && !occupiedByAlly.has(currKey)) {
      const prior = result.get(currKey);
      if (!prior || curr.cost < prior.cost || (curr.cost === prior.cost && curr.dropFt < (prior.dropFt ?? 0))) {
        result.set(currKey, { cost: curr.cost, passedEnemyId: curr.enemyPassed, dropFt: curr.dropFt || undefined, path: curr.path });
      }
    }
    const currElev = getTileElevationFt(curr.x,curr.y,tileMap);
    for (const [dx,dy] of dirs) {
      const nx = curr.x+dx, ny = curr.y+dy;
      if (nx < 0 || ny < 0 || nx >= encounter.gridWidth || ny >= encounter.gridHeight || isWall(nx,ny,tileMap)) continue;
      const diagonal = dx !== 0 && dy !== 0;
      if (diagonal && (isWall(curr.x+dx,curr.y,tileMap) || isWall(curr.x,curr.y+dy,tileMap))) continue;
      const nk = tileKey(nx,ny);
      const enemy = occupiedByEnemy.get(nk);
      if (enemy && (mode !== 'tumble' || (curr.enemyPassed && curr.enemyPassed !== enemy))) continue;
      if ((mode === 'step' || mode === 'crawl') && occupiedByAlly.has(nk)) continue;
      const tile = tileMap.get(nk);
      const deltaZ = (tile?.elevationFt ?? 0) - currElev;
      if (!isFlying && mode !== 'climb' && deltaZ > 5) continue;
      if ((mode === 'step' || mode === 'crawl') && deltaZ > 0) continue;
      let cost = diagonal && curr.parity === 1 ? 10 : 5;
      if (!isFlying) {
        const terrain = tile?.terrain === 'greater_difficult' || (deltaZ > 2.5 && deltaZ <= 5) ? 10
          : tile?.terrain === 'difficult' || tile?.terrain === 'water' || blind || enemy || deltaZ > 0 && deltaZ <= 2.5 ? 5 : 0;
        cost += terrain;
      }
      const next: Node = { x:nx, y:ny, cost:curr.cost+cost, parity:diagonal ? 1-curr.parity : curr.parity,
        enemyPassed:curr.enemyPassed ?? enemy, dropFt:Math.max(curr.dropFt, !isFlying && mode !== 'climb' && deltaZ < -5 ? -deltaZ : 0),
        path:[...curr.path,{x:nx,y:ny}] };
      if (next.cost > maxCost) continue;
      const nextKey = key(next);
      if ((best.get(nextKey) ?? Infinity) <= next.cost) continue;
      best.set(nextKey,next.cost);
      queue.push(next);
    }
  }
  return result;
}

/**
 * True PF2e AoE Geometry Helpers with Line-of-Effect (Wall Blocking):
 * - Burst: radiates from target origin square up to radiusFt, blocked by walls
 * - Cone: 90° directional wedge originating from caster square toward aim square, blocked by walls
 * - Line: supercover ray from caster toward aim square up to maxRangeFt, stops at walls
 * - Emanation: radiates from caster's square out to radiusFt, blocked by walls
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
  for (let y = Math.max(0, centerY - rSq); y <= Math.min(encounter.gridHeight - 1, centerY + rSq); y++) {
    for (let x = Math.max(0, centerX - rSq); x <= Math.min(encounter.gridWidth - 1, centerX + rSq); x++) {
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (getPf2eDistanceFt(centerX, centerY, x, y) <= radiusFt) {
        if (tileMap && !(x === centerX && y === centerY)) {
          if (checkLineAndCover(centerX, centerY, x, y, tileMap).blocked) continue;
        }
        cells.add(tileKey(x, y));
      }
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
  tileMap?: Map<string, GridTile>
): Set<string> {
  const cells = new Set<string>();
  const dxAim = aimX - originX;
  const dyAim = aimY - originY;
  if (dxAim === 0 && dyAim === 0) return cells;

  const aimAngle = Math.atan2(dyAim, dxAim);
  const halfSpreadRad = Math.PI / 4 + 0.04; // Authentic 90° PF2e cone (45° each side)
  const rSq = Math.ceil(lengthFt / 5);

  for (let y = Math.max(0, originY - rSq); y <= Math.min(encounter.gridHeight - 1, originY + rSq); y++) {
    for (let x = Math.max(0, originX - rSq); x <= Math.min(encounter.gridWidth - 1, originX + rSq); x++) {
      if (x === originX && y === originY) continue; // Cone starts adjacent to caster
      if (tileMap && isWall(x, y, tileMap)) continue;
      if (getPf2eDistanceFt(originX, originY, x, y) > lengthFt) continue;

      const cellAngle = Math.atan2(y - originY, x - originX);
      let angleDiff = Math.abs(cellAngle - aimAngle);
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
  tileMap?: Map<string, GridTile>
): Set<string> {
  const cells = new Set<string>();
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy);
  if (len === 0) return cells;
  const ux = dx / len;
  const uy = dy / len;
  const maxSteps = Math.ceil((maxRangeFt / 5) * 3);

  for (let i = 1; i <= maxSteps; i++) {
    const t = i / 3;
    const x = Math.round(ax + ux * t);
    const y = Math.round(ay + uy * t);
    if (x === ax && y === ay) continue;
    if (x < 0 || y < 0 || x >= encounter.gridWidth || y >= encounter.gridHeight) break;
    if (getPf2eDistanceFt(ax, ay, x, y) > maxRangeFt) break;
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
  includeOrigin = true
): Set<string> {
  const cells = getBurstCells(originX, originY, radiusFt, encounter, tileMap);
  if (!includeOrigin) {
    cells.delete(tileKey(originX, originY));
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

/** Innate combat actions must not depend on export format or selected feat records. */
export function innateCombatActions(pc: Pick<CharacterSheet,'className'|'feats'>): ImportedFeat[] {
  const profiles: Record<string,{name:string; key: NonNullable<ImportedFeat['combatActionKey']>; actions:1|2; summary:string}> = {
    barbarian:{name:'Rage',key:'rage',actions:1,summary:'Enter Rage.'},
    ranger:{name:'Hunt Prey',key:'hunt_prey',actions:1,summary:'Designate your prey.'},
    monk:{name:'Flurry of Blows',key:'flurry_of_blows',actions:1,summary:'Make two eligible Strikes.'},
    investigator:{name:'Devise a Stratagem',key:'devise_stratagem',actions:1,summary:'Plan an attack against a chosen creature.'},
    magus:{name:'Spellstrike',key:'spellstrike',actions:2,summary:'Channel a spell through a Strike.'},
    thaumaturge:{name:'Exploit Vulnerability',key:'exploit_vulnerability',actions:1,summary:'Identify and exploit a vulnerability.'},
    swashbuckler:{name:'Confident Finisher',key:'confident_finisher',actions:1,summary:'Spend Panache on a precise Strike.'},
  };
  const profile = profiles[pc.className.trim().toLowerCase()];
  const feats = [...(pc.feats ?? [])];
  if (!profile || feats.some((f) => f.combatActionKey === profile.key)) return feats;
  const existing = feats.findIndex((f) => f.name.trim().toLowerCase() === profile.name.toLowerCase());
  if (existing >= 0) feats[existing] = {...feats[existing],combatActionKey:profile.key,actions:profile.actions};
  else feats.push({id:'innate-'+profile.key,name:profile.name,category:'Feature',level:1,actions:profile.actions,summary:profile.summary,combatActionKey:profile.key});
  return feats;
}

function championCauseFrom(subclass?: string): string | undefined {
  const s = (subclass ?? '').toLowerCase();
  return ['justice', 'liberation', 'redemption', 'grandeur', 'obedience', 'desecration', 'iniquity'].find((k) => s.includes(k));
}

export function initializeEncounterWithExploration(
  party: CharacterSheet[],
  encounter: CombatEncounterData,
  worldFlags: string[],
  subtierTemplate: 'none' | 'weak' | 'elite' = 'none'
): EncounterInitResult {
  const tileMap = buildTileMap(encounter.terrainTiles);
  const flagSet = new Set(worldFlags);
  let combatants: Combatant[] = [];
  const explorationLogs: Array<{ actorName: string; summary: string; detail: string }> = [];
  const extraLightSources: MapLightSource[] = [];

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
  if (scoutPc) {
    explorationLogs.push({
      actorName: scoutPc.name,
      summary: 'Exploration · Scout (+1 Party Initiative)',
      detail: `${scoutPc.name} scouts ahead, granting every Pathfinder ally a +1 circumstance bonus to Initiative.`,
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
    let initCircBonus = hasPartyScout ? 1 : 0;
    if (bonusInit) initCircBonus = Math.max(initCircBonus, 2);

    let initBaseMod = pc.perception;
    let rolledInitTotal: number;

    if (activity === 'Avoid Notice') {
      initBaseMod = pc.skills?.stealth?.modifier ?? pc.perception;
      rolledInitTotal = rollD20() + initBaseMod + initCircBonus;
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
        rolledInitTotal = rollD20() + effectiveStealth + totalCirc;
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
        rolledInitTotal = rollD20() + pc.perception + initCircBonus;
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Follow the Expert (no expert to follow)',
          detail: `${pc.name} had no expert ally using Avoid Notice to follow, so it grants no bonus.`,
        });
      }
    } else {
      rolledInitTotal = rollD20() + initBaseMod + initCircBonus;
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
      skills: Object.fromEntries(
        Object.entries(pc.skills).map(([k, v]) => [k, v.modifier])
      ) as Partial<Record<keyof CharacterSheet['skills'], number>>,
      lores: (pc.lores ?? []).map((l) => ({ name: l.name, modifier: l.modifier })),
      weapons: pc.weapons.map((w) => ({ ...w, loaded: true })),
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
      feats: innateCombatActions(pc),
      consumables: pc.consumables.map((c) => ({ ...c })),
      hasReactiveStrike: pc.hasReactiveStrike,
      hasShieldBlock: pc.hasShieldBlock,
      hasNimbleDodge: pc.hasNimbleDodge,
      hasChampionsReaction: pc.hasChampionsReaction,
      hasBattleMedicine: pc.hasBattleMedicine,
      hasGangUp: pc.hasGangUp,
      hasCatFall: pc.hasCatFall,
      hasBravery: pc.className.toLowerCase() === 'fighter' ? pc.level >= 3 : pc.hasBravery,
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
      strMod: pc.attributes?.str ?? 0,
      dexMod: pc.attributes?.dex ?? 0,
      intMod: pc.attributes?.int ?? 0,
      chaMod: pc.attributes?.cha ?? 0,
      className: pc.className,
      subclass: pc.subclass,
      languages: pc.languages,
      championCause: /champion/i.test(pc.className) ? championCauseFrom(pc.subclass) ?? 'justice' : undefined,
      sneakAttackDice: pc.sneakAttackDice,
      sneakAttackDie: pc.sneakAttackDie,
      rangerEdge: pc.rangerEdge,
      devisedRoll: null,
      actionsRemaining: 3,
      reactionAvailable: true,
      attacksThisTurn: 0,
      conditions,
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
          ac: comp.kind === 'familiar' ? pc.ac : comp.ac,
          speedFt: comp.speedFt,
          perception: comp.kind === 'familiar' ? pc.level + (pc.attributes?.[pc.keyAbility] ?? 3) : comp.perception,
          initiative: combatants[combatants.length - 1].initiative,
          saves: comp.kind === 'familiar' ? { ...pc.saves } : { ...comp.saves },
          skills:
            comp.kind === 'familiar'
              ? {
                  ...comp.skills,
                  acrobatics: pc.level + (pc.attributes?.[pc.keyAbility] ?? 3),
                  stealth: pc.level + (pc.attributes?.[pc.keyAbility] ?? 3),
                }
              : { ...comp.skills },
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

  encounter.enemies.forEach((rawEnemy: EnemyStatblock, idx: number) => {
    if (rawEnemy.conditionalFlag) {
      const hasFlag = flagSet.has(rawEnemy.conditionalFlag);
      if (rawEnemy.spawnOnlyIfFlag && !hasFlag) return;
      if (!rawEnemy.spawnOnlyIfFlag && hasFlag) return;
    }

    const enemy = applySubtierTemplate(rawEnemy, subtierTemplate);
    const conditions: ConditionInstance[] = [];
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
      actionsRemaining: 3,
      reactionAvailable: true,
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

  const firstPrimary = combatants.findIndex((c) => !c.masterCombatantId && !c.defeated);
  if (firstPrimary >= 0) combatants[firstPrimary] = restoreTurnEconomy(combatants[firstPrimary]);
  return { combatants, explorationLogs, extraLightSources };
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
  type: 'stand' | 'escape' | 'regrip' | 'move' | 'strike' | 'reload' | 'ability' | 'end';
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
  if (enemy.actionsRemaining <= 0 || cannotAct(enemy)) return { type: 'end' };

  // Restrained creatures cannot attack or move — must Escape first!
  if (hasCondition(enemy, 'Restrained')) {
    return enemy.escapeLockedThisTurn ? { type: 'end' } : { type: 'escape' };
  }

  if (hasCondition(enemy, 'Prone') && !hasCondition(enemy, 'Grabbed') && !hasCondition(enemy, 'Immobilized')) {
    return { type: 'stand' };
  }

  // Disarmed enemy spends 1◆ Interact to regrip its weapon before swinging at -2!
  if (hasCondition(enemy, 'Disarmed') && enemy.actionsRemaining >= 1) {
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

  // Use special AoE / debuff ability if 2+ actions available and in range
  if (enemy.abilities && enemy.abilities.length > 0 && enemy.attacksThisTurn === 0) {
    for (let i = 0; i < enemy.abilities.length; i++) {
      const ab = enemy.abilities[i];
      if (typeof ab.actions === 'number' && ab.actions <= enemy.actionsRemaining) {
        if (ab.type === 'aoe' && distToNearest <= (ab.rangeFt ?? 25)) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
        if (ab.type === 'debuff' && distToNearest <= (ab.rangeFt ?? 30) && !hasCondition(nearestPc, 'Frightened')) {
          return { type: 'ability', abilityIndex: i, targetId: nearestPc.id };
        }
      }
    }
  }

  const meleeWeapon = enemy.weapons.find((w) => !w.isRanged);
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
  if (meleeWeapon) {
    const inReach = sortedByDist.filter(
      (pc) =>
        getPf2eDistanceFt3D(enemy.x, enemy.y, enemy.zFt, pc.x, pc.y, pc.zFt) <= meleeWeapon.reachFt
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
