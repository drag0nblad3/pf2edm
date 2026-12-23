# Rules engine integration — merged foundation handoff

## Active automatic integration roadmap — 2026-12-03

Follow [Automatic Content Engineering Roadmap](../AUTOMATIC_CONTENT_ENGINEERING_ROADMAP.md) for the next engineering milestones, A–D automatic integration assignments and acceptance gates. Prioritize reliable level 1–5 progression and the first actual automatic published-content vertical slice in parallel. The existing log below is historical; check current main/CI and the new roadmap before assuming older status statements are current.

## Current checkpoint and content-unlock roadmap — 2026-12-02

This section supersedes older progress statements below; retain the historical log. Evidence: main's source manifest, refresh comparison/status, integration handoff, and PR metadata through #72 and the conditional Strike branch. A merged subsystem does not imply complete RAW coverage.

### Current state

- #54 merged: pinned revision `7d3884d3ef447afbb4434ec4d0802cceaa615ac7`, 95 open-licensed Actor/Item packs, 29,977 root documents, 123,624 including embedded records, 36,033 rule elements, 173 exclusions. Refresh status is success with `playableSnapshotsReplaced: false`. No runtime network dependency. Archive labels: 14 translation candidates and 36,019 untranslated at generation; not a current live coverage census.
- #47, #49–#54, #56–#58, #60–#66 are merged. Guarded ordinary Strike, ground movement, reactions, checkpoint persistence, Hero Point/Reactive Shield, supported critical specialization, four paired and three sequential activities, shared condition restrictions/numerics, equipment Manipulate windows, per-weapon attempt history, explicit grip and rune provenance are landed. #62 restored offline lockfile consistency after token sync.
- #67–#70 merged: 164 worn-item source projections, offline source-opportunity census, reviewed transitive Fighter/Champion/Monk action grants (reconciled #55 as #69), and 10 reviewed contextual feat modifiers. #46/#48/#59 overlap newer merged work; compare semantic changes before closure. #71 merged after integrated and web-app checks. #72 merged after integrated and numerical checks; a separate web-app run was not observed for #72.
- Original audit/AI/simulator queue remains open: #8–#12, #14–#22, #24–#30 (see historical queue for exact dependency chains). Reconcile behavior and preserve audited changes rather than wholesale branch replacement. #22 is consolidated skills. No automatic rune progression.
- Refresh comparison: playable feats 6,422; spells 1,862; creatures 1,205; equipment 4,274; familiar abilities 85; staves 160; tactics 37. Candidate counts unchanged; 257 spell records changed; runtime feat catalog candidate grows from 7 to 38 (+31). Review actual fields before activation. Archive totals include embedded copies and different editions, not unique playable entries.
- Baseline grant audit: 1,910 unresolved (277 dynamic, 560 target not in snapshot, 1,073 unsupported format). The #69 reference resolver is newer than this baseline; recompute using its archive audit rather than assuming those references remain unresolved.

### Frequency-driven opportunity

Counts from `data/pf2e-source/manifest.json` include repeated and embedded instances. They indicate potential applicability, not newly automated content. Multiple elements may be required per source; prose-only mechanics are not counted.

| Family | Occurrences | Investment |
| --- | ---: | --- |
| FlatModifier | 8,046 | Shared typed selectors, predicates, base provenance |
| RollOption | 5,129 | Authoritative scoped options and toggle lifecycle |
| ActiveEffectLike | 3,113 | Allowlisted typed derived-state contributions |
| ItemAlteration | 2,753 | Reversible instance-scoped item profile mutations |
| DamageDice | 2,364 | Shared damage riders, critical rules and grouping |
| GrantItem | 1,910 | Exact reference graph and acquisition/choice lifecycle |
| Note | 1,863 | Contextual manual reminders, not automation |
| Aura | 1,568 | Spatial membership, source durations, entry/exit |
| ChoiceSet | 1,492 | Persistent validated source-scoped choices |
| Resistance / Immunity / Weakness | 1,734 | Conditional defense and packet semantics |
| AdjustDegreeOfSuccess / AdjustModifier | 1,260 | Shared degree and modifier adjustment stages |
| Strike / AdjustStrike | 1,061 | Derived strikes and shared attack pipeline |

Top five families: 21,405 occurrences (59.4%); FlatModifier and RollOption: 13,175 (36.6%). Expand existing implementations rather than rewrite. Feats contain 999 ItemAlteration, 801 ActiveEffectLike, 657 GrantItem, 620 FlatModifier, 582 RollOption and 304 ChoiceSet occurrences. Class features contain 496 ActiveEffectLike, 430 ItemAlteration, 395 GrantItem and 197 ChoiceSet. Equipment contains 1,100 FlatModifier. Spell effects contain 375 FlatModifier, 145 ChoiceSet, 103 DamageDice and 98 Resistance; spell records themselves contain very few rule elements, so translation alone does not automate casting.

### Delivery waves (parallel where contracts permit)

| Priority | Work package | Exit criteria |
| --- | --- | --- |
| P0 | Reconcile remaining audit branches; extend the merged #68 opportunity census into a content-level coverage index. | Exact owned source identity, no duplicate effects, measured coverage by type and level, reviewed candidate projection, combined CI. |
| P1a | Extend existing FlatModifier/RollOption/AdjustModifier/AdjustDegreeOfSuccess. | Shared skills, Perception, initiative, attack, save, AC, DC selectors; explicit base provenance; positive/negative stacking, unknown predicate handling, actor and target scopes; no double application to Pathbuilder totals. |
| P1b | GrantItem/ChoiceSet graph and source lifetime. | Level, edition, acquisition, equipment, choice, removal and transitive ownership; cycle/ambiguity rejection; exact grant identity; live action registration for core classes and ancestries. |
| P1c | Unified effect lifecycle and generic casting/activation primitives. | Source-scoped duration, stacking, sustain, dismiss, expiry, immunity windows; targeting, saves, basic saves, attacks, heightening, costs, slots, areas, conditions, item charges; reuse same commands for spells, items and monster powers. |
| P2a | ActiveEffectLike and ItemAlteration. | Typed allowlist for derived attributes, proficiency, action/weapon properties, speeds, defenses; reversible contributions, explicit ordering and provenance, no arbitrary upstream path writes. |
| P2b | DamageDice, DamageAlteration, IWR and generated Strike. | Typed damage riders, predicates, precision, persistent damage, fatal/deadly, grouped damage, conditional defenses, weakness exceptions, one settlement path. |
| P2c | Skill/basic actions and monster abilities. | Shared check/degree/action/effect vocabulary for Trip/Grapple/Shove/Reposition/Escape, movement/stealth/recovery, Grab/Knockdown, breath attacks, poison/afflictions; low-level audit reconciliation. |
| P3 | Auras, ephemeral effects, special resources and remaining action composition. | Spatial entry/exit, turn events, team and target scope, bounded recursion; no duplicate aura applications; effects cleanly removed. |
| P4 | Broad content activation and AI/simulator parity. | Prioritize core classes/ancestries, levels 1–5 and enemy levels -1–6, spells ranks 1–3. Live PC, NPC, and seeded simulator use equivalent mechanics; explicit manual/unsupported paths and browser tests. |

