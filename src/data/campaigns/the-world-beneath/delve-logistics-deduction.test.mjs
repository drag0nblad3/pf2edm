import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createDelveLogisticsState,
  applyWorldRipple,
  travelDarklandsSegment,
  resupplyAtWaystation,
  evaluateWayfinderDeduction,
} from './delveLogisticsAndDeduction.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const topologySpec = readJson('./topology.plan.json');
const narrativeSpec = readJson('./narrative.plan.json');
const endingsSpec = readJson('./truth-beneath-endings.plan.json');
const relicsData = readJson('./darklands-relics-and-chronicles.plan.json');
const navData = readJson('./darklands-npcs-and-navigation.plan.json');
const logisticsData = readJson('./delve-logistics-ripples-deduction.plan.json');

test('delve-logistics-ripples-deduction covers 16/16 regions, 8/8 secrets, 5/5 endings, and real relics/NPCs', () => {
  const regionIds = new Set(topologySpec.regions.map((r) => r.id));
  const secretIds = new Set(narrativeSpec.secrets.map((s) => s.id));
  const endingIds = new Set(endingsSpec.endings.map((e) => e.id));
  const relicIds = new Set(relicsData.echoRelics.map((r) => r.id));
  const npcIds = new Set(navData.npcFavors.map((n) => n.npcId));

  assert.equal(logisticsData.regionLogistics.length, regionIds.size);
  for (const r of logisticsData.regionLogistics) {
    assert.ok(regionIds.has(r.regionId), `unknown region ${r.regionId}`);
  }

  for (const rip of logisticsData.crossLayerRipples) {
    for (const rid of rip.affectedRegions) {
      assert.ok(regionIds.has(rid), `unknown ripple region ${rid}`);
    }
  }

  assert.equal(logisticsData.secretSynthesis.length, secretIds.size);
  for (const s of logisticsData.secretSynthesis) {
    assert.ok(secretIds.has(s.secretId), `unknown secret ${s.secretId}`);
    for (const rId of s.relicIds) assert.ok(relicIds.has(rId), `unknown relic ${rId}`);
    for (const nId of s.npcFavorIds) assert.ok(npcIds.has(nId), `unknown npc ${nId}`);
  }

  assert.equal(logisticsData.endingInsights.length, endingIds.size);
  for (const e of logisticsData.endingInsights) {
    assert.ok(endingIds.has(e.endingId), `unknown ending ${e.endingId}`);
    for (const sId of e.illuminatedBySecrets) assert.ok(secretIds.has(sId));
  }
});

test('delve logistics reduces supply drain via cross-layer ripples and shortcuts, and enforces waystation resupply', () => {
  let state = createDelveLogisticsState({ rations: 10, lightHours: 16 });

  // Travel to engineworks normally (2 rations, 4 light)
  const raw = travelDarklandsSegment(state, 'engineworks', false, logisticsData);
  assert.equal(raw.rationCost, 2);
  assert.equal(raw.lightCost, 4);

  // Cannot resupply in engineworks (no waystation)
  assert.equal(resupplyAtWaystation(raw.state, logisticsData).ok, false);

  // Activate Engineworks ripple + travel via shortcut -> cuts rations to 1 and light to 2
  const rip = applyWorldRipple(state, 'engineworks.puzzle.broken-engine', logisticsData);
  assert.equal(rip.ok, true);
  assert.equal(rip.idempotent, false);
  const repeatRip = applyWorldRipple(rip.state, 'engineworks.puzzle.broken-engine', logisticsData);
  assert.equal(repeatRip.idempotent, true);

  const smooth = travelDarklandsSegment(rip.state, 'engineworks', true, logisticsData);
  assert.equal(smooth.rationCost, 1);
  assert.equal(smooth.lightCost, 2);

  // Travel to inverted-keep (has waystation) and resupply
  const atKeep = travelDarklandsSegment(smooth.state, 'inverted-keep', false, logisticsData);
  const rested = resupplyAtWaystation(atKeep.state, logisticsData);
  assert.equal(rested.ok, true);
  assert.equal(rested.state.rations, 12);
  assert.equal(rested.state.lightHours, 20);
  assert.equal(rested.state.campStrain, 0);
});

test('Wayfinder deduction synthesizes secrets from combined relics, NPC favors, and puzzle events to illuminate endings', () => {
  const result = evaluateWayfinderDeduction(
    ['relic-spore-amber-lens', 'relic-lockkeepers-gauge', 'relic-glass-star-plate'],
    ['speaker-of-threads', 'jorek-slate', 'keeper-ash'],
    ['hollow-sun.puzzle.eclipse-control'],
    logisticsData,
  );

  const solvedIds = result.synthesizedSecrets.map((s) => s.secretId);
  assert.ok(solvedIds.includes('original-seal'));
  assert.ok(solvedIds.includes('ninth-station'));
  assert.ok(solvedIds.includes('false-constellation'));

  const restoration = result.endingReadiness.find((e) => e.endingId === 'restoration');
  assert.equal(restoration.fullyIlluminated, true);
  assert.ok(restoration.insight);
});
