import type { Combatant, ConditionInstance, DegreeOfSuccess } from '../../../types/pf2e';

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

/** Sneak (Player Core), for a creature you were hidden from or undetected by
 * at the start: with no cover or concealment at the end you're observed;
 * otherwise success keeps you undetected, failure leaves you hidden and a
 * critical failure makes you observed. */
export function sneakOutcome(previous: DetectionState, degree: DegreeOfSuccess, sheltered: boolean): DetectionState {
  if (previous === 'observed' || !sheltered) return 'observed';
  if (degree === 'success' || degree === 'criticalSuccess') return 'undetected';
  return degree === 'failure' ? 'hidden' : 'observed';
}

/** What a creature's position gives it against one observer. */
export interface StealthShelter { cover: number; concealed: boolean; specialShelter?: boolean }
/** Hide and Sneak need standard cover or concealment. */
export const sheltered = (s: StealthShelter) => s.cover >= 2 || s.concealed || s.specialShelter === true;
/** Hide and Sneak add +2 for standard cover and +4 for greater cover. */
export const coverStealthBonus = (s: StealthShelter) => s.cover >= 4 ? 4 : s.cover >= 2 ? 2 : 0;

/** Turn-bound observer detection is lost on an incompatible action. Ordinary
 * Hide and Sneak state is deliberately not matched. */
export const ACTION_BOUND_DETECTION='observer-action-bound';
export function isActionBoundDetection(c:ConditionInstance,actorId:string):boolean{
 return isDetection(c)&&!!c.vsId&&c.expiresOnId===actorId&&c.expiresAt==='end'&&
  (c.applicationId===ACTION_BOUND_DETECTION||c.sourceId===actorId&&c.durationRounds===1);
}

/** Payment paths share the same rule, independent of action economy or MAP.
 * A Strike retains its attack benefit and consumes detection in settlement. */
export function actionBreaksBoundDetection(actionId:string,strike=false):boolean{
 const id=actionId.startsWith('basic:')?actionId.slice(6):actionId;
 return !strike&&!['step','hide','sneak','strike'].includes(id);
}
export function breakBoundDetection(conditions:ConditionInstance[],actorId:string):ConditionInstance[]{
 return conditions.some(c=>isActionBoundDetection(c,actorId))?conditions.filter(c=>!isActionBoundDetection(c,actorId)):conditions;
}
/** Anything but Hide, Sneak and Step shows a creature that was hidden. */
export const revealed=<T extends Pick<Combatant,'conditions'>>(c:T):T=>c.conditions.some(isDetection)?{...c,conditions:c.conditions.filter(k=>!isDetection(k))}:c;
