import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createCrossFloorPuzzleState,
  evaluateCrossFloorPuzzle,
  setCrossFloorNodeState,
  getCrossFloorPuzzleSummary,
} from './crossFloorPuzzles.mjs';
import {
  loadMegadungeonInventory,
  simulateMegadungeonRoute,
  rateEncounterForPartyLevel,
  computeExclusiveBranchLocks,
} from './megadungeonXpAudit.mjs';
import {
  createDarklandsExpeditionState,
  recordDarklandsEvent,
  findShortestDarklandsRoute,
} from './darklandsNavigator.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

test('22-floor megadungeon enforces mutually exclusive branch locks and Discovery-First static XP majority', () => {
  const inv = loadMegadungeonInventory();

  assert.equal(inv.duplicateIds.length, 0, `Duplicate expansion IDs: ${inv.duplicateIds.join(', ')}`);
  assert.equal(
    inv.unresolvedExclusiveIds.length,
    0,
    `Unresolved branch exclusivity IDs: ${inv.unresolvedExclusiveIds.join(', ')}`
  );
  assert.equal(inv.totals.regions, 22);
  assert.equal(inv.totals.ordinaryConnections, 47);
  assert.equal(inv.totals.shortcuts, 14);
  assert.equal(inv.totals.surfaceAccess, 7);
  assert.equal(inv.totals.crossFloorPuzzles, 6);
  assert.equal(inv.totals.exclusiveDecisionGroups, 12);

  assert.ok(inv.totals.locations >= 480, `Expected >=480 POIs, got ${inv.totals.locations}`);
  assert.ok(inv.totals.encounters >= 300 && inv.totals.encounters <= 330);
  assert.ok(inv.totals.hazards >= 165 && inv.totals.hazards <= 190);
  assert.ok(inv.totals.accomplishments >= 285);

  // Single-run XP must strictly exclude locked-out rival branches (< raw catalog XP)
  assert.ok(
    inv.totals.totalEffectiveXp < inv.totals.rawCatalogEffectiveXp,
    'Single-run XP ceiling must be strictly lower than naive raw catalog XP'
  );
  assert.ok(
    inv.totals.lockedOutXpDefaultRun >= 1400,
    `Expected >=1400 locked-out XP per playthrough, got ${inv.totals.lockedOutXpDefaultRun}`
  );
  assert.ok(inv.totals.lockedOutSitesDefaultRun >= 25);

  // Every playthrough preset maintains >=50% static quest/puzzle/discovery share
  for (const [key, budget] of Object.entries(inv.presetBudgets)) {
    assert.ok(budget.staticPct >= 50, `${key} static share ${budget.staticPct}% < 50%`);
    assert.ok(budget.combatPct <= 46, `${key} combat share ${budget.combatPct}% > 46%`);
    assert.ok(budget.lockedTotalXp >= 1400, `${key} locked XP ${budget.lockedTotalXp} < 1400`);
  }

  // Flipping a single decision locks out the rival branch and unlocks the chosen branch
  const truceLocks = computeExclusiveBranchLocks(inv.exclusivity, { 'gateworks-toll-post': 'truce' });
  const stormLocks = computeExclusiveBranchLocks(inv.exclusivity, { 'gateworks-toll-post': 'storm' });
  assert.ok(truceLocks.lockedOutIds.has('first-descent.enc.toll-crew'));
  assert.ok(!truceLocks.lockedOutIds.has('first-descent.accomplishment.toll-truce'));
  assert.ok(stormLocks.lockedOutIds.has('first-descent.accomplishment.toll-truce'));
  assert.ok(!stormLocks.lockedOutIds.has('first-descent.enc.toll-crew'));

  const validRegions = new Set(inv.topology.regions.map((r) => r.id));
  for (const r of inv.topology.regions) {
    const stats = inv.regionSummary[r.id];
    assert.ok(stats.locations >= 14);
    assert.ok(stats.encounters >= 9);
    assert.ok(stats.hazards >= 5);
    assert.ok(stats.accomplishments >= 10);
  }
  for (const c of inv.topology.ordinaryConnections) {
    assert.ok(validRegions.has(c.from) && validRegions.has(c.to));
  }
});

