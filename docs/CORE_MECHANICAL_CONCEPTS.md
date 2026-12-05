# Universal mechanical concept inventory

Canonical machine-readable inventory: `src/lib/rules/diagnostics/mechanicalConcepts.json`. Stable dotted IDs describe bounded mechanical capabilities, not content names or trait tags. The initial 132 entries include 78 source-located helpers and 54 defined audit targets. A defined target may already exist elsewhere; it is not a finding of absence. Implemented means an exported handler was located, not that every RAW case works. Candidate suites are pointers, not test execution evidence.

Stages: defined → implemented → integrated (production caller evidence) → exclusive (competing handlers removed or justified) → verified (pinned passing behavior/parity evidence). No initial entry is promoted beyond implemented. Review each bounded semantic claim; avoid treating a broad family as fully automated.

Content reviewers declare canonical IDs in the existing CoverageSource.requiredRules / SourceEvidence.requiredRules. Use coverageFromMechanicalInventory to compare a reviewed inventory against the master list; unknown IDs fail closed. A helper alone maps to partial. Complete source coverage still requires source review, relevant trait coverage, verified paths, and no duplicate handlers. Do not guess requirements from names or tags. Do not replace the existing player automation report's evidence model with metadata-only certification.

Next slices: condition effect source ownership and legacy projection; Retch/Escape/Stand action binding; unified checks and resource/event paths; damage and dying; movement/targeting; equipment; magical effects; exploration/downtime. Add integration evidence with actual caller paths, exclusive evidence with removal/authority review, and verification evidence with exact revision and tests. Keep this list updated with each slice.

## Dependency prioritization

`assessMechanicalDependencies` groups explicit source declarations by canonical concept, separates complete source reviews from provisional declarations, reports stale source keys, and ranks known low-level dependencies first. It does not infer mechanics from traits or confer verified status. Sources with no declared requirements remain visible as review gaps. This is a planning view alongside, not a replacement for, the player automation report.

The scheduled player automation report now embeds this independent dependency view in its Markdown and JSON outputs. Requirements are explicitly declared in each existing evidence record's `mechanicalRequirements.rules` array; the separate `reviewed` boolean means the *whole mechanical definition* was reviewed. The initial 68 declarations are provisional mappings of documented slices, not complete source certifications. Undeclared sources remain review gaps. The verification queue and player automation statuses remain unchanged.

## Recovery and lifetime boundary consolidation

The live board now refreshes primary and linked reaction availability after turn-boundary expiration. Committed Quickened debit rechecks its declared action ID against the currently active grants; a preview cannot pay with an expired permission. Retch uses the same canonical debit, and reach reconciliation, Escape and Retch discard only the temporary HP pool bound to the removed application. Lasting conditions retain application identity across encounter settlement.

Heroic Recovery is a shared vitality transition: all available Hero Points are spent, Dying is removed, Wounded is unchanged, and a zero-HP actor remains unconscious. Ordinary recovery preserves that unconscious state as well. Linked condition-driven HP loss applies each participant's death threshold independently rather than copying the eidolon's unmanifested state to its summoner. Full shared-pool cap arbitration and initiative relocation for non-damage HP loss still require review. The impending-Dying-increase Heroic Recovery prompt is not implemented by this slice.

Inventory after the recovery slice: 138 concepts, including 45 defined, 52 implemented and 41 integrated. These are source-level stages only. Regression fixtures have been committed; do not mark concepts exclusive or verified until competing paths and exact-head test results have been reviewed.

## Declarative refresh and sustain grants

Condition replacement versus maximum-value refresh is declared by the applying source rather than inferred from effect names. Explicit spell save outcomes can declare a validated refresh policy and sustain clock; Witch content declares its own policies. Other existing conditions retain the maximum-value default.

The Witch sustain adapter now selects eligible source-owned sustain applications using their declared clock, not a list of hex names. Ordinary Sustain and Cackle share renewal, and ordinary Sustain uses canonical action payment. Ambiguous source/application matches are rejected rather than refreshing multiple effects. Regression fixtures cover independent casters, weaker replacement, the default maximum-value policy, explicit declarations, validation, source-scoped renewal, and Quickened Sustain.

This slice is not a general Sustain UI or a migration of all existing duration storage. Remaining non-Witch sustain callers and legacy duration authority require further consolidation.

Current inventory: 140 concepts (45 defined, 52 implemented, 43 integrated). No concept is marked exclusive or verified merely from these source changes.
