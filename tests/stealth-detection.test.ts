import assert from 'node:assert/strict';
import { createBoardSecretChecks } from '../src/lib/rules/integration/boardSecretChecks';
import { detectionFor, hideOutcome, seekOutcome, setDetectionFor } from '../src/lib/rules/combat/stealthDetection';
import type { Combatant } from '../src/types/pf2e';

// Pure outcomes (Player Core Hide and Seek).
assert.equal(hideOutcome('observed', 'success'), 'hidden');
assert.equal(hideOutcome('observed', 'failure'), 'observed');
assert.equal(seekOutcome('undetected', 'success'), 'hidden');
assert.equal(seekOutcome('hidden', 'success'), 'observed');
assert.equal(seekOutcome('undetected', 'criticalSuccess'), 'observed');
assert.equal(seekOutcome('hidden', 'failure'), 'hidden');
// Changing one observer keeps unscoped detection for the others.
const scoped = setDetectionFor([{ name: 'Hidden' }], 'a', 'observed', ['a', 'b']);
assert.equal(detectionFor(scoped, 'a'), 'observed');
assert.equal(detectionFor(scoped, 'b'), 'hidden');

const base = { conditions: [], defeated: false, skills: {}, weapons: [], zFt: 0, size: 'Medium' } as unknown as Combatant;
const rogue = { ...base, id: 'rogue', name: 'Rogue', side: 'pc', x: 0, y: 0, skills: { stealth: 100 }, perception: 5 } as Combatant;
const covered = { ...base, id: 'covered', name: 'Covered', side: 'enemy', x: 3, y: 0, perception: 0 } as Combatant;
const open = { ...base, id: 'open', name: 'Open', side: 'enemy', x: 0, y: 3, perception: 0, skills: { stealth: 0 } } as Combatant;

function run(kind: 'hide' | 'seek', state: Combatant[], active: Combatant, shelter: (a: Combatant, o: Combatant) => boolean) {
  const stealthShelterFrom = (a: Combatant, o: Combatant) => ({ cover: shelter(a, o) ? 2 : 0, concealed: false });
  let combatants = state, spent = 0;
  const logs: string[] = [];
  createBoardSecretChecks({ activeCombatant: active, activeActionsRemaining: 3, recallModalTargetId: null, combatants, tileMap: new Map(),
    setRecallModalTargetId: () => {}, spendActions: (_id, n) => { spent += n; }, setCombatants: (u) => { combatants = u(combatants); },
    showResultBanner: () => {}, pushLog: (e) => { logs.push(e.action); }, pendingHeroReroll: null, selectedTarget: null,
    stealthShelterFrom }).handleSecretCombatCheck(kind);
  return { combatants, spent, logs };
}

// Hide only against observers you have cover or concealment from.
const hid = run('hide', [rogue, covered, open], rogue, (_a, o) => o.id === 'covered');
const after = hid.combatants.find((c) => c.id === 'rogue')!;
assert.equal(hid.spent, 1);
assert.equal(detectionFor(after.conditions, 'covered'), 'hidden');
assert.equal(detectionFor(after.conditions, 'open'), 'observed', 'no cover from this observer: still seen');
const blocked = run('hide', [rogue, covered], rogue, () => false);
assert.equal(blocked.spent, 0, 'Hide without cover or concealment is not attempted');

// Seek changes only the seeker's view.
const seeker = { ...rogue, id: 'seeker', name: 'Seeker', perception: 100, skills: {} } as Combatant;
const lurker = { ...open, conditions: [{ name: 'Hidden' }] } as Combatant;
const ally = { ...rogue, id: 'ally', name: 'Ally' } as Combatant;
const sought = run('seek', [seeker, ally, lurker], seeker, () => true).combatants.find((c) => c.id === 'open')!;
assert.equal(detectionFor(sought.conditions, 'seeker'), 'observed');
assert.equal(detectionFor(sought.conditions, 'ally'), 'hidden');
console.log('Observer-relative Hide and Seek passed');

// Sneak and moving while hidden, through the real movement handler.
import { executeBoardMovement } from '../src/lib/rules/integration/boardMovementActions';
import { sneakOutcome } from '../src/lib/rules/combat/stealthDetection';
assert.equal(sneakOutcome('hidden', 'success', true), 'undetected');
assert.equal(sneakOutcome('undetected', 'failure', true), 'hidden');
assert.equal(sneakOutcome('hidden', 'criticalFailure', true), 'observed');
assert.equal(sneakOutcome('hidden', 'success', false), 'observed');
assert.equal(sneakOutcome('observed', 'success', true), 'observed');

function move(mode: 'sneak' | 'stride' | 'step', mover: Combatant, others: Combatant[], shelterIds: string[]) {
  let combatants = [mover, ...others];
  const logs: string[] = [];
  executeBoardMovement({ activeCombatant: mover, moveMode: mode, canPay: () => true, pushLog: (e) => { logs.push(e.action); }, setMoveMode: () => {},
    reachableCells: new Map([['1,0', { cost: 5, path: ['0,0', '1,0'] }]]), chargeDraft: null, boardStrikeGeometry: () => ({}) as never,
    storedCombatants: combatants, setChargeDraft: () => {}, reloadMoveChoice: null, dispatchBoardTransaction: () => false, pilotSequence: { current: 0 },
    tileMap: new Map(), dispatchGroundMove: () => false, combatants, setCombatants: (u) => { combatants = u(combatants); }, spendActions: () => {},
    applyDamageToCombatant: () => 0, triggerUnitSlide: () => 0, encounterLevel: 1, triggerReactiveStrikes: () => {},
    stealthShelterFrom: (_a, o) => ({ cover: shelterIds.includes(o.id) ? 2 : 0, concealed: false }) }, 1, 0);
  return { actor: combatants.find((c) => c.id === mover.id)!, logs };
}
const sneaker = { ...rogue, conditions: [{ name: 'Hidden' }], speedFt: 25 } as Combatant;
const watcher = { ...covered, id: 'w', perception: 0 } as Combatant, exposed = { ...covered, id: 'x', perception: 0 } as Combatant;
const snuck = move('sneak', sneaker, [watcher, exposed], ['w']);
assert.equal(detectionFor(snuck.actor.conditions, 'w'), 'undetected', 'success behind cover: undetected');
assert.equal(detectionFor(snuck.actor.conditions, 'x'), 'observed', 'no cover at the end: observed');
assert.ok(snuck.logs.includes('Sneak (Secret)'));
assert.equal(detectionFor(move('stride', sneaker, [watcher], ['w']).actor.conditions, 'w'), 'observed', 'Stride reveals you');
assert.equal(detectionFor(move('step', sneaker, [watcher], ['w']).actor.conditions, 'w'), 'hidden', 'Step keeps you hidden');
console.log('Sneak and movement detection passed');
