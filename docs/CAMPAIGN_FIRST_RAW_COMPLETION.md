# Campaign-first RAW completion plan — 2026-12-04

Status: active delivery priority for levels 1–5. Baseline: main fe5ece7fceacefb7596b63c693be09f95a9d001e. This complements [automatic content engineering](AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md); it is not a new rules engine, a replacement for independent evidence, or a claim of whole-catalog coverage.

## Acceptance and priority

1. Restore reproducible frozen dependency installation, typecheck, PWA build and regression suites. Preserve the standalone/offline boundary: no live AI SDK, no weakening the frozen gate.
2. Complete every enemy occurrence in the first six campaign sessions, prioritizing the earliest reachable encounters and frequent roots. Verify published identity, authored deviations, statblock/template, ordinary strikes, defenses, special actions, spell resources, geometry, condition clocks, AI and checkpoint restore. Repeated placements must be assessed individually when they differ. First cohorts: exact defenses (Shadow, Stalker Automaton, Clockwork Soldier and Will-o'-Wisp), then actual reactive/follow-up abilities, afflictions and spells. Explicitly mark unresolved mechanics; do not replace them with guesses. Audit hazards as a distinct campaign requirement.
3. Finish level 1–5 iconic and supported native-builder class/subclass progression: legal choices, actual acquisition, proficiency, attribute, HP, weapon group, spell pools and class-specific actions, including resource refresh and persistence. Reconcile #127/#128 with current main and run legal builds; forced diagnostic probes are not legal-build evidence. Preserve player-selected gear/runes.
4. Expand passive content through existing compiler/context/native providers. First: ItemAlteration (85 sole observed gaps), ActiveEffectLike (69), action context (62), selectors (37), then degree adjustments, Speed, granted Strikes and ChoiceSet. Notes alone are not mechanics. Recompute residual counts; observed gaps are not guaranteed unlocks. Admit only independently reviewed complete dependency closures and replace native contributions exclusively.
5. Automate low-rank spells used by campaign builds, including all applicable degrees, legal targets, source-specific immunity, variants, heightened effects, actual costs, sustain/reaction/affliction clocks and save/load. Shared resolver first; no damage-only approximation of a more complex spell.
6. Extend acquisition, choice, grant and suppression lifecycle across ancestry, heritage, class, feat, archetype and item sources; exact owner, context, level, choice and loss of source. Use one ownership model and one condition inventory. Continue broad generated level 1–5 journeys, then expand level range after the gates pass.

Independent work may run in parallel when there is no overlap. A owns acquisition/context and progression, B compiler/source inventory, C native active effects/resources, D source-backed verification; coordinator handles integration and branch conflicts. The existing roadmap defines contracts. No blanket merge of overlapping refactor or older audit branches: reconcile individual changes against current main.

## Evidence and reporting

The gameplay compendium has 14,045 top-level records (including reference-only staves/familiar abilities/tactics); the pinned archive has 29,977 roots and 36,033 rule occurrences. These are inventory, not coverage. The latest recorded session audit had 49 roots, 79 placements, 110 non-spell abilities and 64 manual occurrences. The passive review had 69 closure-shaped candidates out of 1,834, not 69 live implementations. Refresh all counts against the current checkout before interpreting changes.

Track imported, compiled, bound, executable and mechanically verified separately. Each promoted root requires exact pinned source or authored specification, applicable variants and dependencies, actual native paths (player/AI/simulator where applicable), positive and negative tests, and passing CI at the exact commit. Scoped native evidence does not certify a whole root. Never infer missing source facts from names, or call manual adjudication RAW automation.

## First delivery batch

- Restore the last matching offline lockfile from 519e8b16dc36e2d41370c53cd824e312419034ef; verify package manifest equivalence and rerun frozen CI.
- Improve campaign enemy audit to rank work by earliest session, affected placements and unresolved occurrences. Detect mismatched repeated-placement ability definitions instead of allowing the first placement to mask a later discrepancy. Separate audit requirements from verified complete roots.
- Use the resulting ranked worklist for exact creature mechanics. The current source-aware damage bridge covers explicit known source facts; missing material/light provenance and exact spell immunity remain actual blockers, not opportunities to approximate.

## Gates for completion

For each wave, record exact root IDs and affected placements/builds, source references, changed production route, limitations, regression case and passing workflow URL. No content readiness promotion until all applicable mechanics of that root have a reviewed disposition and runtime evidence. Keep manual support visible in the character sheet and encounter controls. Follow [session enemy completion](SESSION_ENEMY_COMPLETION.md), [independent integration verification](AUTOMATIC_INTEGRATION_VERIFICATION.md) and [residual closure gap review](archive/RESIDUAL_CLOSURE_GAP_REVIEW.md).

Enemy combat inventory is encounter-local only (user direction, interpreted as fight). Initialize each enemy from authored/source-backed starting stock; retain only combat-relevant quantities, held/loaded status, and expenditure in active battle snapshots and their checkpoints. New fights get fresh inventories even if a statblock or placement ID recurs. Do not create persistent NPC inventory, simulate shopping or retain leftovers in campaign state. Existing authored campaign loot remains independent. Conditions and other mechanics with a printed cross-encounter duration are a separate issue.

Vertical flight (3D positioning, altitude changes, hovering, airborne occupancy and related falling rules) is explicitly deferred per user direction; retain the bounded horizontal Fly route. Other creature mechanics and campaign progression continue.

Refactoring is paused unless required for a specific correctness repair. Existing refactor PRs #215–#218 overlap and require reconciliation separately. Current priority is working mechanics, not more file splitting.

## Universal creature templates (2026-12-15)

Weak/Elite are encounter-wide primitive transformations, not per-creature or per-ability implementation tasks. The original source remains unchanged. At spawn the selected effective template is recorded once, with baked placement > explicit encounter choice > session subtier precedence. The shared creature template primitive owns level, HP, check/DC and damage adjustments; native source bindings use the common projection to validate the effective placement and materialize a canonical profile. Apply the immediate damage adjustment once across mixed packets, use the structured frequency for limited-use damage, never scale healing or condition values as damage. Do not introduce another Weak/Elite formula or special-case enemy handler. Existing old snapshots without a recorded session default can recover explicit/baked choices only. Affliction carriers retain the exposure-time template (normal omitted for old saves). Initial saves, later stage/treatment DCs and source level derive from the pinned profile; stage damage uses the ordinary damage adjustment once per damaging stage. Re-exposure uses the new source for the exposure check, but preserves the original infection's source policy and clock. This is a compatibility choice for mixed-template repeat poison doses, not a separate per-creature rule. Existing unsupported abilities remain unsupported.
