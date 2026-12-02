# Agent C — Numerical foundation and integration notes

## Delivered

- `resolution/modifiers.ts`: signed typed stacking, per-candidate trace, proficiency and DC helper.
- `resolution/checks.ts`: injected dice, check and flat check resolution, roll-twice fortune/misfortune cancellation, caller-ordered degree effects, MAP including off-turn and flurry.
- `resolution/damage.ts`: weapon critical dice, basic save scaling, typed components, IWR, temporary HP arithmetic.
- `tests/rules-numerics.test.ts`: focused fixture suite. Run `bun tests/rules-numerics.test.ts`.

## Important RAW changes

Use Paizo's **Spring 2026 Player Core errata, p. 408** (https://paizo.com/pathfinder/faq), not the early 2026 draft or older per-instance IWR algorithm. Each distinct applicable weakness adds damage once per effect, including different material and damage-type weaknesses. Broad resistance applies once per effect, not once per damage type; only one resistance is assigned per damage type. The engine chooses the assignment minimizing total damage by default (AI/automatic defense policy). Source traits and materials are explicit tokens. Bleed is physical for IWR under updated Player Core p. 409.

Critical-hit immunity removes the damage doubling, not critical-only extra dice or precision damage by itself. See official FAQ, critical-hit immunity. Precision must retain the underlying damage type and be separately marked so precision immunity removes only the precision portion.

## Legacy call-site inventory / handoff

- `pf2eRules.ts`: existing evaluateDegreeOfSuccess and computeMAP are reused; avoid parallel formulas. chooseMedicineTier currently reimplements degree arithmetic. Move shared primitives out of this legacy module when H migrates callers.
- `combatEngine.ts`: statusPenalty, statusBonus, effective AC, attack, skills, perception and saves manually combine modifiers; condition declaration owner D and runtime owner H should produce candidates for the shared stacking function.
- `TacticalCombatBoard.tsx`: current damage handler matches arbitrary substrings, incorrectly treats critical-hit immunity as precision immunity, omits bleed from physical group, and uses highest weakness only. Current strike construction doubles base damage before determining target critical immunity. H should migrate whole effects, rather than calling mitigation separately for each rune or damage type; use explicit actual weapon dice, striking dice, traits and source tags.
- `TacticalCombatBoard.tsx`: numerous independent attack/check call sites, including spells and class actions. B supplies normalized applicability; E supplies turn history and delayed-MAP timing; A decides contract and degree-effect order.

## Contract decisions and remaining work

These are pure subsystem interfaces pending A's shared contract. No React, global state mutation, random calls, remote services, generated compendium changes, or automatic rune progression. Caller supplies prefiltered candidates, explicit normalized tokens, resolved critical immunity, and one effect's already rolled/scaled components. Do not apply the legacy damage handler after using this resolver.

The initial scope does not implement reactive Shield Block, all special damage riders, non-damaging weakness triggers, legacy-rules IWR mode, imported compound IWR translation, conditional reroll windows or contextual degree-effect selection. Specific combined-damage activities must decide grouping in E. Weakness allocation to a particular damage type in ambiguous multi-type effects is caller-overridable; fallback is first matching type. Conditional mixed-source resistances and weakness attribution need further RAW fixtures, as do minimum damage and rounding across multiple components. The resolver currently chooses a maximum-reduction assignment; explicit defender choice is not yet exposed. Report unsupported cases rather than assuming full automation.

No live code migration or shared-core edits in this branch. Full integration requires A/B/D/E/H coordination.


## Second batch: compound effects and explicit choices

- `mitigateDamage(effect, defenses, weaknessDestinations, resistanceDestinations)` exposes all positive resistance assignments and ambiguous weakness destinations. Explicit assignments are checked against matching types and cannot put two resistances on one type. Unassigned defenses use the original maximum-reduction algorithm. The default weakness placement remains first matching type (a deterministic fallback, not a RAW mandate); the trace records when a choice was implicit. Paizo's Spring 2026 guidance favors the attacker on ambiguous weaknesses and defender on ambiguous resistances; the caller/GM should use the available choices to resolve ambiguity. See https://paizo.com/blog/spring-errata-2026.
- `combineDamageEffects` is an explicit opt-in for content with a combined-damage rule; it never combines independent Strikes by default. For each component, it preserves effect-local and component-local tags instead of promoting them to the combined effect. The activity agent chooses when combination is legal.
- Non-damaging contact weaknesses require explicit authorization by the GM or rule, including the adjudicated resulting damage type. Matching immunity blocks the trigger; repeated contacts within one effect do not multiply a weakness. Weakness-generated damage cannot recursively create new weakness triggers.
- Critical scaling preserves splash, permits explicit critical-only or persistent policies, and keeps precision components separable. Persistent effects must be scheduled separately by D/E; do not use this helper to scale an already critical-adjusted weapon total. Halving a positive one-point damage roll now preserves one damage before mitigation.
- Weapon damage optionally consumes scoped typed modifier candidates and returns their stacking trace. Supply flat modifiers only once; do not pass the same bonuses in the base total and candidate array.
- Added additional validation for invalid HP/damage values.

### Agent A coordination

