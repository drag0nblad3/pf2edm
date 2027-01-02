import { resolveDemoralizeCheck } from '../src/lib/rules/integration/combatDemoralize';
import { classifyImportedFeat as acquired } from '../src/lib/pf2eCompendium';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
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
import { withSkillAuras } from '../src/lib/rules/combat/skillAuras';
import { applyCombatActionDebit, planCombatActionDebit } from '../src/lib/rules/integration/combatActionDebit';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { getEffectiveSave, resolveCombatSkillCheck, resolveRolledEffectSave } from '../src/lib/rules/combat/statistics';
import { getTargetVisibilityState } from '../src/lib/rules/combat/visibility';
import { isOffGuardAgainst } from '../src/lib/rules/combat/defensiveGeometry';
import { settleCombatConditionGrants } from '../src/lib/rules/integration/combatConditionGrants';
import { openConditionResponses } from '../src/lib/rules/integration/conditionResponses';
import { getConditionValue, hasCondition } from '../src/lib/rules/combat/conditionState';
import { demoralizeRequest, feintRequest } from '../src/lib/rules/integration/ordinaryTacticalActions';
import type { SocialChoice } from '../src/lib/rules/integration/nativeSocialChecks';
import { mortalVowDamage } from '../src/lib/rules/integration/bespellStrikes';
import { consumeFeintAttackEffects, feintAttackOffGuard } from '../src/lib/rules/integration/feintAttackEffects';
import { hamperingStanceDifficultKeys } from '../src/lib/rules/combat/hamperingStanceTerrain';
import { consumeNextSaveModifiers, nextSaveModifiers } from '../src/lib/rules/integration/monsterHunter';
import { getEnemyKnowledge } from '../src/lib/rules/combat/enemyDeduction';
import { activeThermalNimbusMode } from '../src/lib/rules/integration/kineticistAuraJunctions';
import { INSPIRING_STANCE_ACTION_ID, marshalAuraRadiusFt } from '../src/lib/rules/integration/marshalFollowups';
import { renewPlantedBannerTempHp } from '../src/lib/rules/integration/classFeatsL4NonCoreMartial';
import { IMPLEMENT_HAND_ID, implementHeld } from '../src/lib/rules/integration/thaumaturge';
import { MIRROR_ADEPT_ID, MIRRORS_REFLECTION, mirrorSettleSpace, mirrorSpace, settleReflection } from '../src/lib/rules/effects/mirrorSelf';
import { canPlaceFootprint } from '../src/lib/rules/combat/gridGeometry';
import { resolveSpellArea, spellAreaTargets } from '../src/lib/rules/integration/spellTargeting';
import { applyLegacyMovementPlacement } from '../src/lib/rules/combat/legacyBoardMovement';
import { settleTurnBoundary } from '../src/lib/rules/integration/turnBoundary';
import { projectStrikeState } from '../src/lib/rules/integration/combatReadProjection';
import { auraSaveModifiers,commanderBannerAffects } from '../src/lib/rules/integration/commanderBannerAura';
import { commanderSignalRecipients,commanderTacticBannerReady,RELOAD_TACTIC,STRIKE_HARD } from '../src/lib/rules/integration/commanderTactics';
import { consumeCriticalCooperation, cooperationModifiers } from '../src/lib/rules/imports/archetypeGrants';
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
  const shielding=run([shielded, foe], 'Shielding Taunt', ['foe']);
  assert.ok(hasCondition(shielding.me, 'Shield Raised'));
  assert.equal(shielding.me.flourishUsed,true);
  assert.equal(shielding.me.actionsRemaining,2);
  denied(shielding.state,'Shielding Taunt',['foe']);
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
  const distant=actor({id:'distant',x:11,y:5});
  const plantedOwner=planted.other('actor');
  assert.ok(commanderBannerAffects([...planted.state,distant],plantedOwner,distant,geometry('actor').strike));
  const squadOwner={...plantedOwner,daily:{preparedTactics:['Reload!'],commanderSquadmateIds:['source-ally']}};
  const squad={...ally,sourceCharacterId:'source-ally'};
  assert.equal(commanderTacticBannerReady(squadOwner,RELOAD_TACTIC),true);
  assert.equal(commanderTacticBannerReady(squadOwner,STRIKE_HARD),false);
  assert.ok(commanderSignalRecipients([squadOwner,squad],squadOwner,geometry('actor').strike!).some(c=>c.id===squad.id));
  assert.ok(!commanderSignalRecipients([squadOwner,{...squad,conditions:[{name:'Deafened'}]}],squadOwner,geometry('actor').strike!).some(c=>c.id===squad.id));
  const spent = planted.state.map((c) => (c.id === 'ally' ? { ...c, tempHp: 2 } : c));
  assert.equal(renewPlantedBannerTempHp(spent, ['ally'], { encounter, tileMap }).find((c) => c.id === 'ally')!.tempHp, 12);
  const reset=planted.state.map(c=>c.id==='actor'?{...c,actionsRemaining:3}:c);
  const retrieved=run(reset,'Plant Banner',[],{mode:'retrieve'});
  assert.equal(renewPlantedBannerTempHp(retrieved.state.map(c=>c.id==='ally'?{...c,tempHp:2}:c),['ally'],{encounter,tileMap}).find(c=>c.id==='ally')!.tempHp,2);
  const scared = actor({ ...ally, conditions: [{ name: 'Frightened', value: 2, sourceId: 'foe', effectSave: { save: 'will', dc: 18, traits: ['mental', 'fear'] } }] });
  denied([commander,scared], "Banner's Inspiration");
  const wielded={...commander,commanderBanner:{itemId:'class-commander-banner',worn:false},heldItemHands:{'class-commander-banner':1},carriedItems:[{id:'class-commander-banner',hands:1}] as unknown as Combatant['carriedItems']};
  const roused = run([wielded, scared], "Banner's Inspiration", [], { answer: 'Ally: no new save' });
  assert.equal(getConditionValue(roused.other('ally'), 'Frightened'), 1);
  assert.equal(roused.me.flourishUsed,true);
  assert.equal(roused.other('ally').sourceScopedEffects?.length??0,0);
  denied([roused.me,scared],"Banner's Inspiration");
  const retried=run([wielded,scared],"Banner's Inspiration",[],{answer:'Ally: new save against Frightened 1 (DC 18)',d20:1});
  const retryTarget=retried.other('ally');
  assert.ok(retryTarget.sourceScopedEffects?.some(e=>e.sourceId==='feats:L2mQO4q8nPdUDVjO'&&e.duration.kind==='elapsed'&&e.duration.expiresAtSeconds===1606));
  assert.equal(getConditionValue(retryTarget,'Frightened'),1);
  denied([wielded,retryTarget],"Banner's Inspiration");
  const again=run([wielded,retryTarget],"Banner's Inspiration",[],{round:101,answer:'Ally: no new save'});
  assert.equal(getConditionValue(again.other('ally'),'Frightened'),0);

}
// A marshal's aura and Bless reach every native roll, not only the board's old Strike.
{
  const blade = { id: 'blade', name: 'Longsword', attackBonus: 12, damageDice: 1, damageDie: 8, damageBonus: 4, damageType: 'slashing', traits: [], isRanged: false, weaponCategory: 'martial' } as never;
  const marshal = actor({ id: 'marshal', x: 5, y: 6, feats: [{ id: 'm', name: 'Marshal Dedication', category: 'Archetype', level: 2, summary: '', ruleStatus: 'resolved', publishedFeatSourceId: 'feats:MYzRfNExDYp25rro' }] });
  const inspiring = { ...marshal, stanceState: { active: { id: INSPIRING_STANCE_ACTION_ID, effectIds: [] } } } as unknown as Combatant;
  const striker = actor({ weapons: [blade] });
  const bonus = (others: Combatant[]) => {
    const g = geometry('actor');
    const attacker = projectStrikeState([striker, foe, ...others], g.tileMap)[0];
    return attacker.conditions.map((c) => c.name).sort().join();
  };
  const caster = { ...ally, id: 'caster', conditions: [{ name: 'Bless Aura' as const, durationRounds: 10 }] };
  assert.equal(bonus([marshal]), 'Marshal Aura');
  assert.equal(bonus([inspiring, caster]), 'Blessed,Inspiring Marshal Aura,Marshal Aura');
  assert.equal(bonus([{ ...inspiring, x: 11, y: 11 }]), '');
  const view = { encounter, tileMap, lightSources: [], darknessZones: [] };
  const saves = (source: Combatant, traits: string[]) => auraSaveModifiers([striker, source], striker, 'will', traits, view).length;
  assert.deepEqual([saves(marshal, ['fear', 'mental']), saves(marshal, ['mental']), saves(inspiring, ['mental']), saves(inspiring, ['fire'])], [1, 0, 1, 0]);
}
// Turn Away Misfortune: the reaction takes the misfortune off the next roll, but not off a run of them.
{
  const omen = (value: number) => ({ name: 'Ill Omen' as const, value, durationRounds: 1 });
  const cursed = actor({ className: 'Thaumaturge', reactionAvailable: true, conditions: [omen(1)], feats: [acquired('Turn Away Misfortune', 'Class', 2)] });
  const { me } = run([cursed], 'Turn Away Misfortune');
  assert.deepEqual([me.conditions.length, me.reactionAvailable, me.actionsRemaining], [0, false, cursed.actionsRemaining]);
  for (const over of [{ conditions: [] }, { conditions: [omen(2)] }, { reactionAvailable: false }]) denied([{ ...cursed, ...over } as Combatant], 'Turn Away Misfortune');
}
// Eerie Environs: a hidden ranger frightens without a shared language.
{
  const ranger = actor({ className: 'Ranger', level: 8, skills: { intimidation: 10 }, playerLanguages: ['Common'], feats: [acquired('Eerie Environs', 'Class', 8)] } as Partial<Combatant>);
  const prey = { ...actor({ id: 'prey', side: 'enemy' }), saves: { fortitude: 0, reflex: 0, will: 0 }, languages: ['Aklo'] } as Combatant;
  const total = (over: Partial<Combatant>) => { const me = { ...ranger, ...over }; return resolveDemoralizeCheck([me, prey], me, prey, () => 10).total; };
  const hidden = { conditions: [{ name: 'Hidden' as const, vsId: 'prey' }] };
  assert.equal(total(hidden) - total({}), 4);
  assert.equal(total({ ...hidden, feats: [] }), total({}));
}
// Mirror implement: two spaces at once
{
  const gnome = actor({ className: 'Thaumaturge', thaumaturgeImplement: 'mirror', heldWeaponHands: { [IMPLEMENT_HAND_ID]: 1 }, freeHands: 1, weapons: [{ id: 'sword', name: 'Shortsword', attackBonus: 9, damage: '1d6', damageType: 'piercing', traits: [], isRanged: false } as never] });
  const threatened = { ...foe, x: 6, y: 5 };
  assert.ok(implementHeld(gnome));
  denied([gnome, threatened, ally], "Mirror's Reflection", [], '6,5');
  denied([gnome, threatened, ally], "Mirror's Reflection", [], '9,5');
  assert.equal(isOffGuardAgainst(threatened, gnome, [gnome, threatened], true).flanked, false);
  const both = run([gnome, threatened, ally], "Mirror's Reflection", [], { mode: '7,5' });
  assert.deepEqual(mirrorSpace(both.me), { x: 7, y: 5, zFt: 0 });
  assert.equal(isOffGuardAgainst(threatened, both.me, both.state, true).flanked, true, 'it flanks with itself');
  assert.equal(canPlaceFootprint({ ...ally, x: 7, y: 5 }, encounter, tileMap, both.state), false, 'the reflection takes up its space');
  // A burst over both images, or over only the reflection, affects its user once.
  const area = (x: number, y: number) => spellAreaTargets(resolveSpellArea({ targetType: 'aoeBurst', rangeFt: 120, areaRadiusFt: 5 }, { x: 0, y: 0, zFt: 0 }, { x, y }, 120, encounter, tileMap)!, [both.me], 'foe');
  assert.equal(area(8, 5).length, 1);
  assert.equal(area(10, 10).length, 0);
  const swap = dispatchCombatAction(initialCombatantSnapshot(both.state), l4ClassFeatRequest('swap', 'actor', MIRRORS_REFLECTION + ':swap'), 0, geometry('actor'), rolls(1)).snapshot.state;
  assert.deepEqual([swap[0].x, mirrorSpace(swap[0])!.x, swap[0].actionsRemaining], [7, 5, 2]);
  // Mirror adept (7): an enemy beside a self that damages its user lets that self shatter; the other one was real.
  {
    const adept = { ...both.me, level: 8, feats: [...both.me.feats!, acquired('Adept Benefit (Mirror)', 'Feature', 7)].map((f) => (f.name === 'Adept Benefit (Mirror)' ? { ...f, publishedFeatSourceId: MIRROR_ADEPT_ID } : f)) } as Combatant;
    const near = { ...ally, x: 8, y: 6 }, state = [adept, { ...threatened, x: 8, y: 5 }, near];
    const hurt = (list: Combatant[], attackerId = 'foe', amount = 9) => applyCombatDamage(list, { targetId: 'actor', rawDamage: amount, damageType: 'slashing', isCrit: false, extra: { attackerId } }, 'foe', () => 1).state;
    const asked = (list: Combatant[]) => openConditionResponses(list).filter((x) => x.actionId === MIRROR_ADEPT_ID).flatMap((x) => x.uses.map((u) => u.mode));
    assert.deepEqual(asked(hurt(state)), ['reflection'], 'only the self the enemy is beside');
    assert.deepEqual([asked(hurt([both.me, ...state.slice(1)])), asked(hurt(state.map((c) => (c.id === 'foe' ? { ...c, x: 11 } : c)))), asked(hurt(state, near.id)), asked(hurt([{ ...adept, level: 6 } as Combatant, ...state.slice(1)]))], [[], [], [], []]);
    const shatter = (list: Combatant[], mode: string) => dispatchCombatAction(initialCombatantSnapshot(list), l4ClassFeatRequest('shatter', 'actor', MIRROR_ADEPT_ID, [], { mode }), 0, geometry('foe'), rolls(1)).snapshot.state;
    const was = hurt(state), now = shatter(was, 'reflection'), lost = (id: string) => was.find((c) => c.id === id)!.currentHp - now.find((c) => c.id === id)!.currentHp;
    assert.deepEqual([lost('foe'), lost(near.id), lost('actor')], [6, 6, 0], '2 + half level to everyone else beside it');
    assert.deepEqual([now[0].x, mirrorSpace(now[0]), asked(now)], [5, undefined, []]);
    const small = hurt(state, 'foe', 3);
    assert.equal(small[1].currentHp - shatter(small, 'reflection')[1].currentHp, 3, 'never more than the damage taken');
    assert.deepEqual([shatter(was, 'self')[1].currentHp, mirrorSpace(shatter(was, 'skip')[0])], [was[1].currentHp, { x: 7, y: 5, zFt: 0 }]);
  }
  // Walking away ends it; the choice of which image was real survives its end until an action is paid for.
  assert.equal(mirrorSpace(applyLegacyMovementPlacement(swap, swap[0], 8, 5, 0, ['7,5', '8,5'])[0]), undefined);
  const auraGeometry = { encounter, tileMap, lightSources: [], darknessZones: [], reviewedAuras: [] } as never;
  const pass = (state: Combatant[], id: string, round: number) => settleTurnBoundary(state, id, round, new Set([id]), { sizeGeometry: { encounter, tileMap } as never, auraGeometry }).state;
  const far = { ...threatened, x: 9, y: 5 };
  const foeTurn = pass(both.state.map((c) => (c.id === 'foe' ? far : c)).filter((c) => c.id !== 'ally'), 'actor', 1);
  assert.equal(foeTurn.find((c) => c.id === 'actor')!.x, 7, 'a foe deals with the nearer image');
  const again = pass(foeTurn, 'foe', 1).find((c) => c.id === 'actor')!;
  assert.deepEqual([mirrorSpace(again), mirrorSettleSpace(again)], [undefined, { x: 5, y: 5, zFt: 0 }]);
  const real = dispatchCombatAction(initialCombatantSnapshot([again, far]), l4ClassFeatRequest('real', 'actor', MIRRORS_REFLECTION + ':swap'), 0, geometry('actor', 2), rolls(1)).snapshot.state[0];
  assert.deepEqual([real.x, mirrorSettleSpace(real)], [5, undefined]);
  assert.equal(mirrorSettleSpace(settleReflection(again)), undefined);
}
// Kineticist
{
  const kin = actor({ className: 'Kineticist', kineticAuraActive: true, feats: [feat('Thermal Nimbus')] });
  const { me } = run([kin, foe], 'Thermal Nimbus', [], { mode: 'cold' });
  assert.equal(activeThermalNimbusMode(me), 'cold');
  assert.equal(activeThermalNimbusMode({ ...me, stanceState: {} }), undefined, 'ends with the stance');
}
// Other books
{
  const brewer = actor({ className: 'Alchemist', freeHands: 1, feats: [feat('Fermenting Liquors')] });
  const served = run([brewer, { ...ally, currentHp: 20 }], 'Fermenting Liquors', ['ally']);
  assert.equal(served.other('ally').currentHp, 28);
  denied(served.state, 'Fermenting Liquors', ['ally']);
  const rogue = actor({ className: 'Rogue', feats: [feat('Battle Assessment')] });
  const seen = run([rogue, foe], 'Battle Assessment', ['foe'], { d20: 15 });
  assert.deepEqual([seen.events[0].data.secret, String(seen.events[0].data.detail).startsWith('Perception')], [true, true]);
  denied(seen.state, 'Battle Assessment', ['foe']);
  const slotCast = { kind: 'spell-cast', spellRank: 2, casterIndex: 0, cantrip: false, grantedSelfBloodMagic: false, fromSlot: true } as const;
  const animist = actor({ className: 'Animist', feats: [feat("Channeler's Stance", 1), feat('Channeled Protection')] });
  const channeling = run([animist, ally], "Channeler's Stance").state;
  denied(channeling, 'Channeled Protection');
  const ready = channeling.map((c) => (c.id === 'actor' ? { ...c, mostRecentAction: slotCast } : c));
  const guarded = run(ready, 'Channeled Protection');
  for (const [now, before] of [[guarded.me, animist], [guarded.other('ally'), ally]]) {
    assert.equal(getEffectiveAC(now, foe, guarded.state, tileMap).ac, getEffectiveAC(before, foe, [animist, ally], tileMap).ac + 1);
    assert.equal(getEffectiveSave(now, 'reflex'), getEffectiveSave(before, 'reflex') + 1);
  }
  denied([{ ...animist, mostRecentAction: slotCast }, ally], 'Channeled Protection');
  const sheet = buildCharacterSheetFromDraft(createRecommendedDraft('Commander', 1));
  const commander = actor({ className: 'Commander', heldItemHands: { 'class-commander-banner': 1 }, carriedItems: [{ id: 'class-commander-banner', hands: 1 }] as unknown as Combatant['carriedItems'], commanderBanner: { itemId: 'class-commander-banner' } as Combatant['commanderBanner'], feats: [...sheet.feats.filter((f) => f.category === 'Feature'), feat('Banner Twirl')] });
  const twirled = run([commander, ally, foe], 'Banner Twirl');
  const sight = (ranged: boolean) => getTargetVisibilityState(foe, twirled.other('ally'), encounter, tileMap, [], [], ranged).state;
  assert.deepEqual([sight(true), sight(false)], ['concealed', 'observed'], 'only ranged attacks');
  const exemplar = actor({ className: 'Exemplar', feats: [feat('Vow of Mortal Defiance', 1)] });
  denied([exemplar, foe], 'Vow of Mortal Defiance', ['foe']);
  const fiend = { ...foe, traits: ['fiend', 'unholy'] };
  const sworn = run([exemplar, fiend], 'Vow of Mortal Defiance', ['foe']);
  assert.equal(mortalVowDamage(sworn.me, fiend)[0].damageType, 'spirit');
  assert.equal(mortalVowDamage({ ...sworn.me, turnSourceUses: ['feats:KFM6XeDnQoYQsIM5'] }, fiend).length, 0, 'once per round');
  denied(sworn.state, 'Vow of Mortal Defiance', ['foe']);
  const pistol = (id: string, loaded: boolean) => ({ id, name: id, group: 'firearm', attackBonus: 10, handsRequired: 1, attackHands: 1, damageDice: 1, damageDie: 4, damageBonus: 0, damageType: 'piercing', propertyRunes: [], isRanged: true, rangeIncrementFt: 40, reachFt: 5, reload: 1, loaded, traits: [] }) as Combatant['weapons'][number];
  const slinger = actor({ className: 'Gunslinger', feats: [feat('Ostentatious Reload')], weapons: [pistol('a', false), pistol('b', false)], heldWeaponHands: { a: 1, b: 1 }, freeHands: 0 });
  // Easy DC for level 4 is 17; Performance +11.
  assert.deepEqual(run([slinger, foe], 'Ostentatious Reload', [], { d20: 10, answer: 'Reload b' }).me.weapons.map((w) => w.loaded), [false, true]);
  assert.deepEqual(run([slinger, foe], 'Ostentatious Reload', [], { d20: 20 }).me.weapons.map((w) => w.loaded), [true, true]);
  assert.deepEqual(run([slinger, foe], 'Ostentatious Reload', [], { d20: 4, answer: 'Drop a' }).me.heldWeaponHands, { b: 1 });

  // A Feint or Demoralize made another way runs through the ordinary check.
  const social = (id: string, name: string, level: number): ImportedFeat => ({ id, publishedFeatSourceId: id, name, category: 'Class', level, summary: '', ruleStatus: 'resolved' });
  const far = { ...foe, x: 11, y: 5, perception: 6 };
  const attempt = (state: Combatant[], request: typeof feintRequest, choice: SocialChoice, d20: number) => dispatchCombatAction(initialCombatantSnapshot(state), request('s', 'actor', 'foe', choice), 0, geometry('actor'), rolls(d20)).snapshot;
  const pistoleer = actor({ className: 'Gunslinger', feats: [social('feats:A2EBy2L4acrehiAA', 'Pistol Twirl', 2), social('feats:XQEoKoFtq8n3wgA3', 'Warning Shot', 2)], weapons: [pistol('a', true)], heldWeaponHands: { a: 1 }, freeHands: 1 });
  const twirl = { style: 'feats:A2EBy2L4acrehiAA', weaponId: 'a' };
  assert.equal(attempt([pistoleer, far], feintRequest, {}, 15).revision, 0, 'an ordinary Feint needs melee reach');
  const fooled = attempt([pistoleer, far], feintRequest, twirl, 12).state;
  assert.deepEqual([true, false].map((melee) => feintAttackOffGuard(fooled[1], fooled[0], melee)), [true, true]);
  const shot = consumeFeintAttackEffects(fooled[0], 'foe', false);
  assert.ok(!feintAttackOffGuard(fooled[1], shot, true), 'one attack uses it up');
  const clumsy = attempt([pistoleer, far], feintRequest, twirl, 1).state;
  assert.ok(feintAttackOffGuard(clumsy[0], clumsy[1], false), 'a critical failure turns it around');
  assert.equal(attempt([{ ...pistoleer, weapons: [pistol('a', false)] }, far], feintRequest, twirl, 12).revision, 0, 'the pistol must be loaded');
  const warned = attempt([pistoleer, far], demoralizeRequest, { style: 'feats:XQEoKoFtq8n3wgA3', weaponId: 'a' }, 12).state;
  assert.deepEqual([getConditionValue(warned[1], 'Frightened'), warned[0].weapons[0].loaded], [1, false]);
  const bard = actor({ className: 'Bard', feats: [social('feats:0HoViOwAXOAb6uBy', 'Misdirecting Composition', 4)], mostRecentAction: { ...slotCast, composition: true } });
  const beside = { ...foe, x: 5, y: 7, perception: 6 }, reach = { ...ally, weapons: [{ ...pistol('sword', true), group: 'sword', isRanged: false, reload: 0 }] as Combatant['weapons'] };
  const misdirect = { style: 'feats:0HoViOwAXOAb6uBy', allyId: 'ally' };
  const trained = (deception: 0 | 2, performance: 0 | 2) => ({ ...bard, skillRanks: { ...bard.skillRanks, deception, performance } });
  assert.deepEqual([trained(0, 2), trained(2, 0)].map((b) => attempt([b, beside, reach], feintRequest, misdirect, 12).revision > 0), [true, false], 'training in Performance is what counts');
  const opened = attempt([bard, beside, reach], feintRequest, misdirect, 12).state;
  assert.deepEqual([feintAttackOffGuard(opened[1], opened[2], true), feintAttackOffGuard(opened[1], opened[0], true)], [true, false], 'the ally gets the opening');
  assert.equal(attempt([{ ...bard, mostRecentAction: slotCast }, beside, reach], feintRequest, misdirect, 12).revision, 0, 'only right after a composition');
  assert.equal(attempt(opened.map((c) => (c.id === 'actor' ? { ...c, mostRecentAction: bard.mostRecentAction } : c)), feintRequest, misdirect, 12).revision, 0, 'once per hour');
}
// Archetype and skill feats, known by their published ids.
{
  const { reconcileCombatTemporaryHp } = await import('../src/lib/rules/integration/combatTemporaryHp');
  const { nextAttackOffGuard, spendNextAttackHelp } = await import('../src/lib/rules/combat/nextAttack');
  const { duelistDamage } = await import('../src/lib/rules/integration/bespellStrikes');
  const { lookupCompendiumFeat } = await import('../src/lib/pf2eRulesCompendium');
  const { classifyImportedFeat } = await import('../src/lib/pf2eCompendium');
  const { liveCompiledModifiers } = await import('../src/lib/rules/integration/liveCompiledEffects');
  const firstNew = L4_CLASS_FEAT_ACTION_SPECS.findIndex((s) => s.name === "Hellbreaker's Resolve");
  for (const s of L4_CLASS_FEAT_ACTION_SPECS.slice(firstNew).filter((x) => !x.feat)) {
    const published = lookupCompendiumFeat(s.name)!;
    // A passive feat can explicitly grant a paid activity without a printed
    // action icon on the feat itself. Verify those grants by source and action metadata.
    if (published.a === 'p') {
      const grants: Record<string, { cost: number; traits: string[] }> = {
        'feats:ShH7Wl7xfJL07DZC': { cost: 1, traits: ['leshy', 'move'] },
        'feats:leVsltEM29FfKSr0': { cost: 1, traits: ['gnome', 'manipulate'] },
      };
      const granted = grants[s.id];
      assert.ok(granted, s.name + ' must explicitly grant an action');
      assert.equal(published.sourceId, s.id, s.name);
      assert.ok(published.t.every((trait) => s.traits.includes(trait)), s.name);
      assert.deepEqual([s.cost ?? 1, [...s.traits].sort()], [granted.cost, [...granted.traits].sort()], s.name);
      // Import preserves the passive parent; native action routing uses its published source ID.
      const imported = classifyImportedFeat(s.name, 'Ancestry', 5);
      assert.deepEqual([imported.publishedFeatSourceId, imported.actions], [s.id, 'passive'], s.name);
    } else {
      assert.deepEqual([published.sourceId, published.a === 'f' ? 0 : Number(published.a), [...published.t].sort()], [s.id, s.cost ?? 1, [...s.traits].sort()], s.name);
      assert.equal(classifyImportedFeat(s.name, 'Archetype', 4).combatActionKey, 'custom_active', s.name + ' is offered on the board');
    }
  }
  const owner = (name: string, o: Partial<Combatant> = {}, category: ImportedFeat['category'] = 'Archetype') => actor({ feats: [feat(name, 4, category)], ...o });
  const blade = (o: object = {}) => ({ id: 'w', name: 'Longsword', damageDice: 2, damageDie: 8, damageBonus: 0, attackBonus: 10, damageType: 'slashing', isRanged: false, traits: [], propertyRunes: [], group: 'sword', reload: 0, reachFt: 5, ...o }) as unknown as NonNullable<Combatant['weapons']>[number];
  const will = (c: Combatant) => resolveRolledEffectSave(c, 'will', 10, 20, []).rollTotal, fearful = (c: Combatant) => resolveRolledEffectSave(c, 'will', 10, 20, ['fear']).rollTotal;

  const braced = run([owner("Hellbreaker's Resolve"), foe], "Hellbreaker's Resolve");
  assert.deepEqual([braced.me.tempHp, will(braced.me) - will(actor({}))], [4, 1]);
  const drained = reconcileCombatTemporaryHp({ ...braced.me, tempHp: 0, temporaryHpSource: undefined });
  assert.equal(will(drained), will(actor({})), 'the bonus ends with the temporary Hit Points');
  assert.equal(will(reconcileCombatTemporaryHp({ ...braced.me, tempHp: 2 })), will(braced.me));
  denied(braced.state, "Hellbreaker's Resolve");
  denied([owner("Hellbreaker's Resolve", { tempHp: 9 }), foe], "Hellbreaker's Resolve");

  const tempo = run([owner('Fleet Tempo'), foe, ally, { ...ally, id: 'far', x: 11, y: 11, name: 'Far' }], 'Fleet Tempo');
  assert.deepEqual(tempo.state.map((c) => liveCompiledModifiers(c, 'all-speeds').map((m) => m.value)), [[10], [], [10], []]);
  denied(tempo.state, 'Fleet Tempo');

  const calm = run([owner('Face Your Fears', { conditions: [{ name: 'Frightened', value: 1 }] })], 'Face Your Fears').me;
  assert.deepEqual([getConditionValue(calm, 'Frightened'), fearful(calm) - fearful(actor({})), will(calm) - will(actor({}))], [0, 1, 0]);
  const shaken = run([owner('Face Your Fears', { conditions: [{ name: 'Frightened', value: 2 }] })], 'Face Your Fears').me;
  assert.deepEqual([getConditionValue(shaken, 'Frightened'), shaken.compiledEffects], [1, undefined]);
  denied([owner('Face Your Fears')], 'Face Your Fears');

  const { initializeCombatants } = await import('../src/lib/combatEngine');
  const surgeon = owner('In Lightning, Life', { heldWeaponHands: {}, freeHands: 2, carriedItems: [{ id: 'kit', name: "Healer's Toolkit", hands: 2, toolkit: { kind: 'healing', bonus: 0, worn: true } }] as unknown as Combatant['carriedItems'] });
  denied([owner('In Lightning, Life'), foe, ally], 'In Lightning, Life', ['ally']);
  const jolted = run([surgeon, foe, ally], 'In Lightning, Life', ['ally'], { d20: 11 });
  assert.equal(jolted.other('ally').tempHp, 6, '2d4');
  denied([surgeon, foe, { ...ally, resistances: [{ type: 'electricity', value: 5 }] }], 'In Lightning, Life', ['ally']);

  const scared = { ...ally, conditions: [{ name: 'Frightened', value: 3, spellDC: 20 }, { name: 'Clumsy', value: 1, spellDC: 20 }] } as Combatant;
  const equal = [owner('Commitment to Equality', { skillRanks: { diplomacy: 4 } as Combatant['skillRanks'] }, 'Skill'), foe, scared];
  assert.deepEqual(l4ActionModes(equal, 'actor', specFor('Commitment to Equality').id, 'ally', geometry('actor').strike).map((m) => m.key), ['Frightened'], 'an expert eases fear and stupor only');
  for (const [d20, left] of [[20, 1], [12, 2], [5, 3], [1, 4]]) {
    const r = run(equal, 'Commitment to Equality', ['ally'], { mode: 'Frightened', d20 });
    assert.equal(getConditionValue(r.other('ally'), 'Frightened'), left, 'd20 ' + d20);
    denied(r.state, 'Commitment to Equality', ['ally'], 'Frightened');
  }

  const sword = blade(), other = { ...foe, id: 'other', name: 'Other', x: 5, y: 4 };
  const duelist = owner("Duelist's Challenge", { weapons: [sword], heldWeaponHands: { w: 1 }, freeHands: 1 });
  const duel = run([duelist, foe, other], "Duelist's Challenge", ['foe']);
  const extra = (a: Combatant, t: Combatant) => duelistDamage(a, sword, t)?.damageModifiers?.[0].value;
  assert.deepEqual([extra(duel.me, foe), extra(duel.me, other), extra(duelist, foe), extra({ ...duel.me, freeHands: 0 }, foe), extra({ ...duel.me, freeHands: 0 }, other)], [2, -2, undefined, undefined, -2]);
  denied(duel.state, "Duelist's Challenge", ['other']);
  run(duel.state.map((c) => (c.id === 'foe' ? { ...c, defeated: true } : c)), "Duelist's Challenge", ['other']);

  // Harsh Judgement: +2 to Demoralize or Seek the condemned foe, -1 for anyone else.
  const { resolveSeekPerception, resolveTargetedCombatSkillCheck, getEffectiveSkill } = await import('../src/lib/rules/combat/statistics');
  const judge = owner('Harsh Judgement', { languages: ['Common'] }), judged = run([judge, foe, other], 'Harsh Judgement', ['foe']);
  const scare = (a: Combatant, t: Combatant) => resolveTargetedCombatSkillCheck(a, 'intimidation', t, 'demoralize').total, seek = (a: Combatant, t: Combatant) => resolveSeekPerception(a, t.id).total;
  for (const total of [scare, seek]) assert.deepEqual([total(judged.me, foe) - total(judge, foe), total(judged.me, other) - total(judge, other)], [2, -1]);
  assert.equal(resolveTargetedCombatSkillCheck(judged.me, 'intimidation', foe, 'coerce').total, resolveTargetedCombatSkillCheck(judge, 'intimidation', foe, 'coerce').total, 'only Demoralize');
  denied(judged.state, 'Harsh Judgement', ['foe']);
  const moved = run(judged.state, 'Harsh Judgement', ['other']).me;
  assert.deepEqual([scare(moved, foe) - scare(judge, foe), scare(moved, other) - scare(judge, other)], [-1, 2], 'one condemned foe at a time');

  // Inspiring Recitation: by Performance rank, once an hour, Sustained up to a minute.
  const reciter = owner('Inspiring Recitation'), gain = (c: Combatant, skill: 'deception' | 'diplomacy') => getEffectiveSkill(c, skill) - getEffectiveSkill(reciter, skill);
  const recited = run([reciter, foe], 'Inspiring Recitation', [], { mode: 'deception' });
  assert.deepEqual([gain(recited.me, 'deception'), gain(recited.me, 'diplomacy')], [2, 0], 'expert in Performance');
  for (const [rank, bonus] of [[2, 1], [6, 3], [8, 4]]) assert.equal(gain(run([{ ...reciter, skillRanks: { performance: rank } as Combatant['skillRanks'] }, foe], 'Inspiring Recitation', [], { mode: 'deception' }).me, 'deception'), bonus);
  denied(recited.state, 'Inspiring Recitation', [], 'deception');
  denied(recited.state, 'Sustain Inspiring Recitation');
  const later = [{ ...recited.me, compiledEffects: undefined }, foe];
  assert.equal(gain(run(later, 'Sustain Inspiring Recitation', [], { round: 2 }).me, 'deception'), 2);
  assert.equal(gain(run(later, 'Sustain Inspiring Recitation', [], { round: 10 }).me, 'deception'), 2);
  assert.throws(() => run(later, 'Sustain Inspiring Recitation', [], { round: 11 }), /maximum of 1 minute/);

  const speaker = owner('Fabricate Truth', { languages: ['Common'] });
  for (const [d20, value] of [[20, 2], [10, 1], [3, 0]]) assert.equal(getConditionValue(run([speaker, foe], 'Fabricate Truth', ['foe'], { d20 }).other('foe'), 'Stupefied'), value);
  denied(run([speaker, foe], 'Fabricate Truth', ['foe'], { d20: 3 }).state, 'Fabricate Truth', ['foe']);
  denied([speaker,{...foe,immunities:['swarm-mind']}],'Fabricate Truth',['foe']);

  const gun = blade({ id: 'g', name: 'Flintlock Pistol', group: 'firearm', isRanged: true, reload: 1, loaded: true, rangeIncrementFt: 40, handsRequired: 1 });
  const phenom = owner('Gunpowder Gauntlet', { weapons: [gun], heldWeaponHands: { g: 1 }, freeHands: 1 });
  const pinned = run([phenom, foe, ally], 'Gunpowder Gauntlet', ['foe'], { d20: 10 });
  const against = (c: Combatant) => ['actor', 'ally'].map((id) => liveCompiledModifiers(c, 'attack-other-than-origin', undefined, undefined, id).map((m) => m.value));
  assert.deepEqual(against(pinned.other('foe')), [[], [-1]], 'only attacks on others suffer');
  assert.deepEqual(against(run(pinned.state, 'Gunpowder Gauntlet', ['foe'], { d20: 20 }).other('foe')), [[], [-2]], 'a new use replaces the old one');
  denied([{ ...phenom, weapons: [{ ...gun, loaded: false }] }, foe], 'Gunpowder Gauntlet', ['foe']);

  const clown = owner('Distracting Pratfall', {}, 'Skill'), sees = { ...foe, perception: 6 };
  const pratfall = (d20: number) => run([clown, sees, ally], 'Distracting Pratfall', ['foe'], { d20 });
  const great = pratfall(18), good = pratfall(10), bad = pratfall(1);
  assert.ok([great, good, bad].every((r) => hasCondition(r.me, 'Prone')));
  assert.deepEqual([nextAttackOffGuard(good.other('foe'), ally), nextAttackOffGuard(good.other('foe'), good.me), nextAttackOffGuard(spendNextAttackHelp(good.other('foe'), ally), ally)], [true, false, false], 'the next attack by someone else');
  assert.ok(nextAttackOffGuard(spendNextAttackHelp(great.other('foe'), ally), ally), 'every attack after a critical success');
  assert.ok(bad.me.currentHp < 40);

  const ghost = owner('Frightful Moan', { classDC: 20 }), golem = { ...foe, id: 'golem', name: 'Golem', x: 5, y: 4, traits: ['construct'] }, deaf = { ...foe, id: 'deaf', name: 'Deaf', x: 4, y: 4, conditions: [{ name: 'Deafened' }] } as Combatant;
  const moan = run([ghost, foe, ally, golem, deaf], 'Frightful Moan', [], { d20: 8 });
  assert.deepEqual(moan.state.map((c) => getConditionValue(c, 'Frightened')), [0, 1, 1, 0, 0], 'allies hear it too');
  assert.equal(getConditionValue(run([ghost, foe], 'Frightful Moan', [], { d20: 1 }).other('foe'), 'Frightened'), 2);
  denied(moan.state, 'Frightful Moan');

  const struck = (o: object = {}) => ({ weapons: [sword, blade({ id: 'c', name: 'Club', damageType: 'bludgeoning' })], heldWeaponHands: { w: 1, c: 1 }, lastActionStrike: { targetId: 'foe', weaponId: 'w', hit: true, ...o } });
  const veil = run([owner('Gossamer Blade', struck({ offGuard: true })), foe], 'Gossamer Blade', ['foe']);
  assert.deepEqual(veil.other('foe').conditions.map((c) => [c.name, c.damageType, c.damageFormula]), [['Persistent Damage', 'force', '2d6']]);
  denied([owner('Gossamer Blade', struck()), foe], 'Gossamer Blade', ['foe']);
  denied([owner('Gossamer Blade', struck({ offGuard: true, hit: false })), foe], 'Gossamer Blade', ['foe']);

  const slashed = { ...struck(), strikeBeforeThisAction: { targetId: 'foe', weaponId: 'w', hit: true } }, tough = { ...foe, currentHp: 60, maxHp: 60 };
  const rend = run([owner('Rend Mimicry', slashed), tough], 'Rend Mimicry', ['foe'], { d20: 11 });
  assert.deepEqual([rend.other('foe').currentHp, rend.me.flourishUsed], [56, true]);
  assert.equal(run([owner('Rend Mimicry', { ...slashed, level: 16 }), tough], 'Rend Mimicry', ['foe'], { d20: 11 }).other('foe').currentHp, 48);
  for (const o of [{ strikeBeforeThisAction: undefined }, { strikeBeforeThisAction: { targetId: 'foe', weaponId: 'c', hit: true } }, { strikeBeforeThisAction: { targetId: 'other', weaponId: 'w', hit: true } }, { flourishUsed: true }]) denied([owner('Rend Mimicry', { ...slashed, ...o }), tough], 'Rend Mimicry', ['foe']);

  denied([owner("Poisoner's Twist", struck()), tough], "Poisoner's Twist", ['foe']);
  const { publishedAffliction } = await import('../src/lib/rules/imports/publishedAfflictions');
  const { settlePersistentAfflictionExposure } = await import('../src/lib/rules/integration/afflictionConditions');
  const venom = publishedAffliction('pathfinder-monster-core:1uVwkGlqYzyWaDMy')!;
  const poisoned = settlePersistentAfflictionExposure([], venom.source.rootId + '/item:' + venom.source.itemId, { kind: 'expose', instanceId: 'venom', ownerId: 'actor', recipientId: 'foe', nowSeconds: 0 }, 'failure', (n) => n, (_d, conditions) => ({ conditions, dead: false })).conditions;
  const twist = run([owner("Poisoner's Twist", struck()), { ...tough, conditions: poisoned }], "Poisoner's Twist", ['foe'], { d20: 11 });
  assert.equal(twist.other('foe').currentHp, 52, '1d6 slashing and 1d6 poison');
  const { BLUNT_SHOT, projectWeaponInnovation, weaponModificationChoices } = await import('../src/lib/rules/integration/inventorInnovation');
  const forge = createRecommendedDraft('Inventor', 2), value = weaponModificationChoices.find((m) => m.id === BLUNT_SHOT)!.label;
  const pc = buildCharacterSheetFromDraft({ ...forge, selectedFeats: ['Searing Restoration'], primaryWeaponId: 'shortbow', secondaryWeaponId: 'mace', taggedClassChoices: forge.taggedClassChoices?.map((c) => (c.flag === 'innovation' ? { ...c, value } : c)) });
  const weaponInnovation = projectWeaponInnovation(pc)!;
  const hurt = actor({ className: 'Inventor', level: 2, feats: pc.feats, weapons: pc.weapons, weaponInnovation, heldWeaponHands: { [weaponInnovation.weaponId]: 2 }, currentHp: 5, conditions: [{ name: 'Persistent Damage', damageType: 'bleed', damageFormula: '1d6' }] });
  assert.ok(pc.feats.some((f) => f.name === 'Searing Restoration'));
  const seared = run([hurt, foe, { ...ally, currentHp: 10 }], 'Searing Restoration', [], { mode: 'actor', d20: 15 });
  assert.deepEqual([seared.me.currentHp, hasCondition(seared.me, 'Persistent Damage')], [13, false]);
  assert.equal(run([hurt, foe, { ...ally, currentHp: 10 }], 'Searing Restoration', [], { mode: 'ally', d20: 15 }).other('ally').currentHp, 18);
  denied([hurt, foe, { ...ally, x: 9 }], 'Searing Restoration', [], 'ally');
}
// L5-L6 party choices: Stretching Reach (Minotaur), Energized Font (Gnome), Cadence Call (Marshal).
{
  const { meleeReachFt } = await import('../src/lib/rules/combat/sizeEffects');
  const minotaur = actor({ level: 5, feats: [feat('Stretching Reach', 5, 'Ancestry')] });
  const greataxe = { id: 'axe', name: 'Greataxe', attackBonus: 12, damageDice: 1, damageDie: 12, damageBonus: 4, damageType: 'slashing', isRanged: false, handsRequired: 2, reachFt: 5, traits: [], propertyRunes: [] } as unknown as Combatant['weapons'][number];
  const shortsword = { ...greataxe, id: 'short', name: 'Shortsword', handsRequired: 1 as const };
  assert.equal(meleeReachFt(minotaur, greataxe), 5, '5 ft before entering Stretching Reach');
  const stretched = run([minotaur, foe], 'Stretching Reach').me;
  assert.equal(stretched.stanceState?.active?.id, 'feats:1yXmi6vKae6J1A0L');
  assert.equal(meleeReachFt(stretched, greataxe), 10, 'two-handed melee weapon without reach gains 10 ft reach');
  assert.equal(meleeReachFt(stretched, shortsword), 5, 'one-handed weapon unchanged');
  denied([{ ...minotaur, feats: [] }, foe], 'Stretching Reach');

  const gnome = actor({ level: 5, focusPointsCurrent: 1, focusPointsMax: 2, feats: [feat('Energized Font', 5, 'Ancestry')] });
  const energized = run([gnome, foe], 'Energized Font');
  assert.equal(energized.me.focusPointsCurrent, 2, 'regains 1 Focus Point');
  denied([energized.me, foe], 'Energized Font');
  denied([{ ...energized.me, focusPointsCurrent: 1 }, foe], 'Energized Font');
  denied([{ ...gnome, focusPointsCurrent: 2, focusPointsMax: 2 }, foe], 'Energized Font');

  const marshal = actor({ level: 6, feats: [{ id: 'feats:MYzRfNExDYp25rro', publishedFeatSourceId: 'feats:MYzRfNExDYp25rro', name: 'Marshal Dedication', category: 'Archetype', level: 2, summary: '', ruleStatus: 'resolved' }, feat('Cadence Call', 6, 'Archetype')] });
  const nearAlly = { ...ally, id: 'near', x: 5, y: 6 };
  const farAlly = { ...ally, id: 'far', x: 11, y: 6 };
  const called = run([marshal, nearAlly, farAlly, foe], 'Cadence Call');
  assert.equal(called.me.flourishUsed, true);
  const quick = called.other('near').conditions.find((c) => c.name === 'Quickened');
  assert.deepEqual(quick?.extraActions, ['basic:stride'], 'ally in marshal aura is Quickened for Stride');
  assert.ok(!hasCondition(called.other('far'), 'Quickened'), 'ally outside aura is unaffected');
  denied([called.me, nearAlly, foe], 'Cadence Call');
  denied([{ ...marshal, flourishUsed: true }, nearAlly, foe], 'Cadence Call');
  denied([marshal, farAlly, foe], 'Cadence Call');
  denied([marshal, { ...nearAlly, conditions: [{ name: 'Deafened' }] }, foe], 'Cadence Call');
  // Spending the extra Stride costs the ally an action on its next turn; its other actions do not.
  const ready = { ...called.other('near'), quickenedAction: true, actionsRemaining: 3 };
  const after = (kind: 'stride' | 'strike') => applyCombatActionDebit([ready], planCombatActionDebit([ready], 'near', 1, 0, kind)!)[0];
  assert.deepEqual([after('stride').actionsRemaining, getConditionValue(after('stride'), 'Slowed')], [3, 1]);
  assert.deepEqual([after('strike').actionsRemaining, hasCondition(after('strike'), 'Slowed')], [2, false]);

  // Devrin's Cunning Stance: skill checks in the aura gain +1.
  const sly = actor({ level: 4, skills: { ...marshal.skills, deception: 40 }, skillRanks: { ...marshal.skillRanks, deception: 2 }, feats: [marshal.feats![0], feat("Devrin's Cunning Stance", 4, 'Archetype')] } as Partial<Combatant>);
  const entered = run([sly, nearAlly, foe], "Devrin's Cunning Stance").me;
  assert.equal(marshalAuraRadiusFt(entered), 20, 'a critical success widens the aura');
  const athletics = (c: Combatant, state: Combatant[]) => withSkillAuras(state, () => resolveCombatSkillCheck(c, 'athletics', [], 'rolled-skill').total);
  const plain = athletics(nearAlly, [sly]);
  assert.deepEqual([athletics(nearAlly, [entered]), athletics(farAlly, [entered]), athletics(nearAlly, [{ ...entered, defeated: true }])], [plain + 1, plain, plain]);
  assert.equal(athletics({ ...nearAlly, side: 'enemy' } as Combatant, [entered]), athletics({ ...nearAlly, side: 'enemy' } as Combatant, []));
  denied([{ ...sly, skillRanks: { ...sly.skillRanks, deception: 0 } } as Combatant, foe], "Devrin's Cunning Stance");

  // Dash of Herbs (L6 Wood Kineticist): injuries mode heals d10s+4, sickened mode grants Fort save, 10-min immunity.
  const kin = actor({ className: 'Kineticist', level: 6, kineticAuraActive: true, freeHands: 1, feats: [feat('Dash of Herbs', 6, 'Class')] });
  const hurtAlly = { ...ally, id: 'hurt', x: 6, y: 5, currentHp: 10, maxHp: 60 };
  const healed = run([kin, hurtAlly, foe], 'Dash of Herbs', ['hurt'], { mode: 'injuries', d20: 10 });
  assert.ok(healed.other('hurt').currentHp > 10, 'Dash of Herbs heals hurt ally');
  assert.equal(healed.me.actionsRemaining, 1, 'costs 2 actions');
  denied([healed.me, healed.other('hurt'), foe], 'Dash of Herbs', ['hurt'], 'injuries');
  denied([{ ...kin, kineticAuraActive: false }, hurtAlly, foe], 'Dash of Herbs', ['hurt'], 'injuries');
  const sickAlly = { ...hurtAlly, id: 'sick', conditions: [{ name: 'Sickened' as const, value: 2, spellDC: 15 }] };
  const cured = run([kin, sickAlly, foe], 'Dash of Herbs', ['sick'], { mode: 'sickened', d20: 18 });
  assert.ok(getConditionValue(cured.other('sick'), 'Sickened') < 2, 'sickened mode grants a new Fortitude save');

  // Whirling Throw (L6 Wrestler / Monk): throws Grabbed foe, deals bludgeoning damage, Prone on crit, releases on crit fail.
  const wrestler = actor({ level: 6, size: 'Large', playerAttributes: { str: 4, dex: 2, con: 3, int: 0, wis: 1, cha: 1 }, skills: { athletics: 14 }, feats: [feat('Whirling Throw', 6, 'Archetype')] });
  const grabbedFoe = { ...foe, x: 6, y: 5, currentHp: 40, maxHp: 40, saves: { fortitude: 8, reflex: 6, will: 6 }, conditions: [{ name: 'Grabbed' as const, sourceId: 'actor' }] };
  const thrown = run([wrestler, grabbedFoe], 'Whirling Throw', ['foe'], { mode: '10,5', d20: 10 });
  assert.deepEqual([thrown.other('foe').x, thrown.other('foe').y, thrown.me.attacksThisTurn], [10, 5, 1]);
  assert.ok(thrown.other('foe').currentHp < 40, 'thrown foe takes bludgeoning damage');
  assert.ok(!hasCondition(thrown.other('foe'), 'Grabbed'), 'throw releases Grabbed');
  assert.ok(!hasCondition(thrown.other('foe'), 'Prone'), 'ordinary success does not knock Prone');
  const critThrown = run([wrestler, grabbedFoe], 'Whirling Throw', ['foe'], { mode: '10,5', d20: 20 });
  assert.ok(hasCondition(critThrown.other('foe'), 'Prone'), 'critical success knocks Prone');
  const critFail = run([wrestler, { ...grabbedFoe, saves: { fortitude: 20, reflex: 6, will: 6 } }], 'Whirling Throw', ['foe'], { mode: '10,5', d20: 1 });
  assert.deepEqual([critFail.other('foe').x, hasCondition(critFail.other('foe'), 'Grabbed')], [6, false], 'crit fail releases without throwing');
  denied([wrestler, { ...grabbedFoe, conditions: [] }], 'Whirling Throw', ['foe'], '10,5');
}
// L7-L8 party choices: Submission Hold (Wrestler), Drifting Pollen & Sanguivolent Roots (Wood Kineticist), Sanctify Armament (Cleric).
{
  const { bespellStrikeDamage } = await import('../src/lib/rules/integration/bespellStrikes');
  // Submission Hold: Athletics vs Fort DC on Grabbed foe -> Enfeebled 1 on success, Restrained + Enfeebled 2 on crit, releases on fail.
  const wrestler = actor({ level: 8, skills: { athletics: 17 }, feats: [feat('Submission Hold', 8, 'Archetype')] });
  const grabbed = { ...foe, x: 6, y: 5, saves: { fortitude: 12, reflex: 8, will: 8 }, conditions: [{ name: 'Grabbed' as const, sourceId: 'actor' }] };
  const heldHit = run([wrestler, grabbed], 'Submission Hold', ['foe'], { d20: 10 });
  assert.deepEqual([hasCondition(heldHit.other('foe'), 'Grabbed'), getConditionValue(heldHit.other('foe'), 'Enfeebled'), heldHit.me.attacksThisTurn], [true, 1, 1]);
  const heldCrit = run([wrestler, grabbed], 'Submission Hold', ['foe'], { d20: 20 });
  assert.deepEqual([hasCondition(heldCrit.other('foe'), 'Restrained'), getConditionValue(heldCrit.other('foe'), 'Enfeebled')], [true, 2]);
  const heldFail = run([wrestler, { ...grabbed, saves: { fortitude: 25, reflex: 8, will: 8 } }], 'Submission Hold', ['foe'], { d20: 1 });
  assert.equal(hasCondition(heldFail.other('foe'), 'Grabbed'), false, 'failure ends the grab');
  denied([wrestler, { ...grabbed, conditions: [] }], 'Submission Hold', ['foe']);

  // Drifting Pollen: enters stance, creatures in 10-ft aura roll Fort save vs Class DC -> Sickened + Dazzled on failure.
  const pollenKin = actor({ className: 'Kineticist', level: 8, classDC: 26, kineticAuraActive: true, freeHands: 1, feats: [feat('Drifting Pollen', 8, 'Class')] });
  const nearFoe = { ...foe, id: 'near-foe', x: 6, y: 5, saves: { fortitude: 8, reflex: 8, will: 8 } };
  const farFoe = { ...foe, id: 'far-foe', x: 10, y: 5, saves: { fortitude: 8, reflex: 8, will: 8 } };
  const pollinated = run([pollenKin, nearFoe, farFoe], 'Drifting Pollen', [], { d20: 5 });
  assert.equal(pollinated.me.stanceState?.active?.id, 'feats:7W5oubPLcxHJdcHX');
  assert.deepEqual([getConditionValue(pollinated.other('near-foe'), 'Sickened'), hasCondition(pollinated.other('near-foe'), 'Dazzled')], [2, true], 'crit fail -> Sickened 2 + Dazzled');
  assert.equal(hasCondition(pollinated.other('far-foe'), 'Sickened'), false, 'foe outside 10-ft aura unaffected');
  denied([{ ...pollenKin, kineticAuraActive: false }, nearFoe], 'Drifting Pollen');

  // Sanguivolent Roots: 3-action overflow 15-ft burst; damages living foes, heals living allies for half highest, harms void-healing foes, ends aura.
  const rootsKin = actor({ className: 'Kineticist', level: 8, classDC: 26, kineticAuraActive: true, freeHands: 1, actionsRemaining: 3, feats: [feat('Sanguivolent Roots', 8, 'Class')] });
  const livingFoe = { ...foe, id: 'liv', x: 8, y: 5, currentHp: 50, maxHp: 50, saves: { fortitude: 8, reflex: 8, will: 8 } };
  const undeadFoe = { ...foe, id: 'und', x: 9, y: 5, currentHp: 40, maxHp: 40, voidHealing: true, traits: ['undead'] };
  const hurtAlly = { ...ally, id: 'hurt', x: 8, y: 6, currentHp: 10, maxHp: 60 };
  const rooted = run([rootsKin, livingFoe, undeadFoe, hurtAlly], 'Sanguivolent Roots', [], { mode: '8,5', d20: 5 });
  assert.equal(rooted.me.actionsRemaining, 0, 'costs 3 actions');
  assert.equal(rooted.me.kineticAuraActive, false, 'overflow ends kinetic aura');
  const dealt = 50 - rooted.other('liv').currentHp;
  assert.ok(dealt > 0, 'living enemy takes piercing damage');
  assert.equal(rooted.other('hurt').currentHp, 10 + Math.floor(dealt / 2), 'living ally heals half highest damage');
  assert.equal(rooted.other('und').currentHp, 40 - Math.floor(dealt / 2), 'void-healing enemy takes vitality damage');
  denied([{ ...rootsKin, kineticAuraActive: false }, livingFoe], 'Sanguivolent Roots', [], '8,5');

  // Sanctify Armament: 1-action touch weapon for 1 round -> 2d6 spirit vs opposing sanctification; reusing replaces previous.
  const mace = { id: 'mace', name: 'Mace', weaponCategory: 'simple', attackBonus: 14, damageDice: 2, damageDie: 6, damageBonus: 3, damageType: 'bludgeoning', isRanged: false, handsRequired: 1, reachFt: 5, traits: [], propertyRunes: [] } as unknown as Combatant['weapons'][number];
  const cleric = actor({ className: 'Cleric', level: 8, traits: ['humanoid', 'holy'], weapons: [mace], heldWeaponHands: { mace: 1 }, feats: [feat('Sanctify Armament', 8, 'Class')] });
  const pal = { ...ally, id: 'pal', x: 6, y: 5, weapons: [mace], heldWeaponHands: { mace: 1 } };
  const unholyFoe = { ...foe, id: 'demon', traits: ['fiend', 'unholy'] };
  const neutralFoe = { ...foe, id: 'bandit', traits: ['humanoid'] };
  const blessed = run([cleric, pal, unholyFoe], 'Sanctify Armament', ['pal'], { mode: 'mace' });
  assert.deepEqual(bespellStrikeDamage(blessed.other('pal'), mace, unholyFoe)?.activatedDamage, [{ category: 'ordinary', damageType: 'spirit', formula: '2d6' }]);
  assert.equal(bespellStrikeDamage(blessed.other('pal'), mace, neutralFoe), undefined, 'no extra spirit damage vs non-opposed target');
  const reblessed = run([blessed.me, blessed.other('pal'), unholyFoe], 'Sanctify Armament', ['actor'], { mode: 'mace' });
  assert.equal(hasCondition(reblessed.other('pal'), 'Sanctify Armament'), false, 'reusing expires previous Sanctify Armament');
  assert.equal(hasCondition(reblessed.me, 'Sanctify Armament'), true);
  denied([{ ...cleric, traits: ['humanoid'] }, pal], 'Sanctify Armament', ['pal'], 'mace');

  // Spinebreaker (L10 Wrestler): Athletics vs Fort DC on Grabbed foe -> Clumsy 1 on success, Restrained + Clumsy 2 on crit.
  const breaker = actor({ level: 10, skills: { athletics: 20 }, feats: [feat('Spinebreaker', 10, 'Archetype')] });
  const spineHit = run([breaker, grabbed], 'Spinebreaker', ['foe'], { d20: 10 });
  assert.deepEqual([hasCondition(spineHit.other('foe'), 'Grabbed'), getConditionValue(spineHit.other('foe'), 'Clumsy')], [true, 1]);
  const spineCrit = run([breaker, grabbed], 'Spinebreaker', ['foe'], { d20: 20 });
  assert.deepEqual([hasCondition(spineCrit.other('foe'), 'Restrained'), getConditionValue(spineCrit.other('foe'), 'Clumsy')], [true, 2]);
  denied([breaker, { ...grabbed, conditions: [] }], 'Spinebreaker', ['foe']);

  // Warden's Boon (L8 Ranger): grants Hunt Prey + Hunter's Edge to an ally.
  const ranger = actor({ className: 'Ranger', level: 8, huntedPreyId: 'foe', rangerEdge: 'flurry', feats: [feat("Warden's Boon", 8, 'Class')] });
  const booned = run([ranger, pal, foe], "Warden's Boon", ['pal']);
  assert.deepEqual([booned.other('pal').huntedPreyId, booned.other('pal').rangerEdge], ['foe', 'flurry']);
  denied([{ ...ranger, huntedPreyId: undefined }, pal, foe], "Warden's Boon", ['pal']);

  // Cursed Effigy (L8 Thaumaturge): after physical Strike hits exploited target -> -2 status to saves.
  const thaum = actor({
    className: 'Thaumaturge', level: 10,
    weapons: [mace], heldWeaponHands: { mace: 1 },
    exploitedVulnerability: { targetId: 'foe', amount: 5, type: 'cold', mode: 'mortal' },
    lastActionStrike: { targetId: 'foe', weaponId: 'mace', hit: true },
    strikeBeforeThisAction: { targetId: 'foe', weaponId: 'mace', hit: true },
    feats: [feat('Cursed Effigy', 8, 'Class'), feat('Share Weakness', 10, 'Class')],
  });
  const { resolveEffectSave } = await import('../src/lib/rules/combat/statistics');
  const baseFort = resolveEffectSave(foe, 'fortitude', []).total;
  const cursed = run([thaum, foe], 'Cursed Effigy', ['foe']);
  assert.equal(resolveEffectSave(cursed.other('foe'), 'fortitude', []).total, baseFort - 2, 'Cursed Effigy applies -2 status penalty to saves');
  denied([{ ...thaum, lastActionStrike: undefined, strikeBeforeThisAction: undefined }, foe], 'Cursed Effigy', ['foe']);

  // Share Weakness (L10 Thaumaturge): shares mortal weakness with adjacent ally; reusing replaces previous recipient.
  const pal2 = { ...ally, id: 'pal2', x: 5, y: 6 };
  const shared1 = run([thaum, pal, pal2, foe], 'Share Weakness', ['pal']);
  assert.deepEqual(shared1.other('pal').exploitedVulnerability, thaum.exploitedVulnerability);
  const shared2 = run([shared1.me, shared1.other('pal'), pal2, foe], 'Share Weakness', ['pal2']);
  assert.equal(shared2.other('pal').exploitedVulnerability, undefined, 'reusing Share Weakness ends previous link');
  assert.deepEqual(shared2.other('pal2').exploitedVulnerability, thaum.exploitedVulnerability);
  denied([{ ...thaum, exploitedVulnerability: { targetId: 'foe', amount: 5, type: 'personal', mode: 'personal' } }, pal, foe], 'Share Weakness', ['pal']);
}
// Shared condition transfer, origin-bound remedies and vocal Demoralize.
{
  const comfort=actor({level:10,feats:[feat('Comforting Presence',10,'Skill')],skillRanks:{occultism:6} as Combatant['skillRanks']});
  const pal2=actor({id:'pal2',x:4,y:5,conditions:[{name:'Stupefied',value:2}]});
  const distant=actor({id:'distant',x:9,y:9,conditions:[{name:'Frightened',value:3}]});
  const marked=settleCombatConditionGrants([comfort,ally,pal2,distant],ally.id,[{name:'Frightened',value:2},{name:'Stupefied',value:1}]);
  assert.equal(openConditionResponses(marked).some(o=>o.name==='Comforting Presence'),true);
  const comforted=run(marked,'Comforting Presence',[],{mode:'use'});
  assert.deepEqual([comforted.me.reactionAvailable,getConditionValue(comforted.me,'Frightened'),getConditionValue(comforted.me,'Stupefied')],[false,1,2]);
  assert.deepEqual([getConditionValue(comforted.other('ally'),'Frightened'),getConditionValue(comforted.other('pal2'),'Stupefied'),getConditionValue(comforted.other('distant'),'Frightened')],[1,1,3]);
  denied(comforted.state,'Comforting Presence',[],'use');
  assert.equal(run(marked,'Comforting Presence',[],{mode:'skip'}).me.reactionAvailable,true);
  const knight:ImportedFeat={id:'feats:H86VNC6cNWhBI8Ed',publishedFeatSourceId:'feats:H86VNC6cNWhBI8Ed',name:'Knight Reclaimant Dedication',level:6,category:'Archetype',summary:'',ruleStatus:'resolved'};
  const voice=actor({level:7,feats:[knight,feat('Voice Cold as Death',7,'Skill')],skills:{intimidation:17} as Combatant['skills'],skillRanks:{intimidation:6} as Combatant['skillRanks']});
  const undead={...foe,traits:['undead'],saves:{fortitude:8,reflex:8,will:10}};
  const spoken=run([voice,undead],'Voice Cold as Death',['foe'],{d20:15});
  assert.deepEqual([getConditionValue(spoken.other('foe'),'Frightened'),getConditionValue(spoken.other('foe'),'Stunned'),hasCondition(spoken.me,'Fatigued'),spoken.me.actionsRemaining],[2,2,true,2]);
  denied([voice,{...undead,conditions:[{name:'Deafened'}]}],'Voice Cold as Death',['foe']);
  denied([spoken.me,{...undead,id:'other'}],'Voice Cold as Death',['other']);
  const agent:ImportedFeat={id:'feats:QnB5ArlO4wlRXQ2E',publishedFeatSourceId:'feats:QnB5ArlO4wlRXQ2E',name:'Pathfinder Agent Dedication',level:2,category:'Archetype',summary:'',ruleStatus:'resolved'};
  const medic=actor({level:8,feats:[agent,feat('Snap Out of It! (Pathfinder Agent)',8,'Skill')],skills:{medicine:18} as Combatant['skills'],skillRanks:{medicine:6} as Combatant['skillRanks']});
  const shaken={...ally,conditions:[{name:'Frightened' as const,value:3,effectSave:{dc:20,save:'will' as const,traits:['mental']}}]};
  const healed=run([medic,shaken],'Snap Out of It! (Pathfinder Agent)',['ally'],{mode:'Frightened',d20:15});
  assert.equal(getConditionValue(healed.other('ally'),'Frightened'),1);
  assert.equal(healed.me.actionsRemaining,1);
  denied([medic,{...ally,conditions:[{name:'Frightened',value:3}]}],'Snap Out of It! (Pathfinder Agent)',['ally'],'Frightened');
}
// Sorcerer level 6: a vortex against ranged attacks, and a ward against the energy just used
{
  const cast = { kind: 'spell-cast' as const, spellRank: 3, casterIndex: 0, cantrip: false, grantedSelfBloodMagic: false, damageTypes: ['fire'] };
  const sorcerer = actor({ level: 6, className: 'Sorcerer', mostRecentAction: cast, turnSourceUses: ['turn:dealt-damage'], feats: [feat('Diverting Vortex', 6), feat('Energy Ward', 6)] });
  const shot = (me: Combatant, o: object = {}) => getEffectiveAC(me, foe, [me, foe], tileMap, { ranged: true, ...o }).ac;
  const unarmed = (damageType: string) => ({ id: 'u', name: 'Spit', isRanged: true, weaponCategory: 'unarmed', traits: ['unarmed'], damageType }) as unknown as Combatant['weapons'][number];
  const vortex = run([sorcerer, foe], 'Diverting Vortex').me, before = shot(sorcerer);
  assert.equal(shot(vortex), before + 1);
  assert.equal(shot(vortex, { strikeWeapon: unarmed('piercing') }), before + 1);
  assert.equal(shot(vortex, { strikeWeapon: unarmed('acid') }), before, 'an energy spit is not a physical unarmed attack');
  assert.equal(shot(vortex, { spell: true }), before, 'spells pass');
  assert.equal(shot(vortex, { ranged: false }), before, 'melee passes');
  denied([vortex, foe], 'Diverting Vortex');
  denied([vortex, foe], 'Energy Ward', [], 'fire');
  denied([{ ...sorcerer, mostRecentAction: { ...cast, cantrip: true } }, foe], 'Diverting Vortex');
  const ward = run([sorcerer, foe], 'Energy Ward', [], { mode: 'cold' });
  assert.equal(40 - applyCombatDamage(ward.state, { targetId: 'actor', rawDamage: 20, damageType: 'cold' }, 'foe', () => 1).state.find((c) => c.id === 'actor')!.currentHp, 13, 'resistance 4 + rank 3');
  denied([ward.me, foe], 'Energy Ward', [], 'cold');
  denied([ward.me, foe], 'Diverting Vortex');
  denied([{ ...sorcerer, turnSourceUses: [] }, foe], 'Energy Ward', [], 'cold');
  denied([{ ...sorcerer, mostRecentAction: { ...cast, damageTypes: ['mental'] } }, foe], 'Energy Ward', [], 'cold');
}
// Connect the Dots: an ally is told how to use one creature's flaws
{
  const sleuth = actor({ level: 6, className: 'Investigator', perception: 14, feats: [feat('Connect the Dots', 6)] });
  const bonus = (s: Combatant[], target = 'foe') => cooperationModifiers(s.find((c) => c.id === 'ally')!, target).reduce((n, m) => n + m.value, 0);
  const good = run([sleuth, foe, ally], 'Connect the Dots', ['foe'], { mode: 'ally', d20: 6 });
  assert.deepEqual([bonus(good.state), bonus(good.state, 'other')], [1, 0]);
  assert.equal(consumeCriticalCooperation(good.other('ally'), 'foe').some((c) => c.name === 'Connect the Dots'), false, 'a success is spent by the next check');
  const great = run([sleuth, foe, ally], 'Connect the Dots', ['foe'], { mode: 'ally', d20: 20 });
  assert.equal(consumeCriticalCooperation(great.other('ally'), 'foe').some((c) => c.name === 'Connect the Dots'), true, 'a critical success lasts');
  denied([{ ...great.me, actionsRemaining: 3 }, { ...foe, id: 'foe2', x: 4 }, ally], 'Connect the Dots', ['foe2'], 'ally');
  const bad = run([sleuth, { ...foe, saves: { ...foe.saves, will: 30 } }, ally], 'Connect the Dots', ['foe'], { mode: 'ally', d20: 1 });
  assert.equal(getConditionValue(bad.me, 'Stupefied'), 1);
  denied([sleuth, foe, { ...ally, conditions: [{ name: 'Deafened' }] }], 'Connect the Dots', ['foe'], 'ally');
}
console.log(`Class feat actions passed (${L4_CLASS_FEAT_ACTION_SPECS.length} actions).`);
