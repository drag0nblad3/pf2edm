import { describe, test } from 'node:test';
import { expect } from './expectShim';
import frontierDefensesRaw from '../src/data/campaigns/beyond-the-frontier/defenses.json';
import frontierEndingsRaw from '../src/data/campaigns/beyond-the-frontier/frontier-defenses-and-endings.json';
import frontierRegionsRaw from '../src/data/campaigns/beyond-the-frontier/regions.json';
import frontierSettlementRaw from '../src/data/campaigns/beyond-the-frontier/settlement.json';
import tournamentChroniclesRaw from '../src/data/campaigns/fightin-round-the-world/world-tour-chronicles.json';
import tournamentDossiersRaw from '../src/data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import tournamentRegionsRaw from '../src/data/campaigns/fightin-round-the-world/regions.json';
import tournamentRivalsRaw from '../src/data/campaigns/fightin-round-the-world/rivals.json';
import worldBeneathCrossPuzzlesRaw from '../src/data/campaigns/the-world-beneath/cross-floor-puzzles.plan.json';
import worldBeneathDelveRaw from '../src/data/campaigns/the-world-beneath/delve-logistics-ripples-deduction.plan.json';
import worldBeneathDeepFactionsRaw from '../src/data/campaigns/the-world-beneath/deep-frontier-factions.plan.json';
import worldBeneathFactionsRaw from '../src/data/campaigns/the-world-beneath/factions.plan.json';
import worldBeneathLostFactionsRaw from '../src/data/campaigns/the-world-beneath/lost-domains-factions.plan.json';
import worldBeneathTopologyRaw from '../src/data/campaigns/the-world-beneath/topology.plan.json';
import {
  CORNER_COACHES,
  FOCUSED_TRAINING_DRILLS,
  PRESS_STANCE_EFFECTS,
} from '../src/lib/campaigns/tournament/tournamentCoachingAndContracts';
import { CIRCUIT_OUTFITTER_CATALOG } from '../src/lib/campaigns/tournament/tournamentPaddockData';
import { WAYFARER_DISTRICT_PLOTS } from '../src/components/sideCampaigns/sideCampaignLayouts';
import {
  FRONTIER_BIOME_GRID,
  FRONTIER_BIOME_PLATES,
  FRONTIER_BUILDING_CELLS,
  FRONTIER_BUILDING_GRID,
  FRONTIER_EPILOGUE_PLATES,
  FRONTIER_FACTION_EMBLEMS,
  FRONTIER_FACTION_GRID,
  FRONTIER_SIEGE_GRID,
  FRONTIER_SIEGE_PLATES,
  FRONTIER_SPECIALIST_GRID,
  FRONTIER_SPECIALIST_PORTRAITS,
  FRONTIER_THREAT_EPILOGUE_GRID,
  FRONTIER_THREAT_PLATES,
  TOURNAMENT_ARENA_A_GRID,
  TOURNAMENT_ARENA_B_GRID,
  TOURNAMENT_ARENA_PLATES,
  TOURNAMENT_COACH_GRID,
  TOURNAMENT_COACH_PORTRAITS,
  TOURNAMENT_DRILL_ICONS,
  TOURNAMENT_EMBLEM_CELLS,
  TOURNAMENT_EMBLEM_GRID,
  TOURNAMENT_GILDED_LEDGER_ACTS,
  TOURNAMENT_GILDED_LEDGER_GRID,
  TOURNAMENT_OUTFITTER_GRID,
  TOURNAMENT_OUTFITTER_ICONS,
  TOURNAMENT_PADDOCK_ICON_GRID,
  TOURNAMENT_PRESS_ICONS,
  TOURNAMENT_SPONSOR_EMBLEMS,
  TOURNAMENT_SPONSOR_GRID,
  TOURNAMENT_TROPHY_CELLS,
  TOURNAMENT_TROPHY_GRID,
  WORLD_BENEATH_BOSS_PORTRAITS,
  WORLD_BENEATH_CHAMBER_C_GRID,
  WORLD_BENEATH_CHAMBER_GRID,
  WORLD_BENEATH_CHAMBER_PLATES,
  WORLD_BENEATH_CROSS_PUZZLE_GRID,
  WORLD_BENEATH_CROSS_PUZZLE_PLATES,
  WORLD_BENEATH_ENDING_GRID,
  WORLD_BENEATH_ENDING_PLATES,
  WORLD_BENEATH_FACTION_EMBLEMS,
  WORLD_BENEATH_FACTION_GRID,
  WORLD_BENEATH_FACTION_LEADERS,
  WORLD_BENEATH_LEADER_BOSS_CELLS,
  WORLD_BENEATH_LEADER_BOSS_GRID,
  WORLD_BENEATH_NPC_A_GRID,
  WORLD_BENEATH_NPC_B_GRID,
  WORLD_BENEATH_NPC_PORTRAITS,
  WORLD_BENEATH_RELIC_CELLS,
  WORLD_BENEATH_RELIC_GRID,
  resolveTournamentEmblemCell,
} from '../src/data/sideCampaignArtMetadata';
import {
  FRONTIER_BATTLE_MAPS,
  SIDE_CAMPAIGN_BATTLE_MAP_LIST,
  TOURNAMENT_STOP_BATTLE_MAP_IDS,
  WORLD_BENEATH_BATTLE_MAPS,
  resolveTournamentBattleMap,
} from '../src/data/sideCampaignBattleMaps';

