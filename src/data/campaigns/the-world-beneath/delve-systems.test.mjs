import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createThreeCisternsState,
  applyThreeCisternsAction,
  createProcessionState,
  applyProcessionAction,
  createFreightExchangeState,
  applyFreightExchangeAction,
  createDarklandsCampaignState,
  resolveFactionDilemma,
  getUnlockedFactionServices,
  recordWayfinderClue,
} from './delveSystems.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const cisternsSpec = readJson('./three-cisterns.plan.json');
const buriedPuzzlesSpec = readJson('./buried-kingdom-puzzles.plan.json');
const factionsSpec = readJson('./factions.plan.json');
const narrativeSpec = readJson('./narrative.plan.json');
const delveContent = readJson('./delve-encounters-and-rumors.plan.json');

const BASE_ENVELOPE = {
  saveId: 'save-beneath-1',
  campaignId: 'the-world-beneath',
};

test('Three Cisterns machine reproduces both authored solutions, rejects illegal moves, latches permanently, and grants XP once', () => {
  const start = createThreeCisternsState(cisternsSpec);
  const bad = applyThreeCisternsAction(start, cisternsSpec, 'spill');
  assert.equal(bad.ok, false);
  assert.deepEqual(bad.state, start);

  const dryEx = cisternsSpec.examples.find((e) => e.label === 'Dry maintenance');
  let state = createThreeCisternsState(cisternsSpec);
  let totalXp = 0;
  let lastRes = null;
  for (const act of dryEx.actions) {
    lastRes = applyThreeCisternsAction(state, cisternsSpec, act);
    assert.equal(lastRes.ok, true, `failed action ${act}: ${lastRes.reason}`);
    state = lastRes.state;
    if (lastRes.rewardReceipt) totalXp += lastRes.rewardReceipt.xp;
  }
  assert.equal(state.upper, dryEx.expected.upper);
  assert.equal(state.middle, dryEx.expected.middle);
  assert.equal(state.lower, dryEx.expected.lower);
  assert.equal(state.sump, dryEx.expected.sump);
  assert.equal(state.latched, true);
  assert.equal(lastRes.traversal.maintenanceTunnelFlooded, false);
  assert.equal(lastRes.traversal.preferredDrySolution, true);
  assert.equal(totalXp, 80);

  const after = applyThreeCisternsAction(state, cisternsSpec, 'drain');
  assert.equal(after.ok, true);
  assert.equal(after.state.latched, true);
  assert.equal(after.rewardReceipt, null);
  assert.equal(after.traversal.maintenanceTunnelFlooded, true);

  const floodEx = cisternsSpec.examples.find((e) => e.label === 'Flooded maintenance');
  let fState = createThreeCisternsState(cisternsSpec);
  let fLast = null;
  for (const act of floodEx.actions) {
    fLast = applyThreeCisternsAction(fState, cisternsSpec, act);
    assert.equal(fLast.ok, true);
    fState = fLast.state;
  }
  assert.equal(fState.upper, floodEx.expected.upper);
  assert.equal(fState.middle, floodEx.expected.middle);
  assert.equal(fState.lower, floodEx.expected.lower);
  assert.equal(fState.sump, floodEx.expected.sump);
  assert.equal(fState.latched, true);
  assert.equal(fLast.traversal.maintenanceTunnelFlooded, true);
  assert.equal(fLast.traversal.preferredDrySolution, false);
});

test('Procession of Kings reports exact inscription violations, triggers ward at most once, and authenticates permanently', () => {
  const procSpec = buriedPuzzlesSpec.puzzles.find((p) => p.id === 'ossuary.puzzle.procession');
  let state = createProcessionState(procSpec);

  const wrong1 = applyProcessionAction(state, procSpec, { type: 'submit' });
  assert.equal(wrong1.ok, true);
  assert.equal(wrong1.authenticated, false);
  assert.equal(wrong1.wardActivatedNow, true);
  assert.match(wrong1.violation, /Regent/);
  state = wrong1.state;

  const wrong2 = applyProcessionAction(state, procSpec, { type: 'submit' });
  assert.equal(wrong2.wardActivatedNow, false);

  const swapped = applyProcessionAction(state, procSpec, { type: 'swap', slotA: 1, slotB: 2 });
  assert.equal(swapped.ok, true);
  state = swapped.state;

  const solved = applyProcessionAction(state, procSpec, { type: 'submit' });
  assert.equal(solved.authenticated, true);
  assert.equal(solved.rewardReceipt.xp, 80);
  state = solved.state;

  const repeat = applyProcessionAction(state, procSpec, { type: 'submit' });
  assert.equal(repeat.rewardReceipt, null);
});

