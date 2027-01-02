# Spell Completion Tracker (Partial & Manual-Followup Spells)

Single reference tracker for agents finishing spells that currently have `status: "partial"` in `src/data/compendium/compiled-entries.json` or `manualFollowups` in `src/data/compendium/primitive-spell-actions.json`.

## How Agents Use This Tracker

1. **Pick the top `Queued` workstream below** (do not scan `compiled-entries.json`, `primitive-spell-actions.json`, or `data/pf2e-source` spell-by-spell to decide what to do next).
2. **Implement the shared primitive** listed for that workstream in the existing common engine/compiler owners (no per-spell executors, no new registries, no new test suites).
3. **Update this tracker in the same PR:**
   - Flip finished spells from `Queued` to `Done (PR #xxxx)` and add a 1-line entry to **Completed Batches**.
   - Refresh the **Live Coverage Snapshot** table using `node scripts/spell-completion-tracker.mjs --summary`.
4. **Need to inspect a specific rank band or refresh clauses?** Run:
   - `node scripts/spell-completion-tracker.mjs --summary`
   - `node scripts/spell-completion-tracker.mjs --list --rank 0-3 --orc --limit 30`

**Priority policy:** ORC spells take precedence over OGL-only spells (`AGENTS.md` §2). Work through Tier 1 workstreams first, then Tier 2, and skip **Deferred / Low-Value Clauses** unless explicitly requested.

---

## Live Coverage Snapshot (after PR #1505)