P0 and P1 have highest marginal leverage. Casting/effect lifecycle and skills/monster abilities are high priorities despite lower declarative counts because their source mechanics often live in prose or structured non-rule fields. P4 verification should begin in P0, not wait until all adapters ship.

### Coverage contract

Track source revision + pack + stable document/embedded identity + edition + occurrence index, required mechanical capabilities, relevant selectors, context/predicate support, source ownership and execution binding. Report separately: archived, parsed, translated, executable binding, reachable live UI/AI, mechanically verified, partial/manual, unsupported. A source counts as fully automated only when all required mechanics including prose exceptions are verified; unrecognized rules must never silently succeed. Deduplicate embedded copies when measuring distinct playable content; keep raw occurrence totals as a separate metric. Rank by newly complete low-level content per work package, not raw rule counts alone. Establish per-level and per-category baselines before publishing any automation percentage.

Use existing A–H contracts; avoid a competing resolver. One owner per action; no fallback after rejection, pending or disruption. Preserve campaign saves, recorded RNG, idempotent decisions, deterministic tests, offline builds and explicit rune ownership. Source/archive tooling must remain out of the client bundle. Assign separate owners to stat pipeline, grant/lifetime, effect/casting, damage/item profiles and verification; coordinate shared files before merging.

2026-12-02. This is a merge and integration assessment, not a declaration of live rules-engine parity.

## Merge checkpoint

All eight foundational PRs are merged into main: A #34, B #38, C #36, D #33, E #32, F #31, G #35, H #37. Also merged #7 (standalone/low-level rules), #13 (class builder audit), and #23 (read-only bestiary audit). Draft B and G were marked ready for the requested coordinated merge; their incomplete runtime scope is unchanged.

A's latest branch failed typechecking because a heterogeneous fixture array inferred an optional undefined property that was not valid JSON. Explicit ActionDefinition typing fixed it; the subsequent branch build, core checks, and pinned integration passed. After merging, main failed on import.meta.glob in Bun tests. The headless asset guard in 3f4f832595f9658ed45af227a6c450f419ddd373 preserved the Vite macro, and the main PWA run 46998087851 passed.

The actual merged checkout gate is the `rules-integrated` step group in .github/workflows/ci.yml. It runs subsystem tests, A and G cross-agent fixtures without pinned overlays, and offline inventories. Pinned/synthetic fixture success does not certify live player, AI, or simulator behavior.

## Outstanding audit merge queue

21 PRs remain open at this checkpoint. Do not treat a merge into a stacked parent as delivery to main. Local GitHub clone was unavailable (DNS); connector merge requests #8, #11 and #12 returned conflicts. Do not overwrite shared runtime files to resolve conflicts.

| Batch | PRs | Work and gate |
| --- | --- | --- |
| AI/simulator | #8 -> #10 | Semantically combine utility AI with #7's published spells, monster Grab/Knockdown followups, damage components and reach fixes. Preserve both test sets and the headless asset guard. Then merge/retarget simulator; preserve deterministic replay. |
| Source fidelity/enemy audit | #9 -> #24 -> #25 -> #27 -> #28 -> #29 -> #30 | #9 remains draft with explicit all-snapshot refresh requirement. Verify the actual pinned refresh and reconcile snapshot manifests before merge. Then merge stacked branch changes in order, reconciling shared AI and combat rules. |
| Spell/equipment | #11, #12 | Conflicting shared files. Preserve #7 heightening/manual handling, item identity and inventory settlement, without automatic rune progression. |
| Class/ancestry | #18, #14 | #18 stacked on merged #7; fix fixture typing and reconcile updated builder/weapon/condition interfaces. #14 previous CI failed importing Vite glob in Bun; rebase and verify with main guard. |
| Skills | #22 supersedes #15, #16, #17, #19, #20, #21 | Consolidated #22 is the intended integration branch; fix WeaponAttack fixture typing and reconcile shared runtime. Close superseded individual PRs only after verifying all their changes are included. |
| Core rules | #26 | Rebase onto updated main; previous CI failed on Vite glob; reconcile flanking with #29 and recovery with #22. |

## Shared integration backlog

Wave 1 foundations are landed. Wave 2 compatibility is not complete; Wave 3 live basic actions have not been migrated. Keep content agents working on research and test fixtures but do not start bulk production definitions before their required contracts are executable.

