/** Stable, engine-neutral contracts. Do not import React or legacy combat state here. */
export type RuleId = string;
export type EntityId = string;
export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };
export type SourceKind = 'basic' | 'skill' | 'feat' | 'spell' | 'item' | 'creature' | 'condition' | 'class' | 'ancestry' | 'hazard';
export interface RuleSource {
  readonly id: RuleId;
  readonly kind: SourceKind;
  readonly name: string;
  readonly edition?: 'remaster' | 'legacy';
  readonly origin?: string;
}
export interface TraitRef {
  readonly id: string;
  readonly parameter?: string | number;
}
export type TraitDomain = 'action' | 'weapon' | 'spell' | 'effect' | 'creature';
export type TraitSets = Readonly<Partial<Record<TraitDomain, readonly TraitRef[]>>>;
/** A complete numeric fact is a finite scalar or an explicitly complete finite list. */
export type NumericOperand = { readonly fact: string } | { readonly constant: number };
export type NumericComparison = { readonly operator: 'gt' | 'gte' | 'lt' | 'lte'; readonly left: NumericOperand; readonly right: NumericOperand };
export type Predicate =
  | { readonly all: readonly Predicate[] }
  | { readonly any: readonly Predicate[] }
  | { readonly not: Predicate }
  | { readonly option: string }
  | { readonly trait: { readonly domain: TraitDomain; readonly id: string; readonly parameter?: string | number } }
  | { readonly fact: string; readonly equals: Json }
  | { readonly numeric: NumericComparison };
/** E creates child instances within the root transaction; callers cannot authorize a child by inventing a request. */
export interface ActionInstance {
  readonly id: string;
  readonly rootId: string;
  readonly actionId: RuleId;
  readonly actorId: EntityId;
  readonly mode: 'ordinary' | 'subordinate' | 'reaction';
  readonly parentId?: string;
}
/** A check/damage occurrence has its own subject and opposing entity.
 * The actor of the root action is not necessarily the creature rolling a save.
 * Scope is created by trusted execution adapters, never external action requests.
 */
export interface RuleRollScope {
  readonly id: string;
  readonly kind: 'attack' | 'save' | 'skill' | 'perception' | 'flat' | 'damage' | 'other';
  readonly selector: string;
  readonly subjectId: EntityId;
  readonly opposingId?: EntityId;
  readonly effectId?: RuleId;
}
export interface RuleContext {
  readonly actorId: EntityId;
  readonly targetIds: readonly EntityId[];
  readonly source: RuleSource;
  readonly actionId: RuleId;
  readonly traits: TraitSets;
  readonly options: readonly string[];
  /** Facts must be derived from the current authoritative snapshot, never caller-supplied assertions. */
  readonly facts: Readonly<Record<string, Json>>;
  /** Named subsets supplied by the authoritative target planner. */
  readonly recipientGroups?: Readonly<Record<string, readonly EntityId[]>>;
  readonly parentActionId?: RuleId;
  readonly instance?: ActionInstance;
  readonly roll?: RuleRollScope;
}
/** A named prerequisite or inherited restriction. Predicate is true when legal. */
export interface RuleRequirement {
  readonly id: RuleId;
  readonly predicate: Predicate;
  readonly source?: RuleSource;
  readonly message?: string;
}
export interface RuleCost {
  readonly id: RuleId;
  readonly resource: string;
  readonly amount: number;
}
export interface RuleElement {
  readonly id: RuleId;
  readonly type: string;
  readonly source: RuleSource;
  readonly predicate?: Predicate;
  readonly data: Readonly<Record<string, Json>>;
}
/** Declarative branch over a preceding registered effect's typed outcome.
 * The runtime handler owns the outcome domain; content only selects values.
 * Unknown, missing or forward dependencies fail preflight. */
