# Core Book Low-Level Equipment Census & Remaining Work (Levels 0–4)

Recorded: 2026-12-20  
Scope: Remaster Core Books (`Pathfinder Player Core`, `Pathfinder GM Core`, `Pathfinder Player Core 2`) in `src/data/compendium/equipment.json` at levels 0–4 (**582 total items**).  
Status policy: follows [AGENTS.md](../AGENTS.md) — Stage 1 basic functionality first, shared primitives/declarative composition over per-item executors, honest partial vs. automated distinction, and DNI enforced in `src/data/compendium/content-dni.json` and `searchEquipment()`.

## Summary Table (Post-DNI)

| Level | Total | Non-Mech | DNI | Eligible Mech | Automated | Partial | Manual | Auto % (Eligible) | Auto + Partial % |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Level 0** | 353 | 206 | 0 | 147 | 118 | 4 | 25 | 80.3% | 83.0% |
| **Level 1** | 72 | 0 | 12 | 60 | 38 | 1 | 21 | 63.3% | 65.0% |
| **Level 2** | 33 | 0 | 1 | 32 | 11 | 0 | 21 | 34.4% | 34.4% |
| **Level 3** | 82 | 0 | 1 | 81 | 40 | 7 | 34 | 49.4% | 58.0% |
| **Level 4** | 42 | 0 | 2 | 40 | 19 | 2 | 19 | 47.5% | 52.5% |
| **Total (L0–4)** | **582** | **206** | **16** | **360** | **226** | **14** | **120** | **62.8%** | **66.7%** |
| **Subtotal (L1–4)** | **229** | **0** | **16** | **213** | **108** | **10** | **95** | **50.7%** | **55.4%** |

- **Non-Mech (206 at L0):** 152 GM Core treasure/gem/art objects + 54 mundane flavor, assistive, or raw crafting-material items (e.g., ingots/chunks, ordinary clothing, bedroll, rations, soap, chalk, wheelchair/crutch/prosthesis) with no standalone combat or skill-modifier mechanics.
- **DNI (16 at L1–4):** 15 explicit entries in `src/data/compendium/content-dni.json` plus `Bag of Weasels` (L4, `equipment:W5znRDeklmWEGzFY`) excluded via the rare-default-DNI gate (matching feats and spells). All DNI and unallowlisted rare equipment are filtered out of `searchEquipment()` by default (`includeDni: true` for reference views; `lookupEquipment()` preserved for saved sheets; campaign-placed/implemented rare gear allowlisted in `rareAllowed`).

## Confirmed DNI Exclusions (15 Items)

| Level | Item | Source ID | Reason |
| ---: | :--- | :--- | :--- |
| 1 | Aeon Stone (Consumed) | `equipment:CVTbxCY85nLoHYuw` | `narrative-social` |
| 1 | Elixir of Gender Transformation (Lesser) | `equipment:GfegrEtbEs9L6NOg` | `narrative-social` |
| 1 | Forensic Dye | `equipment:8eTGOQ9P69405jIO` | `open-ended-information` |
| 1 | Ghost Ink | `equipment:qnvq3PSTiejQTSi9` | `narrative-communication` |
| 1 | Magical Hearing Aid | `equipment:ba7Yba3Qexj4DpnD` | `narrative-social` |
| 1 | Nectar of Purification | `equipment:ukTlC4G83aVQEg7u` | `unbounded-world-change` |
| 1 | Potion of Shared Memories | `equipment:jlFx4JIBKJuaINpv` | `narrative-communication` |
| 1 | Predictable Silver Piece | `equipment:ZIQAzOavTXJCcCMD` | `narrative-social` |
| 1 | Ration Tonic | `equipment:3Wb0N7iqmTn6e2Xc` | `narrative-social` |
| 1 | Ring of Sigils | `equipment:yzc8Sll1YMWq8PpR` | `off-map-sensing` |
| 1 | Snake Oil | `equipment:xBZCVHAa1SnR8Xul` | `narrative-social` |
| 1 | Walking Cauldron | `equipment:Zmz2M2u7mGOCbUf4` | `narrative-social` |
| 2 | Comprehension Elixir (Lesser) | `equipment:3Klm2gPmzOw6ntVb` | `narrative-communication` |
| 3 | Elixir of Gender Transformation (Moderate) | `equipment:0KXqdhz2MYV0LBm2` | `narrative-social` |
| 4 | Timeless Salts | `equipment:Ha6n30Tj3TNru9Dj` | `unbounded-world-change` |

