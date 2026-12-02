import assert from 'node:assert/strict';
import { clearOwnGrapple, demoralizeLanguagePenalty, maneuverEligibility, netCircumstance, repositionCells } from '../src/lib/skillManeuvers';
import { computeMAP } from '../src/lib/pf2eRules';
import type { Combatant, ConditionInstance, GridTile, WeaponAttack } from '../src/types/pf2e';

function actor(overrides: Partial<Combatant> = {}): Combatant {
  return { id: 'actor', size: 'Medium', skills: { athletics: 8 }, skillRanks: { athletics: 2 }, weapons: [], conditions: [], feats: [], languages: ['Common'], freeHands: 1, ...overrides } as Combatant;
}
const enemy = actor({ id: 'target', languages: ['Goblin'] });
assert.equal(maneuverEligibility(actor(), enemy, 'trip', 5).error, undefined);
assert.ok(maneuverEligibility(actor({ freeHands: 0 }), enemy, 'trip', 5).error);
assert.ok(maneuverEligibility(actor({ skillRanks: { athletics: 0 } }), enemy, 'disarm', 5).error);
const reach = { reachFt: 10, isRanged: false, traits: ['reach'] } as WeaponAttack;
assert.ok(maneuverEligibility(actor({ weapons: [reach] }), enemy, 'trip', 10).error);
const trip = { ...reach, traits: ['reach', 'trip'] };
assert.equal(maneuverEligibility(actor({ freeHands: 0, weapons: [trip] }), enemy, 'trip', 10).weapon, trip);
const huge = actor({ size: undefined, traits: ['huge'] });
assert.ok(maneuverEligibility(actor(), huge, 'shove', 5).error);
const titan = actor({ feats: [{ name: 'Titan Wrestler' }] as Combatant['feats'] });
assert.equal(maneuverEligibility(titan, huge, 'shove', 5).error, undefined);
const gargantuan = actor({ size: undefined, traits: ['gargantuan'] });
assert.ok(maneuverEligibility(titan, gargantuan, 'shove', 5).error);
assert.equal(maneuverEligibility({ ...titan, skillRanks: { athletics: 8 } }, gargantuan, 'shove', 5).error, undefined);
const holds: ConditionInstance[] = [{ name: 'Grabbed', sourceId: 'actor' }, { name: 'Restrained', sourceId: 'other' }, { name: 'Prone' }];
assert.equal(maneuverEligibility(actor({ freeHands: 0 }), { ...enemy, conditions: holds }, 'grapple', 5).error, undefined);
assert.deepEqual(clearOwnGrapple(holds, 'actor'), holds.slice(1));
assert.equal(demoralizeLanguagePenalty(actor(), enemy), -4);
assert.equal(demoralizeLanguagePenalty(actor(), { ...enemy, languages: [] }), -4);
assert.equal(demoralizeLanguagePenalty(actor(), { ...enemy, languages: undefined }), 0);
const glare = actor({ feats: [{ name: 'Intimidating Glare' }] as Combatant['feats'] });
assert.equal(demoralizeLanguagePenalty(glare, enemy), 0);
assert.equal(demoralizeLanguagePenalty(glare, { ...enemy, conditions: [{ name: 'Blinded' }] }), -4);
assert.equal(netCircumstance(2, 3, -4, -1), -1);
assert.equal(computeMAP(1, ['agile']), -4);
assert.equal(computeMAP(2, ['agile']), -8);
assert.equal(computeMAP(2, ['trip']), -10);
const mover = actor({ x: 2, y: 2, zFt: 0 });
const movingTarget = actor({ id: 'target', x: 3, y: 2, zFt: 0 });
assert.equal(maneuverEligibility(actor({ skillRanks: { athletics: 0 } }), enemy, 'reposition', 5).error, undefined);
const tiles = new Map<string, GridTile>([
  ['3,3', { x: 3, y: 3, terrain: 'wall' } as GridTile],
  ['2,1', { x: 2, y: 1, terrain: 'hazard' } as GridTile],
]);
const cells = repositionCells(mover, movingTarget, 5, 5, 6, 6, tiles, [mover, movingTarget]);
assert.ok(cells.has('3,1'));
assert.ok(!cells.has('3,3'));
assert.ok(!cells.has('2,1'));
assert.ok(!cells.has('2,2'));
assert.ok(!cells.has('4,2'));
assert.ok(!cells.has('3,2'));
console.log('Skill maneuver regressions passed');