export interface EffectOutcomeTest {
  readonly effectId: RuleId;
  readonly outcomes: readonly string[];
}
export interface EffectOutcomeGate extends EffectOutcomeTest {
  /** Additional distinct preceding producers; every test must match. */
  readonly and?: readonly EffectOutcomeTest[];
}
export interface EffectDefinition {
  readonly id: RuleId;
  readonly type: string;
  readonly traits?: readonly TraitRef[];
  readonly when?: EffectOutcomeGate;
  /** Named numeric output of a preceding native occurrence. */
  readonly read?: {readonly effectId:RuleId;readonly output:string};
  /** Target scope repeats this primitive for each authoritative target, not each action. */
  readonly scope?: 'action' | 'target';
  readonly recipientGroup?: string;
  /** Earlier action-wide native recipient selection, restricting this leaf's candidate roster. */
  readonly selectedBy?: RuleId;
  readonly data: Readonly<Record<string, Json>>;
}
export interface ActionDefinition {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly traits: TraitSets;
  readonly costs: readonly RuleCost[];
  readonly target: { readonly min: number; readonly max: number; readonly rangeFeet?: number; readonly kind: string; readonly groups?: readonly {readonly key:string;readonly min:number;readonly max:number;readonly repeat?:true}[]; readonly groupOverlap?: 'allow'|'disjoint' };
  /** Bare predicates remain supported for early Wave 1 callers; new rules must use named requirements. */
  readonly requirements?: readonly (RuleRequirement | Predicate)[];
  readonly effects: readonly EffectDefinition[];
  readonly elements?: readonly RuleElement[];
  readonly exceptions?: readonly RuleException[];
  /** A known but not fully automated definition must not silently execute. */
  readonly automation: 'automated' | 'partial' | 'manual';
}
export type ModifierType = 'circumstance' | 'status' | 'item' | 'untyped' | 'proficiency';
export interface RuleModifier {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly selector: string;
  readonly type: ModifierType;
  readonly value: number;
  readonly predicate?: Predicate;
  /** Foundry modifier slug, the only handle an AdjustModifier may target. */
  readonly slug?: string;
}
export type ExceptionDomain = 'restriction' | 'cost' | 'modifier' | 'trigger';
export interface RuleException {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly domain: ExceptionDomain;
  /** Exact rule ID, never a wildcard or a trait-wide exemption. */
  readonly targetRuleId: RuleId;
  readonly predicate?: Predicate;
  /** Explicit authored precedence; equal-priority conflicting values fail closed. */
  readonly priority: number;
  readonly operation: { readonly type: 'suppress' } | { readonly type: 'replace'; readonly value: Json };
}
export interface RuleIssue {
  readonly code: string;
  readonly ruleId: RuleId;
  readonly message: string;
  readonly source?: RuleSource;
}
export interface RuleTrace {
  readonly phase: string;
  readonly ruleId: RuleId;
  readonly outcome: 'applied' | 'suppressed' | 'rejected' | 'observed';
  readonly detail: string;
  readonly source?: RuleSource;
}
export interface StateChange {
  readonly id: string;
  readonly type: string;
  readonly entityId: EntityId;
  readonly source: RuleSource;
  readonly data: Readonly<Record<string, Json>>;
}
export const ruleEventTypes = [
 'encounter.start', 'encounter.end', 'turn.start', 'turn.end',
 'turn.recover', 'action.declared', 'action.started', 'action.choice',
 'action.completed', 'action.disrupted', 'movement.leave', 'movement.enter',
 'movement.crossReach', 'movement.completed', 'movement.speedLimit', 'check.before', 'check.after',
 'check.degree', 'effect.outcome', 'terrain.update', 'item.interact',
 'damage.before', 'damage.after', 'damage.hpLost', 'condition.apply',
 'condition.increase', 'condition.reduce', 'condition.remove', 'creature.dying',
 'creature.unconscious', 'creature.defeated', 'exploration.rest', 'exploration.dailyPreparations',
 'exploration.elapsed',
] as const;
export type RuleEventType = typeof ruleEventTypes[number];
export interface RuleEvent {
  readonly id: string;
  readonly type: RuleEventType;
  readonly transactionId: string;
  readonly actorId: EntityId;
  readonly actionId: RuleId;
  readonly targetIds: readonly EntityId[];
  readonly parentEventId?: string;
  /** Root and child execution identities are distinct from definition IDs. */
  readonly instance?: ActionInstance;
  readonly data: Readonly<Record<string, Json>>;
}
/** Choice IDs are scoped to an explicit reaction window. Null choice means decline. */
export interface ReactionDecision {
  readonly id: string;
  readonly transactionId: string;
  readonly windowId: string;
  readonly choiceId: string | null;
}
export interface ReactionChoice {
  readonly id: string;
  readonly reactorId: EntityId;
  readonly eventId: string;
  readonly actionId: RuleId;
  /** Ordinary decisions share the existing continuation transport, but do not
   * spend a reaction. A missing decision label is a legacy reaction offer. */
  readonly decisionLabel?: string;
  /** Optional display-only map anchor for a source-authorized ordinary choice. */
  readonly decisionTargetId?: EntityId;
}
export type ContinuationPhase = 'start' | 'resolution';
export type EventResolution =
  | { readonly status: 'continue' | 'disrupted'; readonly changes: readonly StateChange[]; readonly events: readonly RuleEvent[]; readonly trace: readonly RuleTrace[] }
  | { readonly status: 'pending'; readonly choices: readonly ReactionChoice[]; readonly continuation: Json;
      /** Required by the resumable resolver; legacy synchronous ports may omit it. */
      readonly windowId?: string;
      /** Legitimate partial effects before the choice; applied once to working state. */
      readonly changes?: readonly StateChange[];
      readonly events?: readonly RuleEvent[];
      readonly trace?: readonly RuleTrace[] };
