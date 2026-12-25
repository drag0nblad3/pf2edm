import assert from 'node:assert/strict';
import { FURIOUS_STRIKE, TENDRIL_STRIKE, strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import { SURPRISING_ANATOMY } from '../src/lib/rules/integration/dutifulRetaliation';
import { strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { act, bonded, creature, strike } from './support/castingBoard';

{
  // Furious Strike: two actions, two attacks, an extra die and +1 damage.
  const [me, eid] = bonded(1, 'Anger Phantom'), w = eid.weapons[0], foe = creature({ x: 8 });
  const plain = strike([me, eid, foe], eid.id, w.id, 'foe', 15), hard = act([me, eid, foe], strikeVariantRequest('f', eid.id, FURIOUS_STRIKE, 'foe', w.id), { d20: 15 });
  assert.ok(hard.lost('foe') >= plain.lost('foe') + 2, `${hard.lost('foe')} against ${plain.lost('foe')}`);
  assert.equal(hard.me.attacksThisTurn ?? hard.at(me.id).attacksThisTurn, 2);
  assert.equal(hard.at(me.id).actionsRemaining, 1, 'the pair shares its actions');
  assert.throws(() => act([me, eid, foe], strikeVariantRequest('t', eid.id, TENDRIL_STRIKE, 'foe', w.id)));
}
{
  // Tendril Strike: 5 feet more reach, for this Strike only.
  const [me, eid] = bonded(1, 'Plant Eidolon'), w = eid.weapons[0], foe = creature({ x: 9 });
  assert.throws(() => strike([me, eid, foe], eid.id, w.id, 'foe', 15));
  assert.ok(act([me, eid, foe], strikeVariantRequest('t', eid.id, TENDRIL_STRIKE, 'foe', w.id), { d20: 15 }).lost('foe') > 0);
  assert.throws(() => act([me, eid, { ...foe, x: 10 }], strikeVariantRequest('t', eid.id, TENDRIL_STRIKE, 'foe', w.id), { d20: 15 }));
}
{
  // Surprising Anatomy: an adjacent enemy that damages the eidolon is Struck back, once and only if chosen.
  const [me, eid] = bonded(1, 'Aberrant Eidolon'), claw = { ...eid.weapons[0], id: 'claw', name: 'Claw' };
  const foe = creature({ x: 8, weapons: [claw] });
  const back = (state: typeof foe[], yes: boolean) => act(state, strikeRequest('hit', 'foe', state[1].id, 'claw'), { d20: 18, windows: true, answer: (c) => yes ? c.find((x) => x.id.includes(SURPRISING_ANATOMY))?.id ?? null : null });
  const done = back([me, eid, foe], true);
  assert.ok(done.lost('foe') > 0);
  assert.equal(done.at(eid.id).reactionAvailable || done.at(me.id).reactionAvailable, false, 'one reaction between the two');
  assert.equal(back([me, eid, foe], false).lost('foe'), 0);
  const [other, angel] = bonded(1, 'Angel Eidolon');
  assert.equal(back([other, angel, foe], true).lost('foe'), 0);
}
{
  // Extra damage from each nature, read against the same Strike on a creature it ignores.
  const gain = (type: string, draft: object, special: object, plain: object = {}) => {
    const [me, eid] = bonded(1, type, draft as never), to = (over: object) => strike([me, eid, creature({ x: 8, ...over })], eid.id, eid.weapons[0].id, 'foe', 15).lost('foe');
    return to(special) - to(plain);
  };
  assert.equal(gain('Demon Eidolon', {}, { traits: ['holy'] }), 1);
  assert.equal(gain('Demon Eidolon', {}, { traits: ['humanoid'] }), 0);
  assert.equal(gain('Undead Eidolon', {}, { traits: ['humanoid'] }), 0);
  assert.equal(gain('Elemental Eidolon', { eidolonBuild: { core: 'fire' } }, { weaknesses: [{ type: 'fire', value: 3 }] }), 3);
  assert.equal(gain('Elemental Eidolon', { eidolonBuild: { core: 'metal' } }, { weaknesses: [{ type: 'fire', value: 3 }] }), 0);
  assert.equal(gain('Psychopomp Eidolon', {}, { traits: ['construct'] }), -1, 'neither void nor vitality damage reaches a construct');
}
console.log('Eidolon starting abilities in play');
