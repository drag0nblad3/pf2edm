# Standalone season simulation — authoring evidence

This is a deterministic synthetic tournament model, not the Pathfinder combat simulator. It assigns arbitrary 0–100 strength values to teams and computes outcome probability with a logistic curve, 12% draw chance and capped margin. Match IDs and seed derive random samples; no browser, rules engine, save state or rewards integration. Actual gameplay outcomes must come from authoritative settlement.

- First event: four-team two-round local schedule. Event two: eight teams in two four-team groups. Events three through nine: sixteen teams in four groups. Player appears regardless of wins; regional teams and recurring featured rivals enter by authored eligibility; prior ranked entrants fill remaining slots.
- Every complete group uses points, capped differential, then seed tie order. This deliberately defers head-to-head tiebreak to avoid ambiguity in incomplete local group schedules. Cross-group knockout pairs group winners against other groups' runners-up. A drawn knockout has one replay; a second draw uses the disclosed seed order.
- The nine regional results count the best six. Four champion slots pass down to eligible ranked nonchampions if necessary. Two wildcard bracket winners come from up to eight highest ranked unqualified entrants. Wildcard lanes use staggered seeds with byes. **Player may fail to qualify**; alternate career exhibition is a future content route. World bracket has 16 distinct qualifiers and 15 knockout matches.
- Three additional regional entrants from Alkenstar (Foundry Four, Copper Rats, Coal Yard Crew) are fixture-only until authored rosters exist. Later regional entrants have only narrative roles, not legal stat blocks.
- Fixed 600-season smoke sweep, seeds 1–200 for each player strength. This is an illustrative model sensitivity test, not balance evidence or PF2E win-rate prediction.

| Hypothetical player strength | Seasons | Qualified | Wildcard qualifiers | World titles | Regional titles |
|---|---:|---:|---:|---:|---:|
| 20 | 200 | 197 | 1 | 0 | 3 |
| 50 | 200 | 199 | 0 | 5 | 93 |
| 80 | 200 | 200 | 0 | 80 | 912 |

All 600 completed the nine-region ranking schedule, unique qualification and four-round world bracket. These tests were executed in the JS authoring runtime using the fetched and updated ledger module and exact simulation functions before commit. Standalone node:test wrappers are committed but repository runner/CI has not been executed. Next: author full legal rosters, objective rules and economy; preserve this offline simulation as a design test only.
