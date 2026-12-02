import type { DegreeOfSuccess } from '../../../types/pf2e';
import { evaluateDegreeOfSuccess, computeMAP } from '../../pf2eRules';
import { stackModifiers, type NumericModifier } from './modifiers';

const degrees: readonly DegreeOfSuccess[] = ['criticalFailure', 'failure', 'success', 'criticalSuccess'];
export type DieRoller = (sides: number) => number;
export function checkedDie(roll: DieRoller, sides: number): number {
  const value = roll(sides);
  if (!Number.isSafeInteger(value) || value < 1 || value > sides) throw new RangeError('Invalid die result');
  return value;
}
export interface DegreeAdjustment {
  source: string;
  from?: DegreeOfSuccess;
  shift: -1 | 1;
}
export interface CheckInput {
  baseModifier: number;
  dc: number;
  modifiers?: readonly NumericModifier[];
  /** Explicit preselected roll-twice effects only; conditional rerolls are events. */
  fortune?: string;
  misfortune?: string;
  /** Caller/GM supplies the order of applicable degree effects; not a stacking policy. */
  degreeAdjustments?: readonly DegreeAdjustment[];
}
export function resolveCheck(input: CheckInput, roll: DieRoller) {
  const modifiers = stackModifiers(input.modifiers ?? []);
  const mode = input.fortune && !input.misfortune ? 'higher' : input.misfortune && !input.fortune ? 'lower' : 'normal';
  const dice = [checkedDie(roll, 20)];
  if (mode !== 'normal') dice.push(checkedDie(roll, 20));
  const natural = mode === 'higher' ? Math.max(...dice) : Math.min(...dice);
  const modifier = input.baseModifier + modifiers.total;
  const total = natural + modifier;
  const initialDegree = evaluateDegreeOfSuccess(natural, total, input.dc);
  let degree = initialDegree;
  const adjustmentTrace = (input.degreeAdjustments ?? []).map(adjustment => {
    const before = degree;
    const applicable = adjustment.from === undefined || adjustment.from === before;
    if (applicable) degree = degrees[Math.max(0, Math.min(3, degrees.indexOf(degree) + adjustment.shift))];
    return { adjustment, before, after: degree, applicable };
  });
  return { dice, natural, modifier, total, dc: input.dc, initialDegree, degree, modifiers, adjustmentTrace,
    mode, fortuneCancelled: Boolean(input.fortune && input.misfortune) };
}
/** Flat checks have no modifiers and only success/failure; extreme DCs skip the die. */
export function resolveFlatCheck(dc: number, roll: DieRoller) {
  const natural = dc <= 1 || dc >= 21 ? null : checkedDie(roll, 20);
  return { dc, natural, success: dc <= 1 || (natural !== null && natural >= dc) };
}
export interface MAPInput {
  previousAttacks: number;
  onOwnTurn: boolean;
  agile: boolean;
  flurry?: 'none' | 'edge' | 'masterful';
}
/** Caller owns turn history, delayed MAP activities, and special exceptions.
 * Reuse legacy correct low-level values with a canonical trait flag, not substring parsing.
 */
export function multipleAttackPenalty(input: MAPInput): number {
  if (!input.onOwnTurn || input.previousAttacks <= 0) return 0;
  if (input.flurry === 'masterful') return input.previousAttacks === 1 ? (input.agile ? -1 : -2) : (input.agile ? -2 : -4);
  return computeMAP(input.previousAttacks, input.agile ? ['agile'] : [], input.flurry === 'edge');
}
