import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createLivingLabyrinthState,
  applyLivingLabyrinthAction,
  createRunoffStationState,
  applyRunoffStationAction,
  createCounterweightState,
  applyCounterweightAction,
  createBrokenEngineState,
  applyBrokenEngineAction,
  createFinalAlignmentState,
  applyFinalAlignmentAction,
} from './deepPuzzles.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const deepPuzzlesSpec = readJson('./deep-frontier-puzzles.plan.json');
const lostPuzzlesSpec = readJson('./lost-domains-puzzles.plan.json');
const truthPuzzlesSpec = readJson('./truth-beneath-puzzles.plan.json');
const factionsSpec = readJson('./factions.plan.json');
const narrativeSpec = readJson('./narrative.plan.json');
const relicsContent = readJson('./darklands-relics-and-chronicles.plan.json');

test('Living Labyrinth executes authored example sequence, diagnoses wrong cultivation settings, and grants XP once', () => {
  const spec = deepPuzzlesSpec.puzzles.find((p) => p.id === 'sporewild.puzzle.living-labyrinth');
  let state = createLivingLabyrinthState(spec);

  // Premature grow reports diagnostic symptoms without opening bridge
  const early = applyLivingLabyrinthAction(state, spec, 'grow');
  assert.equal(early.grown, false);
  assert.ok(early.symptoms.length >= 3);

  // Execute exact authored example
  let xp = 0;
  for (const act of spec.example) {
    const res = applyLivingLabyrinthAction(state, spec, act);
    assert.equal(res.ok, true);
    state = res.state;
    if (res.rewardReceipt) xp += res.rewardReceipt.xp;
  }
  assert.equal(state.bridge, true);
  assert.equal(xp, 80);

  // Re-growing is idempotent (no duplicate XP)
  const again = applyLivingLabyrinthAction(state, spec, 'grow');
  assert.equal(again.rewardReceipt, null);
});

test('Sporewild Runoff Station distinguishes isolated vs clean-treated resolution and prevents repeat XP', () => {
  const spec = deepPuzzlesSpec.puzzles.find((p) => p.id === 'sporewild.puzzle.runoff-station');
  let state = createRunoffStationState(spec);

  // Unfiltered basin fails inspection
  const dirty = applyRunoffStationAction(state, spec, 'inspect');
  assert.equal(dirty.verified, false);

  // Install filter + switch to settling -> satisfies BOTH Iron Compact and Mycelial Concord
  state = applyRunoffStationAction(state, spec, 'filter').state;
  state = applyRunoffStationAction(state, spec, 'route').state;
  const clean = applyRunoffStationAction(state, spec, 'inspect');
  assert.equal(clean.verified, true);
  assert.equal(clean.satisfiesBothFactions, true);
  assert.equal(clean.rewardReceipt.xp, 80);
  state = clean.state;

  // Switching back to dirty and re-fixing does not duplicate XP
  state = applyRunoffStationAction(state, spec, 'route').state;
  assert.equal(state.verified, false);
  state = applyRunoffStationAction(state, spec, 'route').state;
  const second = applyRunoffStationAction(state, spec, 'inspect');
  assert.equal(second.verified, true);
  assert.equal(second.rewardReceipt, null);
});

test('Inverted Keep Counterweight enforces neutral latches, bridge-before-shaft ordering, and dual 80 XP rewards', () => {
  const spec = lostPuzzlesSpec.puzzles.find((p) => p.id === 'inverted-keep.puzzle.counterweight');
  let state = createCounterweightState(spec);

  // Cannot move ballast in neutral
  assert.equal(applyCounterweightAction(state, spec, 'release-a').ok, false);

  // Forward field (1): move A 0->1; Reverse field (2): move B 2->1; Neutral (0): lock-bridge
  state = applyCounterweightAction(state, spec, 'orient').state; // mode 1
  state = applyCounterweightAction(state, spec, 'release-a').state; // [1,2]
  state = applyCounterweightAction(state, spec, 'orient').state; // mode 2
  state = applyCounterweightAction(state, spec, 'release-b').state; // [1,1]
  // Latching under active field rejected
  assert.equal(applyCounterweightAction(state, spec, 'lock-bridge').ok, false);

  state = applyCounterweightAction(state, spec, 'orient').state; // mode 0
  const bridgeRes = applyCounterweightAction(state, spec, 'lock-bridge');
  assert.equal(bridgeRes.ok, true);
  assert.equal(bridgeRes.rewardReceipt.xp, 80);
  state = bridgeRes.state;

  // Move A 1->2 (forward), B 1->0 (reverse), neutral -> lock-shaft
  state = applyCounterweightAction(state, spec, 'orient').state; // mode 1
  state = applyCounterweightAction(state, spec, 'release-a').state; // [2,1]
  state = applyCounterweightAction(state, spec, 'orient').state; // mode 2
  state = applyCounterweightAction(state, spec, 'release-b').state; // [2,0]
  state = applyCounterweightAction(state, spec, 'orient').state; // mode 0
  const shaftRes = applyCounterweightAction(state, spec, 'lock-shaft');
  assert.equal(shaftRes.ok, true);
  assert.equal(shaftRes.rewardReceipt.xp, 80);
  assert.equal(shaftRes.state.shaft, true);
});

