# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 0d792836ddea6e0fdefb4f67afce94e5b7873e26

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 29 | 0 |
| changed | 108 | 0 |
| failed | 29 | 0 |
| never | 84 | 684 |
| scoped-pass-needs-case | 6 | 0 |
| stale | 3118 | 314 |

Pending direct changes: 108

## Current failures and source-review blockers
- feat:adaptive stratagem: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4.cases.ts
- feat:ageless spirit: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:animal elocutionist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:animal speaker: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:aquatic conversationalist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:area armor: Error: Unsafe test path tests/rules-atomic-strike.primitive-spell-area.cases.ts
- feat:break things!: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:clotting elixirs: Error: Unsafe test path tests/rules-alchemical-healing-doses.cases.ts
- feat:combat assessment: Error: Unsafe test path tests/rules-atomic-strike.fighter-activities.cases.ts
- feat:efficient alchemy (alchemist): Error: Unsafe test path tests/campaign-crafting.cases.ts
- feat:guiding shot: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4-books.cases.ts
- feat:healing bomb: Error: Unsafe test path tests/rules-native-mutagen-bestial.cases.ts
- feat:larger than life (guardian): Error: Unsafe test path tests/rules-athletics-maneuvers.cases.ts
- feat:long-distance taunt: Error: Unsafe test path tests/rules-atomic-strike.guardian-taunt.cases.ts
- feat:not so fast!: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4.cases.ts
- feat:phalanx formation: Error: Unsafe test path tests/rules-atomic-strike.guardian-taunt.cases.ts
- feat:poison resistance: Error: Unsafe test path tests/integration-early-class-progression.druid.cases.ts
- feat:proud nail: Error: Unsafe test path tests/rules-atomic-strike.guardian-taunt.cases.ts
- feat:punishing shove: Error: Unsafe test path tests/rules-athletics-maneuvers.cases.ts
- feat:raise haft: Error: Unsafe test path tests/early-class-feat-grants.cases.ts
- feat:rapid assessment: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4.cases.ts
- feat:revivifying mutagen: Error: Unsafe test path tests/rules-native-mutagen-bestial.cases.ts
- feat:set-up strike: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4-books.cases.ts
- feat:shield warfare: Error: Unsafe test path tests/rules-atomic-strike.fighter-activities.cases.ts
- feat:shielded recovery: Error: Unsafe test path tests/character-inventory-combat.cases.ts
- feat:shoulder check: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4-books.cases.ts
- feat:tactical expansion: Error: Unsafe test path tests/integration-early-class-progression.commander.cases.ts
- feat:taunting strike: Error: Unsafe test path tests/rules-atomic-strike.guardian-taunt.cases.ts
- feat:unsteadying strike: Error: Unsafe test path tests/rules-atomic-strike.class-feats-l4-books.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
