import type { Combatant, DegreeOfSuccess, EnemyKnowledge, NumericBound, SaveKey } from '../../../types/pf2e';
import { formatMod } from '../../pf2eRules';

export function createInitialEnemyKnowledge(): EnemyKnowledge {
  return {
    baseAc: {},
    saves: { fortitude: {}, reflex: {}, will: {} },
    perception: {},
    damageTaken: 0,
    maxHp: {},
    observedWeapons: [],
    observedAbilities: [],
    knownWeaknesses: [],
    knownResistances: [],
    knownImmunities: [],
    rkStage: 0,
    rkFailedPcIds: [],
    rkSecretFailedPcIds: [],
    rkAskedQuestions: [],
    recalledFacts: [],
  };
}

export function getEnemyKnowledge(c: Combatant): EnemyKnowledge {
  return c.intel ?? createInitialEnemyKnowledge();
}

export function getEnemyTypeKey(c: Combatant): string {
  if (c.sourceEnemyId) return c.sourceEnemyId;
  return c.name.replace(/\s+#?\d+$/, '').trim().toLowerCase();
}

// ==================== Numeric Bound Deduction Math ====================

export function mergeBound(prev: NumericBound, incoming: NumericBound): NumericBound {
  if (prev.exact !== undefined) return { ...prev };
  if (incoming.exact !== undefined) {
    return { min: incoming.exact, max: incoming.exact, exact: incoming.exact };
  }
  const min =
    prev.min !== undefined && incoming.min !== undefined
      ? Math.max(prev.min, incoming.min)
      : prev.min ?? incoming.min;
  const max =
    prev.max !== undefined && incoming.max !== undefined
      ? Math.min(prev.max, incoming.max)
      : prev.max ?? incoming.max;

  // Guard against contradictory bounds (e.g. if GM adjudicated stats mid-fight)
  if (min !== undefined && max !== undefined && min > max) {
    return incoming;
  }
  if (min !== undefined && max !== undefined && min === max) {
    return { min, max, exact: min };
  }
  return { min, max };
}

/**
 * Given a public d20 attack/skill roll against an enemy's hidden DC (e.g. effective AC or 10 + effective Save),
 * returns the exact mathematical interval for the enemy's BASE stat (after subtracting known public modifiers
 * like Off-Guard -2, Frightened -1, Cover +2, etc.).
 */
export function deduceBaseTargetFromRoll(
  naturalRoll: number,
  total: number,
  degree: DegreeOfSuccess,
  publicModifierDelta = 0
): NumericBound {
  let effMin: number | undefined;
  let effMax: number | undefined;

  if (naturalRoll === 20) {
    // Nat 20 shifts raw degree UP by 1
    if (degree === 'criticalSuccess') {
      // Raw was success or critSuccess => total >= effDC
      effMax = total;
    } else if (degree === 'success') {
      // Raw was failure => effDC - 9 <= total <= effDC - 1 => total + 1 <= effDC <= total + 9
      effMin = total + 1;
      effMax = total + 9;
    } else {
      // Raw was critFailure => total <= effDC - 10 => effDC >= total + 10
      effMin = total + 10;
    }
  } else if (naturalRoll === 1) {
    // Nat 1 shifts raw degree DOWN by 1
    if (degree === 'success') {
      // Raw was critSuccess => effDC <= total - 10
      effMax = total - 10;
    } else if (degree === 'failure') {
      // Raw was success => total - 9 <= effDC <= total
      effMin = total - 9;
      effMax = total;
    } else {
      // Raw was failure or critFailure => effDC >= total + 1
      effMin = total + 1;
    }
  } else {
    if (degree === 'criticalSuccess') {
      effMax = total - 10;
    } else if (degree === 'success') {
      effMin = total - 9;
      effMax = total;
    } else if (degree === 'failure') {
      effMin = total + 1;
      effMax = total + 9;
    } else {
      effMin = total + 10;
    }
  }

  return {
    min: effMin !== undefined ? effMin - publicModifierDelta : undefined,
    max: effMax !== undefined ? effMax - publicModifierDelta : undefined,
  };
}

/**
 * Converts a deduced DC bound (e.g., Reflex DC = 10 + Reflex mod) into a Save/Perception modifier bound.
 */
export function dcBoundToModBound(dcBound: NumericBound): NumericBound {
  return {
    min: dcBound.min !== undefined ? dcBound.min - 10 : undefined,
    max: dcBound.max !== undefined ? dcBound.max - 10 : undefined,
    exact: dcBound.exact !== undefined ? dcBound.exact - 10 : undefined,
  };
}

/**
 * When an enemy rolls a hidden saving throw against a PC's public Spell/Class DC,
 * only extreme results mathematically bound the enemy's save modifier without revealing their d20!
 * - Critical Success requires at least raw Success on a nat 20 => 20 + effSave >= dc => effSave >= dc - 20
 * - Critical Failure requires at least raw Failure on a nat 1 => 1 + effSave <= dc - 1 => effSave <= dc - 2
 */
export function deduceSaveModFromHiddenSave(
  spellDC: number,
  degree: DegreeOfSuccess,
  publicSavePenaltyDelta = 0
): NumericBound {
  if (degree === 'criticalSuccess') {
    return { min: spellDC - 20 - publicSavePenaltyDelta };
  }
  if (degree === 'criticalFailure') {
    return { max: spellDC - 2 - publicSavePenaltyDelta };
  }
  return {};
}

// ==================== Formatting Helpers (Zero-Leak Display) ====================

export function formatNumericBound(bound: NumericBound | undefined, asModifier = false): string {
  if (!bound) return '?';
  const fmt = (n: number) => (asModifier ? formatMod(n) : `${n}`);
  if (bound.exact !== undefined) return fmt(bound.exact);
  if (bound.min !== undefined && bound.max !== undefined) {
    if (bound.min === bound.max) return fmt(bound.min);
    return `${fmt(bound.min)}–${fmt(bound.max)}`;
  }
  if (bound.min !== undefined) return `≥${fmt(bound.min)}`;
  if (bound.max !== undefined) return `≤${fmt(bound.max)}`;
  return '?';
}

export function formatEnemyAcLabel(c: Combatant, effectiveDelta = 0): string {
  const intel = getEnemyKnowledge(c);
  const b = intel.baseAc;
  if (b.exact !== undefined) {
    const eff = b.exact + effectiveDelta;
    return effectiveDelta !== 0 ? `${eff} (Base ${b.exact})` : `${b.exact}`;
  }
  if (b.min !== undefined || b.max !== undefined) {
    const shifted: NumericBound = {
      min: b.min !== undefined ? b.min + effectiveDelta : undefined,
      max: b.max !== undefined ? b.max + effectiveDelta : undefined,
    };
    const rangeStr = formatNumericBound(shifted, false);
    return effectiveDelta !== 0 ? `${rangeStr} eff` : rangeStr;
  }
  return '?';
}

export interface WoundStatusInfo {
  label: string;
  shortLabel: string;
  tone: 'full' | 'light' | 'wounded' | 'bloodied' | 'critical' | 'defeated';
  /** Quantized bar percentage (0/20/45/70/100) so max HP cannot be pixel-measured */
  barPct: number;
}

export function getEnemyWoundStatus(c: Combatant): WoundStatusInfo {
  if (c.defeated || c.currentHp <= 0) {
    return { label: 'Defeated', shortLabel: 'Down', tone: 'defeated', barPct: 0 };
  }
  const ratio = c.currentHp / Math.max(1, c.maxHp);
  if (ratio >= 1) {
    return { label: 'Unharmed', shortLabel: 'Full', tone: 'full', barPct: 100 };
  }
  if (ratio > 0.75) {
    return { label: 'Scratched', shortLabel: 'Hurt', tone: 'light', barPct: 80 };
  }
  if (ratio > 0.5) {
    return { label: 'Wounded', shortLabel: 'Wound', tone: 'wounded', barPct: 58 };
  }
  if (ratio > 0.25) {
    return { label: 'Bloodied', shortLabel: 'Blood', tone: 'bloodied', barPct: 36 };
  }
  return { label: 'Near Death', shortLabel: 'Crit', tone: 'critical', barPct: 16 };
}

export function formatEnemyHpStatus(c: Combatant): string {
  const intel = getEnemyKnowledge(c);
  const wound = getEnemyWoundStatus(c);
  if (c.defeated) {
    return intel.damageTaken > 0 ? `Defeated (${intel.damageTaken} dmg)` : 'Defeated';
  }
  if (intel.damageTaken > 0) {
    return `${wound.label} · ${intel.damageTaken} dmg`;
  }
  return wound.label;
}

// ==================== Syncing Shared Knowledge Across Same Creature Type ====================

/**
 * Updates statblock-level knowledge on the target AND any identical monster type on the board
 * (e.g., two Aspis Bronze Enforcers share AC/Save/RK deductions, while keeping individual damageTaken separate!).
 */
export function updateCombatantsWithEnemyIntel(
  combatants: Combatant[],
  targetId: string,
  statblockUpdater: (intel: EnemyKnowledge) => EnemyKnowledge,
  individualUpdater?: (intel: EnemyKnowledge) => EnemyKnowledge
): Combatant[] {
  const target = combatants.find((c) => c.id === targetId);
  if (!target || target.side !== 'enemy') return combatants;
  const typeKey = getEnemyTypeKey(target);

  return combatants.map((c) => {
    if (c.side !== 'enemy') return c;
    const isExactTarget = c.id === targetId;
    const isSameType = getEnemyTypeKey(c) === typeKey;
    if (!isExactTarget && !isSameType) return c;

    let nextIntel = getEnemyKnowledge(c);
    if (isSameType) {
      nextIntel = statblockUpdater(nextIntel);
    }
    if (isExactTarget && individualUpdater) {
      nextIntel = individualUpdater(nextIntel);
    }
    return {
      ...c,
      intel: nextIntel,
      recalledIntel: nextIntel.recalledFacts.map((f) => `${f.questionLabel}: ${f.text}`),
    };
  });
}
