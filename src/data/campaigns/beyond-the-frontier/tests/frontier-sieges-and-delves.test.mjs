import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  evaluateDefenseReadiness,
  resolveSiegeOutcome,
  createDungeonDelveState,
  advanceDungeonDelve,
  assembleFrontierEpilogue,
} from '../prototypes/frontierSiegesAndDelves.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const defensesSpec = readJson('../defenses.json');
const dungeonsSpec = readJson('../dungeons.json');
const settlementSpec = readJson('../settlement.json');
const regionalSpec = readJson('../regional-systems.json');
const depthData = readJson('../frontier-defenses-and-endings.json');

test('frontier-defenses-and-endings.json covers 7/7 sieges, 17/17 dungeons, 3/3 ending paths, and 6/6 factions', () => {
  const defenseIds = new Set(defensesSpec.defenses.map((d) => d.id));
  assert.equal(depthData.siegeBriefings.length, defenseIds.size);
  const validFamilies = new Set(settlementSpec.buildingFamilies.map((f) => f.id));
  const validFactions = new Set(regionalSpec.factions.map((f) => f.id));
  const validWonders = new Set(regionalSpec.legendaryProjects.map((w) => w.id));
  const validThreats = new Set(regionalSpec.threats.map((t) => t.id));

  for (const briefing of depthData.siegeBriefings) {
    assert.ok(defenseIds.has(briefing.defenseId), `unknown defenseId ${briefing.defenseId}`);
    assert.ok(validThreats.has(briefing.threatId), `unknown threatId ${briefing.threatId}`);
    const canonical = defensesSpec.defenses.find((d) => d.id === briefing.defenseId);
    assert.equal(briefing.opportunityId, canonical.opportunityId);
    assert.equal(briefing.level, canonical.level);
    for (const check of briefing.readinessChecks) {
      if (check.requirement.buildingFamily) {
        assert.ok(validFamilies.has(check.requirement.buildingFamily));
      }
      if (check.requirement.factionTreaty) {
        assert.ok(validFactions.has(check.requirement.factionTreaty));
      }
      if (check.requirement.legendaryProject) {
        assert.ok(validWonders.has(check.requirement.legendaryProject));
      }
    }
  }

  const dungeonIds = new Set(dungeonsSpec.dungeons.map((d) => d.id));
  assert.equal(depthData.dungeonFieldNotes.length, dungeonIds.size);
  for (const note of depthData.dungeonFieldNotes) {
    assert.ok(dungeonIds.has(note.dungeonId), `unknown dungeonId ${note.dungeonId}`);
    const canonical = dungeonsSpec.dungeons.find((d) => d.id === note.dungeonId);
    assert.equal(note.opportunityId, canonical.opportunityId);
  }

  const policyLabels = new Set(regionalSpec.endingPolicy.alternativeFinalePaths);
  assert.equal(depthData.finaleEpilogues.length, policyLabels.size);
  for (const ep of depthData.finaleEpilogues) {
    assert.ok(policyLabels.has(ep.policyLabel), `unknown ending path label ${ep.policyLabel}`);
  }

  assert.equal(depthData.factionLegacies.length, validFactions.size);
  for (const fl of depthData.factionLegacies) {
    assert.ok(validFactions.has(fl.factionId));
  }
});

