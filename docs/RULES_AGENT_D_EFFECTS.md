# Agent D — effects and resources, wave 1

Branch: rules/D-effects. Ownership: rules/effects, rules/resolution/resources.ts and focused tests. No changes to legacy runtime or shared core contracts.

## Legacy inventory and integration handoff

| Existing owner/path | Finding | Replacement or requirement |
| --- | --- | --- |
| combatEngine.ts addOrUpdateCondition/getConditionValue | Same-slot replacement can combine high value with unrelated duration; lookup uses first match | Keep source instances; derive maximum; reduce all; expire independently |
| combatEngine.ts tickConditionDurations | Relative clocks lack a boundary identity | durations.ts uses explicit clock owner/phase or elapsed time; E must dispatch once and preserve ordering |
| combatEngine.ts statusPenalty | Attribute assumptions (e.g. melee = Strength); no provenance | conditionModifiers returns typed candidates; C owns stacking, caller supplies actual attribute/selector |
| TacticalCombatBoard.tsx endTurn | First persistent damage only; success clears every type; damage applied individually | persistentDamage.ts rolls a single multi-type event, then checks recovery per source |
| TacticalCombatBoard.tsx turn recovery | Stunned 1 + slowed 2 loses only one action; quickened pooled unrestricted | resources.ts tracks overlapping losses and restricted extra action |
| TacticalCombatBoard.tsx frightened decay | addOrUpdateCondition takes max so decay can fail | decayFrightened reduces all sources |
| dailyResources.ts, spellcasting.ts | Resource-specific debit paths, some clamp overspend | Atomic resource debit primitive; H adapts existing persistence |
| restTracking.ts | Treat Wounds-specific cooldown clock | Frequency ledger with caller-supplied scope / elapsed seconds |
| conditionBadges.ts | UI independently describes conditions | Keep presentation; H should consume resolved effective values |

## Interfaces and limits

The local types are pure subsystem payloads pending A's contracts, not a competing transaction or persisted combat state. A owns state mutation and idempotence; E owns boundary dispatch and reaction windows; C owns IWR and modifier stacking; H owns the legacy adapter and runtime migration.

Condition identifiers and action IDs are canonical lower-case hyphenated strings; source/instance IDs and the actual check attribute must be supplied by the adapter. Overlapping conditions retain separate duration sources and derive effective values; a general removal removes all instances. Quickened unions eligible single actions but never grants multiple extra actions. Unknown quickened eligibility is surfaced and cannot be spent as unrestricted. Player choice of which action to lose/spend is exposed via a boolean; default preserves flexible actions. Stunned value gained on the actor's turn is handled separately per Player Core errata; caller controls timing.

Persistent damage amount selection uses provably ordered bounds or an explicit choice for ambiguous formula ranges; do not substitute an average silently. Caller provides formula rolls, commits the single multi-type damage event and then runs per-type recovery. Assisted recovery, natural expiration and immunity are not fully wired.

Not complete: affliction stages/onset/exposure and virulent recovery; grabbed flat checks, sensory flat checks, confused/controlled/fleeing action choice, fascinated concentrate restrictions, slowed/quickened edge timing, drained HP changes, dying/wounded recovery, temporary HP, stance lifecycle, generic effect declarations, save migration, event deduplication, and all live integration. Do not declare coverage complete. Source-specific rules may require explicit exceptions via A.

## Verification

Focused fixtures: `bun tests/rules-effects.test.ts` (same standalone convention as existing tests). The connector cannot execute repository commands; local checkout unavailable. CI or local execution is required before merge.

