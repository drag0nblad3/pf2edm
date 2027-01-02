import assert from 'node:assert/strict';
import { act, creature, endTurn, hero } from './support/castingBoard';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import { strikeIntoManeuverRequest } from '../src/lib/rules/integration/strikeIntoManeuver';

// Fighter, rogue and barbarian feats of levels 6 and 8.
const arm = (o: Partial<WeaponAttack> = {}) => ({ id: 'w', name: 'Longsword', attackBonus: 18, damageDice: 2, damageDie: 8, damageBonus: 4, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [], weaponCategory: 'martial', group: 'sword', handsRequired: 1, ...o }) as unknown as WeaponAttack;
const with1 = (className: string, feats: string[], w: Partial<WeaponAttack> = {}, over: Partial<Combatant> = {}, draft: Record<string, unknown> = {}) => {
  const me = hero(className, 8, { selectedFeats: feats, ...draft }, { weapons: [arm(w)], heldWeaponHands: { w: w.handsRequired === 2 ? 2 : 1 }, freeHands: w.handsRequired === 2 ? 0 : 1, ...over });
  for (const f of feats) assert.ok(me.feats?.some((x) => x.name === f && x.publishedFeatSourceId), className + ' has ' + f);
  return me;
};
const foe = (o: Partial<Combatant> = {}) => creature({ x: 6, level: 8, ac: 20, ...o });
const value = (c: Combatant, name: string) => c.conditions.find((k) => k.name === name)?.value;
const has = (c: Combatant, name: string) => c.conditions.some((k) => k.name === name);
const raging = { conditions: [{ name: 'Raging' as const, durationRounds: 10 }] };
let n = 0;
const variant = (state: Combatant[], id: string, o: Parameters<typeof act>[2] = {}) => act(state, strikeVariantRequest('v' + ++n, 'hero', id, 'foe', 'w'), o);
const refuses = (state: Combatant[], id: string, why: RegExp) => assert.throws(() => variant(state, id), why);

