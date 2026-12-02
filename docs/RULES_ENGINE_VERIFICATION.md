# Rules engine verification (Agent G)

Companion to RULES_ENGINE_PARALLEL_DEVELOPMENT.md. Initial baseline 933fd0ff366ad351922584e0f1e740bd68a4b56b. This is a verification workstream, not a statement of implemented coverage.

## Diagnostic contract

`src/lib/rules/diagnostics/coverage.ts` accepts evidence from registry, compendium and runtime adapters. This independent reporting interface is provisional; align it with Agent A's shared contracts rather than adding competing runtime contracts.

- Stable source identity is the pair of source kind and ID. Duplicate IDs within a kind are blocking findings.
- Trait recognition, implemented mechanical traits, and classification-only traits are counted independently. Unknown, partial and unsupported traits are reported rather than silently treated as harmless.
- Complete automation requires a reviewed list of required rule IDs, no unresolved issues and verification of all declared applicable execution paths. The list cannot be inferred from tags. Missing level is not assumed to be zero.
- Unsupported imported elements, manual adjudication, partial rule definitions, missing rules and unverified callers remain visible. Multiple active handlers for a rule in one execution scope are flagged; different subordinate-action scopes are not conflated.
- The reporter does not discover handlers from runtime code, normalize traits or prove that supplied evidence is true. Registry and runtime owners must provide evidence. In particular, a caller must not set reviewed=true based solely on matching text or tags.
- JSON output contains rows, summaries and issue counts. lowLevelGaps supports priority sorting; spell rank versus creature/feat level must be supplied with appropriate category-specific filters.

## Initial gap register

| Gap | Evidence / regression requirement | Owner | Status |
| --- | --- | --- | --- |
| Exact trait matching | Legacy computeMAP uses substring matching for agile; require canonical exact trait semantics and no accidental matches | B/C | Legacy risk identified; migration test needed |
| Multiple attack penalty | Legacy computeMAP supports ordinary and agile MAP, and a boolean Flurry target. Verify separate hunted-target context and level-dependent improved Flurry during migration | B/C | Basic helper fixtures written; live paths unverified |
| Check degree | Thresholds +/-10 and natural 1/20 one-step adjustment; verify identical outcome for skill, spell, enemy and weapon checks | C/H | Baseline helper fixtures written; cross-source execution pending |
| Incapacitation | Verify source rank/level threshold, both offensive check and defensive save direction, and exact boundary | B/C | Pending shared API |
| Trait context | Parent activity, subordinate action, weapon, spell and creature traits must not all propagate indiscriminately | A/B/E | Pending shared API |
| Double application | Legacy and inherited handler cannot both apply same mechanic for one action instance | A/H | Diagnostic fixture written; real runtime evidence pending |
| Unsupported elements | Imported rule element not executable must remain visible and block complete automation | F/G | Diagnostic fixture written; source adapter pending |
| Action costs/reactions | Validate subordinate costs, delayed MAP, Reactive Strike timing/disruption, duplicate trigger prevention | A/D/E | Pending shared API |
| Parity | Same deterministic input and random sequence through player, AI and simulator must give identical mechanics and trace | H/G | Pending shared resolver |
| Save compatibility | Load pre-overhaul save fixtures and compare conditions, resources, inventory and campaign references after migration | H/G | Need sanitized baseline saves and migration contract |

## Verification sequence

1. Run `bun tests/rules-coverage.test.ts` for focused coverage and existing numerical helper fixtures. The fixtures' registry and sources are synthetic evidence, not compendium statistics.
2. When A/B/C/D/E/F contracts land, adapt diagnostics to real normalized definitions and add cross-source fixture execution with deterministic randomness. Preserve baseline helper tests until the replacement is verified.
3. Require negative cases for missing/unsupported mechanics, explicit exceptions, invalid targets, unverified paths, and legacy/inherited duplication.
4. When H integrates live callers, compare results and state transitions across player, AI and simulator, including rejected actions, interruption and saves. Never mark an integration path verified based on a unit test of a helper alone.
5. Run targeted tests first; broader lint, compendium verification and build at synchronization milestones.

Initial fixtures are committed but have not been executed in a repository checkout. No generated data, runtime state, shared contract, package scripts or other agent-owned files are modified. Full inventory, actual coverage percentages, runtime parity and save compatibility are not yet established.
