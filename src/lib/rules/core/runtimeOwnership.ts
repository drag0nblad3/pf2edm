import type { ContributionPhase, ContributionScope, ContributionSelectorDomain, ContributionLifecycleReceipt, RuleTrace, Json, Predicate, RuleContext, RuleIssue, RuleModifier, RuleSource, TraitDomain } from './contracts';
import { contributionPhases } from './contracts';
import { rollOptionOutputs, type RollOptionPayload } from './runtimeRollOptions';
import { isRecord, equalJson, isPredicate, matchesPredicate, isJson, numericComparisonComplete } from './predicates';
import { stackModifiers, type NumericModifier } from '../resolution/modifiers';
import { resolveContextualNumber, type ContextualNumber } from './contextualNumbers';

/** Stable compiler provenance, independent of the runtime acquisition/application. */
export interface SourceOccurrence {
  readonly source: RuleSource;
  readonly revision: string;
  readonly path: string;
}
/** A projection from authoritative character/equipment/grant/effect state.
 * The acquisition ID must survive a save/load. Never derive it from a name
 * or array position. Grant eligibility and effect clocks remain native-owned. */
export interface RuntimeSource {
  readonly ownerId: string;
  readonly instanceId: string;
  readonly documentId: string;
  readonly kind: 'intrinsic' | 'equipment' | 'grant' | 'effect';
  readonly activation: 'active' | 'inactive' | 'unknown';
  readonly itemInstanceId?: string;
  /** Verified persistent application origin; never inferred from the current action. */
  readonly originId?: string;
}
const nonempty = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;
export function sourceOccurrenceId(occurrence: SourceOccurrence, source: RuntimeSource): string {
  if (![occurrence.source.id, occurrence.source.origin, occurrence.revision, occurrence.path,
    source.ownerId, source.instanceId, source.documentId].every(nonempty) ||
    occurrence.source.id !== source.documentId) throw Error('Invalid source occurrence binding');
  return JSON.stringify([source.ownerId, source.instanceId, occurrence.source.id, occurrence.revision, occurrence.path]);
}

/** Completeness is per exact option, not a blanket assertion that all absent
 * Foundry options are false. The snapshot adapter must produce these facts. */
export interface RuntimeActorFacts {
  readonly level?:number;
  readonly currentHp?:number;
  readonly maxHp?:number;
}
export interface RuntimeContext {
  readonly context: RuleContext;
  readonly selectors: readonly string[];
  readonly knownOptions: readonly string[];
  readonly completeTraits: readonly TraitDomain[];
  readonly itemInstanceId?: string;
  /** Authoritative bounded actor snapshot, populated by the combat adapter. */
  readonly actorFactsById?: Readonly<Record<string,RuntimeActorFacts>>;
}
export function predicateContextComplete(predicate: Predicate | undefined, scope: RuntimeContext): boolean {
  if (predicate === undefined) return true;
  if (!isPredicate(predicate)) return false;
  const inspect = (p: Predicate): boolean => {
    if ('all' in p) return p.all.every(inspect);
    if ('any' in p) return p.any.every(inspect);
    if ('not' in p) return inspect(p.not);
    if ('option' in p) return scope.knownOptions.includes(p.option);
    if ('numeric' in p) return numericComparisonComplete(p.numeric,scope.context);
    if ('trait' in p) return scope.completeTraits.includes(p.trait.domain);
    return Object.hasOwn(scope.context.facts, p.fact) && isJson(scope.context.facts[p.fact]);
  };
  return inspect(predicate);
}
/** No parallel predicate evaluator: validate complete leaves, then call native.
 * Unknown is distinct from false even inside a negation or short-circuit. */
export function evaluateRuntimePredicate(predicate: Predicate | undefined, scope: RuntimeContext): boolean | undefined {
  return predicateContextComplete(predicate, scope) ? matchesPredicate(predicate, scope.context) : undefined;
}
export function runtimeFact(scope: RuntimeContext, name: string): Json | undefined {
  return Object.hasOwn(scope.context.facts, name) && isJson(scope.context.facts[name]) ? scope.context.facts[name] : undefined;
}

/** Bind each contribution to its verified acquisition/application. Source
 * origin may differ from both the action actor and the roll subject.
 * Never retain source-specific facts from another row or previous roll.
 * Native effect membership supplies originId; an unknown origin stays unknown. */
