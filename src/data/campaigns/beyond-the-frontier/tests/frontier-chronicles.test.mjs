import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createFrontierChroniclesState,
  advanceLegendaryWonderStage,
  setTradeRouteStatus,
  resolveCaravanIncident,
  computeActiveTradeRouteYield,
} from '../prototypes/frontierChronicles.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const settlement = readJson('../settlement.json');
const regionalSystems = readJson('../regional-systems.json');
const operationsData = readJson('../frontier-operations.json');
const chroniclesData = readJson('../frontier-chronicles.json');

const BASE_ENVELOPE = {
  saveId: 'save-frontier-chron-1',
  campaignId: 'beyond-the-frontier',
};

test('combined specialist milestones cover 100% (30/30) of Beyond the Frontier specialists with unique IDs', () => {
  const allMilestones = [
    ...operationsData.specialistMilestones,
    ...chroniclesData.additionalSpecialistMilestones,
  ];
  const expectedIds = new Set(settlement.specialists.map((s) => s.id));
  const coveredIds = new Set();

  assert.equal(allMilestones.length, 30);
  for (const ms of allMilestones) {
    assert.ok(expectedIds.has(ms.specialistId), `unknown specialistId ${ms.specialistId}`);
    assert.ok(!coveredIds.has(ms.specialistId), `duplicate milestone for ${ms.specialistId}`);
    coveredIds.add(ms.specialistId);
    assert.ok(ms.experiencedMilestoneId && ms.experiencedVignette.length > 20);
    assert.ok(ms.masterMilestoneId && ms.masterVignette.length > 20);
  }
  assert.equal(coveredIds.size, expectedIds.size);
});

test('legendary wonder chronicles and caravan incidents match all 6 projects and all 6 factions', () => {
  const projectIds = new Set(regionalSystems.legendaryProjects.map((p) => p.id));
  const factionIds = new Set(regionalSystems.factions.map((f) => f.id));

  assert.equal(chroniclesData.legendaryWonderChronicles.length, 6);
  for (const w of chroniclesData.legendaryWonderChronicles) {
    assert.ok(projectIds.has(w.projectId), `unknown legendary project ${w.projectId}`);
    assert.equal(w.stages.length, 3);
    assert.deepEqual(w.stages.map((s) => s.stage), [1, 2, 3]);
    assert.ok(w.legacyPlaque.length > 20);
  }

  assert.equal(chroniclesData.caravanIncidents.length, 6);
  for (const inc of chroniclesData.caravanIncidents) {
    assert.ok(factionIds.has(inc.factionId), `unknown incident faction ${inc.factionId}`);
    assert.equal(inc.choices.length, 3);
  }
});

test('legendary wonder stages progress 1 -> 2 -> 3 idempotently and record closing legacy plaque', () => {
  let state = createFrontierChroniclesState({
    ...BASE_ENVELOPE,
    legendaryProjects: regionalSystems.legendaryProjects,
    tradeRoutes: regionalSystems.tradeRoutes,
  });

  const aqueductDef = chroniclesData.legendaryWonderChronicles.find(
    (w) => w.projectId === 'living-aqueduct'
  );

  for (let s = 1; s <= 3; s += 1) {
    const res = advanceLegendaryWonderStage(state, aqueductDef, {
      ...BASE_ENVELOPE,
      projectId: 'living-aqueduct',
      receiptId: `aq-stage-${s}`,
    });
    assert.equal(res.ok, true);
    assert.equal(res.stageCompleted.stage, s);
    assert.equal(res.wonderCompletedNow, s === 3);
    state = res.state;
  }

  // Idempotent replay of stage 3 does not duplicate legacy plaque
  const replay = advanceLegendaryWonderStage(state, aqueductDef, {
    ...BASE_ENVELOPE,
    projectId: 'living-aqueduct',
    receiptId: 'aq-stage-3',
  });
  assert.equal(replay.idempotent, true);
  assert.equal(replay.state.legacyRecord.length, 1);
  assert.equal(state.wonders['living-aqueduct'].legacyPlaque, aqueductDef.legacyPlaque);

  // Extra stage after completion rejected
  const extra = advanceLegendaryWonderStage(state, aqueductDef, {
    ...BASE_ENVELOPE,
    projectId: 'living-aqueduct',
    receiptId: 'aq-stage-4',
  });
  assert.equal(extra.ok, false);
});

test('caravan incidents disrupt and restore trade route yields accurately', () => {
  let state = createFrontierChroniclesState({
    ...BASE_ENVELOPE,
    legendaryProjects: regionalSystems.legendaryProjects,
    tradeRoutes: regionalSystems.tradeRoutes,
  });

  const firstRoute = regionalSystems.tradeRoutes[0];
  state = setTradeRouteStatus(state, firstRoute.id, { active: true, disrupted: false }, BASE_ENVELOPE).state;
  assert.deepEqual(computeActiveTradeRouteYield(state), firstRoute.weeklyYield);

  const inc = chroniclesData.caravanIncidents.find((i) => i.id === 'ironhold-axle-shortfall');
  const delayed = resolveCaravanIncident(state, inc, 'delay-ore-run', {
    ...BASE_ENVELOPE,
    receiptId: 'inc-1',
    routeId: firstRoute.id,
  });
  assert.equal(delayed.ok, true);
  assert.equal(delayed.routeDisrupted, true);
  state = delayed.state;
  assert.deepEqual(computeActiveTradeRouteYield(state), {});

  // Restoring route resumes weekly yield cleanly
  state = setTradeRouteStatus(state, firstRoute.id, { disrupted: false }, BASE_ENVELOPE).state;
  assert.deepEqual(computeActiveTradeRouteYield(state), firstRoute.weeklyYield);
});
