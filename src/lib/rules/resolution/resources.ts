import { conditionSources, conditionValue, reduceCondition, type ConditionEffect } from '../effects/conditions';

export interface ActionPool {
  regular: number;
  quickened: 0 | 1;
  /** null means explicitly unrestricted, [] means no eligible extra action. */
  quickenedActions: readonly string[] | null;
  reactionAvailable: boolean;
}
function count(value: number): number {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid resource amount');
  return value;
}

/** Caller explicitly chooses which action to lose; default preserves flexible
 * regular actions. This is a decision policy, not a RAW requirement. */
export function loseActions(pool: ActionPool, amount: number, preferQuickened = true): ActionPool {
  count(amount);
  const loseQuickened = pool.quickened === 1 && amount > 0 && (preferQuickened || amount > pool.regular);
  return { ...pool, quickened: loseQuickened ? 0 : pool.quickened, regular: Math.max(0, pool.regular - amount + Number(loseQuickened)) };
}

export function recoverActions(effects: readonly ConditionEffect[], base = 3, preferQuickenedLoss = true): { pool: ActionPool; effects: ConditionEffect[]; lostToStun: number; lostToSlow: number; unresolvedQuickenedSources: string[] } {
  count(base);
  const quickened = conditionSources(effects, 'quickened');
  const unrestricted = quickened.some(e => e.extraActions === null);
  const quickenedActions = unrestricted ? null : [...new Set(quickened.flatMap(e => e.extraActions ?? []))];
  const fresh: ActionPool = { regular: base, quickened: quickened.length ? 1 : 0, quickenedActions, reactionAvailable: true };
  const stuns = conditionSources(effects, 'stunned');
  const durationStun = stuns.some(e => e.value === undefined);
  const stunned = conditionValue(effects, 'stunned');
  const available = base + fresh.quickened;
  const lostToStun = Math.min(available, durationStun ? available : stunned);
  const lostToSlow = Math.min(available - lostToStun, Math.max(0, conditionValue(effects, 'slowed') - lostToStun));
  const pool = loseActions(fresh, lostToStun + lostToSlow, preferQuickenedLoss);
  return { pool, effects: reduceCondition(effects, 'stunned', lostToStun), lostToStun, lostToSlow,
    unresolvedQuickenedSources: quickened.filter(e => e.extraActions === undefined).map(e => e.id) };
}

/** Paizo Player Core errata: valued stun gained during your own turn consumes
 * remaining actions immediately. Timed stun blocks acting rather than spending
 * a numeric value. Caller invokes only after a new/increased stun is committed. */
export function applyMidTurnStun(pool: ActionPool, effects: readonly ConditionEffect[], preferQuickenedLoss = true): { pool: ActionPool; effects: ConditionEffect[] } {
  if (conditionSources(effects, 'stunned').some(e => e.value === undefined)) return { pool, effects: [...effects] };
  const lost = Math.min(pool.regular + pool.quickened, conditionValue(effects, 'stunned'));
  return { pool: loseActions(pool, lost, preferQuickenedLoss), effects: reduceCondition(effects, 'stunned', lost) };
}

export type ActionCost = 0 | 1 | 2 | 3 | 'reaction';
export type SpendResult = { ok: true; pool: ActionPool } | { ok: false; reason: string };
/** An extra action buys only a single eligible action, not part of a multi-action
 * activity. Validate condition restrictions separately. Prefer the restricted
 * action when legal, preserving ordinary actions; caller can choose otherwise. */
export function spendAction(pool: ActionPool, actionId: string, cost: ActionCost, preferQuickened = true): SpendResult {
  if (cost === 'reaction') return pool.reactionAvailable
    ? { ok: true, pool: { ...pool, reactionAvailable: false } } : { ok: false, reason: 'Reaction unavailable' };
  const canExtra = cost === 1 && pool.quickened === 1 && (pool.quickenedActions === null || pool.quickenedActions.includes(actionId));
  if (canExtra && (preferQuickened || pool.regular < cost)) return { ok: true, pool: { ...pool, quickened: 0 } };
  if (pool.regular < cost) return { ok: false, reason: 'Insufficient eligible actions' };
  return { ok: true, pool: { ...pool, regular: pool.regular - cost } };
}

export interface ResourcePool { current: number; maximum: number }
export type ResourcePools = Readonly<Record<string, ResourcePool>>;
export interface ResourceCost { id: string; amount: number }
/** Validate the complete bundle before debiting any resource, including repeated
 * costs. No silent clamping of overspend. Transactions/retry identity belong to A. */
export function spendResources(pools: ResourcePools, costs: readonly ResourceCost[]): { ok: true; pools: ResourcePools } | { ok: false; reason: string } {
  const totals = new Map<string, number>();
  for (const cost of costs) totals.set(cost.id, count((totals.get(cost.id) ?? 0) + count(cost.amount)));
  for (const [id, amount] of totals) {
    const pool = Object.prototype.hasOwnProperty.call(pools, id) ? pools[id] : undefined;
    if (!pool || count(pool.current) > count(pool.maximum) || pool.current < amount) return { ok: false, reason: 'Insufficient or invalid resource: ' + id };
  }
  const next = { ...pools };
  for (const [id, amount] of totals) next[id] = { ...pools[id], current: pools[id].current - amount };
  return { ok: true, pools: next };
}

