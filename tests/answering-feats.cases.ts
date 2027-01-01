import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, WeaponAttack } from '../src/types/pf2e';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { lookupCompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { stanceAttacks } from '../src/lib/earlyClassFeatures';
import { dispatchCombatAction, initialCombatantSnapshot, resumeCombatAction, strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { combatPromptDecision, pendingCombatPrompt } from '../src/lib/rules/integration/combatPrompt';
import { openConditionResponses } from '../src/lib/rules/integration/conditionResponses';
import { settleCombatConditionGrants } from '../src/lib/rules/integration/combatConditionGrants';
import { settleEscapeState } from '../src/lib/rules/integration/conditionRecoveryActions';
import { l4ActionModes, l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import { INTERCEPT_ATTACK, TAUNT } from '../src/lib/rules/integration/guardianActions';
import { planGroundMovement } from '../src/lib/rules/integration/groundMovement';
import { replaceExclusiveScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import { promptedReactionNote } from '../src/lib/rules/integration/promptedReactions';

// Feats that answer a trigger, or follow a Strike: Clawdancer, Bastion, guardian and swashbuckler.
const tileMap = new Map<string, GridTile>();
import { availableHands, interactHands } from '../src/lib/playerEquipmentRules';
import { changeOrdinaryHeldItem } from '../src/lib/combatCarriedItems';
for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
const encounter = { id: 'answers', gridWidth: 10, gridHeight: 6, ambientLight: 'bright', terrainTiles: [], enemies: [], pcSpawns: [] } as unknown as CombatEncounterData;
const geo = (turnOwnerId: string) => ({ encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId, nowSeconds: 1000, defensiveWindows: true, outcomeWindows: true },
  movementConsequences: { turnOwnerId, hazardsDisabled: true } as never });
const weapon = (o: Partial<WeaponAttack>) => ({ id: 'sword', name: 'Longsword', attackBonus: 15, damageDice: 1, damageDie: 8, damageBonus: 4, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [], propertyRunes: [], weaponCategory: 'martial', group: 'sword', ...o }) as unknown as WeaponAttack;
const fist = weapon({ id: 'fist', name: 'Fist', damageDie: 6, damageType: 'bludgeoning', traits: ['unarmed', 'agile', 'finesse'], weaponCategory: 'unarmed', group: 'brawling' });
const claws = stanceAttacks('Swashbuckler', [{ name: 'Clawdancer Dedication' }], fist, { str: 1, dex: 4 }), named = (n: string) => claws.find((w) => w.name === n)!;
const feat = (name: string, category: 'Class' | 'Archetype') => { const f = lookupCompendiumFeat(name)!; assert.ok(f, name); return { ...classifyImportedFeat(name, category, f.l), slot: 'Test' }; };
const hero = (className: string, feats: string[], o: Partial<Combatant> = {}): Combatant => ({
  id: 'hero', name: 'Pat', side: 'pc', level: 6, className, currentHp: 90, maxHp: 90, tempHp: 0, ac: 22, speedFt: 25, x: 3, y: 2, zFt: 0, attacksThisTurn: 0, freeHands: 1, heldWeaponHands: { sword: 1 },
  actionsRemaining: 3, reactionAvailable: true, defeated: false, saves: { fortitude: 12, reflex: 12, will: 12 }, conditions: [], traits: ['humanoid'], heroPoints: 0, sneakAttackDice: 0,
  playerAttributes: { str: 3, dex: 4, con: 2, int: 0, wis: 1, cha: 2 }, skills: { athletics: 14 }, skillRanks: { athletics: 4 }, perception: 10, classDC: 22, sourceCharacterId: 'sheet',
  feats: feats.map((n) => feat(n, className === 'Guardian' && !/Disarming Block/.test(n) || n === 'Fight or Flight' || n === 'Combination Finisher' ? 'Class' : 'Archetype')), weapons: [weapon({}), fist, ...claws], sourceScopedEffects: [], ...o,
}) as unknown as Combatant;
const foe = (o: Partial<Combatant> = {}): Combatant => ({ ...hero('', []), id: 'foe', name: 'Ogre', side: 'enemy', className: undefined, sourceCharacterId: undefined, x: 4, ac: 18, currentHp: 200, maxHp: 200, initiative: 20, feats: [], weapons: [weapon({ id: 'axe', name: 'Axe', attackBonus: 15 })], ...o }) as Combatant;
const of = (s: readonly Combatant[], id = 'hero') => s.find((c) => c.id === id)!;
/** A flat stream of d20s, then middling dice. */
const dice = (...d20: number[]) => { const q = d20.map((n) => (n - 0.5) / 20); return { next: () => q.shift() ?? 0.5 }; };
let n = 0;
const run = (state: readonly Combatant[], request: Parameters<typeof dispatchCombatAction>[1], owner: string, random: { next(): number }, pick?: string) => {
  const g = geo(owner), offered: string[] = [];
  let r = dispatchCombatAction(initialCombatantSnapshot([...state]), request, 0, g, random);
  for (let i = 0, prompt = pendingCombatPrompt(r.snapshot); prompt && i < 10; i++, prompt = pendingCombatPrompt(r.snapshot)) {
    offered.push(...prompt.choices.map((c) => c.label));
    r = resumeCombatAction(r.snapshot, combatPromptDecision(prompt, prompt.choices.find((c) => pick && (c.label.startsWith(pick) || c.actionId === pick))?.id ?? null), r.snapshot.revision, g, random);
  }
  return { ok: r.snapshot.revision > 0, why: JSON.stringify(r.route.route === 'resolver' ? { ...r.route.result, snapshot: undefined } : r.route).slice(0, 700), state: r.snapshot.state, offered, events: JSON.stringify(r.route.route === 'resolver' && 'receipt' in r.route.result ? r.route.result.receipt.events : []) };
};
const strike = (state: readonly Combatant[], random: { next(): number }, pick?: string, who = 'foe', target = 'hero', w = 'axe') => { const r = run(state, strikeRequest('s' + ++n, who, target, w), who, random, pick); assert.ok(r.ok, r.why); return r; };
const answer = (state: readonly Combatant[], id: string, mode: string, owner: string, random = dice(12)) => { const r = run(state, l4ClassFeatRequest('a' + ++n, 'hero', id, [], { mode }), owner, random); assert.ok(r.ok, mode + r.why); return r.state; };
const clock = { encounterId: 'answers', round: 1, nowSeconds: 1000 };
const open = (s: readonly Combatant[]) => openConditionResponses(s, clock).map((r) => r.name);
const has = (c: Combatant, name: string) => c.conditions.some((k) => k.name === name);

for (const name of ['Claw Snag', 'Talon Sweep', 'Fight or Flight', 'Disarming Block', 'Disarming Intercept'])
  assert.ok(promptedReactionNote(feat(name, 'Class') as never), name + ' explains when it comes up');

// Claw Snag: whether the Escape works or not, in Claw Stance, against a creature that was still held when it tried.
{
  const id = 'feats:H318YDsDaFomRrjn', a = hero('Swashbuckler', ['Clawdancer Dedication', 'Claw Snag']);
  const held = settleCombatConditionGrants([a, foe({ ac: 24 })], 'foe', [{ name: 'Grabbed', sourceId: 'hero', combatGrabHold: true }]), grip = of(held, 'foe').conditions.find((c) => c.name === 'Grabbed')!;
  for (const degree of ['success', 'failure'] as const) {
    const tried = settleEscapeState([...held], 'foe', grip, degree, { encounter, tileMap });
    assert.deepEqual(open(tried), ['Claw Snag'], degree);
    // AC 24, 22 off-guard: a total of exactly 22 hits only because of the hold.
    const claw = named('Frenzied Claw'), natural = 22 - claw.attackBonus;
    assert.ok(natural > 1 && natural < 20, String(claw.attackBonus));
    const after = answer(tried, id, 'use', 'foe', dice(natural));
    assert.ok(of(after, 'foe').currentHp < 200, 'the claw lands on an off-guard creature');
    assert.equal(of(after).stanceState?.active?.id.includes('claw') || of(after).stanceState?.active?.id.includes('Claw'), true, String(of(after).stanceState?.active?.id));
    assert.deepEqual([of(after).reactionAvailable, of(after).attacksThisTurn, of(after).actionsRemaining, open(after).length], [false, 0, 3, 0]);
    assert.ok(!of(after, 'foe').conditions.some((c) => c.applicationId === id));
    const kept = answer(tried, id, 'skip', 'foe');
    assert.deepEqual([of(kept).reactionAvailable, of(kept, 'foe').currentHp, open(kept).length], [true, 200, 0]);
  }
  assert.deepEqual(open(settleEscapeState([{ ...a, reactionAvailable: false }, of(held, 'foe')], 'foe', grip, 'failure', { encounter, tileMap })), [], 'needs the reaction');
}
// Talon Sweep: chosen before the roll, and only a miss earns the Strike.
{
  const id = 'feats:gVx6ZbeNBhxdGECB', a = hero('Swashbuckler', ['Clawdancer Dedication', 'Talon Sweep']), flankers = [foe(), foe({ id: 'foe2', name: 'Troll', x: 2 })];
  const missed = strike([a, ...flankers], dice(2), 'Talon Sweep');
  assert.ok(missed.offered.some((l) => l.startsWith('Talon Sweep')), missed.offered.join());
  assert.ok(/talon/i.test(of(missed.state).stanceState?.active?.id ?? ''), 'in Talon Stance at once');
  assert.deepEqual([of(missed.state).reactionAvailable, open(missed.state)], [false, ['Talon Sweep']]);
  assert.deepEqual(l4ActionModes(missed.state, 'hero', id, undefined, geo('foe').strike).map((m) => m.key).sort(), ['foe', 'foe2', 'skip']);
  const swept = answer(missed.state, id, 'foe2', 'foe', dice(15));
  assert.ok(of(swept, 'foe2').currentHp < 200 && of(swept, 'foe').currentHp === 200 && !of(swept).reactionAvailable);
  const hit = strike([a, ...flankers], dice(19), 'Talon Sweep');
  assert.deepEqual([of(hit.state).reactionAvailable, open(hit.state)], [false, []], 'a hit wastes it');
  assert.ok(!strike([a, flankers[0]], dice(2)).offered.some((l) => l.startsWith('Talon')), 'not without flanking');
  assert.deepEqual(open(strike([a, ...flankers], dice(2)).state), [], 'declined');
}
// Abscission Shards: bleed by weapon damage dice, right after a claw or talon hit.
{
  const id = 'feats:0SjxN3nCZ2tseH5j', talon = named('Spinning Talon');
  for (const [diceCount, formula] of [[1, '1d6'], [2, '1d6'], [3, '2d6'], [4, '3d6']] as const) {
    const a = hero('Swashbuckler', ['Clawdancer Dedication', 'Abscission Shards'], { weapons: [weapon({}), { ...talon, damageDice: diceCount, requiresStance: undefined }] });
    const struck = strike([a, foe()], dice(15), undefined, 'hero', 'foe', talon.id).state, shard = run(struck, l4ClassFeatRequest('shard' + n++, 'hero', id, ['foe']), 'hero', dice());
    assert.ok(shard.ok, shard.why);
    const bleed = of(shard.state, 'foe').conditions.find((c) => c.name === 'Persistent Damage')!;
    assert.deepEqual([bleed.damageType, bleed.damageFormula, of(shard.state).actionsRemaining], ['bleed', formula, 1]);
  }
  const a = hero('Swashbuckler', ['Clawdancer Dedication', 'Abscission Shards']);
  assert.ok(!run(strike([a, foe()], dice(15), undefined, 'hero', 'foe', 'sword').state, l4ClassFeatRequest('no', 'hero', id, ['foe']), 'hero', dice()).ok, 'not after a sword');
}
// Fight or Flight: Strike whoever frightened you, or Stride farther away.
{
  const id = 'feats:SVcaYXIj8rmvg096', a = hero('Swashbuckler', ['Fight or Flight']);
  const scared = settleCombatConditionGrants([a, foe()], 'hero', [{ name: 'Frightened', value: 1, sourceId: 'foe' }]);
  assert.deepEqual(open(scared), ['Fight or Flight']);
  const modes = l4ActionModes(scared, 'hero', id, undefined, geo('foe').strike).map((m) => m.key);
  assert.ok(modes.includes('strike:foe:sword') && modes.includes('0,2') && !modes.includes('3,1') && !modes.includes('5,2'), modes.join(' '));
  const fought = answer(scared, id, 'strike:foe:sword', 'foe', dice(15)), fled = answer(scared, id, '0,2', 'foe');
  assert.ok(of(fought, 'foe').currentHp < 200);
  assert.deepEqual([of(fled).x, of(fled).reactionAvailable, of(fled).actionsRemaining, of(fought).reactionAvailable], [0, false, 3, false]);
  const far = settleCombatConditionGrants([a, foe({ x: 7 })], 'hero', [{ name: 'Frightened', value: 1, sourceId: 'foe' }]);
  assert.ok(!l4ActionModes(far, 'hero', id, undefined, geo('foe').strike).some((m) => m.key.startsWith('strike')), 'out of reach');
}
// Disarming Block: after a Shield Block against a held melee weapon, with both hands full.
{
  const id = 'feats:dSSwRyuhKTq1VubX', shield = { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 };
  const a = hero('Guardian', ['Bastion Dedication', 'Disarming Block'], { shield, shieldHeld: true, freeHands: 0, conditions: [{ name: 'Shield Raised' }], attacksThisTurn: 2, hasShieldBlock: true } as never);
  a.feats!.push({ ...classifyImportedFeat('Shield Block', 'General', 1), slot: 'Test' } as never);
  const blocked = strike([a, foe()], dice(13), 'Shield Block');
  assert.ok(blocked.offered.some((l) => l.startsWith('Shield Block')), blocked.offered.join() + of(blocked.state).currentHp);
  assert.deepEqual(open(blocked.state), ['Disarming Block']);
  const done = answer(blocked.state, id, 'use', 'foe', dice(20));
  assert.ok(has(of(done, 'foe'), 'Disarmed'), JSON.stringify(of(done, 'foe').conditions));
  assert.deepEqual([of(done).attacksThisTurn, of(done).actionsRemaining], [2, 3], 'no penalty from or for your own turn');
  assert.deepEqual(open(strike([a, foe({ weapons: [weapon({ id: 'axe', name: 'Jaws', traits: ['unarmed'] })] })], dice(13), 'Shield Block').state), [], 'jaws are not held');
  assert.deepEqual(open(strike([a, foe()], dice(13)).state), [], 'no block, no Disarm');
  // A creature that steps out of reach is no longer offered, and a late answer just closes the prompt.
  const gone = blocked.state.map((c) => (c.id === 'foe' ? { ...c, x: 9 } : c));
  assert.deepEqual(open(gone), []);
  assert.ok(!has(of(answer(gone, id, 'use', 'foe', dice(20)), 'foe'), 'Disarmed'));
}
// Disarming Intercept: the armor's potency rune helps.
{
  const id = 'feats:HoDs90589eYQwcre', ally = { ...hero('Fighter', [], { id: 'ally', name: 'Ally', x: 4, y: 1 }) }, ogre = foe({ x: 4, y: 2 });
  const a = hero('Guardian', ['Disarming Intercept'], { freeHands: 0, wornSkillState: { sourceIds: [], included: { athletics: 0 } } as never, armorClassBasis: { ownerId: 'hero', level: 6, rank: 4, dexterity: 0, armorSource: 'plate', armorItemBonus: 6, potency: 1, dexterityCap: 0 } });
  a.feats!.push(...buildCharacterSheetFromDraft(createRecommendedDraft('Guardian', 1)).feats);
  const caught = strike([a, ally, ogre], dice(15), INTERCEPT_ATTACK, 'foe', 'ally');
  assert.ok(of(caught.state).currentHp < 90, caught.offered.join());
  assert.deepEqual(open(caught.state), ['Disarming Intercept']);
  const r = run(caught.state, l4ClassFeatRequest('di', 'hero', id, [], { mode: 'use' }), 'foe', dice(20));
  assert.ok(r.ok && has(of(r.state, 'foe'), 'Disarmed'), r.why);
  const total = (potency: number) => /Disarm (\d+) vs DC (\d+)/.exec(run(caught.state.map((c) => c.id === 'hero' ? { ...c, armorClassBasis: { ...c.armorClassBasis!, potency } } : c), l4ClassFeatRequest('dp' + potency, 'hero', id, [], { mode: 'use' }), 'foe', dice(7)).events)!.slice(1).map(Number);
  assert.deepEqual([total(1), total(0)], [[22, 22], [21, 22]], 'the rune counts');
}
// The guardian's armored blows and footwork.
{
  const taunted = (feats: string[], o: Partial<Combatant> = {}) => {
    const a = hero('Guardian', feats, { wornArmorCategory: 'heavy', freeHands: 0, sourceScopedEffects: replaceExclusiveScopedEffect([], 'hero', TAUNT, { targetId: 'foe', option: 'auditory', duration: { kind: 'turns', actorId: 'hero', boundary: 'start', remaining: 1 } }), ...o });
    return a;
  };
  const ignored = { name: 'Off-Guard' as const, sourceId: 'hero', applicationId: JSON.stringify([TAUNT, 'hero', 'x']), expiresAt: 'start' as const, expiresOnId: 'foe', durationRounds: 1 };
  const bell = 'feats:NMRBes7gGfGldOrn', a = taunted(['Ring Their Bell']);
  const ring = (t: Combatant, ...d: number[]) => run([a, t], strikeVariantRequest('bell' + ++n, 'hero', bell, 'foe', 'fist'), 'hero', dice(...d));
  assert.ok(!ring(foe(), 15).ok, 'only a taunted enemy that ignored you');
  // d20 to hit, damage d6, then the save: DC 22 with Fortitude +12.
  const stun = (save: number, t = foe({ conditions: [ignored] })) => { const r = ring(t, 15, 10, save); assert.ok(r.ok, r.why); return of(r.state, 'foe').conditions.find((c) => c.name === 'Stunned')?.value; };
  assert.deepEqual([stun(20), stun(12), stun(8), stun(1)], [undefined, 1, 2, 3]);
  assert.equal(stun(8, foe({ conditions: [ignored], level: 9 })), 1, 'incapacitation');
  assert.equal(stun(1, foe({ conditions: [ignored], resistances: [{ type: 'bludgeoning', value: 50 }] })), undefined, 'no damage, no bell');

  const lock = 'feats:SiGvSOPQmZ0nyXVO', stance = { active: { id: 'feats:UKXaMhb9qlPYw1HD', effectIds: [] } }, warden = taunted(['Hampering Stance', 'Lock Down'], { stanceState: stance as never });
  const locked = (from = warden) => run([from, foe()], strikeVariantRequest('lock' + ++n, 'hero', lock, 'foe', 'sword'), 'hero', dice(15));
  assert.ok(!locked(taunted(['Hampering Stance', 'Lock Down'])).ok, 'needs the stance');
  const down = locked();
  assert.ok(down.ok && has(of(down.state, 'foe'), 'Locked Down'), down.why);
  const goes = (s: readonly Combatant[], x: number, y: number, mode: 'stride' | 'step' | 'leap' = 'stride') => planGroundMovement(s, 'foe', mode, x, y, geo('foe')).route !== 'rejected';
  const turn = down.state.map((c) => c.id === 'foe' ? { ...c, actionsRemaining: 3 } : c);
  assert.deepEqual([goes(turn, 6, 2), goes(turn, 5, 2, 'step'), goes(turn, 6, 2, 'leap'), goes(turn, 4, 3)], [false, false, false, true], 'only squares in reach');
  assert.ok(has(of(strike(turn, dice(10), undefined, 'hero', 'foe', 'fist').state, 'foe'), 'Locked Down'), 'another attack changes nothing');
  assert.ok(!has(of(strike(turn, dice(10), undefined, 'hero', 'foe', 'sword').state, 'foe'), 'Locked Down'), 'the same weapon ends it');

  const stomp = hero('Guardian', ['Stomp Ground']), others = [foe(), foe({ id: 'b', x: 2 }), foe({ id: 'c', y: 3 }), foe({ id: 'far', x: 6 })];
  const s = run([stomp, ...others], l4ClassFeatRequest('stomp', 'hero', 'feats:eSq9I2OPDfzhybkr'), 'hero', dice(12, 5, 1));
  assert.ok(s.ok, s.why);
  assert.deepEqual(['foe', 'b', 'c', 'far'].map((i) => [has(of(s.state, i), 'Off-Guard'), has(of(s.state, i), 'Prone'), of(s.state, i).currentHp < 200]), [[true, false, false], [false, true, false], [false, true, true], [false, false, false]]);
  assert.equal(of(s.state).actionsRemaining, 1);
}
console.log('Claw Snag, Talon Sweep, Abscission Shards, Fight or Flight, Disarming Block and Intercept, Ring Their Bell, Lock Down and Stomp Ground play.');
// Combination Finisher: only finishers lose less to the multiple attack penalty.
{
  const penalty = (feats: string[], id: string, w: string, attacks: number) => {
    const a = hero('Swashbuckler', feats, { attacksThisTurn: attacks, conditions: [{ name: 'Panache' }], weapons: [weapon({ traits: ['finesse'] }), { ...fist }] });
    const r = run([a, foe()], id === 'basic:strike' ? strikeRequest('m' + ++n, 'hero', 'foe', w) : strikeVariantRequest('m' + ++n, 'hero', id, 'foe', w), 'hero', dice(10));
    assert.ok(r.ok, r.why);
    return (JSON.parse(r.events) as { type: string; data: { kind?: string; bonus: number } }[]).find((e) => e.type === 'check.before' && e.data.kind === 'attack')!.data.bonus - 15;
  };
  const feats = ['Combination Finisher'], finisher = 'class:confident-finisher';
  const all = (f: string[], id: string) => [1, 2].flatMap((k) => ['sword', 'fist'].map((w) => penalty(f, id, w, k)));
  assert.deepEqual(all(feats, finisher), [-4, -3, -8, -6]);
  assert.deepEqual(all(feats, 'basic:strike'), [-5, -4, -10, -8]);
  assert.deepEqual(all([], finisher), [-5, -4, -10, -8]);
}
// Nimble Shield Hand: the shield's hand draws and holds one object, but nothing is grabbed or wielded with it.
{
  const shield = { name: 'Steel Shield', hardness: 5, currentHp: 20, maxHp: 20, acBonus: 2 }, item = (id: string) => ({ id, name: id, hands: 1, drawAllowed: true });
  const made = (o: Partial<Combatant> = {}) => hero('Guardian', [], { shieldHeld: true, shield, feats: [feat('Nimble Shield Hand', 'Archetype')], carriedItems: [item('lens'), item('rope')], heldItemHands: {}, freeHands: 0, ...o } as Partial<Combatant>);
  const holding = made(), drawn = changeOrdinaryHeldItem(holding, 'lens', true)!;
  assert.deepEqual([availableHands(holding), interactHands(holding)], [0, 1]);
  assert.deepEqual([drawn.heldItemHands, drawn.freeHands], [{ lens: 1 }, 0]);
  assert.equal(interactHands({ ...holding, ...drawn }), 0);
  assert.equal(changeOrdinaryHeldItem({ ...holding, ...drawn }, 'rope', true), null, 'only one object');
  assert.equal(changeOrdinaryHeldItem(made({ feats: [] }), 'lens', true), null);
  assert.equal(changeOrdinaryHeldItem(made({ shield: { ...shield, name: 'Tower Shield' } }), 'lens', true), null);
  const open = made({ heldWeaponHands: {} });
  assert.equal(availableHands({ ...open, ...changeOrdinaryHeldItem(open, 'lens', true)! }), 1, 'the object shares the shield hand');
}
