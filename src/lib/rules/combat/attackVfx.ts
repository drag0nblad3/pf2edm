import type { DegreeOfSuccess } from '../../../types/pf2e';
import { footprintWidth } from './gridGeometry';

export type VfxDamageType =
  | 'slashing'
  | 'piercing'
  | 'bludgeoning'
  | 'fire'
  | 'cold'
  | 'electricity'
  | 'acid'
  | 'poison'
  | 'sonic'
  | 'force'
  | 'mental'
  | 'vitality'
  | 'void'
  | 'spirit'
  | 'bleed';

export interface AttackVfxCell {
  x: number;
  y: number;
  delayMs: number;
  /** Optional creature footprint span in squares (used to size the subtle highlight while keeping one centered icon). */
  spanSquares?: number;
}

export interface DefenseOverlayItem {
  kind: 'weakness' | 'resistance' | 'immunity';
  label: string;
  value?: number;
}

export interface SaveOverlayMeta {
  degree: DegreeOfSuccess;
  shortLabel: string;
  color: string;
  bg: string;
  text: string;
}

export type WavePropagationMode = 'center' | 'end' | 'simultaneous';

export function normalizeDamageType(raw?: string): VfxDamageType {
  const dt = (raw ?? '').trim().toLowerCase();
  if (!dt) return 'slashing';
  if (dt.includes('bleed')) return 'bleed';
  if (dt.includes('fire') || dt.includes('flame') || dt.includes('burn')) return 'fire';
  if (dt.includes('cold') || dt.includes('ice') || dt.includes('frost')) return 'cold';
  if (dt.includes('electr') || dt.includes('lightning') || dt.includes('shock')) return 'electricity';
  if (dt.includes('acid') || dt.includes('corros')) return 'acid';
  if (dt.includes('poison') || dt.includes('venom') || dt.includes('toxic')) return 'poison';
  if (dt.includes('sonic') || dt.includes('thunder') || dt.includes('sound')) return 'sonic';
  if (dt.includes('force') || dt.includes('arcane')) return 'force';
  if (dt.includes('mental') || dt.includes('psychic')) return 'mental';
  if (dt.includes('vitality') || dt.includes('positive') || dt.includes('radiant')) return 'vitality';
  if (dt.includes('void') || dt.includes('negative') || dt.includes('necrot')) return 'void';
  if (dt.includes('spirit') || dt.includes('holy') || dt.includes('unholy')) return 'spirit';
  if (dt.includes('pierc')) return 'piercing';
  if (dt.includes('bludg') || dt.includes('crush') || dt.includes('impact')) return 'bludgeoning';
  if (dt.includes('slash')) return 'slashing';
  return 'slashing';
}

/** Picks the main damage type from rolled damage packets (highest total damage), falling back to primaryType. */
export function resolveMainDamageType(
  primaryType?: string,
  packets?: ReadonlyArray<{ type: string; amount: number }>
): VfxDamageType {
  const fallback = normalizeDamageType(primaryType);
  if (!packets || packets.length === 0) return fallback;

  const totals = new Map<VfxDamageType, number>();
  for (const packet of packets) {
    if (!Number.isFinite(packet.amount) || packet.amount <= 0) continue;
    const norm = normalizeDamageType(packet.type);
    totals.set(norm, (totals.get(norm) ?? 0) + packet.amount);
  }
  if (totals.size === 0) return fallback;

  let bestType: VfxDamageType = fallback;
  let bestAmount = -1;
  for (const [type, amount] of totals.entries()) {
    if (amount > bestAmount || (amount === bestAmount && type === fallback)) {
      bestType = type;
      bestAmount = amount;
    }
  }
  return bestType;
}

/** Parses `"x,y"` tile keys into deduplicated grid coordinates. */
export function cellsFromKeys(keys: Iterable<string>): Array<{ x: number; y: number }> {
  const seen = new Set<string>();
  const out: Array<{ x: number; y: number }> = [];
  for (const key of keys) {
    if (seen.has(key)) continue;
    const parts = key.split(',');
    if (parts.length !== 2) continue;
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    seen.add(key);
    out.push({ x, y });
  }
  return out;
}

