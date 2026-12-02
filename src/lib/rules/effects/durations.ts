/** Agent D: explicit boundary clocks. Dispatch each boundary once, after the
 * appropriate lifecycle work; effects created during a boundary must not be
 * included in that boundary's input snapshot. No wall-clock time. */
export type Boundary = 'start' | 'end';
export type EffectDuration =
  | { kind: 'until-removed' }
  | { kind: 'turns'; actorId: string; boundary: Boundary; remaining: number }
  | { kind: 'elapsed'; expiresAtSeconds: number }
  | { kind: 'encounter'; encounterId: string }
  | { kind: 'daily-preparations'; actorId: string };
export type DurationEvent =
  | { kind: 'turn'; actorId: string; boundary: Boundary }
  | { kind: 'time'; nowSeconds: number }
  | { kind: 'encounter-end'; encounterId: string }
  | { kind: 'daily-preparations'; actorId: string };

export function advanceDuration(duration: EffectDuration, event: DurationEvent): EffectDuration | null {
  switch (duration.kind) {
    case 'turns':
      if (duration.remaining <= 0) return null;
      if (event.kind !== 'turn' || event.actorId !== duration.actorId || event.boundary !== duration.boundary) return duration;
      return duration.remaining === 1 ? null : { ...duration, remaining: duration.remaining - 1 };
    case 'elapsed':
      return event.kind === 'time' && event.nowSeconds >= duration.expiresAtSeconds ? null : duration;
    case 'encounter':
      return event.kind === 'encounter-end' && event.encounterId === duration.encounterId ? null : duration;
    case 'daily-preparations':
      return event.kind === 'daily-preparations' && event.actorId === duration.actorId ? null : duration;
    default: return duration;
  }
}

export interface TimedEffect { id: string; duration: EffectDuration }
export function advanceEffects<T extends TimedEffect>(effects: readonly T[], event: DurationEvent): { active: T[]; expired: T[] } {
  const active: T[] = [], expired: T[] = [];
  for (const effect of effects) {
    const duration = advanceDuration(effect.duration, event);
    if (duration === null) expired.push(effect);
    else active.push(duration === effect.duration ? effect : { ...effect, duration });
  }
  return { active, expired };
}