## Remaining Work Backlog (14 Partial + 120 Manual)

Prioritized by shared mechanical primitives and breadth unlocked per Stage 1 guidance (do not build per-item executors).

### 1. Worn and consumable partial items (8 remaining from the original 14)

- Closed: **Crafter's Eyepiece** (Repair HP scale), **Demon Mask** (fixed DC 20 Fear, one use per invested physical item per day), **Glamorous Buckler** (explicit free activation on a chosen eligible raised-shield Feint per day), and **Crystal Shards (Moderate)** (persistent bleed owns the –5 ft Speed penalty; self Interact lowers recovery DC to 10, without ending the bleed). The pinned Crystal Shards source does **not** create caltrop terrain.
- Closed at clause level by user decision: **Persona Mask** cosmetic Assume Role and **Mage's Hat** Prestidigitation grant are excluded, not implemented. Their existing mechanical passive clauses remain available; both exclusions are recorded by pinned source ID in the DNI catalog.
- Partial progress: **Coyote Cloak** exposes the doubled additional creatures fed by critical Survival Subsist in authored exploration outcomes; no general ration/food entitlement ledger. **Tracker's Goggles** returns the ordinary failed Track retry interval (30 rather than 60 minutes); this is not the elapsed duration of the attempt. Authored encounter/hotspot retry eligibility remains a separate concern.
- Partial activation progress: **Ventriloquist's Ring** grants one daily fixed-rank Ventriloquism use in existing authored spell approaches (DC 19 retained in the reviewed source; contested observer resolution is not implemented); **Charlatan's Gloves** grant heightened innate Telekinetic Hand in authored utility approaches, not battlefield unattended-object manipulation.
- Still partial: **Dancing Scarf** (most-recent successful dance-specific Perform attempt), **Shining Symbol** (invested passive 20-foot dim light now follows wearer; daily bright activation and moving aura debuff remain), **Lifting Belt** (temporary object-specific ignored Bulk/two-hand Force Open), **Symbol of Conflict** (choice of daily Bane/Bless with printed counteract statistic).

### 2. Weapon, rune and shield progress (13 formerly manual entries)

- Acquired and native: **Bola** (ranged Trip using the matching trait and existing thrown-stock policy), **Gauntlet**, **Spiked Gauntlet** (worn physical link; free hand needed to attack), **Blowgun** (fixed one-point piercing base), **Tricky Pick** (paid Modular damage mode with actual Strike resolution and durable physical-weapon settlement).
- Acquisition now available; secondary mechanics remain partial: **Capturing Spetum**, **Whip Claw** (Hampering), **Sword Cane** (Concealable)—ordinary native Strikes now supported, separate trait actions remain partial— **Thunder Sling** (alternate ammunition and damage), **Flying Talon** (ranged Trip available; tether retrieval/throw-mode proof outstanding).
- **Fighter's Fork**: acquired +1 weapon with paid grip-length mode, two-handed reach and removal of Thrown; shortening costs an Interact. **Doubling Rings**: off-hand fundamental mirroring; in the absence of an explicit ring-hand assignment, the first wielded melee weapon in the owner's weapon roster is the primary, and its property runes are not mirrored.
- **Retribution Axe**: partial — acquired +1 greataxe with latest attacker scoped +2 circumstance reward, consumed on the matching native damage roll before child packets are combined (ordinary and Sudden Charge subordinate Strike verified); misses retain the reward and next-turn expiry is unchanged. Non-Strike spell-attack triggers and other non-native damage routes remain partial.

### 3. Unbuilt Consumable Subsystems (44 manual items — biggest L1–4 block)
- **Talismans (15 items):** Generalize the `talismanStock.ts` / `affixedWeaponActivation.ts` affix-and-trigger contract beyond `Potency Crystal` to support free-action/reaction triggers on armor, weapons, and skill checks (`Predator's Claw`, `Wolf Fang`, `Bronze Bull Pendant`, `Crying Angel Pendant`, `Effervescent Ampoule`, `Hunter's Bane`, `Jade Cat`, `Mesmerizing Opal`, `Monkey Pin`, `Onyx Panther`, `Savior Spike`, `Feather Step Stone`, `Bloodseeker Beak`, `Dragon Turtle Scale`, `Fear Gem`).
- **Snares (12 items):** Shared snare crafting/placement/entry-trigger hazard primitive (`Alarm`, `Caltrop`, `Hampering`, `Marking`, `Signaling`, `Spike`, `Deadweight`, `Flare`, `Biting`, `Hobbling`, `Stalker Bane`, `Trip` Snares).
- **Alchemical poisons (9 items):** Shared injury/contact/ingested poison application + multi-stage affliction progression using the existing affliction primitives (`Arsenic`, `Giant Centipede Venom`, `Belladonna`, `Black Adder Venom`, `Lethargy Poison`, `Cytillesh Oil`, `Graveroot`, `Fearflower Nectar`, `Leadenleg`).
- **Special ammunition (8 items):** Shared activate-and-fire ammunition rider contract (`Shining Ammunition`, `Antler Arrow`, `Beacon Shot`, `Slumber Arrow`, `Spellstrike Ammunition (Type I)`, `Vine Arrow`, `Climbing Bolt`, `Viper Arrow`).

