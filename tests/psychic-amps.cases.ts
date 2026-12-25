import assert from 'node:assert/strict';
import type { Combatant } from '../src/types/pf2e';
import { strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { act, cast, creature, encounter, endTurn, hero, tileMap } from './support/castingBoard';
import { isOffGuardAgainst } from '../src/lib/rules/combat/defensiveGeometry';
import { combatActionRestrictions } from '../src/lib/rules/integration/combatConditionProjection';
import { originScopedCheckModifiers } from '../src/lib/rules/integration/combatConditionModifiers';
import { illusionSquares } from '../src/lib/rules/integration/nativePsychicLeaves';
import { validateSpellPoint, validateSpellReach } from '../src/lib/rules/integration/spellTargeting';
import { buildCastOptions } from '../src/lib/spellcasting';
import { geometry } from './support/castingBoard';

const psychic = (mind: string, level = 4, over: Partial<Combatant> = {}) => hero('Psychic', level, { subclassName: mind, selectedCantrips: [], selectedRank1Spells: [], selectedRank2Spells: [] }, over);
const fp = (c: Combatant) => c.focusPointsCurrent ?? 0;
const has = (c: Combatant, name: string) => c.conditions.some((k) => k.name === name);
const nextRound = (state: Combatant[]) => { let s = state; for (const id of ['hero', 'foe']) s = [...endTurn(s, id)]; return s; };
/** A new turn's worth of actions, without passing time. */
const fresh = (state: readonly Combatant[]) => state.map((c) => ({ ...c, actionsRemaining: 3 }));

// Phase Bolt's amp: a critical hit keeps teleportation from the target until the caster's next turn.
{
  const me = psychic('The Unbound Step'), foe = creature();
  const hit = cast([me, foe], 'Phase Bolt (Amp)', ['foe'], { d20: 12 }), crit = cast([me, foe], 'Phase Bolt (Amp)', ['foe'], { d20: 20 });
  const blocked = (c: Combatant) => combatActionRestrictions(c, { id: 'spell', traits: ['teleportation'] }).length > 0;
  assert.deepEqual([blocked(hit.at('foe')), blocked(crit.at('foe'))], [false, true]);
  assert.equal(combatActionRestrictions(crit.at('foe'), { id: 'stride', traits: ['move'] }).length, 0);
  assert.equal(has(nextRound(crit.state as Combatant[])[1], 'Teleport Blocked'), false, 'it ends as the next turn starts');
}
// Figment's amp: an illusion opposite the attacker flanks for one melee attack.
{
  const me = psychic('The Tangible Dream', 4, { x: 8, y: 5 }), foe = creature({ x: 9, y: 5, ac: 10 }), blade = me.weapons.find((w) => !w.isRanged)!;
  const at = (x: number, y: number, divert: boolean) => ({ illusion: { x, y, divert } });
  const flanked = (s: readonly Combatant[]) => isOffGuardAgainst(s.find((c) => c.id === 'foe')!, s.find((c) => c.id === 'hero')!, [...s], true).offGuard;
  const placed = cast([me, foe], 'Figment (Amp)', ['foe'], { choices: at(10, 5, false) });
  assert.equal(fp(placed.me), fp(me) - 1);
  assert.equal(flanked([me, foe]), false);
  assert.equal(flanked(placed.state), true);
  assert.equal(isOffGuardAgainst(placed.at('foe'), placed.me, [...placed.state], false).offGuard, false, 'not against ranged attacks');
  const struck = act([...placed.state], strikeRequest('s', 'hero', 'foe', blade.id), { d20: 12 });
  assert.equal(flanked(struck.state), false, 'one melee attack uses it up');
  assert.equal(flanked(nextRound([...placed.state])), false, 'it is gone by the next turn');
  // The diversion rides along, and a creature it fails against disbelieves.
  const fooled = cast([me, foe], 'Figment (Amp)', ['foe'], { choices: at(10, 5, true), d20: 19 }), seen = cast([me, foe], 'Figment (Amp)', ['foe'], { choices: at(10, 5, true), d20: 1 });
  assert.deepEqual([has(fooled.at('foe'), 'Disbelieves Figment'), has(seen.at('foe'), 'Disbelieves Figment')], [false, true]);
  assert.equal(flanked(seen.state), false);
  // Sustain moves it, spends no Focus Point, and cannot fool a creature that disbelieves.
  const again = fresh(nextRound([...struck.state])), moved = cast(again, 'Figment (Amp)', ['foe'], { choices: at(10, 5, false), sustain: true });
  assert.equal(fp(moved.me), fp(again[0]));
  assert.equal(flanked(moved.state), true);
  assert.throws(() => cast(fresh(seen.state), 'Figment (Amp)', ['foe'], { choices: at(10, 5, true), sustain: true }), /disbelieves/);
  // Only an unoccupied square in range will do, and one must be chosen.
  assert.throws(() => cast([me, foe], 'Figment (Amp)', ['foe'], { choices: at(9, 5, false) }));
  assert.throws(() => cast([me, foe], 'Figment (Amp)', ['foe'], {}));
  const squares = illusionSquares([me, foe], 'hero', 60, geometry('hero').strike!);
  assert.ok(squares.length > 50 && !squares.some((p) => p.x === 9 && p.y === 5 || p.x === 8 && p.y === 5));
}
// The plain figment can be Sustained for another diversion too, by any caster.
{
  const me = psychic('The Tangible Dream'), foe = creature(), once = cast([me, foe], 'Figment (Psi)', ['foe'], { d20: 19 });
  const twice = cast(fresh(once.state), 'Figment (Psi)', ['foe'], { d20: 19, sustain: true });
  assert.equal(twice.me.actionsRemaining, 2);
}
// Detect Magic finds enemies' magic; its amp steels the caster against each of them.
{
  const me = psychic('The Infinite Eye'), rune = { id: 'axe', name: 'Axe', weaponCategory: 'martial', traits: [], potency: 1, propertyRunes: [], isRanged: false, reachFt: 5 } as unknown as Combatant['weapons'][number];
  const armed = creature({ weapons: [rune] }), plain = creature({ id: 'plain', y: 6 }), far = creature({ id: 'far', x: 13, weapons: [rune] });
  const found = (s: ReturnType<typeof cast>) => (s.snapshot.receipts.at(-1)!.changes.find((c) => c.type === 'primitive.native-magic-sense')!.data.found as { id: string }[]).map((f) => f.id);
  const psi = cast([me, armed, plain, far], 'Detect Magic (Psi)', ['hero']);
  assert.deepEqual(found(psi), ['foe']);
  const bonus = (c: Combatant, from: string, magical = true) => originScopedCheckModifiers(c, 'will', from, [], magical).reduce((n, m) => n + m.value, 0);
  assert.equal(bonus(psi.me, 'foe'), 0);
  const amp = cast([me, armed, plain, far], 'Detect Magic (Amp)', ['hero']);
  assert.deepEqual([bonus(amp.me, 'foe'), bonus(amp.me, 'foe', false), bonus(amp.me, 'plain'), bonus(amp.me, 'far')], [1, 0, 0, 0]);
  assert.equal(originScopedCheckModifiers(amp.me, 'reflex', 'foe', [], true)[0]?.value, 1);
  assert.equal(bonus(cast([psychic('The Infinite Eye', 13), armed], 'Detect Magic (Amp)', ['hero']).me, 'foe'), 2);
  let later = amp.state.filter((c) => c.id === 'hero' || c.id === 'foe'); for (let i = 0; i < 3; i++) later = nextRound(later);
  assert.equal(bonus(later[0], 'foe'), 0, 'three rounds');
}
// Telekinetic Hand's amp, from 4th rank: a Disarm. The hand keeps what it knocks loose.
{
  const low = psychic('The Distant Grasp'), me = psychic('The Distant Grasp', 7), sword = { id: 'sword', name: 'Sword', weaponCategory: 'martial', group: 'sword', traits: [], propertyRunes: [], isRanged: false, reachFt: 5, handsRequired: 1, attackBonus: 8, damageDice: 1, damageDie: 8, damageBonus: 2, damageType: 'slashing' } as unknown as Combatant['weapons'][number];
  const foe = creature({ weapons: [sword], size: 'Medium' });
  assert.throws(() => cast([low, foe], 'Telekinetic Hand (Amp)', ['foe'], { choice: 'disarm' }));
  const slowed = cast([me, foe], 'Telekinetic Hand (Amp)', ['foe'], { choice: 'disarm', d20: 10 });
  assert.equal(slowed.at('foe').conditions.find((c) => c.name === 'Disarmed')?.value, 1, JSON.stringify(slowed.at('foe').conditions));
  assert.ok(slowed.at('foe').compiledEffects?.groups.length, 'still held');
  const taken = cast([me, foe], 'Telekinetic Hand (Amp)', ['foe'], { choice: 'disarm', d20: 20 });
  assert.equal(taken.at('foe').conditions.find((c) => c.name === 'Disarmed')?.value, 2);
  assert.ok(!taken.at('foe').compiledEffects?.groups.length, 'the hold ends');
  assert.equal(taken.me.conditions.filter((c) => c.carriesFromId === 'foe').length, 1);
  assert.equal(taken.me.conditions.some((c) => c.repeatCast), false, 'nothing left to Shove');
}
// Message reaches anyone, and around corners; the amp's move is still the target's own reaction.
{
  const me = psychic('The Silent Whisper'), foe = creature();
  assert.equal(cast([me, foe], 'Message (Psi)', ['foe']).me.actionsRemaining, 2);
  assert.equal(cast([me, foe], 'Message (Amp)', ['foe']).at('foe').reactionAvailable, true);
  const walled = new Map(tileMap); for (let y = 0; y < 10; y++) walled.set('7,' + y, { ...walled.get('7,' + y)!, terrain: 'wall' } as never);
  const spell = buildCastOptions(me as never).find((o) => o.spell.name === 'Message (Psi)')!.spell, reach = (ft: number, s = spell) => validateSpellReach(s, me, foe, ft, encounter, walled).ok;
  assert.equal(validateSpellPoint(me, foe, 120, encounter, walled).ok, false);
  assert.deepEqual([reach(120), reach(30), reach(120, { ...spell, publishedSpellSourceId: 'spells:none' })], [true, false, false]);
}
console.log('Psychic amps that place, sense, take and speak');
