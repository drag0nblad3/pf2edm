import type { ConditionInstance, DegreeOfSuccess } from '../../../types/pf2e';

/** Observer-relative detection for Hide and Seek (Player Core). Hidden and
 * Undetected without a vsId apply to every observer; Hide and Seek only ever
 * change one observer's view of the creature. Ported from stale PRs #19/#22. */
export type DetectionState = 'observed' | 'hidden' | 'undetected';

const isDetection = (c: ConditionInstance) => c.name === 'Hidden' || c.name === 'Undetected';

export function detectionFor(conditions: readonly ConditionInstance[], observerId: string): DetectionState {
  const applies = (c: ConditionInstance) => !c.vsId || c.vsId === observerId;
  if (conditions.some((c) => c.name === 'Undetected' && applies(c))) return 'undetected';
  if (conditions.some((c) => c.name === 'Hidden' && applies(c))) return 'hidden';
  return 'observed';
}

/** Set one observer's detection state. Unscoped Hidden/Undetected is first
 * expanded to the listed observers so other observers keep their state. */
export function setDetectionFor(conditions: readonly ConditionInstance[], observerId: string, state: DetectionState,
  observerIds: readonly string[]): ConditionInstance[] {
  const scoped = conditions.flatMap((c) => isDetection(c) && !c.vsId
    ? [...new Set([...observerIds, observerId])].map((id) => ({ ...c, vsId: id }))
    : [c]);
  const next = scoped.filter((c) => !isDetection(c) || c.vsId !== observerId);
  if (state !== 'observed') next.push({ name: state === 'hidden' ? 'Hidden' : 'Undetected', vsId: observerId });
  return next;
}

/** Hide: success makes you hidden to an observer you were observed by. */
export function hideOutcome(previous: DetectionState, degree: DegreeOfSuccess): DetectionState {
  return previous === 'observed' && (degree === 'success' || degree === 'criticalSuccess') ? 'hidden' : previous;
}

/** Seek: critical success makes the creature observed; success makes an
 * undetected creature hidden and a hidden creature observed. */
export function seekOutcome(previous: DetectionState, degree: DegreeOfSuccess): DetectionState {
  if (degree === 'criticalSuccess') return 'observed';
  if (degree === 'success') return previous === 'undetected' ? 'hidden' : 'observed';
  return previous;
}
