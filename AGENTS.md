# PF2EDM development instructions

Read this file and [WORK_IN_PROGRESS.md](WORK_IN_PROGRESS.md) at the start of every task. Read only the contract in [ARCHITECTURE.md](ARCHITECTURE.md) that applies to your task. Load [VERIFICATION.md](VERIFICATION.md) only when running verification/CI checks, and [ROADMAP.md](ROADMAP.md) only for milestone planning. Dated rationale and historical context live in [docs/DECISIONS.md](docs/DECISIONS.md). The user's latest instructions take precedence over everything here.

## Query tools (use instead of reading large JSONs)
Never load generated compendiums, whole diffs, archives, or giant JSON registries into context. Follow [docs/TOKEN_EFFICIENT_WORK.md](docs/TOKEN_EFFICIENT_WORK.md):
- **Pinned Foundry source:** `node scripts/query-source.mjs --name "<name>" --limit 5` (add `--id <id> --full` for one full record)
- **Primitive inventory (`mechanicalConcepts.json`):** `node scripts/query-concepts.mjs --search "<term>"` and `--upsert <json>`
- **DNI & integrability scan:** `node scripts/query-dni.mjs --name "<name>" --scan` and `--add-entry <json>`
- **Runtime/review catalogs:** `node scripts/query-compendium.mjs --list` or `--catalog <name> --name "<term>"`

## 1. Architecture & composition rules (highest priority)
- **Consolidate, do not extend transitional execution:** Never add or extend legacy, player-specific, enemy-specific, or hazard-specific execution routes for universal mechanics. Fix the common mechanical owner, migrate callers to it, and retire superseded code once verified. AI chooses legal actions/targets; the same engine resolves effects for players, enemies, and hazards. Retain already-working behavior until its replacement is verified. Review pending PRs against this gate even if CI is green.
- **Declarative composition only:** Do not create spell-specific profile switches, family payload interpreters, or per-content executors. Compile multi-primitive actions into one ordered declarative program with typed dependencies/branches and execute through `PrimitiveNativeRegistry`, `EffectRegistry`, and `ActionResolver`. See [docs/COMPOSITION_QUICK_REF.md](docs/COMPOSITION_QUICK_REF.md) (full contract: [docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md)).
- **No content leaks into core files:** Do not add content helpers to `statistics.ts`, `defensiveGeometry.ts`, or `playerRules.ts`, feature-specific `Combatant` fields, or content-named effect handlers.
- **Primitive inventory gate:** Before building/extending a mechanic, query `scripts/query-concepts.mjs` (or generate `docs/MASTER_PRIMITIVE_INVENTORY.md` via `node scripts/build-master-primitive-inventory.mjs`) and reuse existing primitives. Register every new reusable mechanic via `scripts/query-concepts.mjs --upsert` with a stable semantic ID, `implementation.path`/`symbol`, highest evidence-supported `stage`, `testCandidate`, and `integrationEvidence`. Reviewers must reject undocumented primitives.

## 2. Current stage: Stage 1 — basic content functionality first
**Breadth of working content in ordinary play comes before depth of verification, rare interactions, or polish** (Stage 2 is deferred).
- **Selection test:** What ordinary content that cannot currently be used will this change enable? If only a rare scenario, extra assurance for a working mechanic, or polish, defer it and pick a basic-functionality blocker.
- **Stop once basic functionality works:** Record remaining items and move to the next missing family. Do not add exhaustive permutations, degree/seed matrices, or niche compatibility cases when ordinary play works.
- **Campaign-measured coverage:** Prioritize by `bun run census` entries unlocked and report the census delta in every rules PR. Supported Foundry rule elements on core `RuleRegistry` (`src/lib/rules/core/ruleRegistry.ts`) run automatically by compendium ID—no per-item allowlists. `runtime-*-rules.json` files are override/exception lists, not admission gates.
- **Campaign feat batches:** Implement campaign-relevant feats in batches without blocking on exact-source stamps, exhaustive clause proofs, or per-feat tests. A trusted campaign/native/imported feat may bind by unambiguous normalized name, class/category, and level when exact ID is absent (never override a conflicting ID or grant unowned content). Retain unresolved clauses explicitly as `partial`; never label partial behavior `automated`.
- **Execution order:** (1) Execution probes for uncredited families (actions/reactions, party equipment, enemy domain checks), (2) shared spell primitives, (3) generic applier for Foundry effect items & inline `@UUID`/`@Damage`/`@Check`/`@Template` links, (4) standard creature abilities as reusable primitives (Grab, Reactive Strike, Knockdown, Ferocity, Swallow Whole, Push/Pull + senses), (5) rule handlers in census order (`GrantItem`, `ChoiceSet`, `ActiveEffectLike`, `Note`, `ItemAlteration`), (6) route remaining battle-board actions through the engine.
- **Canonical source:** `data/pf2e-source` (pinned Foundry revision in `manifest.json`) is the single source. Check [docs/FOUNDRY_DATA_MAP.md](docs/FOUNDRY_DATA_MAP.md) before claiming "no Foundry data". *Do not start* rebuilding `feats.json`/`spells.json` from `data/pf2e-source` until user approves.
- **Full automation end state:** Never add GM prompts or manual fallbacks as a final state.