export interface RandomSource { next(): number; }
export interface ActionRequest {
  readonly id: string;
  readonly actionId: RuleId;
  readonly actorId: EntityId;
  readonly targetIds: readonly EntityId[];
  readonly choices?: Readonly<Record<string, Json>>;
}
export interface ActionAvailability {
  readonly allowed: boolean;
  readonly issues: readonly RuleIssue[];
  readonly trace: readonly RuleTrace[];
}
export interface ResolutionOutput {
  readonly changes: readonly StateChange[];
  readonly events: readonly RuleEvent[];
  readonly trace: readonly RuleTrace[];
}
/** Providers return only mechanically applicable contributions for this context.
 * IDs identify occurrences (including owner/instance when necessary), not just compendium names.
 */
/** Check-local, source-owned improvement candidate. The check owner selects
 * applicable operations against its original degree and settles them once. */
export interface RuleDegreeAdjustment {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly from: readonly ('criticalFailure' | 'failure' | 'success' | 'criticalSuccess')[];
  /** Exactly one of shift or to. Native checks settle them once, in order. */
  readonly shift?: -2 | -1 | 1 | 2;
  readonly to?: 'criticalFailure' | 'failure' | 'success' | 'criticalSuccess';
}
/** Statistic-local change to a slugged modifier. The native statistic owner
 * matches the slug against its own candidates and settles priority. */
export interface RuleModifierAdjustment {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly selector: string;
  readonly slug: string;
  readonly mode: 'add' | 'subtract' | 'multiply' | 'upgrade' | 'downgrade' | 'override';
  readonly value: number;
}
/** Check-local text for the roll card. A note never changes state; any
 * mechanic it describes needs its own element or native owner. */
export interface RuleNote {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly selector: string;
  readonly text: string;
  readonly title?: string;
  readonly outcomes?: readonly ('criticalFailure' | 'failure' | 'success' | 'criticalSuccess')[];
}
/** A bound immunity candidate; the native mitigation owner applies it. */
export interface RuleImmunity {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly type: string;
  readonly exceptions?: readonly string[];
}
/** An ephemeral option from an exact owned occurrence, not persisted actor state. */
export interface RuleRollOption {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly option: string;
}
/** A check-local, already bound damage term. The native damage owner rolls,
 * applies critical policy, and settles packets. No dice are rolled here. */
export interface RuleDamageDice {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly count: number;
  readonly sides: number;
  readonly type: string;
  readonly category: 'ordinary' | 'precision' | 'persistent';
  readonly criticalOnly: boolean;
  readonly doubleOnCritical?: boolean;
}
/** Replace the sides of an existing base dice term; this does not add dice,
 * change flat bonuses, or roll anything. The native formula owner settles it. */
export interface RuleDiceSizeOverride {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly selector: string;
  readonly sides: number;
}
/** Pinned, read-only acquisition edge; native grant graph owns expansion. */
export interface RuleItemGrant {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly targetId: RuleId;
}
/** A bound damage defense candidate, not a second mitigation operation. */
export interface RuleDamageDefense {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly kind: 'resistance' | 'weakness';
  readonly require: readonly string[];
  readonly value: number;
  readonly exceptions?: readonly string[];
  readonly doubleVs?: readonly string[];
}
/** Read-only actor value projection. A native consumer owns interpretation;
 * the registry never writes an arbitrary Foundry document path. */
