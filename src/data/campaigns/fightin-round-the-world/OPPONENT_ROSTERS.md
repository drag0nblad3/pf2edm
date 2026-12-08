# Source-backed opponent roster candidates

This pass creates a role-based candidate catalog for 39 four-member teams (12 recurring rival teams and 27 regional teams), using 159 distinct imported NPC Core records. Regional seat identities are stable placeholders rather than named biographies. The catalog is separate from the authored opening roster and does not overwrite it.

Each candidate uses an exact published combat level, with no invented statistics, elite/weak scaling or class-feat grants. The resolver maximizes the number of distinct source matches before preferring primary roles. Missing roles and same-source competition remain explicit gaps. It preserves existing seat levels, XP and named rival identities. Source mechanics and imported notes are retained by reference; source metadata in the catalog is evidence, not a replacement stat block. Spellcasting, nonlethal suitability, hazardous effects, religious identity and AI availability need individual review. A proxy is not a completed player-character build, and the roster resolver is not native combat code.

Coverage across 535 eligible team/level combinations (uniform-level four-seat requests; not actual appearance weighting): 1140/2140 seats have a source candidate, 154 four-seat sets have distinct source candidates for every role.

| NPC level | Team sets | Complete candidate sets | Linked seats | Total seats |
|---:|---:|---:|---:|---:|
| 0 | 6 | 2 | 19 | 24 |
| 1 | 11 | 7 | 40 | 44 |
| 2 | 11 | 11 | 44 | 44 |
| 3 | 16 | 16 | 64 | 64 |
| 4 | 16 | 15 | 63 | 64 |
| 5 | 21 | 17 | 78 | 84 |
| 6 | 21 | 20 | 83 | 84 |
| 7 | 24 | 20 | 89 | 96 |
| 8 | 24 | 19 | 90 | 96 |
| 9 | 28 | 4 | 69 | 112 |
| 10 | 28 | 16 | 94 | 112 |
| 11 | 32 | 0 | 53 | 128 |
| 12 | 32 | 5 | 78 | 128 |
| 13 | 35 | 2 | 81 | 140 |
| 14 | 35 | 0 | 28 | 140 |
| 15 | 39 | 0 | 68 | 156 |
| 16 | 39 | 0 | 15 | 156 |
| 17 | 39 | 0 | 47 | 156 |
| 18 | 39 | 0 | 22 | 156 |
| 19 | 39 | 0 | 15 | 156 |

High-level NPC Core selection is sparse. Do not fill missing roles with mechanically unrelated creatures or treat one NPC stat block as a full team's distinct identities. Next pass: project this overlay against actual simulated ranked appearances, then prioritize bespoke NPC designs for missing roles and levels. Existing class candidate plans remain the long-term source for recognizable rival mechanics. No main integration, selector activation or native combat validation.

## Actual synthetic season route coverage

The exact committed modules and catalog were evaluated together in an isolated JavaScript authoring environment, including 600 simulated careers (same seeds and strengths as CAREER_ROUTE.md). First region retains existing authored profiles and is excluded. Across 20440 later ranked appearances, 10304 have four distinct role-compatible published NPC candidates, 8009 are partial, and 2127 have none. 55678/81760 seats linked. 8580/15655 previously generic match concepts have a complete source-candidate overlay. These are still not certified legal class builds, fully automated profiles, or live combat encounters.

| Party level | Matches | Full candidate sets | Linked seats | All seats |
|---:|---:|---:|---:|---:|
| 4 | 2264 | 2264 | 9056 | 9056 |
| 6 | 2487 | 2348 | 9807 | 9948 |
| 8 | 2474 | 2343 | 9729 | 9896 |
| 10 | 2443 | 1833 | 8964 | 9772 |
| 12 | 2385 | 1184 | 7431 | 9540 |
| 14 | 2410 | 332 | 6012 | 9640 |
| 16 | 2415 | 0 | 2077 | 9660 |
| 18 | 2372 | 0 | 1438 | 9488 |
| 19 | 630 | 0 | 764 | 2520 |
| 20 | 560 | 0 | 400 | 2240 |

Detailed weighted role gaps: opponent-roster-audit.json. Test wrapper committed; repository CI not run. Missing sources and nonlethal/deity/ability concerns remain blockers. No shared runtime modifications.

## Custom profile authoring queue

`opponent-profile-work-queue.json` contains 132 weighted role/level design requirements accounting for all 26082 unlinked synthetic seats. Each requirement includes a tactical role, relevant ordinary actions, constraints against fabricated class features, and explicit remaining work. These entries are **not** stat blocks and do not increase candidate coverage. The highest weighted gaps are mobile 14 (2268), front 14 (1684), mobile 16 (1583), front 16 (1500), ranged 16 (1289). Prioritize these after a first-region legal combat profile pass; multiple distinct variants per role will still be required for same-role teammates.
