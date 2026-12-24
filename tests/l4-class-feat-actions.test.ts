import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile, ImportedFeat } from '../src/types/pf2e';
import { dispatchCombatAction, initialCombatantSnapshot, previewBasicAction, resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import type { GroundGeometry } from '../src/lib/rules/integration/groundMovement';
import {
  L4_CLASS_FEAT_ACTION_SPECS,
  L4_CLASS_FEAT_EFFECT,
  applyL4ClassFeatChange,
  coverAllyRequest,
  coverableAllies,
  l4ActionModes,
  l4ActionTargets,
  l4ClassFeatRequest,
} from '../src/lib/rules/integration/l4ClassFeatActions';
import { l4ActionFeatId } from '../src/lib/rules/integration/l4ClassFeatActionSpecs';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { resolveRolledEffectSave } from '../src/lib/rules/combat/statistics';
import { getTargetVisibilityState } from '../src/lib/rules/combat/visibility';
import { isOffGuardAgainst } from '../src/lib/rules/combat/defensiveGeometry';
import { getConditionValue, hasCondition } from '../src/lib/rules/combat/conditionState';
import { feintAttackOffGuard } from '../src/lib/rules/integration/feintAttackEffects';
import { hamperingStanceDifficultKeys } from '../src/lib/rules/combat/hamperingStanceTerrain';
import { consumeNextSaveModifiers, nextSaveModifiers } from '../src/lib/rules/integration/monsterHunter';
import { getEnemyKnowledge } from '../src/lib/rules/combat/enemyDeduction';
import { activeThermalNimbusMode } from '../src/lib/rules/integration/kineticistAuraJunctions';
import { marshalAuraRadiusFt } from '../src/lib/rules/integration/marshalFollowups';
import { renewPlantedBannerTempHp } from '../src/lib/rules/integration/classFeatsL4NonCoreMartial';
import { unleashPsyche } from '../src/lib/rules/integration/psychicPsyche';

const specFor = (name: string) => L4_CLASS_FEAT_ACTION_SPECS.find((s) => s.name === name)!;
const feat = (name: string, level = 4, category: ImportedFeat['category'] = 'Class'): ImportedFeat => {
  const id = l4ActionFeatId(specFor(name));
  return { id, publishedFeatSourceId: id, name, category, level, summary: '', ruleStatus: 'resolved' };
};
const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
const encounter: CombatEncounterData = {
  id: 'l4-actions', title: '', subtitle: '', description: '', severity: 'Low', xpReward: 0, gridWidth: 12, gridHeight: 12,
  terrainTiles: [], pcSpawns: [{ x: 5, y: 5 }], ambientLight: 'bright', enemies: [],
};
const geometry = (turnOwnerId: string, round = 1): GroundGeometry => ({
  encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], turnOwnerId, round, nowSeconds: 1000 + round * 6 },
});
const actor = (o: Partial<Combatant>): Combatant => ({
  id: 'actor', name: 'Hero', side: 'pc', level: 4, className: 'Fighter', currentHp: 40, maxHp: 40, tempHp: 0, ac: 20, speed: 25, x: 5, y: 5, zFt: 0,
  actionsRemaining: 3, reactionAvailable: true, defeated: false, saves: { fortitude: 10, reflex: 8, will: 8 }, conditions: [], traits: ['human', 'humanoid'],
  playerAttributes: { str: 4, dex: 2, con: 3, int: 1, wis: 1, cha: 3 }, skills: { deception: 9, intimidation: 9, diplomacy: 9, nature: 9, performance: 11, occultism: 9 },
  skillRanks: { deception: 2, intimidation: 2, diplomacy: 2, nature: 2, performance: 4, occultism: 2 }, perception: 9, classDC: 20, feats: [], weapons: [], sourceScopedEffects: [], ...o,
}) as Combatant;
const foe = actor({ id: 'foe', name: 'Goblin', side: 'enemy', className: undefined, x: 6, y: 5, saves: { fortitude: 6, reflex: 6, will: 4 }, skills: {}, traits: ['goblin', 'humanoid'], weaknesses: [{ type: 'fire', value: 5 }], immunities: ['sleep'] });
const ally = actor({ id: 'ally', name: 'Ally', x: 5, y: 6 });
/** The first d20 shows `d20`; every other die reads the same fraction. */
const rolls = (d20: number) => ({ next: () => (d20 - 0.5) / 20 });