test('Iron Exchange Freight & Lift executes authored 8-step solution, respects occupied track, and grants dual idempotent XP', () => {
  const freightSpec = buriedPuzzlesSpec.puzzles.find((p) => p.id === 'iron-roads.puzzle.freight-exchange');
  let state = createFreightExchangeState(freightSpec);

  const blocked = applyFreightExchangeAction(state, freightSpec, 'move-cart', { trackOccupied: true });
  assert.equal(blocked.ok, false);
  assert.match(blocked.reason, /occupied/);

  const receipts = [];
  for (const act of freightSpec.example) {
    const res = applyFreightExchangeAction(state, freightSpec, act);
    assert.equal(res.ok, true, `action ${act} failed: ${res.reason}`);
    state = res.state;
    if (res.rewardReceipt) receipts.push(res.rewardReceipt);
  }

  assert.equal(state.repaired, true);
  assert.equal(state.station, true);
  assert.equal(state.delivered, true);
  assert.equal(state.lift, true);
  assert.equal(state.parts, 0);
  assert.deepEqual(
    receipts.map((r) => r.xp),
    [30, 80]
  );
});

test('Darklands 8-faction dilemmas, service tiers, and Wayfinder clue chains cross-reference authored specs cleanly', () => {
  const factionIds = new Set(factionsSpec.factions.map((f) => f.id));
  const secretIds = new Set(narrativeSpec.secrets.map((s) => s.id));

  assert.equal(delveContent.dilemmas.length, 6);
  for (const d of delveContent.dilemmas) {
    assert.equal(d.choices.length, 3);
    for (const c of d.choices) {
      for (const fid of Object.keys(c.factionDeltas)) {
        assert.ok(factionIds.has(fid), `unknown faction ${fid} in dilemma ${d.id}`);
      }
    }
  }

  assert.equal(delveContent.havenRumorBoards.length, 3);
  for (const h of delveContent.havenRumorBoards) {
    for (const r of h.rumors) {
      assert.ok(secretIds.has(r.secretId), `unknown secret ${r.secretId} on board ${h.havenId}`);
    }
  }

  assert.equal(delveContent.factionServiceTiers.length, factionsSpec.factions.length);

  let state = createDarklandsCampaignState({
    ...BASE_ENVELOPE,
    factionsSpec,
    narrativeSpec,
  });

  const washer = delveContent.dilemmas.find((d) => d.id === 'unfiltered-ore-washer');
  const fastSluice = resolveFactionDilemma(state, washer, 'approve-fast-sluice', {
    ...BASE_ENVELOPE,
    receiptId: 'dilemma-washer-1',
  });
  assert.equal(fastSluice.ok, true);
  state = fastSluice.state;
  assert.equal(state.factions['iron-compact'].standing, 1);
  assert.equal(state.factions['iron-compact'].label, 'cordial');
  assert.equal(state.factions['mycelial-concord'].standing, -1);
  assert.equal(state.factions['mycelial-concord'].label, 'wary');
  assert.ok(state.worldFlags.includes('iron-roads.runoff-dispute'));

  const dup = resolveFactionDilemma(state, washer, 'approve-fast-sluice', {
    ...BASE_ENVELOPE,
    receiptId: 'dilemma-washer-1',
  });
  assert.equal(dup.idempotent, true);

  const services = getUnlockedFactionServices(state, delveContent.factionServiceTiers);
  const compactServices = services.find((s) => s.factionId === 'iron-compact');
  const concordServices = services.find((s) => s.factionId === 'mycelial-concord');
  assert.equal(compactServices.services.length, 1);
  assert.equal(concordServices.services.length, 0);

  const sealSecret = narrativeSpec.secrets.find((s) => s.id === 'original-seal');
  for (let i = 0; i < 3; i += 1) {
    const res = recordWayfinderClue(state, narrativeSpec, {
      ...BASE_ENVELOPE,
      secretId: 'original-seal',
      evidenceText: sealSecret.evidence[i],
    });
    assert.equal(res.ok, true);
    state = res.state;
    if (i < 2) assert.equal(res.breakthroughNow, false);
    if (i === 2) {
      assert.equal(res.breakthroughNow, true);
      assert.equal(res.payoffUnlocked, sealSecret.payoff);
    }
  }
  assert.equal(state.secrets['original-seal'].insightLevel, 'breakthrough');
});
