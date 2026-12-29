# Bells of the Seven-Fold Seal (Tian Xia Mythic Pilgrimage)

## Campaign Status
**Playable Side-Campaign Module (`BELLS_AP_MODULE`) — Isolated in Side Campaigns Studio.**
This campaign is surfaced interactively inside `SideCampaignsStudio.tsx` with 5-slot persistence (`SideCampaignSaveBar`), live **Shrine Harmony & Spirit Taboos** tracking, **Kami-Bound Relics / Soul Seeds** forging, three campaign-spanning **Interactive Mysteries**, and five compiled **Session 0 & Act I** tactical encounters wired to bundled WebP battlemaps. It remains isolated from `src/data/campaigns/registerBuiltInAdventurePaths.ts`.

## Runtime Modules
- `types.ts` — `BellsApState`, Ward-Bells (0–6), Seasonal Taboos, Kami-Relic records, and mystery IDs.
- `subsystems.ts` — `shrineHarmonySubsystem`, `kamiRelicSubsystem` (21 PF2e-grounded gifts across 7 Aspects), and `getActSevenBellStakes`.
- `encountersAct1.ts` — All 8 bundled `/assets/aistudio/bells-map-*.webp` battlemaps and 5 compiled Session 0 / Act I encounters using 100% pinned ORC Foundry `compendiumId`s.
- `crossActMysteries.ts` — 3 multi-act mysteries (`bells-mystery-clapper-cipher`, `bells-mystery-tide-weir-balance`, `bells-mystery-sevenfold-chord`) with real Harmony, Faction, Session 4, and Act VII Tor Linnorm / Bikkhasura stakes.
- `sessionsAct1.ts` — Playable Session 0 (`Festival of the Cracked Bronze`) through Session 4 (`Recasting the First Bell`).
- `module.ts` — `BELLS_AP_MODULE` (`AdventurePathModule<BellsApState>`) and `adjustBellsEncounter`.

## Design Seeds
- `manifest.json` · `roadmap.json` · `mechanics.json` · `characters-and-factions.json` · `combat-and-bestiary.json` · `art-manifest.json`