Reviewed `rules/A-core:src/lib/rules/core/contracts.ts` (branch head 01dfb888328e4aacadd651668e67b90641836104 at review). Its ModifierType values match NumericModifierType. A's resolver selects RuleModifier.selector, evaluates predicates and exceptions, then projects each candidate into NumericModifier with source set to its unique RuleModifier.id. Preserve the RuleSource via an ID-to-source lookup in trace adaptation. The core RandomSource.next() can be adapted to the numeric DieRoller by validating the random sample in [0,1) and returning floor(sample * sides) + 1. C does not own predicate or exception evaluation; no competing core contract is added. Once A's contract merges, use a type-checked bridge in coordination with A/H. Core RuleTrace can represent each applied/suppressed numerical trace entry via its modifier ID and original source.

### Outstanding limitations

Mixed-type fractional damage still needs a specific rounding policy before a generic basic-save component allocator is added; the scalar helper is correct for a single damage roll. Compound resistance semantics with mixed eligible/ineligible portions are a documented implementation decision pending GM fixtures. The engine does not automatically decide whether a non-damaging effect triggers a weakness, nor what type its resulting damage is. Actual roll-twice selection, conditional rerolls, reaction timing, Shield Block and full legacy migration remain outside this batch. The original first-batch CI passed both focused and PWA workflows; second-batch checks must be confirmed on the latest commit.


## Third batch: exact previews, rounding, and shield arithmetic

- `checkDistribution` computes exact 20- or 400-outcome counts without RNG consumption using the same degree calculation as execution, including conditional ordered shifts and fortune/misfortune cancellation. AI/H can use it for previews without rolling or learning secret data; UI controls visibility. `applyDegreeAdjustments` exposes the ordered pure operation. Player Core p401 clarification (Spring 2026): GM determines order; opposite adjustments may be cancelled by GM before passing the list. B owns incapacitation thresholds, not this arithmetic.
- `dieRollerFromRandom` matches the shape of A's RandomSource without importing the unmerged contract. Rejects out-of-range samples and invalid dice. Check/DC and attack-count inputs now reject malformed numbers.
- `scaleDamageRoll` scales an explicitly grouped roll with an explicit rounding policy: whole-roll total or per-type subtotals. Whole-roll uses largest fractional remainder with caller-specified priority or stable component order for ties. This is an explicit deterministic allocation convention, not a claim that RAW mandates it; GM/H must select the policy when damage spans types or precision. Separate damage rolls and separately scaled riders should not be grouped. Minimum 1 applies to a positive roll/subtotal as chosen, never to every individual component in a group. Source: Player Core damage scaling, https://roll20.net/compendium/pf2/Damage%20Rolls%20-%20Chapter%208.
- `resolveShieldBlock` consumes pre-authorized post-IWR damage, hardness and optional shield HP/BT. It applies hardness once, then passes the remaining blockable damage to both shield and creature, returning HP loss, broken and destroyed flags. Non-blockable damage bypasses hardness. Magical barriers can omit HP. Explicit feature adjustments are supported without automatically upgrading shields. E/H own legality, timing, reaction use, source partition (including disputed mixed-type treatment), item condition mutation, temporary HP and shield spell cooldown; C only supplies arithmetic. Sources: Player Core Shield Block and official FAQ (https://paizo.com/pathfinder/faq/).
- Added exhaustive distribution-vs-execution parity for normal, fortune and misfortune, rounding conservation/priority examples, broken/destroyed shield boundaries, spell barriers, malformed inputs and scope exceptions.
- No changes to shared contracts, runtime UI, or agents' files. The whole-roll/per-type selection and mixed-damage Shield Block partition remain caller-owned adjudications. No automatic rune progression.


## Fourth batch: bounded assignment, accounting, shared HP

- Replaced subset-enumeration resistance optimizer with a rectangular Hungarian assignment solver, O(T²(R+T)), T damage-type buckets and R defenses. Explicit reservations are removed before optimization; zero-weight dummy columns allow unassigned buckets. Deterministic input-order tie handling may choose a different equally optimal assignment than the previous search. No claim that the automatic defender-optimal choice is mandatory in ambiguous cases; explicit assignments remain supported. Paizo Spring 2026 errata: https://paizo.com/blog/spring-errata-2026.
- Expose per-resistance candidates, chosen assignment, non-selection reason, and conservation accounting (incoming - immune + weakness - resistance = total). Keep existing IWR return fields compatible.
- `groupSharedPoolDamage` groups by authoritative pool ID and effect occurrence, choosing the greater post-mitigation damage from one effect (Summoner/Eidolon, Secrets of Magic p53). Separate effects remain separate; duplicate target/effect records and duplicate candidate IDs are rejected. H/D must supply unique effect occurrences, authoritative linkage, and transaction/condition mutation. This is not a persistent deduplication ledger and does not determine temporary HP ownership, healing, or ambiguous simultaneous persistent damage grouping. Source: https://pf2e.fyi/classfeature/eidolon?tab=connections.
- `splitDamageTransfer` is conservative arithmetic for an explicitly authorized transfer. It does not implement a particular feat, reaction, trigger, recipient mitigation, or new independent damage.
- Added 450 seeded small-matrix brute-force comparisons, a 32x80 assignment stress fixture (not a timed benchmark), explicit shared-pool effect separation, mixed conditional resistance, damage accounting, duplicate protection and transfer tests.
- Remaining: full compound IWR predicate semantics and exception attribution, weakness choice automation, A/H type-checked integration, and full runtime parity. No shared contracts merged into main at batch start. No changes outside Agent C's owned files.
