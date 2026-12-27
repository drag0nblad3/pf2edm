import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { buildCastOptions } from '../src/lib/spellcasting';
import { compiledAllySpellRequest } from '../src/lib/rules/integration/compiledSpellRequests';
import { executeCompiledEffectSpell } from '../src/lib/rules/integration/atomicSpellEffect';
import { initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { resolveEffectSave } from '../src/lib/rules/combat/statistics';
import { movementAllowanceFt } from '../src/lib/rules/combat/reachability';
import { resolveDamagePackets } from '../src/lib/damagePackets';
import { extendMartialPerformance } from '../src/lib/rules/integration/bardComposition';
import type { SpellshapeChoice } from '../src/lib/rules/integration/spellshapes';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { MASQUERADE_STANCE, masqueradeResistances } from '../src/lib/rules/integration/masqueradeOfSeasons';
import { act, creature, geometry, hero, rolls, strike, tileMap } from './support/castingBoard';

const bard = (muse: string, feats: string[], over: Partial<Combatant> = {}) => hero('Bard', 4, { subclassName: muse, selectedFeats: feats }, over);
function sing(state: Combatant[], name: string, o: { shape?: SpellshapeChoice; d20?: number; id?: string } = {}) {
  const me = state[0], option = buildCastOptions(me as never).find((x) => x.spell.name === name)!, g = geometry(me.id).strike!;
  const request = compiledAllySpellRequest(o.id ?? 'sing', { actorId: me.id, optionKey: option.key, rank: option.spell.rank, actionCost: 1 }, state, option.spell, g, undefined, o.shape);
  assert.ok(request, name);
  const done = executeCompiledEffectSpell(initialCombatantSnapshot(state), request, 0, g, rolls(o.d20 ?? 10), option.spell);
  assert.equal(done.status, 'completed', JSON.stringify((done as { issues?: unknown }).issues));
  return done.snapshot.state;
}
const remaining = (c: Combatant) => (c.compiledEffects?.groups[0]?.duration as { remaining: number } | undefined)?.remaining;
const ally = hero('Fighter', 4, {}, { id: 'ally', x: 7, y: 5 }), foe = creature({ x: 8 });
{
  const me = bard('Maestro Muse', ['Rallying Anthem']), sung = sing([me, ally, foe], 'Rallying Anthem'), helped = sung[1];
  assert.equal(getEffectiveAC(helped, foe, sung, tileMap).ac - getEffectiveAC(ally, foe, [me, ally, foe], tileMap).ac, 1);
  assert.equal(resolveEffectSave(helped, 'will', ['mental']).total - resolveEffectSave(ally, 'will', ['mental']).total, 1);
  assert.equal(resolveDamagePackets(helped, [{ amount: 8, type: 'slashing' }]).total, 7, 'half the spell rank against physical damage');
  assert.equal(resolveDamagePackets(helped, [{ amount: 8, type: 'fire' }]).total, 8);
  assert.equal(remaining(helped), 1);
  // Lingering Composition: a free action, a Focus Point and a Performance check.
  for (const [d20, rounds, points] of [[20, 4, 1], [12, 3, 1], [2, 1, 0]] as const) {
    const long = sing([me, ally, foe], 'Rallying Anthem', { shape: 'lingering', d20 });
    assert.deepEqual([remaining(long[0]), remaining(long[1])], [rounds, rounds], `lingering on a ${d20}`);
    assert.equal(me.focusPointsCurrent! - long[0].focusPointsCurrent!, points);
    assert.equal(long[0].actionsRemaining, 2);
  }
}
{
  const me = bard('Warrior Muse', ['Triple Time']), sung = sing([me, ally, foe], 'Triple Time');
  assert.equal(movementAllowanceFt(sung[1], sung, 'stride') - movementAllowanceFt(ally, [ally], 'stride'), 10);
}
{
  // Martial Performance extends Rallying Anthem once for each casting.
  const me = bard('Warrior Muse', ['Rallying Anthem'], { x: 7, y: 6 }), sung = sing([me, ally, foe], 'Rallying Anthem');
  const hit = strike(sung, 'hero', me.weapons.find((w) => !w.isRanged)!.id, 'foe', 19);
  assert.ok(hit.lost('foe') > 0);
  assert.deepEqual([remaining(hit.at('hero')), remaining(hit.at('ally'))], [2, 2]);
  assert.equal(remaining(extendMartialPerformance(hit.state, 'hero', 'foe', 5)[1]), 2);
}
// Courageous Advance: right after the anthem, one ally it helps Strides as a reaction.
{
  const ADVANCE = 'feats:sv3ywEHaab9oZ3Nj', sung = { kind: 'spell-cast', spellRank: 0, casterIndex: 0, cantrip: true, spellName: 'Courageous Anthem', grantedSelfBloodMagic: false, composition: true } as const;
  const me = bard('Warrior Muse', ['Courageous Advance'], { mostRecentAction: sung }), brave = { ...ally, conditions: [{ name: 'Courageous' as const, sourceId: 'hero', durationRounds: 1 }] };
  const go = (state: Combatant[], mode: string) => act(state, l4ClassFeatRequest('advance', 'hero', ADVANCE, ['ally'], { mode }));
  const done = go([me, brave], '10,5');
  assert.deepEqual([done.at('ally').x, done.at('ally').reactionAvailable, done.at('ally').actionsRemaining, done.me.actionsRemaining], [10, false, 3, 2]);
  assert.throws(() => go([me, brave], '20,20'), 'too far');
  assert.throws(() => go([{ ...me, mostRecentAction: undefined }, brave], '10,5'), 'the anthem comes first');
  assert.throws(() => go([me, ally], '10,5'), 'the ally gains nothing from it');
  assert.throws(() => go([me, { ...brave, reactionAvailable: false }], '10,5'));
}
// Masquerade of Seasons Stance: one season's trait at a time.
{
  const me = bard('Warrior Muse', ['Masquerade of Seasons Stance'], { stanceTurnSequence: 1 });
  const cold = act([me], l4ClassFeatRequest('season', 'hero', MASQUERADE_STANCE, [], { mode: 'cold' })).me;
  assert.deepEqual(masqueradeResistances(cold), [{ type: 'cold', value: 5 }]);
  const fire = act([{ ...cold, stanceTurnSequence: 2 }], l4ClassFeatRequest('season', 'hero', MASQUERADE_STANCE, [], { mode: 'fire' })).me;
  assert.deepEqual(masqueradeResistances(fire), [{ type: 'fire', value: 5 }]);
}
console.log('Bard compositions in play');