export function bindRuntimeSourceContext(scope:RuntimeContext,occurrence:SourceOccurrence,source:RuntimeSource):RuntimeContext{
  sourceOccurrenceId(occurrence,source);
  const facts:Record<string,Json>=Object.create(null);
  for(const [key,value] of Object.entries(scope.context.facts)){
    if(key!=='source:owner-id'&&key!=='source:instance-id'&&!key.startsWith('source-origin:'))facts[key]=value;
  }
  if(source.activation==='active'){
    facts['source:owner-id']=source.ownerId;
    facts['source:instance-id']=source.instanceId;
    if(source.kind==='effect'&&nonempty(source.originId)&&scope.actorFactsById&&Object.hasOwn(scope.actorFactsById,source.originId)){
      const origin=scope.actorFactsById[source.originId];
      facts['source-origin:id']=source.originId;
      if(Number.isSafeInteger(origin.level)&&origin.level!>=-1)facts['source-origin:level']=origin.level!;
      if(Number.isSafeInteger(origin.currentHp)&&origin.currentHp!>=0)facts['source-origin:hp:current']=origin.currentHp!;
      if(Number.isSafeInteger(origin.maxHp)&&origin.maxHp!>0)facts['source-origin:hp:max']=origin.maxHp!;
    }
  }
  return {...scope,context:{...scope.context,source:occurrence.source,facts}};
}

export interface OwnedModifier {
  readonly occurrence: SourceOccurrence;
  readonly acquisition: RuntimeSource;
  readonly modifier: Omit<RuleModifier,'value'> & {readonly value:number|ContextualNumber};
  /** Only disjoint, reviewed contributions are eligible. Native replacements
   * require separate approval and must not run in parallel with the original. */
  readonly ownership: 'disjoint' | 'native-owned' | 'unresolved';
  readonly itemScope?: 'source-item';
}
export interface ModifierProjection { readonly candidates: readonly NumericModifier[]; readonly issues: readonly RuleIssue[] }

/** Collect already-compiled native modifiers for a single trusted roll.
 * Root actor is preserved; ownership follows the roll subject (e.g. a save).
 * No grants are created, no equipment state or duration is inferred. */
export function projectOwnedModifiers(scope: RuntimeContext, rows: readonly OwnedModifier[]): ModifierProjection {
  const candidates: NumericModifier[] = [], issues: RuleIssue[] = [];
  const seen = new Map<string,{row:OwnedModifier;selectors:Set<string>}>();
  const sameValue=(a:unknown,b:unknown)=>a===b||(isJson(a)&&isJson(b)&&equalJson(a,b));
  const subject = scope.context.roll?.subjectId;
  if (!nonempty(subject) || !nonempty(scope.context.roll?.id) ||
      !scope.selectors.includes(scope.context.roll!.selector)) {
    return { candidates, issues: [{ code: 'unbound-roll', ruleId: scope.context.actionId, message: 'Explicit roll subject and selector required' }] };
  }
  for (const row of rows) {
    const { occurrence, acquisition, modifier } = row;
    if (acquisition.ownerId !== subject || !scope.selectors.includes(modifier.selector)) continue;
    let id: string;
    try { id = sourceOccurrenceId(occurrence, acquisition); }
    catch { issues.push({ code: 'invalid-source', ruleId: modifier.id, source: modifier.source, message: 'Invalid occurrence provenance' }); continue; }
    const issue = (code: string, message: string) => issues.push({ code, ruleId: id, source: occurrence.source, message });
    // One occurrence may have distinct matching selector aliases. Coalesce
    // identical semantics, but reject duplicate identical selectors or
    // conflicting payload/ownership metadata instead of choosing first.
    const previous=seen.get(id);
    if(previous){
      const p=previous.row;
      if(previous.selectors.has(modifier.selector)||p.modifier.id!==modifier.id||
        p.modifier.source.id!==modifier.source.id||p.modifier.source.origin!==modifier.source.origin||
        p.modifier.type!==modifier.type||!sameValue(p.modifier.value,modifier.value)||
        !sameValue(p.modifier.predicate,modifier.predicate)||p.ownership!==row.ownership||
        p.itemScope!==row.itemScope||p.acquisition.kind!==acquisition.kind||
        p.acquisition.activation!==acquisition.activation||p.acquisition.itemInstanceId!==acquisition.itemInstanceId||p.acquisition.originId!==acquisition.originId){
        issue('duplicate-occurrence','Conflicting or repeated occurrence selector');
      }
      previous.selectors.add(modifier.selector);
      continue;
    }
    seen.set(id,{row,selectors:new Set([modifier.selector])});
    if (modifier.source.id !== occurrence.source.id || modifier.source.origin !== occurrence.source.origin ||
      (typeof modifier.value==='number'&&!Number.isSafeInteger(modifier.value)) || !['status','item','circumstance','untyped','proficiency'].includes(modifier.type)) {
      issue('invalid-modifier', 'Native modifier and provenance must agree'); continue;
    }
    if (acquisition.activation === 'inactive') continue;
    if (acquisition.activation !== 'active') { issue('unknown-activation', 'Source lifecycle not authoritative'); continue; }
    if (row.ownership !== 'disjoint') { issue('unresolved-ownership', 'No reviewed disjoint mechanical contribution'); continue; }
    if (row.itemScope === 'source-item') {
      if (!nonempty(acquisition.itemInstanceId) || !nonempty(scope.itemInstanceId)) {
        issue('unbound-item', 'Source and roll item identities required'); continue;
      }
      if (acquisition.itemInstanceId !== scope.itemInstanceId) continue;
    }
    const bound = bindRuntimeSourceContext(scope,occurrence,acquisition);
    const matches = evaluateRuntimePredicate(modifier.predicate, bound);
    if (matches === undefined) { issue('unknown-predicate', 'Predicate context is incomplete or malformed'); continue; }
    if (matches) {
      const result=typeof modifier.value==='number'?{ok:true as const,value:modifier.value}:resolveContextualNumber(modifier.value,bound);
      if(!result.ok){issue('unresolved-contextual-value',result.reason);continue;}
      candidates.push({ source: id, type: modifier.type, value: result.value });
    }
  }
  // Do not allow a partial result to reach a live roll.
  return { candidates: issues.length ? [] : candidates, issues };
}

