import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as ledger from '../prototypes/settlementLedger.mjs';

const read = (name) => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const manifest = read('manifest.json');
const settlement = read('settlement.json');
const regions = read('regions.json');
const defenses = read('defenses.json');
const defenseMaps = read('defense-tactical-maps.json');
const disruptions = read('economy-disruptions.json');

const allTierIds = new Set([
  ...settlement.buildingFamilies.flatMap((f) => f.tiers.map((t) => t.id)),
  ...manifest.legendaryProjects,
]);

test('defense-tactical-maps covers all 7 settlement defenses with exact bounds and valid upgrade tiers', () => {
  assert.equal(defenseMaps.defenseMaps.length, defenses.defenses.length);
  const mapById = new Map(defenseMaps.defenseMaps.map((m) => [m.defenseId, m]));

  for (const def of defenses.defenses) {
    const m = mapById.get(def.id);
    assert.ok(m, `Missing tactical map for defense ${def.id}`);
    assert.equal(m.opportunityId, def.opportunityId, `Mismatched opportunityId for ${def.id}`);
    assert.equal(m.level, def.level, `Mismatched level for ${def.id}`);
    assert.equal(`${m.gridWidth}x${m.gridHeight}`, def.mapSeed.grid, `Grid mismatch for ${def.id}`);

    const inBounds = (x, y) => x >= 0 && y >= 0 && x < m.gridWidth && y < m.gridHeight;
    const rectInBounds = (r) =>
      r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= m.gridWidth && r.y + r.h <= m.gridHeight;

    for (const r of m.baselineTerrain) assert.ok(rectInBounds(r), `Out-of-bounds terrain ${r.id} in ${def.id}`);
    for (const ls of m.lightSources) assert.ok(inBounds(ls.x, ls.y), `Out-of-bounds light ${ls.id} in ${def.id}`);
    for (const obj of m.objectives) assert.ok(inBounds(obj.x, obj.y), `Out-of-bounds objective ${obj.id} in ${def.id}`);
    for (const [x, y] of [...m.partyStarts, ...m.attackerEntries, ...m.civilianAnchors, ...m.retreatAnchors]) {
      assert.ok(inBounds(x, y), `Out-of-bounds anchor [${x},${y}] in ${def.id}`);
    }
    assert.equal(new Set(m.partyStarts.map(([x, y]) => `${x},${y}`)).size, m.partyStarts.length);
    assert.ok(m.upgradeDeltas.length >= 2, `Expected at least 2 upgrade deltas for ${def.id}`);

    for (const delta of m.upgradeDeltas) {
      assert.ok(allTierIds.has(delta.requiredTierId), `Unknown tier ${delta.requiredTierId} in ${def.id}`);
      for (const r of delta.terrainChanges ?? []) assert.ok(rectInBounds(r), `Out-of-bounds upgrade rect ${r.id}`);
      for (const [x, y] of delta.alliedAnchors ?? []) assert.ok(inBounds(x, y), `Out-of-bounds allied anchor in ${def.id}`);
    }
  }
});

const WEEK = 604800;
const DAY = 86400;
const tiers = new Map(
  settlement.buildingFamilies.flatMap((f) => f.tiers.map((t) => [t.id, { ...t, requiredCapability: f.requiredCapability }]))
);
const allCaps = settlement.specialists.flatMap((n) => n.capabilities);
const farmYield = regions.sites.find((x) => x.id === 'millbrook-homestead').weeklyYield;
const quarryYield = regions.sites.find((x) => x.id === 'old-kings-quarry').weeklyYield;
const tradeYield = settlement.tradeRouteExamples.find((x) => x.id === 'crosswater-trade').weeklyYield;