{
  // Advantageous Assault: +2 dice, +2 more in two hands, and that much on a failure.
  const id = 'feats:Y8Rdt4gHBGAUf2zL', two = with1('Fighter', ['Advantageous Assault'], { handsRequired: 2 }, { attacksThisTurn: 1 }), held = foe({ ac: 30, conditions: [{ name: 'Prone' }] });
  refuses([two, foe()], id, /prone/);
  refuses([{ ...two, attacksThisTurn: 0 }, held], id, /earlier attack|MAP|press/i);
  assert.equal(variant([two, held], id, { d20: 10 }).lost('foe'), 4);
  assert.equal(variant([two, held], id, { d20: 2 }).lost('foe'), 0);
  const plain = variant([two, { ...held, ac: 20 }], id, { d20: 10 }).lost('foe'), one = with1('Fighter', ['Advantageous Assault'], {}, { attacksThisTurn: 1 });
  assert.equal(plain - variant([one, { ...held, ac: 20 }], id, { d20: 10 }).lost('foe'), 2);
}
{
  // Dazing Blow: bludgeoning damage, then an incapacitation Fortitude save.
  const id = 'feats:2HoDwBAmPIAoKUVF', me = with1('Fighter', ['Dazing Blow'], {}, { attacksThisTurn: 1 }), held = foe({ conditions: [{ name: 'Grabbed', sourceId: 'hero' }], weaknesses: [{ type: 'bludgeoning', value: 20 }] as never });
  refuses([me, foe()], id, /Grabbed/);
  const hit = variant([me, held], id, { d20: [14, 2] });
  assert.ok(hit.lost('foe') > 25 && value(hit.at('foe'), 'Stunned') === 3, String(hit.lost('foe')));
  assert.equal(value(variant([me, { ...held, level: 20 }], id, { d20: [14, 2] }).at('foe'), 'Stunned'), 2);
}
{
  // Shatter Defenses: off-guard as long as the fear lasts, or fear that cannot fade.
  const id = 'feats:zbxqYhmn7KbqR2Sb', me = with1('Fighter', ['Shatter Defenses'], {}, { attacksThisTurn: 1 }), scared = foe({ conditions: [{ name: 'Frightened', value: 1 }] });
  refuses([me, foe()], id, /frightened/);
  const open = variant([me, scared], id, { d20: 14 });
  assert.ok(has(open.at('foe'), 'Off-Guard'));
  const calm = endTurn(endTurn(open.state, 'hero'), 'foe').find((c) => c.id === 'foe')!;
  assert.deepEqual([has(calm, 'Frightened'), has(calm, 'Off-Guard')], [false, false]);
  const stuck = variant([me, { ...scared, conditions: [...scared.conditions, { name: 'Off-Guard' }] }], id, { d20: 14 });
  const after = endTurn(endTurn(stuck.state, 'hero'), 'foe').find((c) => c.id === 'foe')!;
  assert.equal(value(after, 'Frightened'), 1);
}
{
  // Felling Strike brings a flier down; a critical hit keeps it there.
  const id = 'feats:Ad0XBuETAkMD6doj', me = with1('Fighter', ['Felling Strike']), flier = foe({ conditions: [{ name: 'Flying' }] });
  const hit = variant([me, flier], id, { d20: 10 }), crit = variant([me, flier], id, { d20: 20 });
  assert.deepEqual([hit.me.actionsRemaining, has(hit.at('foe'), 'Flying'), has(hit.at('foe'), 'Grounded')], [1, false, false]);
  assert.deepEqual([has(crit.at('foe'), 'Flying'), has(crit.at('foe'), 'Grounded')], [false, true]);
  assert.equal(has(endTurn(endTurn(crit.state, 'hero'), 'foe').find((c) => c.id === 'foe')!, 'Grounded'), true);
}
{
  // Positioning Assault repositions 5 feet at most; Furious Focus keeps a Vicious Swing at one attack.
  const id = 'feats:TEH73yqZBqByO624', me = with1('Fighter', ['Positioning Assault'], { handsRequired: 2 });
  refuses([with1('Fighter', ['Positioning Assault']), foe()], id, /two hands/);
  const go = (x: number, y: number) => act([me, foe()], { ...strikeVariantRequest('p' + ++n, 'hero', id, 'foe', 'w'), choices: { weaponId: 'w', pressMove: { square: { x, y } } } }, { d20: 20 }).at('foe');
  assert.deepEqual([go(6, 4).y, go(6, 4).flatFooted], [4, undefined]);
  assert.equal(go(4, 5).x, 6);
  const swing = 'feats:2xk4jdwcCfmasYfT', plain = with1('Fighter', ['Vicious Swing'], { handsRequired: 2 }), focus = with1('Fighter', ['Vicious Swing', 'Furious Focus'], { handsRequired: 2 }), onehand = with1('Fighter', ['Vicious Swing', 'Furious Focus']);
  assert.deepEqual([plain, focus, onehand].map((a) => variant([a, foe()], swing).me.attacksThisTurn), [2, 1, 2]);
}
{
  // Barbarian: Mage Hunter, Follow-Up Assault and Disarming Assault, all while raging.
  const hunter = 'feats:mqLPCNdCSNyY7gyI', seen = with1('Barbarian', ['Mage Hunter'], {}, { ...raging, witnessedSpellcasters: { foe: 1 } });
  refuses([{ ...seen, witnessedSpellcasters: {} }, foe()], hunter, /Cast a Spell/);
  refuses([{ ...seen, conditions: [] }, foe()], hunter, /rag/i);
  assert.deepEqual([10, 20].map((d20) => value(variant([seen, foe()], hunter, { d20 }).at('foe'), 'Stupefied')), [1, 2]);
  const follow = 'feats:9Q0tPGtOawPTU2TU', me = with1('Barbarian', ['Follow-Up Assault'], {}, raging), strikeMiss = act([me, foe()], { id: 'miss', actorId: 'hero', actionId: 'basic:strike', targetIds: ['foe'], choices: { weaponId: 'w' } }, { d20: 1 });
  refuses([me, foe()], follow, /missed/);
  const again = variant(strikeMiss.state, follow, { d20: 14 }), plain = act(strikeMiss.state, { id: 'plain', actorId: 'hero', actionId: 'basic:strike', targetIds: ['foe'], choices: { weaponId: 'w' } }, { d20: 14 });
  assert.equal(again.lost('foe') - plain.lost('foe'), 2); // forceful, two weapon dice
  const assault = with1('Barbarian', ['Disarming Assault'], {}, { ...raging, skillRanks: { athletics: 6 } as never, skills: { athletics: 18 } });
  const go = (d20: number[], over: Partial<Combatant> = {}) => act([{ ...assault, ...over }, foe({ weapons: [arm({ id: 'fw' })] })], strikeIntoManeuverRequest('d' + ++n, 'hero', 'feats:nL82Dzh0QwkNkJDA', 'foe', 'w', true), { d20 });
  const done = go([15, 20]);
  assert.deepEqual([done.me.actionsRemaining, done.me.attacksThisTurn, done.me.flourishUsed, has(done.at('foe'), 'Disarmed')], [2, 2, true, true], JSON.stringify(done.at('foe').conditions));
  assert.equal(go([1, 20]).me.attacksThisTurn, 1);
  assert.throws(() => go([15], { conditions: [] }), /rag/i);
}
