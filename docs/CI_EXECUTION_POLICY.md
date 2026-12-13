# CI execution policy

Routine PRs retain the existing path-selected regression coverage. Identical clean-checkout commands now run in a shared job on the union of their former triggers; fixture-specific and historical overlay commands remain in their original groups. Original step IDs remain to avoid breaking group dependencies. The shared job fails independently, so its failure is included by the existing CI passed gate.

Each regression runner installs dependencies once. Group resets still remove generated and untracked files but retain node_modules; the historical agent overlay only changes source files, not the dependency lockfile. Do not add dependency mutations within a group without isolating or reinstalling its dependencies.

Player automation correctness tests still run on relevant PRs. Full report generation, determinism checks, queued coverage verification and publication run nightly or manually. Full archive coverage reports and their diagnostic uploads run nightly or manually; exact-source evidence and behavioral assertions still run on their original PR triggers. The enemy-data audit still validates source data on its existing triggers, but its diagnostic upload is restricted to nightly/manual runs. Other artifact and fixture-specific checks are unchanged.

No branch-protection rules or source-size limits were changed. Compare actual CI wall time and runner minutes before and after merging this change.

Primitive verification: the targeted suite runs on every existing primitive workflow trigger. Full archive materialization, archive-wide gameplay sweeps and dependent semantic reconciliation run on source archive, generated compendium, primitive/compiler tooling, semantic review, dependency or workflow changes, and nightly/manual runs. Runtime-only combat changes retain all existing targeted tests; broad cross-content sweeps are deferred to the nightly run. The pinned semantic baseline and all existing verification commands are retained. A routing regression checks this policy.
