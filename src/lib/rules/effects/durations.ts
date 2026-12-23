/** Agent D: explicit boundary clocks. Dispatch each boundary once, after the
 * appropriate lifecycle work; effects created during a boundary must not be
 * included in that boundary's input snapshot. No wall-clock time. */
/** The action whose committed receipt ends a combatant's turn. */
export const END_TURN='basic:end-turn';
export type Boundary = 'start' | 'end';
export type EffectDuration =
  | { kind: 'until-removed' }
  | { kind: 'turns'; actorId: string; boundary: Boundary; remaining: number; elapsedExpiresAtSeconds?:number }
  | { kind: 'elapsed'; expiresAtSeconds: number }
  | { kind: 'encounter'; encounterId: string }
  | { kind: 'daily-preparations'; actorId: string }
  | SustainedDuration
  | TurnSustainedDuration;
/** Remaster sustained duration. Turn expiry and absolute game-time cap
 * are independent; neither renewal nor a repeated Sustain resets the cap. */
export interface SustainedDuration {
  kind:'sustained';
  actorId:string;
  remaining:1|2;
  expiresAtSeconds:number;
}
/** Encounter-only duration; no fabricated elapsed timestamp. */
export interface TurnSustainedDuration extends TurnSustainClock { kind:'sustained-turn' }
export type DurationEvent =
  | { kind: 'turn'; actorId: string; boundary: Boundary }
  | { kind: 'time'; nowSeconds: number }
  | { kind: 'encounter-end'; encounterId: string; nowSeconds?:number }
  | { kind: 'daily-preparations'; actorId: string };

/** Reject malformed runtime boundary events rather than ticking a clock
 * against guessed or non-finite facts. Event identity/replay remains the
 * transaction owner's responsibility. */
export function isValidDurationEvent(event:unknown):event is DurationEvent{
 if(!event||typeof event!=='object'||Array.isArray(event))return false;
 const e=event as Record<string,unknown>;
 switch(e.kind){
  case 'turn':return validId(e.actorId)&&(e.boundary==='start'||e.boundary==='end');
  case 'time':return validTime(e.nowSeconds);
  case 'encounter-end':return validId(e.encounterId)&&(e.nowSeconds===undefined||Number.isSafeInteger(e.nowSeconds)&&validTime(e.nowSeconds));
  case 'daily-preparations':return validId(e.actorId);
  default:return false;
 }
}
export function advanceDuration(duration: EffectDuration, event: DurationEvent): EffectDuration | null {
  if(!isValidDurationEvent(event))throw Error('Invalid duration event');
  switch (duration.kind) {
    case 'turns':
      if (duration.remaining <= 0) return null;
      // Only a finite origin-start application with an independently bound
      // absolute deadline can switch clocks. Never infer it from turns left.
      if(event.kind==='encounter-end'&&duration.elapsedExpiresAtSeconds!==undefined){
        if(event.nowSeconds===undefined)return duration;
        return event.nowSeconds>=duration.elapsedExpiresAtSeconds?null:{kind:'elapsed',expiresAtSeconds:duration.elapsedExpiresAtSeconds};
      }
      if (event.kind !== 'turn' || event.actorId !== duration.actorId || event.boundary !== duration.boundary) return duration;
      return duration.remaining === 1 ? null : { ...duration, remaining: duration.remaining - 1 };
    case 'sustained':
      if(event.kind==='time'&&event.nowSeconds>=duration.expiresAtSeconds)return null;
      if(event.kind!=='turn'||event.actorId!==duration.actorId||event.boundary!=='end')return duration;
      return duration.remaining===1?null:{...duration,remaining:1};
    case 'sustained-turn': {
      const clock=advanceTurnSustainClock(duration,event);
      return clock?clock===duration?duration:{...clock,kind:'sustained-turn'}:null;
    }
    case 'elapsed':
      return event.kind === 'time' && event.nowSeconds >= duration.expiresAtSeconds ? null : duration;
    case 'encounter':
      return event.kind === 'encounter-end' && event.encounterId === duration.encounterId ? null : duration;
    case 'daily-preparations':
      return event.kind === 'daily-preparations' && event.actorId === duration.actorId ? null : duration;
    default: return duration;
  }
}

/** The current absolute clock is a trusted runtime fact, not saved effect data.
 * Unknown means the consumer cannot establish either presence or absence. */
