# PF2EDM development instructions

Read this file at the start of every development thread or agent assignment. Then read [WORK_IN_PROGRESS.md](WORK_IN_PROGRESS.md), [ROADMAP.md](ROADMAP.md), and only the contract in [ARCHITECTURE.md](ARCHITECTURE.md) that applies to your task. Use [VERIFICATION.md](VERIFICATION.md) for checks and CI. The user's latest instructions take precedence over everything here.

## Overriding current-stage priority (user-directed, 2026-12-09): basic content functionality first

**Every workstream aims to make more content work in ordinary play. Breadth of working content comes before depth of verification, unusual interactions, or polishing mechanics that already work.** This governs every priority, roadmap item, assignment and open PR below. Full automation is still the end state; hardening belongs to Stage 2.

### Composition correction (user-directed, 2026-12-09)
Do not create spell-specific profile switches, family payload interpreters, or new spell transaction executors merely to enable more content. If an action requires several approved primitives, compile those into one ordered declarative program with typed dependencies and branches, and execute through the existing PrimitiveNativeRegistry, EffectRegistry and ActionResolver. A new primitive is justified only by a missing reusable mechanical contract; source-specific choices, formulas, ranks, triggers and effects belong in data. Existing compatibility paths stay until the replacement is usable, but must not be expanded as the target architecture. This requirement applies equally to spells, feats, items, creature abilities and hazards. Record missing leaves as blockers rather than creating new per-content runtimes.

### Stage 1 — enable basic functionality (current)
- Prioritize missing ordinary gameplay routes for campaign characters, spells, feats, class features, equipment, enemies, hazards and campaign progression. Use the census to find content that cannot be used yet, and prefer shared mechanics that unlock many occurrences.
- Make each mechanic work from its actual owned or authored source through the normal production path, including its requirements, costs, targets, outcomes and state updates. Reuse existing native primitives and source data. Never fabricate behavior or declare unsupported content complete.
- Write the minimum focused tests that prove ordinary end-to-end use and essential rejection/debit behavior. Keep behavioral regression suites and required build/CI gates. Retire completed one-time content-entry and migration audits from automatic CI. Fix real failures that block ordinary use or threaten correctness, ownership, data integrity or persistence; never weaken existing safeguards.
- **Stop expanding a slice once its basic functionality works.** Record what is left and move to the next missing content family. Do not add permutations, exhaustive degree/seed matrices, uncommon combinations, rare weapon or creature modes, special reaction chains, adversarial checkpoint fixtures, niche compatibility cases or polish when ordinary play already works, and do not open an edge-case workstream to avoid moving on.
- Execution probes demonstrate basic functionality; they are not a goal of their own. Add or repair one only to establish a usable route or name a real blocker. Keep census classifications honest and distinguish basic execution from complete automation.
- Apply this to existing PRs too: land coherent, verified basic-functionality changes, record nonessential follow-ups, and redirect ongoing work toward missing content. Do not abandon a broken merge candidate or remove existing functionality in the name of breadth.

**Selection test before starting or continuing any task:** what ordinary content that cannot currently be used will this change enable? If the answer is only a rare scenario, more assurance for a working mechanic, or polish, defer it and pick a basic-functionality blocker.

### Stage 2 — hardening and completeness (deferred)
Rare interactions, exhaustive verification, niche rule variants, unusual save/resume combinations, broad interoperability and polish wait until basic campaign content works broadly and the user starts Stage 2. Record deferred items briefly in the PR or recovery index instead of implementing them. Mandatory regressions and critical correctness fixes are never deferred.

## Top priority (user-directed, 2026-12-08): supported rules on by default; coverage measured by the campaign
Subject to Stage 1 above:

