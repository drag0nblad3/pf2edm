# Agent H — Runtime integration inventory and migration contract requirements

Status: Wave 1 inventory, 2026-12-02. Owner: H. This is a proposed integration sequence, not an implementation or a RAW certification. See [parallel development plan](RULES_ENGINE_PARALLEL_DEVELOPMENT.md) and [overhaul roadmap](../RULES_ENGINE_OVERHAUL.md). References below are approximate line numbers on the inspected main snapshot (7,382-line board; 1,737-line combat engine); use symbol names when rebasing.

## Observed execution paths

| Runtime entry | Present behavior / state ownership | Target boundary |
| --- | --- | --- |
| TacticalCombatBoard.tsx:415–560 | Encounter initialized in React; combatants, turn index, round, lighting, darkness, pending reactions/rerolls, consumable records and outcome are separate state fields | Authoritative encounter snapshot / command transaction; presentation state stays local |
| getEffectiveActions:543, spendActions:1405 | Effective actions and debits split; eidolon master pool, tandem bonus, rider/mount shared MAP; clamped debit | D owns resource semantics, A commits atomically; no UI debit |
| applyDamageToCombatant:1134, healCombatant:1362 | HP, mitigation, dying, linked eidolon HP and visual effects coupled to state setter | C computes damage, D applies effects/state, E opens reaction windows; renderer consumes committed events |
| resolvePreparedAid:1454, triggerReactiveStrikes:1483 | React-side reaction eligibility, roll and consumption | E event windows with explicit reaction response |
| executeStrike:1509–2186 | Used by PC weapon buttons, class activities, reactions and enemy Strike. Handles action debit, range/LOS, flat checks, rerolls, MAP, weapon effects, damage, feature exceptions and logs | Shared Strike definition and resolver, not copied into each caller |
| handleTileClick:2187–2396 | Target selection, movement, movement triggers, Sudden Charge continuation | UI emits coordinates / chosen action; resolver validates path and sequences activity |
| initiateSpellCast:2397, executeSpellCast:2473–3281 | Slot choice and targeting mixed with expenditure, rank, save/attack checks, conditions and bespoke spell effects | Separate target selection from execution; stable spell source and chosen rank/slot |
| handleClassFeat:3282–3495 | Named feat branches and multi-Strike sequences using flags, MAP overrides, multiple synchronous calls | E activities, scoped exceptions, single parent cost; no repeated UI invocation of subordinate rules |
| handleSecretCombatCheck:3549, handleTacticalSkill:3625–4163 | Secret checks, skill checks, maneuver, condition, action and class-feature interactions | Shared check/skill definitions and result disclosure policy |
| handleUseConsumable:4164–4467 | Inventory use, condition/HP updates, costs and consumption records | Explicit item instance, validation and committed expenditure; preserve persistence handoff |
| handleCommandOrSustainMinion:4468, handleMatureFreeAction:4495, handleActTogether:4516, handleCompanionSupport:4549, handleToggleMount:4564 | Linked-turn, subordinate, companion and mounting resource/state branches | D/E resource and activity ownership |
| handleEndTurn:4622–4816, handleDyingRecovery:4817 | Turn transition, condition decay, action recovery, recovery checks and resource reset | Shared lifecycle events, D/E transitions; no independent simulator lifecycle |
| handleResolveReaction:4879–5032 | Pending reaction React state; Shield Block and champion retaliation, etc. | Explicit continuation ID and decision; resume transaction exactly once |
| Enemy auto-turn effect:5046–5396 | Calls decideEnemyAction; Strike goes through executeStrike; stand, regrip, escape, reload, movement and abilities largely have separate inline execution | AI chooses command, same legality and execution as player; scheduler only |
| handleApplyAdjudication:5401 | Manual GM HP/condition adjustments | Explicit adjudication command with provenance, not falsely reported as automated |
| handleFinishEncounter:5424 | Maps battle state into onComplete payload for persistent character resources | Preserve existing handoff contract; projection from authoritative state |
| StandaloneArena.tsx | Uses TacticalCombatBoard, not separate mechanics | Automatically inherits migrated board actions |
| combatEngine.ts:987–1546, 1547 | initializeEncounterWithExploration / initializeCombatants | Keep stable initialization adapter until A/D lifecycle supports it |
| combatEngine.ts:1556–1737 | EnemyDecision / decideEnemyAction | Planner, never authoritative executor; validate every proposed command |

