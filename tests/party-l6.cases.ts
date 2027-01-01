import assert from 'node:assert/strict';
import { cast, creature, encounter, geometry, hero, rolls, tileMap } from './support/castingBoard';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { buildCastOptions } from '../src/lib/spellcasting';
import type { Combatant } from '../src/types/pf2e';
import { initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import { areaSaveSpellRequest, directSaveSpellRequest, executeDirectSaveSpell, shapedSaveSpellRequest } from '../src/lib/rules/integration/atomicSpellSave';
import { relayPoint, type WarpPoint } from '../src/lib/rules/integration/warpSpace';
import type { SpellshapeChoice } from '../src/lib/rules/integration/spellshapes';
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
console.log('Level 6 party: in play');
