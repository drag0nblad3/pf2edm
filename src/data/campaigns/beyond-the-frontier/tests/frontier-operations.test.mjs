import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createFrontierOperationsState,
  activateThreat,
  suppressThreat,
  resolveThreat,
  assignSpecialistMission,
  resolveDueMissions,
  promoteSpecialistCareer,
  updateFactionStanding,
  ratifyFactionTreaty,
  resolveSeasonalEvent,
  advanceFrontierWeek,
} from '../prototypes/frontierOperations.mjs';

const WEEK = 604800;
const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const settlement = readJson('../settlement.json');
const regions = readJson('../regions.json');
const regionalSystems = readJson('../regional-systems.json');
const operationsData = readJson('../frontier-operations.json');

const BASE_ENVELOPE = {
  saveId: 'save-frontier-1',
  campaignId: 'beyond-the-frontier',
};

function makeInitialState() {
  return createFrontierOperationsState({
    ...BASE_ENVELOPE,
    atSeconds: 0,
    threatDefinitions: regionalSystems.threats,
    factionDefinitions: regionalSystems.factions,
    recruitedSpecialists: settlement.specialists.slice(0, 12).map((s) => ({
      id: s.id,
      name: s.name,
      capabilities: s.capabilities,
      rank: 'established',
    })),
  });
}

test('frontier-operations.json cross-references real settlement, region, and faction IDs', () => {
  const siteIds = new Set(regions.sites.map((s) => s.id));
  const threatIds = new Set(regionalSystems.threats.map((t) => t.id));
  const specialistById = new Map(settlement.specialists.map((s) => [s.id, s]));
  const capabilities = new Set(settlement.specialists.flatMap((s) => s.capabilities));
  const factionById = new Map(regionalSystems.factions.map((f) => [f.id, f]));

  assert.equal(operationsData.delegatedMissions.length, 12);
  for (const m of operationsData.delegatedMissions) {
    assert.ok(siteIds.has(m.siteId), `unknown mission siteId ${m.siteId}`);
    assert.ok(capabilities.has(m.requiredCapability), `unknown capability ${m.requiredCapability}`);
    if (m.targetThreatId) {
      assert.ok(threatIds.has(m.targetThreatId), `unknown targetThreatId ${m.targetThreatId}`);
    }
    for (const deg of ['critical-failure', 'failure', 'success', 'critical-success']) {
      assert.ok(m.outcomes[deg]?.summary, `missing ${deg} outcome for ${m.id}`);
    }
  }

  assert.equal(operationsData.seasonalEvents.length, 8);
  const seasonCounts = {};
  for (const ev of operationsData.seasonalEvents) {
    seasonCounts[ev.season] = (seasonCounts[ev.season] ?? 0) + 1;
    assert.equal(ev.choices.length, 3);
    for (const c of ev.choices) {
      for (const fid of Object.keys(c.factionStandingDelta ?? {})) {
        assert.ok(factionById.has(fid), `unknown faction ${fid} in event ${ev.id}`);
      }
    }
  }
  assert.deepEqual(seasonCounts, { spring: 2, summer: 2, autumn: 2, winter: 2 });

  for (const ms of operationsData.specialistMilestones) {
    assert.ok(specialistById.has(ms.specialistId), `unknown specialist ${ms.specialistId}`);
  }

  assert.equal(operationsData.treatyCharters.length, regionalSystems.factions.length);
  for (const charter of operationsData.treatyCharters) {
    const faction = factionById.get(charter.factionId);
    assert.ok(faction, `unknown treaty faction ${charter.factionId}`);
    assert.equal(charter.agreementId, faction.agreementId);
  }
});

test('threat pressure clocks enforce max-3 active cap, suppression, pressure-6 hold, and queued promotion', () => {
  let state = makeInitialState();

  const threatOrder = ['black-briar-raiders', 'greenveil-blight', 'drowned-court', 'ironridge-below'];
  for (let i = 0; i < threatOrder.length; i += 1) {
    const res = activateThreat(state, threatOrder[i], {
      ...BASE_ENVELOPE,
      atSeconds: state.currentSeconds,
    });
    assert.equal(res.ok, true);
    assert.equal(res.queued, i === 3);
    state = res.state;
  }
  assert.equal(state.threats['ironridge-below'].status, 'queued');
  assert.equal(state.threats['black-briar-raiders'].pressure, 1);

  const sup = suppressThreat(state, 'black-briar-raiders', {
    ...BASE_ENVELOPE,
    atSeconds: state.currentSeconds,
    durationWeeks: 2,
    method: 'shield-wall-patrol',
  });
  assert.equal(sup.ok, true);
  state = sup.state;

  const adv = advanceFrontierWeek(state, {
    ...BASE_ENVELOPE,
    fromSeconds: 0,
    throughSeconds: 6 * WEEK,
  });
  assert.equal(adv.ok, true);
  assert.equal(adv.weeksAdvanced, 6);
  state = adv.state;

  assert.equal(state.threats['black-briar-raiders'].pressure, 5);
  assert.equal(state.threats['greenveil-blight'].pressure, 6);
  assert.equal(state.threats['drowned-court'].pressure, 6);
  assert.equal(state.calendar.season, 'summer');
  assert.equal(state.calendar.weekOfSeason, 3);

  const resolved = resolveThreat(state, 'black-briar-raiders', {
    ...BASE_ENVELOPE,
    atSeconds: state.currentSeconds,
    resolutionChoice: 'Negotiate restitution and disband',
    receiptId: 'resolve-briar-1',
  });
  assert.equal(resolved.ok, true);
  assert.equal(resolved.promotedThreatId, 'ironridge-below');
  state = resolved.state;
  assert.equal(state.threats['black-briar-raiders'].status, 'resolved');
  assert.equal(state.threats['ironridge-below'].status, 'active');
  assert.equal(state.threats['ironridge-below'].pressure, 1);

  const dup = resolveThreat(state, 'black-briar-raiders', {
    ...BASE_ENVELOPE,
    atSeconds: state.currentSeconds,
    resolutionChoice: 'Negotiate restitution and disband',
    receiptId: 'resolve-briar-1',
  });
  assert.equal(dup.ok, true);
  assert.equal(dup.idempotent, true);
});

