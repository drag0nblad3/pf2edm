# Rules wiring pipeline: compile → bind → probe → promote

Status: user-directed plan (2026-12-08). Implements the "automate the wiring" direction behind the [coverage plan](COVERAGE_PLAN.md) and [AGENTS.md](../AGENTS.md) rules 1–3. Progress is measured by the [campaign census](CAMPAIGN_CENSUS.md).

## Automatic combination activation (user-directed 2026-12-10)

The new workstream joins the existing source compiler to production primitive programs. Primitive development continues in parallel; this workstream owns the shared compiler/admission path, not additional source-named runtime handlers.

**Policy:** compile all eligible pinned content whenever a reusable mechanical contract or source-family grammar expands. An eligible complete program is generated without an individual source approval. DNI and unresolved mechanics remain excluded; unrecognized prose is a blocker, not permission to ignore a rider. Normal ownership, targeting, costs and production registry binding remain mandatory. Compilation is not census automation evidence; probe actual casts/actions before claiming that. Use the existing ActionResolver, EffectRegistry and PrimitiveNativeRegistry.

First vertical slice:
- `scripts/primitive-area-source-family.mjs` recognizes a narrow whole-source grammar for fixed area basic saves, scalable shared damage, and supported critical-failure riders, with exact canonical condition identity and turn-boundary duration. It scans the pinned spell roots and the DNI/integrability catalogs. Narrative/condition forms not matched in their entirety are rejected.
- `scripts/primitive-spell-programs.mjs` runs the discovery before generating programs, compiling each new candidate with the same existing generator. An incomplete candidate produces a blocker without poisoning unrelated candidates. Existing reviewed declarations retain precedence. Auto output is a separate generated data shard, not a new execution route.
- `src/lib/compendium/primitiveSpellPrograms.ts` is the unified lookup for both shards; display and normal spell binding use it. No spell-name runtime switch. The current area probe suite iterates all newly discovered sources and uses normal acquisition, targeting, payment and execution.
- Initial archive scan (base b2ac3300c15205613e2b77a715137511f7ce47a0): 2,036 spell roots; 8 whole-source family matches, of which 6 already had reviewed declarations and 2 new (Timber and Arrow Salvo; 15 effective-rank profiles). 190 exact spell-root DNI exclusions. Source scan and compiler syntax were run; production tests and integration CI are pending, so the new rows are not credited as measured automation.
- `bun run primitive:compile` rebuilds both shards and emits `primitive-activation-report.json` with dispositions, blocker counts and exact source IDs. `bun run primitive:check` checks both generated shards; the build also checks them. Out-of-family entries are not treated as missing primitives. The report is diagnostic, not a replacement for the campaign census.

### Continuation — shared damage with persistent riders (2026-12-10)

- Repaired the source-size regression by extracting the automatic compile/report step. Corrected the burst probe fixture: its caster is a possible recipient and must have authoritative save statistics. The corrected revision c00447d8 passed source-size, compiler runtime baseline, reviewed action baseline, and merged foundations checks; other superseded jobs were cancelled.
- The same native damage transaction can now consume the shared action roll and grant explicit degree-bound persistent packets. The compiler validates packet shape, identity and rank scaling; the existing damage settlement and persistent recovery own application and lifecycle. No separate spell handler.
- Rescanning all 2,036 pinned roots yields 9 complete area-family matches, 6 already reviewed and 3 automatically generated (Arrow Salvo, Timber, Caustic Blast; 25 rank profiles). Caustic Blast uses the bounded source formula for its critical-failure acid rider; rank 1/3/10 yield 1/2/5 persistent damage. The previous 15 generated profiles remain byte-equivalent.
- Production probes now assert persistent source ownership and rank projection as well as immediate damage and costs. Latest-head CI and census remain required; compilation is not a measured execution result.

### Continuation — linked modifiers (2026-12-10)

- Added the second source family: a fixed, ordinary two-action self/touch buff whose entire description and exact unique linked Foundry effect agree on typed selectors, amount, finite lifetime and all fixed rank thresholds. Unsupported clauses, unknown selectors, conflicting source rank formulas, extra rule elements and strong suitability exclusions remain blockers. The bounded rank formula parser never evaluates archive code.
- Full scan of 2,036 spell roots found two additional complete linked programs, Heroism (8 ranks) and Fleet Step (10 ranks). Both already had ordinary gameplay routes; these are migrations from hand-authored values, not two newly playable spells. Including the three area programs, the automatic shard now has 5 roots and 43 effective rank profiles. Linked effect fingerprints are stored alongside the root fingerprint.
- Extended the existing modifier primitive to accept a validated concrete selector group and the supported land-speed bonus range. The generated programs feed the existing timed-buff rank projection and compiled-effect transaction; no new executor. Removed the two hand-maintained entries, keeping other compatibility paths intact. Tests traverse every generated rank, reject mismatched linked values and unrecognized clauses, and exercise ordinary owned cast/resource debit.
- The prior Caustic Blast revision f38a1bef passed the reviewed action baseline and merged foundations. The linked modifier batch's latest CI is pending. No change in measured catalog automation is claimed.

