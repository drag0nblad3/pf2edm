import type { DegreeOfSuccess } from '../../../types/pf2e';
import { stackModifiers, type NumericModifier } from './modifiers';

const degrees: readonly DegreeOfSuccess[] = ['criticalFailure', 'failure', 'success', 'criticalSuccess'];
/** Shared degree thresholds; the legacy entry point delegates here as well. */
export function evaluateCheckDegree(natural: number, total: number, dc: number): DegreeOfSuccess {
  let step = total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
  if (natural === 20) step = Math.min(3, step + 1);
  else if (natural === 1) step = Math.max(0, step - 1);
  return degrees[step];
}
export type DieRoller = (sides: number) => number;
export function checkedDie(roll: DieRoller, sides: number): number {
  if (!Number.isSafeInteger(sides) || sides < 2) throw new RangeError('Invalid die size');
  const value = roll(sides);
  if (!Number.isSafeInteger(value) || value < 1 || value > sides) throw new RangeError('Invalid die result');
  return value;
}
/** Adapter for core RandomSource.next(): no global RNG or hidden consumption. */
export function dieRollerFromRandom(source: { next(): number }): DieRoller {
  return sides => {
    if (!Number.isSafeInteger(sides) || sides < 2) throw new RangeError('Invalid die size');
    const sample = source.next();
    if (!Number.isFinite(sample) || sample < 0 || sample >= 1) throw new RangeError('Invalid random sample');
    return Math.floor(sample * sides) + 1;
  };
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
/** The GM supplies effect order or removes opposing effects before invoking
 * this function (Player Core p401 Spring 2026 clarification). */
export function applyDegreeAdjustments(initialDegree: DegreeOfSuccess, adjustments: readonly DegreeAdjustment[] = []) {
  let degree = initialDegree;
  const adjustmentTrace = adjustments.map(adjustment => {
    if (adjustment.shift !== 1 && adjustment.shift !== -1) throw new RangeError('Invalid degree shift');
    const before = degree;
    const applicable = adjustment.from === undefined || adjustment.from === before;
    if (applicable) degree = degrees[Math.max(0, Math.min(3, degrees.indexOf(degree) + adjustment.shift))];
    return { adjustment, before, after: degree, applicable };
  });
  return { degree, adjustmentTrace };
}

function prepareCheck(input: CheckInput) {
  if (![input.baseModifier, input.dc].every(Number.isSafeInteger)) throw new RangeError('Invalid check input');
  const modifiers = stackModifiers(input.modifiers ?? []);
  const modifier = input.baseModifier + modifiers.total;
  const mode = input.fortune && !input.misfortune ? 'higher' : input.misfortune && !input.fortune ? 'lower' : 'normal';
  return { modifiers, modifier, mode, fortuneCancelled: Boolean(input.fortune && input.misfortune) };
}

function finishCheck(input: CheckInput, prepared: ReturnType<typeof prepareCheck>, natural: number) {
  const total = natural + prepared.modifier;
  const initialDegree = evaluateCheckDegree(natural, total, input.dc);
  return { ...prepared, natural, total, dc: input.dc, initialDegree,
    ...applyDegreeAdjustments(initialDegree, input.degreeAdjustments) };
}

export function resolveCheck(input: CheckInput, roll: DieRoller) {
  const prepared = prepareCheck(input);
  const dice = [checkedDie(roll, 20)];
  if (prepared.mode !== 'normal') dice.push(checkedDie(roll, 20));
  const natural = prepared.mode === 'higher' ? Math.max(...dice) : Math.min(...dice);
  return { dice, ...finishCheck(input, prepared, natural) };
}

/** Exact outcome distribution without dice consumption, useful for AI previews.
 * Applies the same ordered degree effects as execution; no hidden policy. */
export function checkDistribution(input: CheckInput) {
  const prepared = prepareCheck(input);
  const counts: Record<DegreeOfSuccess, number> = { criticalFailure: 0, failure: 0, success: 0, criticalSuccess: 0 };
  const denominator = prepared.mode === 'normal' ? 20 : 400;
  for (let natural = 1; natural <= 20; natural++) {
    const weight = prepared.mode === 'higher' ? 2 * natural - 1 : prepared.mode === 'lower' ? 41 - 2 * natural : 1;
    counts[finishCheck(input, prepared, natural).degree] += weight;
  }
  return { counts, denominator, mode: prepared.mode };
}
/** Flat checks have no modifiers and only success/failure; extreme DCs skip the die. */
export function resolveFlatCheck(dc: number, roll: DieRoller) {
  if (!Number.isSafeInteger(dc)) throw new RangeError('Invalid flat check DC');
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
 * Use a canonical trait flag, not substring parsing.
 */
export function multipleAttackPenalty(input: MAPInput): number {
  if (!Number.isSafeInteger(input.previousAttacks) || input.previousAttacks < 0) throw new RangeError('Invalid attack count');
  if (!input.onOwnTurn || input.previousAttacks === 0) return 0;
  if (input.flurry === 'masterful') return input.previousAttacks === 1 ? (input.agile ? -1 : -2) : (input.agile ? -2 : -4);
  const first = input.previousAttacks === 1;
  if (input.flurry === 'edge') return first ? (input.agile ? -2 : -3) : (input.agile ? -4 : -6);
  return first ? (input.agile ? -4 : -5) : (input.agile ? -8 : -10);
}

/** One ordinary d20 check record, usable for public and secret checks.
 * Visibility of the roll is a presentation concern; the die and degree are identical. */
export function resolveSimpleCheck(modifier:number,dc:number,roll:DieRoller){
 const natural=checkedDie(roll,20),total=natural+modifier;
 return {natural,total,modifier,dc,degree:evaluateCheckDegree(natural,total,dc)};
}
export interface NarrativeOutcomes {
 success:string;
 criticalSuccess?:string;
 failure?:string;
 criticalFailure?:string;
}
/** Dialogue and exploration use the same authored outcome fallback policy.
 * Unchecked interaction succeeds without consuming a random value. */
export function resolveNarrativeCheck(outcomes:NarrativeOutcomes,check:{modifier:number;dc:number}|undefined,roll:DieRoller){
 if(!check)return {narrative:outcomes.success,succeeded:true,check:undefined};
 const result=resolveSimpleCheck(check.modifier,check.dc,roll);
 const {degree}=result;
 const narrative=(degree==='criticalSuccess'&&outcomes.criticalSuccess)||(degree==='success'&&outcomes.success)||(degree==='criticalFailure'&&outcomes.criticalFailure)||outcomes.failure||outcomes.success;
 return {narrative,succeeded:degree==='success'||degree==='criticalSuccess',check:result};
}
