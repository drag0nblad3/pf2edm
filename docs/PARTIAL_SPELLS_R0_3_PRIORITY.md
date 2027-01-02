# Partial & Manual-Followup Spells Through Rank 3 — Priority Queue

Tracks remaining combat-relevant spells through rank 3 (and cantrips) that currently have `status: "partial"` in `src/data/compendium/compiled-entries.json` or `manualFollowups` in `src/data/compendium/primitive-spell-actions.json`. ORC spells are prioritized over OGL-only spells; every item should be closed by extending a shared engine/compiler primitive rather than adding per-spell code.

## Tier 1 — Highest Priority (High Combat Impact, Clean Shared Primitives)

| Spell | Source ID | Rank | License | Status | Remaining Gap / Shared Primitive |
|---|---|---|---|---|---|
| **Paralyze** | `spells:DCQHaLrYXMI37dvW` | R3 | ORC | **Done** | `repeatSave: { save: 'will', on: 'target-end', reduceRounds: 1 }` on `ConditionInstance` + `nativeTurnBoundary.ts` |
| **Threatening Mimicry** | `spells:s0i3S4fg2XDQX4a7` | R3F | ORC | **Done** | `preserveIfDamagedOrigin` on `ConditionInstance` + `combatDamage.ts` + `turnBoundary.ts` |
| **Waking Nightmare** | `spells:DU5daB09xwfE1y38` | R1F | ORC | **Done** | `strikeBonusDamage` (`cast-rank`) + `wakeAsleepParalyzedRounds` on `ConditionInstance` + `combatDamageMitigation.ts` |
| **Savor the Sting** | `spells:xn0V2HDrmDWNzPEt` | R1F | ORC | Queued | Caster gains +1 status bonus to attack rolls and skill checks against target while its persistent mental damage from this spell lasts (`originBonusWhilePersistent`). |
| **Athletic Rush** | `spells:UGJzJRJDoonfWqqI` | R1F | ORC | Queued | Subordinate Stride, Leap, Climb, or Swim as part of Casting this Spell with the spell's bonuses active during that action. |
| **Divine Plagues** | `spells:NkeLctXo9FLGnDhi` | R1F | ORC | Queued | Stage 3 prevents recovering from the condition until cured; Heightened (5th) adds `virulent` trait and raises condition value to 2. |
| **Hurtling Stone** | `spells:pRKaEXnjGJXbPHPC` | R1F | ORC | Queued | Optional push up to 5 ft on hit (10 ft on critical hit). |

## Tier 2 — Medium Priority (Moderate Shared Mechanics)

| Spell | Source ID | Rank | License | Remaining Gap | Shared Primitive |
|---|---|---|---|---|---|
| **With Friends like These** | `spells:GF7mOra8KPTW5Ggb` | R2 | ORC | While sickened this way, doesn't treat other targets as allies and can't end a move within 10 ft of them. | Ally-exclusion + movement-endpoint exclusion constraint on `ConditionInstance` |
| **Rude Awakening** | `spells:vUEkyqkjDwBDLMZZ` | R1 | ORC | Target may immediately attempt a Will save (+2 circumstance) against an ongoing emotion/Frightened/Fascinated effect. | Granted recovery save against existing emotion condition |
| **Distracting Chatter** | `spells:JHntYF0SbaWKq7wR` | R3 | ORC | -2 status penalty to auditory Perception checks + DC 5 flat check for auditory abilities/verbal spells. | Auditory-scoped modifier + DC 5 flat check gate on auditory/concentrate actions |
| **Infectious Enthusiasm** | `spells:VACvA5VRbddjt5s9` | R1 | ORC | Observing ally within 30 ft can spend 1 action during duration to gain the same bonus. | Shared granted ally-action card tied to active compiled effect |
| **Evolution Surge** | `spells:lV8FkHZtzZu7Cy6j` | R1F | ORC | Rank 3+ Large size + 10-ft reach; Rank 5+ Huge / Fly / Swim options. | Timed size/reach upgrade on eidolon `spell.timed-benefit` |
| **Inner Radiance Torrent** | `spells:eSEmqOBuywoJ6tYd` | R2 | OGL | Counteract magical darkness intersected by the line. | Line-intersection light counteraction |
| **Holy Light** | `spells:DyiD239dNS7RIxZE` | R3 | ORC | Ray counteraction of intersected/target magical darkness. | Ray-intersection light counteraction |
| **Sand Form** | `spells:KjC2ya8HD5AENeHI` | R3 | OGL | Target has no scent; concealment to Hide in sandy terrain. | `NO_SCENT` fact in `visibility.ts` + terrain-tag concealment |
| **Take Root** | `spells:WUNZizIe6rnVHGcr` | R0 | OGL | Circumstance bonus also applies to saves against effects that remove a held item. | Disarm/held-item-removal save predicate |
| **Wings of the Valkyrie** | `spells:9ZwpT9RDwCxhYQXd` | R3 | ORC | Free-hand Shove using spell attack modifier while active. | Granted maneuver action using spell attack modifier |