export interface RuleActorValue {
  readonly id: RuleId;
  readonly source: RuleSource;
  readonly selector: 'off-guard-protection-level' | 'recovery-dc-base' | 'flanking-gang-up' | 'breath-capacity' | 'dying-maximum' | 'versatile-vials-max';
  readonly mode: 'override' | 'subtract' | 'add' | 'upgrade';
  readonly value: number;
}
export interface RuleContributions {
  readonly itemGrants?: readonly RuleItemGrant[];
  readonly actorValues?: readonly RuleActorValue[];
  readonly damageDefenses?: readonly RuleDamageDefense[];
  readonly damageDice?: readonly RuleDamageDice[];
  readonly diceSizeOverrides?: readonly RuleDiceSizeOverride[];
  readonly rollOptions?: readonly RuleRollOption[];
  readonly degreeAdjustments?: readonly RuleDegreeAdjustment[];
  readonly modifierAdjustments?: readonly RuleModifierAdjustment[];
  readonly notes?: readonly RuleNote[];
  readonly immunities?: readonly RuleImmunity[];
  readonly elements?: readonly RuleElement[];
  readonly modifiers?: readonly RuleModifier[];
  readonly exceptions?: readonly RuleException[];
  readonly requirements?: readonly RuleRequirement[];
  readonly issues?: readonly RuleIssue[];
}
export interface RuleElementHandler {
  readonly type: string;
  /** Pure translation/collection; execution is delegated to the owning subsystem. */
  collect(element: RuleElement, context: RuleContext): Omit<RuleContributions, 'elements'>;
}

/** Shared scheduling vocabulary; owning native transactions invoke these
 * phases explicitly. These names do not register callbacks or authorize state writes. */
export const contributionPhases = [
  'acquisition','reevaluation','base-preparation','derived-preparation',
  'before-action','before-roll','degree-outcome','damage-assembly','damage-mitigation',
  'after-resolution','turn-start','turn-end','round-start','round-end','expiration','removal',
] as const;
export type ContributionPhase = typeof contributionPhases[number];
export type ContributionSelectorDomain = 'actor'|'item'|'action'|'roll'|'event';
export type ContributionOwnerRole = 'subject'|'action-actor'|'opposing';
export interface ContributionScope {
  readonly domain: ContributionSelectorDomain;
  readonly selectors: readonly string[];
  readonly ownerRole: ContributionOwnerRole;
  readonly itemScope?: 'source-item';
}
/** A lifecycle receipt refers to the actual native transition; it is not a
 * clock or an independently executable event. F owns persistence/settlement. */
export interface ContributionLifecycleReceipt {
  readonly phase: ContributionPhase;
  readonly event: RuleEvent;
  /** For turn/round phases the actual boundary actor, which can differ from the recipient. */
  readonly boundaryActorId?: EntityId;
}

/** The Unified IR (docs/COMPOSITION_QUICK_REF.md): one compiled record per
 * pinned source. `partial` keeps every clause it cannot execute. */
export type CompiledStatus = 'automated' | 'partial' | 'uncompiled' | 'dni';
export interface CompiledTrigger {
  readonly id: RuleId;
  readonly event: RuleEventType;
  readonly activation: 'automatic' | 'reaction' | 'free-action';
  /** One of this entry's own actions. */
  readonly actionId: RuleId;
  readonly predicate?: Predicate;
}
export interface CompiledResource {
  readonly id: RuleId;
  /** Pool per owner, or separately per owner and source instance. */
  readonly scope: 'owner' | 'source';
  readonly max: number;
  readonly recovery:
    | { readonly kind: 'daily-preparations' | 'encounter' | 'round' | 'turn' | 'never' }
    | { readonly kind: 'seconds'; readonly seconds: number };
}
export interface CompiledEntry {
  readonly sourceId: RuleId;
  readonly sourceKind: SourceKind;
  readonly status: CompiledStatus;
  readonly unresolvedClauses: readonly string[];
  readonly rules: readonly RuleElement[];
  readonly actions: readonly ActionDefinition[];
  readonly triggers: readonly CompiledTrigger[];
  readonly resources: readonly CompiledResource[];
  /** How a worn item is worn. Its rules apply only while it is, and only while
   * invested if it can be. */
  readonly worn?: { readonly usage: string; readonly invested: boolean; readonly publication: string };
}