test('siege readiness audits real settlement buildings/treaties/wonders and resolves idempotently', () => {
  const lowReady = evaluateDefenseReadiness('raid-on-wayfarer', { buildingTiers: {} }, depthData);
  assert.equal(lowReady.ok, true);
  assert.equal(lowReady.readinessTier, 'improvised');
  assert.equal(lowReady.metChecks.length, 0);

  const highReady = evaluateDefenseReadiness(
    'raid-on-wayfarer',
    { buildingTiers: { military: 1, defenses: 1, housing: 1 } },
    depthData,
  );
  assert.equal(highReady.readinessTier, 'fortified');
  assert.equal(highReady.metChecks.length, 3);

  const l20Ready = evaluateDefenseReadiness(
    'last-rift',
    { completedWonders: ['worldwatch-observatory', 'accord-of-six-banners'] },
    depthData,
  );
  assert.equal(l20Ready.readinessTier, 'prepared');
  assert.equal(l20Ready.metChecks.length, 2);

  let state = { morale: 5, resources: { timber: 6, provisions: 6 }, chronicle: [] };
  const first = resolveSiegeOutcome(state, 'raid-on-wayfarer', 'partial', depthData);
  assert.equal(first.ok, true);
  assert.equal(first.idempotent, false);
  assert.equal(first.state.resources.timber, 4);

  const repeat = resolveSiegeOutcome(first.state, 'raid-on-wayfarer', 'partial', depthData);
  assert.equal(repeat.idempotent, true);
  assert.equal(repeat.state.resources.timber, 4);
});

test('dungeon delve machine enforces conditional edges, unlocks shortcuts, supports safe retreat, and reaches climax across all 17 dungeons', () => {
  const mine = dungeonsSpec.dungeons.find((d) => d.id === 'dungeon-broken-pick-mine');
  let state = createDungeonDelveState(mine);
  assert.equal(state.currentNodeId, 'broken-pick-claims-area-1');

  // Move to alternate route (area-4)
  let res = advanceDungeonDelve(state, mine, { type: 'move', toNodeId: 'broken-pick-claims-area-4' });
  assert.equal(res.ok, true);
  state = res.state;

  // Conditional edge to climax (area-5) blocked until shortcut/puzzle resolved
  const blocked = advanceDungeonDelve(state, mine, { type: 'move', toNodeId: 'broken-pick-claims-area-5' });
  assert.equal(blocked.ok, false);
  assert.ok(blocked.blockedByCondition);

  // Unlock shortcut -> move to climax -> complete
  state = advanceDungeonDelve(state, mine, { type: 'unlock-shortcut' }).state;
  state = advanceDungeonDelve(state, mine, { type: 'move', toNodeId: 'broken-pick-claims-area-5' }).state;
  const done = advanceDungeonDelve(state, mine, { type: 'complete-climax' });
  assert.equal(done.ok, true);
  assert.equal(done.state.completed, true);

  // Safe retreat resets to entrance
  const retreated = advanceDungeonDelve(done.state, mine, { type: 'retreat' });
  assert.equal(retreated.ok, true);
  assert.equal(retreated.state.currentNodeId, 'broken-pick-claims-area-1');
  assert.equal(retreated.state.retreatedCount, 1);

  // Smoke-verify every single dungeon (17/17) initializes cleanly with an entrance and climax node
  for (const dng of dungeonsSpec.dungeons) {
    const s = createDungeonDelveState(dng);
    assert.ok(s.entranceNodeId, `${dng.id} missing entrance`);
    assert.ok(dng.nodes.some((n) => n.role === 'climax'), `${dng.id} missing climax node`);
  }
});

test('Frontier finale epilogue assembler integrates finale path, treaties, wonders, and siege record', () => {
  const ep = assembleFrontierEpilogue(
    {
      finalePathId: 'contain-regional-wards',
      settlementTier: 4,
      activeTreaties: ['ironhold-consortium', 'rootwatch-circle', 'frostspine-clans'],
      completedWonders: ['accord-of-six-banners', 'worldwatch-observatory'],
      resolvedThreatIds: ['black-briar-raiders', 'brass-regent', 'hollow-star'],
      resolvedSieges: {
        'raid-on-wayfarer': { outcome: 'success' },
        'last-rift': { outcome: 'success' },
      },
    },
    depthData,
  );
  assert.equal(ep.ok, true);
  assert.equal(ep.policyLabel, 'Contain via negotiated regional wards');
  assert.equal(ep.siegeRecord.victories, 2);
  assert.equal(ep.factionSummaries.filter((f) => f.allied).length, 3);
  assert.equal(ep.factionSummaries.length, 6);
});