Rules references: Player Core Conditions and Gaining and Losing Actions (https://marketplace.roll20.net/compendium/pf2/List%20of%20Conditions); Paizo official FAQ and errata (https://paizo.com/pathfinder/faq). Verify current errata during integration.

## Wave 2 additions

Affliction lifecycle, vitality and stance primitives now exist with separate focused fixtures (`bun tests/rules-effects-lifecycle.test.ts`). The affliction caller must process overdue boundaries chronologically, not skip directly to a late timestamp; stage effect IDs are declarations, and actual application is delegated to the resolver. Poison re-exposure and virulent saves need RAW verification, including interval behavior and same-stage effects. Vitality does not determine unconsciousness, initiative changes, massive damage, special death thresholds, wounded removal, or ordinary NPC death policy; drained reaching zero HP requires caller handling. Stance requirements, unconsciousness and encounter end must be dispatched by E/H. No runtime integration or test execution yet. The earlier outstanding list describes wave 1 and is partially superseded by these additions.

## Wave 3 additions and RAW corrections

Action disruption merges grabbed, deafened auditory actions and stupefied spellcasting checks by highest DC for a shared consequence. Targeting checks remain per target, independent of disruption, and exclude area effects. Detection is an observer-target relation: H must calculate precise/imprecise senses and avoid exposing unknown target IDs. Confusion target selection takes injected randomness and supports the self-hit fallback; E/H determine when an attack is possible, authorize controller choice, choose flee paths, and adjudicate conflicts. Fascination's penalty is unconditional for Perception and skill checks; concentrate restrictions need context. Deafened's mixed-sense/initiative penalty is status, not circumstance. Dying implies unconsciousness; confused implies off-guard. Explicit recovery distinguishes focus from daily resources, and full-night rest and wounded removal are separate operations.

Affliction maximum duration excludes onset (see arsenic example), and stage-effect removal only applies to stage-bound grants, not independently timed conditions or damage. First virulent success is treated as holding the current stage without reapplying entry effects; verify interpretation and poison interval behavior before integrating. Sources: https://roll20.net/compendium/pf2/Rules:Afflictions ; https://roll20.net/compendium/pf2/List%20of%20Conditions ; https://roll20.net/compendium/pf2/Skill%20Checks .

Focused fixtures: bun tests/rules-effects-checks.test.ts. Tests not executed. Unresolved: actual geometry/detection, forced-action AI planning, controller authority, condition source duration classification in data, recharge event deduplication, adapter migration, and integration with A/E/H.

## Wave 4 — recovery and immunity

Temporary immunity distinguishes new application from ongoing effect, and source-scoped vs globally scoped ability identity. Call after target selection, before resolving the new application; immunity granted by that same resolution must not block itself. Shared duration dispatcher expires entries. Persistent damage assisted recovery has standard DC 15, appropriate assistance DC 10, automatic removal where applicable, and one additional flat check per target per round; ordinary end-turn recovery remains independent. Natural expiration defaults to one minute but is explicitly adjudicable. Helper action costs and prerequisite rolls are caller-owned. Retch retains original effect DC; equal-strength conflicting DCs require explicit choice, and a successful reduction reduces redundant applications consistently with condition semantics. Escape removes only explicitly linked restraint instances. Stand removes prone only after completion. Encumbered contributes an untyped speed penalty, positive movement modes have a 5-foot floor, and unavailable modes remain unavailable. Blinded turns normal terrain difficult and imposes the vision-only precise-sense penalty; prone while swimming is prevented, and climbing/flying calls for fall resolution. External force uses holding DCs supplied by adapter; multiple restraints use the maximum DC as an explicit provisional policy (check rules for complex combinations). Recharge clocks use actor turns; the data author chooses exact interval and actor clock ownership.

Sources: Paizo FAQ https://paizo.com/pathfinder/faq ; Player Core conditions https://roll20.net/compendium/pf2/Rules:List%20of%20Conditions?expansion=27463 . Focused tests: bun tests/rules-effects-recovery.test.ts. No runtime migration, pathfinding, event authorization or shared transaction changes. No test execution yet.

## Wave 5 — A registry handoff, counteract, incapacity

Reviewed Agent A PR #34 at ca7e2092f2104fb3a1772658ef15da41f9e80434 (revision 6), specifically EffectHandler, EffectInvocation, StateChange and EventResolution. D exports createConditionHandler(read) for A's existing EffectRegistry, and applyConditionChange for H's mutation port. The structural adapter is intentionally import-independent while branches are isolated; a compile-time assignability/registry fixture on the combined checkout remains required. No separate effect registry. Canonical effect type condition.apply; supported data fields name, target (actor or targets), value for valued conditions, recoveryDC for sickened, duration (until-removed or turns with owner actor/target, boundary start/end, remaining positive). Unknown fields, complex condition variants and unknown targets fail closed before payment. IDs are occurrence+target scoped; outputs are deltas, not direct mutation. E must integrate condition.apply event timing and reaction windows; F must not mark a condition automated merely because the handler accepts its shape. Complex conditions (grabbed, restrained, drained, dying, persistent damage, quickened, petrified, unconscious, etc.) need dedicated handlers with dependent state and authorization.

Counteract uses effect rank or half rounded-up level, DC supplied from the original source and degree supplied by C. Success removes explicitly linked grants, not unrelated conditions. Unconscious entry reports held items to drop and independently persisted prone; wake rules distinguish zero HP, dying, ordinary sleep, noise checks and explicitly prohibited events. H must coordinate dying-derived entry, initiative, item drops and next-turn action policy; the caller must pass the pre-entry condition snapshot. Petrified object projection preserves HP, doubles Bulk, AC 9, Hardness 8 and no broken threshold. Post-Hardness loss destroys the creature at zero; C owns mitigation, H object targeting, stasis scheduling and restoration. References: https://roll20.net/compendium/pf2/List%20of%20Conditions ; https://roll20.net/compendium/pf2/Rules:Afflictions . Focused tests: bun tests/rules-effects-declarations.test.ts. No test execution, no A branch merge, no runtime migration.