/** Baked totals require their COMPLETE original candidate decomposition.
 * An omitted decomposition is unknown, not an empty list. Current native
 * candidates must be reconstructed from current authoritative state, including
 * any still-active baked contributions. Never simply subtract a listed bonus. */
export type StatisticBaseline =
  | { readonly kind: 'unknown' }
  | { readonly kind: 'unmodified'; readonly total: number }
  | { readonly kind: 'baked'; readonly total: number; readonly candidates: readonly NumericModifier[] };

export type StatisticReconciliation =
  | { readonly ok: true; readonly total: number; readonly unmodified: number; readonly stacked: ReturnType<typeof stackModifiers> }
  | { readonly ok: false; readonly reason: string };

export function reconcileOwnedStatistic(baseline: StatisticBaseline, currentNative: readonly NumericModifier[],
  projection: ModifierProjection): StatisticReconciliation {
  if (baseline.kind === 'unknown') return { ok: false, reason: 'unknown-baseline' };
  if (projection.issues.length) return { ok: false, reason: 'unresolved-projection' };
  const baked = baseline.kind === 'baked' ? baseline.candidates : [];
  const current = [...currentNative, ...projection.candidates];
  const valid = (rows: readonly NumericModifier[]) => rows.every(m => nonempty(m.source) &&
    Number.isSafeInteger(m.value) && ['status','item','circumstance','untyped','proficiency'].includes(m.type)) &&
    new Set(rows.map(m => m.source)).size === rows.length;
  if (!Number.isSafeInteger(baseline.total) || !valid(baked) || !valid(current)) return { ok: false, reason: 'invalid-or-duplicate-candidate' };
  // A claimed disjoint occurrence cannot simultaneously be a baked contribution.
  if (projection.candidates.some(c => baked.some(b => b.source === c.source))) return { ok: false, reason: 'baked-source-overlap' };
  const unmodified = baseline.total - stackModifiers(baked).total;
  const stacked = stackModifiers(current);
  const total = unmodified + stacked.total;
  if (![unmodified, total].every(Number.isSafeInteger)) return { ok: false, reason: 'invalid-total' };
  return { ok: true, total, unmodified, stacked };
}

/** Published Worker A contract. The payload map is extended by the owning
 * native subsystem only after its typed handler and semantics are agreed.
 * A compiler candidate is NOT an authorized RuntimeContribution. */
