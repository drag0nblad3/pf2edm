import assert from 'node:assert/strict';
import { FURIOUS_STRIKE, TENDRIL_STRIKE, strikeVariantRequest } from '../src/lib/rules/integration/strikeVariants';
import { SURPRISING_ANATOMY } from '../src/lib/rules/integration/dutifulRetaliation';
import { moveRequest, strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { act, bonded, cast, creature, geometry, strike } from './support/castingBoard';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { ACT_TOGETHER, DEFEND_SUMMONER, MANIFEST_EIDOLON, SHRINK_DISMISS, SHRINK_DOWN, TANDEM_MOVEMENT, UNMANIFEST_EIDOLON } from '../src/lib/rules/integration/eidolonActions';
import { REACTIVE_DISMISSAL } from '../src/lib/rules/combat/eidolonTether';
import { aimAreaAbility } from '../src/lib/rules/integration/playerSaveAbilities';
import { computeReachableCells } from '../src/lib/rules/combat/reachability';
import { reconcileCombatMutation } from '../src/lib/rules/integration/combatMutationReconciliation';
import { getEffectiveAC, resolveAthleticsDefenseDC, resolveEffectiveSave } from '../src/lib/rules/combat/statistics';
import { movementAllowanceFt } from '../src/lib/rules/combat/reachability';
import { effectiveRageVision } from '../src/lib/playerBarbarianRules';
import { mountRequest } from '../src/lib/rules/integration/mountAction';
import { advancementParameterNext, applyAdvancementParameter } from '../src/lib/advancementFeatParameters';
import { listCompendiumFeats } from '../src/lib/pf2eRulesCompendium';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { initializeCombatants } from '../src/lib/combatEngine';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { demoralizeHasIntimidatingGlare } from '../src/lib/playerRules';
import { encounter, tileMap } from './support/castingBoard';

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
{
  // Link cantrips: the newer replaces the older, and Extend Boost's check sets how long one lasts.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Extend Boost', 'Reinforce Eidolon'] }), foe = creature({ x: 8, ac: 22 }), all = [me, eid, foe], w = eid.weapons[0];
  const boosted = cast(all, 'Boost Eidolon', [eid.id]), names = (c: { conditions: readonly { name: string }[] }) => c.conditions.map((x) => x.name).filter((n) => n === 'Boosted' || n === 'Reinforced');
  assert.deepEqual(names(boosted.at(eid.id)), ['Boosted']);
  assert.equal(strike(boosted.state, eid.id, w.id, 'foe', 15).lost('foe') - strike(all, eid.id, w.id, 'foe', 15).lost('foe'), 2 * w.damageDice);
  assert.throws(() => cast(all, 'Boost Eidolon', ['foe']));
  const firm = cast(boosted.state, 'Reinforce Eidolon', [eid.id]).at(eid.id);
  assert.deepEqual(names(firm), ['Reinforced']);
  assert.equal(getEffectiveAC(firm, foe, [firm, foe], tileMap).ac - getEffectiveAC(eid, foe, [eid, foe], tileMap).ac, 1);
  for (const [d20, rounds, points] of [[20, 4, 1], [12, 3, 1], [2, 1, 2]]) {
    const r = cast(all, 'Boost Eidolon', [eid.id], { shape: 'extend-boost', d20 });
    assert.equal(r.at(eid.id).conditions.find((c) => c.name === 'Boosted')?.durationRounds, rounds);
    assert.equal(r.me.focusPointsCurrent, points, 'a failed check gives the Focus Point back');
  }
  assert.throws(() => cast(all, 'Evolution Surge', [eid.id], { shape: 'extend-boost', choice: 'speed' }));
}
{
  // Evolution Surge: the caster picks one printed option for their own eidolon.
  const [me, eid] = bonded(4, 'Beast Eidolon'), all = [me, eid], pick = (choice: string) => cast(all, 'Evolution Surge', [eid.id], { choice }).at(eid.id);
  assert.equal(effectiveRageVision(pick('sight')), 'darkvision');
  assert.equal(movementAllowanceFt(pick('speed'), all, 'stride') - movementAllowanceFt(eid, all, 'stride'), 20);
  assert.throws(() => cast(all, 'Evolution Surge', [eid.id]), 'no option chosen');
  assert.throws(() => cast(all, 'Evolution Surge', [me.id], { choice: 'speed' }));
  assert.throws(() => pick('climb'), '3rd rank');
}
{
  // Unfetter Eidolon: no tether, and a bonus against being held.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Unfetter Eidolon'] }), free = cast([me, eid], 'Unfetter Eidolon', [eid.id]).at(eid.id);
  assert.equal(resolveAthleticsDefenseDC(free, 'fortitude', 'grapple') - resolveAthleticsDefenseDC(eid, 'fortitude', 'grapple'), 1);
  const against = (c: typeof eid, what: string) => resolveEffectiveSave(c, 'reflex', [], [], undefined, undefined, { inflictedConditions: [what] }).total;
  assert.equal(against(free, 'Immobilized') - against(eid, 'Immobilized'), 1);
  assert.equal(against(free, 'Frightened'), against(eid, 'Frightened'));
  const far = { ...eid, x: 23, y: 5 }, near = { ...me, x: 3 }, cells = (c: typeof eid) => computeReachableCells({ ...c, x: 22 }, encounter, tileMap, [near, { ...c, x: 22 }]);
  assert.ok(!cells(eid).has('24,5') && cells(eid).size > 0);
  assert.equal(reconcileCombatMutation([near, far], [near, { ...far, x: 23 }]).find((c) => c.id === eid.id)!.defeated, false, 'exactly 100 feet');
  assert.equal(reconcileCombatMutation([near, far], [{ ...near, x: 1 }, far]).find((c) => c.id === eid.id)!.defeated, true);
  assert.equal(reconcileCombatMutation([near, far], [{ ...near, x: 1 }, { ...free, x: 23, y: 5 }]).find((c) => c.id === eid.id)!.defeated, false);
}
const use = (state: Parameters<typeof act>[0], actorId: string, id: string, mode?: string) => act(state, l4ClassFeatRequest('use:' + id, actorId, id, [], mode === undefined ? undefined : { mode }));
{
  // Act Together: the player says which of the two takes the extra single action.
  const [me, eid] = bonded(1, 'Beast Eidolon'), foe = creature({ x: 8 }), both = use([me, eid, foe], me.id, ACT_TOGETHER, 'eidolon');
  assert.equal(both.at(me.id).actionsRemaining, 3);
  const hit = strike(both.state, eid.id, eid.weapons[0].id, 'foe', 15);
  assert.equal(hit.at(me.id).actionsRemaining, 3, 'the single action pays for the Strike');
  assert.equal(strike(hit.state, eid.id, eid.weapons[0].id, 'foe', 15).at(me.id).actionsRemaining, 2);
  assert.throws(() => use(both.state, me.id, ACT_TOGETHER, 'summoner'), /once per round/);
  assert.throws(() => use([{ ...me, actionsRemaining: 0 }, eid, foe], me.id, ACT_TOGETHER, 'eidolon'));
  assert.equal(use([me, eid], me.id, ACT_TOGETHER, 'summoner').at(me.id).tandemBonusAction, true);
}
{
  // Manifest Eidolon: gone, then back next to its summoner with one action of its own.
  const [me, eid] = bonded(1, 'Beast Eidolon'), foe = creature({ x: 8 }), gone = use([me, eid, foe], me.id, UNMANIFEST_EIDOLON);
  assert.equal(gone.at(eid.id).defeated, true);
  assert.equal(gone.at(me.id).actionsRemaining, 0);
  assert.throws(() => use(gone.state.map((c) => ({ ...c, actionsRemaining: 3 })), me.id, ACT_TOGETHER, 'eidolon'));
  const hurt = gone.state.map((c) => (c.id === me.id ? { ...c, actionsRemaining: 3, currentHp: 9 } : c));
  assert.throws(() => use(hurt, me.id, MANIFEST_EIDOLON, '7,5'), /next to you/);
  const back = use(hurt, me.id, MANIFEST_EIDOLON, '6,5').at(eid.id);
  assert.deepEqual([back.defeated, back.x, back.y, back.currentHp, back.tandemBonusAction], [false, 6, 5, 9, true]);
}
{
  // Defend Summoner: +2 circumstance bonus to AC only while in the eidolon's reach.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Defend Summoner'] }), foe = creature({ x: 8 }), ac = (s: readonly typeof me[]) => getEffectiveAC(s.find((c) => c.id === me.id)!, foe, [...s], tileMap).ac;
  const beside = [me, { ...eid, x: 5, y: 6 }, foe], kept = use(beside, eid.id, DEFEND_SUMMONER);
  assert.equal(ac(kept.state) - ac(beside), 2);
  assert.equal(kept.at(me.id).actionsRemaining, 2);
  assert.equal(ac(kept.state.map((c) => (c.id === eid.id ? { ...c, x: 9 } : c))), ac(beside));
  const [other, plain] = bonded(4, 'Beast Eidolon');
  assert.throws(() => use([other, plain], plain.id, DEFEND_SUMMONER), /not acquired/);
}
{
  // Tandem Movement: one action, two Strides, each to a square the player taps.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Tandem Movement'] }), g = geometry(me.id).strike!;
  const first = aimAreaAbility([me, eid], me, { kind: 'tandem-move' }, { aim: { x: 10, y: 5 } } as never, g)!;
  assert.equal(first.canFixFirst, true);
  const both = aimAreaAbility([me, eid], me, { kind: 'tandem-move' }, { first: { x: 10, y: 5 }, aim: { x: 7, y: 5 } } as never, g)!;
  const moved = use([me, eid], me.id, TANDEM_MOVEMENT, both.feat!.mode);
  assert.deepEqual([moved.at(eid.id).x, moved.at(me.id).x, moved.at(me.id).actionsRemaining], [10, 7, 2]);
  assert.throws(() => use([me, eid], me.id, TANDEM_MOVEMENT, '20,5;7,5'));
}
{
  // Shrink Down: a smaller size of the player's choosing, and back.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Shrink Down'] }), small = use([me, eid], eid.id, SHRINK_DOWN, 'Small');
  assert.equal(small.at(eid.id).size, 'Small');
  assert.throws(() => use([me, eid], eid.id, SHRINK_DOWN, 'Tiny'));
  assert.equal(use(small.state, eid.id, SHRINK_DISMISS).at(eid.id).size, eid.size ?? 'Medium');
}
{
  // Reactive Dismissal: the blow is lessened by twice the summoner's level, and the eidolon stays away a while.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Reactive Dismissal'] }), claw = { ...eid.weapons[0], id: 'claw', name: 'Claw', damageBonus: 12 }, foe = creature({ x: 8, weapons: [claw] });
  const hit = (yes: boolean) => act([me, eid, foe], strikeRequest('hit', 'foe', eid.id, 'claw'), { d20: 18, windows: true, answer: (c) => (yes ? c.find((x) => x.id.includes('reactive-dismissal'))?.id ?? null : null) });
  const plain = hit(false), saved = hit(true);
  assert.equal(plain.lost(eid.id) - saved.lost(me.id), 8);
  assert.equal(plain.lost(me.id), plain.lost(eid.id), 'one pool of Hit Points');
  assert.equal(saved.at(eid.id).defeated, true);
  assert.equal(saved.at(me.id).reactionAvailable, false);
  assert.throws(() => use(saved.state, me.id, MANIFEST_EIDOLON, '6,5'), /Reactive Dismissal/);
  assert.ok(REACTIVE_DISMISSAL);
}
{
  // Advanced Weaponry, Dual Studies and Skilled Partner: each recorded choice reaches the eidolon.
  const taught = (level: number, name: string, extra: string) => {
    const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Summoner', level), selectedFeats: [], attachCompanion: true, companionKind: 'eidolon', subclassName: 'Beast Eidolon' } as never);
    const feat = listCompendiumFeats().find((f) => f.n === name)!, answers = extra.split(' | ');
    answers.forEach((a, i) => assert.ok(advancementParameterNext(sheet, feat, answers.slice(0, i))?.includes(a), `${name}: ${a} is not offered`));
    const record = { ...classifyImportedFeat(name, 'Class', level, extra), slot: 'Class ' + level }, pc = applyAdvancementParameter({ ...sheet, feats: [...sheet.feats, record] }, feat, record)!;
    const all = initializeCombatants([pc], encounter, []), eid = all.find((c) => c.companionKind === 'eidolon')!;
    return { pc, eid, me: all.find((c) => c.id === eid.masterCombatantId)! };
  };
  const armed = taught(1, 'Advanced Weaponry', 'Secondary attack: Grapple').eid;
  assert.deepEqual(armed.weapons.map((w) => w.traits.includes('Grapple')), [false, true]);
  const study = taught(4, 'Dual Studies', 'Eidolon: Thievery | You: Medicine'), [, before] = bonded(4, 'Beast Eidolon');
  assert.equal(study.pc.skills.medicine.profRank, 2);
  assert.deepEqual([study.eid.skillRanks?.thievery, study.eid.skillRanks?.medicine], [2, 0], 'neither shares the other\'s skill');
  assert.equal(study.eid.skills!.thievery! - before.skills!.thievery!, 6);
  const taughtMagic = taught(4, 'Magical Understudy', 'Ignition | Guidance').eid;
  assert.deepEqual(taughtMagic.spellcasters?.[0].spells.map((s) => s.name), ['Ignition', 'Guidance']);
  const partner = taught(4, 'Skilled Partner', 'Intimidating Glare | Quick Coercion');
  assert.equal(demoralizeHasIntimidatingGlare(partner.eid), true);
  assert.equal(demoralizeHasIntimidatingGlare(partner.me), false);
  assert.equal(demoralizeHasIntimidatingGlare(before), false);
}
{
  // Steed Form: a large enough eidolon carries its own summoner.
  const [me, eid] = bonded(4, 'Beast Eidolon', { selectedFeats: ['Steed Form'] }, { size: 'Large', x: 6 }), up = act([me, eid], mountRequest('up', me.id, eid.id, false));
  assert.equal(up.at(me.id).mountedOnId, eid.id);
  assert.equal(up.at(me.id).actionsRemaining, 2);
  const rode = act(up.state, moveRequest('ride', eid.id, 'stride', 9, 5));
  assert.deepEqual([rode.at(eid.id).x, rode.at(me.id).x, rode.at(me.id).actionsRemaining], [9, 9, 1]);
  assert.equal(act(rode.state, mountRequest('down', me.id, eid.id, true)).at(me.id).mountedOnId, undefined);
  assert.throws(() => act([me, { ...eid, size: 'Medium' }], mountRequest('up', me.id, eid.id, false)));
  const [other, plain] = bonded(4, 'Beast Eidolon', {}, { size: 'Large', x: 6 });
  assert.throws(() => act([other, plain], mountRequest('up', other.id, plain.id, false)));
}
{
  // An eidolon that learned cantrips casts them with the shared actions and its summoner's DC.
  const pick = (draft: object) => bonded(4, 'Fey Eidolon', { eidolonBuild: { cantrips: ['Electric Arc', 'Daze'] }, ...draft }), [me, eid] = pick({}), foe = creature({ x: 9 }), all = [eid, me, foe];
  assert.deepEqual([eid.spellcasters?.[0].tradition, ...eid.spellcasters![0].spells.map((s) => s.name)], ['primal', 'Electric Arc', 'Daze']);
  assert.equal(eid.spellcasters![0].spellDC, me.spellcasters![0].spellDC);
  assert.ok(cast(all, 'Electric Arc', ['foe'], { d20: 5 }).lost('foe') > 0);
  assert.ok(cast(all, 'Daze', ['foe'], { d20: 5 }).lost('foe') > 0);
  assert.throws(() => cast([{ ...eid, defeated: true }, me, foe], 'Electric Arc', ['foe']));
  const sly = bonded(4, 'Fey Eidolon', { selectedRank1Spells: ['Illusory Disguise', 'Fear', 'Tangling Creepers'] })[0].spellcasters![0].spells;
  assert.equal(sly.find((s) => s.name === 'Illusory Disguise')?.tradition, 'primal');
  const [, beast] = bonded(4, 'Beast Eidolon');
  assert.equal(beast.spellcasters, undefined);
}
console.log('Eidolon starting abilities in play');