| Order | Owners | Deliverable |
| --- | --- | --- |
| 0 | G/H/A | Run combined-main gate; address every failing fixture. Refresh evidence-based inventory and gap register. Check actual main types and eliminate pinned-checkout assumptions. Resolve audit branches above before runtime edits. |
| 1 | A/B/C/D/F | Agree one authoritative RuleContext/roll selector, source/occurrence identity, normalized scoped TraitRefs, capability-binding manifest, explicit edition policy, and state-change schema. Replace temporary structural interfaces with imports where applicable; unify typed modifier contributions. Unknown applicable rules fail closed; retain manual/legacy ownership explicitly. |
| 2 | H/A/D | Implement one production snapshot store and atomic mutation/CAS port, including action pools, condition source instances, shield/weapon/item state, pending working state, receipts, RNG checkpoint, ruleset fingerprint and save migration. UI, AI, simulator use the same store/commands; legacy writes must go through the same ownership boundary. |
| 3 | H/A/B/D/G | Pilot Raise a Shield (or Stand if the movement/event ports are ready first). Register actual action definition, validate equipment/conditions/target, consume cost once, apply condition and expiry. Verify preview purity, no duplicate cost, stale requests and save/reload. Distinguish Shield spell. |
| 4 | E/A/H/D/B | Wire actual event emitters and authorized child execution. Use a single transaction-scoped event schedule through start, movement, attack-targeting, preliminary degree and damage-before-HP windows. Revalidate reaction eligibility and authorization before debit. Preserve event/occurrence identity across save/resume. Wire Stand, Step, Stride. |
| 5 | C/B/D/E/H | Migrate Strike end-to-end: selected weapon/attack mode/attribute, agile and MAP, modifiers, visibility, degrees, damage grouping, IWR, Shield Block, HP and persistent damage. C must not be followed by legacy damage or MAP. Verify player, enemy and simulator against fixed rolls, state and trace. |
| 6 | E/A/C/D/H | Wire seven baseline activity plans (Sudden Charge, Double Slice, Flurry of Blows, Hunted Shot, Twin Takedown, Quick Draw, Running Reload); exact costs, child permissions, interruption, deferred MAP and grouped damage. Integrate four baseline reactions and bind full E scenario harness. Spellstrike remains separate. |
| 7 | F/A/B/C/D/G | Run pinned-source scan and provenance/reference audit. Connect supported FlatModifier/predicate candidates as registered contributions; use explicit choice, grant, equipment/investment and source-instance policy. Expand adapters in priority order, never execute arbitrary Foundry code. Reconcile #9's data migration and generated snapshots. |
| 8 | G/H + I–P | After vertical-slice gate, migrate low-level basic/skill, feat, spell, equipment and enemy definitions by priority. Check true runtime coverage, duplicates/bypasses, deterministic parity and old saves. Remove legacy handlers only for verified migrated actions. |

## Non-negotiable integration requirements

- One action has one execution owner. No fallback after resolver rejection, error, disruption or suspension; no double application.
- Preview never pays or rolls. State changes, effects and pending windows commit atomically. Authenticated decisions are idempotent and replayable.
- Scoped traits are inherited through actual action/weapon/spell/effect contexts. Recognition is not implementation, and implemented traits do not prove complete automation.
- All generic mechanics belong to shared subsystems; content definitions express explicit exceptions, not duplicate math or special-case UI handlers.
- Campaign rules edition is explicit, independent of imported source edition (including Flourish per-turn vs per-round).
- Preserve existing audited low-level features, no automatic rune progression, offline play and bundled source fidelity.
- For each migration verify live player, AI and simulator commands from the same snapshot and seeded random stream, plus rejected paths, interrupted actions, reaction resume, legacy saves and persistence handoff.


## Reassessment after production pilots (2026-12-02)

Main contains #39 and #40 (Raise a Shield, Stand, shared action payment/recovery, degree/MAP arithmetic, duration/speed and Reactive Strike eligibility). #41 adds ordinary Step/Stride with path validation; #42 adds per-square continuation and test reaction execution. Both are still awaiting full app validation at this checkpoint. Do not equate fixture reaction execution with live Strike. Current damage extraction branch moves post-reaction HP/conditions/initiative and intel into a pure shared operation, delegates temp HP and recovery flat check to C, and preserves legacy mitigation pending a supported-defense projection.

### Revised priority

1. Gate #41/#42 and this extraction with full typecheck, focused regression and app build. Keep the 21 original audit PRs as a distinct merge backlog; resolve semantic overlap before importing enemy/skill/class content wholesale.
2. Extract a pure attack operation from executeStrike: weapon/mode, range/visibility, scoped attack modifiers, fixed RNG, degree, damage packets and feature exceptions. Reuse the shared damage transition, rather than introducing a second HP executor. Migrate simple melee and expand only with coverage of every claimed case.
3. Connect the real Strike provider to movement windows; use explicit pending/decision/disruption publication through H. Move presentation out of React updater callbacks; store turn owner/initiative, pending state and RNG with combatants before enabling any resumable production reaction. Then connect Shield Block, Nimble Dodge, Reactive Shield.
4. Migrate legacy IWR into C only after source-specific resistance/weakness/precision and exploit-vulnerability parity; preserve unresolved conditional defenses as explicit unsupported cases. Integrate D source-instance condition/HP lifecycle and actual save migration. Preserve existing combat-end persistence.
5. Resolve AI/simulator #8/#10 and share commands, RNG and fixture parity. Finish E baseline activities and F supported Foundry rules, then bulk low-level migration and legacy removal.

The app is not a fully inherited PF2e rules engine. It is a mixed-owner migration. Runtime integration coverage is action-level, not inferred from library test counts. Do not enable resolver-to-legacy fallback after rejection, pending or disruption.


## Atomic Strike pilot checkpoint

PR #44 merged with numerical, integrated and full PWA checks passing; superseded #42/#43 closed after comparing file contents. The new pilot branch uses the existing A/H snapshot/gateway and E movement scheduler, not a competing store. `combatActionDebit` is now used by the board and basic action resolver; ordinary Strike advances MAP once, and the opt-in reactive Strike provider debits one reaction with zero MAP advancement. The shared Strike effects produce JSON deltas; recovery dice are captured in the damage delta and are not rolled twice. The headless integration fixture uses the real Combatant, weapon, check, damage and initiative path. Unsupported weapon traits, critical specialization, on-hit effects, ranged/reload, Hero Point/Aid/defensive decisions and forced actions are explicitly rejected. Threatened movement remains legacy-owned for the live board (no opt-in Strike geometry supplied). Do not switch live ownership until the pending decision UI, stable turn-owner identity, explicit RNG, interrupted receipt presentation and save/restore path are integrated. The remaining original audit queue is unchanged.


## Defensive reaction and live routing checkpoint

PR #45 merged after integrated and full PWA checks passed. PR #47 connects Nimble Dodge targeting and Shield Block pre-HP windows to the same E driver, including nested Reactive Strike during movement. Supported ranged attacks use the same Strike command and unload a reload weapon; ranged attacks with a potential unsupported Reactive Strike trigger stay legacy-owned. Shield Block uses C's arithmetic and is deliberately gated when IWR, precision immunity or exploit vulnerability would alter the blockable packet.