/** Returns a single centered anchor for a targeted creature regardless of size (Medium, Large, Huge, Gargantuan). */
export function cellsForCombatant(
  unit: { x: number; y: number; size?: string; spaceSquares?: number }
): AttackVfxCell[] {
  const span = footprintWidth(unit);
  const center = footprintCenter(unit);
  return [
    {
      x: center.x,
      y: center.y,
      delayMs: 0,
      ...(span > 1 ? { spanSquares: span } : {}),
    },
  ];
}

/** Builds compact weakness/resistance/immunity overlay badges from resolved damage mitigation. */
export function buildDefenseOverlayItems(mitigation?: {
  weaknesses: ReadonlyArray<{ type: string; value: number }>;
  resistances: ReadonlyArray<{ type: string; value: number }>;
  immunities: ReadonlyArray<string>;
}): DefenseOverlayItem[] {
  if (!mitigation) return [];
  const items: DefenseOverlayItem[] = [];
  if (mitigation.immunities.length > 0) {
    items.push({ kind: 'immunity', label: 'IMMUNE' });
  }
  if (mitigation.weaknesses.length > 0) {
    const totalWeak = mitigation.weaknesses.reduce((sum, w) => sum + w.value, 0);
    items.push({
      kind: 'weakness',
      label: totalWeak > 0 ? `WEAK +${totalWeak}` : 'WEAK',
      value: totalWeak,
    });
  }
  if (mitigation.resistances.length > 0) {
    const totalResist = mitigation.resistances.reduce((sum, r) => sum + r.value, 0);
    items.push({
      kind: 'resistance',
      label: totalResist > 0 ? `RESIST -${totalResist}` : 'RESIST',
      value: totalResist,
    });
  }
  return items;
}

/** Compact JSON-safe event payload fields for triggered weakness, resistance, and immunity overlays. */
export function mitigationEventFields(mitigation?: {
  weaknesses: ReadonlyArray<{ type: string; value: number }>;
  resistances: ReadonlyArray<{ type: string; value: number }>;
  immunities: ReadonlyArray<string>;
}): Record<string, number | string[]> {
  if (!mitigation) return {};
  const out: Record<string, number | string[]> = {};
  if (mitigation.immunities.length > 0) {
    out.immunities = [...mitigation.immunities];
  }
  if (mitigation.weaknesses.length > 0) {
    out.weaknessTotal = mitigation.weaknesses.reduce((sum, w) => sum + w.value, 0);
  }
  if (mitigation.resistances.length > 0) {
    out.resistanceTotal = mitigation.resistances.reduce((sum, r) => sum + r.value, 0);
  }
  return out;
}

/** Rebuilds defense overlay badges from a pilot `damage.after` event payload. */
export function defenseOverlayItemsFromEventData(
  data?: Readonly<Record<string, unknown>>
): DefenseOverlayItem[] {
  if (!data) return [];
  const items: DefenseOverlayItem[] = [];
  if (Array.isArray(data.immunities) && data.immunities.length > 0) {
    items.push({ kind: 'immunity', label: 'IMMUNE' });
  }
  if (typeof data.weaknessTotal === 'number' && data.weaknessTotal >= 0) {
    items.push({
      kind: 'weakness',
      label: data.weaknessTotal > 0 ? `WEAK +${data.weaknessTotal}` : 'WEAK',
      value: data.weaknessTotal,
    });
  }
  if (typeof data.resistanceTotal === 'number' && data.resistanceTotal >= 0) {
    items.push({
      kind: 'resistance',
      label: data.resistanceTotal > 0 ? `RESIST -${data.resistanceTotal}` : 'RESIST',
      value: data.resistanceTotal,
    });
  }
  return items;
}

