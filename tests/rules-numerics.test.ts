import assert from 'node:assert/strict';
import { stackModifiers, proficiencyBonus, resolveDC } from '../src/lib/rules/resolution/modifiers';
import { resolveCheck, resolveFlatCheck, multipleAttackPenalty } from '../src/lib/rules/resolution/checks';
import { rollWeaponDamage, basicSaveMultiplier, scaleDamage, mitigateDamage, absorbTemporaryHP } from '../src/lib/rules/resolution/damage';
const stack = stackModifiers([
  { source: 'shield', type: 'circumstance', value: 2 },
  { source: 'cover', type: 'circumstance', value: 4 },
  { source: 'off-guard', type: 'circumstance', value: -2 },
  { source: 'frightened', type: 'status', value: -1 },
  { source: 'sickened', type: 'status', value: -2 },
  { source: 'courage', type: 'status', value: 1 },
  { source: 'inapplicable', type: 'item', value: 8, applicable: false },
  { source: 'MAP', type: 'untyped', value: -5 },
  { source: 'range', type: 'untyped', value: -2 },
]);
assert.equal(stack.total, -6);
assert.equal(stack.trace[0].suppressedBy, 'cover');
assert.equal(stack.trace[3].suppressedBy, 'sickened');
assert.equal(stack.trace[6].reason, 'inapplicable');
assert.equal(proficiencyBonus(7, 0), 0);
assert.equal(proficiencyBonus(7, 4), 11);
assert.equal(resolveDC(10, [{ source: 'clumsy', type: 'status', value: -2 }]).dc, 18);

assert.equal(resolveCheck({ baseModifier: 0, dc: 35 }, () => 20).degree, 'failure');
assert.equal(resolveCheck({ baseModifier: 30, dc: 20 }, () => 1).degree, 'success');
assert.equal(resolveCheck({ baseModifier: 10, dc: 20 }, () => 10).degree, 'success');
assert.equal(resolveCheck({ baseModifier: 10, dc: 20 }, () => 20).degree, 'criticalSuccess');
assert.equal(resolveCheck({ baseModifier: 0, dc: 20 }, () => 10).degree, 'criticalFailure');
assert.equal(resolveCheck({ baseModifier: 0, dc: 20, degreeAdjustments: [{ source: 'incapacitation', shift: 1 }] }, () => 10).degree, 'failure');
let rolls = [2, 18];
assert.equal(resolveCheck({ baseModifier: 4, dc: 20, fortune: 'roll-twice' }, () => rolls.shift()!).natural, 18);
rolls = [2, 18];
assert.equal(resolveCheck({ baseModifier: 4, dc: 20, misfortune: 'roll-twice' }, () => rolls.shift()!).natural, 2);
let calls = 0;
assert.equal(resolveCheck({ baseModifier: 4, dc: 20, fortune: 'f', misfortune: 'm' }, () => { calls++; return 8; }).fortuneCancelled, true);
assert.equal(calls, 1);
assert.equal(resolveFlatCheck(21, () => { throw Error('No roll'); }).success, false);
assert.equal(resolveFlatCheck(1, () => { throw Error('No roll'); }).success, true);
assert.equal(resolveFlatCheck(5, () => 5).success, true);
assert.throws(() => resolveCheck({ baseModifier: 0, dc: 15 }, () => 21));
for (const [agile, expected] of [[false, [0, -5, -10, -10]], [true, [0, -4, -8, -8]]] as const) {
  expected.forEach((penalty, previousAttacks) => assert.equal(multipleAttackPenalty({ previousAttacks, onOwnTurn: true, agile }), penalty));
}
assert.equal(multipleAttackPenalty({ previousAttacks: 2, onOwnTurn: false, agile: false }), 0);
assert.equal(multipleAttackPenalty({ previousAttacks: 2, onOwnTurn: true, agile: true, flurry: 'edge' }), -4);
assert.equal(multipleAttackPenalty({ previousAttacks: 2, onOwnTurn: true, agile: true, flurry: 'masterful' }), -2);

const weapon = { weaponDice: 3, dieSize: 6, flat: 2, critical: true, strikingDice: 3 as const };
assert.equal(rollWeaponDamage({ ...weapon, deadlyDie: 8 }, () => 3).total, 28);
assert.equal(rollWeaponDamage({ ...weapon, fatalDie: 10 }, sides => sides).total, 74);
assert.equal(rollWeaponDamage({ ...weapon, criticalImmune: true, deadlyDie: 8 }, () => 3).total, 17);
assert.equal(rollWeaponDamage({ ...weapon, critical: false, fatalDie: 10 }, sides => sides).total, 20);
assert.equal(basicSaveMultiplier('success'), 0.5);
assert.equal(scaleDamage(7, 0.5), 3);

const components = [
  { source: 'weapon', type: 'slashing', amount: 8, tags: ['cold-iron'] },
  { source: 'sneak', type: 'slashing', amount: 3, category: 'precision' as const, tags: ['cold-iron'] },
  { source: 'rune', type: 'fire', amount: 4 },
  { source: 'spell', type: 'fire', amount: 6 },
];
const effect = { components };
const current = mitigateDamage(effect, {
  immunities: [{ id: 'no-precision', require: ['precision'] }],
  weaknesses: [
    { id: 'cold-iron', require: ['cold-iron'], value: 5 },
    { id: 'slash', require: ['slashing'], value: 3 },
    { id: 'fire', require: ['fire'], value: 4 },
  ],
  resistances: [{ id: 'all', require: ['all-damage'], value: 5 }],
});
assert.equal(current.total, 25);
assert.equal(current.weaknesses.length, 3);
assert.equal(current.resistances.length, 1);
assert.deepEqual(current.immunityTrace[1].immune, ['no-precision']);
const overlap = mitigateDamage(effect, { resistances: [
  { id: 'all', require: ['all-damage'], value: 5 },
  { id: 'fire', require: ['fire'], value: 8 },
  { id: 'fire2', require: ['fire'], value: 4 },
] });
assert.equal(overlap.total, 8);
assert.equal(overlap.resistances.length, 2);
assert.equal(mitigateDamage(effect, { resistances: [{ id: 'physical', require: ['physical'], except: ['cold-iron'], value: 5 }] }).total, 21);
assert.equal(mitigateDamage(effect, { immunities: [{ id: 'fire', require: ['fire'] }], weaknesses: [{ id: 'fire-weak', require: ['fire'], value: 10 }] }).total, 11);
assert.equal(mitigateDamage({ components: [{ source: 'bleeding', type: 'bleed', amount: 5 }] }, { resistances: [{ id: 'physical', require: ['physical'], value: 3 }] }).total, 2);
assert.equal(mitigateDamage({ components: [{ source: 'weapon', type: 'slashing', amount: 10, tags: ['non-magical'] }] }, { resistances: [{ id: 'r', require: ['physical'], doubleIf: ['non-magical'], value: 3 }] }).total, 4);
assert.equal(mitigateDamage({ components: [{ source: 'weapon', type: 'slashing', amount: 3 }] }, { resistances: [{ id: 'r', require: ['physical'], value: 10 }] }).total, 0);
assert.deepEqual(absorbTemporaryHP(8, 10, 3), { absorbed: 3, hpDamage: 5, hpLost: 5, hp: 5, temporaryHP: 0 });
console.log('Rules Agent C numerical regression tests passed.');