### Next implementation sequence

1. Expand the bounded complete-program translator to single-target basic saves, spell attacks, direct damage/healing and linked effects, using source-independent grammar with explicit mechanical clauses and canonical identities. Replace redundant explicit review entries only after reproducibility and native probes.
2. Share the same candidate/admission contract with creature actions, owned feat/feature/item activations and hazards. Connect existing compiler metadata to executable bindings instead of creating per-content executors.
3. Make native capability contracts the common authority for preflight and blocker reports; include action/target/cost authority, branches, durations, linked sources, all rank profiles and dependency digests. Do not promote partially understood sources.
4. Run ordinary probes for newly generated programs, rank remaining blockers by campaign occurrences and unique eligible roots unlocked, then surface generation/binding/execution separately in the playability dashboard. Keep source-scope and DNI denominators explicit.
5. Use AI only offline for prose-to-declaration drafting when the deterministic translator cannot match a clause; retain exact provenance and the same admission path.

Do not add a second engine or require exhaustive permutations before ordinary content works. Report exact head CI and census changes. Existing integration/merge policy remains in force.

## Problem

The repository already compiles most published content into candidates: `scripts/foundry-unified-compiler.mjs`, `foundry-spell-compiler.mjs`, `foundry-effect-compiler.mjs`, the primitive content database and about twenty `primitive-*` wiring scripts. Their output is deliberately **review-only / compiled-unbound**. It runs only after an item lands in a hand-maintained approval list, and those lists hold 20 entries (`primitive-basic-save-approvals.json` 14, `primitive-affliction-stage-approvals.json` 6). So compiling is largely automated, while turning content on is per-item and manual. Throughput is set by that last step.

## Target pipeline

One command, also run by CI and by the scheduled worker, with five stages. Each stage writes a machine-readable result per source, keyed by compendium ID.

| Stage | Input | Output | Exists today |
|---|---|---|---|
| 1. Compile | Pinned archive source | Candidate encoding (primitive tree), or `compile:<reason>` | Yes: unified/spell/effect compilers, primitive database |
| 2. Bind | Candidate plus native contract registry | Executable binding to a native route, or `bind:<missing-contract>` | Partly: registry admission for owned rule elements; spell routes exist but are reached per reviewed spell |
| 3. Probe | Binding plus production state (real party member or spawned creature at campaign level) | Pass, or `probe:<issue>`, from actually executing it | Strikes (`strikeGreenlight.ts`) |
| 4. Promote | Probe pass, text coverage and integrability | Source turned on; census counts it automated | Census rules in #408; CI delta guard |
| 5. Rank | All `compile:` / `bind:` / `probe:` blockers | Worklist ordered by census entries, then catalog sources unlocked | Partly: census worklist, feat audit |

Gates that apply to every promotion, for every source kind:

- **Text coverage:** every mechanical clause of the published description is claimed by the encoding (`scripts/owned-text-coverage.mjs`, extended from rule elements to primitive trees).
- **Integrability:** a source in a strong tier of the [integrability scan](INTEGRABILITY_SCAN.md) is never promoted. It goes to alternative design or removal.
- **Execution:** the probe passes for several seeds that cover different degrees of success.
- **No regressions:** the CI census delta fails on any automated occurrence turned off.

Approval JSON files become override/exception lists, as AGENTS.md rule 1 already says of `runtime-*-rules.json`.

## Step plans

### Step A: spell bind and probe (first; campaign has 25 spells)

- **A1 Route binder.** `bindSpellRoute(spell, rank)` selects the native route from the compiled candidate: compiled effect (`compiledEffectSpellRequest`), direct save (`directSaveSpellRequest`), area save (`areaSaveSpellRequest`), spell attack, healing/vitality. It returns `bind:<reason>` when the candidate needs a contract no route has (summons, dispel/counteract, walls, illusions and so on).
- **A2 Probe.** `spellGreenlightIssues(caster, spell, rank, encounter)` casts from the real campaign caster (resources included), at the campaign rank, against probe targets placed for the spell's targeting/area, for several seeds. Pass requires that the resolver route completes, cost and slot are debited, and the expected receipt types appear (damage packet, save degree, condition or effect application, healing).
- **A3 Census.** Campaign spell occurrences use the probe result. Partial evidence rows (24 today) become automated only on a probe pass with text coverage.
- **A4 Catalog.** The same probe runs over every spell rank ≤ 3 in the archive, producing a spell section of the level ≤ 8 audit with blockers ranked.

Exit: every campaign spell is automated or has an exact `bind:` / `probe:` / integrability blocker.

