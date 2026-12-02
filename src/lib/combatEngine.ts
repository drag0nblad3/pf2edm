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
import { applySubtierTemplate, computeMAP, rollD20 } from './pf2eRules';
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

export function getConditionValue(c: Combatant, name: ConditionName): number {
  const found = c.conditions.find((cond) => cond.name === name);
  return found?.value ?? (found ? 1 : 0);
}

export function addOrUpdateCondition(
  conditions: ConditionInstance[],
  incoming: ConditionInstance,
  hasBravery = false
): ConditionInstance[] {
  let effectiveValue = incoming.value;
  if (incoming.name === 'Frightened' && hasBravery && typeof effectiveValue === 'number') {
    effectiveValue = Math.max(0, effectiveValue - 1);
    if (effectiveValue === 0) return conditions;
  }

  const next = conditions.filter((c) => c.name !== incoming.name);
  const existing = conditions.find((c) => c.name === incoming.name);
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
 * Resolves PF2e Vision + Target Lighting + Concealed/Hidden conditions into exact flat check DC.
 */
export function getTargetVisibilityState(
  attacker: Combatant,
  target: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  lightSources: MapLightSource[],
  darknessZones: DarknessZone[]
): { state: 'observed' | 'concealed' | 'hidden'; flatCheckDC: 0 | 5 | 11; reason?: string } {
  if (hasCondition(target, 'Hidden')) {
    return { state: 'hidden', flatCheckDC: 11, reason: 'Target is Hidden (DC 11 flat check)' };
  }
  if (hasCondition(target, 'Concealed')) {
    return { state: 'concealed', flatCheckDC: 5, reason: 'Target is Concealed (DC 5 flat check)' };
  }

  const sqLight = computeSquareLightLevel(
    target.x,
    target.y,
    encounter,
    tileMap,
    lightSources,
    darknessZones
  );

  if (sqLight === 'dark') {
    if (attacker.vision === 'darkvision') {
      return { state: 'observed', flatCheckDC: 0 };
    }
    return {
      state: 'hidden',
      flatCheckDC: 11,
      reason: `Target is in Darkness (${attacker.vision} vision → Hidden, DC 11 flat check)`,
    };
  }

  if (sqLight === 'dim') {
    if (attacker.vision === 'normal') {
      return {
        state: 'concealed',
        flatCheckDC: 5,
        reason: 'Target is in Dim Light (Normal vision → Concealed, DC 5 flat check)',
      };
    }
    return { state: 'observed', flatCheckDC: 0 };
  }

  return { state: 'observed', flatCheckDC: 0 };
}

/**
 * PF2e Flanking: Opposite sides / reach flanking + Rogue Gang Up support!
 */
export function isFlankedBy(
  target: Combatant,
  attacker: Combatant,
  allCombatants: Combatant[]
): boolean {
  // Tiny creatures (such as Familiars) do not provide melee flanking per PF2e RAW!
  if (attacker.size === 'Tiny') return false;

  const allies = allCombatants.filter(
    (c) =>
      c.side === attacker.side &&
      c.id !== attacker.id &&
      !c.defeated &&
      c.size !== 'Tiny' &&
      !hasCondition(c, 'Dying') &&
      !hasCondition(c, 'Prone')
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

export function getEffectiveAC(
  target: Combatant,
  attacker: Combatant | null,
  allCombatants: Combatant[],
  tileMap: Map<string, GridTile>
): { ac: number; isOffGuard: boolean; coverBonus: number; breakdown: string[] } {
  let ac = target.ac;
  const breakdown: string[] = [`Base ${target.ac}`];

  const frightened = getConditionValue(target, 'Frightened');
  const sickened = getConditionValue(target, 'Sickened');
  const clumsy = getConditionValue(target, 'Clumsy');
  const statusPen = Math.max(frightened, sickened);
  if (statusPen > 0) {
    ac -= statusPen;
    breakdown.push(`-${statusPen} Status`);
  }
  if (clumsy > 0) {
    ac -= clumsy;
    breakdown.push(`-${clumsy} Clumsy`);
  }

  const flanked = attacker ? isFlankedBy(target, attacker, allCombatants) : false;
  const isOffGuard =
    flanked ||
    hasCondition(target, 'Off-Guard') ||
    hasCondition(target, 'Prone') ||
    hasCondition(target, 'Grabbed') ||
    hasCondition(target, 'Restrained');

  if (isOffGuard) {
    ac -= 2;
    breakdown.push(flanked ? '-2 Off-Guard (Flanked)' : '-2 Off-Guard');
  }

  let circBonus = 0;
  if (hasCondition(target, 'Shield Raised')) {
    circBonus = Math.max(circBonus, target.shield?.acBonus ?? 1);
  }
  if (hasCondition(target, 'Taking Cover')) {
    circBonus = Math.max(circBonus, 4);
  }

  let coverBonus = 0;
  if (attacker) {
    const los = checkLineAndCover(attacker.x, attacker.y, target.x, target.y, tileMap);
    coverBonus = los.coverBonus;
    if (coverBonus > 0) {
      circBonus = Math.max(circBonus, coverBonus);
    }
  }
  if (circBonus > 0) {
    ac += circBonus;
    breakdown.push(`+${circBonus} Circ`);
  }

  return { ac, isOffGuard, coverBonus, breakdown };
}

export function getEffectiveAttackBonus(
  attacker: Combatant,
  weapon: WeaponAttack,
  target: Combatant | null,
  overrideAttacksThisTurn?: number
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

  const frightened = getConditionValue(attacker, 'Frightened');
  const sickened = getConditionValue(attacker, 'Sickened');
  const enfeebled = weapon.isRanged ? 0 : getConditionValue(attacker, 'Enfeebled');
  const statusPen = Math.max(frightened, sickened, enfeebled);
  if (statusPen > 0) {
    bonus -= statusPen;
    breakdown.push(`-${statusPen} Status`);
  }

  if (hasCondition(attacker, 'Prone')) {
    bonus -= 2;
    breakdown.push('-2 Prone');
  }

  if (hasCondition(attacker, 'Disarmed') && !weapon.traits.some((t) => t.toLowerCase().includes('unarmed'))) {
    bonus -= 2;
    breakdown.push('-2 Disarmed');
  }

  if (hasCondition(attacker, 'Blessed') || hasCondition(attacker, 'Courageous')) {
    bonus += 1;
    breakdown.push('+1 Status');
  }

  if (hasCondition(attacker, 'Aided')) {
    const aidVal = Math.max(1, getConditionValue(attacker, 'Aided') || attacker.aidBonus || 1);
    bonus += aidVal;
    breakdown.push(`+${aidVal} Aided`);
  }

  // Range increment penalty for ranged weapons
  if (weapon.isRanged && weapon.rangeIncrementFt && target) {
    const dist = getPf2eDistanceFt3D(attacker.x, attacker.y, attacker.zFt, target.x, target.y, target.zFt);
    const increments = Math.max(0, Math.ceil(dist / weapon.rangeIncrementFt) - 1);
    if (increments > 0) {
      const rangePen = increments * 2;
      bonus -= rangePen;
      breakdown.push(`-${rangePen} Range`);
    }
  }

  return { bonus, mapPenalty, breakdown };
}

export function getEffectiveSave(c: Combatant, save: 'fortitude' | 'reflex' | 'will'): number {
  let val = c.saves[save];
  const pen = Math.max(getConditionValue(c, 'Frightened'), getConditionValue(c, 'Sickened'));
  val -= pen;
  if (save === 'reflex') val -= getConditionValue(c, 'Clumsy');
  if (save === 'will' && c.hasBravery) val += 1;
  return val;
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
export function computeReachableCells(
  actor: Combatant,
  encounter: CombatEncounterData,
  tileMap: Map<string, GridTile>,
  allCombatants: Combatant[],
  mode: 'stride' | 'step' | 'tumble' | 'climb' | 'fly' = 'stride',
  customSpeedFt?: number
): Map<string, { cost: number; passedEnemyId?: string; dropFt?: number }> {
  // PF2e RAW: Immobilized, Grabbed, and Restrained prevent Move actions until you Escape!
  if (
    hasCondition(actor, 'Immobilized') ||
    hasCondition(actor, 'Grabbed') ||
    hasCondition(actor, 'Restrained')
  ) {
    return new Map();
  }

  const isFlying = mode === 'fly' || hasCondition(actor, 'Flying');
  const maxCost =
    mode === 'step'
      ? 5
      : mode === 'climb'
      ? Math.max(5, Math.floor(actor.speedFt / 2 / 5) * 5)
      : customSpeedFt ?? actor.speedFt;

  const occupiedByEnemy = new Map<string, string>();
  const occupiedByAlly = new Set<string>();

  for (const c of allCombatants) {
    if (c.id === actor.id || c.defeated) continue;
    const k = tileKey(c.x, c.y);
    if (c.side !== actor.side) {
      occupiedByEnemy.set(k, c.id);
    } else {
      occupiedByAlly.add(k);
    }
  }

  const bestCost = new Map<string, number>();
  const passedEnemy = new Map<string, string | undefined>();
  const maxDropMap = new Map<string, number>();
  const startKey = tileKey(actor.x, actor.y);
  bestCost.set(startKey, 0);

  const queue: Array<{ x: number; y: number; cost: number; diagCount: number; enemyPassed?: string }> = [
    { x: actor.x, y: actor.y, cost: 0, diagCount: 0 },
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
      if (mode === 'step' && deltaZ > 0) continue; // Cannot Step up an elevation ledge!

      const isDiag = dx !== 0 && dy !== 0;
      const nextDiagCount = isDiag ? curr.diagCount + 1 : curr.diagCount;
      let moveCost = isDiag && nextDiagCount % 2 === 0 ? 10 : 5;

      if (!isFlying) {
        if (tile?.terrain === 'greater_difficult') {
          if (mode === 'step') continue;
          moveCost += 10;
        } else if (tile?.terrain === 'difficult' || tile?.terrain === 'water') {
          if (mode === 'step') continue;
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
        if (deltaZ <= -5 && !isFlying) {
          maxDropMap.set(nk, Math.abs(deltaZ));
        }
        queue.push({ x: nx, y: ny, cost: nextCost, diagCount: nextDiagCount, enemyPassed: carryEnemy });
      }
    }
  }

  // Cannot END movement on an occupied square or starting square
  const result = new Map<string, { cost: number; passedEnemyId?: string; dropFt?: number }>();
  for (const [k, cost] of bestCost.entries()) {
    if (k === startKey) continue;
    if (occupiedByAlly.has(k) || occupiedByEnemy.has(k)) continue;
    const ep = passedEnemy.get(k);
    if (mode === 'tumble' && !ep) continue; // Tumble Through highlights destinations that actually cross an enemy!
    result.set(k, { cost, passedEnemyId: ep, dropFt: maxDropMap.get(k) });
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
    .filter((p) => p.explorationActivity === 'Avoid Notice')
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
    const conditions: ConditionInstance[] = [];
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
        // Follow the Expert using Stealth: add level if untrained +2 circ bonus (or +1/+2 based on expert rank)
        const expertRank = avoidNoticeExpert.skills?.stealth?.profRank ?? 2;
        const followCirc = expertRank >= 4 ? 2 : 1;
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
        const totalCirc = Math.max(initCircBonus, 2);
        rolledInitTotal = rollD20() + pc.perception + totalCirc;
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Follow the Expert (+2 Circ Initiative)',
          detail: `${pc.name} follows the squad’s lead carefully (+${totalCirc} circumstance bonus to Initiative).`,
        });
      }
    } else {
      rolledInitTotal = rollD20() + initBaseMod + initCircBonus;
    }

    // Defend: start with Shield Raised (or Taking Cover if adjacent to cover without shield)
    if (activity === 'Defend') {
      if (pc.shield) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1 });
        explorationLogs.push({
          actorName: pc.name,
          summary: `Exploration · Defend (${pc.shield.name} Raised)`,
          detail: `${pc.name} enters combat with ${pc.shield.name} already raised (+${pc.shield.acBonus} circ AC; Shield Block ready).`,
        });
      } else {
        conditions.push({ name: 'Taking Cover', durationRounds: 1 });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Defend (Braced Defensive Stance)',
          detail: `${pc.name} enters combat braced defensively behind cover (+4 circ AC until first move).`,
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
        allKnownSpells.some((s) => s.name.toLowerCase().includes(key));

      if (hasSpell('courageous anthem') || hasSpell('inspire courage')) {
        repeatSpellPartyBuffs.push({ name: 'Courageous', casterName: pc.name });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Courageous Anthem)',
          detail: `${pc.name} sustains Courageous Anthem entering battle — all allies start Round 1 with +1 status to attacks & damage.`,
        });
      } else if (hasSpell('shield')) {
        conditions.push({ name: 'Shield Raised', durationRounds: 1 });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Shield Ward)',
          detail: `${pc.name} continuously weaves the Shield cantrip (+1 circumstance AC at combat start).`,
        });
      } else if (hasSpell('bless') || hasSpell('guidance')) {
        repeatSpellPartyBuffs.push({ name: 'Blessed', casterName: pc.name });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Blessing Ward)',
          detail: `${pc.name} enters combat chanting a divine ward — allies begin Round 1 Blessed (+1 status to attacks).`,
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
          summary: 'Exploration · Repeat a Spell (Light Orb Active)',
          detail: `${pc.name} maintains an active Light cantrip (20-ft bright / 40-ft dim illumination).`,
        });
      } else {
        conditions.push({ name: 'Shield Raised', durationRounds: 1 });
        explorationLogs.push({
          actorName: pc.name,
          summary: 'Exploration · Repeat a Spell (Arcane Ward)',
          detail: `${pc.name} sustains a minor protective cantrip entering combat (+1 circ AC).`,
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
      feats: [...pc.feats],
      consumables: pc.consumables.map((c) => ({ ...c })),
      hasReactiveStrike: pc.hasReactiveStrike,
      hasShieldBlock: pc.hasShieldBlock,
      hasNimbleDodge: pc.hasNimbleDodge,
      hasChampionsReaction: pc.hasChampionsReaction,
      hasBattleMedicine: pc.hasBattleMedicine,
      hasGangUp: pc.hasGangUp,
      hasCatFall: pc.hasCatFall,
      hasBravery: pc.hasBravery,
      battleMedicineUsedOn: [],
      demoralizedTargetIds: [],
      sneakAttackDice: pc.sneakAttackDice,
      sneakAttackDie: pc.sneakAttackDie,
      rangerEdge: pc.rangerEdge,
      devisedRoll: null,
      actionsRemaining: 3,
      reactionAvailable: true,
      attacksThisTurn: 0,
      conditions,
      heroPoints: Math.max(1, pc.heroPoints),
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
          ac: comp.ac,
          speedFt: comp.speedFt,
          perception: comp.perception,
          initiative: combatants[combatants.length - 1].initiative,
          saves: { ...comp.saves },
          skills: { ...comp.skills },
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
      initiative: rollD20() + enemy.perception,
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

  // 1. Avoid Notice (and Follow the Expert Stealth): compare Stealth initiative vs Enemy Perception DC!
  for (const entry of avoidNoticeRolls) {
    if (entry.stealthTotal >= highestEnemyPerceptionDc) {
      combatants = combatants.map((c) =>
        c.id === entry.combatantId
          ? { ...c, conditions: addOrUpdateCondition(c.conditions, { name: 'Hidden', durationRounds: 2 }) }
          : c
      );
      explorationLogs.push({
        actorName: entry.pcName,
        summary: 'Exploration · Avoid Notice (Starts Hidden!)',
        detail: `${entry.pcName} rolled Stealth ${entry.stealthTotal} vs Perception DC ${highestEnemyPerceptionDc} — starts Round 1 Hidden (foes are Off-Guard to first Strike; DC 11 flat check to target).`,
      });
    } else {
      explorationLogs.push({
        actorName: entry.pcName,
        summary: 'Exploration · Avoid Notice (Spotted)',
        detail: `${entry.pcName} used Stealth for Initiative (${entry.stealthTotal}), but alert foes spotted them before Round 1.`,
      });
    }
  }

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
    const hiddenEnemies = combatants.filter((c) => c.side === 'enemy' && hasCondition(c, 'Hidden'));
    if (hiddenEnemies.length > 0) {
      combatants = combatants.map((c) =>
        c.side === 'enemy' && hasCondition(c, 'Hidden')
          ? { ...c, conditions: removeCondition(c.conditions, 'Hidden') }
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
  if (enemy.actionsRemaining <= 0 || enemy.defeated) return { type: 'end' };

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
