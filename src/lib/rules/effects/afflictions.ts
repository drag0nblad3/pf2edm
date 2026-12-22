/** Pure affliction lifecycle. Caller resolves saves, damage and stage effects
 * through shared resolver; elapsed seconds are campaign time, not wall time. */
export type SaveDegree = 'criticalSuccess' | 'success' | 'failure' | 'criticalFailure';
export const TENACIOUS_TOXINS_FEAT_ID = 'feats:FdP21jbjHHGpHut1';
/**
 * Tenacious Toxins (Alchemist L4, feats:FdP21jbjHHGpHut1):
 * increases the maximum duration of any poison created by the owner by its
 * stage 1 interval, up to twice the poison's base maximum duration.
 */
export function extendPoisonMaxDurationForTenaciousToxins(
  def: AfflictionDefinition,
  creator: { level?: number; feats?: ReadonlyArray<{ category?: string; level?: number; name: string; publishedFeatSourceId?: string }> },
): AfflictionDefinition {
  if (def.kind !== 'poison' || !def.maximumSeconds || def.maximumSeconds <= 0) return def;
  const stage1 = def.stages[0];
  if (!stage1 || stage1.terminal || stage1.intervalDie !== undefined || stage1.intervalSeconds <= 0) return def;
  const level = creator.level ?? 0;
  const owns = !!creator.feats?.some(
    (f) =>
      f.category === 'Class' &&
      (f.level ?? 0) >= 4 &&
      (f.level ?? 0) <= level &&
      f.name.trim().toLowerCase() === 'tenacious toxins' &&
      (!f.publishedFeatSourceId || f.publishedFeatSourceId === TENACIOUS_TOXINS_FEAT_ID),
  );
  if (!owns) return def;
  return {
    ...def,
    maximumSeconds: Math.min(def.maximumSeconds * 2, def.maximumSeconds + stage1.intervalSeconds),
  };
}
export interface AfflictionStage {
  /** Fixed seconds, or seconds per die result for a rolled stage interval. */
  intervalSeconds: number;
  intervalDie?: 4|6|8|10|12;
  terminal?: true;
  effectIds: readonly string[];
}
export interface AfflictionDefinition {
  id: string;
  kind: 'poison' | 'disease' | 'curse' | 'other';
  onsetSeconds?: number;
  maximumSeconds?: number;
  virulent?: boolean;
  /** Another dose has no effect on a creature that already has it. */
  repeatExposure?: 'ignored';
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
  reason: 'resisted' | 'onset' | 'progressed' | 'recovered' | 'expired' | 'unchanged' | 'terminal';
}
function validate(def: AfflictionDefinition, now: number) {
  if (!Number.isFinite(now) || now < 0 || !def.stages.length ||
    def.stages.some((s,i) => !Number.isSafeInteger(s.intervalSeconds) || (s.terminal===true ? i!==def.stages.length-1||i<2||s.intervalSeconds!==0||s.intervalDie!==undefined : s.intervalSeconds<=0 || s.intervalDie!==undefined&&![4,6,8,10,12].includes(s.intervalDie))) ||
    [def.onsetSeconds,def.maximumSeconds].some(n => n !== undefined && (!Number.isFinite(n) || n < 0)))
    throw new Error('Invalid affliction timing');
}
function expired(def: AfflictionDefinition, state: AfflictionState, now: number) {
  return def.maximumSeconds !== undefined && now >= state.startedAt + (def.onsetSeconds ?? 0) + def.maximumSeconds;
}
function ended(reason: 'recovered' | 'expired' | 'resisted', removeStageEffects: boolean): AfflictionTransition {
  return {state:null,removeStageEffects,reason};
}
type IntervalRoll=(sides:number)=>number;
/** Roll once on entering a stage; nextSaveAt is the committed absolute
 * deadline. A restore or early clock query never rerolls that interval. */
