import assert from 'node:assert/strict';
import { act, cast, creature, encounter, endTurn, geometry, hero, rolls, tileMap } from './support/castingBoard';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { buildCastOptions } from '../src/lib/spellcasting';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import { areaSaveSpellRequest, directSaveSpellRequest, executeDirectSaveSpell, shapedSaveSpellRequest } from '../src/lib/rules/integration/atomicSpellSave';
import { relayPoint, type WarpPoint } from '../src/lib/rules/integration/warpSpace';
import type { SpellshapeChoice } from '../src/lib/rules/integration/spellshapes';
import { l4ClassFeatRequest } from '../src/lib/rules/integration/l4ClassFeatActions';
import { SAVE_AID } from '../src/lib/rules/integration/preparedAid';
const GRACEFUL_GUIDANCE = 'feats:2IO2W09IvwGHvatH';
import { applyNativeSaveResponses, resolveNativeSaveResponses, saveResponseData } from '../src/lib/rules/integration/nativeSaveResponses';
import { encounterHideShelter, hideRequest } from '../src/lib/rules/integration/combatHide';
import { coverStealthBonus, sheltered } from '../src/lib/rules/combat/stealthDetection';
import { strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { getEnemyKnowledge } from '../src/lib/rules/combat/enemyDeduction';
import { mountRequest } from '../src/lib/rules/integration/mountAction';
import { shapeSpell } from '../src/lib/rules/integration/spellshapes';
import { resolveSpellArea, spellAreaTargets } from '../src/lib/rules/integration/spellTargeting';

// The level 6 halfling sorcerer: Draconic (Primal) bloodline.
const primal = (draft: Record<string, unknown> = {}, over = {}) => hero('Sorcerer', 6, { ancestryName: 'Halfling', subclassName: 'Draconic (Primal)', ...draft }, over);
const owned = (name: string, level = 6) => ({ ...classifyImportedFeat(name, 'Class', level), level });
/** Cast a saving throw spell at a creature or a square, as the board does. */
function save(state: Combatant[], name: string, o: { aim?: { x: number; y: number }; target?: string; d20?: number; from?: WarpPoint; shape?: SpellshapeChoice }) {
  const me = state[0], option = buildCastOptions(me as never).find((x) => x.spell.name === name)!, g = geometry(me.id).strike!;
  const selection = { actorId: me.id, optionKey: option.key, rank: option.spell.rank, actionCost: option.spell.actions as 2, ...(o.from ? { warpFrom: o.from } : {}) };
  const request = o.shape ? shapedSaveSpellRequest('save', selection, o.shape, { aim: o.aim, state, spell: option.spell, g })
    : o.target ? directSaveSpellRequest('save', selection, o.target) : areaSaveSpellRequest('save', selection, o.aim, state, option.spell, g);
  assert.ok(request, name + ': no such placement');
  const done = executeDirectSaveSpell(initialCombatantSnapshot(state), request, 0, g, rolls(o.d20 ?? 5));
  assert.equal(done.status, 'completed', `${name}: ${JSON.stringify((done as { issues?: unknown }).issues)}`);
  const at = (id: string) => done.snapshot.state.find((c) => c.id === id)!;
  return { me: at(me.id), at, lost: (id: string) => state.find((c) => c.id === id)!.currentHp - at(id).currentHp };
}
{
  // Advanced Bloodline: Dragon Breath, a 30-foot cone of fire for this bloodline.
  const me = primal({ selectedFeats: ['Advanced Bloodline'] }), breath = buildCastOptions(me as never).find((o) => o.spell.name === 'Dragon Breath');
  assert.deepEqual([breath?.spell.rank, breath?.spell.damageFormula, breath?.spell.damageType, me.focusPointsMax], [3, '5d6', 'fire', 2]);
  assert.deepEqual([breath?.spell.targetType, breath?.spell.areaRadiusFt, breath?.spell.saveType], ['aoeCone', 30, 'reflex']);
}
{
  // Safeguard Spell: a burst around the caster leaves them alone.
  const me = primal(), ball = { ...buildCastOptions(me as never)[0].spell, name: 'Fireball', targetType: 'aoeBurst' as const, rangeFt: 500, areaRadiusFt: 20 };
  const caught = (spell: typeof ball) => spellAreaTargets(resolveSpellArea(spell, me, { x: 6, y: 5 }, 500, encounter, tileMap)!, [me, creature({ x: 7 })], me.id).map((c) => c.id);
  assert.deepEqual(caught(ball), ['hero', 'foe']);
  assert.deepEqual(caught(shapeSpell(ball, 'safeguard', 2) as typeof ball), ['foe']);
  assert.equal(shapeSpell({ ...ball, targetType: 'singleEnemy' }, 'safeguard', 2), undefined);
}
{
  // Safeguard Spell on a cast Fireball, and Spell Relay from the sorcerer's space.
  const spells = { selectedRank1Spells: ['Fear', 'Grease'], selectedRank3Spells: ['Fireball'], selectedCantrips: ['Ignition', 'Frostbite', 'Electric Arc', 'Shield', 'Light'] };
  const me = primal({ ...spells, selectedFeats: ['Safeguard Spell'] }), foe = creature({ x: 7 });
  const open = save([me, foe], 'Fireball', { aim: { x: 6, y: 5 } }), safe = save([me, foe], 'Fireball', { aim: { x: 6, y: 5 }, shape: 'safeguard' });
  assert.ok(open.lost('hero') > 0 && open.lost('foe') > 0);
  assert.deepEqual([safe.lost('hero'), safe.lost('foe') > 0, safe.me.actionsRemaining], [0, true, 0]);

  const caster = primal(spells), relay = primal({ selectedFeats: ['Spell Relay'] }, { id: 'relay', name: 'Relay', x: 10, y: 5 });
  const beyond = creature({ x: 19, y: 5 }), option = buildCastOptions(caster as never).find((o) => o.spell.name === 'Frostbite')!;
  assert.equal(option.spell.rangeFt, 60);
  assert.throws(() => save([caster, relay, beyond], 'Frostbite', { target: 'foe' }));
  const relayed = save([caster, relay, beyond], 'Frostbite', { target: 'foe', from: relayPoint(relay), d20: 2 });
  assert.ok(relayed.lost('foe') > 0);
  assert.deepEqual([relayed.at('relay').reactionAvailable, relayed.me.reactionAvailable, relayed.me.x], [false, true, caster.x]);
  for (const no of [{ reactionAvailable: false }, { x: 18 }, { feats: [] }] as Partial<Combatant>[]) {
    const other = { ...relay, ...no };
    assert.throws(() => save([caster, other, beyond], 'Frostbite', { target: 'foe', from: relayPoint(other) }), /Spell Relay/);
  }
  const scared = cast([caster, relay, { ...beyond, x: 15 }], 'Fear', ['foe'], { d20: 2, from: relayPoint(relay) });
  assert.ok(scared.at('foe').conditions.some((c) => c.name === 'Frightened') && !scared.at('relay').reactionAvailable);
}
{
  // Graceful Guidance: an encouraged ally's Reflex save gets Acrobatics Aid when it comes.
  const guide = hero('Swashbuckler', 6, { ancestryName: 'Catfolk' }, { id: 'guide', x: 6, y: 6 });
  guide.feats = [...guide.feats!, { ...owned('Graceful Guidance', 5), id: GRACEFUL_GUIDANCE, publishedFeatSourceId: GRACEFUL_GUIDANCE, category: 'Ancestry' }];
  const friend = primal({}, { id: 'friend' }), encouraged = act([guide, friend, creature()], l4ClassFeatRequest('aid', 'guide', GRACEFUL_GUIDANCE, ['friend']));
  assert.equal(encouraged.me.actionsRemaining, 2);
  const asked: string[] = [], dice = [12, 15];
  const windows = { chooseSaveBeforeRoll: (_t: Combatant, ids: readonly string[], who?: Combatant) => { asked.push(...ids.map((i) => i + '@' + (who?.id ?? 'own'))); return ids.includes(SAVE_AID) ? SAVE_AID : null; }, chooseSaveFortuneBeforeRoll: () => false, chooseSaveAfterRoll: () => null } as never;
  const roll = (save: 'reflex' | 'will') => resolveNativeSaveResponses(encouraged.at('friend'), { save, traits: [], magical: false }, (_a, natural, extra) => ({ natural, rollTotal: natural + extra.reduce((n, m) => n + m.value, 0), dc: 15, degree: 'success' as const }), () => dice.shift()!, windows, true, encouraged.state);
  const aided = roll('reflex');
  assert.deepEqual([aided.saveAid?.aiderId, aided.natural, aided.rollTotal - aided.natural], ['guide', 15, aided.saveAid!.value]);
  assert.ok(aided.saveAid!.value >= 1 && asked.includes(SAVE_AID + '@guide'));
  const paid = applyNativeSaveResponses(encouraged.state, 'friend', { save: 'reflex', traits: [], magical: false }, saveResponseData(aided), true);
  assert.equal(paid.find((c) => c.id === 'guide')!.reactionAvailable, false);
  assert.throws(() => applyNativeSaveResponses(paid, 'friend', { save: 'reflex', traits: [], magical: false }, saveResponseData(aided), true), /Aid/);
  dice.push(9);
  assert.equal(roll('will').saveAid, undefined, 'only Reflex saves');
}
{
  // Pride Hunter: an ally between the catfolk and a foe is enough to Hide behind, with no bonus.
  const prowler = hero('Swashbuckler', 6, { ancestryName: 'Catfolk' }), screen = primal({}, { id: 'screen', x: 7 }), foe = creature();
  const hunter = { ...prowler, feats: [...prowler.feats!, { ...owned('Pride Hunter', 5), id: 'feats:uQGo33E4haaFNg6u', publishedFeatSourceId: 'feats:uQGo33E4haaFNg6u', category: 'Ancestry' as const }] };
  const g = geometry('hero').strike!, shelter = (me: Combatant, mode?: 'sneak') => encounterHideShelter([me, screen, foe], me, g, mode)(foe);
  assert.equal(sheltered(shelter(prowler)), false);
  assert.deepEqual([sheltered(shelter(hunter)), coverStealthBonus(shelter(hunter)), sheltered(shelter(hunter, 'sneak'))], [true, 0, false]);
  assert.equal(sheltered(encounterHideShelter([hunter, { ...screen, y: 9 }, foe], hunter, g)(foe)), false);
  assert.ok(act([hunter, screen, foe], hideRequest('hide', 'hero'), { d20: 20 }).me.conditions.some((c) => c.name === 'Hidden'));
}
{
  // One hero rides another: two actions each, or three for the rider of an Accommodating Mount.
  const rider = hero('Swashbuckler', 6, { ancestryName: 'Catfolk' }, { id: 'rider', sourceCharacterId: 'rider' }), centaur = hero('Guardian', 6, { ancestryName: 'Centaur' }, { id: 'mount', sourceCharacterId: 'mount', x: 6 });
  const steady = { ...centaur, feats: [...centaur.feats!, { ...owned('Accommodating Mount', 5), id: 'feats:v1jdgQuqFtMJoo6w', publishedFeatSourceId: 'feats:v1jdgQuqFtMJoo6w', category: 'Ancestry' as const }] };
  assert.equal(centaur.size, 'Large');
  for (const [mount, riderActions] of [[centaur, 2], [steady, 3]] as const) {
    const up = act([rider, mount, creature()], mountRequest('up', 'rider', 'mount', false));
    assert.deepEqual([up.me.mountedOnId, up.at('mount').mountedRiderId, up.me.x, up.me.actionsRemaining], ['mount', 'rider', 6, 2]);
    const afterRider = endTurn(up.state, 'rider'), mounted = afterRider.find((c) => c.id === 'mount')!;
    assert.equal(mounted.actionsRemaining, 2);
    const moved = act(afterRider, { id: 'walk', actorId: mounted.id, actionId: 'basic:stride', targetIds: [], choices: { x: 6, y: 9 } }, {});
    assert.deepEqual([moved.at('rider').x, moved.at('rider').y, moved.at('mount').y], [6, 9, 9]);
    const back = endTurn(endTurn(moved.state, 'mount'), 'foe');
    assert.equal(back.find((c) => c.id === 'rider')!.actionsRemaining, riderActions);
  }
}
{
  // Strategic Assessment against a creature with a single fact to learn: no die is needed, and the Strike goes through.
  const sleuth = hero('Investigator', 6, { ancestryFreeBoosts: ['int', 'dex'], freeBoostsLvl1: ['int', 'dex', 'con', 'wis'], primaryWeaponId: 'shortbow', secondaryWeaponId: '', selectedFeats: ['Exploit Blunder', 'Strategic Assessment'] },
    { devisedRoll: 16, devisedTargetId: 'foe', devisedThisTurn: true, stratagemTargetId: 'foe', stratagemMode: 'attack', stratagemUseInt: true });
  const shot = act([sleuth, creature({ x: 7, ac: 10, saves: { fortitude: 9, reflex: 6, will: 8 } })], strikeRequest('shot', 'hero', 'foe', sleuth.weapons![0].id));
  assert.ok(shot.lost('foe') > 0);
  assert.equal(getEnemyKnowledge(shot.at('foe')).knownLowestSave, 'reflex');
}
console.log('Level 6 party: in play');
