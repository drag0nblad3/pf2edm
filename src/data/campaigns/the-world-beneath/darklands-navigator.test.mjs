import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createDarklandsExpeditionState,
  recordDarklandsEvent,
  findShortestDarklandsRoute,
  findNearestSurfaceExit,
  resolveNpcFavor,
  checkEchoRelicResonance,
} from './darklandsNavigator.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const topologySpec = readJson('./topology.plan.json');
const f1 = readJson('./factions.plan.json');
const f2 = readJson('./deep-frontier-factions.plan.json');
const f3 = readJson('./lost-domains-factions.plan.json');
const relicsData = readJson('./darklands-relics-and-chronicles.plan.json');
const navData = readJson('./darklands-npcs-and-navigation.plan.json');

test('darklands-npcs-and-navigation covers 10/10 shortcuts, 5/5 surface exits, and all 21/21 named Darklands NPCs', () => {
  const regionIds = new Set(topologySpec.regions.map((r) => r.id));
  const shortcutIds = new Set(topologySpec.shortcuts.map((s) => s.id));
  const surfaceIds = new Set(topologySpec.surfaceAccess.map((s) => s.id));

  assert.equal(navData.shortcutTriggers.length, shortcutIds.size);
  for (const s of navData.shortcutTriggers) {
    assert.ok(shortcutIds.has(s.shortcutId), `unknown shortcutId ${s.shortcutId}`);
  }

  assert.equal(navData.surfaceAccessTriggers.length, surfaceIds.size);
  for (const a of navData.surfaceAccessTriggers) {
    assert.ok(surfaceIds.has(a.accessId), `unknown surfaceAccess ${a.accessId}`);
  }

  const allAuthoredNpcIds = new Set([
    ...f1.npcs.map((n) => n.id),
    ...f2.npcDrafts.map((n) => n.id),
    ...f3.npcDrafts.map((n) => n.id),
  ]);
  assert.equal(allAuthoredNpcIds.size, 21);
  assert.equal(navData.npcFavors.length, allAuthoredNpcIds.size);

  const validFactions = new Set([...f1.factions.map((f) => f.id), 'neutral', 'independent']);
  for (const favor of navData.npcFavors) {
    assert.ok(allAuthoredNpcIds.has(favor.npcId), `unknown npcId ${favor.npcId}`);
    assert.ok(regionIds.has(favor.regionId), `unknown regionId ${favor.regionId}`);
    assert.ok(validFactions.has(favor.factionId), `unknown factionId ${favor.factionId}`);
  }

  assert.equal(navData.deepWaystationBoards.length, 4);
  for (const board of navData.deepWaystationBoards) {
    assert.ok(regionIds.has(board.regionId), `unknown waystation region ${board.regionId}`);
  }
});

test('unlocking Darklands shortcuts measurably shortens deep routes and opens closer surface extractions', () => {
  let state = createDarklandsExpeditionState(topologySpec && navData);

  // Baseline route from gateworks to hollow-sun without shortcuts
  const baseRoute = findShortestDarklandsRoute(state, topologySpec, 'gateworks', 'hollow-sun');
  assert.equal(baseRoute.ok, true);
  assert.equal(baseRoute.usedShortcuts.length, 0);

  // Unlock freight-lift, transit-network, and custodian-passage
  state = recordDarklandsEvent(state, 'iron-roads.puzzle.freight-exchange', navData).state;
  state = recordDarklandsEvent(state, 'transit-current-state', navData).state;
  const cust = recordDarklandsEvent(state, 'custodian-authorization', navData);
  assert.deepEqual(cust.newlyUnlockedShortcuts, ['custodian-passage']);
  state = cust.state;

  const fastRoute = findShortestDarklandsRoute(state, topologySpec, 'gateworks', 'hollow-sun');
  assert.equal(fastRoute.ok, true);
  assert.equal(fastRoute.hops, 3);
  assert.ok(fastRoute.hops < baseRoute.hops, 'shortcuts must shorten deep route');
  assert.deepEqual(fastRoute.usedShortcuts, ['freight-lift', 'transit-network', 'custodian-passage']);

  // Surface extraction from blackwater before vs after sinkhole-exit unlocks
  const beforeExit = findNearestSurfaceExit(state, topologySpec, 'blackwater');
  assert.equal(beforeExit.accessId, 'expedition-gate');
  assert.ok(beforeExit.hops > 0);

  const sink = recordDarklandsEvent(state, 'sinkhole-exit', navData);
  assert.deepEqual(sink.newlyOpenedExits, ['sinkhole-port']);
  const afterExit = findNearestSurfaceExit(sink.state, topologySpec, 'blackwater');
  assert.equal(afterExit.accessId, 'sinkhole-port');
  assert.equal(afterExit.hops, 0);
});

test('21-NPC favor engine enforces event and faction standing gates, resolves idempotently, and Echo-Relics resonate by topology', () => {
  let state = createDarklandsExpeditionState(navData);

  // Blocked without required event
  const blockedEvent = resolveNpcFavor(state, 'custodian-serat', { keepers: 2 }, navData);
  assert.equal(blockedEvent.ok, false);

  // Unlock event, still blocked on low standing
  state = recordDarklandsEvent(state, 'seal-diagnostics', navData).state;
  const blockedStanding = resolveNpcFavor(state, 'custodian-serat', { keepers: 0 }, navData);
  assert.equal(blockedStanding.ok, false);

  // Succeeds once both event and standing are met, then idempotent on repeat
  const resolved = resolveNpcFavor(state, 'custodian-serat', { keepers: 1 }, navData);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.idempotent, false);
  assert.equal(resolved.favorTitle, 'Custodian Transit Token');

  const repeat = resolveNpcFavor(resolved.state, 'custodian-serat', { keepers: 1 }, navData);
  assert.equal(repeat.ok, true);
  assert.equal(repeat.idempotent, true);
  assert.equal(repeat.state.completedNpcFavors.length, 1);

  // Echo-Relic resonance detects strong resonance in home region and faint resonance in adjacent region
  const strong = checkEchoRelicResonance(['relic-lockkeepers-gauge'], 'waterways', relicsData, topologySpec);
  assert.equal(strong.resonances.length, 1);
  assert.equal(strong.resonances[0].intensity, 'strong');

  const faint = checkEchoRelicResonance(['relic-lockkeepers-gauge'], 'gateworks', relicsData, topologySpec);
  assert.equal(faint.resonances.length, 1);
  assert.equal(faint.resonances[0].intensity, 'faint');
});
