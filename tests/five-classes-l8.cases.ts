import assert from 'node:assert/strict';
import { act, creature, encounter, endTurn, geometry, hero } from './support/castingBoard';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import { strikeIntoManeuverRequest } from '../src/lib/rules/integration/strikeIntoManeuver';
import { strikeRequest, twoTargetStrikesRequest } from '../src/lib/rules/integration/basicCombatActions';
import { openConditionResponses } from '../src/lib/rules/integration/conditionResponses';
import { settleCombatConditionGrants } from '../src/lib/rules/integration/combatConditionGrants';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { ordinaryAthleticsRequest } from '../src/lib/rules/integration/ordinaryAthleticsActions';
import { applyNativeSaveResponses, resolveNativeSaveResponses, saveResponseData } from '../src/lib/rules/integration/nativeSaveResponses';
import { ancestryBreath } from '../src/lib/rules/integration/dragonbloodBreath';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { archetypeArmorRanks } from '../src/lib/reviewedArmorRanks';
import { RAGE } from '../src/lib/rules/integration/rage';
import { getEnemyKnowledge } from '../src/lib/rules/combat/enemyDeduction';
import { resolveRolledEffectSave } from '../src/lib/rules/combat/statistics';
import { reactiveStrikeCandidates } from '../src/lib/rules/integration/legacyReactiveStrike';