test('all 4 mutually exclusive campaign presets respect locked-out XP, stall 55% rushes, and cap Lv 20 at 65%-75%', () => {
  const inv = loadMegadungeonInventory();

  // Every leveling band 1-19 has >1,000 single-branch XP after subtracting locked-out branches
  for (let lvl = 1; lvl <= 19; lvl += 1) {
    assert.ok(
      inv.combinedXpByLevel[lvl] >= 1050,
      `Level ${lvl} single-branch XP (${inv.combinedXpByLevel[lvl]}) is starved (<1050)`
    );
  }

  for (const preset of Object.keys(inv.presetBudgets)) {
    const rush = simulateMegadungeonRoute(inv, { completionRatio: 0.55, label: 'Rush (55%)', preset });
    const selective = simulateMegadungeonRoute(inv, { completionRatio: 0.65, label: 'Selective (65%)', preset });
    const thorough = simulateMegadungeonRoute(inv, { completionRatio: 0.75, label: 'Thorough (75%)', preset });
    const full = simulateMegadungeonRoute(inv, { completionRatio: 1.0, label: 'Full (100%)', preset });

    assert.ok(rush.endLevel < 20, `${preset} 55% rush should stall before Lv 20, got Lv ${rush.endLevel}`);
    assert.equal(selective.endLevel, 20, `${preset} 65% selective stalled at Lv ${selective.endLevel}`);
    assert.ok(
      selective.headroomAboveLv20 >= 250 && selective.headroomAboveLv20 <= 1200,
      `${preset} 65% headroom should be tight, got ${selective.headroomAboveLv20}`
    );
    assert.equal(thorough.endLevel, 20);
    assert.ok(thorough.headroomAboveLv20 >= 1200 && thorough.headroomAboveLv20 <= 2400);
    assert.ok(thorough.lockedOutXp >= 1400);
    assert.ok(thorough.staticXpEarned > thorough.combatXpEarned);
    assert.equal(full.endLevel, 20);
    assert.ok(full.finalXp > thorough.finalXp);
  }
});

test('dynamic PF2e difficulty forecaster scales threat by party level and respects telegraphed, scoutable, and hidden-ambush intel', () => {
  const inv = loadMegadungeonInventory();
  assert.ok(inv.intelBreakdown.telegraphed >= 60);
  assert.ok(inv.intelBreakdown.scoutable >= 150);
  assert.ok(inv.intelBreakdown.hiddenAmbush >= 15);

  // Telegraphed Lv 22 Titan boss: Overwhelming at Party Lv 16 -> Moderate at Party Lv 20
  const titan = inv.encounters.find((e) => e.id === 'heart.enc.07');
  assert.ok(titan);
  const titanAt16 = rateEncounterForPartyLevel(titan, 16, { scouted: false });
  const titanAt20 = rateEncounterForPartyLevel(titan, 20, { scouted: false });
  assert.equal(titanAt16.precision, 'exact');
  assert.equal(titanAt16.threatTier, 'Overwhelming');
  assert.equal(titanAt16.displayLabel, 'Overwhelming (Deadly)');
  assert.equal(titanAt20.threatTier, 'Moderate');
  assert.equal(titanAt20.rewardXp, 44);

  // Outleveled early encounter (>4 levels below party) rates Outleveled with 0 XP
  const earlyFight = inv.encounters.find((e) => e.id === 'sq-e01');
  assert.ok(earlyFight);
  const earlyAt10 = rateEncounterForPartyLevel(earlyFight, 10, { scouted: true });
  assert.equal(earlyAt10.threatTier, 'Outleveled');
  assert.equal(earlyAt10.rewardXp, 0);

  // Hidden ambush stays Unknown until scouted, then reveals exact rating
  const ambush = inv.encounters.find((e) => e.id === 'sb-e08');
  assert.ok(ambush);
  const ambushBlind = rateEncounterForPartyLevel(ambush, 6, { scouted: false });
  const ambushScouted = rateEncounterForPartyLevel(ambush, 6, { scouted: true });
  assert.equal(ambushBlind.revealed, false);
  assert.equal(ambushBlind.precision, 'unknown');
  assert.equal(ambushBlind.displayLabel, 'Unknown (Hidden Ambush)');
  assert.equal(ambushScouted.revealed, true);
  assert.equal(ambushScouted.precision, 'exact');
  assert.equal(ambushScouted.threatTier, 'Moderate');

  // Scoutable chamber shows estimated range unscouted, exact once scouted
  const scoutable = inv.encounters.find((e) => e.intelVisibility === 'scoutable');
  assert.ok(scoutable);
  const est = rateEncounterForPartyLevel(scoutable, scoutable.intendedLevel, { scouted: false });
  const exact = rateEncounterForPartyLevel(scoutable, scoutable.intendedLevel, { scouted: true });
  assert.equal(est.precision, 'range');
  assert.ok(est.displayLabel.includes('(Est.)'));
  assert.equal(exact.precision, 'exact');
});

