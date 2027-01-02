# Spell Completion Tracker (Partial & Manual-Followup Spells)
Spells with `status: "partial"` in `src/data/compendium/compiled-entries.json` or `manualFollowups` in `src/data/compendium/primitive-spell-actions.json`. All IDs are `spells:<id>`; `R1F` = rank 1 focus; ORC unless marked OGL.

## How Agents Use This Tracker
1. Take the top `Queued` workstream (Tier 1, then 2); do not scan compiled entries, spell actions or `data/pf2e-source` spell by spell. Prefer workstreams holding the highest spells in docs/SPELL_PRIORITY.md. ORC before OGL. Skip Deferred unless explicitly requested.
2. Build its shared primitive in existing common engine/compiler owners (no per-spell executors, new registries or test suites).
3. Same PR: move finished spells to Completed Batches with the PR number and refresh the snapshot with `node scripts/spell-completion-tracker.mjs --summary`.
4. One rank band: `node scripts/spell-completion-tracker.mjs --list --rank 0-3 --orc --limit 30`

## Live Coverage Snapshot (after PR #PRNUM)
- Automated compiled spells: 146
- Clean primitive spell programs (`0 manualFollowups`): 268
- Spells finished across tracked rounds: 29 (PR #1500: 13 · PR #1504: 6 · PR #1505: 3 · PR #PRNUM: 7)

|Rank Band|Remaining Total|ORC|OGL|`compiled-partial`|`psa-manual`|
|-|-|-|-|-|-|
|R0–3 (active focus)|118|97|21|37|101|
|R4–6|46|42|4|40|27|
|R7–10|10|9|1|9|7|
|All Ranks|174|148|26|86|135|

## Tier 1 — Active Workstreams (R0–3 ORC, High Combat Impact)
Pick the first `Queued` workstream in order.

### WS-1: Persistent-Damage-Linked Origin Attack/Skill Bonus — `Queued`
- Shared primitive: Link an origin-owned status bonus (`+1` to attack rolls, or attack + skill checks) against the target while the spell's `Persistent Damage` persists. Reconcile removal in `combatMutationReconciliation.ts` when that persistent damage ends, and read in `targetScopedRollModifiers` (`combatConditionModifiers.ts`).
- Spells closed (2 ORC):
  - Savor the Sting (xn0V2HDrmDWNzPEt, R1F): Caster gains `+1` status bonus to attack rolls and skill checks against target while persistent mental damage lasts.
  - Charged Javelin (g1eY1vN44mgluE33, R1F): Caster (and allies with electricity attacks) gain `+1` status bonus to attack rolls against target while persistent electricity damage lasts.

### WS-2: Subordinate & Post-Hit Optional Movement — `Queued`
- Shared primitive: (a) Optional subordinate Stride/Leap/Climb/Swim action on `spell.timed-benefit` with the spell's bonuses active during that movement; (b) post-hit optional forced-movement choice (`push`/`pull`) on `spell.attack` / `primitive-spell-programs.mjs`.
- Spells closed (4 ORC):
  - Athletic Rush (UGJzJRJDoonfWqqI, R1F): Subordinate Stride, Leap, Climb, or Swim as part of Casting this Spell with bonuses applied during that action.
  - Hurtling Stone (pRKaEXnjGJXbPHPC, R1F): Optional push up to 5 ft on hit (10 ft on critical hit).
  - Lively Flight (cHwM7Uj74L1titXZ, R3): Optional free Fly movement without triggering reactions.
  - Tidal Surge (iAnpxrLaBU4V6Sej, R1F): Willing ally movement without requiring a save.

### WS-3: Affliction Stage Upgrades & Recovery Locks — `Queued`
- Shared primitive: Add `lockedUntilCured` flag on affliction-granted conditions (`afflictionConditions.ts`), rank-heightened `virulent` trait + stage condition value scaling (`entry-spell-save.ts` / `compiledAfflictions.ts`), and Sickened/Drained recovery floor until cured.
- Spells closed (3 ORC):
  - Divine Plagues (NkeLctXo9FLGnDhi, R1F): Stage 3 prevents recovering from the condition until cured; Heightened (5th) adds `virulent` and raises condition value to 2.
  - Mycological Malady (V4jrHiaMh4XuANOP, R3F): Full disease stage progression, Sustain, and condition-linked expiry.
  - Ghoulish Cravings (JhRuR7Jj3ViShpq7, R2): Sickened floor of 1 until cured/raw meat on failure; critical failure disease stage.

### WS-4: Line/Ray Magical Darkness Counteraction — `Queued`
- Shared primitive: Extend `lightCounteract.ts` to test line/ray intersection against active `darknessZones` and target-affecting darkness effects.
- Spells closed (1 ORC + 1 OGL):
  - Holy Light (DyiD239dNS7RIxZE, R3): Ray counteraction of intersected or target-affecting magical darkness.
  - Inner Radiance Torrent (eSEmqOBuywoJ6tYd, R2 OGL): Line counteraction of intersected or target-affecting magical darkness.

### WS-5: Condition-Driven Combat Riders (Auditory, Emotion, Ally Action, Healing Reduction) — `Queued`
- Shared primitive: Reusable condition hooks in `conditionState.ts`, `statistics.ts`, `combatDamage.ts`, and `combatSustain.ts`.
- Spells closed (7 ORC):
  - With Friends like These (GF7mOra8KPTW5Ggb, R2): While sickened this way, doesn't treat other targets as allies and can't end a move within 10 ft of them.
  - Rude Awakening (vUEkyqkjDwBDLMZZ, R1): Target may immediately attempt a Will save (`+2` circumstance) against an ongoing emotion/Frightened/Fascinated effect.
  - Distracting Chatter (JHntYF0SbaWKq7wR, R3): `-2` status penalty to auditory Perception checks + DC 5 flat check for auditory actions/verbal spells.
  - Infectious Enthusiasm (VACvA5VRbddjt5s9, R0): Observing ally within 30 ft can spend 1 action during duration to gain the same bonus.
  - Frozen Lungs (g90j3T60ScfWQZaf, R2): Cold damage when affected living target uses an auditory action or Casts a Spell.
  - Imprinting Hand (c6CXH7WTxtS4D1Fi, R2): One-use degree-scaled reduction of the target's next healing effect within 1 minute.
  - Lament (T90ij2uu6ZaBaSXV, R1F): Extra mental damage based on highest harmful emotion effect's counteract rank.

## Tier 2 — Medium Priority Workstreams (R0–3 ORC & OGL)
### WS-6: Sustained Single-Target Ongoing Effects — `Queued`
- Spells (6 ORC):
  - Interstellar Void (L37RTc7K79OUpZ7X, R3F): Sustain repeat Fortitude damage + Fatigued while sustained.
  - Personal Blizzard (g4MAIQodRDVfNp1B, R3F): Source-owned persistent cold ending when spell ends + mutual concealment.
  - Lightning Lasso (MUJe5G1zdR20Iq4y, R3): Escape-capable Immobilized, linked Restrained on crit fail, Sustain damage.
  - Grasping Vine (cQgPIohUja0DUiRL, R1F): Sustain to maintain grab & reposition 5 ft.
  - Frog Tongue (cnRltZAjU9aCklqz, R2): Tongue tether, Off-Guard while tethered, range constraint.
  - Tether (MVrxZarUTnJxAUN8, R1): Distance constraint from caster.

### WS-7: Special Damage, Trait, Form & Eidolon Upgrades — `Queued`
- Spells (8 ORC + 2 OGL):
  - Moonlight Ray (mtlyAyf30JnIvxVn, R3): Additional spirit damage packet against unholy targets.
  - Halcyon Mists (IERHT6v4o5ISvuJG, R1F): End one persistent acid/bleed/fire/poison/void damage source on target.
  - Evolution Surge (lV8FkHZtzZu7Cy6j, R1F): Rank 3+ Large + 10-ft reach; Rank 5+ Huge / Fly / Swim.
  - Wings of the Valkyrie (9ZwpT9RDwCxhYQXd, R3F): Free-hand Shove using spell attack modifier.
  - Insect Form (XI6Lzd2B5pernkPd, R3): Ranged web Strike applying Immobilized (Escape).
  - Threefold Limb (3DY4vbXj0BYSWA7z, R1): Hit-triggered Ice Speed penalty / Water push / Steam concealment.
  - Fear the Sun (vctIUOOgSmxAF0KG, R2): Critical-failure Light Blindness + bright-light Blinded.
  - Blistering Invective (hoR6w8BqX2F35Tdx, R2): `+4` circumstance bonus to Will save if target doesn't share language.
  - Sand Form (KjC2ya8HD5AENeHI, R3 OGL): `NO_SCENT` fact in `visibility.ts` + concealment to Hide in sandy terrain.
  - Take Root (WUNZizIe6rnVHGcr, R0 OGL): Circumstance bonus also applies to saves against held-item-removal effects.

### WS-8: Interactive Terrain & Area Hazards — `Queued`
- Spells (5 ORC):
  - Web (9s5tqqXNzcoKamWx, R2): Movement-start/entry Athletics/Reflex checks, Speed penalty, Immobilized, Escape.
  - Antlion Trap (5JGSo1tgDEehqbWm, R3): Entry/start-turn Reflex saves, pull toward center, Immobilized, Escape.
  - Garden of Stone (YZiPAxdZFYXu6BvA, R3): Destructible stalagmite + displacement.
  - Mushroom Patch (xCfOskoogDf9LBlD, R1F): Start-of-round repeat Fortitude save.
  - Skyglass Prison (aFBnqTbrjhw0v08g, R3): Shard damage when cage ends by Escape, attack, or expiry.

## Tier 3 — Higher Ranks (R4–10)
After R0–3 Tier 1–2 workstreams are cleared, run `node scripts/spell-completion-tracker.mjs --list --rank 4-6 --orc` and `--rank 7-10 --orc` to expand Tier 3 workstreams here.

## Explicitly Deferred / Low-Value Clauses (Do Not Audit Repeatedly)
These spells already automate their core combat mechanics; their only remaining `partial` / `manualFollowups` clauses are low-value environmental, object, exploration, social, or edge-case rules:
- Unattended object / environmental fire / terrain-assumption clauses: Crashing Wave (T4QKmtYPeCgYxVGe), Hydraulic Push (jfVCuOpzC6mUrf6f), Grease (Wu0xFpewMKRK3HG8), Sudden Bolt (zK0e9d9DSnxC4eAD), Gravity Well (06pzGkKTyPE3tHR8), Entangling Flora (J6vNvrUT3b1hx2iA), Spout (eSL5hVT9gXrnRLtd), Piercing Jet (3cq9RTbyIFJaVLNa), 500 Toads (w7BHU5rk5JKuIRCe), Iron Rain (NIXXJoGuzvctynBt), Noxious Vapors (1meVElIu1CEVYWkv), Sudden Blight (XFtO4BBI22Uox2QP), Tacky Pine Sap (S6es42lZUxs3Aocp), Incendiary Ashes (OTd17oXwJH9qb1cS), Retrieving Hook (lqxh1qgJG5ujSHXI), Adapt Self (GUnw9YXaW3YyaCAU), Parch (7CUgqHunmHfW2lC5), Cup of Dust (10siFBMF4pIDhVmf), Begone (1INVZLR5tMzSPZVZ), Friendly Push (cCFDnmFB1EGeQUeA), Unrelenting Gravity (gC3oEJ4WByq1LRO8).
- Cross-encounter / exploration / social / prerequisite-check clauses: False Vitality (8ViwItUgwT4lOvvb), Barbed Spear (dQ7LrD2HxJoCzi2M), Stone Lance (ECApRjIIxD0JogOa), Traveling Workshop (rzcXUF5YmJYxgxEa), Overstuff (mFHQ2u4LWiejqKQG), Bullhorn (W02bHXylIpoXbO4e), Illusory Disguise (i35dpZFI7jZcRoBo), Musical Accompaniment (mnhuvqTIELcpJOFX), Word of Truth (aF7RiG7c8GzSQLYt), Inkshot (MiTFNcqCI9f34A2V), Sacred Beasts (rVRyA7UQog633nTe), Serrate (YKexU7BkwNq4ESCc), Leaden Steps (2tHYKoVc5YhSewDO), Embrace the Pit (ilGsyGLGjjIPHbyP), Bone Moth's Kiss (MavAJJo6jhQfdBXW), Lift Nature's Caul (6GjJtLJnwC18Y0aZ), Censure Falsehoods (guHLRnTL1OBUYh0V), Zenith Star (Yrek2Yd4k3DPC2zV).
- Niche / special-subsystem / psychic-amp clauses: Imaginary Weapon (sUr5KCpeE6AXfvPp), Wash Your Luck (lmHmKGs1N3yNAvln), Curse of Recoil (9uSBfK8EUVBrcNYx), Blood Vendetta (TaaMEYdZXQXF0Sks), Dispel Magic (9HpwDN4MYQJnW0LG), Draw Blood (NVeN6RrFu12HnTne), Harmonize Self (qJZZdYBdNaWRJFER), Luminous Stardust Healing (1H3T9UwxW44Y0YaS), Delay Affliction (ziHDISWkFSwz3pmn), Brain Drain (k2QrUk7jWMAWozMh), Eject Soul (rVhHaWqUsVUO4GuY), The Night is Mine (NIAHICPpNILGzTd0), Winter Bolt (DeNz6eAUlE0IE9U3), Revealing Light (0qaqksrGGDj74HXE), Noxious Metals (3A3ueS9Q0s3U8KXE), Conductive Weapon (fkUCvynklBGb4LaI), Bone Shield (nWrcBLML2mCZxW5v), Agitate (r8g7oSumKOHDqJsd), Echoing Weapon (vtCCVe869shMCJMj), Withering Grasp (7tp97g0UCJ9wOrd5), Touch of Undeath (GYI4xloAgkm6tTrT), Rend Magic (Y89dDWlECxG2vIeH).

## Completed Batches (29 Spells Finished)
- PR #PRNUM (docs/SPELL_PRIORITY.md Tier 1, rank ≤4 — 7 ORC spells): Thunderstrike (zDJS8E66UI0himqV), Loose Time's Arrow (mLAYvbafVKfBgEhz), Floating Flame (2ZdHjnpEQJuqOYSG), Haste (o6YCGx4lycsYpww4), Force Rain (3zw2UJPEdRSLzigN), Translocate (VlNcjmYyu95vOUe8), Vision of Death (Jmxru8zMdYMRuO5n).
- PR #1505 (Tier 1 Batch 1 — 3 ORC spells): Paralyze (DCQHaLrYXMI37dvW), Threatening Mimicry (s0i3S4fg2XDQX4a7), Waking Nightmare (DU5daB09xwfE1y38).
- PR #1504 (Round 2 — 6 ORC spells): Command (aIHY2DArKFweIrpf), Jealous Hex (kvm68hVtmADiIvN4), Calm (b515AZlB0sridKSq), Oaken Resilience (YWrfKetOqDwVFut7), Protection (gMODOGamz88rgHuf), Roaring Applause (czO0wbT1i320gcu9).
- PR #1500 (Round 1 — 13 ORC spells): Mist (9XHmC2JgTUIQ1CCm), Cave Fangs (KEagmnwgsSbGmkme), Equal Footing (Z2oSFY2fT8zLkK4P), Metal Merged (wsTUiEOkYIrKSFBY), Nymph's Grace (SAmyaiVKTDrUNjot), Infuse Vitality (2iQKhCQBijhj5Rf3), Sea of Thought (tSosbMsftXcRaQgT), Ash Cloud (23cv1p49NFd0Onng), Veil of Spirits (lQbfgAu9uVJQC7x4), Keen Smell (SXmEI4kVWVSagK4H), Augmented Body (pSepsfCrrAKuwA0N), Shifting Form (SDkIFrrO1PsE02Kd), Angelic Wings (kRsmUlSWhi6PJvZ7).