The board now offers a guarded live route for supported ordinary Strikes and threatened movement. It preclassifies capability before dispatch; unsupported activities/conditions/critical specialization, Magic Shield, Champion reactions, Hero Points and Aid stay legacy-owned. Aura/Runic Weapon render projections are not silently ignored: they disable Strike geometry. Pending commands publish the full resolver snapshot, use exact decision/window/revision IDs, block legacy writes, suspend enemy-turn scheduling, and display a modal with player reaction choices (enemy Reactive Strikes follow the existing automatic policy). Initiative owner identity is retained during a committed Dying reorder, and receipt events drive basic logs and presentation. RNG is seeded outside the React state updater. Pending transactions round-trip in headless tests; live encounter persistence/navigation across a reload is NOT yet implemented. Existing PWA boot smoke is not an end-to-end reaction UI test.

Next: add browser combat scenario tests, persist a stable encounter envelope with turn owner/round/light/darkness and pending checkpoint, integrate IWR before Shield Block, Reactive Shield and Hero Points, then broaden traits/crit specialization and ranged reaction eligibility. Original audit merge queue remains a separate priority.


## Encounter checkpoint and defense-ordering checkpoint

PR #47 merged after integrated regressions and full installable-app validation passed. PR #49 introduces campaign/session/node-scoped combat checkpoints in the existing session progress namespace. The snapshot includes pending decisions, prepared action, working state, receipts and RNG, as well as round, stable turn owner, lighting/darkness, log, settlement metadata and next command sequence. Ruleset v6 is explicit. Invalid or incompatible checkpoints are not overwritten; discard/restart requires a direct player choice. Parent session persistence removes obsolete node saves only after saving the new node. Arena stays transient. Legacy callback decisions retain the last safe checkpoint rather than persisting a half-resolved action; this is rollback on reload, not exact restoration of legacy prompts. Browser storage quota, multi-tab concurrent editing and targeted live reload/browser interaction remain follow-up verification.

Damage resolution now exposes per-type mitigated packets from the existing IWR path. Shield Block eligibility, shield HP arithmetic and HP settlement share the post-IWR physical amount; an authorized hardness reduction runs after IWR, once, with the original packet data retained. Immunity can suppress the offer. This removes the blanket IWR gate without claiming that every conditional resistance/weakness is supported or that C's general-purpose IWR engine has replaced legacy defense selection.

Next: browser scenario/restore coverage, remaining reaction phases and critical specialization, then multi-action activities and audit/AI integration. Parallel #46/#48 overlap #47 and need comparison before separate merge.


## Strike outcome windows checkpoint

PR #49 merged with all validation green (including backup regressions). PR #50 splits Strike into initial attack roll, outcome decisions, final check settlement and damage settlement. Hero Point rerolls on failed supported Strikes use an explicit fortune choice, spend exactly one point rather than a reaction, retain MAP/cost and force the second roll. Sure Strike and devised rolls remain excluded from an extra fortune reroll. Reactive Shield is recognized from the exact feat grant and raises a held usable shield on a melee hit, reassesses the existing roll using circumstance AC, and consumes one reaction. Both use the existing pending transaction modal and scheduler, including nested reaction contexts. Checkpoint ruleset v7 intentionally rejects incompatible v6 pending transactions; completed checkpoints retain compatibility. The first-roll result is shown without exposing enemy DC. Hero Points on other checks and critical specialization, on-hit effects, Aid, Champion reactions and Magic Shield remain outside this slice. Targeted live browser interaction and cross-version pending-save migration remain outstanding.


## Critical specialization and paired activities

PR #50 merged with combined and full app checks green. PR #51 introduces a reusable critical specialization planner for sword, hammer, flail, knife, dart, spear, pick, brawling, sling and firearm effects already described in the local compendium. It uses recorded saving throws, class DC, attacker-clock duration and potency-aware persistent bleed. Conditions and extra damage enter the shared Strike transition; club/polearm/shield forced displacement, axe secondary target and bow/crossbow pinning remain legacy-owned. This is not a complete weapon-group rules audit.

Double Slice, Flurry of Blows, Hunted Shot and Twin Takedown use E's baseline composition plans and activity sequencer, the same resumable Strike outcome engine, one parent action debit and explicit child instances. The parent owns sequential/deferred MAP increments and grouped damage/IWR, including Double Slice precision-once and non-agile second attack penalty. Flourish is consumed in the same transaction. Same-target variants route live only after feat, weapon readiness, held hands, target, hunted prey and capability preflight. Child Hero Point windows survive serialization and resume without additional action payment. Distinct-target Flurry, paired critical specializations, ranged provocations and unsupported features remain outside this route. Checkpoint ruleset version 8 is explicit; prior pending versions still require a migration or explicit restart.

Next: Quick Draw, Running Reload and Sudden Charge composition with manipulate/movement triggers, weapon/critical choice support, broader live tests and outstanding audit/AI reconciliation.


## Runtime rule-element inheritance

PR #51 merged with all checks passing. Shift priority to the reusable import-to-runtime path. The Agent F conservative predicate/FlatModifier translator is now shared by offline diagnostics and runtime. The committed seed catalog contains exact open-licensed pinned upstream records for Incredible Initiative and Fleet. The new explicit rules refresh generator scans all passive feats with initiative/land-speed selectors, preserving raw sibling elements for audit; normal builds stay offline. The seed is not a complete generated catalog yet.

The runtime collects modifiers only from acquired, exact-matched passive feat sources, scopes occurrence identities to the owner, rejects ambiguous/dynamic/unsupported bindings, evaluates A predicates and uses C typed stacking. Live initiative consumes this pipeline in Perception, Avoid Notice and Follow the Expert branches; existing Scout and encounter circumstance bonuses stack correctly. Fleet is deliberately NOT added to imported final Speed. The generic selector API requires explicit base-stat provenance; a known pre-feat base can receive Fleet but normal sheet Speed may already include it.

Next extend selector bindings to checks with audited base-stat provenance, then activate declarative grants/choices and condition/equipment sources. Do not add imported modifiers to fully calculated Pathbuilder statistics or claim a whole feat is automated merely because one rule element translated. Refresh and inspect the complete source catalog before broad runtime adoption. Original audit and activity backlog remains.


## Scoped options and executable action grants