describe('side-campaign graphic atlas coverage', () => {
  test('maps all 8 Beyond the Frontier territories to unique 2x4 biome cells', () => {
    const regions = frontierRegionsRaw.regions;
    expect(regions.length).toBe(8);
    const coords = new Set<string>();
    for (const region of regions) {
      const cell = FRONTIER_BIOME_PLATES[region.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(FRONTIER_BIOME_GRID.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(FRONTIER_BIOME_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(coords.has(key)).toBe(false);
      coords.add(key);
    }
    expect(coords.size).toBe(8);
  });

  test('maps all 16 Fort Wayfarer district buildings to unique 4x4 architectural cells', () => {
    expect(WAYFARER_DISTRICT_PLOTS.length).toBe(16);
    const coords = new Set<string>();
    for (const plot of WAYFARER_DISTRICT_PLOTS) {
      const cell = FRONTIER_BUILDING_CELLS[plot.familyId];
      expect(cell).toBeDefined();
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(FRONTIER_BUILDING_GRID.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(FRONTIER_BUILDING_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(coords.has(key)).toBe(false);
      coords.add(key);
    }
    expect(coords.size).toBe(16);
  });

  test('maps all 7 Fort Wayfarer siege scenarios to unique 2x4 crisis cells', () => {
    expect(frontierDefensesRaw.defenses.length).toBe(7);
    const coords = new Set<string>();
    for (const def of frontierDefensesRaw.defenses) {
      const cell = FRONTIER_SIEGE_PLATES[def.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(FRONTIER_SIEGE_GRID.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(FRONTIER_SIEGE_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(coords.has(key)).toBe(false);
      coords.add(key);
    }
    expect(coords.size).toBe(7);
  });

  test('maps all 30 Frontier specialists and all 6 Frontier factions to unique portrait/emblem cells', () => {
    expect(frontierSettlementRaw.specialists.length).toBe(30);
    const specCoords = new Set<string>();
    for (const spec of frontierSettlementRaw.specialists) {
      const cell = FRONTIER_SPECIALIST_PORTRAITS[spec.id];
      expect(cell).toBeDefined();
      expect([1, 2, 3, 4]).toContain(cell.sheet);
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(FRONTIER_SPECIALIST_GRID.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(FRONTIER_SPECIALIST_GRID.rows);
      const key = `${cell.sheet}:${cell.col},${cell.row}`;
      expect(specCoords.has(key)).toBe(false);
      specCoords.add(key);
    }
    expect(specCoords.size).toBe(30);

    expect(frontierRegionsRaw.factions.length).toBe(6);
    const facCoords = new Set<string>();
    for (const fac of frontierRegionsRaw.factions) {
      const cell = FRONTIER_FACTION_EMBLEMS[fac.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(FRONTIER_FACTION_GRID.cols);
      expect(cell.row).toBeLessThan(FRONTIER_FACTION_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(facCoords.has(key)).toBe(false);
      facCoords.add(key);
    }
    expect(facCoords.size).toBe(6);
  });

  test('maps all 12 Tournament rival squads and all 6 sponsors to unique emblem cells', () => {
    expect(tournamentRivalsRaw.length).toBe(12);
    const coords = new Set<string>();
    for (const squad of tournamentRivalsRaw) {
      const byId = TOURNAMENT_EMBLEM_CELLS[squad.id];
      expect(byId).toBeDefined();
      expect(byId.col).toBeGreaterThanOrEqual(0);
      expect(byId.col).toBeLessThan(TOURNAMENT_EMBLEM_GRID.cols);
      expect(byId.row).toBeGreaterThanOrEqual(0);
      expect(byId.row).toBeLessThan(TOURNAMENT_EMBLEM_GRID.rows);
      const key = `${byId.col},${byId.row}`;
      expect(coords.has(key)).toBe(false);
      coords.add(key);

      const byName = resolveTournamentEmblemCell(squad.name);
      expect(byName?.teamId).toBe(squad.id);
    }
    expect(coords.size).toBe(12);
    expect(resolveTournamentEmblemCell('Your Squad')).toBeUndefined();

    expect(tournamentDossiersRaw.sponsorContracts.length).toBe(6);
    const sponsorCoords = new Set<string>();
    for (const sponsor of tournamentDossiersRaw.sponsorContracts) {
      const cell = TOURNAMENT_SPONSOR_EMBLEMS[sponsor.sponsorId];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(TOURNAMENT_SPONSOR_GRID.cols);
      expect(cell.row).toBeLessThan(TOURNAMENT_SPONSOR_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(sponsorCoords.has(key)).toBe(false);
      sponsorCoords.add(key);
    }
    expect(sponsorCoords.size).toBe(6);
  });

  test('maps all 10 Tournament Golarion stops to unique stadium plates across sheets A and B', () => {
    expect(tournamentRegionsRaw.length).toBe(10);
    const coords = new Set<string>();
    for (const stop of tournamentRegionsRaw) {
      const cell = TOURNAMENT_ARENA_PLATES[stop.id];
      expect(cell).toBeDefined();
      const grid = cell.sheet === 'a' ? TOURNAMENT_ARENA_A_GRID : TOURNAMENT_ARENA_B_GRID;
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(grid.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(grid.rows);
      const key = `${cell.sheet}:${cell.col},${cell.row}`;
      expect(coords.has(key)).toBe(false);
      coords.add(key);
    }
    expect(coords.size).toBe(10);
  });

  test('maps all 7 Frontier threats and 3 finale epilogues to unique cells', () => {
    expect(frontierRegionsRaw.threats.length).toBe(7);
    expect(frontierEndingsRaw.finaleEpilogues.length).toBe(3);
    const threatEpiCoords = new Set<string>();
    for (const t of frontierRegionsRaw.threats) {
      const cell = FRONTIER_THREAT_PLATES[t.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(FRONTIER_THREAT_EPILOGUE_GRID.cols);
      expect(cell.row).toBeLessThan(FRONTIER_THREAT_EPILOGUE_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(threatEpiCoords.has(key)).toBe(false);
      threatEpiCoords.add(key);
    }
    for (const ep of frontierEndingsRaw.finaleEpilogues) {
      const cell = FRONTIER_EPILOGUE_PLATES[ep.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(FRONTIER_THREAT_EPILOGUE_GRID.cols);
      expect(cell.row).toBeLessThan(FRONTIER_THREAT_EPILOGUE_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(threatEpiCoords.has(key)).toBe(false);
      threatEpiCoords.add(key);
    }
    expect(threatEpiCoords.size).toBe(10);
  });

  test('maps all 12 Tournament Hall of Fame accolades to unique trophy cells', () => {
    expect(tournamentChroniclesRaw.hallOfFameAccolades.length).toBe(12);
    const trophyCoords = new Set<string>();
    for (const acc of tournamentChroniclesRaw.hallOfFameAccolades) {
      const cell = TOURNAMENT_TROPHY_CELLS[acc.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(TOURNAMENT_TROPHY_GRID.cols);
      expect(cell.row).toBeLessThan(TOURNAMENT_TROPHY_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(trophyCoords.has(key)).toBe(false);
      trophyCoords.add(key);
    }
    expect(trophyCoords.size).toBe(12);
  });

  test('maps all 22 World Beneath chambers (1:1 unique across sheets a/b/c), 8 factions, 21 NPCs, 12 relics, and 5 endings cleanly', () => {
    const regions = worldBeneathTopologyRaw.regions;
    expect(regions.length).toBe(22);
    const usedChambers = new Set<string>();
    for (const chamber of regions) {
      const cell = WORLD_BENEATH_CHAMBER_PLATES[chamber.id];
      expect(cell).toBeDefined();
      expect(['a', 'b', 'c']).toContain(cell.sheet);
      const grid = cell.sheet === 'c' ? WORLD_BENEATH_CHAMBER_C_GRID : WORLD_BENEATH_CHAMBER_GRID;
      expect(cell.col).toBeLessThan(grid.cols);
      expect(cell.row).toBeLessThan(grid.rows);
      const key = `${cell.sheet}:${cell.col},${cell.row}`;
      expect(usedChambers.has(key)).toBe(false);
      usedChambers.add(key);
    }
    expect(usedChambers.size).toBe(22);

    expect(worldBeneathFactionsRaw.factions.length).toBe(8);
    const facCoords = new Set<string>();
    for (const fac of worldBeneathFactionsRaw.factions) {
      const cell = WORLD_BENEATH_FACTION_EMBLEMS[fac.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(WORLD_BENEATH_FACTION_GRID.cols);
      expect(cell.row).toBeLessThan(WORLD_BENEATH_FACTION_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(facCoords.has(key)).toBe(false);
      facCoords.add(key);
    }
    expect(facCoords.size).toBe(8);

    const allNpcs = [
      ...worldBeneathFactionsRaw.npcs,
      ...worldBeneathDeepFactionsRaw.npcDrafts,
      ...worldBeneathLostFactionsRaw.npcDrafts,
    ];
    expect(allNpcs.length).toBe(21);
    const npcCoords = new Set<string>();
    for (const npc of allNpcs) {
      const cell = WORLD_BENEATH_NPC_PORTRAITS[npc.id];
      expect(cell).toBeDefined();
      const grid = cell.sheet === 'a' ? WORLD_BENEATH_NPC_A_GRID : WORLD_BENEATH_NPC_B_GRID;
      expect(cell.col).toBeLessThan(grid.cols);
      expect(cell.row).toBeLessThan(grid.rows);
      const key = `${cell.sheet}:${cell.col},${cell.row}`;
      expect(npcCoords.has(key)).toBe(false);
      npcCoords.add(key);
    }
    expect(npcCoords.size).toBe(21);

    const relicIds = [...new Set(worldBeneathDelveRaw.secretSynthesis.flatMap((s) => s.relicIds))];
    expect(relicIds.length).toBe(12);
    const relicCoords = new Set<string>();
    for (const rid of relicIds) {
      const cell = WORLD_BENEATH_RELIC_CELLS[rid];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(WORLD_BENEATH_RELIC_GRID.cols);
      expect(cell.row).toBeLessThan(WORLD_BENEATH_RELIC_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(relicCoords.has(key)).toBe(false);
      relicCoords.add(key);
    }
    expect(relicCoords.size).toBe(12);

    expect(worldBeneathDelveRaw.endingInsights.length).toBe(5);
    const endingCoords = new Set<string>();
    for (const ending of worldBeneathDelveRaw.endingInsights) {
      const cell = WORLD_BENEATH_ENDING_PLATES[ending.endingId];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(WORLD_BENEATH_ENDING_GRID.cols);
      expect(cell.row).toBeLessThan(WORLD_BENEATH_ENDING_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(endingCoords.has(key)).toBe(false);
      endingCoords.add(key);
    }
    expect(endingCoords.size).toBe(5);
  });

  test('maps all 4 Tournament corner coaches and all 6 World Beneath cross-floor puzzles to unique cells', () => {
    expect(CORNER_COACHES.length).toBe(4);
    const coachCoords = new Set<string>();
    for (const coach of CORNER_COACHES) {
      const cell = TOURNAMENT_COACH_PORTRAITS[coach.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(TOURNAMENT_COACH_GRID.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(TOURNAMENT_COACH_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(coachCoords.has(key)).toBe(false);
      coachCoords.add(key);
    }
    expect(coachCoords.size).toBe(4);

    expect(worldBeneathCrossPuzzlesRaw.puzzles.length).toBe(6);
    const puzzleCoords = new Set<string>();
    for (const pz of worldBeneathCrossPuzzlesRaw.puzzles) {
      const cell = WORLD_BENEATH_CROSS_PUZZLE_PLATES[pz.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(WORLD_BENEATH_CROSS_PUZZLE_GRID.cols);
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(WORLD_BENEATH_CROSS_PUZZLE_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(puzzleCoords.has(key)).toBe(false);
      puzzleCoords.add(key);
    }
    expect(puzzleCoords.size).toBe(6);
  });

  test('maps Darklands faction leaders, 10 bosses, Gilded Ledger acts, paddock drill/press icons, and 12 outfitter items to unique cells', () => {
    expect(Object.keys(WORLD_BENEATH_FACTION_LEADERS)).toEqual(['regent-istrava', 'the-aperture']);
    expect(Object.keys(WORLD_BENEATH_BOSS_PORTRAITS).length).toBe(10);
    const lbCoords = new Set<string>();
    for (const cell of Object.values(WORLD_BENEATH_LEADER_BOSS_CELLS)) {
      expect(cell.col).toBeLessThan(WORLD_BENEATH_LEADER_BOSS_GRID.cols);
      expect(cell.row).toBeLessThan(WORLD_BENEATH_LEADER_BOSS_GRID.rows);
      const key = `${cell.col},${cell.row}`;
      expect(lbCoords.has(key)).toBe(false);
      lbCoords.add(key);
    }
    expect(lbCoords.size).toBe(12);

    const actCoords = new Set<string>();
    for (const actId of ['act-1', 'act-2', 'act-3', 'act-4']) {
      const cell = TOURNAMENT_GILDED_LEDGER_ACTS[actId];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(TOURNAMENT_GILDED_LEDGER_GRID.cols);
      expect(cell.row).toBeLessThan(TOURNAMENT_GILDED_LEDGER_GRID.rows);
      actCoords.add(`${cell.col},${cell.row}`);
    }
    expect(actCoords.size).toBe(4);

    const paddockCoords = new Set<string>();
    for (const drill of FOCUSED_TRAINING_DRILLS) {
      const cell = TOURNAMENT_DRILL_ICONS[drill.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(TOURNAMENT_PADDOCK_ICON_GRID.cols);
      expect(cell.row).toBeLessThan(TOURNAMENT_PADDOCK_ICON_GRID.rows);
      paddockCoords.add(`${cell.col},${cell.row}`);
    }
    for (const stanceId of Object.keys(PRESS_STANCE_EFFECTS)) {
      const cell = TOURNAMENT_PRESS_ICONS[stanceId];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(TOURNAMENT_PADDOCK_ICON_GRID.cols);
      expect(cell.row).toBeLessThan(TOURNAMENT_PADDOCK_ICON_GRID.rows);
      paddockCoords.add(`${cell.col},${cell.row}`);
    }
    expect(paddockCoords.size).toBe(8);

    expect(CIRCUIT_OUTFITTER_CATALOG.length).toBe(12);
    const gearCoords = new Set<string>();
    for (const item of CIRCUIT_OUTFITTER_CATALOG) {
      const cell = TOURNAMENT_OUTFITTER_ICONS[item.id];
      expect(cell).toBeDefined();
      expect(cell.col).toBeLessThan(TOURNAMENT_OUTFITTER_GRID.cols);
      expect(cell.row).toBeLessThan(TOURNAMENT_OUTFITTER_GRID.rows);
      gearCoords.add(`${cell.col},${cell.row}`);
    }
    expect(gearCoords.size).toBe(12);
  });

  test('provides 31 playable top-down 3:4 battle maps: 10/10 tournament arenas, 9 frontier maps (all 8 territories + Fort Gate), and 12 darklands stratum maps', () => {
    expect(SIDE_CAMPAIGN_BATTLE_MAP_LIST.length).toBe(31);
    expect(FRONTIER_BATTLE_MAPS.length).toBe(9);
    expect(WORLD_BENEATH_BATTLE_MAPS.length).toBe(12);

    const tournamentMaps = SIDE_CAMPAIGN_BATTLE_MAP_LIST.filter((m) => m.campaignId === 'tournament');
    expect(tournamentMaps.length).toBe(10);

    // Every single stop in regions.json must resolve to its own unique bespoke top-down battle map.
    const resolvedIds = new Set<string>();
    for (const stop of tournamentRegionsRaw) {
      expect(TOURNAMENT_STOP_BATTLE_MAP_IDS[stop.id]).toBeDefined();
      const resolved = resolveTournamentBattleMap(stop.id);
      expect(resolved.id).toBe(TOURNAMENT_STOP_BATTLE_MAP_IDS[stop.id]);
      resolvedIds.add(resolved.id);
    }
    expect(resolvedIds.size).toBe(10);

    for (const map of SIDE_CAMPAIGN_BATTLE_MAP_LIST) {
      expect(map.gridCols).toBe(18);
      expect(map.gridRows).toBe(24);
      expect(map.scaleFeet).toBe(5);
      expect(map.shortLabel.length).toBeGreaterThan(0);
      expect(map.features.length).toBeGreaterThanOrEqual(4);
      expect(typeof map.src).toBe('string');
      expect(map.src.length).toBeGreaterThan(0);
    }
  });
});
