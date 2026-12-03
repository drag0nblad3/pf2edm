# Foundry effect compiler

This extends the existing hashed Foundry archive and spell compiler to standalone spell-effect documents. No archive or live catalog changes. Foundry source reference at pinned revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7: `src/module/item/abstract-effect/helpers.ts` (remaining duration), `src/module/item/effect/document.ts` (origin initiative and start time), and `src/module/item/effect/data.ts` (expiry and duration schema).

Run from the repository root:

```sh
node scripts/foundry-effect-compiler.mjs
node scripts/foundry-effect-compiler.mjs --out effect-review.json
```

The report contains linked spell IDs, publication, raw duration, every exact RuleElement occurrence, candidate members, explicit blockers, and complete effect drafts. A draft exists only when all source rules are translated or explicitly disabled, the duration is supported, no unsupported badge exists, and there is at least one member. Current families: literal typed FlatModifier with exact check selectors and bounded positive save-effect trait predicates; in-memory GrantItem of a restricted set of unvalued archived conditions. Generic saving-throw and skill-check selectors expand to the constituent checks, not their DCs; an occurrence never contributes twice to one check. Conditional values, choice/roll-option context, aura, unsupported grants, unknown domains and fields stay blocked. A complete draft means complete within the compiler's structured subset, not full spell automation or prose fidelity. The caller must review all activation rules, triggers, eligibility, durations, and source effects.

Approval uses the report revision and exact fingerprint (including linked spell fingerprints):

```json
{"revision":"<revision>","effects":[{"id":"<effect ID>","fingerprint":"<source fingerprint>","reviewed":true}]}
```

```sh
node scripts/foundry-effect-compiler.mjs --approvals approvals.json --draft-out effect-draft.json
```

The emitter validates revision, IDs, fingerprints, completeness and uniqueness; never overwrites existing output or writes in the runtime/source directories. No automatic activation.

## Runtime adapter

`src/lib/rules/effects/compiledEffects.ts` uses existing duration, effect group, condition and typed modifier core contracts. An authorized caller supplies the reviewed definition, unique application ID, origin, recipient, and clock context. Activation returns a complete private transition. Modifier candidates are scoped to the recipient and exact selector; positive save-effect predicates require supplied actual effect traits. Typed candidates compete with existing typed modifiers; never add a baked sheet bonus twice.

Finite turn-start durations are converted to origin-start round counters for an application during the origin's turn, or elapsed game seconds outside combat. Encounter and unlimited durations bind explicitly. The restricted combat clock assumes uninterrupted encounter rounds with a represented origin. It does not yet transition elapsed/turn clocks across encounter boundaries or support absent origins, off-turn activation, turn-end/round-end special cases, sustained clocks, or encounter-time irregularities. Those require a reviewed lifecycle adapter, not a guessed timer.

Expiration or explicit authorized removal cleans up exact members of the group; early authorized condition recovery can detach just its own occurrence. Reapplication of the same definition to one recipient is refused until stacking/replacement policy is explicit. The adapter is headless and is not yet wired into the live combat state, save/check base provenance, action dispatcher, or checkpoint storage. No published content is enabled. Counteract remains deferred.

Full archive tests and production runtime tests validate every complete draft, apply/remove it, and exercise source isolation, competing modifiers, known/unknown predicates, exact origin-start and elapsed expiry, ownership, and early member removal. CI publishes the review artifact alongside the spell report.

Next: effect activation binding from reviewed spell outcomes, typed live check projections and persistent checkpoint state, then bounded aura membership/counters, richer predicate contexts, sustained durations and damage defenses.


## Rank-dependent values

The bounded parser accepts only nonzero bounded integers or a nested ternary over gte/gt/lte/lt comparisons of the effect's @item.level to an integer rank threshold. It enumerates ranks 1–10 into literal complete effect definitions; no upstream expression is executed or shipped to gameplay. Unsupported arithmetic, actor data, arbitrary identifiers, zero-valued branches, malformed syntax, or deeper expressions remain blocked. Heroism's exact pinned rule compiles into +1 at effect ranks 1–5, +2 at 6–8, and +3 at 9–10. Its linked spell begins at rank 3; the effect rows below 3 do not authorize casts. The approval must explicitly name rankBinding: "effect-item-level". A separate reviewed spell binding must determine whether the item's level corresponds to cast rank, source fixed level, or some other context. Every complete generated rank definition is validated and materialized by the runtime tests. No published content or automatic activation.
