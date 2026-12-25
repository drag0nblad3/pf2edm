import assert from 'node:assert/strict';
import type { Combatant, PendingHeroReroll } from '../src/types/pf2e';
import { demoralizeRequest } from '../src/lib/rules/integration/ordinaryTacticalActions';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { reconcileReachBoundConditions } from '../src/lib/rules/combat/conditionState';
import { warpSquares } from '../src/lib/rules/integration/warpSpace';
import { packSeekRequest } from '../src/lib/rules/integration/packAnimalSeek';
import { createBoardCheckActions } from '../src/lib/rules/integration/boardCheckActions';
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
// Guidance's amp also lifts an ally's spell attack, skill check or Perception check.
{
  const seer = psychic('The Infinite Eye', 4, { id: 'seer', name: 'Seer', x: 6, y: 6 }), me = psychic('The Unbound Step');
  const take = (choices: readonly { id: string; actionId?: string }[]) => choices.find((c) => c.actionId === 'reaction:amped-guidance')?.id ?? null, no = () => null;
  const total = cast([me, creature({ ac: 5 })], 'Phase Bolt (Psi)', ['foe'], { d20: 10 }).snapshot.receipts.at(-1)!.events.find((e) => e.data.kind === 'attack')!.data.total as number;
  const bolt = (ac: number, answer: typeof take, state = [me, seer]) => cast([...state, creature({ ac })], 'Phase Bolt (Psi)', ['foe'], { d20: 10, answer });
  const hit = bolt(total + 1, take);
  assert.ok(hit.lost('foe') > 0);
  assert.deepEqual([fp(hit.at('seer')), hit.at('seer').reactionAvailable, hit.me.attacksThisTurn], [fp(seer) - 1, false, 1]);
  const missed = bolt(total + 1, no);
  assert.deepEqual([missed.lost('foe'), fp(missed.at('seer')), missed.at('seer').reactionAvailable, missed.me.attacksThisTurn], [0, fp(seer), true, 1]);
  assert.equal(fp(bolt(total + 2, take).at('seer')), fp(seer), 'a bonus that turns nothing is not offered');
  // +2 once the cantrip is 6th rank.
  assert.ok(bolt(total + 2, take, [me, { ...seer, level: 11 }]).lost('foe') > 0);
  // It follows a Hero Point: the reroll fails too, then Guidance lifts it.
  const offers: string[] = [], both = bolt(total + 1, (c) => (offers.push(c[0].actionId!), c[0].id), [{ ...me, heroPoints: 1 }, seer]);
  assert.deepEqual([offers, both.me.heroPoints, fp(both.at('seer')), both.lost('foe') > 0], [['fortune:hero-point', 'reaction:amped-guidance'], 0, fp(seer) - 1, true]);

  const frighten = (will: number, answer?: typeof take, state = [me, seer]) => act([...state, creature({ x: 7, saves: { fortitude: 6, reflex: 6, will } })], demoralizeRequest('d', 'hero', 'foe'), { d20: 10, windows: true, answer });
  const roll = frighten(0).snapshot.receipts.at(-1)!.events.find((e) => e.data.kind === 'demoralize')!.data.total as number;
  const cowed = frighten(roll - 9, take);
  assert.deepEqual([has(cowed.at('foe'), 'Frightened'), fp(cowed.at('seer')), cowed.at('seer').reactionAvailable], [true, fp(seer) - 1, false]);
  assert.deepEqual([has(frighten(roll - 9).at('foe'), 'Frightened'), fp(frighten(roll - 8, take).at('seer'))], [false, fp(seer)]);

  const hidden = (stealth: number, answer?: typeof take) => act([me, seer, creature({ x: 7, skills: { stealth } as never, conditions: [{ name: 'Hidden', vsId: 'hero' }] })], packSeekRequest('s', 'hero'), { d20: 10, windows: true, answer });
  const found = (r: ReturnType<typeof hidden>) => !has(r.at('foe'), 'Hidden');
  const edge = Array.from({ length: 30 }, (_, n) => n).find((n) => !found(hidden(n)))!;
  assert.deepEqual([found(hidden(edge)), found(hidden(edge, take)), fp(hidden(edge, take).at('seer')), found(hidden(edge + 1, take))], [false, true, fp(seer) - 1, false]);
}
// The board's own checks (maneuvers, Escape, Hide, Recall Knowledge) prompt the same way.
{
  const seer = psychic('The Infinite Eye', 4, { id: 'seer', name: 'Seer', x: 6, y: 6 }), me = psychic('The Unbound Step', 4, { heroPoints: 1 });
  let state: readonly Combatant[] = [me, seer], prompt: PendingHeroReroll | null = null, mod = 5; const shown: string[] = [], settled: number[] = [];
  const { runChecksWithHeroPoints } = createBoardCheckActions({ combatants: [...state], tileMap, setCombatants: (u) => { state = u([...state]); }, setPendingHeroReroll: (p) => { prompt = p; if (p) shown.push(p.guidance ?? 'hero'); }, pushLog: () => {} });
  const run = (dc: number) => runChecksWithHeroPoints([{ pc: me, label: 'Trip', dc, nat: 10, totalOf: (n) => n + mod, degreeOf: (n) => (n + mod >= dc ? 'success' : 'failure'), apply: (n) => settled.push(n + mod), guided: { gain: (b) => b.value, add: (g) => { mod += g; } } }]);
  run(16); prompt!.onKeep!();
  assert.deepEqual([shown, settled, mod], [['hero', 'open'], [], 5]);
  prompt!.luckOptions![0].onUse(); prompt!.onKeep!();
  assert.deepEqual([settled, fp(state[1]), state[1].reactionAvailable, state[0].heroPoints], [[16], fp(seer) - 1, false, 1]);
  run(17); prompt!.onKeep!();
  assert.deepEqual([settled, shown.length], [[16, 16], 3], 'the reaction is spent');
}
const withFeat = (c: Combatant, name: string, id: string): Combatant => ({ ...c, feats: [...(c.feats ?? []), { id, publishedFeatSourceId: id, name, category: 'Class', level: 4, summary: '' }] as Combatant['feats'] });
// Warp Space: the cantrip is measured from a square the psychic picks.
{
  const me = withFeat(psychic('The Unbound Step'), 'Warp Space', 'feats:eJPu2Sj7XYCM0h0R'), amp = 'Warp Space', from = { x: 11, y: 5 };
  assert.ok(!buildCastOptions(psychic('The Unbound Step') as never).some((o) => o.ampFeat === amp));
  const offered = buildCastOptions(me as never).filter((o) => o.ampFeat === amp).map((o) => o.spell.name);
  assert.ok(offered.includes('Phase Bolt (Psi)') && !offered.some((n) => n.startsWith('Warp Step')), offered.join());
  // 85 feet away: out of Phase Bolt's 60 feet, but 55 feet from the square.
  const far = creature({ x: 22, ac: 10 });
  assert.throws(() => cast([me, far], 'Phase Bolt (Psi)', ['foe'], { d20: 12 }));
  const hit = cast([me, far], 'Phase Bolt (Psi)', ['foe'], { d20: 12, amp, from });
  assert.ok(hit.lost('foe') > 0);
  assert.deepEqual([hit.me.x, fp(hit.me)], [5, fp(me) - 1]);
  assert.throws(() => cast([me, far], 'Phase Bolt (Psi)', ['foe'], { amp, from: { x: 12, y: 5 } }), /30 feet/);
  assert.throws(() => cast([me, creature()], 'Phase Bolt (Psi)', ['foe'], { amp }), /30 feet/);
  assert.throws(() => cast([me, creature()], 'Phase Bolt (Psi)', ['foe'], { from }), /30 feet/);
  // The target hides behind a wall; from the square there is no wall, and no cover either.
  const total = (r: ReturnType<typeof cast>) => { const e = r.snapshot.receipts.at(-1)!.events.find((x) => x.data.kind === 'attack')!; return e.data.dc as number; };
  const near = creature({ x: 10, y: 5 }), open = total(cast([me, near], 'Phase Bolt (Psi)', ['foe'], { d20: 12 })), kept = new Map(tileMap);
  try {
    for (let y = 0; y < 8; y++) tileMap.set('8,' + y, { ...tileMap.get('8,' + y)!, terrain: 'wall' } as never);
    assert.throws(() => cast([me, near], 'Phase Bolt (Psi)', ['foe']));
    assert.throws(() => cast([me, near], 'Phase Bolt (Psi)', ['foe'], { amp, from: { x: 10, y: 6 } }), /30 feet/, 'the square itself must be in sight');
    assert.equal(total(cast([me, near], 'Phase Bolt (Psi)', ['foe'], { d20: 12, amp, from: { x: 8, y: 9 } })), open);
    assert.ok(warpSquares(me, geometry('hero').strike!).every((p) => p.x < 8 || p.y >= 8));
  } finally { for (const [k, v] of kept) tileMap.set(k, v); }
}
// Astral Tether passes along what an amp would give the psychic.
{
  const me = withFeat(psychic('The Oscillating Wave'), 'Astral Tether', 'feats:sM3nmDi3PHWI64SH'), ally = hero('Fighter', 4, {}, { id: 'ally', name: 'Ally', x: 7, y: 7 }), foe = creature();
  const tied = act([me, ally, foe], l4ClassFeatRequest('t', 'hero', 'feats:sM3nmDi3PHWI64SH', ['ally']));
  assert.ok(has(tied.at('ally'), 'Astral Tether'));
  assert.equal(tied.me.actionsRemaining, 2);
  const temp = (r: ReturnType<typeof cast>) => [r.me.tempHp > 0, r.at('ally').tempHp > 0];
  assert.deepEqual(temp(cast([...tied.state], 'Frostbite (Amp)', ['foe'], { d20: 5 })), [true, false]);
  assert.deepEqual(temp(cast([...tied.state], 'Frostbite (Amp)', ['foe'], { d20: 5, choices: { tether: true } })), [false, true]);
  assert.throws(() => cast([me, ally, foe], 'Frostbite (Amp)', ['foe'], { choices: { tether: true } }));
  assert.throws(() => cast([...tied.state], 'Ignition (Amp)', ['foe'], { choices: { tether: true } }), 'it alters the spell');
  const seer = withFeat(psychic('The Infinite Eye'), 'Astral Tether', 'feats:sM3nmDi3PHWI64SH'), armed = creature({ weapons: [{ id: 'axe', name: 'Axe', weaponCategory: 'martial', traits: [], potency: 1, propertyRunes: [], isRanged: false, reachFt: 5 }] as never });
  const sensed = cast([...act([seer, ally, armed], l4ClassFeatRequest('t', 'hero', 'feats:sM3nmDi3PHWI64SH', ['ally'])).state], 'Detect Magic (Amp)', ['hero'], { choices: { tether: true } });
  assert.deepEqual([has(sensed.me, 'Detected Magic'), has(sensed.at('ally'), 'Detected Magic')], [false, true]);
  // It ends with distance, unconsciousness or a new tether.
  const held = (over: Partial<Combatant>, mine: Partial<Combatant> = {}) => has(reconcileReachBoundConditions(tied.state.map((c) => (c.id === 'ally' ? { ...c, ...over } : c.id === 'hero' ? { ...c, ...mine } : c)))[1], 'Astral Tether');
  assert.deepEqual([held({}), held({ x: 17, y: 5 }), held({ x: 18, y: 5 }), held({}, { currentHp: 0 })], [true, true, false, false]);
  const other = { ...ally, id: 'other', x: 6, y: 7 }, moved = act([...tied.state, other], l4ClassFeatRequest('t2', 'hero', 'feats:sM3nmDi3PHWI64SH', ['other']));
  assert.deepEqual([has(moved.at('ally'), 'Astral Tether'), has(moved.at('other'), 'Astral Tether')], [false, true]);
  assert.throws(() => act([me, { ...ally, x: 18, y: 5 }], l4ClassFeatRequest('t', 'hero', 'feats:sM3nmDi3PHWI64SH', ['ally'])));
}
console.log('Psychic amps that place, sense, take and speak');
