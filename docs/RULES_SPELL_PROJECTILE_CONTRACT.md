# Spell projectile allocation

The shared projectile planner validates the entire allocation against the current board before resources are debited. Repeated target IDs are permitted: each ID allocates one projectile. The total must equal the rule's explicit projectile count. Partial selection permits fewer but not more projectiles. Targets must be distinct actor occurrences, alive, hostile, within range and reachable by line of effect; repeated IDs aggregate on the same occurrence.

The damage resolver rolls each projectile independently and returns one summed damage packet per recipient. This allows the existing damage pipeline to apply immunity, weakness and resistance to the combined amount rather than to each projectile.

The reviewed existing Force Barrage/Magic Missile automatic casting paths use this adapter. Each shard deals 1d4+1 force; total count is actions * (1 + floor((cast rank - 1)/2)). See Player Core Force Barrage (https://pf2e.fyi/spell/force-barrage) and legacy Magic Missile (https://roll20.net/compendium/pf2/Spells%3AMagic%20Missile%20%28Legacy%29). The player can tap a creature repeatedly to assign shards, remove assignments and confirm only a complete allocation. Targeting flat checks remain separate from automatic hits. Force Bolt remains on its previous handler.

No published catalogs were changed. This is not a new automatic conversion of arbitrary projectile spells; the compatibility binding is restricted to existing automated variable-action definitions. Friendly/self targeting, unseen square selection, damage bonus inheritance, shared-HP linked recipients, monster projectile allocation and multi-recipient reaction transactions remain separate work. The board still uses the legacy damage settlement path. Counteract is deferred.

Regression fixtures cover ranks 1–10, costs 1–3, invalid and partial allocation, repeated targets, individual rolls, and per-target aggregation in tests/rules-inherited-check-effects.test.ts.
