# Ashes of the Whispering Tyrant — Complete Level 1–20 Adventure Path Module

**Status: Live in the built-in Adventure Path launcher (`registerBuiltInAdventurePaths.ts`) with interactive Lantern Watch Bastion & Crusader Relics Hub (`src/components/ap/AshesBastionHub.tsx`), classified battlemap walls, and expanded Act I (Sessions 0–4).**

See the full design bible in [docs/ASHES_OF_THE_WHISPERING_TYRANT.md](../../../../docs/ASHES_OF_THE_WHISPERING_TYRANT.md).

## Playable Adventure Path Module (Sessions 0–24 · Acts I–VII · Levels 1–20)
- `types.ts` — Strong TypeScript contracts for Bastion Vigilance, Consecration Sites, and Reforged Crusader Relics.
- `subsystems.ts` — Live `bastionVigilanceSubsystem` (0–6 Ash-Line Pressure clock, breach recovery, 5 Consecration Sites, 4 upgrades, faction standings) and `crusaderRelicSubsystem` (30 PF2e Relic Gifts across 6 Aspects × 5 milestone-gated tiers).
- `mapsAndEncounters.ts` & `encountersAct1Expanded.ts` — All 13 calibrated `140 px/sq` bundled battlemaps (dedicated maps for every session from Session 0 through Session 9 plus Acts III–VII flagship arenas) alongside Act I encounters (14 combats across S0–S4), hazards, and loot.
- `encountersActs2to4.ts`, `encountersActs2to3Expanded.ts`, `encountersAct4Expanded.ts`, `encountersActs5to7.ts` & `encountersActs5to7Expanded.ts` — Complete audited Acts II–VII encounters (68 combats across S5–S24 with varied 2–5 combat adventuring days), pinned Foundry hazards (Levels 5–19), and pinned ORC rune/consumable loot (Levels 5–20).
- `encounterConsequences.ts` — Pure pre-combat consequence resolver translating exploration, puzzle, chase, infiltration, parley, and Bastion Upgrade choices across Sessions 0–9 into live PF2e tactical advantages while binding bespoke gothic sprite URIs.
- `nonCombatAct1.ts` through `nonCombatAct6to7.ts` — Full PF2e non-combat scenes across Acts I–VII: city/ruin investigation hubs, multi-NPC Influence councils, branching Timed Infiltrations, multi-stage Chases (including S9 Gravelands Ash-Squall Convoy Chase), interactive puzzles, multi-turn parleys with persistent `StoryChoiceSpec`, and camp/bastion Downtime vignettes.
- `crossActMysteries.ts` — Four campaign-spanning multi-act mysteries & major narrative branches: The Seventh Lantern Conspiracy (Acts I–VI, secret S5 Hub Lead, S7 Evelina Shadow-Pact & Vesper Tribunal, S15 Phylactery Choir Collapse), The Oath of Sir Malrik Redemption Branch (Acts I–VI, S12 Ash-Funeral, secret S13 Third Bridge Hub Lead & Underground Sluice Flank, S22 Banner), The Sunken Lantern Reef Naval Route Split (Act IV–V, 2-scene Reef Chase & Stern Sabotage), and The Fivefold Seal-Chord Master Puzzle (Acts I–VII, S24 Harmonic Breach & Secret Green Adorak Third Ending).
- `sessionsAct1.ts` through `sessionsAct6to7.ts` — All 25 playable `SessionModule` chapters (Session 0 Muster at Lantern Watch through Session 24 Snuffing the Second Fire), blending thematic 1–5 combat adventuring days with rich non-combat gameplay and major cross-act branching in every act.
- `module.ts` — Complete `ASHES_AP_MODULE: AdventurePathModule<AshesApState>` binding gothic theme, Lantern Watch terminology, 7-act roadmap, world flags, core NPCs, all 25 sessions, 82 encounters, 17 hazards, 41 catalog loot items, `adjustAshesEncounter`, and both live subsystems.

## Design Seed & Full Level 1–20 Reference Data
- `manifest.json` — Campaign identity, Golarion setting, 7-act overview, and overarching mechanics.
- `roadmap.json` — Starstone-style Session 0 plus 24 Level 1–20 chapters across Acts I–VII.
- `mechanics.json` — Reforged Crusader Relics (Minor → Major → Grand Gifts) and Bastion Vigilance & Consecration subsystem spec.
- `characters-and-factions.json` — Core cast, faction agendas, and player build-planning guidance.
- `combat-and-bestiary.json` — 100% pinned ORC bestiary rosters (Acts I–VII) with retheme provenance plus Act I encounter specs.
- `asset-generation-list.json` — Battlemap inventory plus prioritized Session 0, Act I, and core cast art assets.