Status (#408): A1–A3 are implemented in `src/lib/rules/integration/spellGreenlight.ts` and the census. Campaign casters are projected through `initializeCombatants`, and every castable option is bound and executed for 4 seeds. Automated: Fear, Electric Arc (to level 4), Breathe Fire, Fireball, Lightning Bolt and Slow (22 occurrences). Missing route families, ranked by occurrences: condition/buff effect (Bless, Shield) 18, spell attack (Fire Ray, Ignition, Chilling Darkness) 14, light 12, automatic damage (Force Barrage, Force Bolt) 12, unadmitted direct save (Acid Grip, Vitality Lash, Electric Arc heightened) 12, effect/utility (Runic Weapon) 6, healing (Heal) 6, unadmitted area save (Animated Assault) 4. Manual-only spells (Grease, Ash Cloud, Restoration, Dispel Magic, Heroism) account for 20 occurrences. A4 (catalog spells rank ≤ 3) is next.

### Step B: feats and features through the same pipeline

- **B1** Execution probe for admitted owned sources: apply to the real party member at their campaign level and assert the statistic or roll change, using the same statistic queries the board uses.
- **B2** A native capability registry for sources implemented outside the rule-element path (Shield Block, Reactive Shield, Reactive Strike, Sneak Attack, Vicious Swing and others). Each entry gives compendium ID → route + probe + test, so they enter promotion.
- **B3** Activation binding for owned actions and reactions (`owned-source-activation` blocker): bind the action to its native request builder, then probe as for Strikes.

### Step C: enemies and hazards

- **C1** Fix the 14 Strike probe rejections (weapon in hand at encounter start, thrown stock, reload).
- **C2** Ability probes from the spawned creature, by primitive: passive, area, debuff, then manual-typed abilities.
- **C3** Replace the default `review` enemy domains with checks: generated statblock comparison, a seeded AI smoke turn that must take only native actions, and checkpoint save, reload and continue.
- **C4** Hazard probes for trigger, check and outcome.

### Step D: blocker ranking drives handler work

- **D1** A unified worklist across the census and the catalog audits: blocker → census entries unlocked, catalog sources unlocked, sample sources.
- **D2** Each new handler or contract is one slice: implementation, handler tests, published samples, and probes that pass on its top unlocked sources. It promotes everything that needed only it.
- Expected early handlers by unlock: skill/proficiency rank `ActiveEffectLike` (604 level ≤ 8 sources), ItemAlteration (385), ChoiceSet bound to recorded sheet choices (323), GrantItem from class-feature packs (322), non-passive activation (279).

### Step E: AI-drafted encodings

For sources whose mechanics Foundry keeps only in description text (1,697 feats and features at level ≤ 8; Foundry leaves these to players), and for alternative versions of `needs-ruling` integrability items. Sources whose rules live in linked Foundry effect items (261) or inline roll macros (291) are bound from the archive instead (step B and the primitive compiler), not drafted:

- **E1** Draft the encoding in the primitive tree format, with source clause offsets for every operation.
- **E2** The draft enters stage 2 like any compiled candidate. Nothing is promoted on generation alone: text coverage, integrability and the probe still gate it.
- **E3** Batches are small (one primitive family at a time) so failures point at one missing contract.
- **E4** Alternative versions of integrability items are recorded in `integrability-decisions.json` (`alternative` with `replacement`), so the scan and census show what was changed and why.

Where it runs: CI has no model API access configured, so drafting runs in scheduled agent sessions that open PRs (Step F). With an API key added to CI it could also run as a workflow.

### Step F: scheduled batch worker

The worker follows [WORKER_PLAYBOOK.md](WORKER_PLAYBOOK.md); extend it there.

A recurring scheduled task that starts a fresh session on this repository and does one bounded slice per run:

1. Read AGENTS.md, WORK_IN_PROGRESS.md, this plan and the latest census and worklist.
2. Pick the top unclaimed blocker on the worklist that no open PR owns.
3. Implement one slice (handler/contract, probe fixes or a drafted batch) on a named branch with tests.
4. Regenerate the census and audits, open a draft PR stating the census delta (CI posts and guards it too), and update WORK_IN_PROGRESS.md only if ownership changes.
5. Never merge, never weaken gates, never promote without a probe. Stop and report if CI on main is red for unrelated reasons.

Status: scheduled hourly (at :36) as the "PF2EDM rules wiring worker" scheduled task. Each run claims its blocker first with a draft "[worker]" PR, and runs pause when more than 6 worker PRs await review. Runs stack on #408 until it merges. Known risk: sessions without package-install network access cannot run the census (`bun install` fails); the worker stops and reports in that case.

## Order

A (spells) → B1/B2 → C1 → D1 → F (worker on the worklist) → E (drafted batches through the worker) → B3, C2–C4, and further D handlers as ranked.

## Risks

- **Probe fidelity:** a probe that passes on a simplified target can miss context-dependent failures. Mitigation: probes use production spawn/party state and several seeds, and context windows remain fail-closed at runtime.
- **False confidence from drafted encodings:** mitigated by the same gates. Sampled human review of drafted batches is recorded in the PR.
- **Parallel agents:** the worker claims a blocker via its PR, and only one slice per run.
- **Main CI red:** unrelated campaign-data type errors currently fail the typecheck on every PR. Fix them first so promotion PRs can merge.
