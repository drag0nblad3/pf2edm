# Universal mechanical concept inventory

Canonical machine-readable inventory: `src/lib/rules/diagnostics/mechanicalConcepts.json`. Stable dotted IDs describe bounded mechanical capabilities, not content names or trait tags. The initial 132 entries include 78 source-located helpers and 54 defined audit targets. A defined target may already exist elsewhere; it is not a finding of absence. Implemented means an exported handler was located, not that every RAW case works. Candidate suites are pointers, not test execution evidence.

Stages: defined → implemented → integrated (production caller evidence) → exclusive (competing handlers removed or justified) → verified (pinned passing behavior/parity evidence). No initial entry is promoted beyond implemented. Review each bounded semantic claim; avoid treating a broad family as fully automated.

Content reviewers declare canonical IDs in the existing CoverageSource.requiredRules / SourceEvidence.requiredRules. Use coverageFromMechanicalInventory to compare a reviewed inventory against the master list; unknown IDs fail closed. A helper alone maps to partial. Complete source coverage still requires source review, relevant trait coverage, verified paths, and no duplicate handlers. Do not guess requirements from names or tags. Do not replace the existing player automation report's evidence model with metadata-only certification.

Next slices: condition effect source ownership and legacy projection; Retch/Escape/Stand action binding; unified checks and resource/event paths; damage and dying; movement/targeting; equipment; magical effects; exploration/downtime. Add integration evidence with actual caller paths, exclusive evidence with removal/authority review, and verification evidence with exact revision and tests. Keep this list updated with each slice.

## Dependency prioritization

`assessMechanicalDependencies` groups explicit source declarations by canonical concept, separates complete source reviews from provisional declarations, reports stale source keys, and ranks known low-level dependencies first. It does not infer mechanics from traits or confer verified status. Sources with no declared requirements remain visible as review gaps. This is a planning view alongside, not a replacement for, the player automation report.

The scheduled player automation report now embeds this independent dependency view in its Markdown and JSON outputs. Requirements are explicitly declared in each existing evidence record's `mechanicalRequirements.rules` array; the separate `reviewed` boolean means the *whole mechanical definition* was reviewed. The initial 68 declarations are provisional mappings of documented slices, not complete source certifications. Undeclared sources remain review gaps. The verification queue and player automation statuses remain unchanged.