// Fighter, rogue and barbarian feats of levels 6 and 8.
const arm = (o: Partial<WeaponAttack> = {}) => ({ id: 'w', name: 'Longsword', attackBonus: 18, damageDice: 2, damageDie: 8, damageBonus: 4, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [], weaponCategory: 'martial', group: 'sword', handsRequired: 1, ...o }) as unknown as WeaponAttack;
const with1 = (className: string, feats: string[], w: Partial<WeaponAttack> = {}, over: Partial<Combatant> = {}, draft: Record<string, unknown> = {}) => {
  const me = hero(className, 8, { selectedFeats: feats, ...draft }, { weapons: [arm(w)], heldWeaponHands: { w: w.handsRequired === 2 ? 2 : 1 }, freeHands: w.handsRequired === 2 ? 0 : 1, shieldHeld: false, ...over });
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

const board = (state: readonly Combatant[]) => openConditionResponses(state, { encounterId: encounter.id, round: 1, nowSeconds: 1006 }).map((r) => r.name);
const feat = (state: Combatant[], id: string, mode?: string, o: Parameters<typeof act>[2] = {}, targetIds: string[] = []) => act(state, l4ClassFeatRequest('f' + ++n, 'hero', id, targetIds, mode ? { mode } : undefined), o);
const hit = (state: Combatant[], who: string, target: string, weaponId: string, d20: number) => act(state, strikeRequest('s' + ++n, who, target, weaponId), { d20, turnOwnerId: who, windows: who === 'foe' });
const rage = (state: Combatant[], option = 'normal') => act(state, { id: 'r' + ++n, actorId: 'hero', actionId: RAGE, targetIds: [], choices: { mode: option } });
const axe = arm({ id: 'fw', name: 'Axe', attackBonus: 12, damageDice: 1, damageBonus: 0 });
const ally = (o: Partial<Combatant> = {}) => ({ ...hero('Cleric', 8), id: 'ally', name: 'Ally', x: 6, y: 6, weapons: [arm({ id: 'aw' })], heldWeaponHands: { aw: 1 }, ...o }) as Combatant;

{
  // Cleave, only when the Strike fells the enemy and only while raging.
  const cleave = 'feats:GE96a0UGPYM74qjI', me = with1('Barbarian', ['Cleave'], {}, raging), second = foe({ id: 'foe2', y: 6 });
  const down = hit([me, foe({ currentHp: 5 }), second], 'hero', 'foe', 'w', 15);
  assert.deepEqual(board(down.state), ['Cleave']);
  const blow = feat(down.state, cleave, 'strike:foe2:w', { d20: 15 });
  assert.ok(blow.lost('foe2') > 0 && !blow.me.reactionAvailable && blow.me.attacksThisTurn === 2);
  assert.deepEqual([board(blow.state), board(feat(down.state, cleave, 'skip').state)], [[], []]);
  assert.deepEqual(board(hit([me, foe(), second], 'hero', 'foe', 'w', 15).state), []);
  assert.deepEqual(board(hit([{ ...me, conditions: [] }, foe({ currentHp: 5 }), second], 'hero', 'foe', 'w', 15).state), []);
  // Opportune Backstab follows an ally's melee hit.
  const stab = 'feats:PuyvasWeofGMrhpu', rogue = with1('Rogue', ['Opportune Backstab']), struck = hit([rogue, ally(), foe()], 'ally', 'foe', 'aw', 15);
  assert.deepEqual(board(struck.state), ['Opportune Backstab']);
  assert.ok(feat(struck.state, stab, 'strike:foe:w', { d20: 15, turnOwnerId: 'ally' }).lost('foe') > 0);
  assert.deepEqual(board(hit([rogue, ally(), foe()], 'ally', 'foe', 'aw', 1).state), []);
}
{
  // Sidestep sends the miss on to whoever stands beside the rogue; a fumble opens the fighter's ripostes.
  const rogue = with1('Rogue', ['Sidestep'], {}, { ac: 30 }), attacker = foe({ weapons: [axe] }), other = foe({ id: 'foe2', x: 5, y: 6, ac: 12 });
  const missed = hit([rogue, attacker, other], 'foe', 'hero', 'fw', 10);
  assert.deepEqual(board(missed.state), ['Sidestep']);
  const sent = feat(missed.state, 'feats:5d4AyZ0Y6Ht1OwIa', 'foe2', { d20: 10, turnOwnerId: 'foe' });
  assert.ok(sent.lost('foe2') > 0 && sent.at('foe2').side === 'enemy' && sent.at('foe').reactionAvailable && !sent.me.reactionAvailable);
  assert.equal(sent.at('foe').attacksThisTurn, missed.at('foe').attacksThisTurn);
  assert.deepEqual(board(hit([rogue, attacker], 'foe', 'hero', 'fw', 10).state), []);
  const parry = with1('Fighter', ['Dueling Parry', 'Dueling Riposte'], {}, { ac: 24 });
  const up = act([parry, attacker], { id: 'parry', actorId: 'hero', actionId: 'feat:dueling-parry', targetIds: [] }).state;
  assert.deepEqual([board(hit([parry, attacker], 'foe', 'hero', 'fw', 2).state), board(hit(up, 'foe', 'hero', 'fw', 2).state)], [[], ['Dueling Riposte']]);
  assert.ok(feat(hit(up, 'foe', 'hero', 'fw', 2).state, 'feats:mf2cdCRV8uowOMOm', 'strike:foe:w', { d20: 15, turnOwnerId: 'foe' }).lost('foe') > 0);
  const knight = with1('Fighter', ["Knight's Retaliation"], {}, { ac: 24, skills: { athletics: 18 }, skillRanks: { athletics: 6 } as never }), ghoul = { ...attacker, traits: ['undead'] };
  assert.deepEqual([board(hit([knight, attacker], 'foe', 'hero', 'fw', 2).state), board(hit([knight, ghoul], 'foe', 'hero', 'fw', 2).state)], [[], ["Knight's Retaliation"]]);
  assert.ok(has(feat(hit([knight, ghoul], 'foe', 'hero', 'fw', 2).state, 'feats:jZy91ekcS9ZqmdEH', 'trip:foe', { d20: 15, turnOwnerId: 'foe' }).at('foe'), 'Prone'));
}
{
  // Rock The Boat answers being tripped; Shove Down follows a Shove even out of reach.
  const strong = { skills: { athletics: 18 }, skillRanks: { athletics: 6 } as never }, boat = with1('Fighter', ['Rock The Boat'], {}, strong);
  const tripped = settleCombatConditionGrants([boat, foe()], 'hero', [{ name: 'Prone' }], { sourceId: 'foe', applicationId: 'trip' });
  assert.deepEqual([board(tripped), board(settleCombatConditionGrants([boat, foe({ x: 12 })], 'hero', [{ name: 'Prone' }], { sourceId: 'foe', applicationId: 'trip' }))], [['Rock The Boat'], []]);
  assert.ok(has(feat(tripped, 'feats:hrmQgRygMTHlMyKL', 'use', { d20: 15, turnOwnerId: 'foe' }).at('foe'), 'Prone'));
  const thug = with1('Rogue', ['Shove Down'], {}, strong), pushed = act([thug, foe()], ordinaryAthleticsRequest('sh', 'hero', 'foe', 'shove'), { d20: 20 });
  assert.deepEqual(board(pushed.state), ['Shove Down']);
  const felled = feat(pushed.state, 'feats:z5fUX9jeqfAViOd8', 'use', { d20: 15 });
  assert.deepEqual([has(felled.at('foe'), 'Prone'), felled.me.actionsRemaining, felled.me.attacksThisTurn], [true, 2, 2]);
}
{
  // Rage: Scouring Rage, and abilities that last or count until it ends.
  const scour = with1('Barbarian', ['Scouring Rage', "Spirits' Interference", 'Inner Strength'], {}, {}, { subclassName: 'Spirit Instinct' });
  const spirit = rage([scour, foe()], 'spirit');
  assert.deepEqual([board(spirit.state), board(rage([scour, foe()]).state)], [['Scouring Rage'], []]);
  const burst = feat(spirit.state, 'feats:VqVgcqmG6xmYuDbK', 'use', { d20: 14 });
  assert.deepEqual([burst.lost('foe'), burst.me.actionsRemaining, burst.me.reactionAvailable], [8, spirit.me.actionsRemaining, true]);
  const ward = feat(spirit.state, 'feats:hjApw8AvYVuqQk2W'), bow = arm({ id: 'bow', name: 'Bow', isRanged: true, rangeIncrementFt: 60, attackBonus: 25 });
  const armed = ward.state.map((c) => (c.id === 'foe' ? { ...c, x: 9, weapons: [bow] } : c));
  assert.throws(() => feat(ward.state, 'feats:hjApw8AvYVuqQk2W'), /already/);
  assert.deepEqual([3, 12].map((d20) => hit(armed, 'foe', 'hero', 'bow', d20).lost('hero') > 0), [false, true]);
  const weak = { ...spirit.me, conditions: [...spirit.me.conditions, { name: 'Enfeebled' as const, value: 2 }] };
  assert.equal(value(feat([weak, foe()], 'feats:OY1Ewg0dbCp52Hl5').me, 'Enfeebled'), 1);
  const vigor = with1('Barbarian', ['Renewed Vigor'], {}, { ...raging, tempHp: 0, conMod: 3 });
  assert.deepEqual([0, 1].map((attacksThisTurn) => feat([{ ...vigor, attacksThisTurn }, foe()], 'feats:3hhCDWPm021hvicR').me.tempHp), [7, 11]);
  const giant = with1('Barbarian', ["Giant's Stature"], {}, raging, { subclassName: 'Giant Instinct' }), big = feat([giant, foe()], 'feats:W21jKAcG0GtEtBiK');
  assert.deepEqual([big.me.size, value(big.me, 'Clumsy')], ['Large', 1]);
  const beast = with1('Barbarian', ['Animalistic Brutality', 'Thrash'], {}, { ...raging, weapons: [arm({ bestialRageAttack: true })] }, { subclassName: 'Animal Instinct' });
  const wild = feat([beast, foe()], 'feats:L1fnOLZQX68kTmHF', 'forceful');
  assert.ok(wild.me.weapons[0].traits.includes('forceful'));
  assert.throws(() => feat(wild.state, 'feats:L1fnOLZQX68kTmHF', 'sweep'), /Already/);
  assert.throws(() => feat([beast, foe()], 'feats:rMPL11JRcmlutvRi', undefined, {}, ['foe']), /grabbed/);
  assert.ok(feat([beast, foe({ conditions: [{ name: 'Grabbed', sourceId: 'hero' }] })], 'feats:rMPL11JRcmlutvRi', undefined, { d20: 2 }, ['foe']).lost('foe') > 10);
}
{
  // Share Rage and Friendly Toss.
  const me = with1('Barbarian', ['Share Rage', 'Friendly Toss'], {}, raging), friend = ally({ x: 4, y: 5, conMod: 2, tempHp: 0 });
  const both = feat([me, friend, foe()], 'feats:vayNZR1bTzU1oUa3', undefined, {}, ['ally']);
  assert.deepEqual([has(both.at('ally'), 'Raging'), both.at('ally').tempHp], [true, 10]);
  assert.throws(() => feat(both.state.map((c) => (c.id === 'ally' ? { ...c, conditions: [] } : c)), 'feats:vayNZR1bTzU1oUa3', undefined, {}, ['ally']), /Already/);
  const thrown = feat([me, friend, foe({ x: 9 })], 'feats:V9kShXu84NlORfcg', '8,5', { d20: 15, answer: (c) => c[0].id }, ['ally']);
  assert.deepEqual([thrown.at('ally').x, thrown.at('ally').reactionAvailable, thrown.lost('foe') > 0, thrown.me.actionsRemaining], [8, false, true, 1]);
}
{
  // Rogue: Analyze Weakness, Twist the Knife, Watch Your Back, Bullseye and Tactical Entry.
  const rogue = with1('Rogue', ['Analyze Weakness', 'Twist the Knife', 'Watch Your Back'], { traits: ['agile', 'finesse'], group: 'sword' }, { skillRanks: { intimidation: 4 } as never, skills: { intimidation: 16 } });
  const open = foe({ conditions: [{ name: 'Off-Guard' }] }), known = { ...open, intel: { ...getEnemyKnowledge(open), identifiedByIds: ['hero'] } } as Combatant;
  assert.throws(() => feat([rogue, open], 'feats:3PHHiZjX16Dwyt65', undefined, {}, ['foe']), /identified/);
  const plain = hit([rogue, known], 'hero', 'foe', 'w', 12), studied = feat([rogue, known], 'feats:3PHHiZjX16Dwyt65', undefined, {}, ['foe']), stab = hit(studied.state, 'hero', 'foe', 'w', 12);
  assert.ok(stab.lost('foe') > plain.lost('foe') + 3 && !stab.me.sourceScopedEffects?.some((e) => e.option === 'studied'));
  const bled = feat(plain.state, 'feats:5Jc2ySGLVi053qpz', undefined, {}, ['foe']).at('foe').conditions.find((c) => c.name === 'Persistent Damage');
  assert.deepEqual([bled?.damageType, bled?.damageFormula], ['bleed', '2']);
  assert.throws(() => feat([rogue, open], 'feats:5Jc2ySGLVi053qpz', undefined, {}, ['foe']), /last action/);
  const uneasy = feat([rogue, foe()], 'feats:zZCyJhsaugHB6mZW', undefined, { d20: 15 }, ['foe']).at('foe');
  assert.equal(resolveRolledEffectSave(foe(), 'will', 10, 20, ['fear']).rollTotal - resolveRolledEffectSave(uneasy, 'will', 10, 20, ['fear']).rollTotal, 2);
  assert.equal(resolveRolledEffectSave(uneasy, 'will', 10, 20, ['mental']).rollTotal, resolveRolledEffectSave(foe(), 'will', 10, 20, ['mental']).rollTotal);
  const knife = { id: 'k', name: 'Dagger', isRanged: true, rangeIncrementFt: 20, traits: ['thrown 20 ft', 'agile'] }, aim = with1('Rogue', ['Bullseye'], {}, { weapons: [arm(knife)], heldWeaponHands: { k: 1 } });
  const dim = foe({ x: 8, ac: 29, conditions: [{ name: 'Concealed' }] }), steady = feat([aim, dim], 'feats:0XGLdVbEIISOOuuO');
  assert.deepEqual([hit([aim, dim], 'hero', 'foe', 'k', 10).lost('foe') > 0, hit(steady.state, 'hero', 'foe', 'k', 10).lost('foe') > 0], [false, true]);
  const sneak = with1('Rogue', ['Tactical Entry'], {}, { initiativeStatistic: 'stealth', initiative: 25 }), slow = foe({ x: 12, initiative: 5 });
  const entry = feat([sneak, slow], 'feats:MhoGCLKI5zxQ4SFD', '8,5');
  assert.deepEqual([entry.me.x, entry.me.actionsRemaining], [8, 3]);
  assert.throws(() => feat([sneak, { ...slow, initiative: 26 }], 'feats:MhoGCLKI5zxQ4SFD', '8,5'), /before/);
}
{
  // Stances and passives.
  const strong = { skills: { athletics: 18 }, skillRanks: { athletics: 6 } as never }, me = with1('Fighter', ['Disarming Stance'], {}, strong), giant = foe({ size: 'Huge', weapons: [axe] });
  const ready = feat([me, giant], 'feats:1p5ErCp33nGOzEsk');
  const disarm = (state: Combatant[], d20: number) => act(state, ordinaryAthleticsRequest('da' + ++n, 'hero', 'foe', 'disarm'), { d20 });
  assert.throws(() => disarm([me, giant], 15));
  assert.ok(disarm(ready.state, 20).at('foe').conditions.length);
  const bully = with1('Barbarian', ['Brutal Bully', 'Furious Bully'], {}, { ...raging, ...strong });
  const trip = (c: Combatant) => act([c, foe()], ordinaryAthleticsRequest('bt' + ++n, 'hero', 'foe', 'trip'), { d20: 2 });
  assert.deepEqual([trip(bully).lost('foe'), trip({ ...bully, conditions: [] }).lost('foe')], [bully.playerAttributes!.str, 0]);
  const shooter = with1('Fighter', ['Mobile Shot Stance'], { id: 'w', name: 'Longbow', isRanged: true, rangeIncrementFt: 100, traits: [], handsRequired: 2 }), watcher = { ...with1('Fighter', []), id: 'foe', side: 'enemy', x: 6 } as Combatant;
  const steady = feat([shooter, watcher], 'feats:rByA8NDI6ZtNgBeT');
  const reactors = (state: readonly Combatant[], by: number) => reactiveStrikeCandidates(state[by], state[by], state, 'ranged', () => true).length;
  // No Reactive Strikes against its shots, and it makes its own with the bow.
  assert.deepEqual([[shooter, watcher], steady.state].map((state) => [reactors(state, 0), reactors(state, 1)]), [[1, 0], [0, 1]]);
}
{
  // Triple Shot, Revealing Stab, Disorienting Opening and the fighter's Guardian's Deflection.
  const bow = { name: 'Shortbow', isRanged: true, rangeIncrementFt: 60, damageType: 'piercing', damageDice: 1, damageBonus: 0 }, far = [foe({ x: 9 }), foe({ id: 'foe2', x: 9, y: 7 })];
  const shots = (feats: string[], ids: string[]) => act([with1('Fighter', feats, bow), ...far], twoTargetStrikesRequest('t' + ++n, ids.length === 3 ? 'triple-shot' : 'double-shot', 'hero', ids, 'w'), { d20: 8 });
  assert.throws(() => shots(['Double Shot'], ['foe', 'foe']), /different/);
  const single = hit([with1('Fighter', [], bow), ...far], 'hero', 'foe', 'w', 8).lost('foe');
  const twice = shots(['Double Shot', 'Triple Shot'], ['foe', 'foe']), thrice = shots(['Double Shot', 'Triple Shot'], ['foe', 'foe2', 'foe']);
  assert.deepEqual([twice.lost('foe'), twice.me.actionsRemaining, twice.me.attacksThisTurn], [2 * single, 1, 2]);
  assert.deepEqual([thrice.lost('foe'), thrice.lost('foe2'), thrice.me.actionsRemaining, thrice.me.attacksThisTurn, thrice.me.flourishUsed], [2 * single, single, 0, 3, true]);
  const stab = with1('Fighter', ['Revealing Stab'], { damageType: 'piercing' }), veiled = foe({ conditions: [{ name: 'Concealed' }] });
  assert.deepEqual([hit([stab, veiled], 'hero', 'foe', 'w', 4).lost('foe') > 0, variant([stab, veiled], 'feats:JHcvySfCM9uYNb9N', { d20: 4 }).lost('foe') > 0], [false, true]);
  const guard = with1('Fighter', ["Guardian's Deflection (Fighter)"]), friend = ally({ x: 5, y: 6, ac: 22 }), attacker = foe({ weapons: [axe] });
  const swing = (deflect: boolean, d20: number) => act([guard, friend, attacker], strikeRequest('gd' + ++n, 'foe', 'ally', 'fw'), { d20, turnOwnerId: 'foe', windows: true, answer: (c) => (deflect ? c[0].id : null) });
  assert.deepEqual([swing(false, 11).lost('ally') > 0, swing(true, 11).lost('ally'), swing(true, 11).at('hero').reactionAvailable, has(swing(true, 11).at('hero'), 'Panache')], [true, 0, false, false]);
}
{
  // Sly Disarm, Improved Poison Weapon, Resounding Bravery.
  const sly = with1('Rogue', ['Sly Disarm'], {}, { skills: { thievery: 18, athletics: 0 }, skillRanks: { thievery: 6 } as never }), armed = foe({ weapons: [axe] });
  const taken = feat([sly, armed], 'feats:C9QVzHuUznMfFQ7C', undefined, { d20: 10 }, ['foe']);
  assert.deepEqual([has(taken.at('foe'), 'Disarmed'), taken.me.attacksThisTurn, taken.me.actionsRemaining], [true, 1, 2]);
  const stabbed = hit(taken.state, 'hero', 'foe', 'w', 15);
  assert.equal(stabbed.me.lastActionStrike?.offGuard, true);
  const brave = with1('Fighter', ['Resounding Bravery'], {}, { tempHp: 0 }), origin = foe();
  const resist = (traits: string[], natural: number) => {
    const context = { save: 'will' as const, traits, magical: true, harmful: true, originId: 'foe' };
    const result = resolveNativeSaveResponses(brave, context, (a, d) => resolveRolledEffectSave(a, 'will', d, 12, traits), () => natural, undefined, false, [brave, origin]);
    return applyNativeSaveResponses([brave, origin], 'hero', context, saveResponseData(result), false).find((c) => c.id === 'hero')!;
  };
  assert.deepEqual([resist(['mental'], 20).tempHp, resist(['mental', 'fear'], 20).tempHp, resist(['mental'], 2).tempHp], [4, 8, 0]);
  const bold = resist(['fear'], 20), fort = (c: Combatant) => resolveRolledEffectSave(c, 'fortitude', 10, 20).rollTotal;
  assert.equal(fort(bold) - fort(brave), 2);
}
{
  // Animal Skin, Invulnerable Rager and Dragon's Rage Breath.
  const skin = with1('Barbarian', ['Animal Skin'], {}, { ...raging, wearingArmor: false }, { subclassName: 'Animal Instinct', armorId: 'unarmored' }), ac = (c: Combatant) => getEffectiveAC(c, null, [c], geometry('hero').tileMap).ac;
  assert.equal(ac(skin) - ac({ ...skin, conditions: [] }), 2 - Math.max(0, skin.playerAttributes!.dex - 3));
  const ranks = (name: string, id: string) => archetypeArmorRanks('Barbarian', undefined, 8, [{ id, name, category: 'Class', level: id.includes('ZP') ? 6 : 8, slot: 'Class Feat 8', publishedFeatSourceId: id } as never]);
  assert.deepEqual([ranks('Animal Skin', 'feats:ZPclfDmiHzEqblry')?.unarmored, ranks('Invulnerable Rager', 'feats:FGtiEx0yYHu16mN1')?.heavy], [4, 2]);
  const dragon = with1('Barbarian', ["Dragon's Rage Breath"], {}, raging, { subclassName: 'Dragon Instinct (Cinder)' }), clock = { encounterId: encounter.id, round: 1, nowSeconds: 1006 };
  const breath = ancestryBreath(dragon, 'feats:3uavnVbCsqTvzpgt', clock);
  assert.ok(typeof breath !== 'string', String(breath));
  assert.deepEqual([breath.damage, breath.dc, breath.save], [[{ formula: '8d6', type: 'fire' }], dragon.classDC, 'reflex']);
  assert.match(String(ancestryBreath({ ...dragon, conditions: [] }, 'feats:3uavnVbCsqTvzpgt', clock)), /raging/);
}