1. **Supported rules are on by default.** An owned feat, feature or item whose pinned Foundry rule elements are all types with a production handler on the core `RuleRegistry` (see `src/lib/rules/core/ruleRegistry.ts` for the current list) runs automatically through the registry, keyed by compendium ID. No per-item allowlist or review record is needed. An item with any unsupported element type or unresolvable predicate stays off and is reported as manual with its blocking key; never run part of an item. Prove each handler with handler tests plus a sample of real published items. The curated `src/data/compendium/runtime-*-rules.json` catalogs are override/exception lists, not admission gates. Extend coverage by adding a handler, which turns on every item that needed only it.
2. **Coverage is measured against the campaign.** The headline metric is the campaign census (`bun run census`): every feat, feature, spell and item on the party at their campaign levels, plus every enemy, hazard and ability in sessions 1–6, each marked automated (runs through the engine and is tested), partial, or manual with its blocker. Prioritize by census entries unlocked and state the census delta in every rules PR (CI posts it and fails if retained content loses automation; intentional roster/placement changes are reported separately). The catalog-wide [player automation report](docs/PLAYER_AUTOMATION_REPORT.md) is secondary.
3. **Full automation is the end state.** Nothing may require GM adjudication. Mechanics that cannot fit are flagged by the [integrability scan](docs/INTEGRABILITY_SCAN.md) and get an automatable alternative or are removed; record each decision in `src/data/compendium/integrability-decisions.json`. GM prompts and manual fallbacks are never a final state.