Observed lexical counts on the inspected board: 93 occurrences of setCombatants( and 38 occurrences of spendActions(. These are inventory indicators, not counts of distinct rules or proof of coverage.

### Shared helpers to preserve or delegate

- combatEngine.ts:73–172 condition query/add/remove/tick/cannotAct (D); 206–262 status penalties/bonuses, effective skill/perception, save features (C/D); 526–675 AC, shield, attack and save calculation (C/D/B).
- combatEngine.ts:24–72, 262–505, 676–948 geometry, LOS, lighting, flanking, movement and area templates. Reuse geometry; separate physical targeting queries from policy and side effects. A/B/E coordinate target rules rather than duplicating geometry.
- pf2eRules.ts:119–170 dice, formula, degrees; 215–243 MAP and critical trait dice (C/B). Inject RNG through shared resolver; leave helpers as compatibility delegates until migrated.
- spellcasting.ts:261 buildCastOptions and 398 expendSlot; preserve prepared/spontaneous/focus/staff source selection and slot identity. D owns resource semantics. No automatic rune progression.
- UI availability (getEffectiveActions, reachableCells, spellTargetingInfo, weapon/action buttons and filtering) is advisory; execution validates fresh state. Do not use visual disablement as sole legality gate.

## Simulator and concurrent branch dependencies

Main does not yet contain tools/fight-sim. Inspected PR #10, branch tools/headless-fight-simulator, engine.ts (380 lines). It imports production geometry, initialization, condition helpers and dice math, but implements local adjustedDamage (31), action spend (99), attack/Strike and saves (103–154), spells (around 195), command switch (288 onward), turn recovery/reset (334 onward), and AI dispatch (350). It also scopes a global Math.random override to synchronous fights; it explicitly rejects companion/eidolon parties. Its decision type is extended by the AI branch. PR #8 (enemy-ai-cognition) and PR #18 (audit/class-feat-combat) are open and overlap runtime responsibilities. Preserve their corrections; coordinate merge order and re-audit changed symbols before editing shared paths. Do not merge or rewrite those branches in this inventory PR.

Simulator target: retain seeded policy, scoring, statistics, fixture creation and CLI; replace execution branches and adjustedDamage with shared commands. Seeded random input must be explicit, not a global patch. AI scoring may estimate outcomes without performing rolls or debits. Unsupported action/companion mechanics must remain visible as warnings or explicit rejection until migrated; no false parity claims.

## Integration requirements to settle with A–E

These are requirements for the eventual legacyAdapter, not new competing public types:

1. A: immutable/read-only snapshot and revision or equivalent freshness guard; stable actor/target/source IDs; normalized action and invocation mode (ordinary, subordinate, reaction); deterministic execution identifier; preview versus execute; result statuses for rejected, committed and waiting for choice; authoritative state patches or replacement and event trace. Re-read current state at dispatch, not a stale render closure.
2. D: validation and commit use the same action-pool owner, restricted actions and frequency logic; handle shared MAP/resource links, free and reaction actions, resource consumption, HP and conditions. Never let legacy spendActions run for a resolver-owned action.
3. B/C: trait source context and numeric outcomes are consumed, not independently reconstructed by UI or AI; source action versus weapon versus effect remain distinct. Reject unsupported semantics or retain existing whole-action legacy ownership with explicit coverage status.
4. E: ordered reaction/choice windows and continuation; legitimate disruption may consume costs; resume exactly once without rolling again. A result waiting for choice must not be mistaken for rejected or sent to fallback. Movement and multi-action activities cannot be approximated as unrelated Strikes.
5. H: dispatch outside React state updater callbacks; no RNG/log/VFX or other externally visible effects inside updater functions. Apply committed state and publish presentation once per event. Serialize AI scheduling and player input around unresolved transactions; allow only explicit response commands during waits. Keep render selection, animations, camera, sound, targeting overlays and secret-check presentation outside rules.

### Ownership and fallback

Use one explicit routing table of migrated action IDs once A publishes the contracts. A command either uses resolver execution or the existing entire legacy action, never both. A resolver rejection, error, partial execution or pending continuation is **not** permission to fall back. Do not split resource debit, damage or trait processing across authorities. Enable a migrated action for all callers together or keep it unclaimed. Trace routing decisions in development diagnostics. Use side-effect-free comparison of preview/fixture results only, never dual live execution. Reconcile all direct calls and activities before deleting a legacy handler. In particular, simply wrapping executeStrike without accounting for activity overrides and reactions would double-count costs or MAP.

## Proposed vertical slices

| Slice | Commands and callers | Integration dependencies | Gate |
| --- | --- | --- | --- |
| H0 | Inventory (this PR), baseline paths and concurrent branch coordination | None | A receives requirements; G receives parity cases |
| H1 | Raise a Shield: board and simulator use the same basic action; AI can query/execute if policy supports it | A validation/transaction, D condition and action lifecycle | 1 action, legal shield, correct condition/expiry, invalid action no debit; preserve distinct Shield cantrip |
| H2 | Stand, Step and Stride, with PC tile/skill UI and AI choices plus simulator | B move traits; D resources; E reaction/movement windows; existing geometry | Shared legality, destination, costs and reaction timing; no duplicate movement triggers |
| H3 | Strike (ordinary PC and AI, simulator); melee then ranged/reload, visibility, damage and reactions | B attack/weapon traits, C checks/MAP/damage, D state, E reactions and rerolls | Fixed rolls and same snapshot yield same trace, MAP and HP; no double spending; retain exceptions and existing feature corrections |
| H4 | Escape, other skill actions, turn lifecycle, then activities, spells, item actions and creature abilities | A–F features plus content definitions | Each migrated action has full validation, targeting, timing and parity; explicit unsupported cases |
| H5 | Persistence projection and final removal of legacy branches | G regression and actual runtime parity | Existing saves load, encounter results persist, no silent mechanics loss |

H1 is a narrow proposed pilot, not a claim that AI currently chooses Raise a Shield. If shared event and movement primitives land first, H2 Stand may serve as the first truly three-caller pilot. A owns the final ordering of common contracts. Do not check off Wave 3 until a basic action actually executes through the shared resolver in live runtime and headless tests.

## Focused acceptance cases (handoff to G)

- Legal action and same snapshot + explicit RNG/choices produce identical final authoritative state and trace for UI, AI and simulator; UI effects do not alter mechanics.
- Invalid, stale, missing actor/target, insufficient resources, blocked target, and interrupted cases: explicit reason; no extra costs, rolls or retries through legacy. Pending reaction resume consumes its legitimate costs only once.
- Two sequential commands re-read updated state; rapid double submit or repeated reaction answer cannot execute twice; AI waits during pending user response.
- Basic pilot: missing/broken shield, already raised, action cost and expiration at proper turn boundary; verify AC is not counted twice.
- Movement: prone Stand, immobilized/Restrained restrictions, blocked destination, Step versus Stride reaction triggers, elevation and selected square.
- Strike: range, LOS, hidden/concealed flat checks, ordinary/agile MAP, reaction MAP behavior, loaded state, damage, shield mitigation, dying and actual resource use. Activities: shared parent cost, MAP timing, reaction interruptions and linked resources.
- End turn: Frightened, persistent damage, Slowed/Stunned/Quickened, reaction recovery and dying handling. No simulator-specific condition duration semantics.
- Persistence: encounter completion preserves HP, spellcasters/slots, focus, daily resources, hero points, shield HP, lasting conditions, consumable IDs, adjudication notes and Battle Medicine immunity (combat IDs translated back to sheet IDs). Baseline currently projects survivingHp with minimum 1; preserve compatibility and explicitly review death semantics before changing it.
- Manual adjudication is traceable and not marked automated; unsupported content remains flagged; no Gemini dependency or automatic rune progression.

## Save compatibility boundary

The inspected board initializes battle state from the party and encounter and hands final data to onComplete. Do not infer that pending encounter reactions are persisted: inspect session/campaign persistence and backup schemas before any save-format change. H owns or explicitly delegates any migration. Preserve existing IDs and payload shapes; version only if necessary, with old-save fixtures and rollback/recovery tests. No schema change in H0.

## Current work status

- H0 call-site inventory: completed on inspected snapshot; not an exhaustive audit of each content-specific action or every session-level persistence path.
- H0.5: runtime gateway implemented in src/lib/rules/integration/legacyAdapter.ts against the structural API published in Agent A PR #34 (availability, execute, resume, revisioned envelope, replay and pending states). It is generic so H does not need to copy or merge A's unmerged core files. No PF2e mechanics implemented in the gateway.
- Explicit action ownership, stale legacy handoff rejection, whole-envelope compare-and-swap, no fallback after resolver failure/rejection/disruption, pending legacy lockout, and replay without publication are covered by focused tests. The gateway does not yet implement legacy state commits, a production store, action definitions, actual core integration or UI wiring. Legacy routing is only a handoff, not an execution authorization; do not enable mixed mode without a common store.
- Focused check passed using local TypeScript strict compilation and Node execution: `tsc --strict --target es2022 --module commonjs --outDir out src/lib/rules/integration/legacyAdapter.ts tests/rules-runtime-adapter.test.ts && node out/tests/rules-runtime-adapter.test.js`. The tested file blob hashes match the branch files. Test resolver/store are fixtures, not the real A resolver. No full application build or parity claims.
- Gameplay call sites unchanged. H1/H2 await merged A/D/E contracts and an authoritative action definition, state mapping and event policy. Rebase/re-inventory before editing shared runtime files or pending simulator.