for (const sc of disruptions.disruptionScenarios) {
  if (sc.cancellationChecks) {
    test(`economic stress: ${sc.id}`, () => {
      const cfg = sc.cancellationChecks;
      let state = ledger.createSettlementLedger({
        saveId: sc.id,
        campaignId: 'beyond-the-frontier',
        caps: settlement.initialStockCaps,
        stock: settlement.initialStock,
        crews: settlement.initialCrews,
        atSeconds: 0,
      });
      const initialStock = { ...state.stock };

      // 1. Immediate cancellation at elapsed = 0 refunds 100%
      const t1 = tiers.get(cfg.immediateCancelTierId);
      const q1 = ledger.queueSettlementProject(
        state,
        { tierId: t1.id, previousTierId: t1.previousTierId, requiredCapability: t1.requiredCapability, durationSeconds: t1.provisionalDays * DAY, cost: t1.provisionalCost },
        { saveId: sc.id, campaignId: 'beyond-the-frontier', atSeconds: 0, projectId: 'cancel-imm', capabilityIds: allCaps }
      );
      assert.equal(q1.ok, true);
      const c1 = ledger.cancelSettlementProject(q1.state, {
        saveId: sc.id,
        campaignId: 'beyond-the-frontier',
        projectId: 'cancel-imm',
        atSeconds: 0,
      });
      assert.equal(c1.ok, true);
      assert.deepEqual(c1.state.stock, initialStock);
      state = c1.state;

      // 2. Mid-build cancellation after elapsed days forfeits cost and frees crew
      const t2 = tiers.get(cfg.midBuildCancelTierId);
      const q2 = ledger.queueSettlementProject(
        state,
        { tierId: t2.id, previousTierId: t2.previousTierId, requiredCapability: t2.requiredCapability, durationSeconds: t2.provisionalDays * DAY, cost: t2.provisionalCost },
        { saveId: sc.id, campaignId: 'beyond-the-frontier', atSeconds: 0, projectId: 'cancel-mid', capabilityIds: allCaps }
      );
      assert.equal(q2.ok, true);
      const afterTwoDays = ledger.settleSettlementTime(
        q2.state,
        { saveId: sc.id, campaignId: 'beyond-the-frontier', fromSeconds: 0, throughSeconds: cfg.elapsedBeforeCancelDays * DAY },
        { productionPerWeek: {}, upkeepPerWeek: {} }
      );
      assert.equal(afterTwoDays.ok, true);
      const stockBeforeForfeit = { ...afterTwoDays.state.stock };
      const c2 = ledger.cancelSettlementProject(afterTwoDays.state, {
        saveId: sc.id,
        campaignId: 'beyond-the-frontier',
        projectId: 'cancel-mid',
        atSeconds: cfg.elapsedBeforeCancelDays * DAY,
      });
      assert.equal(c2.ok, true);
      assert.deepEqual(c2.state.stock, stockBeforeForfeit, 'Mid-build cancellation must not refund reserved cost');

      // 3. Freed crew can immediately start emergency defenses-1
      const t3 = tiers.get(cfg.replacementTierId);
      const q3 = ledger.queueSettlementProject(
        c2.state,
        { tierId: t3.id, previousTierId: t3.previousTierId, requiredCapability: t3.requiredCapability, durationSeconds: t3.provisionalDays * DAY, cost: t3.provisionalCost },
        { saveId: sc.id, campaignId: 'beyond-the-frontier', atSeconds: cfg.elapsedBeforeCancelDays * DAY, projectId: 'emergency-def', capabilityIds: allCaps }
      );
      assert.equal(q3.ok, true);
    });
    continue;
  }

  test(`economic stress: ${sc.id}`, () => {
    let state = ledger.createSettlementLedger({
      saveId: sc.id,
      campaignId: 'beyond-the-frontier',
      caps: settlement.initialStockCaps,
      stock: settlement.initialStock,
      crews: settlement.initialCrews,
      atSeconds: 0,
    });
    const observedShortfalls = new Set();

    for (let week = 1; week <= 8; week++) {
      const at = (week - 1) * WEEK;
      const projectId = sc.projectsByWeek[String(week)];
      if (projectId) {
        const t = tiers.get(projectId);
        const q = ledger.queueSettlementProject(
          state,
          { tierId: t.id, previousTierId: t.previousTierId, requiredCapability: t.requiredCapability, durationSeconds: t.provisionalDays * DAY, cost: t.provisionalCost },
          { saveId: sc.id, campaignId: 'beyond-the-frontier', atSeconds: at, projectId: `${sc.id}-${week}`, capabilityIds: allCaps }
        );
        assert.equal(q.ok, true, `${sc.id} week ${week} queue failed: ${q.reason}`);
        state = q.state;
      }

      const flow = {};
      const add = (m) => { for (const [k, v] of Object.entries(m)) flow[k] = (flow[k] ?? 0) + v; };
      if (week >= sc.farmReadyWeek && state.completedTierIds.includes('agriculture-1') && !(sc.disruptedWeeks.farm ?? []).includes(week)) add(farmYield);
      if (week >= sc.quarryReadyWeek && !(sc.disruptedWeeks.quarry ?? []).includes(week)) add(quarryYield);
      if (week >= sc.tradeReadyWeek && state.completedTierIds.includes('commerce-1') && !(sc.disruptedWeeks.trade ?? []).includes(week)) add(tradeYield);

      const res = ledger.settleSettlementTime(
        state,
        { saveId: sc.id, campaignId: 'beyond-the-frontier', fromSeconds: at, throughSeconds: at + WEEK },
        { productionPerWeek: flow, upkeepPerWeek: settlement.weeklyUpkeep }
      );
      assert.equal(res.ok, true, `${sc.id} week ${week} settle failed: ${res.reason}`);
      state = res.state;

      for (const [k, v] of Object.entries(state.lastShortfall)) {
        if (v > 0) observedShortfalls.add(k);
      }

      // Apply explicit emergency fallback contract if authored for this week
      for (const ec of sc.emergencyContracts ?? []) {
        if (ec.week === week) {
          const nextStock = { ...state.stock };
          for (const [k, d] of Object.entries(ec.delta)) {
            nextStock[k] = Math.max(0, Math.min(state.caps[k], (nextStock[k] ?? 0) + d));
          }
          state = { ...state, stock: nextStock };
        }
      }

      if (sc.expectedInvariants.neverNegativeStock) {
        for (const [k, v] of Object.entries(state.stock)) {
          assert.ok(v >= 0, `${sc.id} week ${week} negative ${k}: ${v}`);
        }
      }
    }

    for (const reqShort of sc.expectedInvariants.mustExperienceShortfallIn) {
      assert.ok(observedShortfalls.has(reqShort), `${sc.id} expected shortfall in ${reqShort}`);
    }
    if (sc.expectedInvariants.mustExperienceShortfallIn.length === 0) {
      assert.equal(observedShortfalls.size, 0, `${sc.id} expected zero shortfalls, saw ${[...observedShortfalls]}`);
    }
    if (sc.expectedInvariants.minFinalProvisions !== undefined) {
      assert.ok(state.stock.provisions >= sc.expectedInvariants.minFinalProvisions);
    }
    if (sc.expectedInvariants.minFinalTreasury !== undefined) {
      assert.ok(state.stock.treasury >= sc.expectedInvariants.minFinalTreasury);
    }
    if (sc.expectedInvariants.minFinalMaterials !== undefined) {
      assert.ok(state.stock.materials >= sc.expectedInvariants.minFinalMaterials);
    }
  });
}
