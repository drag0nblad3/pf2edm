/** Pure affliction lifecycle. Caller resolves saves, damage and stage effects
 * through shared resolver; elapsed seconds are campaign time, not wall time. */
export type SaveDegree = 'criticalSuccess' | 'success' | 'failure' | 'criticalFailure';
export interface AfflictionStage {
  intervalSeconds: number;
  effectIds: readonly string[];
}
export interface AfflictionDefinition {
  id: string;
  kind: 'poison' | 'disease' | 'curse' | 'other';
  onsetSeconds?: number;
  maximumSeconds?: number;
  virulent?: boolean;
  stages: readonly AfflictionStage[];
}
export interface AfflictionState {
  instanceId: string;
  definitionId: string;
  stage: number;
  onsetPending: boolean;
  startedAt: number;
  nextSaveAt: number;
  consecutiveSuccesses: number;
}
export interface AfflictionTransition {
  state: AfflictionState | null;
   /** Only remove stage-bound grants, never conditions with their own recovery or duration. */
  removeStageEffects: boolean;
  applyStage?: number;
  reason: 'resisted' | 'onset' | 'progressed' | 'recovered' | 'expired' | 'unchanged';
}
function validate(def: AfflictionDefinition, now: number) {
  if (!Number.isFinite(now) || now < 0 || !def.stages.length ||
    def.stages.some(s => !Number.isFinite(s.intervalSeconds) || s.intervalSeconds <= 0) ||
    [def.onsetSeconds,def.maximumSeconds].some(n => n !== undefined && (!Number.isFinite(n) || n < 0)))
    throw new Error('Invalid affliction timing');
}
function expired(def: AfflictionDefinition, state: AfflictionState, now: number) {
  return def.maximumSeconds !== undefined && now >= state.startedAt + (def.onsetSeconds ?? 0) + def.maximumSeconds;
}
function ended(reason: 'recovered' | 'expired' | 'resisted', removeStageEffects: boolean): AfflictionTransition {
  return {state:null,removeStageEffects,reason};
}
export function exposeAffliction(def: AfflictionDefinition, instanceId: string, now: number, degree: SaveDegree): AfflictionTransition {
  validate(def,now);
  if (degree === 'success' || degree === 'criticalSuccess') return ended('resisted',false);
  const stage = Math.min(def.stages.length,degree === 'criticalFailure' ? 2 : 1);
  const onsetPending = (def.onsetSeconds ?? 0) > 0;
  const state = {instanceId,definitionId:def.id,stage,onsetPending,startedAt:now,
    nextSaveAt:now+(onsetPending ? def.onsetSeconds! : def.stages[stage-1].intervalSeconds),consecutiveSuccesses:0};
  return {state,removeStageEffects:false,...(!onsetPending ? {applyStage:stage}:{}),reason:onsetPending?'onset':'progressed'};
}
/** At onset the initial stage takes effect, without a second save. */
export function advanceAffliction(def: AfflictionDefinition, state: AfflictionState, now: number, degree?: SaveDegree, recoveryRule?: 'strong-blooded-dwarf'): AfflictionTransition {
  validate(def,now);
  if (state.definitionId !== def.id || state.stage < 1 || state.stage > def.stages.length) throw new Error('Invalid affliction state');
  if (expired(def,state,now)) return ended('expired',!state.onsetPending);
  if (now < state.nextSaveAt) return {state,removeStageEffects:false,reason:'unchanged'};
  if (state.onsetPending) return {state:{...state,onsetPending:false,nextSaveAt:state.nextSaveAt+def.stages[state.stage-1].intervalSeconds},removeStageEffects:false,applyStage:state.stage,reason:'progressed'};
  if (!degree) throw new Error('Affliction save required');
  let delta = degree === 'criticalFailure' ? 2 : degree === 'failure' ? 1 : degree === 'criticalSuccess' ? -2 : -1;
  let consecutiveSuccesses = 0;
  // Strong-Blooded Dwarf modifies ongoing poison saves, not exposure or onset.
  // For virulent poison every successful save reduces one stage immediately.
  if (def.kind==='poison' && recoveryRule==='strong-blooded-dwarf' && delta<0) {
    delta = degree==='criticalSuccess' ? (def.virulent ? -2 : -3) : (def.virulent ? -1 : -2);
  } else if (def.virulent && delta < 0) {
    if (degree === 'criticalSuccess') delta = -1;
    else if (state.consecutiveSuccesses === 0) { delta=0; consecutiveSuccesses=1; }
  }
  const stage = Math.min(def.stages.length,state.stage+delta);
  if (stage <= 0) return ended('recovered',true);
  // A failed save at the highest stage repeats effects; a first virulent
  // success holds the stage without triggering new stage entry.
  if (delta === 0) return {state:{...state,consecutiveSuccesses,nextSaveAt:state.nextSaveAt+def.stages[stage-1].intervalSeconds},removeStageEffects:false,reason:'unchanged'};
  return {state:{...state,stage,consecutiveSuccesses,nextSaveAt:state.nextSaveAt+def.stages[stage-1].intervalSeconds},removeStageEffects:true,applyStage:stage,reason:'progressed'};
}
/** Additional exposure to the same poison can increase its stage, but does not
 * reset onset, maximum duration, or the existing interval clock. Other
 * afflictions need their own explicit multiple-exposure rule. */
export function repeatPoisonExposure(def: AfflictionDefinition, state: AfflictionState, degree: SaveDegree): AfflictionTransition {
  if (def.kind !== 'poison' || state.definitionId !== def.id) throw new Error('Not the same poison');
  if (degree === 'success' || degree === 'criticalSuccess') return {state,removeStageEffects:false,reason:'unchanged'};
  const stage=Math.min(def.stages.length,state.stage+(degree==='criticalFailure'?2:1));
  return {state:{...state,stage,consecutiveSuccesses:0},removeStageEffects:!state.onsetPending,...(!state.onsetPending?{applyStage:stage}:{}),reason:'progressed'};
}
