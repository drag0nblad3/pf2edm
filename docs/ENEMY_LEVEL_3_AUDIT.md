# Enemy audit: levels -1 through 3

Scope: retained source snapshot on PR #25. 445 records (-1: 48; 0: 39; 1: 139; 2: 118; 3: 101). This is a targeted mechanics/reference audit, not a certification of every ability.

## Implemented

- Construct Armor: Animated Broom (level -1, Hardness 2, AC 15 → 13); Animated Silverware Swarm (level 1, Hardness 3, AC 16 → 12); Animated Armor (level 2, Hardness 9, AC 17 → 13); Animated Statue (level 3, Hardness 6, AC 19 → 15). Apply Hardness once to post-IWR damage. Break permanently after a damaging critical hit or a damaging effect that leaves HP below half. A critical failure on a saving throw is not a critical hit. Use the source AC difference, preserving elite/weak adjustments. Armor state is per combatant. AC deductions are reset and isolated from intact armor on break.
- Recall Knowledge: 339 creatures have active published abilities and 68 have only active abilities. Include retained reference abilities instead of falsely claiming none; this is not automation of those actions. Clearly distinguish fixed maximum range from range increment and do not invent improvised attacks for entries without projected weapons.

## Verification

Ran 28 isolated checks against the actual retained records using the exact helper source. Added published runtime regression assertions to bestiary-runtime.test.ts. Full TypeScript, UI, and CI execution pending; no build or refresh performed.

## Outstanding

Explicit condition/effect immunities, creature-trait inheritance, object immunity, swarm actions and targeting, special Grab/Knockdown/poison riders, regeneration, alternate movement modes (seven creatures have no land speed), and other special abilities. Previously saved encounters without retained source data cannot automatically acquire Construct Armor; no migration performed. Armor remains broken on ordinary healing; repair and GM overrides are not automated. Shared enemy knowledge is conservatively partitioned by armor state, including non-AC facts. The GM adjudication damage path still applies normal defenses. No AI changes, no merge. Base PR #25 is required.