export interface RuntimeContributionPayloads {
  readonly modifier: { readonly type: RuleModifier['type']; readonly value: number|ContextualNumber };
  readonly 'roll-option': RollOptionPayload;
}
export type RuntimeContributionKind = keyof RuntimeContributionPayloads;
export type RuntimeContribution = {
  [K in RuntimeContributionKind]: {
    readonly kind: K;
    readonly occurrence: SourceOccurrence & { readonly fingerprint: string };
    readonly acquisition: RuntimeSource;
    readonly ownership: OwnedModifier['ownership'];
    readonly scope: ContributionScope;
    readonly phase: ContributionPhase;
    readonly priority: number;
    readonly predicate?: Predicate;
    readonly payload: RuntimeContributionPayloads[K];
  }
}[RuntimeContributionKind];
/** Domains are populated by a native caller, never a compiler or ActionRequest.
 * Subject follows the actual roll where present, otherwise the explicit
 * native subject (e.g. the actor whose preparation is being performed). */
export interface RuntimeDispatchContext {
  readonly phase: ContributionPhase;
  readonly scope: RuntimeContext;
  readonly subjectId: string;
  readonly domains: Readonly<Partial<Record<ContributionSelectorDomain, readonly string[]>>>;
  readonly lifecycle?: ContributionLifecycleReceipt;
}
export interface DeferredContribution {
  readonly id: string;
  readonly row: RuntimeContribution;
}
export interface DeferredContributionCollection {
  readonly deferred: readonly DeferredContribution[];
  readonly issues: readonly RuleIssue[];
  readonly trace: readonly RuleTrace[];
}
const ownerRoles = new Set(['subject','action-actor','opposing']);
const selectorDomains = new Set(['actor','item','action','roll','event']);
const lifecyclePhases = new Set<ContributionPhase>(['turn-start','turn-end','round-start','round-end','expiration','removal']);
const fingerprintValid=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
/** Round receipts are tied to native turn boundaries; only F may determine
 * whether that boundary also advances the round. No independent clock. */
function lifecycleReceiptMatches(phase:ContributionPhase,receipt:ContributionLifecycleReceipt|undefined):boolean{
  if(!receipt)return !lifecyclePhases.has(phase);
  if(receipt.phase!==phase||!nonempty(receipt.event?.id)||!nonempty(receipt.event?.transactionId))return false;
  if(phase==='turn-start'||phase==='round-start'||phase==='turn-end'||phase==='round-end'){
    const expected=phase.endsWith('-start')?'turn.start':'turn.end';
    return receipt.event.type===expected&&nonempty(receipt.boundaryActorId)&&receipt.event.actorId===receipt.boundaryActorId;
  }
  // Expiration/removal may be caused by several native event families.
  // The owning handler must prove the actual removal/expiration transition.
  return true;
}
const compareId = (a:string,b:string) => a<b?-1:a>b?1:0;
const validSelectors = (selectors:readonly string[],allowEmpty=false) =>
  Array.isArray(selectors) && (allowEmpty||selectors.length>0) &&
  Array.from(selectors).every(nonempty) && new Set(selectors).size===selectors.length;
function validContributionPayload(row:RuntimeContribution):boolean {
  const payload:unknown=row.payload;
  if(!isRecord(payload))return false;
  if(row.kind==='modifier'){
    return Object.keys(payload).length===2&&typeof payload.type==='string'&&['status','item','circumstance','untyped','proficiency'].includes(payload.type)&&
      (typeof payload.value==='number'?Number.isSafeInteger(payload.value):isRecord(payload.value)&&isJson(payload.value));
  }
  if(row.kind==='roll-option'){
    return Object.keys(payload).every(k=>['option','toggle','suboptions'].includes(k))&&
      rollOptionOutputs(row.payload)!==undefined;
  }
  return false;
}
/** Collect deferred contributions for exactly one native phase. This is a
 * preflight, not a second predicate evaluator or a mutation dispatcher.
 * Predicates are evaluated by the owning projector after its dependencies
 * settle (notably RollOption). A multi-selector occurrence is collected once.
 * Runtime activation and ownership must be furnished by the native adapter.
 * This internal typed boundary requires independently matched archive fingerprints
 * and reviewed activation receipts (e.g. projectReviewedRoll); a syntactically
 * valid hash or compiler declaration is not proof. Payload validation here is
 * structural; numeric facts and full semantic validation belong to the handler. */
