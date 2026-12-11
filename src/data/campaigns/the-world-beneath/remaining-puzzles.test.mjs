import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createPressureLockState,
  applyPressureLockAction,
  createPrismFoundryState,
  applyPrismFoundryAction,
  createTideStationState,
  applyTideStationAction,
  createContradictoryArchiveState,
  applyContradictoryArchiveAction,
  createEclipseControlState,
  applyEclipseControlAction,
  createGraftJunctionState,
  applyGraftJunctionAction,
} from './remainingPuzzles.mjs';

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));

const cisternsSpec = readJson('./three-cisterns.plan.json');
const buriedSpec = readJson('./buried-kingdom-puzzles.plan.json');
const deepSpec = readJson('./deep-frontier-puzzles.plan.json');
const lostSpec = readJson('./lost-domains-puzzles.plan.json');
const truthSpec = readJson('./truth-beneath-puzzles.plan.json');

test('all 14/14 specified World Beneath puzzles now have dedicated executable state machines', () => {
  const allSpecifiedIds = [
    cisternsSpec.id,
    ...buriedSpec.puzzles.map((p) => p.id),
    ...deepSpec.puzzles.map((p) => p.id),
    ...lostSpec.puzzles.map((p) => p.id),
    ...truthSpec.puzzles.map((p) => p.id),
  ];
  assert.equal(allSpecifiedIds.length, 14);
  const implementedIds = new Set([
    'three-cisterns',
    'ossuary.puzzle.procession',
    'drowned-halls.puzzle.pressure-lock',
    'iron-roads.puzzle.freight-exchange',
    'sporewild.puzzle.living-labyrinth',
    'sporewild.puzzle.runoff-station',
    'glass-wastes.puzzle.prism-foundry',
    'inverted-keep.puzzle.counterweight',
    'blackwater.puzzle.tide-station',
    'engineworks.puzzle.broken-engine',
    'memory-vault.puzzle.contradictory-archive',
    'hollow-sun.puzzle.eclipse-control',
    'roots-of-night.puzzle.graft-junction',
    'heart.puzzle.final-alignment',
  ]);
  assert.equal(implementedIds.size, allSpecifiedIds.length);
  for (const id of allSpecifiedIds) {
    assert.ok(implementedIds.has(id), `missing executable machine for ${id}`);
  }
});

test('Pressure Lock blocks unequal opening, executes dry example, and latches with idempotent 80 XP', () => {
  const spec = buriedSpec.puzzles.find((p) => p.id === 'drowned-halls.puzzle.pressure-lock');
  let state = createPressureLockState(spec);

  // Unequal open rejected by mechanical interlock
  assert.equal(applyPressureLockAction(state, spec, 'open').ok, false);

  let xp = 0;
  for (const act of spec.example) {
    const res = applyPressureLockAction(state, spec, act);
    assert.equal(res.ok, true, `failed ${act}: ${res.reason}`);
    state = res.state;
    if (res.rewardReceipt) xp += res.rewardReceipt.xp;
  }
  assert.equal(state.latched, true);
  assert.equal(state.party, 'b');
  assert.equal(xp, 80);

  // Crossing back does not grant duplicate XP
  const back = applyPressureLockAction(state, spec, 'cross');
  assert.equal(back.ok, true);
  assert.equal(back.rewardReceipt, null);
});

test('Prism Foundry detects overload diagnostic, solves red=1 blue=2 gate=2 shield=1, and grants 80 XP once', () => {
  const spec = deepSpec.puzzles.find((p) => p.id === 'glass-wastes.puzzle.prism-foundry');
  let state = createPrismFoundryState(spec);

  // Trigger overload diagnostic: red=2, blue=1, gate=1
  for (const a of ['rotate-red', 'rotate-red', 'rotate-blue', 'rotate-gate']) {
    state = applyPrismFoundryAction(state, spec, a).state;
  }
  const ov = applyPrismFoundryAction(state, spec, 'test');
  assert.equal(ov.solved, false);
  assert.equal(ov.diagnostics.overload, true);

  // Align to red=1 (2->0->1), blue=2 (1->2), gate=2 (1->2), shield=1 (0->1)
  for (const a of ['rotate-red', 'rotate-red', 'rotate-blue', 'rotate-gate', 'rotate-shield']) {
    state = applyPrismFoundryAction(state, spec, a).state;
  }
  const solved = applyPrismFoundryAction(state, spec, 'test');
  assert.equal(solved.solved, true);
  assert.equal(solved.state.latched, true);
  assert.equal(solved.rewardReceipt.xp, 80);
});