function run(state: Combatant[], name: string, targetIds: string[] = [], o: { mode?: string; d20?: number; answer?: string; round?: number } = {}) {
  const spec = specFor(name), start = initialCombatantSnapshot(state), g = geometry(state[0].id, o.round);
  const request = l4ClassFeatRequest('req:' + spec.id, state[0].id, spec.id, targetIds, o.mode ? { mode: o.mode } : undefined);
  const preview = previewBasicAction(start, request, g);
  assert.ok(preview.route === 'resolver' && preview.result.allowed, `${name} denied: ${JSON.stringify(preview).slice(0, 400)}`);
  let done = dispatchCombatAction(start, request, 0, g, rolls(o.d20 ?? 15));
  const pending = done.snapshot.pending;
  if (pending) {
    const choice = pending.choices.find((c) => c.decisionLabel === o.answer);
    assert.ok(choice, `${name} asked: ${pending.choices.map((c) => c.decisionLabel).join(' | ')}`);
    done = resumeCombatAction(done.snapshot, { id: 'answer', transactionId: request.id, windowId: pending.windowId, choiceId: choice.id }, done.snapshot.revision, g, rolls(1));
  }
  const receipt = done.snapshot.receipts[0];
  assert.equal(receipt?.status, 'completed', `${name}: ${JSON.stringify((done.route as { result?: { issues?: unknown } }).result?.issues)}`);
  const next = done.snapshot.state, me = next.find((c) => c.id === state[0].id)!;
  assert.equal(me.actionsRemaining, state[0].actionsRemaining - (spec.cost ?? 1), name + ' cost');
  const change = receipt.changes.find((c) => c.type === L4_CLASS_FEAT_EFFECT)!;
  assert.doesNotThrow(() => applyL4ClassFeatChange(state.map((c) => (c.id === me.id ? { ...c, actionsRemaining: me.actionsRemaining } : c)), change, g.strike), name + ' replays');
  return { state: next, me, other: (id: string) => next.find((c) => c.id === id)!, events: receipt.events.filter((e) => e.data.kind === 'class-feat') };
}
const denied = (state: Combatant[], name: string, targetIds: string[] = [], mode?: string) => {
  const spec = specFor(name);
  const res = dispatchCombatAction(initialCombatantSnapshot(state), l4ClassFeatRequest('no', state[0].id, spec.id, targetIds, mode ? { mode } : undefined), 0, geometry(state[0].id), rolls(15));
  assert.equal(res.snapshot.revision, 0, name + ' should be refused');
};
for (const s of L4_CLASS_FEAT_ACTION_SPECS) denied([actor({}), foe, ally], s.name, s.target === 'self' ? [] : [s.ally ? 'ally' : 'foe']);

