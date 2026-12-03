/** Agent D: explicit boundary clocks. Dispatch each boundary once, after the
 * appropriate lifecycle work; effects created during a boundary must not be
 * included in that boundary's input snapshot. No wall-clock time. */
export type Boundary = 'start' | 'end';
export type EffectDuration =
  | { kind: 'until-removed' }
  | { kind: 'turns'; actorId: string; boundary: Boundary; remaining: number }
  | { kind: 'elapsed'; expiresAtSeconds: number }
  | { kind: 'encounter'; encounterId: string }
  | { kind: 'daily-preparations'; actorId: string }
  | SustainedDuration;
/** Remaster sustained duration. Turn expiry and absolute game-time cap
 * are independent; neither renewal nor a repeated Sustain resets the cap. */
export interface SustainedDuration {
  kind:'sustained';
  actorId:string;
  remaining:1|2;
  expiresAtSeconds:number;
}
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
    case 'sustained':
      if(event.kind==='time'&&event.nowSeconds>=duration.expiresAtSeconds)return null;
      if(event.kind!=='turn'||event.actorId!==duration.actorId||event.boundary!=='end')return duration;
      return duration.remaining===1?null:{...duration,remaining:1};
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


const validId=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const validTime=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
/** Shared validator for persisted durations, rather than a separate schema per
 * consumer. Reject unknown duration kinds and impossible live counters. */
export function isValidEffectDuration(duration:unknown):duration is EffectDuration{
 if(!duration||typeof duration!=='object'||Array.isArray(duration))return false;
 const d=duration as Record<string,unknown>;
 switch(d.kind){
  case 'until-removed':return true;
  case 'turns':return validId(d.actorId)&&(d.boundary==='start'||d.boundary==='end')&&typeof d.remaining==='number'&&Number.isSafeInteger(d.remaining)&&d.remaining>0;
  case 'elapsed':return validTime(d.expiresAtSeconds);
  case 'encounter':return validId(d.encounterId);
  case 'daily-preparations':return validId(d.actorId);
  case 'sustained':return validId(d.actorId)&&(d.remaining===1||d.remaining===2)&&validTime(d.expiresAtSeconds);
  default:return false;
 }
}
/** Call at the successful activation occurrence. If it happens outside the
 * owner's turn, the first subsequent owner end is already their next turn. */
export function startSustainedDuration(actorId:string,nowSeconds:number,duringOwnerTurn:boolean,maximumSeconds=600):SustainedDuration{
 const expiresAtSeconds=nowSeconds+maximumSeconds;
 if(!validId(actorId)||!validTime(nowSeconds)||!validTime(maximumSeconds)||maximumSeconds<=0||!validTime(expiresAtSeconds)||expiresAtSeconds<=nowSeconds||typeof duringOwnerTurn!=='boolean')throw Error('Invalid sustained duration start');
 return {kind:'sustained',actorId,remaining:duringOwnerTurn?2:1,expiresAtSeconds};
}
/** Only a successful authorized Sustain renews the clock. It is idempotent
 * within an owner turn; special per-action benefits are a separate concern.
 * Caller must provide the current authoritative elapsed clock. */
export function renewSustainedDuration(duration:SustainedDuration,actorId:string,nowSeconds:number,duringOwnerTurn:boolean):SustainedDuration|null{
 if(!isValidEffectDuration(duration)||duration.kind!=='sustained'||duration.actorId!==actorId||!validTime(nowSeconds)||duringOwnerTurn!==true||nowSeconds>=duration.expiresAtSeconds)return null;
 return duration.remaining===2?duration:{...duration,remaining:2};
}