/** Returns visual styling and short label for a saving throw degree of success overlay. */
export function saveDegreeOverlayMeta(degree: DegreeOfSuccess): SaveOverlayMeta {
  switch (degree) {
    case 'criticalSuccess':
      return {
        degree,
        shortLabel: 'CRIT SAVE',
        color: '#34D399',
        bg: 'rgba(6, 36, 26, 0.92)',
        text: '#D1FAE5',
      };
    case 'success':
      return {
        degree,
        shortLabel: 'SAVED',
        color: '#38BDF8',
        bg: 'rgba(8, 30, 48, 0.92)',
        text: '#E0F2FE',
      };
    case 'failure':
      return {
        degree,
        shortLabel: 'FAILED',
        color: '#FB923C',
        bg: 'rgba(46, 22, 8, 0.92)',
        text: '#FFEDD5',
      };
    case 'criticalFailure':
      return {
        degree,
        shortLabel: 'CRIT FAIL',
        color: '#F87171',
        bg: 'rgba(54, 12, 16, 0.94)',
        text: '#FEE2E2',
      };
  }
}

/** Returns visual center coordinates for a combatant's footprint (useful for emanation wave origins and centered badges). */
export function footprintCenter(unit: { x: number; y: number; size?: string; spaceSquares?: number }): { x: number; y: number } {
  const span = footprintWidth(unit);
  return {
    x: unit.x + (span - 1) / 2,
    y: unit.y + (span - 1) / 2,
  };
}

/**
 * Schedules a wave of damage-type icons across affected grid squares:
 * - `'center'` (bursts, emanations): ripples radially outward from the center origin.
 * - `'end'` (cones, lines): ripples from the origin/caster end outward to the far end.
 * - `'simultaneous'`: pops in all affected squares at `0ms`.
 */
export function buildWaveCells(
  cells: ReadonlyArray<{ x: number; y: number }>,
  origin: { x: number; y: number },
  mode: WavePropagationMode,
  options?: { stepMs?: number; maxTotalDelayMs?: number }
): AttackVfxCell[] {
  const dedup = new Map<string, { x: number; y: number }>();
  for (const c of cells) {
    const key = `${c.x},${c.y}`;
    if (!dedup.has(key)) dedup.set(key, { x: c.x, y: c.y });
  }
  const unique = Array.from(dedup.values());
  if (unique.length === 0) return [];
  if (mode === 'simultaneous' || unique.length === 1) {
    return unique.map((c) => ({ x: c.x, y: c.y, delayMs: 0 }));
  }

  const stepMs = options?.stepMs ?? 56;
  const maxTotalDelayMs = options?.maxTotalDelayMs ?? 440;

  const withDist = unique.map((c) => ({
    ...c,
    dist: Math.hypot(c.x - origin.x, c.y - origin.y),
  }));
  const minDist = withDist.reduce((min, item) => Math.min(min, item.dist), Infinity);

  const rawDelays = withDist.map((item) => {
    const ring = Math.round((item.dist - minDist) * 2) / 2;
    return Math.max(0, Math.round(ring * stepMs));
  });
  const maxRaw = rawDelays.reduce((max, d) => Math.max(max, d), 0);
  const scale = maxRaw > maxTotalDelayMs && maxRaw > 0 ? maxTotalDelayMs / maxRaw : 1;

  return withDist
    .map((item, idx) => ({
      x: item.x,
      y: item.y,
      delayMs: Math.round(rawDelays[idx] * scale),
    }))
    .sort((a, b) => a.delayMs - b.delayMs || a.y - b.y || a.x - b.x);
}

export type AttackVfxTier = 1 | 2 | 3 | 4 | 5;

