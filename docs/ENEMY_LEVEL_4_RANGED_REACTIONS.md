# Low-level enemy audit: ranged selection and reactive reach
Stacked on #29. Reviewed all 539 retained records from level -1 to 4. Four have multiple projected ranged Strikes (Arms Dealer, Domovoi, Coil Spy, Ratfolk Grenadier); eight have multiple melee reaches and Reactive Strike (or Attack of Opportunity). Eleven source strikes have a fixed maximum range.
- Evaluate every published ranged weapon for reachable visible targets, preserving the original nearest-target, published-order, two-attack-cap policy. Prefer a loaded weapon to reloading another; respect actual reload action cost and fixed maxima. Preferred engagement distance remains two increments; fallback six increments. No optimization by expected damage.
- Reactive Strike now selects a melee weapon that reaches the triggering square, checks line of effect, restraint and known unavailable weapons before consuming the reaction. This is not comprehensive trigger/disruption automation: multi-square movement paths, specialized reactions and manipulate critical-hit disruption remain outstanding.
- Shared range limit is also enforced by board Strike execution; a fixed cap and increment cap both apply when present. Correct reload-cost message.
- Regression checks added and wired into bestiary:test, including the prior melee-threat checks. The full TypeScript/browser/CI suite has not been executed in this connector environment. No snapshot refresh, build, or merge. Cognition-aware AI #8 needs later integration.

Isolated helper test result: {"mixed":4,"reactive":8,"assertions":46}. This is not the repository test runner.
