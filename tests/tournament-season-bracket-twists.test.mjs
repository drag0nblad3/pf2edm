import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createWorldTourStandingsState,
  simulateRegionalStopStandings,
  getRankedStandings,
  getVenueArenaTwist,
} from '../src/lib/campaigns/tournament/seasonBracketAndTwists.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const regionsSpec = readJson('../src/data/campaigns/fightin-round-the-world/regions.json');
const rivalsSpec = readJson('../src/data/campaigns/fightin-round-the-world/rivals.json');
const dossiersSpec = readJson('../src/data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json');
const dramaData = readJson('../src/data/campaigns/fightin-round-the-world/season-bracket-drama-twists.json');

test('season-bracket-drama-twists validates 10/10 venue twists and 12 paddock drama items against real regions, rivals, and sponsors', () => {
  const regionIds = new Set(regionsSpec.map((r) => r.id));
  const rivalIds = new Set(rivalsSpec.map((r) => r.id));
  const sponsorIds = new Set(dossiersSpec.sponsorContracts.map((s) => s.sponsorId));

  assert.equal(dramaData.venueArenaTwists.length, regionIds.size);
  for (const twist of dramaData.venueArenaTwists) {
    assert.ok(regionIds.has(twist.regionId), `unknown twist region ${twist.regionId}`);
    assert.ok(twist.cadenceRounds >= 2);
  }

  assert.equal(dramaData.paddockDrama.length, 12);
  for (const d of dramaData.paddockDrama) {
    assert.ok(regionIds.has(d.regionId), `unknown drama region ${d.regionId}`);
    assert.ok(sponsorIds.has(d.sponsorId), `unknown drama sponsor ${d.sponsorId}`);
    assert.ok(rivalIds.has(d.featuredWinnerId), `unknown winner ${d.featuredWinnerId}`);
    for (const rid of d.involvedRivalIds) {
      assert.ok(rivalIds.has(rid), `unknown involved rival ${rid}`);
    }
  }
});

test('10-stop season bracket runs deterministically across all stops, applies paddock drama, and ranks Grand Championship seedings', () => {
  let state = createWorldTourStandingsState(rivalsSpec, 'Starstone Challengers');

  const placements = [
    'runner-up',
    'champion',
    'semifinalist',
    'champion',
    'runner-up',
    'champion',
    'champion',
    'runner-up',
    'champion',
    'champion',
  ];

  regionsSpec.forEach((region, idx) => {
    const res = simulateRegionalStopStandings(state, region, placements[idx], dramaData);
    assert.equal(res.ok, true);
    assert.equal(res.idempotent, false);
    state = res.state;
  });

  // Repeat of an already completed region is strictly idempotent
  const repeat = simulateRegionalStopStandings(state, regionsSpec[0], 'champion', dramaData);
  assert.equal(repeat.idempotent, true);
  assert.equal(repeat.state.completedRegionIds.length, 10);
  assert.equal(repeat.state.dramaFeed.length, 12);

  const standings = getRankedStandings(state);
  assert.equal(standings.length, 13);
  assert.equal(standings[0].teamId, 'player');
  assert.equal(standings[0].regionalTitles, 6);
  assert.ok(standings.some((t) => !t.isPlayer && t.points > 0), 'off-screen rivals must earn tour points');
});

test('venue signature arena twists alternate cleanly on their PF2e round cadence', () => {
  const r1 = getVenueArenaTwist('free-captains-cup', 1, dramaData);
  const r2 = getVenueArenaTwist('free-captains-cup', 2, dramaData);
  assert.equal(r1.ok, true);
  assert.equal(r1.shiftActive, false);
  assert.equal(r2.shiftActive, true);
  assert.equal(r2.twistName, 'Rising Harbor Swell');
});
