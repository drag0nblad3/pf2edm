# Automatic integration Agent A — runtime ownership batch 1

Base: main f2c81a340b45d0044c8c64d4e15a37a5786e8054. Read the coordination contract on integration/automatic-content-foundation and the experimental Foundry README and active modifier/roll-option pilots. Do not merge the experimental branch wholesale (274 ahead, 152 behind at initial inspection). Main's compiledEffects, effectGroups, duration, contracts, predicates and numeric stacking remain authoritative.

## Shared handoff to B and C

- B emits native RuleModifier plus SourceOccurrence: exact document source ID, origin, pinned revision, occurrence path. A stable runtime acquisition/application ID is not a source ID. Never use display names as identity.
- C supplies trusted RuleContext including RuleRollScope from the transaction, including subject/opponent; root actor remains the root actor even for a target saving throw. Selector aliases must be explicitly established by the owning check adapter. Do not guess aliases or infer absent options. Pass exact knownOptions, completeTraits and contextual facts; no arbitrary dynamic property traversal.
- For a single roll use projectOwnedModifiers(scope, rows). An occurrence must have exactly one matching modifier row; the compiler/selector adapter must deduplicate expansions before projection. Multiple independently acquired copies have distinct runtime IDs. The native stacking engine decides which typed candidates win.
- Each acquisition row has active/inactive/unknown activation, owner, stable instance and document IDs. Native builder, inventory and grant graph own acquisition and activation; they should project rows, not duplicate their mechanics. Item scope is an explicit source-item binding and is distinct from the acting weapon/item identity.
- Use projectGroupedEffectSource with an authoritative complete effect-group snapshot and exact member binding. Undefined snapshot means unknown (legacy or unsupported save); expired/removed group or member in a complete snapshot means inactive. Native group expiry, removal and detachment drive recalculation; no new clocks.
- reconcileOwnedStatistic accepts a known unmodified baseline or a total with the complete original baked candidate decomposition. Reconstruct the base by subtracting the native stacked total, then restack complete current native plus disjoint imported candidates. Unknown baseline, exact duplicate candidates, baked overlaps and unresolved projections are blocked. A different ID does not prove disjointness: ownership must be independently reviewed. No native replacements are authorized by this batch.
- On any projection/reconciliation failure retain the existing audited native pathway; do not use partial imported contributions. Keep compiler output non-activating until complete root and ownership reviews pass.

## Tests and status

Run `bun tests/rules-runtime-ownership.test.ts`. Fixtures include two actors, save subject/opponent, known/unknown negative predicates, selector scope, independent acquisitions, item scope, inactive equipment, grant observation, JSON round trips, native stacking, baked overlaps, effect group expiry, authorized removal and member detachment. Dedicated branch workflow runs these fixtures.

This is a headless infrastructure batch, not new automated content or a live gameplay activation. No existing combat, builder or save routes have changed. Fixture round trips are not end-to-end save migration tests. No full repository build has been attempted. Current trusted inputs are contracts, not evidence that the required runtime adapters already exist.

## Next batch / blockers

1. Inspect the canonical native grant graph, character acquisition and equipment persistence and expose source rows with stable acquisition IDs; old saves with ambiguous identities must remain on the native path.
2. Connect actual combat/character check contexts (strike, save, skill, perception), establishing authoritative option and trait inventories and exact stat selectors; source-specific item facts and numerical comparisons are still unbound.
3. Capture exact native/imported sheet candidate decomposition at creation/import and rebuild on equipment/grant changes; until then unknown imported totals cannot safely accept automatic modifiers.
4. Integrate effect groups with the actual combat/checkpoint transaction, validate persisted group/member relationships, and reproject after native clock events. Do not guess off-turn/encounter transition clock semantics.
5. Add roll-option contribution collection and cycle/ordering policy with B; add action-scoped contexts and effect provenance with C. Add integration tests against native parity before requesting live activation.

Coordination is published through this branch/PR; no claim of direct communication with other running agents.
