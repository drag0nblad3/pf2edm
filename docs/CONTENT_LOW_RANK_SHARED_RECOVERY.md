# Low-rank spell batching — shared recovery first

Stacked on PR #263 to preserve its reviewed catalog. The pinned source archive contains 40 basic-save instant-damage candidates under the structural filter in scripts/scan-low-rank-spell-candidates.mjs; this includes already supported spells and entries with extra prose mechanics, not 40 guaranteed additions. Run `node scripts/scan-low-rank-spell-candidates.mjs` to regenerate source-keyed triage, then review whole source and all heightened modes before activation.

| Source | Shared behavior |
|---|---|
| Ashen Wind | Rank 1 focus, Fortitude, 120 ft / 10-ft burst, no damage, Sickened 1 on failure or 2 on critical failure; no new higher-rank effects |
| Vomit Swarm | Rank 2, Reflex, 30-ft cone, 2d8 piercing +1d8 per rank, Sickened 1 on failure or critical failure |

25 source records total, 19 additional effective-rank profiles relative to #263. Generic spell settlement now forwards the real DC to Sickened; reuse existing one-action Fortitude Retch and Evil Eye floor. No new name-based spell execution. Tests cover all ranks/degrees and actual recovery planner/action debit. Existing combat condition slot does not represent separate equal-strength sources; weaker applications no longer replace stronger DCs.

Prioritize genuinely unimplemented candidates, not Fireball/Lightning Bolt already handled by existing routes. Fungal Exhalation requires non-breathing immunity; Scramble Body needs linked Slowed lifetime; Bone Spray requires correct persistent basic-save scaling; Feral Shades needs conditional save modifiers. Do not silently drop these clauses. Scan is a queue, not a coverage claim. Local checkout and test execution unavailable; CI required.