### Most direct path to automated play (user-directed, 2026-12-08; reordered 2026-12-09)
Basic execution probes and missing primitives first; exhaustive verification later. The census at `ab03be6` was 212 of 1,083 automated, because campaign content is mostly actions Foundry does not encode as rule elements and the census only credits families it can probe. Evidence: [reassessment](docs/CAMPAIGN_CENSUS.md#reassessment-2026-12-09-main-ab03be6). Work in this order and report the census delta for each step:
1. **Execution probes for families the census cannot credit**, settling through the native resolver as Strikes and spells already do: (a) owned actions and reactions with no runnable rule elements (Shield Block, Battle Medicine, Reactive Strike, Reach Spell, ...), (b) party equipment (weapon Strike, armor/shield AC and Shield Block, consumable activation; still hard-coded manual in `scripts/campaign-census.mjs`; the story Wayfinder needs an identity decision), (c) whole-enemy `enemy:*:review` flags replaced by execution checks. A failing probe names the missing route; never mark a family automated without execution.
2. **Spell primitives:** spell attack, automatic damage, healing, Light and direct-save admission, reused for enemy innate spells.
3. **One generic applier for Foundry effect items and inline links** (`@UUID` spell/feat effects and condition links, `@Damage`, `@Check`, `@Template`): Shield and Bless first, then inline-link enemy abilities, requirement/grab targets and speed-penalty effects. Creature save abilities already run through `scripts/monster-save-reader.mjs`.
4. **Standard creature abilities written once as primitives** (Grab, Reactive Strike, Knockdown, Ferocity, Swallow Whole, Push/Pull) plus sense types (wavesense, tremorsense, motion sense, telepathy, scent). Migrate `monsterGrab.ts` and `legacyReactiveStrike.ts` into them; no new content-named handlers.
5. **Rule handlers in census order:** GrantItem from packs (satisfied when the granted item is owned and itself runs), ChoiceSet from recorded builder choices, then ActiveEffectLike actor values, Note, ItemAlteration. No per-item translation.
6. **Route every battle-board action through the engine** and retire the legacy board path.

*Awaiting the user's approval, do not start:* rebuilding `feats.json`/`spells.json` from the pinned `data/pf2e-source` archive and keying spells by compendium ID. Most flagged spell differences are only key format, but Boomerang Shot and Flame Wisp would regress until the converter handles mismatched Foundry damage IDs.

Where each kind of Foundry mechanic lives (effect packs, inline links, ability glossary, action macros, enemy-ability links) is mapped in [docs/FOUNDRY_DATA_MAP.md](docs/FOUNDRY_DATA_MAP.md); check all of it before calling anything "no Foundry data".

**Canonical data:** `data/pf2e-source` (pinned Foundry revision in its `manifest.json`) is the single source; every other compendium file is a generated derivative. Keep Foundry's item shape and compendium IDs for owned items. Do not port Foundry's runtime: its links are click-to-apply buttons, and the engine applies them.

## Composable mechanics
Follow [the composition contract](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#current-architecture-priority--composable-native-mechanics-2026-12-06) and its [engine review adoption order](docs/RULES_AUTOMATIC_ACTION_COMPOSITION.md#engine-review-findings-and-adoption-order-2026-12-06). Generalize simple native primitives and combine them declaratively; content is data and provenance. Extend the existing resolver, effect registry, ownership, event and checkpoint contracts instead of adding a new executor or a per-content adapter. Before adding a handler, show why existing primitives cannot express the mechanic and test more than one content shape. Treat existing specialized paths as migration fixtures. Do not add content helpers to `statistics.ts`, `defensiveGeometry.ts` or `playerRules.ts`, feature-specific `Combatant` fields, or content-named effect handlers.

## Recoverable development
- Start from actual main HEAD and inspect open PRs touching your paths. A chat summary or old checkpoint is not proof of current state.
- Work one bounded vertical slice at a time (scope, implementation, focused tests, commit, handoff). Aim for 2–5 coherent files per slice where sensible, without splitting an atomic contract. Large requests authorize multiple slices, not one huge uncommitted change.
- Commit early to a named branch, with tests alongside the implementation. Mark unfinished work draft. Never replace main wholesale or force-push shared branches.
- The PR description is the durable task record (template in [WORK_IN_PROGRESS.md](WORK_IN_PROGRESS.md#per-task-recovery-record-put-in-pr-description)). Update it at each checkpoint and before returning, so the next agent resumes from repository state.
- WORK_IN_PROGRESS.md is a short coordination index, not a journal: replace superseded status instead of appending.
- Keep tool output small: file names, targeted line ranges, compact CI summaries and only the failing step's log excerpt. Never load generated compendiums, whole diffs or archives into context.
- Prefer fresh conversations for new milestones. Resume from a PR number or workstream name; don't ask the user to repeat a recorded plan. If a tool fails repeatedly, checkpoint and report the blocker.
- Recheck main before integrating and reconcile semantic overlap; never blindly merge old PRs. Claim tests ran, checks passed or work merged only when confirmed at the exact revision. Check CI once after other useful work instead of polling.
- Do not weaken behavioral tests or frozen dependencies to save runtime. Do not re-audit whether merged content was entered correctly (user direction 2026-12-09): retire historical entry checks and fixed inventory/count assertions, but keep reusable validation, runtime behavior, source integrity, build and persistence checks. Do not trigger builds or deployments just to produce a status report.

## Draft completion and integration discipline (user-directed, 2026-12-10)
- Before starting a slice, finish existing open drafts for the same workstream instead of opening an overlapping PR. A fresh conversation does not justify a fresh branch.
- Once a coherent basic-functionality slice passes its checks, reconcile main, mark it ready and integrate it. Do not hold a passing draft for edge cases, exhaustive tests, census polish or a broader later version.
- Older integration blockers come before new overlapping work. While CI runs, do independent integration work rather than polling or duplicating.
- A retained draft must name its concrete missing functionality, failing or pending check, conflict or dependency, plus owner and next step. Stale PR descriptions are not evidence.
- When another PR supersedes a draft, compare the actual changes, carry over unique useful work and essential regressions, then close the draft with a link and explanation. Never silently discard unique work.
- The integration owner keeps an oldest-first queue separating ready, blocked and superseded work, and prefers shrinking the backlog to opening drafts, without merging unfinished or unverified code.

## Project invariants
- **Enemy ammunition (user-directed, 2026-12-08/09):** enemy ranged attacks never consume ammunition; NPC bombs and thrown weapons are unlimited unless the stat block records a finite quantity. Reload costs, loaded state, weapon ownership and legal targeting still apply. Player ammunition, player consumables and other finite NPC consumables are unchanged. Never invent a quantity.
- **Explicit rules only:** every benefit comes from an owned rule (feat, class feature, item); no automatic grants by level alone and no automatic bonus/rune progression. Unsupported mechanics fail closed or stay explicitly manual.
- Use the native resolver, ownership, transactions, condition state, event clocks and save paths; no duplicate engines. Distinguish imported, compiled, bound, executable and verified.
- Maintain the offline source archive and pinned compendiums. Preserve authored campaign identity, separate saves per story, stable IDs and compatibility facades.
- Keep hand-authored modules cohesive (generally 200–500 lines, not many tiny files).

## Before ending a turn
Report the PR/branch/commit, verification observed versus pending, blockers and the next concrete step. If nothing was committed, say so. A new chat must be able to resume without this conversation.
