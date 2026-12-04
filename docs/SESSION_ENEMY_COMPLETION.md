# Sessions 1–6 enemy completion milestone

Independent workstream on integration/session-enemy-completion. No campaign balance edits, new ability activation or parallel rules engine.

## Inventory and evidence

Run `node --test tests/session-enemy-inventory.test.mjs` and, after dependency installation, `node scripts/run-session-enemy-audit.mjs session-enemy-audit.json`. The runner bundles the actual six exported session graphs and replaces image imports only. It excludes standalone encounters because they are not combat nodes in those graphs. Conditional placements remain included even if a particular playthrough avoids them.

Initial source inspection: 26 campaign encounters, 79 placements, 55 published placements and 24 authored placements. This is a provisional source count until the runtime report passes. Repeated published roots are grouped by exact compendium ID, authored ones by session/node/placement, not display name. The report captures native-candidate, manual, review and scoped-native-evidence requirements separately. None is complete verification. Source notes may overlap more specific requirements; occurrence counts are not content-unlock counts. Source root priority is the distinct number of roots affected by each domain, not a dependency-aware estimate of fully unlocked creatures.

## Next implementation batches

1. Review the generated per-root report; enumerate all missing source/occurrence bindings and template variations. Separate exact existing native coverage from unsupported mechanics. Use trusted archived rules and campaign-authored text; no name-only activation.
2. First production cohort: shared weapon riders, monster action costs, exact spellcasting entry/DC/resource identity, and damage defenses needed by the actual roster. Reuse combatEngine, monsterRules, monsterSpells, shared native action transactions and reviewed source ownership. Prefer shared primitives over creature-specific branches.
3. Geometry, movement and condition/affliction lifecycle; then multi-step activities, triggered reactions, auras and remaining custom/published prose.
4. Tactical AI: legal usable action generation, conditional target choices, limited-use resources, and appropriate movement. Validate native decisions and save/load; avoid adding duplicate executors.
5. Promote each root only after all source occurrences have a reviewed disposition and actual encounter behavior tests. Include both successful and unsuccessful outcomes, action and MAP costs, target legality, modifiers, duration, reaction timing, resources, conditional spawning, and checkpoint restoration.

Existing agents' work remains authoritative where it overlaps. Use merged #130 monster ownership, #133 action composition, #101 spell targeting and existing reviewed Strike riders. Reconcile #169 if it lands. Do not assert that reference-only or headless compiler output is gameplay-ready.

## Limitations

This first batch measures inventory and candidate gaps, not fully implemented enemies. It does not yet independently compare every authored description with the native executor, verify all repeated placement template differences, enumerate campaign hazards outside enemy statblocks, or certify AI usage. The dedicated CI workflow must confirm actual graph execution; local connector environment has no repository clone/network build access.

## Batch 2: first production repair