### 4. Remaining Consumables: Oils, Utility Potions/Elixirs, Glue Bombs & Miniatures (22 manual items)
- **Timed/effect potions & elixirs (7 items):** `Invisibility Potion` (L4), `Shrinking Potion` (L4), `Potion of Emergency Escape` (L1), `Cooling Elixir (Lesser)` (L4), `Witchwarg Elixir (Lesser)` (L4), plus `Glue Bomb (Lesser/Moderate)` (L1/L3 — zero-damage speed-penalty/immobilize bomb Strikes).
- **Oils & material coatings (6 items):** `Oil of Potency` (L2), `Shielding Salve` (L1), `Oil of Weightlessness` (L2), `Oil of Mending` (L3), `Silver Salve` (L2), `Alloy Orb (Low-Grade)` (L3).
- **Battlefield & utility consumables (9 items):** `Smoke Ball (Lesser)` (L1 — concealed cloud zone), `Matchstick` (L1), `Marvelous Miniature` (`Campfire` L1, `Ladder` L1 — already confirmed integrable in `integrability-decisions.json`, `Chest` L3, `Horse` L4) via `transformedObjectItems.ts`, plus `Twisting Twine (Lesser)` (L3).

### 5. Wands, Containers, Lighting & Mundane Skill Gear (54 manual items)
- **Wands (2 items):** Generalize spell-casting item activation to handle daily-charge wands (`Magic Wand (1st-Rank Spell)` L3, `Wand of Widening (1st-Rank Spell)` L4) with overcharge risk.
- **Containers (4 items):** `Sleeves of Storage` (L4), `Chest` (L0), `Saddlebags` (L0), `Chair Storage` (L0), plus `Concealed Sheath` (L3). (`Bag of Weasels` L4 is rare-default-DNI.)
- **Lighting & tactical mundane gear (8 items):** `Everlight Crystal` (L1), `Lantern (Bull's Eye)` (L0), `Lantern (Hooded)` (L0) via `illumination.ts`; `Caltrops` (L0), `Dueling Cape` (L0), `Net` (L0), `Parrying Scabbard` (L0), `Periscope` (L2).
- **Worn/held magic utility (2 items):** `Masquerade Scarf` (L2, *Illusory Disguise* activation), `Thurible of Revelation (Lesser)` (L3).
- **Exploration/downtime skill kits & tools (38 items across L0 & L3–4):**
  - L0 base kits and tools: `Alchemist's Toolkit`, `Alchemist's Lab`, `Climbing Kit`, `Compass`, `Disguise Kit` (+ Replacement Cosmetics), `Fishing Tackle`, `Lock (Poor)`, `Manacles (Poor)`, `Musical Instrument (Handheld/Heavy)`, `Spyglass`, `Thieves' Toolkit (Replacement Picks)`, `Brass Ear`, `Tool (Long/Short)`.
  - L1–4 upgraded kits/tools: `Lock (Simple/Average)`, `Manacles (Simple/Average)`, `Tent (Pavilion)`, `Alchemist's Lab (Expanded)`, `Climbing Kit (Extreme)`, `Clothing (High-Fashion Fine)`, `Compass (Lensatic)`, `Detective's Kit`, `Disguise Kit (Elite / Elite Cosmetics)`, `Fishing Tackle (Professional)`, `Maestro's Instrument (Lesser)`, `Magnifying Glass`, `Musical Instrument (Virtuoso handheld/heavy)`, `Scholarly Journal` (+ Compendium), `Survey Map` (+ Atlas), `Thieves' Toolkit (Infiltrator Picks)`, `Spyglass (Fine)`.