## Tier 3 — Lower Priority (Situational, Environmental, Object, or Exploration Clauses)

- **Environmental / object clauses:** Crashing Wave (`spells:T4QKmtYPeCgYxVGe`), Hydraulic Push (`spells:jfVCuOpzC6mUrf6f`), Sudden Bolt (`spells:zK0e9d9DSnxC4eAD`), Gravity Well (`spells:06pzGkKTyPE3tHR8`), Entangling Flora (`spells:J6vNvrUT3b1hx2iA`), Spout (`spells:eSL5hVT9gXrnRLtd`), Adapt Self (`spells:GUnw9YXaW3YyaCAU`), 500 Toads (`spells:w7BHU5rk5JKuIRCe`), Iron Rain (`spells:NIXXJoGuzvctynBt`), Noxious Vapors (`spells:1meVElIu1CEVYWkv`), Sudden Blight (`spells:XFtO4BBI22Uox2QP`), Parch (`spells:7CUgqHunmHfW2lC5`), Incendiary Ashes (`spells:OTd17oXwJH9qb1cS`), Retrieving Hook (`spells:lqxh1qgJG5ujSHXI`).
- **Cross-encounter / exploration / social / rare clauses:** False Vitality (`spells:8ViwItUgwT4lOvvb`), Barbed Spear (`spells:dQ7LrD2HxJoCzi2M`), Stone Lance (`spells:ECApRjIIxD0JogOa`), Traveling Workshop (`spells:rzcXUF5YmJYxgxEa`), Bullhorn (`spells:W02bHXylIpoXbO4e`), Illusory Disguise (`spells:i35dpZFI7jZcRoBo`), Musical Accompaniment (`spells:mnhuvqTIELcpJOFX`), Word of Truth (`spells:aF7RiG7c8GzSQLYt`), Inkshot (`spells:MiTFNcqCI9f34A2V`), Sacred Beasts (`spells:rVRyA7UQog633nTe`), Lift Nature's Caul (`spells:6GjJtLJnwC18Y0aZ`), Leaden Steps (`spells:2tHYKoVc5YhSewDO`), Bone Moth's Kiss (`spells:MavAJJo6jhQfdBXW`).
- **Special attack / reaction / psychic amp / niche edge clauses:** Curse of Recoil (`spells:9uSBfK8EUVBrcNYx`), Blood Vendetta (`spells:TaaMEYdZXQXF0Sks`), Imaginary Weapon (`spells:sUr5KCpeE6AXfvPp`), Brain Drain (`spells:k2QrUk7jWMAWozMh`), Unrelenting Gravity (`spells:gC3oEJ4WByq1LRO8`), Eject Soul (`spells:rVhHaWqUsVUO4GuY`), The Night is Mine (`spells:NIAHICPpNILGzTd0`), Zenith Star (`spells:Yrek2Yd4k3DPC2zV`), Winter Bolt (`spells:DeNz6eAUlE0IE9U3`), Revealing Light (`spells:0qaqksrGGDj74HXE`), Noxious Metals (`spells:3A3ueS9Q0s3U8KXE`), Conductive Weapon (`spells:fkUCvynklBGb4LaI`), Bone Shield (`spells:nWrcBLML2mCZxW5v`), Agitate (`spells:r8g7oSumKOHDqJsd`), Echoing Weapon (`spells:vtCCVe869shMCJMj`).
