import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { planSustainCondition } from '../src/lib/rules/integration/combatSustain';
import { initialCombatantSnapshot, moveRequest, strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { act, cast, creature, encounter, endTurn, geometry, hero, rolls, strike, tileMap } from './support/castingBoard';
import { computeReachableCells, movementAllowanceFt } from '../src/lib/rules/combat/reachability';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { primitiveSpellRow } from '../src/lib/rules/integration/primitiveSpellProfile';
import { compiledEffectSpellRequest } from '../src/lib/rules/integration/compiledSpellRequests';
import { executeCompiledEffectSpell } from '../src/lib/rules/integration/atomicSpellEffect';
import { attemptedAction, forbiddenThoughts, lockBefore } from '../src/lib/rules/spellcasting/forbiddenThought';
import { getTargetVisibilityState } from '../src/lib/combatEngine';
import { getEffectiveAttackBonus, getEffectiveSkill, resolveRolledEffectSave } from '../src/lib/rules/combat/statistics';
import { bespellIssue, bespellRow, bespellStrikeDamage, bespellStrikesRequest } from '../src/lib/rules/integration/bespellStrikes';
import { unleashPsyche } from '../src/lib/rules/integration/psychicPsyche';
import { withAncestralMind } from '../src/lib/rules/spellcasting/psychicCantrips';
import { buildCastOptions } from '../src/lib/spellcasting';
import { sustainableTerrain, sustainTerrainRequest } from '../src/lib/rules/integration/terrainSustain';

const psychic = (mind: string, level = 4, over: Partial<Combatant> = {}) => hero('Psychic', level, { subclassName: mind, selectedCantrips: [], selectedRank1Spells: [], selectedRank2Spells: [] }, over);
const fp = (c: Combatant) => c.focusPointsCurrent ?? 0;

// Telekinetic Projectile: 60 feet, and the amp drives its target back.
{
  const me = psychic('The Distant Grasp'), far = creature({ x: 17 });
  const base = cast([me, far], 'Telekinetic Projectile (Psi)', ['foe'], { choice: 'slashing' });
  assert.ok(base.lost('foe') >= 3);
  assert.equal(fp(base.me), 2);
  const amped = cast([me, far], 'Telekinetic Projectile (Amp)', ['foe'], { choice: 'piercing', d20: 12 });
  assert.equal(amped.at('foe').x, 18, 'a hit pushes 5 feet');
  assert.equal(fp(amped.me), 1);
  assert.ok(amped.lost('foe') > base.lost('foe'));
  const crit = cast([me, far], 'Telekinetic Projectile (Amp)', ['foe'], { choice: 'piercing', d20: 20 });
  assert.equal(crit.at('foe').x, 19, 'a critical hit pushes 10 feet');
}
// Frostbite: 120 feet; the amp keeps half the damage as temporary Hit Points for a minute.
{
  const me = psychic('The Oscillating Wave'), far = creature({ x: 23, y: 5 });
  assert.ok(cast([me, far], 'Frostbite (Psi)', ['foe'], { d20: 5 }).lost('foe') > 0);
  const amped = cast([me, far], 'Frostbite (Amp)', ['foe'], { d20: 5 });
  assert.equal(amped.me.tempHp, Math.floor(amped.lost('foe') / 2));
  const crit = cast([me, far], 'Frostbite (Amp)', ['foe'], { d20: 1 });
  assert.equal(crit.me.tempHp, Math.floor(crit.lost('foe') / 2));
}
// Ignition: longer reach, and splash the caster never feels.
{
  const me = psychic('The Oscillating Wave'), near = creature({ x: 6 }), other = creature({ id: 'other', x: 7 });
  assert.ok(cast([me, creature({ x: 7 })], 'Ignition (Psi)', ['foe'], { choice: 'melee' }).lost('foe') > 0);
  assert.ok(cast([me, creature({ x: 17 })], 'Ignition (Psi)', ['foe'], { choice: 'ranged' }).lost('foe') > 0);
  const amped = cast([me, near, other], 'Ignition (Amp)', ['foe'], { choice: 'melee' });
  assert.equal(amped.lost('other'), 2, 'splash equal to the rank');
  assert.equal(amped.lost('hero'), 0);
  const miss = cast([me, near, other], 'Ignition (Amp)', ['foe'], { choice: 'melee', d20: 5 });
  assert.deepEqual([miss.lost('foe'), miss.lost('other')], [2, 2], 'a miss still splashes');
  const fumble = cast([me, near, other], 'Ignition (Amp)', ['foe'], { choice: 'melee', d20: 1 });
  assert.deepEqual([fumble.lost('foe'), fumble.lost('other')], [0, 0]);
  const dead = cast([me, { ...near, currentHp: 1 }, other], 'Ignition (Amp)', ['foe'], { choice: 'melee' });
  assert.deepEqual([dead.at('foe').defeated, dead.lost('other')], [true, 2]);
}
// Thermal Stasis and Daze.
{
  const me = psychic('The Oscillating Wave'), warded = cast([me, creature()], 'Thermal Stasis (Amp)', ['hero']);
  assert.equal(fp(warded.me), 1);
  assert.equal((warded.me.compiledEffects!.groups[0].duration as { remaining: number }).remaining, 10);
  const whisper = psychic('The Silent Whisper');
  assert.ok(cast([whisper, creature({ x: 23 })], 'Daze (Psi)', ['foe'], { d20: 5 }).lost('foe') > 0);
}
// Imaginary Weapon: two foes, one multiple attack penalty.
{
  const me = psychic('The Tangible Dream'), a = creature({ x: 6 }), b = creature({ id: 'other', x: 5, y: 6 });
  const attack = me.spellcasters![0].attackBonus, ac = attack + 10;
  const both = cast([me, { ...a, ac }, { ...b, ac }], 'Imaginary Weapon (Amp)', ['foe', 'other'], { choice: 'no-push', d20: 10 });
  assert.ok(both.lost('foe') > 0 && both.lost('other') > 0, 'the second attack has no penalty from the first');
  assert.equal(both.me.attacksThisTurn, 2);
  assert.ok(cast([me, a], 'Imaginary Weapon (Amp)', ['foe'], { choice: 'push', d20: 20 }).at('foe').x === 8);
}
// Phase Bolt: cover goes out of phase, and the amp slips past guard and resistance.
{
  const me = psychic('The Unbound Step'), covered = creature({ conditions: [{ name: 'Taking Cover' }] });
  const ac = (t: Combatant, all: Combatant[]) => getEffectiveAC(t, all[0], all, tileMap, { ranged: true }).ac;
  const hit = cast([me, covered], 'Phase Bolt (Psi)', ['foe'], { d20: 15 });
  assert.equal(ac(covered, [me, covered]) - ac(hit.at('foe'), hit.state), 1);
  assert.equal(ac(hit.at('foe'), hit.state), covered.ac + 1);
  const bare = cast([me, creature()], 'Phase Bolt (Psi)', ['foe'], { d20: 15 });
  assert.equal(ac(bare.at('foe'), bare.state), 16, 'nothing to reduce');
  const attack = me.spellcasters![0].attackBonus;
  const guarded = creature({ ac: attack + 14, resistances: [{ type: 'piercing', value: 3 }] });
  assert.equal(cast([me, guarded], 'Phase Bolt (Psi)', ['foe'], { d20: 12 }).lost('foe'), 0);
  const open = cast([me, guarded], 'Phase Bolt (Amp)', ['foe'], { d20: 12 }), soft = cast([me, { ...guarded, resistances: [] }], 'Phase Bolt (Amp)', ['foe'], { d20: 12 });
  assert.equal(soft.lost('foe') - open.lost('foe'), 2, 'half the rank of the resistance is ignored');
}
// Guidance reaches 120 feet, and none of these forms belong to another caster.
{
  const me = psychic('The Infinite Eye'), ally = creature({ id: 'ally', side: 'pc', x: 23 });
  assert.ok(cast([me, ally], 'Guidance (Psi)', ['ally']).at('ally').conditions.length > 0);
  const wave = psychic('The Oscillating Wave'), option = buildCastOptions(wave as never).find((o) => o.spell.name === 'Frostbite (Amp)')!;
  assert.ok(primitiveSpellRow(option.spell, wave, 2));
  assert.equal(primitiveSpellRow(option.spell, me, 2), undefined);
  assert.equal(primitiveSpellRow(option.spell, { ...wave, className: 'Bard' }, 2), undefined);
}
// Telekinetic Rend: two bursts of one kind of damage; the amp deals both, and stuns.
{
  const me = psychic('The Distant Grasp'), a = creature({ x: 9 }), b = creature({ id: 'other', x: 13 }), clear = creature({ id: 'clear', x: 9, y: 12 });
  const aims = [{ x: 9, y: 5 }, { x: 13, y: 5 }];
  const base = cast([me, a, b, clear], 'Telekinetic Rend', [], { aims, choice: 'slashing', d20: 5 });
  assert.ok(base.lost('foe') > 0 && base.lost('foe') === base.lost('other'), 'one roll for both bursts');
  assert.equal(base.lost('clear'), 0);
  const immune = cast([me, { ...a, immunities: ['slashing'] }, b], 'Telekinetic Rend', [], { aims, choice: 'slashing', d20: 5 });
  assert.deepEqual([immune.lost('foe'), immune.lost('other') > 0], [0, true]);
  const amped = cast([me, a, b], 'Telekinetic Rend (Amp)', [], { aims, d20: 1 });
  assert.ok(amped.at('foe').conditions.some((c) => c.name === 'Stunned' && c.value === 1));
  assert.equal(amped.lost('foe'), 2 * cast([me, a, b], 'Telekinetic Rend', [], { aims, choice: 'slashing', d20: 1 }).lost('foe'), 'both kinds instead of one');
  assert.equal(fp(amped.me), 1);
}
// Glimpse Weakness waits for the first ally's Strike to hit, and is then gone.
{
  const me = psychic('The Infinite Eye'), foe = creature(), ally = hero('Fighter', 4, {}, { id: 'ally', x: 8, y: 5 });
  const weapon = ally.weapons.find((w) => !w.isRanged)!.id;
  const plain = strike([me, foe, ally], 'ally', weapon, 'foe', 8).lost('foe');
  for (const [name, extra] of [['Glimpse Weakness', 3], ['Glimpse Weakness (Amp)', 3]] as const) {
    const seen = cast([me, foe, ally], name, ['foe']);
    const miss = strike(seen.state, 'ally', weapon, 'foe', 2);
    assert.ok(miss.at('foe').conditions.some((c) => c.name === name), 'a miss leaves it');
    const hit = strike(miss.state.map((c) => (c.id === 'ally' ? { ...c, attacksThisTurn: 0, actionsRemaining: 3 } : c)), 'ally', weapon, 'foe', 8);
    assert.equal(hit.lost('foe'), plain + extra, name);
    assert.ok(!hit.at('foe').conditions.some((c) => c.name === name));
    assert.equal(strike(hit.state.map((c) => (c.id === 'ally' ? { ...c, attacksThisTurn: 0, actionsRemaining: 3 } : c)), 'ally', weapon, 'foe', 8).lost('foe'), plain);
  }
  const mine = cast([me, creature({ x: 6 })], 'Glimpse Weakness', ['foe']);
  assert.ok(strike(mine.state.map((c) => (c.id === 'hero' ? { ...c, actionsRemaining: 3 } : c)), 'hero', me.weapons[0].id, 'foe', 15).at('foe').conditions.some((c) => c.name === 'Glimpse Weakness'), 'the caster is not an ally of their own');
}
// Conservation of Energy: the granted spells and the standard cantrips add energy or remove it, turn about.
{
  const me = psychic('The Oscillating Wave'), foe = creature({ x: 7 }), other = creature({ id: 'other', x: 7, y: 7 });
  const shifts = (c: Combatant, name: string) => buildCastOptions(c as never).filter((o) => o.spell.name === name).map((o) => o.spell.energyShift);
  for (const name of ['Frostbite (Psi)', 'Frostbite (Amp)', 'Ignition (Psi)', 'Breathe Fire', 'Blazing Bolt']) assert.deepEqual(shifts(me, name), ['fire', 'cold'], name);
  const cold = cast([me, foe, other], 'Breathe Fire', [], { aims: [{ x: 7, y: 5 }], d20: 5, shift: 'cold' });
  assert.ok(cold.lost('foe') > 0);
  assert.deepEqual([shifts(cold.me, 'Breathe Fire'), shifts(cold.me, 'Ignition (Psi)')], [['fire'], ['fire']], 'the next one adds the energy back');
  const weak = { ...foe, weaknesses: [{ type: 'cold' as const, value: 5 }] }, frost = (shift: 'fire' | 'cold') => cast([me, weak, other], 'Frostbite (Psi)', ['foe'], { d20: 5, shift }).lost('foe');
  assert.equal(frost('cold') - frost('fire'), 5, 'the damage is of the chosen energy');
  // One ray for each action, all at the same multiple attack penalty; two or more actions double the dice.
  const one = cast([me, foe, other], 'Blazing Bolt', ['foe'], { cost: 1, d20: 15, shift: 'fire' }), two = cast([me, foe, other], 'Blazing Bolt', ['foe', 'other'], { cost: 2, d20: 15, shift: 'fire' });
  assert.deepEqual([two.lost('foe'), two.lost('other')], [one.lost('foe') * 2, one.lost('foe') * 2]);
  assert.deepEqual([one.me.attacksThisTurn, two.me.attacksThisTurn], [1, 2]);
  const wizard = hero('Wizard', 4, { selectedRank1Spells: ['Breathe Fire'], selectedRank2Spells: ['Blazing Bolt'] });
  assert.deepEqual([shifts(wizard, 'Breathe Fire')[0], shifts(wizard, 'Blazing Bolt')[0]], [undefined, undefined]);
  assert.ok(cast([wizard, foe, other], 'Blazing Bolt', ['foe', 'other'], { cost: 2, d20: 15 }).lost('other') > 0);
}
// The Tangible Dream lends its shield to an ally, and blocks with its own reaction.
{
  const me = psychic('The Tangible Dream'), ally = hero('Fighter', 4, {}, { id: 'ally', x: 8, y: 5, reactionAvailable: false }), foe = creature({ x: 9, weapons: [{ ...ally.weapons.find((w) => !w.isRanged)!, id: 'claw' }] });
  const ac = (c: Combatant) => getEffectiveAC(c, foe, [me, ally, foe], tileMap).ac, party = [me, ally, foe];
  const hit = (state: Combatant[], block: string | null) => act(state, strikeRequest('hit', 'foe', 'ally', 'claw'), { d20: 18, turnOwnerId: 'foe', windows: true, answer: (c) => (block ? c.find((x) => x.id.endsWith(block + '"]'))?.id ?? null : null) });
  const lent = cast(party, 'Shield', ['ally']);
  assert.equal(ac(lent.at('ally')) - ac(ally), 1);
  assert.equal(fp(lent.me), 2);
  const bare = hit(lent.state, null).lost('ally'), blocked = hit(lent.state, 'magic-shield-block');
  assert.equal(bare - blocked.lost('ally'), 5);
  assert.deepEqual([blocked.at('hero').reactionAvailable, blocked.at('hero').conditions.some((c) => c.name === 'Shield Spell Immunity'), blocked.at('ally').conditions.some((c) => c.name === 'Magic Shield')], [false, true, false]);
  assert.throws(() => cast([{ ...blocked.at('hero'), actionsRemaining: 3 }, blocked.at('ally'), foe], 'Shield', ['ally']), /Self condition cast unavailable/);
  assert.equal(cast(party, 'Shield', ['hero']).me.conditions.filter((c) => c.name === 'Magic Shield').length, 1, 'or keeps it');
  // Amped: three layers, broken one or more at a time, and raised again by Sustaining.
  const amped = cast(party, 'Shield (Amp)', ['ally']), layers = (c: Combatant) => c.conditions.find((k) => k.name === 'Layered Shield')?.value;
  assert.deepEqual([fp(amped.me), layers(amped.at('ally'))], [1, 3]);
  const one = hit(amped.state, 'magic-shield-block'), two = hit(amped.state, 'magic-shield-block:2'), all = hit(amped.state, 'magic-shield-block:3');
  assert.deepEqual([one, two, all].map((r) => bare - r.lost('ally')), [5, 7, 10]);
  assert.deepEqual([one, two, all].map((r) => layers(r.at('ally'))), [2, 1, undefined]);
  assert.deepEqual([one, two, all].map((r) => r.at('hero').conditions.some((c) => c.name === 'Shield Spell Immunity')), [false, false, true]);
  let state = one.state;
  for (const id of ['hero', 'ally', 'foe']) state = endTurn(state, id);
  assert.equal(ac(state[1]), ac(ally), 'the shield is down at the start of the turn');
  const raised = planSustainCondition(state, 'hero', 'hero', 'ally', 'Layered Shield')!;
  assert.equal(ac(raised[1]) - ac(ally), 1);
  assert.equal(raised[0].actionsRemaining, 2);
  assert.equal(layers(raised[1]), 2);
  assert.equal(layers(endTurn(state, 'hero')[1]), undefined, 'it ends when not Sustained');
}
// Warp Step: a status bonus to Speed for the turn, and two Strides already paid for.
{
  const me = psychic('The Unbound Step'), foe = creature({ x: 20, y: 20 });
  const reach = (c: Combatant) => movementAllowanceFt(c, [c, foe], 'stride');
  const move = (state: Combatant[], x: number, y: number) => act(state, { id: 'move:' + x, actorId: 'hero', actionId: 'basic:stride', targetIds: [], choices: { x, y } });
  const base = cast([me, foe], 'Warp Step', ['hero']), amped = cast([me, foe], 'Warp Step (Amp)', ['hero']);
  assert.deepEqual([reach(base.me) - reach(me), base.me.actionsRemaining, amped.me.actionsRemaining, fp(amped.me)], [10, 1, 2, 1]);
  const once = move(base.state, 12, 5), twice = move(once.state, 19, 5), third = move(twice.state, 19, 10);
  assert.deepEqual([once, twice, third].map((r) => r.me.actionsRemaining), [1, 1, 0], 'two Strides come with the spell');
  assert.deepEqual([twice.me.x, twice.me.y], [19, 5]);
  const other = act(once.state, { id: 'step', actorId: 'hero', actionId: 'basic:step', targetIds: [], choices: { x: 13, y: 5 } });
  assert.ok(!other.me.conditions.some((c) => c.name === 'Warped Strides'), 'another action gives up the rest');
  assert.ok(!endTurn(base.state, 'hero')[0].conditions.some((c) => /Warp/.test(c.name)));
  const wizard = hero('Wizard', 4, { selectedCantrips: ['Warp Step'] }), plain = cast([wizard, foe], 'Warp Step', ['hero']);
  assert.equal(reach(plain.me) - reach(wizard), 5);
}
// Telekinetic Maneuver: a maneuver made with a spell attack roll against the maneuver's save DC.
{
  const me = psychic('The Distant Grasp'), sword = hero('Fighter', 4).weapons.find((w) => !w.isRanged)!, foe = creature({ x: 9, ac: 40, weapons: [sword] });
  const on = (choice: string, d20: number, target = foe) => cast([me, target], 'Telekinetic Maneuver', ['foe'], { choice, d20 });
  const names = (c: Combatant) => c.conditions.map((k) => k.name);
  const place = (r: ReturnType<typeof on>) => [r.at('foe').x, r.at('foe').y];
  // Attack +9 or so against a save DC of 16, never AC 40.
  assert.deepEqual([place(on('shove', 10)), place(on('shove', 19)), place(on('shove', 2))], [[10, 5], [11, 5], [9, 5]]);
  assert.deepEqual([place(on('reposition-north', 10)), place(on('reposition-southwest', 19))], [[9, 4], [8, 6]]);
  const trip = on('trip', 10), hard = on('trip', 19);
  assert.deepEqual([names(trip.at('foe')), trip.lost('foe')], [['Prone'], 0]);
  assert.ok(hard.lost('foe') >= 1 && hard.lost('foe') <= 6 && names(hard.at('foe')).includes('Prone'));
  assert.deepEqual([on('disarm', 10), on('disarm', 19)].map((r) => r.at('foe').conditions.find((c) => c.name === 'Disarmed')?.value), [1, 2]);
  const weak = { ...foe, saves: { fortitude: 20, reflex: 20, will: 0 } };
  assert.deepEqual(['trip', 'shove', 'disarm'].map((k) => names(on(k, 1, weak).me)), [['Prone'], ['Prone'], ['Off-Guard']]);
  assert.equal(on('trip', 10).me.attacksThisTurn, 1);
  assert.throws(() => on('disarm', 10, { ...foe, weapons: [] }), /Ineligible maneuver target/);
  assert.throws(() => on('shove', 10, { ...foe, size: 'Huge' }), /Ineligible maneuver target/);
}
// Telekinetic Hand amped holds one creature: it is slowed, and shoved again once a round while sustained.
{
  const me = psychic('The Distant Grasp'), foe = creature({ x: 8, speedFt: 25 }), other = creature({ id: 'other', x: 8, y: 8 });
  const speed = (state: Combatant[], id = 'foe') => movementAllowanceFt(state.find((c) => c.id === id)!, state, 'stride', undefined, 5, 1012);
  const held = cast([me, foe, other], 'Telekinetic Hand (Amp)', ['foe'], { choice: 'north', d20: 10 });
  assert.deepEqual([held.at('foe').x, held.at('foe').y, fp(held.me)], [8, 4, 1]);
  assert.equal(speed(held.state), speed([me, foe, other]) - 10);
  const repeats = (c: Combatant) => buildCastOptions(c as never).filter((o) => o.kind === 'repeat').length;
  assert.equal(repeats(held.me), 0, 'not in the round it was cast');
  let state = held.state;
  for (const id of ['hero', 'foe', 'other']) state = endTurn(state, id);
  state = state.map((c) => (c.id === 'hero' ? { ...c, actionsRemaining: 3 } : c));
  assert.equal(repeats(state[0]), 1);
  const again = (target: string, choice = 'east') => {
    const option = buildCastOptions(state[0] as never).find((o) => o.kind === 'repeat')!;
    const g = geometry('hero', 2).strike!, request = compiledEffectSpellRequest('again', { actorId: 'hero', optionKey: option.key, rank: option.spell.rank, actionCost: 1, programChoice: choice }, target);
    return executeCompiledEffectSpell(initialCombatantSnapshot(state), request, 0, g, rolls(19), option.spell);
  };
  assert.notEqual(again('other').status, 'completed', 'only the creature it holds');
  const pushed = again('foe');
  assert.equal(pushed.status, 'completed', JSON.stringify((pushed as { issues?: unknown }).issues));
  const next = pushed.snapshot.state;
  assert.deepEqual([next[1].x, next[1].y, next[0].actionsRemaining, repeats(next[0]), fp(next[0])], [10, 4, 2, 0, 1]);
  assert.equal(speed(endTurn(next, 'hero', 2)), speed([me, foe, other]) - 10, 'the penalty lasts as long as the spell');
  let lapsed = state;
  for (const id of ['hero', 'foe', 'other']) lapsed = endTurn(lapsed, id, 2);
  assert.deepEqual([repeats(lapsed[0]), speed(lapsed)], [0, speed([me, foe, other])]);
}
// Forbidden Thought: the foe surmounts the lock only when it tries the forbidden action on its next turn.
{
  const me = psychic('The Silent Whisper'), foe = creature({ x: 8, speedFt: 25 });
  const lock = (name: string, choice = 'strike') => cast([me, foe], name, ['foe'], { choice });
  const held = lock('Forbidden Thought');
  assert.deepEqual([held.lost('foe'), forbiddenThoughts(held.at('foe')).map((c) => [c.note, c.value])], [0, [['strike', 3]]]);
  assert.throws(() => cast([{ ...held.me, actionsRemaining: 3 }, held.at('foe')], 'Forbidden Thought', ['foe'], { choice: 'stride' }), /Forbidden Thought/, 'immune for a minute');
  const theirs = endTurn(held.state, 'hero'), attempt = (state: Combatant[], actionId: string) => lockBefore(state[1], attemptedAction({ actionId }), 'foe', 'surmount');
  assert.deepEqual([attempt(theirs, 'basic:stride'), attempt(theirs, 'spell:direct-save:2'), attempt(theirs, 'basic:step')], [undefined, undefined, undefined]);
  const surmount = (name: string, d20: number) => { const s = endTurn(lock(name).state, 'hero'); return act(s, attempt(s, 'basic:strike')!, { d20 }); };
  const [fumbled, failed, saved, aced] = [2, 9, 16, 20].map((d) => surmount('Forbidden Thought', d));
  // Every die reads the same fraction as the d20, so compare against the dice themselves.
  const dice = (d20: number) => 3 * Math.ceil(((d20 - 0.5) / 20) * 6);
  assert.deepEqual([fumbled, failed, saved, aced].map((r) => r.lost('foe')), [2 * dice(2), dice(9), Math.floor(dice(16) / 2), 0]);
  assert.deepEqual([failed.at('foe').actionsRemaining, attempt(failed.state, 'basic:strike'), failed.at('foe').conditions], [foe.actionsRemaining, undefined, []]);
  const amped = surmount('Forbidden Thought (Amp)', 9);
  assert.equal(amped.at('foe').actionsRemaining, 2, 'Stunned 1 takes an action at once on its own turn');
  assert.deepEqual(surmount('Forbidden Thought (Amp)', 16).at('foe').actionsRemaining, 3);
  assert.equal(attempt(endTurn(theirs, 'foe'), 'basic:strike'), undefined, 'the lock is gone after its next turn');
}
// Message amp: the target moves at once with its reaction, or keeps both.
{
  const me = psychic('The Silent Whisper'), ally = creature({ id: 'ally', side: 'pc', name: 'Ally', x: 8, speedFt: 25 });
  const moved = cast([me, ally], 'Message (Amp)', ['ally'], { choices: { grantedMove: { mode: 'stride', x: 11, y: 5 } } });
  assert.deepEqual([moved.at('ally').x, moved.at('ally').reactionAvailable, fp(moved.me)], [11, false, fp(me) - 1]);
  const stepped = cast([me, ally], 'Message (Amp)', ['ally'], { choices: { grantedMove: { mode: 'step', x: 9, y: 5 } } });
  assert.deepEqual([stepped.at('ally').x, stepped.at('ally').reactionAvailable], [9, false]);
  const stayed = cast([me, ally], 'Message (Amp)', ['ally']);
  assert.deepEqual([stayed.at('ally').x, stayed.at('ally').reactionAvailable], [8, true]);
  assert.throws(() => cast([me, ally], 'Message (Amp)', ['ally'], { choices: { grantedMove: { mode: 'stride', x: 20, y: 5 } } }), /cannot safely/);
  assert.throws(() => cast([me, { ...ally, reactionAvailable: false }], 'Message (Amp)', ['ally'], { choices: { grantedMove: { mode: 'step', x: 9, y: 5 } } }), /cannot safely/);
}
// Guidance amp: the psychic's reaction turns an ally's near miss, and nothing else.
{
  const seer = { ...psychic('The Infinite Eye'), y: 9 }, ally = { ...hero('Fighter', 4), id: 'ally', name: 'Ally' }, weapon = ally.weapons.find((w) => !w.isRanged)!;
  const strikeWith = (state: Combatant[], ac: number, d20: number, yes = true) => {
    const offered: string[] = [];
    const done = act([...state, creature({ x: 6, ac })], strikeRequest('hit', 'ally', 'foe', weapon.id), { d20, windows: true, answer: (c) => { offered.push(...c.map((x) => (x as unknown as { actionId: string }).actionId)); return yes ? c[0].id : null; } });
    return { ...done, offered };
  };
  const ac = 10 + weapon.attackBonus + 1;
  const turned = strikeWith([seer, ally], ac, 10);
  assert.deepEqual(turned.offered, ['reaction:amped-guidance']);
  assert.ok(turned.lost('foe') > 0);
  assert.deepEqual([turned.at('hero').reactionAvailable, fp(turned.at('hero'))], [false, fp(seer) - 1]);
  const kept = strikeWith([seer, ally], ac, 10, false);
  assert.deepEqual([kept.lost('foe'), kept.at('hero').reactionAvailable, fp(kept.at('hero'))], [0, true, fp(seer)]);
  assert.deepEqual(strikeWith([seer, ally], ac, 8).offered, [], '+1 would not be enough');
  assert.deepEqual(strikeWith([{ ...seer, focusPointsCurrent: 0 }, ally], ac, 10).offered, []);
  const sung = { ...ally, conditions: [{ name: 'Courageous' as const, value: 1 }] };
  assert.deepEqual(strikeWith([seer, sung], ac + 1, 10).offered, [], 'status bonuses do not add up');
}
const withFeat = (c: Combatant, name: string): Combatant => ({ ...c, feats: [...(c.feats ?? []), { id: name, name, category: 'Class', level: 1, summary: '' }] as Combatant['feats'] });
// Homing Beacon: whoever the amped cantrip hits can hide from no one.
{
  for (const [mind, spell, choice] of [['The Distant Grasp', 'Telekinetic Projectile', 'slashing'], ['The Unbound Step', 'Phase Bolt', undefined], ['The Tangible Dream', 'Imaginary Weapon', 'no-push'], ['The Silent Whisper', 'Daze', undefined], ['The Oscillating Wave', 'Frostbite', undefined], ['The Oscillating Wave', 'Ignition', 'ranged']] as const) {
    const me = withFeat(psychic(mind), 'Homing Beacon'), save = spell === 'Daze' || spell === 'Frostbite', foe = creature({ x: 6 });
    const hit = cast([me, foe], spell + ' (Homing Beacon)', ['foe'], { choice, d20: save ? 5 : 15 });
    assert.ok(hit.lost('foe') > 0 && fp(hit.me) === fp(me) - 1, spell);
    assert.deepEqual(hit.at('foe').conditions.filter((c) => c.name === 'Homing Beacon').map((c) => c.durationRounds), [10], spell);
    assert.equal(cast([me, foe], spell + ' (Homing Beacon)', ['foe'], { choice, d20: save ? 19 : 2 }).at('foe').conditions.some((c) => c.name === 'Homing Beacon'), false, spell);
  }
  const me = psychic('The Unbound Step'), seen = (...names: ('Invisible' | 'Concealed' | 'Homing Beacon')[]) => getTargetVisibilityState(me, creature({ conditions: names.map((name) => name === 'Invisible' ? { name, value: 2, sourceId: 'spells:test', applicationId: 'veil' } : { name }) }), encounter, tileMap, [], []).state;
  assert.deepEqual([seen('Concealed'), seen('Concealed', 'Homing Beacon'), seen('Invisible', 'Homing Beacon')], ['concealed', 'observed', 'concealed']);
  assert.equal(buildCastOptions(me).some((o) => /Homing/.test(o.spell.name)), false, 'only with the feat');
}
// Mental Balm: the player picks who is soothed, and the cantrip may lift their fear.
{
  const me = withFeat(psychic('The Tangible Dream'), 'Mental Balm'), ally = creature({ id: 'ally', side: 'pc', name: 'Ally', x: 7 });
  const balm = (state: Combatant[], choice: Record<string, string> | undefined, targets = ['ally'], d20 = 12) => {
    const option = buildCastOptions(state[0]).find((o) => o.balm)!, g = geometry('hero').strike!, spell = option.spell, start = initialCombatantSnapshot(state);
    const request = compiledEffectSpellRequest('balm', { actorId: 'hero', optionKey: option.key, rank: spell.rank, actionCost: 1 }, targets);
    return executeCompiledEffectSpell(start, { ...request, choices: { ...request.choices!, ...(choice ? { mentalBalm: choice } : {}) } }, 0, g, rolls(d20), spell);
  };
  const eased = balm([me, ally], { recipientId: 'ally' });
  assert.equal(eased.status, 'completed', JSON.stringify(eased));
  const after = eased.snapshot.state[1];
  assert.deepEqual([after.conditions.map((c) => c.name).sort(), fp(eased.snapshot.state[0])], [['Magic Shield', 'Mental Balm'], fp(me) - 1]);
  const will = (traits: string[]) => resolveRolledEffectSave(after, 'will', 10, 20, traits).rollTotal;
  assert.deepEqual([will(['emotion', 'mental']) - will(['mental'])], [2]);
  const scared = { ...ally, conditions: [{ name: 'Frightened' as const, value: 2, sourceId: 'foe', applicationId: 'fear', counteractTarget: { kind: 'spell' as const, rank: 2, dc: 18 } }] };
  assert.deepEqual(balm([me, scared, creature()], { recipientId: 'ally', counteract: 'Frightened' }).snapshot.state[1].conditions.some((c) => c.name === 'Frightened'), false);
  assert.deepEqual(balm([me, scared, creature()], { recipientId: 'ally', counteract: 'Frightened' }, ['ally'], 2).snapshot.state[1].conditions.some((c) => c.name === 'Frightened'), true);
  assert.equal(balm([me, ally], undefined).status, 'rejected', 'the player must pick');
  assert.equal(balm([me, { ...ally, x: 14 }], { recipientId: 'ally' }, ['hero']).status, 'rejected', 'within 30 feet');
}
// Psychic Rapport: a mental spell sharpens the psychic's social checks until their next turn.
{
  const me = withFeat(psychic('The Silent Whisper'), 'Psychic Rapport'), daze = cast([me, creature()], 'Daze (Psi)', ['foe']);
  assert.equal(getEffectiveSkill(daze.me, 'deception') - getEffectiveSkill(me, 'deception'), 1);
  assert.equal(getEffectiveSkill(daze.me, 'performance'), getEffectiveSkill(me, 'performance'));
  const theirs = endTurn(daze.state, 'hero');
  assert.equal(getEffectiveSkill(theirs[0], 'deception') - getEffectiveSkill(me, 'deception'), 1);
  assert.equal(getEffectiveSkill(endTurn(theirs, 'foe')[0], 'deception'), getEffectiveSkill(me, 'deception'));
}
// Ancestral Mind: a heritage's innate cantrip is cast with the psychic's own attribute.
{
  const own = { name: 'Psychic (Occult)', tradition: 'occult' as const, castingType: 'spontaneous' as const, ability: 'int' as const, attackBonus: 10, spellDC: 20, slotsMax: {}, slotsUsed: {}, spells: [] };
  const innate = { ...own, name: 'Seer Elf (Innate)', tradition: 'arcane' as const, castingType: 'innate' as const, ability: 'cha' as const, attackBonus: 7, spellDC: 17 };
  const feats = [{ id: 'a', publishedFeatSourceId: 'feats:PGi1EtcZMolnNA1M', name: 'Ancestral Mind', category: 'Class' as const, level: 1, summary: '', ruleStatus: 'resolved' as const }];
  const [, changed] = withAncestralMind({ className: 'Psychic', heritage: 'Seer Elf', feats }, [own, innate]);
  assert.deepEqual([changed.tradition, changed.ability, changed.spellDC], ['occult', 'int', 20]);
  assert.equal(withAncestralMind({ className: 'Psychic', heritage: 'Seer Elf', feats: [] }, [own, innate])[1], innate);
}
// Distortion Lens: shots through it reach farther for allies and less far for enemies.
{
  const bow = { id: 'bow', name: 'Bow', attackBonus: 10, damageDice: 1, damageDie: 6, damageBonus: 0, damageType: 'piercing', traits: [], isRanged: true, rangeIncrementFt: 20, reachFt: 5, propertyRunes: [], potencyBonus: 0, reload: 0, category: 'martial', group: 'bow', loaded: true } as unknown as Combatant['weapons'][number];
  const me = psychic('The Unbound Step'), archer = creature({ id: 'archer', side: 'pc', name: 'Archer', x: 5, y: 7, speedFt: 25, weapons: [bow] }), foe = creature({ x: 11, y: 7, speedFt: 25, weapons: [bow] });
  const laid = cast([me, archer, foe], 'Distortion Lens', [], { aims: [{ x: 8, y: 8 }] }), zone = laid.me.temporaryTerrain![0];
  assert.deepEqual([zone.cells.length, zone.lens, zone.place, fp(laid.me)], [4, { ft: 10 }, { x: 8, y: 8 }, fp(me)]);
  const penalty = (state: Combatant[], from: string, to: string) => getEffectiveAttackBonus(state.find((c) => c.id === from)!, bow, state.find((c) => c.id === to)!, 0, { tileMap, combatants: state }).modifierTrace.find((t) => t.modifier.source === 'Range')?.modifier.value ?? 0;
  const open = [me, archer, foe];
  assert.deepEqual([penalty(open, 'archer', 'foe'), penalty(laid.state, 'archer', 'foe')], [-2, 0]);
  assert.deepEqual([penalty(open, 'foe', 'archer'), penalty(laid.state, 'foe', 'archer')], [-2, -2], '40 feet is still the second increment');
  const near = (x: number, state = laid.state) => state.map((c) => (c.id === 'foe' ? { ...c, x } : c));
  assert.deepEqual([penalty(near(10), 'foe', 'archer'), penalty(near(9), 'foe', 'archer'), penalty(near(8), 'foe', 'archer')], [-2, -2, 0], 'an enemy in the lens shoots as usual');
  assert.equal(penalty(near(9).map((c) => (c.id === 'archer' ? { ...c, y: 12 } : c)), 'foe', 'archer'), -4, 'aslant through a corner of it');
  const shot = (state: Combatant[], from: string, to: string) => act(state, strikeRequest('shot', from, to, 'bow'), { d20: 20, turnOwnerId: from }).lost(to) > 0;
  const long = open.map((c) => (c.id === 'foe' ? { ...c, x: 5, y: 7 } : c.id === 'archer' ? { ...c, x: 23, y: 7 } : c)).map((c) => ({ ...c, weapons: [{ ...bow, rangeIncrementFt: 15 }] }));
  const lens = cast([me, ...long.slice(1)], 'Distortion Lens', [], { aims: [{ x: 8, y: 8 }] }).state;
  assert.ok(shot([lens[0], { ...lens[1], weapons: long[1].weapons }, lens[2]], 'archer', 'foe'), '90 feet counts as 80');
  assert.throws(() => shot([lens[0], lens[1], { ...lens[2], weapons: long[2].weapons }], 'foe', 'archer'));
  assert.ok(shot([{ ...lens[0], temporaryTerrain: undefined }, lens[1], { ...lens[2], weapons: long[2].weapons }], 'foe', 'archer'));
  // Sustained, it goes where its caster wants; another lens replaces it.
  assert.equal(sustainableTerrain(laid.state, encounter, 'hero').length, 1);
  const moved = act(laid.state, sustainTerrainRequest('keep', 'hero', zone.id, { to: { x: 6, y: 9 } }));
  assert.deepEqual([moved.at('hero').temporaryTerrain![0].place, sustainableTerrain(moved.state, encounter, 'hero').length], [{ x: 6, y: 9 }, 0]);
  assert.throws(() => act(laid.state, sustainTerrainRequest('far', 'hero', zone.id, { to: { x: 20, y: 9 } })));
  assert.deepEqual(cast(laid.state, 'Distortion Lens', [], { aims: [{ x: 9, y: 4 }] }).me.temporaryTerrain!.map((z) => z.place), [{ x: 9, y: 4 }]);
  const kept = endTurn(endTurn(laid.state, 'hero'), 'foe');
  assert.equal(kept[0].temporaryTerrain!.length, 1);
  assert.equal(endTurn(kept, 'hero')[0].temporaryTerrain, undefined, 'it ends unless Sustained');
  // Amped, it stays put: allies slip through it and enemies slog.
  const fixed = cast([me, archer, foe], 'Distortion Lens (Amp)', [], { aims: [{ x: 8, y: 8 }] });
  assert.deepEqual([fixed.me.temporaryTerrain![0].lens, sustainableTerrain(fixed.state, encounter, 'hero').length, fp(fixed.me)], [{ ft: 10, fixed: true }, 0, fp(me) - 1]);
  const reach = (id: string, state = fixed.state) => computeReachableCells(state.find((c) => c.id === id)!, encounter, tileMap, state, 'stride');
  assert.deepEqual([reach('archer').get('9,7')?.cost, reach('archer', open).get('9,7')?.cost], [10, 20]);
  assert.deepEqual([reach('foe').get('8,7')?.cost, reach('foe', open).get('8,7')?.cost], [20, 15]);
  const through = act(fixed.state, moveRequest('through', 'archer', 'stride', 12, 8), { turnOwnerId: 'archer' });
  assert.deepEqual([through.at('archer').x, reach('archer', open).has('12,8')], [12, false]);
  const inside = act(fixed.state.map((c) => (c.id === 'archer' ? { ...c, x: 6 } : c)), moveRequest('in', 'archer', 'stride', 7, 7), { turnOwnerId: 'archer' });
  assert.equal(inside.at('archer').x, 7, 'a move that ends in the lens');
  let year = fixed.state; for (let round = 1; round < 9; round++) year = endTurn(year, 'hero', round);
  assert.equal(year[0].temporaryTerrain?.length, 1);
}
// Figment: The Tangible Dream casts its Create a Diversion from 60 feet.
{
  const me = psychic('The Tangible Dream'), fooled = cast([me, creature({ x: 16 })], 'Figment (Psi)', ['foe'], { d20: 19 });
  assert.ok(fooled.me.conditions.some((c) => c.name === 'Hidden' || c.affectedIds?.includes('foe')), JSON.stringify(fooled.me.conditions));
  assert.throws(() => cast([me, creature({ x: 18 })], 'Figment (Psi)', ['foe'], { d20: 19 }));
}
assert.ok(encounter);
console.log('Psychic psi cantrips and amps in play');
{
  // Psi Strikes: after any spell, or after unleashing the psyche, one weapon deals 1d6 more force damage.
  const row = bespellRow('Psi Strikes')!, me = withFeat(psychic('The Tangible Dream'), 'Psi Strikes'), w = me.weapons[0], foe = creature({ x: 6 });
  const siphon = (state: Combatant[]) => act(state, bespellStrikesRequest('psi', 'hero', w.id, 'force', row));
  assert.match(bespellIssue(me, w.id, 'force', 'hero', row) ?? '', /most recent action/);
  const afterCast = cast([me, foe], 'Imaginary Weapon', ['foe'], { choice: 'no-push' }).at('hero');
  const mark = siphon([afterCast, foe]).at('hero').conditions.find((c) => c.name === 'Bespelled Strikes');
  assert.deepEqual([mark?.weaponId, mark?.damageType, mark?.expiresAt], [w.id, 'force', 'end']);
  assert.equal(bespellStrikeDamage(siphon([afterCast, foe]).at('hero'), w)?.extraSpellDamage?.formula, '1d6');
  const loose = unleashPsyche({ ...me, psychicPsyche: { castThisTurn: false, window: true, activeTurns: 0, recoveryTurns: 0 } });
  let state = [...siphon([loose, foe]).state];
  const has = () => state.find((c) => c.id === 'hero')!.conditions.some((c) => c.name === 'Bespelled Strikes');
  assert.equal(has(), true);
  const round = () => { for (const id of ['hero', 'foe']) state = [...endTurn(state, id)]; };
  round(); assert.equal(has(), true, 'the psyche is still unleashed on the next turn');
  round(); assert.equal(has(), false, 'and has subsided on the one after');
}
