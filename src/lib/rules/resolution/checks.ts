import type { DegreeOfSuccess } from '../../../types/pf2e';
import { stackModifiers, type NumericModifier, type NumericModifierAdjustment } from './modifiers';
import {incapacitationDirective,type IncapacitationContext as TraitIncapacitationContext,type IncapacitationDirective} from '../traits/incapacitation';
import {normalizeTraits} from '../traits/traitRegistry';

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
/** Randomness for a rules owner that draws its own dice, out of a roller whose dice are recorded. */
const FINE_DIE=1_000_000;
export const randomFromRoll=(roll:DieRoller)=>({next:()=>(roll(FINE_DIE)-1)/FINE_DIE});
/** Already selected by the native roll owner. Fixed outcomes and two-step
 * changes are distinct from one-step changes, and only one operation is legal. */
export type DegreeAdjustment = { source: string; from?: DegreeOfSuccess } &
  ({shift: -2 | -1 | 1 | 2; to?: never} | {to: DegreeOfSuccess; shift?: never});
function validateDegreeAdjustments(adjustments: readonly DegreeAdjustment[]) {
  for (const a of adjustments) {
    if (!a.source || (a.from !== undefined && !degrees.includes(a.from)) ||
      (a.to !== undefined ? a.shift !== undefined || !degrees.includes(a.to) :
        ![-2,-1,1,2].includes(a.shift as number))) throw new RangeError('Invalid degree adjustment');
  }
}
/** These inputs are preselected by the native action owner, not raw compiler candidates.
 * An already chosen substitution takes precedence over a same-type roll-twice
 * effect. An opposing fortune/misfortune cancels both, before any RNG is used. */
export interface D20Selection {
  fortune?: string;
  misfortune?: string;
  substitution?: { source: string; value: number; effectType: 'fortune' | 'misfortune' };
}
function prepareD20(input: D20Selection) {
  const substitution = input.substitution;
  if (substitution && (!substitution.source || !Number.isSafeInteger(substitution.value) ||
    substitution.value < 1 || substitution.value > 20 ||
    !['fortune', 'misfortune'].includes(substitution.effectType))) throw new RangeError('Invalid d20 substitution');
  const fortune = Boolean(input.fortune || substitution?.effectType === 'fortune');
  const misfortune = Boolean(input.misfortune || substitution?.effectType === 'misfortune');
  const fortuneCancelled = fortune && misfortune;
  const selectedSubstitution = fortuneCancelled ? undefined : substitution;
  const mode = fortuneCancelled ? 'normal' : selectedSubstitution ? 'substitute' :
    fortune ? 'higher' : misfortune ? 'lower' : 'normal';
  return { mode, fortuneCancelled, selectedSubstitution } as const;
}
/** Common d20 kernel. Substituted checks consume no new die and retain natural
 * 1/20 for the normal degree calculation. No source removal occurs here. */
export function resolveD20(input: D20Selection, roll: DieRoller) {
  const selection = prepareD20(input);
  if (selection.selectedSubstitution) return {
    ...selection, dice: [] as number[], natural: selection.selectedSubstitution.value,
  };
  const dice = [checkedDie(roll, 20)];
  if (selection.mode !== 'normal') dice.push(checkedDie(roll, 20));
  const natural = selection.mode === 'higher' ? Math.max(...dice) : Math.min(...dice);
  return { ...selection, dice, natural };
}

export interface CheckInput extends D20Selection {
  baseModifier: number;
  dc: number;
  /** Explicitly authorized die floor; preserves original dice in the trace. */
  minimumDieResult?:number;
  modifiers?: readonly NumericModifier[];
  modifierAdjustments?: readonly NumericModifierAdjustment[];
  /** Caller/GM supplies the order of applicable degree effects; not a stacking policy. */
  degreeAdjustments?: readonly DegreeAdjustment[];
}
/** The GM supplies effect order or removes opposing effects before invoking
 * this function (Player Core p401 Spring 2026 clarification). */
export function applyDegreeAdjustments(initialDegree: DegreeOfSuccess, adjustments: readonly DegreeAdjustment[] = []) {
  if (!degrees.includes(initialDegree)) throw new RangeError('Invalid initial degree');
  validateDegreeAdjustments(adjustments);
  let degree = initialDegree;
  const adjustmentTrace = adjustments.map(adjustment => {
    const before = degree;
    const applicable = adjustment.from === undefined || adjustment.from === before;
    if (applicable) degree = adjustment.to ?? degrees[Math.max(0, Math.min(3, degrees.indexOf(degree) + adjustment.shift!))];
    return { adjustment, before, after: degree, applicable };
  });
  return { degree, adjustmentTrace };
}