PR #52 merged after all three checks passed. PR #53 expands the verified seed catalog to seven exact pinned ORC records. The shared translator handles explicitly bound literal toggleable RollOption elements and active feat modifiers only when the execution adapter authorizes that source. Double Slice and Nimble Dodge now derive their scoped numerical modifiers from the imported rule elements: second child only, non-agile weapon only for Double Slice; accepted defensive reaction only for Nimble Dodge. Scope options are never persisted on the actor or accepted from caller choices. Existing legacy capability-only records retain their prior numerical behavior without stacking it with translated modifiers.

A central acquired-action grant registry exposes actor-scoped source identity and options for four paired activities and four reactions. The live transactional executor, reactive candidate discovery and resolver context consume it. Existing flags are compatibility inputs, not additional grants. The registry maps authored capabilities to existing executors; it does NOT yet resolve arbitrary Foundry GrantItem UUIDs, ChoiceSet, item activation, equipment or condition grant lifecycle. Those require validated source references and exact lifecycle semantics. Full upstream catalog generation still needs an explicit refresh; the generator retains the bound active feat sources and empty rule lists, without claiming that absence of source rules implies automation.

Next: bind GrantItem references through the reviewed source index, build explicit option domains from authoritative weapon/condition/equipment state, and integrate supported damage and defense elements with base-stat provenance. Continue targeted browser tests and reconcile audit branches.


## Comprehensive pinned source refresh

PR #53 merged. The comprehensive archive scans all Actor and Item packs declared in the pinned PF2e manifest, with open license checks, embedded source identities, unmodified system JSON, bounded deterministic shards, checksums and per-pack rule/level/type inventories. GrantItem references are audited with actual manifest collection names, not guessed directory names. The archive is outside the Vite source tree, so its full contents are not bundled into the offline application. All rule statuses distinguish translation candidates from actual automation.

The refresh workflow runs explicitly on the isolated refresh branch, builds the archive and regenerated projections, verifies the archive, records comparison details, and commits source data separately from the playable compendium. Candidate projections are artifacts, not automatic replacements for audited data. Review removals/changed fields and reconcile existing audit branches before activation. Normal application builds never fetch Foundry. No automatic rune progression changes.


## Shared condition projection

This branch makes the existing condition restriction subsystem the common read-only gate for Raise a Shield, Stand, ground movement preflight and continuation, Strike legality, and Reactive Strike discovery. Generic reaction eligibility also uses that gate, including Petrified. Restrained blocks Reactive Strike before an offer; Grabbed still permits attacks. Context options derive inherited conditions from the combatant snapshot, preserving observer-specific conditions and avoiding request-controlled toggles. Conditions remain in the legacy persistence store: synthetic projection IDs and placeholder durations must never be used for expiry, save migration or source removal. Numerical condition modifiers, discretionary restrictions, Grabbed manipulate flat checks, forced actions and effect lifecycle migration remain separate work. No imported projections or grants have been changed.


## Shared numerical condition and weapon context batch

PR #56 merged after both validation workflows passed. This branch redirects the live statusPenalty/statusBonus compatibility exports to D condition candidates and C typed stacking, including explicit weapon attack attributes when available. Legacy spell/skill attribute categories and generic Perception sensory assumptions remain for callers without better provenance. Bane/Bless/Courageous remain explicit legacy effect projections. Off-Guard derives from inherited scoped conditions (including Confused and Dying), and the live reachable-cell planner uses the same restrictions as transactional movement. The central attack calculator now owns Volley and range; these untyped penalties survive Sure Strike, which removes circumstance penalties only. Legacy and transactional Strike no longer duplicate Volley. Rules reference: https://roll20.net/compendium/pf2/Checks?expansion=0 and https://roll20.net/compendium/pf2/Spells%3ASure%20Strike?expansion=0; Foundry classifies Volley as untyped (creature/helpers.ts). No changes to save formats.

Resolver options now include observer-scoped target conditions and selected, recognized weapon traits, mode, explicit grip/load state and held shield status. Unknown/conflicting weapon trait sets are withheld; no arbitrary caller option or ambiguous negation mapping is authorized. This is a foundation for subsequent explicit FlatModifier bindings, not unrestricted Foundry execution. Paired activities continue deriving their child-specific weapon scope independently. Remaining numerical work: typed circumstance bonus candidates for Aid/Sweep, spellcasting attribute/vision context, and source-instance lifecycle.

The same branch also moves all attack modifier candidates into C's typed stack, including MAP and range/Volley (untyped), condition modifiers, Guidance, existing Aided, and caller-authorized circumstance candidates for prepared Aid and Sweep. The transactional and legacy Strike both use the same calculator and provide an Intelligence override for Devise a Stratagem; the explicit attribute delta remains applied separately to the imported base attack. Suppressed candidates are retained in a trace, and Sure Strike suppresses only negative circumstance candidates. Legacy Sweep's current turn-target history is retained, not certified as correct per-weapon history. Guidance is consumed by the existing action owner, not by preview.

AC and saving throws now also use the typed stack with explicit candidates. Off-Guard from the inherited condition graph and geometric flanking is emitted once; shield, cover and accepted defensive bonuses compete on the circumstance-positive side, while existing status bonuses and penalties compete independently. A detailed save resolver supports explicitly authorized situational candidates; the old getEffectiveSave wrapper remains compatible. Imported final base values are not recalculated or given a second proficiency/item bonus. New fixed-value regressions verify simultaneous typed positive/negative modifiers and source suppression.


## Transactional equipment interaction foundation

PR #57 merged with both validation workflows green. Draw, Stow and reload-1 now have registered Manipulate action definitions, authoritative selections and pure equipment deltas. Live unthreatened equipment actions use the existing revisioned transaction gateway, one ordinary action payment, and D's Grabbed disruption check with recorded RNG. Failed checks spend the action but do not change equipment. Stowing a raised shield clears the associated condition. Explicit hand state is required; threatened Manipulate actions and multi-action reload remain legacy-owned before dispatch, never after rejection. The shared equipment transition is reusable for subordinate Quick Draw and Running Reload. Those activities and actual Manipulate reaction windows remain unfinished. No inventory quantities, ammunition expenditure, automatic rune progression or save format changes.

