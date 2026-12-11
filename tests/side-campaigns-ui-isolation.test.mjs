import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildRadarPolygonPoints,
  computeFrontierSitePositions,
  findShortestDarklandsRoute,
  FRONTIER_REGION_ZONES,
  RIVAL_RADAR_PROFILES,
  SEASON_TRAJECTORY_SERIES,
  TOURNAMENT_STOP_COORDS,
  WAYFARER_DISTRICT_PLOTS,
  WORLD_BENEATH_NODE_COORDS,
  WORLD_BENEATH_STRATA_BANDS,
} from '../src/components/sideCampaigns/sideCampaignLayouts.ts';
import {
  INITIAL_CISTERN_STATE,
  isArenaTwistActiveOnRound,
  planFrontierExpedition,
  stepThreeCisterns,
  toggleTournamentSponsor,
} from '../src/components/sideCampaigns/sideCampaignSystems.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

test('main campaign files remain strictly unhooked from side-campaign UI modules', () => {
  const forbiddenPatterns = [
    /SideCampaignsWorkspace/,
    /SideCampaignsStudio/,
    /FrontierAtlasCanvas/,
    /TournamentBroadcastDesk/,
    /WorldBeneathStrataAtlas/,
    /sideCampaignsPreviewMain/,
    /['"]side-campaigns['"]/,
  ];

  const mainFiles = [
    'index.html',
    'src/main.tsx',
    'src/App.tsx',
    'src/components/TopBar.tsx',
    'src/data/campaigns/definitions.ts',
  ];

  for (const rel of mainFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const pat of forbiddenPatterns) {
      assert.equal(
        pat.test(src),
        false,
        `${rel} must not reference side-campaign UI (${pat})`
      );
    }
  }
});

test('Beyond the Frontier layouts & multi-stop expedition planner cover all regions, sites, plots, and roads', () => {
  const regionsData = readJson('src/data/campaigns/beyond-the-frontier/regions.json');
  const settlementData = readJson('src/data/campaigns/beyond-the-frontier/settlement.json');

  const zoneIds = new Set(FRONTIER_REGION_ZONES.map((z) => z.id));
  assert.equal(zoneIds.size, regionsData.regions.length);
  for (const reg of regionsData.regions) {
    assert.ok(zoneIds.has(reg.id), `Missing Frontier territory polygon for ${reg.id}`);
  }

  const positions = computeFrontierSitePositions(regionsData.sites);
  assert.equal(Object.keys(positions).length, regionsData.sites.length);

  const plotIds = new Set(WAYFARER_DISTRICT_PLOTS.map((p) => p.familyId));
  assert.equal(plotIds.size, settlementData.buildingFamilies.length);

  const plan = planFrontierExpedition(['millbrook-homestead', 'old-kings-quarry'], regionsData.edges, true);
  assert.equal(plan.reachable, true);
  assert.ok(plan.totalDays >= 4);
  assert.ok(plan.settlementWeeksElapsed >= 1);
  assert.equal(plan.estimatedRations, plan.totalDays * 4);
});

test("Fightin' 'Round the World layouts, arena cadence, and sponsor mutual exclusivity work cleanly", () => {
  const stops = readJson('src/data/campaigns/fightin-round-the-world/regions.json');
  const rivals = readJson('src/data/campaigns/fightin-round-the-world/rivals.json');
  const dossiers = readJson('src/data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json');

  const stopIds = new Set(TOURNAMENT_STOP_COORDS.map((s) => s.id));
  assert.equal(stopIds.size, stops.length);
  for (const rival of rivals) {
    const profile = RIVAL_RADAR_PROFILES[rival.id];
    assert.ok(profile, `Missing 5-axis radar profile for rival ${rival.id}`);
    assert.equal(buildRadarPolygonPoints(profile, 130, 122, 82).split(' ').length, 5);
  }
  assert.ok(SEASON_TRAJECTORY_SERIES.every((s) => s.points.length === 10));

  assert.equal(isArenaTwistActiveOnRound(1, 2), false);
  assert.equal(isArenaTwistActiveOnRound(2, 2), true);
  assert.equal(isArenaTwistActiveOnRound(3, 3), true);

  // Signing gilded-exchange must automatically drop mutually exclusive peoples-champion-fund
  const afterSign = toggleTournamentSponsor(
    ['ironmark-armories', 'peoples-champion-fund'],
    'gilded-exchange',
    dossiers.sponsorContracts
  );
  assert.deepEqual(afterSign.sort(), ['gilded-exchange', 'ironmark-armories']);
});

test('The World Beneath vertical strata, BFS tether, and Three Cisterns dry-maintenance solution pass', () => {
  const topo = readJson('src/data/campaigns/the-world-beneath/topology.plan.json');
  const strataSet = new Set(WORLD_BENEATH_STRATA_BANDS.map((b) => b.id));

  assert.equal(Object.keys(WORLD_BENEATH_NODE_COORDS).length, topo.regions.length);
  for (const reg of topo.regions) {
    assert.ok(WORLD_BENEATH_NODE_COORDS[reg.id]);
    assert.ok(strataSet.has(reg.darklandsStratum));
  }

  const routeLocked = findShortestDarklandsRoute('iron-roads', new Set(), topo.ordinaryConnections, topo.shortcuts);
  const routeUnlocked = findShortestDarklandsRoute('iron-roads', new Set(['freight-lift']), topo.ordinaryConnections, topo.shortcuts);
  assert.ok(routeLocked.hops >= 2);
  assert.equal(routeUnlocked.hops, 1);

  // Verify the exact dry-maintenance sequence from three-cisterns.plan.json
  const seq = ['return', 'drain', 'drain', 'transfer', 'transfer', 'transfer'];
  const solved = seq.reduce((st, act) => stepThreeCisterns(st, act), INITIAL_CISTERN_STATE);
  assert.equal(solved.upper, 3);
  assert.equal(solved.middle, 3);
  assert.equal(solved.lower, 1);
  assert.equal(solved.sump, 2);
  assert.equal(solved.latched, true);
});