// Guardian stances share one stance slot.
{
  const guardian = actor({ className: 'Guardian', wornArmorCategory: 'heavy', conditions: [{ name: 'Frightened', value: 1 }], feats: [feat('Covering Stance', 2), feat('Hampering Stance', 2), feat('Shielding Taunt', 2), { ...feat('Armored Courage') }] });
  const cover = run([guardian, foe, ally], 'Covering Stance');
  assert.equal(coverableAllies(cover.state, 'actor').map((c) => c.id).join(), 'ally');
  const apart = { ...foe, x: 5, y: 7 };
  const before = getEffectiveAC(ally, apart, cover.state, tileMap).ac;
  const chosen = dispatchCombatAction(initialCombatantSnapshot(cover.state), coverAllyRequest('cover', 'actor', 'ally'), 0, geometry('actor'), rolls(1)).snapshot.state;
  assert.equal(getEffectiveAC(ally, apart, chosen, tileMap).ac, before + 1);
  assert.equal(chosen[0].actionsRemaining, 2, 'choosing the ally is free');
  denied(cover.state, 'Hampering Stance');
  const hampering = run([{ ...cover.me, stanceTurnSequence: 5 }, foe, ally], 'Hampering Stance');
  assert.equal(coverableAllies(hampering.state, 'actor').length, 0, 'a new stance ends the old one');
  assert.ok(hamperingStanceDifficultKeys(foe, hampering.state, tileMap).size === 8);
  const sheet = buildCharacterSheetFromDraft(createRecommendedDraft('Guardian', 1));
  const shielded = { ...guardian, feats: [...sheet.feats.filter((f) => f.category === 'Feature'), ...guardian.feats!], shieldHeld: true, shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20, brokenThreshold: 10 } } as Combatant;
  assert.ok(hasCondition(run([shielded, foe], 'Shielding Taunt', ['foe']).me, 'Shield Raised'));
  const brave = run([guardian, foe], 'Armored Courage').me;
  assert.deepEqual([brave.tempHp, getConditionValue(brave, 'Frightened')], [4, 0]);
  assert.equal(run([{ ...guardian, tempHp: 9 }, foe], 'Armored Courage').me.tempHp, 9, 'larger temporary Hit Points are kept');
}
// Magus
{
  const magus = actor({ className: 'Magus', freeHands: 1, spellstrikeSpent: true, feats: [feat('Spell Parry', 2), feat("Magus's Analysis", 1)] });
  assert.equal(getEffectiveAC(run([magus, foe], 'Spell Parry').me, foe, [magus, foe], tileMap).ac, getEffectiveAC(magus, foe, [magus, foe], tileMap).ac + 1);
  const cold = run([magus, foe], "Magus's Analysis", ['foe']);
  assert.deepEqual([cold.me.spellstrikeSpent, cold.me.combatAssessmentOffer?.bonus], [false, 0]);
  const hit = { ...magus, weaponAttemptsThisTurn: [{ id: 'a', turnId: 't', weaponId: 'w', targetId: 'foe', outcome: 'success' }] } as unknown as Combatant;
  assert.equal(run([hit, foe], "Magus's Analysis", ['foe']).me.combatAssessmentOffer?.bonus, 1);
  denied(cold.state, "Magus's Analysis", ['foe']);
}
// Thaumaturge
{
  const thaum = actor({ className: 'Thaumaturge', feats: [feat('Divine Disharmony', 1), feat('Root to Life', 1)] });
  denied([thaum, foe], 'Divine Disharmony', ['foe']);
  assert.deepEqual(l4ActionModes([thaum, foe], 'actor', specFor('Divine Disharmony').id, 'foe', geometry('actor').strike).map((m) => m.key), ['deception', 'intimidation']);
  const clash = run([thaum, foe], 'Divine Disharmony', ['foe'], { mode: 'deception', d20: 10 });
  assert.ok(feintAttackOffGuard(clash.other('foe'), clash.me, false), 'off-guard to the thaumaturge');
  assert.ok(!feintAttackOffGuard(clash.other('foe'), ally, true), 'but not to allies');
  // 4 + deception 9 misses DC 14; a fiend adds +2.
  assert.equal(run([thaum, foe], 'Divine Disharmony', ['foe'], { mode: 'deception', d20: 4 }).events[0].data.degree, 'failure');
  assert.equal(run([thaum, { ...foe, traits: ['fiend'] }], 'Divine Disharmony', ['foe'], { mode: 'deception', d20: 4 }).events[0].data.degree, 'success');
  const dying = actor({ id: 'ally', name: 'Ally', x: 5, y: 6, currentHp: 0, conditions: [{ name: 'Dying', value: 1 }, { name: 'Persistent Damage', damageType: 'fire', damageFormula: '1d6' }] });
  const one = run([thaum, dying], 'Root to Life', ['ally']).other('ally');
  assert.deepEqual([hasCondition(one, 'Dying'), hasCondition(one, 'Unconscious'), getConditionValue(one, 'Wounded'), hasCondition(one, 'Persistent Damage')], [false, true, 1, true]);
  assert.ok(!hasCondition(run([thaum, dying], 'Root to Life (2 actions)', ['ally'], { d20: 10 }).other('ally'), 'Persistent Damage'));
  assert.ok(hasCondition(run([thaum, dying], 'Root to Life (2 actions)', ['ally'], { d20: 9 }).other('ally'), 'Persistent Damage'));
}
// Wizard: the circle stays where it was drawn.
{
  const wizard = actor({ className: 'Wizard', x: 1, y: 3, feats: [feat('Spell Protection Array')] });
  const save = (c: Combatant, all: Combatant[]) => resolveRolledEffectSave(c, 'reflex', 10, 20, [], [], [], { magical: true, allCombatants: all }).rollTotal;
  const drawn = run([wizard, ally], 'Spell Protection Array', [], { mode: '5,6' });
  assert.equal(save(ally, drawn.state), save(ally, [wizard, ally]) + 1);
  assert.equal(save(drawn.me, drawn.state), save(wizard, [wizard]), 'the wizard is outside it');
  denied([wizard, ally], 'Spell Protection Array', [], '11,11');
  denied(drawn.state, 'Sustain Spell Protection Array');
  const later = { ...drawn.me, sourceScopedEffects: drawn.me.sourceScopedEffects!.map((e) => ({ ...e, duration: { kind: 'turns' as const, actorId: 'actor', boundary: 'end' as const, remaining: 1 } })) };
  assert.equal(save(ally, run([later, ally], 'Sustain Spell Protection Array', [], { round: 2 }).state), save(ally, [wizard, ally]) + 1);
}
// Psychic: only straight after Unleash Psyche; one damage roll for everyone.
{
  const caster = [{ name: 'Psychic Spellcasting', tradition: 'occult', castingType: 'spontaneous', ability: 'cha', attackBonus: 10, spellDC: 20, slotsMax: {}, slotsUsed: {}, spells: [] }] as unknown as Combatant['spellcasters'];
  const psychic = actor({ className: 'Psychic', spellcasters: caster, feats: [feat('Violent Unleash')], psychicPsyche: { castThisTurn: false, window: true, activeTurns: 0, recoveryTurns: 0 } });
  const unleashed = unleashPsyche(psychic);
  assert.equal(unleashed.psychicPsyche?.activeTurns, 2);
  denied([psychic, foe], 'Violent Unleash');
  denied([{ ...unleashed, actionsRemaining: 2 }, foe], 'Violent Unleash');
  const far = actor({ id: 'far', side: 'enemy', x: 11, y: 11 });
  const burst = run([unleashed, foe, ally, far], 'Violent Unleash', [], { d20: 10 });
  assert.equal(burst.other('foe').currentHp, 40 - 6);
  assert.equal(burst.other('ally').currentHp, 40 - 6, 'all creatures, allies included');
  assert.equal(burst.other('far').currentHp, 40);
}
// Swashbuckler
{
  const swash = actor({ className: 'Swashbuckler', feats: [feat('Leading Dance')] });
  const both = run([swash, foe], 'Leading Dance', ['foe'], { d20: 5, answer: 'Both move 5 feet south' });
  assert.deepEqual([both.me.x, both.me.y, both.other('foe').x, both.other('foe').y], [5, 6, 6, 6]);
  assert.ok(hasCondition(both.me, 'Panache'));
  const crit = run([swash, foe], 'Leading Dance', ['foe'], { d20: 19, answer: 'Both move 10 feet east' });
  assert.deepEqual([crit.me.x, crit.other('foe').x], [7, 8]);
  assert.equal(run([swash, foe], 'Leading Dance', ['foe'], { d20: 5, answer: "Don't move" }).me.x, 5);
  const clumsy = actor({ ...swash, skills: { performance: 0 } });
  const alone = run([clumsy, foe], 'Leading Dance', ['foe'], { d20: 10, answer: 'Move 5 feet west' });
  assert.deepEqual([alone.me.x, alone.other('foe').x], [4, 6]);
  assert.ok(hasCondition(run([clumsy, foe], 'Leading Dance', ['foe'], { d20: 1 }).me, 'Prone'));
}
// Bard
{
  const bard = actor({ className: 'Bard', feats: [feat('Bestial Snarling', 2), feat('Combat Reading')] });
  const wolf = actor({ id: 'wolf', side: 'enemy', x: 4, y: 5, traits: ['animal'] });
  const far = actor({ id: 'far', side: 'enemy', x: 9, y: 5 });
  const snarl = run([bard, foe, wolf, far], 'Bestial Snarling', [], { mode: 'performance' });
  assert.deepEqual(['foe', 'wolf', 'far'].map((id) => getConditionValue(snarl.other(id), 'Frightened')), [1, 2, 0]);
  denied(snarl.state, 'Bestial Snarling', [], 'performance');
  const companion = actor({ id: 'pet', side: 'pc', masterCombatantId: 'actor', x: 8, y: 5, traits: ['animal'] });
  assert.equal(getConditionValue(run([bard, foe, far, companion], 'Bestial Snarling', [], { mode: 'nature' }).other('far'), 'Frightened'), 1);
  const facts = (c: Combatant) => { const k = getEnemyKnowledge(c); return k.knownWeaknesses.length + k.knownImmunities.length + (k.knownLowestSave ? 1 : 0); };
  const read = run([bard, foe], 'Combat Reading', ['foe'], { d20: 5 });
  assert.equal(facts(read.other('foe')), 1);
  assert.equal(read.events[0].data.secret, true);
  assert.equal(facts(run([bard, foe], 'Combat Reading', ['foe'], { d20: 19 }).other('foe')), 2);
  denied(read.state, 'Combat Reading', ['foe']);
  denied([bard, { ...foe, conditions: [{ name: 'Concealed' }] }], 'Combat Reading', ['foe']);
}
// Rogue: AC against that creature only, and one saving throw.
{
  const rogue = actor({ className: 'Rogue', feats: [feat('Predictable!')] });
  const other = { ...foe, id: 'other' };
  const ac = (c: Combatant, from: Combatant) => getEffectiveAC(c, from, [c, from], tileMap).ac;
  // Hard DC of level 4 is 21; Perception +9.
  for (const [d20, value] of [[12, 1], [20, 2], [11, 0], [1, -1]] as const) {
    const { me } = run([rogue, foe, other], 'Predictable!', ['foe'], { d20 });
    assert.deepEqual([ac(me, foe) - ac(rogue, foe), ac(me, other) - ac(rogue, other)], [value, 0], 'd20 ' + d20);
    assert.equal(nextSaveModifiers(me, 'foe')[0]?.value ?? 0, value);
    const saved = { ...me, conditions: consumeNextSaveModifiers(me.conditions, 'foe') };
    assert.equal(nextSaveModifiers(saved, 'foe').length, 0, 'one save only');
    assert.equal(ac(saved, foe) - ac(rogue, foe), value, 'the AC change stays');
  }
}
// Oracle
{
  const oracle = actor({ className: 'Oracle', playerSubclass: 'Flames', playerSpecials: ['Mystery: Flames'], feats: [feat('Thousand Visions')] });
  const { me } = run([oracle, foe], 'Thousand Visions');
  assert.equal(getConditionValue(me, 'Cursebound'), 1);
  const see = (a: Combatant, t: Combatant) => getTargetVisibilityState(a, t, encounter, tileMap, [], []);
  const concealed = { ...foe, conditions: [{ name: 'Concealed' as const }] }, hidden = { ...foe, conditions: [{ name: 'Hidden' as const }] };
  assert.deepEqual([see(oracle, concealed).flatCheckDC, see(me, concealed).flatCheckDC], [5, 0]);
  assert.deepEqual([see(oracle, hidden).flatCheckDC, see(me, hidden).flatCheckDC], [11, 5]);
  assert.equal(see(me, { ...foe, x: 5, y: 12 } as Combatant).state, 'hidden');
  assert.deepEqual([isOffGuardAgainst(oracle, hidden, [oracle, hidden], false).offGuard, isOffGuardAgainst(me, hidden, [me, hidden], false).offGuard], [true, false]);
}
// Witch
{
  const witch = actor({ className: 'Witch', feats: [feat('Scatter Swarm')] });
  const swarm = actor({ id: 'swarm', side: 'enemy', x: 8, y: 5, traits: ['swarm'], weaknesses: [{ type: 'area damage', value: 5 }] });
  const cat = actor({ id: 'cat', masterCombatantId: 'actor', x: 8, y: 5 });
  assert.equal(run([witch, swarm, cat], 'Scatter Swarm', ['swarm'], { mode: 'cold' }).other('swarm').currentHp, 35);
  denied([witch, swarm, { ...cat, x: 7 }], 'Scatter Swarm', ['swarm'], 'cold');
}
// Marshal archetype
{
  const names = ['Inspiring Marshal Stance', 'Dread Marshal Stance', 'Steel Yourself!', 'Snap Out of It! (Marshal)', 'Push Back the Dead!'];
  const marshal = actor({ feats: [{ id: 'feats:MYzRfNExDYp25rro', publishedFeatSourceId: 'feats:MYzRfNExDYp25rro', name: 'Marshal Dedication', category: 'Archetype', level: 2, summary: '', ruleStatus: 'resolved' }, ...names.map((n) => feat(n, 4, 'Archetype'))] });
  assert.ok(run([marshal, ally], names[0]).me.stanceState?.active);
  assert.equal(marshalAuraRadiusFt(run([marshal, ally], names[1]).me), 15);
  const steeled = run([marshal, ally], names[2], ['ally']).other('ally');
  assert.equal(steeled.tempHp, 3);
  assert.equal(steeled.temporaryHpTurnDuration?.actorId, 'actor');
  const scared = actor({ ...ally, conditions: [{ name: 'Frightened', value: 2, sourceId: 'foe', effectSave: { save: 'will', dc: 18, traits: ['mental', 'fear'] } }] });
  const mode = l4ActionModes([marshal, scared], 'actor', specFor(names[3]).id, 'ally', geometry('actor').strike)[0].key;
  assert.ok(!hasCondition(run([marshal, scared], names[3], ['ally'], { mode }).other('ally'), 'Frightened'));
  assert.ok(hasCondition(run([marshal, ally], names[4], ['ally']).other('ally'), 'Push Back the Dead!'));
  assert.deepEqual(l4ActionTargets([marshal, ally, foe], 'actor', specFor(names[4]).id, geometry('actor').strike).map((c) => c.id), ['ally']);
}
// Commander
{
  const sheet = buildCharacterSheetFromDraft(createRecommendedDraft('Commander', 1));
  const commander = actor({ className: 'Commander', level: 8, commanderBanner: { itemId: 'class-commander-banner', worn: true }, feats: [...sheet.feats.filter((f) => f.category === 'Feature'), feat('Plant Banner'), feat("Banner's Inspiration")] });
  const planted = run([commander, ally, foe], 'Plant Banner', [], { mode: '5,5' });
  assert.deepEqual([planted.other('ally').tempHp, planted.other('foe').tempHp], [12, 0]);
  const spent = planted.state.map((c) => (c.id === 'ally' ? { ...c, tempHp: 2 } : c));
  assert.equal(renewPlantedBannerTempHp(spent, ['ally'], { encounter, tileMap }).find((c) => c.id === 'ally')!.tempHp, 12);
  const scared = actor({ ...ally, conditions: [{ name: 'Frightened', value: 2, sourceId: 'foe', effectSave: { save: 'will', dc: 18, traits: ['mental', 'fear'] } }] });
  const roused = run([commander, scared], "Banner's Inspiration", [], { answer: 'Ally: no new save' });
  assert.equal(getConditionValue(roused.other('ally'), 'Frightened'), 1);
}
// Kineticist
{
  const kin = actor({ className: 'Kineticist', kineticAuraActive: true, feats: [feat('Thermal Nimbus')] });
  const { me } = run([kin, foe], 'Thermal Nimbus', [], { mode: 'cold' });
  assert.equal(activeThermalNimbusMode(me), 'cold');
  assert.equal(activeThermalNimbusMode({ ...me, stanceState: {} }), undefined, 'ends with the stance');
}
console.log(`Class feat actions passed (${L4_CLASS_FEAT_ACTION_SPECS.length} actions).`);