### Manipulate windows follow-up
The first integrated test run passed but PWA type checking caught an incomplete weapon fixture assertion; corrected. Supported threatened Draw/Stow/reload-1 now suspend before applying equipment deltas using E's reaction driver and the existing nested Strike phase runner. Critical success disrupts Manipulate independently of damage and remains recorded across defensive windows. Declines preserve reactions; post-window state is revalidated and Grabbed's check uses recorded RNG. Unsupported reactor variants remain explicitly legacy-routed at preflight, and multi-action reload remains out of scope. The equipment receipt reports disruption without assuming the cause was a flat check.

Additional regression: a critical Reactive Strike suspends at nested Shield Block, round-trips through JSON, and still disrupts Draw after Shield Block is resolved. Pending UI labels now derive from the registered basic or activity ID instead of mislabeling Draw/Stow/Reload as Strike.

## Quick Draw composed activity
Quick Draw is registered with an exact acquired feat grant. The parent pays one ordinary action, Agent E's activity scheduler creates subordinate Draw and Strike instances, and the existing equipment and Strike handlers own all mechanics. Preflight projects the draw without mutating the snapshot. Manipulate disruption stops before Strike; MAP only advances when Strike executes. Reaction decisions persist through the parent activity continuation. Live Strike rows expose a Quick Draw button for stowed weapons on eligible characters; unsupported geometry/weapon/target variants are disabled, not silently approximated. Running Reload and Sudden Charge remain next composition work. No save schema changes.

## Running Reload composed activity
One ordinary parent cost, authoritative exact feat grant, existing ground movement and equipment handlers, and Agent E's sequential activity scheduler. Stride and Step variants are supported, with live reload-row controls and map destination selection. The reload is preflighted at the hypothetical destination and revalidated after actual movement; a critical reaction during the reload preserves movement while leaving the weapon unloaded. A movement disruption stops before reload. No extra MAP or Quickened cost waiver. Sneak, specialized movement, multi-action reloads and unsupported reaction variants remain outside the automated route. Tests cover both supported movement modes and destination-triggered reaction continuation.

## Sudden Charge composed activity
Remaster reference: https://pathdb.net/feat/sudden-charge . Two distinct registered Stride instances, each with its own path, Mobility handling and reaction opportunities, then optional melee Strike. The parent pays two ordinary actions and marks Flourish once, even if disrupted; MAP only changes if Strike executes. Player selects two waypoints and an explicit target/weapon or no Strike. Replans the second Stride from post-reaction state; no automatic replacement target. Completed movement is retained on disruption. Legacy double-speed movement and automatic first-target Strike removed for this feat. Ground Strides of positive distance supported; other movement modes and zero-distance Strides are not migrated. Shared subordinate invocation helper extracted and adopted by Running Reload. Tests cover independent movement IDs, costs, no Strike, Flourish, invalid movement and interrupted charge.

Waypoint markers identify both planned Stride endpoints on the grid. Additional regression verifies that a declined Reactive Strike on the first Stride may be offered again on the second, but a spent reaction cannot; the parent cost is not charged twice.

## Shared sequential activity runtime
Quick Draw, Running Reload and Sudden Charge now use one generic sequential runner for preparation, child IDs, provisional mutations, pending windows, replay-safe continuation, optional step skipping, disruption and initialization. Retains the prior v1 continuation payload shapes and exact occurrence IDs. Per-activity code now specifies selection validation and phase handlers rather than reimplementing the control loop. Paired damage-group activities remain on their separate driver because MAP and damage settlement timing differ. Added a Running Reload departure interruption/replay regression. No intended gameplay balance or save schema changes.

## Weapon-specific attempt history
The shared weapon trait profile now drives Forceful damage and Sweep/Backswing circumstance modifiers in both Strike paths. History is scoped to actual initiative owner and round, keyed by weapon instance and target, and records misses (including failed concealment flat checks). Fortune rerolls replace their attempt outcome rather than adding another. Legacy paired attacks pass the first attempt to the second projected actor. Ordinary MAP remains separate; old saves without history do not fabricate prior attacks. Turn reset clears linked-unit history. Atomic Strike supports Sweep and Backswing; Twin needs authoritative weapon-type IDs and weapon-based skill maneuvers are not yet recorded. No balance tuning or rune progression changes. References: Player Core weapon traits, https://roll20.net/compendium/pf2/Weapon%20Traits .