/** Use the existing trait applicability authority, then settle the ordered
 * degree adjustment in the shared numerical resolver. No second threshold or
 * role implementation. Missing source traits remain explicitly unresolved. */
export type IncapacitationContext=TraitIncapacitationContext & {traits?:readonly string[]};
function resolveIncapacitationDirective(context:IncapacitationContext):IncapacitationDirective{
  if(context.traits===undefined)return {status:'unresolved',reason:'Missing effect traits'};
  return incapacitationDirective(normalizeTraits(context.traits,context.source.kind==='spell'?'spell':'effect'),context);
}
function directiveEligibility(d:IncapacitationDirective):'applies'|'not-applicable'|'unknown'{
  return d.status==='apply'?'applies':d.status==='unresolved'?'unknown':'not-applicable';
}
export function incapacitationEligibility(context:IncapacitationContext){
  return directiveEligibility(resolveIncapacitationDirective(context));
}
export function applyIncapacitation(context:IncapacitationContext,degree:DegreeOfSuccess){
  const directive=resolveIncapacitationDirective(context);
  return {...applyDegreeAdjustments(degree,directive.status==='apply'?[{source:directive.source,shift:directive.shift}]:[]),
    incapacitation:directive.status==='apply',eligibility:directiveEligibility(directive)};
}

function prepareCheck(input: CheckInput) {
  if (![input.baseModifier, input.dc].every(Number.isSafeInteger)) throw new RangeError('Invalid check input');
  if(input.minimumDieResult!==undefined&&(!Number.isSafeInteger(input.minimumDieResult)||input.minimumDieResult<1||input.minimumDieResult>20))throw new RangeError('Invalid die floor');
  validateDegreeAdjustments(input.degreeAdjustments ?? []);
  const modifiers = stackModifiers(input.modifiers ?? [], input.modifierAdjustments);
  const modifier = input.baseModifier + modifiers.total;
  return { modifiers, modifier, ...prepareD20(input) };
}

function finishCheck(input: CheckInput, prepared: ReturnType<typeof prepareCheck>, natural: number) {
  natural=Math.max(natural,input.minimumDieResult??1);
  const total = natural + prepared.modifier;
  const initialDegree = evaluateCheckDegree(natural, total, input.dc);
  return { ...prepared, natural, total, dc: input.dc, initialDegree,
    ...applyDegreeAdjustments(initialDegree, input.degreeAdjustments) };
}

export function resolveCheck(input: CheckInput, roll: DieRoller) {
  const prepared = prepareCheck(input);
  const { dice, natural } = resolveD20(input, roll);
  return { dice, ...finishCheck(input, prepared, natural) };
}

/** Exact outcome distribution without dice consumption, useful for AI previews.
 * Applies the same ordered degree effects as execution; no hidden policy. */
export function checkDistribution(input: CheckInput) {
  const prepared = prepareCheck(input);
  const counts: Record<DegreeOfSuccess, number> = { criticalFailure: 0, failure: 0, success: 0, criticalSuccess: 0 };
  if (prepared.selectedSubstitution) {
    counts[finishCheck(input, prepared, prepared.selectedSubstitution.value).degree] = 1;
    return { counts, denominator: 1, mode: prepared.mode };
  }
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
/** Predicate and selector selection happens in the trusted roll context.
 * One negative per-attack penalty defines both second and later attacks. */
export interface MAPCandidate {sourceId:string;penalty:number}
export interface MAPInput {
  previousAttacks: number;
  onOwnTurn: boolean;
  agile: boolean;
  flurry?: 'none' | 'edge' | 'masterful';
  candidates?:readonly MAPCandidate[];
}
/** Caller owns turn history, delayed MAP activities, and special exceptions.
 * Use a canonical trait flag, not substring parsing.
 */
export function multipleAttackPenalty(input: MAPInput): number {
  if (!Number.isSafeInteger(input.previousAttacks) || input.previousAttacks < 0) throw new RangeError('Invalid attack count');
  const candidates=input.candidates??[];
  if(new Set(candidates.map(c=>c.sourceId)).size!==candidates.length||
    candidates.some(c=>!c.sourceId||!Number.isSafeInteger(c.penalty)||c.penalty>=0||!Number.isSafeInteger(c.penalty*2)))
    throw new RangeError('Invalid MAP candidate');
  if (!input.onOwnTurn || input.previousAttacks === 0) return 0;
  const baseline=input.flurry==='masterful'?(input.agile?-1:-2):
    input.flurry==='edge'?(input.agile?-2:-3):(input.agile?-4:-5);
  const perAttack=candidates.reduce((best,c)=>Math.max(best,c.penalty),baseline);
  return input.previousAttacks===1?perAttack:2*perAttack;
}
