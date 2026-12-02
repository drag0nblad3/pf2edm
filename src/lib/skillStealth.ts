import type { Combatant, ConditionInstance, DegreeOfSuccess } from '../types/pf2e';
import { evaluateDegreeOfSuccess } from './pf2eRules';

export type DetectionState = 'observed' | 'hidden' | 'undetected';
const isDetection = (c: ConditionInstance) => c.name === 'Hidden' || c.name === 'Undetected';

export function detectionFor(conditions: ConditionInstance[], observerId: string): DetectionState {
  const applies = (c: ConditionInstance) => !c.vsId || c.vsId === observerId;
  if (conditions.some(c => c.name === 'Undetected' && applies(c))) return 'undetected';
  if (conditions.some(c => c.name === 'Hidden' && applies(c))) return 'hidden';
  return 'observed';
}

/** Change detection for one observer without accidentally revealing to everyone.
 * Expand older unscoped detection conditions against current opponents first.
 */
export function setDetectionFor(conditions: ConditionInstance[], observerId: string, state: DetectionState, observerIds: string[]): ConditionInstance[] {
  const scoped = conditions.flatMap(c => isDetection(c) && !c.vsId
    ? [...new Set([...observerIds, observerId])].map(id => ({ ...c, vsId: id }))
    : [c]);
  const next = scoped.filter(c => !isDetection(c) || c.vsId !== observerId);
  if (state !== 'observed') next.push({ name: state === 'hidden' ? 'Hidden' : 'Undetected', vsId: observerId });
  return next;
}
export function hideOutcome(previous: DetectionState, degree: DegreeOfSuccess): DetectionState {
  return previous === 'observed' && (degree === 'success' || degree === 'criticalSuccess') ? 'hidden' : previous;
}
export function seekOutcome(previous: DetectionState, degree: DegreeOfSuccess): DetectionState {
  if (degree === 'criticalSuccess') return 'observed';
  if (degree === 'success') return previous === 'undetected' ? 'hidden' : 'observed';
  return previous;
}
export function sneakOutcome(previous: DetectionState, degree: DegreeOfSuccess, sheltered: boolean, impossibleToObserve = false): DetectionState {
  if (previous === 'observed') return previous;
  if (!sheltered && !impossibleToObserve) return 'observed';
  if (degree === 'success' || degree === 'criticalSuccess') return 'undetected';
  if (degree === 'failure' || impossibleToObserve) return 'hidden';
  return 'observed';
}
export function sharedSecretRoll(natural: number, modifier: number, dc: number) {
  const total = natural + modifier;
  return { natural, modifier, total, dc, degree: evaluateDegreeOfSuccess(natural, total, dc) };
}
