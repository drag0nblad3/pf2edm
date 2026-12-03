# Enemy audit: level -1 through 3 — immunities
Stacked on PR #27. Reviewed 445 retained creature records. 23 have mindless, 13 swarm, 11 explicitly list swarm mind, 44 explicitly list bleed immunity. No nonempty immunity exceptions in this level band. Seven have zero land Speed: Trilobite, Bottlenose Dolphin, Cassisian, Zoaem, Stone Lion Cub, Trilobite Swarm, Zephyr Hawk.
 
## Changes
- Rule-driven condition grants respect explicit unconditional immunities and swarm immunity to grabbed, prone, restrained. Persistent damage grants respect the damage-type immunity. Do not infer all fear/mental effects from a condition name alone.
- Mindless immunity applies to mental effects; swarm mind only applies when the mental effect is known to target a specific number of creatures, not an area. Mixed damage preserves independent nonmental components. Explicit encounter immunity lists take priority over retained source lists; conditional exceptions are left for adjudication.
- Condition-only player spells and supported enemy Fear/Slow use source effect traits and area context. Demoralize, Trip, Grapple and the automated Intimidating Strike/Slam Down riders check immunity. Rule-driven condition additions from other paths check exact condition and persistent damage immunity. GM manual condition application remains an override.
- Ground reachability no longer grants a fabricated five feet of movement to creatures with zero land Speed. Not an implementation of alternate movement or swarm occupancy.
 
## Verification
246 isolated assertions executed against actual retained records using the exact helper and test logic. Added Node test to bestiary:test and five TypeScript mixed-damage/targeting assertions. Full TypeScript compilation, actual Node/Bun repository test command, browser/CI and combat integration unverified.
 
## Remaining
No complete general-purpose effect graph: mixed-damage spells with trait-dependent non-damage effects, condition-only buffs and miscellaneous actions need more source context. Some existing visual/log messages may still describe a blocked rider as applied. Explicit object immunities, other inherited traits, exception predicates, swarm occupancy/attack AI, flying/swimming AI and actual alternate speeds, Grab/Knockdown/poison, regeneration, and migration remain open. No snapshot regeneration, merge, or build.
 
References: Player Core immunity and mindless; GM Core swarm trait; creature ability Swarm Mind. Paizo official FAQ: https://paizo.com/pathfinder/faq