test('Engineworks Broken Engine enforces 5/7 capacity limits and records seal diagnostics + transit receipts', () => {
  const spec = lostPuzzlesSpec.puzzles.find((p) => p.id === 'engineworks.puzzle.broken-engine');
  let state = createBrokenEngineState(spec);

  // Without spare (cap 5): seal(3) + cooling(2) = 5 ok, rail(+2=7) rejected!
  state = applyBrokenEngineAction(state, 'toggle-seal').state;
  state = applyBrokenEngineAction(state, 'toggle-cooling').state;
  const overload = applyBrokenEngineAction(state, 'toggle-rail');
  assert.equal(overload.ok, false);
  assert.match(overload.reason, /exceeds engine capacity/);

  // Diagnose seal succeeds with seal + cooling
  state = applyBrokenEngineAction(state, 'diagnose-seal').state;
  assert.equal(state.diagnosed, true);

  // Install spare (cap 7) -> rail now turns on simultaneously and commissions transit!
  state = applyBrokenEngineAction(state, 'install-spare').state;
  const railOn = applyBrokenEngineAction(state, 'toggle-rail');
  assert.equal(railOn.ok, true);
  assert.equal(railOn.power.used, 7);
  state = applyBrokenEngineAction(railOn.state, 'commission-transit').state;
  assert.equal(state.transit, true);
});

test('Heart Final Alignment verifies both dry-runs (2,1,2,0 and 0,2,0,2) and requires explicit confirmation to commit', () => {
  const spec = truthPuzzlesSpec.puzzles.find((p) => p.id === 'heart.puzzle.final-alignment');
  let state = createFinalAlignmentState(spec);

  // Set 2,1,2,0 for restoration test
  for (const t of ['containment', 'containment', 'distribution', 'cooling', 'cooling']) {
    state = applyFinalAlignmentAction(state, { type: t }).state;
  }
  const restTest = applyFinalAlignmentAction(state, { type: 'test-restoration' });
  assert.equal(restTest.ok, true);
  state = restTest.state;
  assert.equal(state.verifiedTestMask, 1);

  // Reset and set 0,2,0,2 for severance test; durable mask preserves bit 1!
  state = applyFinalAlignmentAction(state, { type: 'reset' }).state;
  for (const t of ['distribution', 'distribution', 'isolation', 'isolation']) {
    state = applyFinalAlignmentAction(state, { type: t }).state;
  }
  const sevTest = applyFinalAlignmentAction(state, { type: 'test-severance' });
  assert.equal(sevTest.ok, true);
  state = sevTest.state;
  assert.equal(state.verifiedTestMask, 3);

  // Commit without explicit confirmation rejected
  const noConfirm = applyFinalAlignmentAction(state, {
    type: 'commit',
    ending: 'severance',
    explicitPlayerConfirmation: false,
  });
  assert.equal(noConfirm.ok, false);

  // Explicit confirmation commits severance cleanly
  const committed = applyFinalAlignmentAction(state, {
    type: 'commit',
    ending: 'severance',
    explicitPlayerConfirmation: true,
  });
  assert.equal(committed.ok, true);
  assert.equal(committed.committedEnding, 'severance');
});

test('darklands-relics-and-chronicles.plan.json cross-references real secrets, endings, and faction IDs', () => {
  const secretIds = new Set(narrativeSpec.secrets.map((s) => s.id));
  const endingIds = new Set(narrativeSpec.endings.map((e) => e.id));
  const factionIds = new Set(factionsSpec.factions.map((f) => f.id));

  assert.equal(relicsContent.echoRelics.length, 12);
  for (const r of relicsContent.echoRelics) {
    assert.ok(secretIds.has(r.secretId), `unknown secret ${r.secretId} on relic ${r.id}`);
    assert.ok(['Nar-Voth', 'Sekamina', 'Orv'].includes(r.stratum));
  }

  assert.equal(relicsContent.endingEpilogues.length, 4);
  for (const ep of relicsContent.endingEpilogues) {
    assert.ok(endingIds.has(ep.endingId), `unknown ending ${ep.endingId}`);
    for (const fid of Object.keys(ep.factionAftermaths)) {
      assert.ok(factionIds.has(fid), `unknown aftermath faction ${fid}`);
    }
  }
});
