# Low-rank spell batching — shared recovery first

Stacked on PR #263 to preserve its reviewed catalog. The pinned source archive contains 40 basic-save instant-damage candidates under the structural filter in scripts/scan-low-rank-spell-candidates.mjs; this includes already supported spells and entries with extra prose mechanics, not 40 guaranteed additions. Run `node scripts/scan-low-rank-spell-candidates.mjs` to regenerate source-keyed triage, then review whole source and all heightened modes before activation.

| Source | Shared behavior |
|---|---|
| Ashen Wind | Rank 1 focus, Fortitude, 120 ft / 10-ft burst, no damage, Sickened 1 on failure or 2 on critical failure; no new higher-rank effects |
| Vomit Swarm | Rank 2, Reflex, 30-ft cone, 2d8 piercing +1d8 per rank, Sickened 1 on failure or critical failure |

25 source records total, 19 additional effective-rank profiles relative to #263. Generic spell settlement now forwards the real DC to Sickened; reuse existing one-action Fortitude Retch and Evil Eye floor. No new name-based spell execution. Tests cover all ranks/degrees and actual recovery planner/action debit. Existing combat condition slot does not represent separate equal-strength sources; weaker applications no longer replace stronger DCs.

Prioritize genuinely unimplemented candidates, not Fireball/Lightning Bolt already handled by existing routes. Fungal Exhalation requires non-breathing immunity; Scramble Body needs linked Slowed lifetime; Bone Spray requires correct persistent basic-save scaling; Feral Shades needs conditional save modifiers. Do not silently drop these clauses. Scan is a queue, not a coverage claim. Local checkout and test execution unavailable; CI required.

## Second capability batch

Three more exact-source entries (28 effective-rank profiles, 112 degree cases): Bone Spray (rank 2, flat bleed scaled using minimum-one halving), Feral Shades (rank 2, mixed damage and a single status penalty when prone OR bleeding), Unraveling Blast (rank 1 focus, existing Off-Guard and Stunned with separate actor clocks). No new spell-specific execution code. Flat persistence uses the existing explicit per-degree formula contract; rolled persistent half/double damage is not generalized by this change. Conditional save modifiers consume projected target conditions and active typed persistent damage and flow through the typed numeric stack. Tests cover nonmatching, each matching branch, both branches and stacking. Source overlap for Off-Guard remains a general condition-ledger gap. Full CI and live combat verification are outstanding. For Fungal Exhalation, do not infer non-breathing from a creature name; require authoritative creature data. Befuddle's Confused action enforcement remains incomplete.

## Third capability batch: radial displacement

Pummeling Rubble, Gale Blast and Pushing Gust contribute 30 rank profiles / 120 outcomes. All use one explicit forcedMovement descriptor with direction away from the caster and a fixed distance per final save degree. The live board's player and monster spell routes settle via shared footprint geometry, condition placement, and existing forced-distance ancestry adjustment. Level-ground movement does not consume actions or voluntary diagonal history. Walls, occupied cells, bounds and swept corners stop displacement. Hazard/elevation transitions, mounted and linked creatures, overlapping origin, and unresolved holds require GM adjudication; the board reports the pending movement. The atomic direct-save pilot and non-spell explicit table consumers reject this new field until their movement settlement is migrated. Variable-action pushes/pulls remain separate work (Kinetic Ram, Gravitational Pull, Qi Blast); no silently truncated variants. Existing CI on the prior commit failed before spell tests because graspingReachActive was missing from ancestryFeatEffects.ts on both base and main. No new pass claim.