/** Counts total rolled dice in a PF2e formula string (e.g. "2d6+1d4+4" -> 3, "6d6" -> 6, "d8" -> 1). */
export function countFormulaDice(formula?: string): number {
  if (!formula) return 0;
  const matches = formula.toLowerCase().matchAll(/(\d*)d(\d+)/g);
  let total = 0;
  for (const match of matches) {
    const count = match[1] ? Number(match[1]) : 1;
    if (Number.isFinite(count) && count > 0) total += count;
  }
  return total;
}

/** Counts total immediate damage dice for a spell (ignoring persistent-only components). */
export function countSpellDice(
  spell: {
    damageFormula?: string;
    damageComponents?: ReadonlyArray<{ formula: string; category?: string }>;
  },
  multiplier = 1
): number {
  let base = 0;
  if (spell.damageComponents && spell.damageComponents.length > 0) {
    for (const comp of spell.damageComponents) {
      if (comp.category === 'persistent') continue;
      base += countFormulaDice(comp.formula);
    }
  } else {
    base = countFormulaDice(spell.damageFormula);
  }
  return Math.max(1, Math.round(Math.max(1, base) * Math.max(1, multiplier)));
}

/** Scales base rolled dice for critical hits (doubling base dice + adding crit-only fatal/deadly dice). */
export function effectiveVfxDiceCount(baseDice: number, isCrit = false, critExtraDice = 0): number {
  const normalized = Math.max(1, Math.round(baseDice));
  const extra = Math.max(0, Math.round(critExtraDice));
  return isCrit ? normalized * 2 + extra : normalized;
}

/**
 * Maps effective rolled damage dice to a 5-tier visual escalation:
 * - Tier 1 (1 die): compact icon
 * - Tier 2 (2-3 dice): solid medium icon
 * - Tier 3 (4-6 dice): large icon + impact flash & shock ring
 * - Tier 4 (7-11 dice): full-square icon + flash + tight impact shake
 * - Tier 5 (12+ dice): oversized spillover + starburst flare + double shock rings + heavy tremor shake
 */
export function resolveAttackVfxTier(diceCount?: number): AttackVfxTier {
  const n = Math.max(1, Math.round(diceCount ?? 1));
  if (n >= 12) return 5;
  if (n >= 7) return 4;
  if (n >= 4) return 3;
  if (n >= 2) return 2;
  return 1;
}

/** Convenience builder for AoE shapes: center-out for burst/emanation, origin-end-out for cone/line. */
export function buildAreaWaveCells(
  shape: 'burst' | 'emanation' | 'cone' | 'line',
  cellKeys: Iterable<string>,
  origin: { x: number; y: number },
  options?: { stepMs?: number; maxTotalDelayMs?: number }
): AttackVfxCell[] {
  const cells = cellsFromKeys(cellKeys);
  const mode: WavePropagationMode = shape === 'burst' || shape === 'emanation' ? 'center' : 'end';
  // PF2e bursts radiate from the aimed square's top-left grid intersection, so the 4 touching squares are equidistant from (origin.x - 0.5, origin.y - 0.5).
  const waveOrigin = shape === 'burst' ? { x: origin.x - 0.5, y: origin.y - 0.5 } : origin;
  return buildWaveCells(cells, waveOrigin, mode, options);
}

/** Computes total unmount duration so staggered AoE wave rings and high-tier shakes finish animating before removal. */
export function computeVfxDurationMs(
  affectedCells?: ReadonlyArray<{ delayMs?: number }>,
  baseDurationMs = 780,
  diceCount?: number
): number {
  const tier = diceCount !== undefined ? resolveAttackVfxTier(diceCount) : 1;
  const tierExtraMs = tier >= 5 ? 180 : tier >= 4 ? 90 : 0;
  if (!affectedCells || affectedCells.length === 0) return baseDurationMs + tierExtraMs;
  let maxDelay = 0;
  for (const c of affectedCells) {
    if (typeof c.delayMs === 'number' && c.delayMs > maxDelay) {
      maxDelay = c.delayMs;
    }
  }
  return baseDurationMs + tierExtraMs + maxDelay + (maxDelay > 0 ? 80 : 0);
}