- **Automated compiled spells:** 142
- **Clean primitive spell programs (`0 manualFollowups`):** 262
- **Spells finished across tracked rounds:** 22 (PR #1500: 13 · PR #1504: 6 · PR #1505: 3)

| Rank Band | Remaining Total | ORC | OGL | `compiled-partial` | `psa-manual` |
|---|---:|---:|---:|---:|---:|
| **R0–3 (active focus)** | 119 | 98 | 21 | 37 | 102 |
| **R4–6** | 47 | 43 | 4 | 41 | 29 |
| **R7–10** | 10 | 9 | 1 | 9 | 7 |
| **All Ranks** | **176** | **150** | **26** | **87** | **138** |

---

## Tier 1 — Active Workstreams (R0–3 ORC, High Combat Impact)

Pick the first `Queued` workstream in order.

### WS-1: Persistent-Damage-Linked Origin Attack/Skill Bonus — `Queued`
- **Shared primitive:** Link an origin-owned status bonus (`+1` to attack rolls, or attack + skill checks) against the target while the spell's `Persistent Damage` persists. Reconcile removal in `combatMutationReconciliation.ts` when that persistent damage ends, and read in `targetScopedRollModifiers` (`combatConditionModifiers.ts`).
- **Spells closed (2 ORC):**
  | Spell | Source ID | Rank | License | Status | Remaining Clause |
  |---|---|---|---|---|---|
  | **Savor the Sting** | `spells:xn0V2HDrmDWNzPEt` | R1F | ORC | `Queued` | Caster gains `+1` status bonus to attack rolls and skill checks against target while persistent mental damage lasts. |
  | **Charged Javelin** | `spells:g1eY1vN44mgluE33` | R1F | ORC | `Queued` | Caster (and allies with electricity attacks) gain `+1` status bonus to attack rolls against target while persistent electricity damage lasts. |

### WS-2: Subordinate & Post-Hit Optional Movement — `Queued`
- **Shared primitive:** (a) Optional subordinate Stride/Leap/Climb/Swim action on `spell.timed-benefit` with the spell's bonuses active during that movement; (b) post-hit optional forced-movement choice (`push`/`pull`) on `spell.attack` / `primitive-spell-programs.mjs`.
- **Spells closed (4 ORC):**
  | Spell | Source ID | Rank | License | Status | Remaining Clause |
  |---|---|---|---|---|---|
  | **Athletic Rush** | `spells:UGJzJRJDoonfWqqI` | R1F | ORC | `Queued` | Subordinate Stride, Leap, Climb, or Swim as part of Casting this Spell with bonuses applied during that action. |
  | **Hurtling Stone** | `spells:pRKaEXnjGJXbPHPC` | R1F | ORC | `Queued` | Optional push up to 5 ft on hit (10 ft on critical hit). |
  | **Lively Flight** | `spells:cHwM7Uj74L1titXZ` | R3 | ORC | `Queued` | Optional free Fly movement without triggering reactions. |
  | **Tidal Surge** | `spells:iAnpxrLaBU4V6Sej` | R1F | ORC | `Queued` | Willing ally movement without requiring a save. |

### WS-3: Affliction Stage Upgrades & Recovery Locks — `Queued`
- **Shared primitive:** Add `lockedUntilCured` flag on affliction-granted conditions (`afflictionConditions.ts`), rank-heightened `virulent` trait + stage condition value scaling (`entry-spell-save.ts` / `compiledAfflictions.ts`), and Sickened/Drained recovery floor until cured.
- **Spells closed (3 ORC):**
  | Spell | Source ID | Rank | License | Status | Remaining Clause |
  |---|---|---|---|---|---|
  | **Divine Plagues** | `spells:NkeLctXo9FLGnDhi` | R1F | ORC | `Queued` | Stage 3 prevents recovering from the condition until cured; Heightened (5th) adds `virulent` and raises condition value to 2. |
  | **Mycological Malady** | `spells:V4jrHiaMh4XuANOP` | R3F | ORC | `Queued` | Full disease stage progression, Sustain, and condition-linked expiry. |
  | **Ghoulish Cravings** | `spells:JhRuR7Jj3ViShpq7` | R2 | ORC | `Queued` | Sickened floor of 1 until cured/raw meat on failure; critical failure disease stage. |

### WS-4: Line/Ray Magical Darkness Counteraction — `Queued`
- **Shared primitive:** Extend `lightCounteract.ts` to test line/ray intersection against active `darknessZones` and target-affecting darkness effects.
- **Spells closed (1 ORC + 1 OGL):**
  | Spell | Source ID | Rank | License | Status | Remaining Clause |
  |---|---|---|---|---|---|
  | **Holy Light** | `spells:DyiD239dNS7RIxZE` | R3 | ORC | `Queued` | Ray counteraction of intersected or target-affecting magical darkness. |
  | **Inner Radiance Torrent** | `spells:eSEmqOBuywoJ6tYd` | R2 | OGL | `Queued` | Line counteraction of intersected or target-affecting magical darkness. |

### WS-5: Condition-Driven Combat Riders (Auditory, Emotion, Ally Action, Healing Reduction) — `Queued`
- **Shared primitive:** Reusable condition hooks in `conditionState.ts`, `statistics.ts`, `combatDamage.ts`, and `combatSustain.ts`.
- **Spells closed (7 ORC):**
  | Spell | Source ID | Rank | License | Status | Remaining Clause |
  |---|---|---|---|---|---|
  | **With Friends like These** | `spells:GF7mOra8KPTW5Ggb` | R2 | ORC | `Queued` | While sickened this way, doesn't treat other targets as allies and can't end a move within 10 ft of them. |
  | **Rude Awakening** | `spells:vUEkyqkjDwBDLMZZ` | R1 | ORC | `Queued` | Target may immediately attempt a Will save (`+2` circumstance) against an ongoing emotion/Frightened/Fascinated effect. |
  | **Distracting Chatter** | `spells:JHntYF0SbaWKq7wR` | R3 | ORC | `Queued` | `-2` status penalty to auditory Perception checks + DC 5 flat check for auditory actions/verbal spells. |
  | **Infectious Enthusiasm** | `spells:VACvA5VRbddjt5s9` | R0 | ORC | `Queued` | Observing ally within 30 ft can spend 1 action during duration to gain the same bonus. |
  | **Frozen Lungs** | `spells:g90j3T60ScfWQZaf` | R2 | ORC | `Queued` | Cold damage when affected living target uses an auditory action or Casts a Spell. |
  | **Imprinting Hand** | `spells:c6CXH7WTxtS4D1Fi` | R2 | ORC | `Queued` | One-use degree-scaled reduction of the target's next healing effect within 1 minute. |
  | **Lament** | `spells:T90ij2uu6ZaBaSXV` | R1F | ORC | `Queued` | Extra mental damage based on highest harmful emotion effect's counteract rank. |

---

## Tier 2 — Medium Priority Workstreams (R0–3 ORC & OGL)

### WS-6: Sustained Single-Target Ongoing Effects — `Queued`
- **Spells (6 ORC):**
  - **Interstellar Void** (`spells:L37RTc7K79OUpZ7X`, R3F ORC) — Sustain repeat Fortitude damage + Fatigued while sustained.
  - **Personal Blizzard** (`spells:g4MAIQodRDVfNp1B`, R3F ORC) — Source-owned persistent cold ending when spell ends + mutual concealment.
  - **Lightning Lasso** (`spells:MUJe5G1zdR20Iq4y`, R3 ORC) — Escape-capable Immobilized, linked Restrained on crit fail, Sustain damage.
  - **Grasping Vine** (`spells:cQgPIohUja0DUiRL`, R1F ORC) — Sustain to maintain grab & reposition 5 ft.
  - **Frog Tongue** (`spells:cnRltZAjU9aCklqz`, R2 ORC) — Tongue tether, Off-Guard while tethered, range constraint.
  - **Tether** (`spells:MVrxZarUTnJxAUN8`, R1 ORC) — Distance constraint from caster.

### WS-7: Special Damage, Trait, Form & Eidolon Upgrades — `Queued`
- **Spells (9 ORC + 2 OGL):**
  - **Thunderstrike** (`spells:zDJS8E66UI0himqV`, R1 ORC) — Metal armor/body `-1` circumstance save penalty + damage-dependent Clumsy.
  - **Moonlight Ray** (`spells:mtlyAyf30JnIvxVn`, R3 ORC) — Additional spirit damage packet against unholy targets.
  - **Halcyon Mists** (`spells:IERHT6v4o5ISvuJG`, R1F ORC) — End one persistent acid/bleed/fire/poison/void damage source on target.
  - **Evolution Surge** (`spells:lV8FkHZtzZu7Cy6j`, R1F ORC) — Rank 3+ Large + 10-ft reach; Rank 5+ Huge / Fly / Swim.
  - **Wings of the Valkyrie** (`spells:9ZwpT9RDwCxhYQXd`, R3F ORC) — Free-hand Shove using spell attack modifier.
  - **Insect Form** (`spells:XI6Lzd2B5pernkPd`, R3 ORC) — Ranged web Strike applying Immobilized (Escape).
  - **Threefold Limb** (`spells:3DY4vbXj0BYSWA7z`, R1 ORC) — Hit-triggered Ice Speed penalty / Water push / Steam concealment.
  - **Fear the Sun** (`spells:vctIUOOgSmxAF0KG`, R2 ORC) — Critical-failure Light Blindness + bright-light Blinded.
  - **Blistering Invective** (`spells:hoR6w8BqX2F35Tdx`, R2 ORC) — `+4` circumstance bonus to Will save if target doesn't share language.
  - **Sand Form** (`spells:KjC2ya8HD5AENeHI`, R3 OGL) — `NO_SCENT` fact in `visibility.ts` + concealment to Hide in sandy terrain.
  - **Take Root** (`spells:WUNZizIe6rnVHGcr`, R0 OGL) — Circumstance bonus also applies to saves against held-item-removal effects.

### WS-8: Interactive Terrain & Area Hazards — `Queued`
- **Spells (5 ORC):**
  - **Web** (`spells:9s5tqqXNzcoKamWx`, R2 ORC) — Movement-start/entry Athletics/Reflex checks, Speed penalty, Immobilized, Escape.
  - **Antlion Trap** (`spells:5JGSo1tgDEehqbWm`, R3 ORC) — Entry/start-turn Reflex saves, pull toward center, Immobilized, Escape.
  - **Garden of Stone** (`spells:YZiPAxdZFYXu6BvA`, R3 ORC) — Destructible stalagmite + displacement.
  - **Mushroom Patch** (`spells:xCfOskoogDf9LBlD`, R1F ORC) — Start-of-round repeat Fortitude save.
  - **Skyglass Prison** (`spells:aFBnqTbrjhw0v08g`, R3 ORC) — Shard damage when cage ends by Escape, attack, or expiry.

---

## Tier 3 — Higher Ranks (R4–10)
After R0–3 Tier 1–2 workstreams are cleared, run `node scripts/spell-completion-tracker.mjs --list --rank 4-6 --orc` and `--rank 7-10 --orc` to expand Tier 3 workstreams here.

---

## Explicitly Deferred / Low-Value Clauses (Do Not Audit Repeatedly)

These spells already automate their core combat mechanics; their only remaining `partial` / `manualFollowups` clauses are low-value environmental, object, exploration, social, or edge-case rules:
- **Unattended object / environmental fire / terrain-assumption clauses:** Crashing Wave (`spells:T4QKmtYPeCgYxVGe`), Hydraulic Push (`spells:jfVCuOpzC6mUrf6f`), Grease (`spells:Wu0xFpewMKRK3HG8`), Sudden Bolt (`spells:zK0e9d9DSnxC4eAD`), Gravity Well (`spells:06pzGkKTyPE3tHR8`), Entangling Flora (`spells:J6vNvrUT3b1hx2iA`), Spout (`spells:eSL5hVT9gXrnRLtd`), Piercing Jet (`spells:3cq9RTbyIFJaVLNa`), 500 Toads (`spells:w7BHU5rk5JKuIRCe`), Iron Rain (`spells:NIXXJoGuzvctynBt`), Noxious Vapors (`spells:1meVElIu1CEVYWkv`), Sudden Blight (`spells:XFtO4BBI22Uox2QP`), Tacky Pine Sap (`spells:S6es42lZUxs3Aocp`), Incendiary Ashes (`spells:OTd17oXwJH9qb1cS`), Retrieving Hook (`spells:lqxh1qgJG5ujSHXI`), Adapt Self (`spells:GUnw9YXaW3YyaCAU`), Parch (`spells:7CUgqHunmHfW2lC5`), Cup of Dust (`spells:10siFBMF4pIDhVmf`), Begone (`spells:1INVZLR5tMzSPZVZ`), Friendly Push (`spells:cCFDnmFB1EGeQUeA`), Unrelenting Gravity (`spells:gC3oEJ4WByq1LRO8`).
- **Cross-encounter / exploration / social / prerequisite-check clauses:** False Vitality (`spells:8ViwItUgwT4lOvvb`), Barbed Spear (`spells:dQ7LrD2HxJoCzi2M`), Stone Lance (`spells:ECApRjIIxD0JogOa`), Traveling Workshop (`spells:rzcXUF5YmJYxgxEa`), Overstuff (`spells:mFHQ2u4LWiejqKQG`), Bullhorn (`spells:W02bHXylIpoXbO4e`), Illusory Disguise (`spells:i35dpZFI7jZcRoBo`), Musical Accompaniment (`spells:mnhuvqTIELcpJOFX`), Word of Truth (`spells:aF7RiG7c8GzSQLYt`), Inkshot (`spells:MiTFNcqCI9f34A2V`), Sacred Beasts (`spells:rVRyA7UQog633nTe`), Serrate (`spells:YKexU7BkwNq4ESCc`), Leaden Steps (`spells:2tHYKoVc5YhSewDO`), Embrace the Pit (`spells:ilGsyGLGjjIPHbyP`), Bone Moth's Kiss (`spells:MavAJJo6jhQfdBXW`), Lift Nature's Caul (`spells:6GjJtLJnwC18Y0aZ`), Censure Falsehoods (`spells:guHLRnTL1OBUYh0V`), Zenith Star (`spells:Yrek2Yd4k3DPC2zV`).
- **Niche / special-subsystem / psychic-amp clauses:** Imaginary Weapon (`spells:sUr5KCpeE6AXfvPp`), Wash Your Luck (`spells:lmHmKGs1N3yNAvln`), Curse of Recoil (`spells:9uSBfK8EUVBrcNYx`), Blood Vendetta (`spells:TaaMEYdZXQXF0Sks`), Dispel Magic (`spells:9HpwDN4MYQJnW0LG`), Draw Blood (`spells:NVeN6RrFu12HnTne`), Harmonize Self (`spells:qJZZdYBdNaWRJFER`), Luminous Stardust Healing (`spells:1H3T9UwxW44Y0YaS`), Delay Affliction (`spells:ziHDISWkFSwz3pmn`), Brain Drain (`spells:k2QrUk7jWMAWozMh`), Eject Soul (`spells:rVhHaWqUsVUO4GuY`), The Night is Mine (`spells:NIAHICPpNILGzTd0`), Winter Bolt (`spells:DeNz6eAUlE0IE9U3`), Revealing Light (`spells:0qaqksrGGDj74HXE`), Noxious Metals (`spells:3A3ueS9Q0s3U8KXE`), Conductive Weapon (`spells:fkUCvynklBGb4LaI`), Bone Shield (`spells:nWrcBLML2mCZxW5v`), Agitate (`spells:r8g7oSumKOHDqJsd`), Echoing Weapon (`spells:vtCCVe869shMCJMj`), Withering Grasp (`spells:7tp97g0UCJ9wOrd5`), Touch of Undeath (`spells:GYI4xloAgkm6tTrT`), Rend Magic (`spells:Y89dDWlECxG2vIeH`).

---

## Completed Batches (22 Spells Finished)

- **PR #1505 (Tier 1 Batch 1 — 3 ORC spells):** Paralyze (`spells:DCQHaLrYXMI37dvW`), Threatening Mimicry (`spells:s0i3S4fg2XDQX4a7`), Waking Nightmare (`spells:DU5daB09xwfE1y38`).
- **PR #1504 (Round 2 — 6 ORC spells):** Command (`spells:aIHY2DArKFweIrpf`), Jealous Hex (`spells:kvm68hVtmADiIvN4`), Calm (`spells:b515AZlB0sridKSq`), Oaken Resilience (`spells:YWrfKetOqDwVFut7`), Protection (`spells:gMODOGamz88rgHuf`), Roaring Applause (`spells:czO0wbT1i320gcu9`).
- **PR #1500 (Round 1 — 13 ORC spells):** Mist (`spells:9XHmC2JgTUIQ1CCm`), Cave Fangs (`spells:KEagmnwgsSbGmkme`), Equal Footing (`spells:Z2oSFY2fT8zLkK4P`), Metal Merged (`spells:wsTUiEOkYIrKSFBY`), Nymph's Grace (`spells:SAmyaiVKTDrUNjot`), Infuse Vitality (`spells:2iQKhCQBijhj5Rf3`), Sea of Thought (`spells:tSosbMsftXcRaQgT`), Ash Cloud (`spells:23cv1p49NFd0Onng`), Veil of Spirits (`spells:lQbfgAu9uVJQC7x4`), Keen Smell (`spells:SXmEI4kVWVSagK4H`), Augmented Body (`spells:pSepsfCrrAKuwA0N`), Shifting Form (`spells:SDkIFrrO1PsE02Kd`), Angelic Wings (`spells:kRsmUlSWhi6PJvZ7`).