export function collectDeferredContributions(dispatch:RuntimeDispatchContext,rows:readonly RuntimeContribution[]):DeferredContributionCollection {
  const issues:RuleIssue[]=[], trace:RuleTrace[]=[], deferred:DeferredContribution[]=[];
  const {scope,phase,subjectId,domains,lifecycle}=dispatch;
  const block=(ruleId:string,code:string,message:string,source?:RuleSource)=>{
    issues.push({ruleId,code,message,source});
    trace.push({phase,ruleId,outcome:'rejected',detail:message,source});
  };
  if(!contributionPhases.includes(phase)||!nonempty(subjectId)||
    (scope.context.roll&&scope.context.roll.subjectId!==subjectId)||
    !lifecycleReceiptMatches(phase,lifecycle)){
    block(scope.context.actionId,'invalid-dispatch-context','Native phase, subject and lifecycle receipt must agree');
    return {deferred,issues,trace};
  }
  const seen=new Set<string>();
  for(const row of rows){
    if(row.phase!==phase)continue;
    const {occurrence,acquisition}=row;
    const owner=row.scope.ownerRole==='subject'?subjectId:row.scope.ownerRole==='action-actor'?scope.context.actorId:scope.context.roll?.opposingId;
    if(!ownerRoles.has(row.scope.ownerRole)||!selectorDomains.has(row.scope.domain)||!validSelectors(row.scope.selectors)){
      block(occurrence.path,'invalid-contribution-scope','Unsupported role, domain or selector inventory',occurrence.source);continue;
    }
    if(!owner){
      block(occurrence.path,'unbound-contribution-owner','Required role is not bound',occurrence.source);continue;
    }
    if(acquisition.ownerId!==owner)continue;
    const selectors=row.scope.domain==='roll'?scope.selectors:domains[row.scope.domain];
    if(!selectors||!validSelectors(selectors,true)||(row.scope.domain==='roll'&&(!scope.context.roll||!selectors.includes(scope.context.roll.selector)))){
      block(occurrence.path,'unknown-selector-domain','Selector domain is not authoritative for this phase',occurrence.source);continue;
    }
    if(!row.scope.selectors.some(s=>selectors.includes(s)))continue;
    if(row.scope.domain==='event'&&lifecycle&&!selectors.includes(lifecycle.event.type)){
      block(occurrence.path,'invalid-event-domain','Event selectors must include the actual lifecycle event',occurrence.source);continue;
    }
    let id:string;
    try{id=sourceOccurrenceId(occurrence,acquisition);}catch{
      block(occurrence.path,'invalid-source','Invalid occurrence provenance',occurrence.source);continue;
    }
    if(seen.has(id)){
      block(id,'duplicate-occurrence','Multiple records for one matching occurrence',occurrence.source);continue;
    }
    seen.add(id);
    const observe=(detail:string)=>trace.push({phase,ruleId:id,outcome:'suppressed',detail,source:occurrence.source});
    if(acquisition.activation==='inactive'){observe('Inactive source');continue;}
    if(acquisition.activation!=='active'||row.ownership!=='disjoint'){
      block(id,'unresolved-contribution-ownership','Activation or native ownership unresolved',occurrence.source);continue;
    }
    if(!validContributionPayload(row)){
      block(id,'invalid-contribution-payload','Unsupported contribution kind or malformed native payload',occurrence.source);continue;
    }
    if(!fingerprintValid(occurrence.fingerprint)||!Number.isSafeInteger(row.priority)||
      (row.predicate!==undefined&&!isPredicate(row.predicate))){
      block(id,'invalid-contribution','Invalid source fingerprint, priority or predicate',occurrence.source);continue;
    }
    if(row.scope.itemScope!==undefined){
      if(row.scope.itemScope!=='source-item'||!nonempty(acquisition.itemInstanceId)||!nonempty(scope.itemInstanceId)){
        block(id,'unbound-item','Source and selected item identities required',occurrence.source);continue;
      }
      if(acquisition.itemInstanceId!==scope.itemInstanceId){observe('Different selected item');continue;}
    }
    deferred.push({id,row});
    trace.push({phase,ruleId:id,outcome:'observed',detail:'Deferred to native handler; not applied',source:occurrence.source});
  }
  deferred.sort((a,b)=>a.row.priority-b.row.priority||compareId(a.id,b.id));
  issues.sort((a,b)=>compareId(a.ruleId,b.ruleId)||compareId(a.code,b.code));
  trace.sort((a,b)=>compareId(a.ruleId,b.ruleId)||compareId(a.outcome,b.outcome)||compareId(a.detail,b.detail));
  return {deferred:issues.length?[]:deferred,issues,trace};
}