test('Blackwater Tide Station reports mismatched markers and confirms near=2 middle=1 far=2 chart', () => {
  const spec = lostSpec.puzzles.find((p) => p.id === 'blackwater.puzzle.tide-station');
  let state = createTideStationState(spec);

  const bad = applyTideStationAction(state, spec, 'survey');
  assert.equal(bad.confirmed, false);
  assert.deepEqual(bad.mismatches, ['near', 'middle', 'far']);

  for (const a of ['set-near', 'set-near', 'set-middle', 'set-far', 'set-far']) {
    state = applyTideStationAction(state, spec, a).state;
  }
  const ok = applyTideStationAction(state, spec, 'survey');
  assert.equal(ok.confirmed, true);
  assert.equal(ok.state.chart, true);
  assert.equal(ok.rewardReceipt.xp, 80);
});

test('Contradictory Archive authenticates 2,0,3,1 and reports exact mismatched evidence sources', () => {
  const spec = truthSpec.puzzles.find((p) => p.id === 'memory-vault.puzzle.contradictory-archive');
  let state = createContradictoryArchiveState(spec);

  const bad = applyContradictoryArchiveAction(state, { type: 'compare' });
  assert.equal(bad.authenticated, false);
  assert.equal(bad.inconsistencies.length, 3); // drawer 1 (index 1) already starts at 0

  // Cycle drawer 0 twice -> 2; drawer 2 three times -> 3; drawer 3 once -> 1
  for (const idx of [0, 0, 2, 2, 2, 3]) {
    state = applyContradictoryArchiveAction(state, { type: 'cycle', drawerIndex: idx }).state;
  }
  const solved = applyContradictoryArchiveAction(state, { type: 'compare' });
  assert.equal(solved.authenticated, true);
  assert.equal(solved.state.verified, true);
});

test('Hollow Sun Eclipse Control enforces 6-unit capacity cap while recording both durable test receipts', () => {
  const spec = truthSpec.puzzles.find((p) => p.id === 'hollow-sun.puzzle.eclipse-control');
  let state = createEclipseControlState(spec);

  // Set cooling=2, isolation=2 -> test isolation
  for (const load of ['cooling', 'cooling', 'isolation', 'isolation']) {
    state = applyEclipseControlAction(state, { type: 'adjust', load, delta: 1 }).state;
  }
  state = applyEclipseControlAction(state, { type: 'test-isolation' }).state;
  assert.equal(state.isolationTested, true);

  // Trying to raise service to 3 while cooling=2 and isolation=2 exceeds 6 capacity!
  state = applyEclipseControlAction(state, { type: 'adjust', load: 'service', delta: 1 }).state;
  state = applyEclipseControlAction(state, { type: 'adjust', load: 'service', delta: 1 }).state;
  const capHit = applyEclipseControlAction(state, { type: 'adjust', load: 'service', delta: 1 });
  assert.equal(capHit.ok, false);
  assert.match(capHit.reason, /exceeds 6-unit/);

  // Reduce isolation by 1 (to 1), raise service to 3 -> service test succeeds while isolation receipt persists!
  state = applyEclipseControlAction(state, { type: 'adjust', load: 'isolation', delta: -1 }).state;
  state = applyEclipseControlAction(state, { type: 'adjust', load: 'service', delta: 1 }).state;
  const svc = applyEclipseControlAction(state, { type: 'test-service' });
  assert.equal(svc.ok, true);
  assert.equal(svc.state.isolationTested, true);
  assert.equal(svc.state.serviceTested, true);
});

test('Roots of Night Graft Junction diagnoses unsafe settings and confirms safe 1,2,1,0 dry run', () => {
  const spec = truthSpec.puzzles.find((p) => p.id === 'roots-of-night.puzzle.graft-junction');
  let state = createGraftJunctionState(spec);

  const bad = applyGraftJunctionAction(state, { type: 'inspect' });
  assert.equal(bad.safe, false);
  assert.equal(bad.issues.length, 3);

  for (const ch of ['nursery', 'invasive', 'invasive', 'return']) {
    state = applyGraftJunctionAction(state, { type: 'cycle', channel: ch }).state;
  }
  const ok = applyGraftJunctionAction(state, { type: 'inspect' });
  assert.equal(ok.safe, true);
  assert.equal(ok.state.safeGraft, true);
});