Baseline workflow [47254069075](https://github.com/drag0nblad3/pf2edm/actions/runs/47254069075) passed all inventory, bestiary and monster regressions; app build also passed. Actual graph: 49 distinct roots (25 published, 24 authored), 79 placements, 110 non-spell ability occurrences, 13 spell occurrences, 81 Strikes, 53 defense rows, 11 Strike rider rows, 64 manual occurrences. Findings array empty. These are inventory counts, not missing-mechanic counts.

The native Grab/Knockdown path uses the preceding successful Strike marker. Positive action payment previously left that marker alive across unrelated actions and a failed visibility flat check. Clear it on positive enemy action debit before outcome settlement; a subsequent successful ordinary Strike may set it again. Legacy off-turn Reactive Strike does not mint or overwrite that marker. AI and execution both require matching weapon and target, sufficient actions, finite Athletics, legal melee reach and unblocked line of effect, and a unique matching one-action ability. No MAP debit for the follow-up itself. Add actual decision and debit regressions.

This is a bounded repair, not full Grab/Knockdown certification: maintaining an existing grab, forced movement/release lifecycle, critical-failure choice, reaction/transaction settlement and exact published attack-effect identities still need review. Generic zero-cost actions that break adjacency require a later explicit action-event policy; the positive-debit invalidation does not cover every such action. No new creature has been declared fully verified. Fresh CI required before integration.

## Batch 3: exact creature immunities

All 11 workflows for the Batch 2 head 6b2cc36e passed. A new bounded defense adapter matches explicit incoming whole-effect traits to native immunity records (mental, poison, disease, death/death-effects, sleep, fear) and checks directly applied conditions by exact identity. Generic native spell attack/save/projectile preflight already uses spellEffectImmunity; the shared save outcome condition settlement now skips immune conditions and preserves other outcomes. Persistent damage checks reuse the existing typed damage immunity helper. No extra immunity derived from creature trait or spell name. No changes to the underlying catalog, no new serialized fields.

Tests use actual instantiated Shadow, Brine Shark, Living Waterfall and Mist Stalker statblocks, exercising poison and paralysis immunity, positive/negative traits, bleed, sleep vs unconscious, mixed conditions and JSON restore. The four roots represent seven placements (Shadow 1, Brine Shark 3, Living Waterfall 1, Mist Stalker 2). This does not certify all their abilities or all routes: bespoke spells, direct maneuvers, non-spell abilities, critical-specialization condition events and compiled effect application need independent route coverage.

### Source-grounded blockers for the next defense batch

Exact pinned Foundry revision 7d3884d3ef447afbb4434ec4d0802cceaa615ac7, reviewed upstream actor records:

- Monster Core Shadow (VotlWUsFKdOrHWF6): all damage resistance 5, doubled vs nonmagical, except force/ghost-touch/vitality/spirit; Light Vulnerability changes whether a particular attack is magical. Damage-event source/material/magical-light identity must be known before applying this rule.
- Monster Core 2 Stalker Automaton (DPPATAIrZ7rJJtJG): physical resistance 5 except adamantine.
- Monster Core 2 Clockwork Soldier (7xZDgCCOkbDAv4Sm): physical resistance 5 except adamantine or orichalcum; also orichalcum weakness 5. Material must be tied to the actual damage source, not the actor's inventory or display name.
- Monster Core Will-o'-Wisp (KgJq51AeYrENo3Db): explicit spell immunity with three named exceptions. Requires exact spell identity and coverage of all cast routes; magic damage is not proof of spell origin.

Current compact creature snapshot omits those conditional resistance rows and does not carry rawRules/alternateSpeeds in the reviewed checkout. The inventory consequently undercounts structured rules, casting entries and movement requirements. Do not activate unconditional approximations. Next: introduce source-backed conditional-defense inventory and exact runtime event context, then adopt shared mitigation and spell gates with regression fixtures. No full-readiness promotion.

## Batch 4: conditional damage resolver bridge

Batch 3 head f1e7a9bb passed all 11 workflows. The three pinned actor resistance rows above are now represented in a small exact-parent adapter to the existing generalized `mitigateDamage` core; no second mitigation pass. Encounter acquisition uses the existing independently checked monster root, now including authoritative construct-resistance suppression when relevant. Unknown facts are not treated as nonmagical or ordinary material. Direct spell attack/save/projectile damage and the atomic direct-save settlement provide definite magical origin and no ghost-touch; material inventory remains unknown. The adapter supports explicit closed material inventory, magical and ghost-touch facts for other future callers. Tests exercise actual instantiated roots, mixed damage, precision immunity, exceptions, double resistance, orichalcum weakness, suppression, invalid/stale roots, and native HP settlement.

Compatibility boundaries: legacy saves without the reviewed root remain inert. Unknown-context, mixed-source and exploit paths retain legacy settlement and expose a conditionalReview diagnostic; they are not verified. No weapon material import, magical weapon/lighting projection, persistent-damage origin preservation, spellstrike/combined strike context or special spell route migration has been completed. Direct spell material exceptions (e.g. Needle Darts) are not inferred. Core resistance prevention is observed, not revealed as an exact nominal resistance. Wisp spell immunity still requires exact source identity across routes. Next batch should thread explicit weapon source facts through ordinary Strike, reaction and checkpoint settlement, then handle Wisp and remaining special abilities. Fresh CI required before integration.

## Batch 5: actual weapon damage-source projection

Batch 4 head a819246f passed all 15 CI workflows. Added explicit optional closed weapon source inventory. Native builder catalog weapons carry ordinary material and known empty property-rune inventory; Pathbuilder import retains explicit empty rune inventories, but unknown imported material stays unknown. Exact Ghost Touch rune, positive potency/striking, or a Runic Weapon effect on the same weapon can establish positive magical facts. No display-name inference, actor-wide inventory inference or implicit nonmagical assumption. The projection is bounded to single-source melee Strikes. Legacy ordinary Strike settlement and atomic Strike/reaction settlement now pass the same source context, including the defensive preview and serialized damage delta. Combined activities with multiple successful child Strikes discard the first child's whole-event context rather than misapply it.

Regression fixtures exercise a real level-2 native Fighter weapon, the three reviewed defense roots, positive and negative rune/material facts, same-weapon Runic Weapon, absence of material provenance, mixed/ranged gates and deterministic JSON damage-delta replay. Fresh CI required. Existing saved weapons without new metadata remain conservative; no automatic material migration from Pathbuilder display names or undocumented fields. Actual precious-material selection/import, ammunition, magical-light provenance, mixed component tags and persistent source identity remain pending. In particular an ordinary nonmagical Shadow Strike cannot be certified until magical-light exposure is resolved; the helper accepts explicit light facts but live callers do not yet supply them. Checkpoint validation of weapon acquisition facts themselves is not independently implemented. No creature is marked fully verified.

## Batch 6 — scoped magical light vulnerability

The ranked session audit and restored frozen lockfile passed workflows 47390840873, 47390840838 and 47390840877. Bosun is the earliest repeated published root; Shadow appears in Session 2 and has a reviewed damage-source bridge already. Monster Core Shadow light vulnerability treats attacks by a creature in magical light or using an object in magical light as magical against that Shadow. See https://pathdb.net/creature/shadow and pinned actor ID VotlWUsFKdOrHWF6.

Mark newly created combat/exploration spell light with explicit magical provenance. The shared Strike adapter resolves the actual attacker's square against current attached-source bearer positions, radius and light blockers, only for the exact trusted Shadow root; ambient brightness, legacy unlabeled sources, overlapping darkness, independent object location and mixed/ranged sources remain unresolved. A closed dark map with no sources supplies the bounded negative. Both legacy and atomic ordinary melee Strike callers use the adapter. No general weapon magical trait is granted. Fixtures cover ordinary damage, resistance doubling, magical light, stale bearer coordinates, other roots, blocked light and unknown provenance.

Limitations: the existing illumination system does not separately locate equipment or prove ambient provenance, and restored dynamic light sources are not independently re-authorized by this change. Existing legacy defensive callbacks and other damage routes need separate scope review. No whole-creature promotion. Fresh CI required. Bosun's Command and pike follow-up, actual material acquisition, and Will-o'-Wisp exact spell identity remain next cohorts.

## Batch 7 — Bosun Pike and Strike, bounded reposition option

All 18 workflows at a3ac8c18 passed. Pinned NPC Core actor XrXTfNGxEWLE9Qqb has two-action Pike and Strike: exact melee pike occurrence FXduVQD4iGJxgXX2, followed on a hit by either a five-foot reposition within reach or a fist Strike at the same MAP. The solo Session 1 dock boss cannot use ally-only Bosun's Command on itself. Command frequency, language/sense and status modifiers remain pending.

Add trusted encounter acquisition for the Bosun and a one-child variant of the existing activity/Strike reaction-window resolver, selecting the reposition option only. One two-action parent payment, ordinary Strike damage and defenses, one MAP increment, and no reposition on a miss/disruption/defeated target. Reposition is bounded to same-level, open, unoccupied squares within pike reach; unsupported movement states fall back to ordinary enemy actions. AI uses the exact source, not actor name. The fist branch remains explicitly unsupported pending full nonlethal/paired Strike handling. Tests exercise actual published initialization, hit/miss, invalid source and blocked target state. Fresh CI required. No complete creature claim.

## Batch 8 — conditional fist follow-up and nonlethal settlement

Batch 7 failed typecheck because the added fixture omitted the required worldFlags argument; fixed here. Add the exact published fist occurrence and deferred two-child plan. The initial pike must hit; on miss the optional child is skipped without MAP. Each attack settles independently (not a combined damage packet); both use the pre-activity attack count. Reposition remains the exclusive one-child alternative. A target defeated after the first Strike stops the activity and flushes incurred MAP. AI chooses a valid branch and admitted resolver transactions do not fall back to a second payment.

The fist's nonlethal trait requires actual damage settlement. For simple single-source nonlethal Strikes, propagate the explicit fact through atomic damage plans, deterministic replay, ordinary board Strike and legacy defensive reaction. On dropping to zero without existing Dying, a normal PC becomes unconscious/prone with no Dying or initiative shift; enemies retain the unconscious marker and are defeated for encounter purposes. Mixed atomic activities carry nonlethal only if every hit is explicitly nonlethal. Legacy combined activities, alternative lethal/nonlethal attack intent, independent persistent damage, extraordinary linked HP/creature cases and recovery of defeated enemies require separate review. No new whole-root certification. Reconcile overlapping PR #205 before merge rather than installing two nonlethal implementations.

## Batch 9 — Bosun's Command shared action

Exact published Command description and trait inventory, actor acquisition, and three independently inspected NPC Core language rows (Bosun, Dockhand, Guard). No default language for authored or other creatures. Register a native action in the existing resolver; one action, once per round through abilityResources, positive/negative recipient constraints, shared auditory disruption after payment, target immunity, typed attack status stacking, +10-foot status Speed through native reachability and recipient-end duration. AI avoids solo/self use and redundant applications. Clear line of effect is a conservative proxy for audibility; sound propagation, alternate movement speeds, overlapping reapplication/refresh and unknown recipient language are not generalized. The source text has no invented range cap. Tests use actual archived actors and the live dispatch API, covering expiry and next-round use after JSON restore. The source-specific condition records share the native list and stacking adapters. Fresh CI required.

Batch 9 CI caught duplicate fixture import and missing authoritative sound-production/Raging trait facts in the shared ActionResolver context. Supply them for this exact spoken action; Deafened remains a disruption check, not inability to speak. Fresh CI required.