test('all 6 cross-floor puzzles execute multi-floor state transitions, diagnostics, 1,000 static XP, and topology shortcuts', () => {
  const spec = readJson('./cross-floor-puzzles.plan.json');
  const topology = readJson('./topology.plan.json');
  const navData = readJson('./darklands-npcs-and-navigation.plan.json');

  let state = createCrossFloorPuzzleState(spec);
  let navState = createDarklandsExpeditionState(navData);

  const bad = setCrossFloorNodeState(state, spec, 'aqueduct-cascade', 'sq-valve', 'exploded');
  assert.equal(bad.ok, false);

  const step1 = setCrossFloorNodeState(state, spec, 'aqueduct-cascade', 'sq-valve', 'open');
  assert.equal(step1.ok, true);
  assert.equal(step1.newlySolved, false);
  assert.equal(step1.xpGranted, 0);
  assert.equal(step1.diagnostic.alignedCount, 1);
  assert.equal(step1.diagnostic.mismatches.length, 3);
  state = step1.state;

  let expectedXp = 0;
  for (const pz of spec.puzzles) {
    expectedXp += pz.rewardXp;
    for (const node of pz.nodes) {
      const res = setCrossFloorNodeState(state, spec, pz.id, node.nodeId, node.targetState);
      assert.equal(res.ok, true);
      state = res.state;
      if (res.newlySolved) {
        navState = recordDarklandsEvent(navState, pz.eventId, navData).state;
      }
    }
    const diag = evaluateCrossFloorPuzzle(state, spec, pz.id);
    assert.equal(diag.solved, true);
    assert.equal(diag.mismatches.length, 0);

    const repeat = setCrossFloorNodeState(state, spec, pz.id, pz.nodes[0].nodeId, pz.nodes[0].targetState);
    assert.equal(repeat.xpGranted, 0);
    assert.equal(repeat.newlySolved, false);
  }

  const summary = getCrossFloorPuzzleSummary(state, spec);
  assert.equal(summary.solvedCount, 6);
  assert.equal(summary.totalXpAwarded, expectedXp);
  assert.equal(summary.totalXpAwarded, 1000);

  assert.ok(navState.unlockedShortcuts.includes('belfry-chute'));
  assert.ok(navState.unlockedShortcuts.includes('quarry-spur-rail'));
  assert.ok(navState.unlockedShortcuts.includes('magnetic-gondola'));
  assert.ok(navState.unlockedShortcuts.includes('seal-ring-tram'));
  assert.ok(navState.openSurfaceExits.includes('quarry-ventilator'));
  assert.ok(navState.openSurfaceExits.includes('belfry-sinkhole'));

  const chuteRoute = findShortestDarklandsRoute(navState, topology, 'sunken-belfry', 'caligni-warrens');
  assert.equal(chuteRoute.ok, true);
  assert.equal(chuteRoute.hops, 1);
  assert.deepEqual(chuteRoute.usedShortcuts, ['belfry-chute']);
});