function interval(stage:AfflictionStage,roll?:IntervalRoll):number{
  if(stage.terminal)throw Error('Terminal affliction stage has no interval');
  if(stage.intervalDie===undefined)return stage.intervalSeconds;
  const n=roll?.(stage.intervalDie);
  if(!Number.isSafeInteger(n)||n!<1||n!>stage.intervalDie)throw Error('Affliction stage interval roll required');
  return stage.intervalSeconds*n!;
}
export function exposeAffliction(def: AfflictionDefinition, instanceId: string, now: number, degree: SaveDegree,roll?:IntervalRoll): AfflictionTransition {
  validate(def,now);
  if (degree === 'success' || degree === 'criticalSuccess') return ended('resisted',false);
  const stage = Math.min(def.stages.length,degree === 'criticalFailure' ? 2 : 1);
  const onsetPending = (def.onsetSeconds ?? 0) > 0;
  const state = {instanceId,definitionId:def.id,stage,onsetPending,startedAt:now,
    nextSaveAt:now+(onsetPending ? def.onsetSeconds! : interval(def.stages[stage-1],roll)),consecutiveSuccesses:0};
  return {state,removeStageEffects:false,...(!onsetPending ? {applyStage:stage}:{}),reason:onsetPending?'onset':'progressed'};
}
/** At onset the initial stage takes effect, without a second save. */
export function advanceAffliction(def: AfflictionDefinition, state: AfflictionState, now: number, degree?: SaveDegree, recoveryRule?: 'strong-blooded-dwarf'|'enhanced-poison'|'enhanced-disease',roll?:IntervalRoll): AfflictionTransition {
  validate(def,now);
  if (state.definitionId !== def.id || state.stage < 1 || state.stage > def.stages.length) throw new Error('Invalid affliction state');
  if (expired(def,state,now)) return ended('expired',!state.onsetPending);
  if (now < state.nextSaveAt) return {state,removeStageEffects:false,reason:'unchanged'};
  if (state.onsetPending) return {state:{...state,onsetPending:false,nextSaveAt:state.nextSaveAt+interval(def.stages[state.stage-1],roll)},removeStageEffects:false,applyStage:state.stage,reason:'progressed'};
  if (!degree) throw new Error('Affliction save required');
  let delta = degree === 'criticalFailure' ? 2 : degree === 'failure' ? 1 : degree === 'criticalSuccess' ? -2 : -1;
  let consecutiveSuccesses = 0;
  // Enhanced ongoing recovery modifies only scheduled saves, not exposure or onset.
  // Against a virulent affliction every successful save reduces one stage immediately.
  const enhanced=def.kind==='poison'&&(recoveryRule==='strong-blooded-dwarf'||recoveryRule==='enhanced-poison')||def.kind==='disease'&&recoveryRule==='enhanced-disease';
  if (enhanced && delta<0) {
    delta = degree==='criticalSuccess' ? (def.virulent ? -2 : -3) : (def.virulent ? -1 : -2);
  } else if (def.virulent && delta < 0) {
    if (degree === 'criticalSuccess') delta = -1;
    else if (state.consecutiveSuccesses === 0) { delta=0; consecutiveSuccesses=1; }
  }
  const stage = Math.min(def.stages.length,state.stage+delta);
  if (stage <= 0) return ended('recovered',true);
  if (def.stages[stage-1].terminal) return {state:null,removeStageEffects:true,applyStage:stage,reason:'terminal'};
  // A failed save at the highest stage repeats effects; a first virulent
  // success holds the stage without triggering new stage entry.
  if (delta === 0) return {state:{...state,consecutiveSuccesses,nextSaveAt:state.nextSaveAt+interval(def.stages[stage-1],roll)},removeStageEffects:false,reason:'unchanged'};
  return {state:{...state,stage,consecutiveSuccesses,nextSaveAt:state.nextSaveAt+interval(def.stages[stage-1],roll)},removeStageEffects:true,applyStage:stage,reason:'progressed'};
}
/** Additional exposure to the same poison can increase its stage, but does not
 * reset onset, maximum duration, or the existing interval clock. Other
 * afflictions need their own explicit multiple-exposure rule. */
export function repeatPoisonExposure(def: AfflictionDefinition, state: AfflictionState, degree: SaveDegree): AfflictionTransition {
  if (def.kind !== 'poison' || state.definitionId !== def.id) throw new Error('Not the same poison');
  if (degree === 'success' || degree === 'criticalSuccess') return {state,removeStageEffects:false,reason:'unchanged'};
  const stage=Math.min(def.stages.length,state.stage+(degree==='criticalFailure'?2:1));
  if(def.stages[stage-1].terminal)return {state:null,removeStageEffects:!state.onsetPending,applyStage:stage,reason:'terminal'};
  return {state:{...state,stage,consecutiveSuccesses:0},removeStageEffects:!state.onsetPending,...(!state.onsetPending?{applyStage:stage}:{}),reason:'progressed'};
}