export type Frequency =
  | { kind: 'period'; limit: number; seconds: number }
  | { kind: 'scope'; limit: number; scopeId: string };
export interface UseRecord { key: string; timeSeconds: number; scopeId?: string }
/** Caller supplies stable actor + ability/item/target identity and the current
 * scope token (turn, round, encounter, daily preparations). Periods are rolling. */
export function recordUse(history: readonly UseRecord[], key: string, frequency: Frequency, nowSeconds: number): { ok: true; history: UseRecord[] } | { ok: false; reason: string } {
  count(frequency.limit); count(nowSeconds);
  if (frequency.kind === 'period' && count(frequency.seconds) === 0) throw new Error('Frequency period must be positive');
  const matching = history.filter(e => e.key === key && (frequency.kind === 'scope' ? e.scopeId === frequency.scopeId : e.timeSeconds > nowSeconds - frequency.seconds && e.timeSeconds <= nowSeconds));
  if (matching.length >= frequency.limit) return { ok: false, reason: 'Frequency exhausted: ' + key };
  return { ok: true, history: [...history, { key, timeSeconds: nowSeconds, ...(frequency.kind === 'scope' ? { scopeId: frequency.scopeId } : {}) }] };
}

export type ResourceRecovery={id:string;amount:number|'full'};
/** Recovery is explicit per resource. Focus recovery does not refill daily
 * uses or slots. A/H supply the applicable rest or recharge event and identity. */
export function recoverResourcePools(pools:ResourcePools,recoveries:readonly ResourceRecovery[]):{ok:true;pools:ResourcePools}|{ok:false;reason:string}{
  for(const recovery of recoveries){
    const p=Object.prototype.hasOwnProperty.call(pools,recovery.id)?pools[recovery.id]:undefined;
    if(!p||count(p.current)>count(p.maximum))return {ok:false,reason:'Invalid recovery resource: '+recovery.id};
    if(recovery.amount!=='full')count(recovery.amount);
  }
  const next={...pools};
  for(const r of recoveries){
    const p=next[r.id];next[r.id]={...p,current:r.amount==='full'?p.maximum:Math.min(p.maximum,p.current+r.amount)};
  }
  return {ok:true,pools:next};
}

/** Recharge measured in actor turn starts. Roll interval once on committed use;
 * pass monotonically increasing actor turn index, not shared round number. */
export interface RechargeTimer {key:string;readyTurn:number}
export function startRecharge(key:string,currentTurn:number,delayRounds:number):RechargeTimer[]{
  count(currentTurn);count(delayRounds);
  if(!key||delayRounds===0)throw new Error('Invalid recharge');
  return [{key,readyTurn:count(currentTurn+delayRounds)}];
}
export function rechargeReady(timers:readonly RechargeTimer[],key:string):boolean{
  return !timers.some(t=>t.key===key);
}
export function advanceRecharge(timers:readonly RechargeTimer[],currentTurn:number):RechargeTimer[]{
  count(currentTurn);return timers.filter(t=>t.readyTurn>currentTurn);
}
/** Preserve independent cooldowns and reject use while on cooldown. */
export function commitRecharge(timers:readonly RechargeTimer[],key:string,currentTurn:number,delayRounds:number):RechargeTimer[]{
  const active=advanceRecharge(timers,currentTurn);
  if(!rechargeReady(active,key))throw new Error('Ability is recharging');
  return [...active,...startRecharge(key,currentTurn,delayRounds)];
}

/** Recover a bounded meter through the same resource recovery arithmetic.
 * Report actual applied change; surplus is not carried into another pool. */
export function increaseBoundedMeter(pool:ResourcePool,amount:number){
 const recovered=recoverResourcePools({meter:pool},[{id:'meter',amount}]);
 if(!recovered.ok)return;
 const next=recovered.pools.meter;
 return {pool:next,applied:next.current-pool.current,full:next.current===next.maximum};
}
/** One or more regular actions can be owned by each independently active
 * component. No quickened or reaction pool is invented for machinery. */
export interface ComponentActionGrant {id:string;actions:number}
export function componentActionBudget(grants:readonly ComponentActionGrant[],inactiveIds:readonly string[]){
 const ids=new Set(grants.map(g=>g.id)),inactive=new Set(inactiveIds);
 if(ids.size!==grants.length||inactive.size!==inactiveIds.length||grants.some(g=>!g.id||!Number.isSafeInteger(g.actions)||g.actions<0)||
    inactiveIds.some(id=>!ids.has(id)))return;
 const active=grants.filter(g=>!inactive.has(g.id)),regular=active.reduce((sum,g)=>sum+g.actions,0);
 if(!Number.isSafeInteger(regular))return;
 const pool:ActionPool={regular,quickened:0,quickenedActions:[],reactionAvailable:false};
 return {active,pool};
}