## Explicit optional weapon grip
Two-Hand and Fatal Aim are now projected from the shared weapon profile for both damage paths; Fatal and Deadly parse exact canonical traits rather than substring matches. No assumed two-handed grip from shield absence. Held one-handed weapons with Two-Hand or Fatal Aim can add a hand with an Interact (one ordinary action, Manipulate windows); ordinary Two-Hand can release one hand for free without triggering Manipulate reactions. Fatal Aim requires Interact to change either way and a free other hand to fire in its one-handed mode. Release still observes condition restrictions and Grabbed flat checks. UI exposes actual grip changes; unsupported reaction cases fail closed. Older save reloads without explicit hand maps retain legacy routing. Carry-only grip on mandatory two-handed weapons, dropped item state, and broader grip-dependent traits remain unmigrated. Sources: Player Core carrying items and Release (https://app.roll20.net/compendium/pf2/Carrying%20Items and https://pathdb.net/action/release), Fatal Aim (https://roll20.net/compendium/pf2/Fatal%20Aim). No rune progression changes.

## Passive equipment prerequisite: explicit rune provenance
Removed legacy automatic resilient-by-level bonuses and armor tier guessing. Pathbuilder imports explicitly worn armor rune tiers (caps only existing tiers when slicing); wealth reset strips actual applied tiers. Rune transfers update explicit weapon potency/striking metadata and no longer infer striking from inherent damage dice. Unknown legacy armor tiers block transfers rather than manufacture rune ownership or double-count baked bonuses. Character blueprint sync retains owned weapon identity, dice and property runes, replacing only the included potency contribution in planned attack totals; preserves explicit owned armor tiers instead of granting blueprint runes. For unknown legacy armor provenance retain AC/save totals until audited; this deliberately avoids guessing but can temporarily prevent proficiency updates. Armor base type/dex cap and multiple worn armor conflicts require further provenance work. General worn/invested item bonuses are not yet activated. Tests use pure provenance functions in the existing runtime modifier suite.

## Worn passive item pilot
Offline deterministic projection of literal unconditional item FlatModifiers for the 16 named skills and Perception from the pinned equipment archive. Exact catalog IDs, explicit inventory ownership and activation, investment gate, ten-item default cap, specific worn-slot conflicts, and typed stacking. Only newly rebuilt Pathbuilder skill/Perception bases declare safe provenance. Roster controls confirm actual worn/invested items; encounter and initiative receive a read-only stat projection, not a saved bonus. Legacy and iconic bases remain untouched. Conditional predicates, skill action-specific bonuses, equipment saves/AC/speed, combat activations, daily automatic investment reset, non-encounter skill resolution and slot exceptions remain unsupported. Investment choices must be reconfirmed daily. Generator checks archive hashes; catalog count 164 items / 164 literal modifiers.

## Inherited check pipeline checkpoint

#68 and #69 are merged with their respective checks passing. #70 is merged after both integrated and web app checks passed: ten reviewed contextual feat sources, explicit initiative statistic and action-only predicate domains, multi-selector deduplication, and improved Scout support. This is not a complete implementation of all ten feats.

#71 adds thirteen additional reviewed sources and proposes shared actual-save modifier and one-step degree adjustment stages. Nine effect-conditioned save feats use explicit spell traits; static save DCs are unchanged. PC and enemy spell saves share typed stacking with cover and status effects; enemy save-stat deduction uses the unadjusted roll degree. Aid and skill-based Escape receive the reviewed Reliable Squire, Musetouched, Helpful Poppet and Intuitive Cooperation mechanics, including the latter two's prose exceptions. The one-step adjustment subset is not a general degree-effect ordering or fallback engine. Merged after both CI checks passed. #72 also merged the non-spell monster save adapter and bestiary ability-trait preservation. Conditional damage defenses, conditional damage defenses, unarmed Escape, critical Escape movement and Breath Control's air duration remain separate work.

Next: extend the shared attack/damage predicates and explicit source-scoped effect lifetimes. Keep actual checks separate from DCs and do not apply unconditional imported modifiers to already-final character statistics. Persistent choice/grant lifecycle and typed derived-stat alterations remain high-value parallel work.

 
## Conditional Strike and source fidelity batch (merged #73)
 
The conditional Strike branch binds Strix Defender, Demonbane Warrior, Mountain Strategy (listed traits only), Undead Slayer, and Fearsome Brute to the shared Strike damage planner. Typed status and circumstance modifiers, including Forceful, now share one stack before critical doubling. Exact-source literal weapon-dice and frightened expressions, vampire doubling, and master Intimidation rank are explicitly reviewed; no arbitrary expression execution or name-based creature inference. Unknown target traits grant no trait bonus. Legacy Double Slice and the transaction path share the scoped second-attack penalty and record it in the attack modifier stack. Offline fidelity tests compare four compact runtime feat catalogs against the manifest-hashed archive.
 
Not complete: Mountain Strategy retaliation mark and custom ancestral foes, Demonbane Warrior sin vulnerability, Strix Defender target-specific skill and attitude effects, other dynamic expressions, damage riders and general effect lifetimes. Archive fidelity is not an automation coverage claim. Both rules and app CI passed after a typed fixture correction. Merged #73.

 
## Source-scoped target effects (merged #74)
 
Adds a serializable encounter-local effect instance with distinct owner, exact source, target, option and duration; refresh is idempotent per scope, and the existing duration engine advances it at the existing turn boundaries. Mountain Strategy now records its retaliation mark on the damaged owner after a confirmed critical attack with positive post-mitigation damage (temporary HP still counts). The mark is consumed only as a scoped predicate during that owner's Strikes, and expires on the tenth subsequent owner-turn start. A repeated trigger refreshes the duration; multiple targets and owners are independent. Active ownership is rechecked when projecting the effect. Ordinary transactional/legacy Strike, deferred reaction settlement, spell attacks, bombs and Elemental Blast provide explicit attack-critical provenance. Mixed normal/critical combined damage is conservatively excluded until attribution after mitigation can be established. Save critical failures, immunity and fully blocked damage cannot trigger it. Existing saves lacking the optional field remain valid. The generic duration helpers support other duration types, but only encounter turn ticking is wired live in this slice; source removal helper and elapsed/daily event dispatch require additional live adapters. Custom ancestral foes remain manual. No new blanket automation claims. Integrated rules, numerical regression and app build all passed; merged #74.

## Inherited Strike damage riders (merged #75)

Adds an allowlisted DamageDice adapter for seven exact feat occurrences: Pack Attack, Bloody Blows, Scalpel's Point, Artery Map, Sly Striker, Envenomed Edge and Coating of Slime. Maps authoritative Strike predicates (actual target off-guard, weapon traits/group/type, Devise a Stratagem substitution, ally reach and line of effect). Bounded Medicine rank and Sly Striker scaling expressions are reviewed; unknown source expressions are not executed. Uses shared predicate evaluator, injected dice, precision accounting, grouped damage packets and persistent damage settlement. Ordinary precision doubles on crit; critical-only riders do not double; all-hit persistent uses doubled dice on critical hits. Explicit lethal override on a nonlethal weapon is not yet supported, nor arbitrary damage-dice overrides, damage trait propagation, or other source lifecycle requirements. Source fidelity now includes five catalogs, with tests explicitly included in CI. No automatic rune progression. Require both integrated and app CI.

## Shared ally melee reach predicate (merged #76; both CI checks passed)

Player and monster Pack Attack now reuse one encounter predicate for distinct allies, actual melee weapon readiness, 3D distance and unobstructed line of effect. PC and allied NPC sides count together; the attacker and target cannot count. Missing map context grants neither conditional bonus. Ordinary monster Pack Attack remains ordinary damage (e.g. Monster Core wolf); the reviewed Werecreature feat remains precision. Some published monsters explicitly specify precision, so the legacy formula-only monster field still needs source-specific damage category provenance. Tests cover duplicate IDs, stowed weapons, elevation, intervening walls, missing geometry and critical doubling. No new compendium records or rune progression changes.

## Source-aware Strike damage and shared weapon eligibility (merged #77; both checks passed)

The bundled creature archive has 23 Pack Attack and 79 Sneak Attack occurrences. The bounded passive clause adapter recognizes all 102 base clauses, preserving source damage category (78 precision Sneak Attacks, one ordinary-damage Sneak Attack, 23 ordinary Pack Attacks). It handles untyped damage markup and exact Off-Guard references; unsupported or duplicate named source clauses do not silently fall back to a stale formula. Legacy saves with no named source retain existing formula semantics. The Street Musician and False Priest conditional increases still require explicit origin provenance; base damage only is applied. No new interpretation of unrelated ability prose.

Sneak Attack, Sly Striker and Devise a Stratagem use the same weapon predicate. The equipment archive's 55 thrown weapons distinguish bare thrown on native ranged weapons from numbered thrown on melee weapons. A native ranged javelin qualifies; a thrown melee spear without agile/finesse does not. No new weapon name heuristics; ambiguous or noncanonical legacy traits and explicit throw-mode UI still need migration. Tests cover source categories, legacy fallback, precision immunity inputs, both throw forms, and all bundled source occurrences. No automatic rune progression.

## Persistent damage lifecycle (merged #78; all three checks passed)

Shared persistence functions now compare complete supported formulas, retain the stronger same-type condition, use independent recovery for every damage type, and normalize damage types for immunity. Enemy turns no longer process just one damage type or clear unrelated persistent conditions. Ordinary persistent Strike riders double their dice on critical hits; explicitly critical-only riders do not. Unsupported expressions are not guessed. Full transactional turn scheduling and all direct condition-setter paths remain separate integration work.

## Worn save inheritance (pending CI)

Adds 18 exact equipment source records and 19 reviewed save modifier occurrences/variants from the pinned manifest-hashed equipment archive. The generator reproduces the compact catalog offline; its check runs in integrated CI. Actual effect checks use explicit effect traits and the existing predicate evaluator. Static save DCs see unconditional modifiers only. A shared effect trait scope is also used by inherited feat save modifiers.

Worn skill and save sources share inventory ownership, explicit activation/investment, exact usage-slot conflicts, and the default ten-item investment limit. Newly rebuilt Pathbuilder saves with unambiguous worn armor provenance declare the explicit resilient tier already included in the sheet total. Encounter initialization subtracts that known contribution only when reintroducing it into the typed stack, so resilient and item bonuses compete rather than add. Legacy saves with unknown provenance are not guessed or changed. Character blueprint updates preserve the marker only when the old and new resilient tiers are known. Reviewed item modifiers include all-save bands/bracers, fear-conditioned Will amulet (+3 from reviewed prose), status and circumstance bonuses, trait disjunctions and an illusion penalty. Roster activation remains explicit and daily reconfirmation is manual. AC and Dex caps, conditional skill/Perception bonuses, conditional save DCs, timed/activated effects, general attunement and exceptional slot limits remain outside this subset. No automated rune progression. Regression coverage checks ownership, investment, typed competition, static-vs-effect saves, roll outcomes, unknown provenance and duplicate source IDs. Require integrated and app CI.


## Shared actual encounter skill checks (proposed)

Use one typed stack for condition penalties, reviewed action-specific feats, Guidance, Aid, language, stylish and skill-stratagem bonuses, disarm grip and untyped MAP. Live skill-based Aid, Climb, Tumble Through, Escape, Medicine and the six combat maneuver/social checks share the new adapter; the numeric skill accessor also delegates to it. Demoralize's language penalty and a failed Aid penalty now compete as circumstance penalties instead of adding. Existing degree, action cost, target DC, immunity and condition settlement are unchanged. References: https://pathdb.net/action/demoralize and https://roll20.net/compendium/pf2/Basic%20Actions .

Already projected sheet skill totals are not decomposed; new item/proficiency candidates are intentionally excluded from this adapter until base provenance is available. Attack-based Aid, Perception/DC sensory context, unarmed Escape, skill weapon traits, skill audit branch reconciliation and action transaction migration remain separate. Tests extend the existing contextual feat CI suite with modifier attribution, highest typed penalty, competing bonuses, independent MAP and immutable base checks. Integrated and app validation required. No rune progression or new save fields.


## Verified skill-item provenance and weapon maneuvers (PR #80 extension)

The encounter snapshot now optionally carries active worn-item source IDs and exact included item subtotals. Ordinary skill checks reconstruct these candidates only when the subtotal matches the current reviewed catalog; legacy or stale snapshots retain their baked totals and suppress new item candidates. This is the prerequisite for future contextual skill item rules. The existing initiative and direct-stat projections remain intact. Trip, Shove, Grapple and Disarm using the existing selected, ready melee weapon inherit explicit potency metadata as an item bonus to Athletics (Player Core weapon traits: https://roll20.net/compendium/pf2/Weapon%20Traits). The weapon and worn item compete in the shared typed stack. No guessing from names, levels or attack totals; exact trait matching excludes ranged trip and other substring matches. Unknown legacy skill provenance intentionally prevents the new bonus. No required save migration, no automatic rune progression. Critical-failure weapon release decisions, ranged trip, non-potency weapon bonuses, and full transactional skill activities remain unimplemented. Conditional item catalog expansion and sensory Perception checks remain follow-up. Regression tests verify zero and nonzero subtotals, exact traits, equal/greater bonus competition, ownership, duplicate source IDs, old and stale snapshots, and unsupported proficiency contributions. Initial integrated tests passed; initial app type check failed on readonly fixture, corrected before this extension. Revalidate latest head in both CI workflows.


## Explicit Perception checks versus DCs (PR #80 extension)

Added reusable actual-check and passive-DC resolvers backed by shared statistic decomposition, condition candidates and typed stacking. Callers supply known sensory facts (mixed hearing, required hearing/vision, vision as sole precise sense, initiative and observer scope); no inference from vision labels. A required unavailable sense forces critical failure even on a natural 20. Deafened and blinded check-specific modifiers, and fascinated's Perception/skill check modifier, are excluded from passive Perception DCs; general penalties such as frightened still apply. Feint now uses the passive DC. Legacy numeric Perception accessor retains mixed-sense behavior for other callers. References: https://pathdb.net/condition/deafened , https://pathdb.net/condition/blinded , https://pathdb.net/condition/fascinated . Seek, observer-specific detection state, live initiative sensory binding, and other check callers are not migrated by this extension. Tests exercise sensory requirements, check-only versus DC penalties, observer scope and typed stacking. The initial integrated and numerical checks passed; app lint exposed an incomplete test-only ImportedFeat fixture, now supplied with all required fields. Latest head requires fresh CI before merging.