## 3. Content suitability gate — DNI (Do Not Implement)
**Suitability takes precedence over automatic activation and Stage 1 work selection.** Check `scripts/query-dni.mjs --name "<name>" --scan` before starting any content work.
- **Exclude (DNI)** unbounded free-form creation/dialogue/off-map travel/world alteration **and** abilities that are campaign-irrelevant (unlikely to have a meaningful trigger or consequence in the campaigns as built—e.g., stationary stone transformation, enemy-only exploration activities, reactions whose prerequisite cannot arise in placed encounters). Do not invent encounters or subsystems to make them useful.
- **Keep eligible** ordinary damage, healing, local movement, summons, bounded conditions/control, authored skill checks, and existing downtime mechanics. Review mixed mechanics at clause level; retain eligible clauses.
- **Recording & runtime:** Record confirmed exclusions by exact pinned source ID (`status: "DNI"`, `reason`, `note`) via `scripts/query-dni.mjs --add-entry` or `--add-clause` (and bounded alternatives in `integrability-decisions.json` only with user approval). Never create automatic substitute grants for DNI content; omit the grant while preserving source identity and saved-sheet rechoice (`src/lib/dniRechoice.ts`). Do not infer DNI from a heuristic scan tier alone.

## 4. Workflow, PR discipline, CI & size
- **Start from `main` HEAD:** Check open PRs touching your paths. Finish existing open drafts for the same workstream instead of opening overlapping PRs.
- **Bounded slices:** Aim for 2–5 coherent files per slice, with focused tests proving ordinary end-to-end use and essential rejection/debit behavior. Keep hand-authored modules cohesive (~200–500 lines). File size (`scripts/audit-source-size.mjs`) is advisory—do not churn unrelated code in feature PRs to satisfy size limits; refactor hotspots in dedicated maintenance PRs.
- **CI anti-bloat & hooks:** Run `bun run lint` before every push (enforced by `.githooks`; `bun install` also configures `.gitattributes` import auto-merge via `scripts/merge-driver-imports.mjs`). Put one entry per line in shared lists; do not duplicate registry lists. Add regressions to existing suites—never add new CI workflows or duplicate sweeps for a new content family (see [VERIFICATION.md](VERIFICATION.md)).
- **Contract docs:** Never append dated batch logs to contract docs; keep slice history in PR descriptions and policy changes in [docs/DECISIONS.md](docs/DECISIONS.md).
- **No committed generated reports:** Never commit `docs/MASTER_PRIMITIVE_INVENTORY.md` or generated coverage reports (published to `automation-reports`).
- **Integration:** `main` is protected (`ci-passed` required; use auto-merge; never push to `main` or force-push shared branches). Update the PR description using the recovery template in `WORK_IN_PROGRESS.md`; keep `WORK_IN_PROGRESS.md` concise by replacing superseded status.

## 5. Project invariants
- **Enemy ammunition:** Enemy ranged attacks never consume ammo; NPC bombs and thrown weapons are unlimited unless the stat block records a finite quantity (reload costs, loaded state, weapon ownership, and legal targeting still apply). Player ammo/consumables are unchanged. Never invent a quantity.
- **Explicit rules only:** Every benefit comes from an owned rule (feat, class feature, item); no automatic grants by level alone or automatic bonus/rune progression. Unsupported mechanics fail closed or stay explicitly manual.
- **Single engine & provenance:** Use native resolver, ownership, transactions, condition state, event clocks, and save paths. Preserve offline archive, pinned compendiums, campaign identity, per-story saves, and stable IDs.

## 6. Before ending a turn
Report: PR/branch/commit, verification observed vs. pending, blockers, and the next concrete step (if nothing was committed, say so). A fresh chat must be able to resume without this conversation.
