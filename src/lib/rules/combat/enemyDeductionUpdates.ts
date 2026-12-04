import type { Combatant, DegreeOfSuccess, SaveKey } from '../../../types/pf2e';
import { getEnemyKnowledge, formatNumericBound, deduceBaseTargetFromRoll, mergeBound, updateCombatantsWithEnemyIntel, dcBoundToModBound } from './enemyDeduction';

/** Record public outcomes without disclosing hidden statistics. */
export function createEnemyDeductionActions(setCombatants: (update: (prev: Combatant[]) => Combatant[]) => void) {
  /**
   * Mathematically tightens an enemy's deduced Base AC / Save / Perception bounds
   * from public combat roll outcomes without ever revealing un-deduced values.
   */
  const recordEnemyAcDeduction = (
    target: Combatant,
    nat: number,
    total: number,
    degree: DegreeOfSuccess,
    effAc: number
  ): string => {
    if (target.side !== 'enemy') return '';
    const prevBound = getEnemyKnowledge(target).baseAc;
    const prevStr = formatNumericBound(prevBound, false);
    const incoming = deduceBaseTargetFromRoll(nat, total, degree, effAc - target.ac);
    const merged = mergeBound(prevBound, incoming);
    const nextStr = formatNumericBound(merged, false);

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, (intel) => ({
        ...intel,
        baseAc: mergeBound(intel.baseAc, incoming),
      }))
    );

    if (nextStr !== '?' && nextStr !== prevStr) {
      return merged.exact !== undefined
        ? ` (Deduced Base AC ${merged.exact})`
        : ` (Base AC narrowed to ${nextStr})`;
    }
    return '';
  };

  const recordEnemySaveOrPercDeduction = (
    target: Combatant,
    stat: SaveKey | 'perception',
    nat: number,
    total: number,
    degree: DegreeOfSuccess,
    effDc: number
  ): string => {
    if (target.side !== 'enemy') return '';
    const baseDc = 10 + (stat === 'perception' ? target.perception : target.saves[stat]);
    const dcIncoming = deduceBaseTargetFromRoll(nat, total, degree, effDc - baseDc);
    const modIncoming = dcBoundToModBound(dcIncoming);
    const prevIntel = getEnemyKnowledge(target);
    const prevBound = stat === 'perception' ? prevIntel.perception : prevIntel.saves[stat];
    const prevStr = formatNumericBound(prevBound, true);
    const merged = mergeBound(prevBound, modIncoming);
    const nextStr = formatNumericBound(merged, true);

    setCombatants((prev) =>
      updateCombatantsWithEnemyIntel(prev, target.id, (intel) =>
        stat === 'perception'
          ? { ...intel, perception: mergeBound(intel.perception, modIncoming) }
          : {
              ...intel,
              saves: {
                ...intel.saves,
                [stat]: mergeBound(intel.saves[stat], modIncoming),
              },
            }
      )
    );

    const label = stat === 'perception' ? 'Perception' : stat.charAt(0).toUpperCase() + stat.slice(1);
    if (nextStr !== '?' && nextStr !== prevStr) {
      return ` (${label} narrowed to ${nextStr})`;
    }
    return '';
  };
  return { recordEnemyAcDeduction, recordEnemySaveOrPercDeduction };
}