test('delegated specialist missions prevent double-booking, check capability/rank, suppress threats, and support career promotion', () => {
  let state = makeInitialState();
  const missionCatalog = Object.fromEntries(operationsData.delegatedMissions.map((m) => [m.id, m]));
  state = activateThreat(state, 'black-briar-raiders', {
    ...BASE_ENVELOPE,
    atSeconds: 0,
  }).state;

  const wrongCap = assignSpecialistMission(state, missionCatalog['patrol-caravan-crossing'], {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    specialistId: 'mara-flint',
    missionInstanceId: 'm-1',
  });
  assert.equal(wrongCap.ok, false);
  assert.match(wrongCap.reason, /capability/);

  const assigned = assignSpecialistMission(state, missionCatalog['patrol-caravan-crossing'], {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    specialistId: 'garran-holt',
    missionInstanceId: 'm-1',
  });
  assert.equal(assigned.ok, true);
  state = assigned.state;

  const doubleBook = assignSpecialistMission(state, missionCatalog['patrol-caravan-crossing'], {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    specialistId: 'garran-holt',
    missionInstanceId: 'm-2',
  });
  assert.equal(doubleBook.ok, false);
  assert.match(doubleBook.reason, /already assigned/);

  const tooJunior = assignSpecialistMission(state, missionCatalog['alchemical-pitch-distillation'], {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    specialistId: 'sable-venn',
    missionInstanceId: 'm-alc-1',
  });
  assert.equal(tooJunior.ok, false);
  assert.match(tooJunior.reason, /rank/);

  const adv = advanceFrontierWeek(state, {
    ...BASE_ENVELOPE,
    fromSeconds: 0,
    throughSeconds: WEEK,
  });
  assert.deepEqual(adv.dueMissionIds, ['m-1']);
  state = adv.state;

  const res = resolveDueMissions(state, missionCatalog, {
    ...BASE_ENVELOPE,
    atSeconds: state.currentSeconds,
    degreesByInstanceId: { 'm-1': 'critical-success' },
  });
  assert.equal(res.ok, true);
  assert.equal(res.resolved.length, 1);
  assert.equal(res.resolved[0].suppressedThreatId, 'black-briar-raiders');
  state = res.state;
  assert.equal(state.specialists['garran-holt'].assignedMissionId, null);
  assert.equal(state.specialists['garran-holt'].missionsCompleted, 1);
  assert.equal(state.threats['black-briar-raiders'].suppressedWeeks, 2);

  const promoted = promoteSpecialistCareer(state, 'sable-venn', {
    ...BASE_ENVELOPE,
    atSeconds: state.currentSeconds,
    verifiedMilestoneId: 'sable-alembic-tier2',
  });
  assert.equal(promoted.ok, true);
  assert.equal(promoted.newRank, 'experienced');
  state = promoted.state;

  const nowAllowed = assignSpecialistMission(state, missionCatalog['alchemical-pitch-distillation'], {
    ...BASE_ENVELOPE,
    atSeconds: state.currentSeconds,
    specialistId: 'sable-venn',
    missionInstanceId: 'm-alc-2',
  });
  assert.equal(nowAllowed.ok, true);
});

test('faction treaties require friendly standing and seasonal events enforce season + idempotence', () => {
  let state = makeInitialState();

  const blocked = ratifyFactionTreaty(state, 'crosswater-free-company', {
    ...BASE_ENVELOPE,
    atSeconds: 0,
  });
  assert.equal(blocked.ok, false);

  const summerEvent = operationsData.seasonalEvents.find((e) => e.id === 'ironhold-assay-fair');
  const wrongSeason = resolveSeasonalEvent(state, summerEvent, 'co-audit-mines', {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    receiptId: 'ev-summer-1',
  });
  assert.equal(wrongSeason.ok, false);

  const springEvent = operationsData.seasonalEvents.find((e) => e.id === 'sellen-spring-thaw');
  const resolvedSpring = resolveSeasonalEvent(state, springEvent, 'salvage-timber', {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    receiptId: 'ev-spring-1',
  });
  assert.equal(resolvedSpring.ok, true);
  assert.deepEqual(resolvedSpring.yieldDelta, { materials: 3, provisions: -1 });
  state = resolvedSpring.state;
  assert.equal(state.factions['crosswater-free-company'].standing, 'friendly');

  const replay = resolveSeasonalEvent(state, springEvent, 'salvage-timber', {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    receiptId: 'ev-spring-1',
  });
  assert.equal(replay.idempotent, true);
  assert.equal(replay.state.factions['crosswater-free-company'].standing, 'friendly');

  const ratified = ratifyFactionTreaty(state, 'crosswater-free-company', {
    ...BASE_ENVELOPE,
    atSeconds: 0,
  });
  assert.equal(ratified.ok, true);
  assert.equal(ratified.agreementId, 'free-passage');

  const capBlocked = updateFactionStanding(ratified.state, 'crosswater-free-company', 1, {
    ...BASE_ENVELOPE,
    atSeconds: 0,
    receiptId: 'dip-extra-1',
    enforceWeeklyCap: true,
  });
  assert.equal(capBlocked.ok, false);
});
