# Chains of the Ashen Crown (Revolutionary Infernal Noir)

## Campaign Status
**Playable Side-Campaign Module (`CHAINS_AP_MODULE`) — Isolated in Side Campaigns Studio.**
This campaign is surfaced interactively inside `SideCampaignsStudio.tsx` with 5-slot persistence (`SideCampaignSaveBar`), live **Safehouse Heat (0–6) & Active Cover Identities**, **Infernal Loopholes Dossier (0–6)**, **Unbound Oath-Relics (Purify vs. Subvert)** forging, three campaign-spanning **Interactive Mysteries**, and five compiled **Session 0 & Act I** tactical encounters wired to bundled WebP battlemaps. It remains isolated from `src/data/campaigns/registerBuiltInAdventurePaths.ts`.

## Runtime Modules
- `types.ts` — `ChainsApState`, Heat tiers, Cover Identity status, Loophole IDs, Oath-Relic records, and mystery IDs.
- `subsystems.ts` — `safehouseHeatSubsystem`, `oathRelicSubsystem` (21 Purify/Subvert/Either PF2e gifts across 7 Aspects), and `getActSevenCharterStakes`.
- `encountersAct1.ts` — All 8 bundled `/assets/aistudio/chains-map-*.webp` battlemaps and 5 compiled Session 0 / Act I encounters using 100% pinned ORC Foundry `compendiumId`s.
- `crossActMysteries.ts` — 3 multi-act mysteries (`chains-mystery-red-wax-cipher`, `chains-mystery-velvet-grid`, `chains-mystery-voiding-seal`) with real Heat, Cover, Loophole, Session 4 Vex, and Act VII Baalzerek stakes.
- `sessionsAct1.ts` — Playable Session 0 (`Curfew at the Sunken Proscenium`) through Session 4 (`Cross-Examination of Magistrate Vex`).
- `module.ts` — `CHAINS_AP_MODULE` (`AdventurePathModule<ChainsApState>`) and `adjustChainsEncounter`.

## Design Seeds
- `manifest.json` · `roadmap.json` · `mechanics.json` · `characters-and-factions.json` · `combat-and-bestiary.json` · `art-manifest.json`
