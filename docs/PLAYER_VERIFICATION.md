# Incremental player verification

Independent of automation classifications: fresh baseline/scoped passes still need a dedicated whole-entry case. Stale or failed results are never counted as a current reviewed pass.

Input revision: 121af7b5ef8593cac8e6a59f6e903b492da9ce6b

| Outcome / freshness | Playable | Archive |
|---|---:|---:|
| baseline-pass-needs-case | 28 | 0 |
| changed | 103 | 0 |
| failed | 34 | 0 |
| never | 84 | 692 |
| scoped-pass-needs-case | 2 | 0 |
| stale | 3297 | 306 |

Pending direct changes: 103

## Current failures and source-review blockers
- feat:ageless spirit: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:ambush awareness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:animal elocutionist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:animal speaker: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:aquatic conversationalist: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:blood like water: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:break things!: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:chemical trail: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:elucidating vision: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:empathy incarnate: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:esteemed visitor: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:everflowing revelry: Error: Unsafe test path tests/ancestry-faun-drink.cases.ts
- feat:fearsense: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:fire savvy: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:friend of fear: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:friend to all: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:handy with your paws: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:jotun's eyes: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:mighty dragonet: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:morph-risen: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:nocturnal charm: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:nocturnal tripkee: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:practiced paddler: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:refined motion in darkness: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:scamper underfoot: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:scar-thick skin: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:smoke through bamboo: Error: Unsafe test path tests/rules-ground-movement-consequences.cases.ts
- feat:speak with bats: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:undead empathy: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:unwavering guide: Error: Unsafe test path tests/integration-early-class-progression.ranks-speed-and-initiative.cases.ts
- feat:vandal: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:voice of the night: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts
- feat:waterweave tripkee: Error: Unsafe test path tests/ancestry-resistance-choices.cases.ts
- feat:woodcraft: Error: Unsafe test path tests/campaign-ancestry-skill-access.cases.ts

## How to read this
- A baseline pass checks real materialization or archive identity, not complete gameplay.
- A scoped pass additionally reruns a linked regression suite.
- A dedicated scoped pass has a unique source-reviewed fixture but does not certify the entire source. A reviewed-case pass requires explicit whole-source coverage, matching exact archive identity and fingerprint, and all coverage dimensions.
- A shared-engine edit invalidates current results; scheduled batches restore freshness. Exact source edits and changed declared mechanical dependencies get priority on push.
- Full cases are added in scripts/player-verification-cases.json. Failed checks remain visible in the state and report.

[Full per-item state](player-verification-state.json) · [Automation census](PLAYER_AUTOMATION_REPORT.md)