export interface DurationClockContext {nowSeconds?:number;encounterId?:string}
export function durationActivity(duration:EffectDuration,clock?:DurationClockContext):boolean|undefined{
 if(!isValidEffectDuration(duration))return undefined;
 if(duration.kind==='elapsed'||duration.kind==='sustained')
   return validTime(clock?.nowSeconds)?clock!.nowSeconds!<duration.expiresAtSeconds:undefined;
 if(duration.kind==='encounter')return validId(clock?.encounterId)?clock!.encounterId===duration.encounterId:undefined;
 return true;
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
  case 'turns':return validId(d.actorId)&&(d.boundary==='start'||d.boundary==='end')&&typeof d.remaining==='number'&&Number.isSafeInteger(d.remaining)&&d.remaining>0&&(d.elapsedExpiresAtSeconds===undefined||d.boundary==='start'&&Number.isSafeInteger(d.elapsedExpiresAtSeconds)&&validTime(d.elapsedExpiresAtSeconds));
  case 'elapsed':return validTime(d.expiresAtSeconds);
  case 'encounter':return validId(d.encounterId);
  case 'daily-preparations':return validId(d.actorId);
  case 'sustained-turn':return validTurnSustainClock(d as unknown as TurnSustainClock);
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

/** Encounter-local adapter for content with a declared round cap. This is
 * separate from the elapsed-time clock: a caller without an authoritative
 * elapsed clock must not manufacture timestamps. The renewal window advances
 * at owner end; the round cap advances at subsequent owner starts. Renewal
 * never resets the maximum, including on the final usable turn. */
export interface TurnSustainClock {
 ownerId:string;
 remainingEnds:1|2;
 maximumStartsRemaining:number;
}
export function validTurnSustainClock(clock:TurnSustainClock):boolean{
 return !!clock&&validId(clock.ownerId)&&(clock.remainingEnds===1||clock.remainingEnds===2)&&
  Number.isSafeInteger(clock.maximumStartsRemaining)&&clock.maximumStartsRemaining>0;
}
export function startTurnSustainClock(ownerId:string,maximumStarts:number,duringOwnerTurn=true):TurnSustainClock{
 const clock:TurnSustainClock={ownerId,remainingEnds:duringOwnerTurn?2:1,maximumStartsRemaining:maximumStarts};
 if(!validTurnSustainClock(clock))throw Error('Invalid turn sustain clock');
 return clock;
}
export function advanceTurnSustainClock(clock:TurnSustainClock,event:DurationEvent):TurnSustainClock|null{
 if(!validTurnSustainClock(clock))return null;
 const window=advanceDuration({kind:'turns',actorId:clock.ownerId,boundary:'end',remaining:clock.remainingEnds},event);
 const cap=advanceDuration({kind:'turns',actorId:clock.ownerId,boundary:'start',remaining:clock.maximumStartsRemaining},event);
 if(!window||!cap||window.kind!=='turns'||cap.kind!=='turns')return null;
 if(window.remaining===clock.remainingEnds&&cap.remaining===clock.maximumStartsRemaining)return clock;
 return {...clock,remainingEnds:window.remaining as 1|2,maximumStartsRemaining:cap.remaining};
}
/** The final capped turn cannot be extended beyond the cap. An idempotent
 * duration renewal is distinct from any special benefit or cost. */
export function renewTurnSustainClock(clock:TurnSustainClock,ownerId:string):TurnSustainClock|null{
 if(!validTurnSustainClock(clock)||clock.ownerId!==ownerId)return null;
 return clock.remainingEnds===2?clock:{...clock,remainingEnds:2};
}

/** Shared condition clock projection. The generic clock is authoritative; the
 * older content adapters retain their existing counters until migrated. */
export function hasConditionSustainClock(c:import('../../../types/pf2e').ConditionInstance):boolean{
 return c.sustainClock!==undefined||c.hexSustainRemaining!==undefined||c.hymnRoundsRemaining!==undefined;
}
export function conditionSustainClock(c:import('../../../types/pf2e').ConditionInstance):TurnSustainClock|undefined{
 if(c.sustainClock!==undefined){
  const clock=c.sustainClock;
  return validTurnSustainClock(clock)&&c.sourceId===clock.ownerId&&c.expiresOnId===clock.ownerId&&c.expiresAt==='end'&&c.durationRounds===clock.remainingEnds&&c.hexSustainRemaining===undefined&&c.hymnRoundsRemaining===undefined?clock:undefined;
 }
 const maximum=c.hexSustainRemaining??c.hymnRoundsRemaining;
 if(maximum===undefined||(c.hexSustainRemaining!==undefined&&c.hymnRoundsRemaining!==undefined)||!c.sourceId||c.expiresOnId!==c.sourceId||c.expiresAt!=='end'||(c.durationRounds!==1&&c.durationRounds!==2))return;
 const clock:TurnSustainClock={ownerId:c.sourceId,remainingEnds:c.durationRounds,maximumStartsRemaining:maximum};
 return validTurnSustainClock(clock)?clock:undefined;
}
export function writeConditionSustainClock(c:import('../../../types/pf2e').ConditionInstance,clock:TurnSustainClock):import('../../../types/pf2e').ConditionInstance{
 return {...c,durationRounds:clock.remainingEnds,
  ...(c.sustainClock!==undefined?{sustainClock:clock}:{}),
  ...(c.hexSustainRemaining!==undefined?{hexSustainRemaining:clock.maximumStartsRemaining,hexSustainedThisTurn:clock.remainingEnds===2}:{}),
  ...(c.hymnRoundsRemaining!==undefined?{hymnRoundsRemaining:clock.maximumStartsRemaining,hymnSustainedThisTurn:clock.remainingEnds===2}:{})};
}
