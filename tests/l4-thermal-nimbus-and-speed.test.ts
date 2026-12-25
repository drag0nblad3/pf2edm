import { SAFE_ELEMENTS, designateSafeElements } from '../src/lib/rules/integration/safeElements';
import assert from 'node:assert/strict';
import type { Combatant, GridTile } from '../src/types/pf2e';
import { refreshScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import {
  activeThermalNimbusMode,
  markThermalNimbus,
  kineticAuraDamageDefenses,
  thermalNimbusTurnStartDamage,
} from '../src/lib/rules/integration/kineticistAuraJunctions';
import {
  ACCELERATING_TOUCH_SOURCE,
  TRANCE_OF_CELERITY_SOURCE,
  l4StatusSpeedModifiers,
} from '../src/lib/rules/combat/l4StatusSpeedModifiers';

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 10; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
}

// The stance itself is entered through the shared stance slot.
const inNimbus = (state: Combatant[], id: string, mode: 'fire' | 'cold') =>
  markThermalNimbus(state, id, mode).map((c) => (c.id === id ? { ...c, stanceState: { active: { id: 'feats:XJCsa3UbQtsKcqve', effectIds: ['feats:XJCsa3UbQtsKcqve'] } } } : c));

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'k',
    name: 'Hero',
    side: 'pc',
    level: 4,
    className: 'Kineticist',
    currentHp: 40,
    maxHp: 40,
    tempHp: 0,
    ac: 20,
    speed: 25,
    x: 2,
    y: 2,
    actionsRemaining: 3,
    attacksThisTurn: 0,
    reactionAvailable: true,
    defeated: false,
    saves: { fortitude: 10, reflex: 8, will: 8 },
    conditions: [],
    traits: ['human', 'humanoid'],
    abilityMods: { str: 1, dex: 2, con: 4, int: 1, wis: 1, cha: 1 },
    skills: {},
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    kineticAuraActive: true,
    ...overrides,
  } as unknown as Combatant;
}

// 1. Thermal Nimbus: resistance = level for self/allies, turn-start damage = floor(level/2), Safe Elements exempts allies
{
  const baseKin = makeActor({ id: 'kin', x: 2, y: 2, level: 4 });
  const ally = makeActor({ id: 'ally', side: 'pc', x: 3, y: 2, kineticAuraActive: false });
  const farAlly = makeActor({ id: 'far', side: 'pc', x: 8, y: 8, kineticAuraActive: false });
  const foe = makeActor({ id: 'foe', side: 'enemy', x: 2, y: 3, kineticAuraActive: false });

  const [kin] = inNimbus([baseKin], 'kin', 'fire');
  assert.equal(activeThermalNimbusMode(kin), 'fire');

  const selfDef = kineticAuraDamageDefenses([kin, ally, foe], kin, foe, undefined, tileMap, true);
  assert.deepEqual(selfDef.resistances, [{ type: 'fire', value: 4 }]);
  const allyDef = kineticAuraDamageDefenses([kin, ally, foe], ally, foe, undefined, tileMap, true);
  assert.deepEqual(allyDef.resistances, [{ type: 'fire', value: 4 }]);
  const farDef = kineticAuraDamageDefenses([kin, farAlly, foe], farAlly, foe, undefined, tileMap, true);
  assert.deepEqual(farDef.resistances, [], 'ally outside 10 ft aura must not gain Thermal Nimbus resistance');
  const foeDef = kineticAuraDamageDefenses([kin, ally, foe], foe, kin, undefined, tileMap, true);
  assert.deepEqual(foeDef.resistances, [], 'enemies must not gain Thermal Nimbus resistance');

  // Turn-start damage hits foe and non-exempt ally
  const dmg = thermalNimbusTurnStartDamage([kin, ally, foe], ['ally', 'foe'], tileMap);
  assert.equal(dmg.length, 2);
  assert.deepEqual(dmg.find((d) => d.targetId === 'foe'), { targetId: 'foe', sourceId: 'kin', amount: 2, damageType: 'fire' });

  // Safe Elements spares only the creatures its owner named from turn-start damage
  const safeKin: Combatant = {
    ...kin,
    feats: [{ id: SAFE_ELEMENTS, publishedFeatSourceId: SAFE_ELEMENTS, name: 'Safe Elements', category: 'Class', level: 4, summary: '', ruleStatus: 'resolved' }],
  };
  assert.equal(thermalNimbusTurnStartDamage([safeKin, ally, foe], ['ally', 'foe'], tileMap).length, 2);
  const safeDmg = thermalNimbusTurnStartDamage([...designateSafeElements([safeKin], 'kin', ['ally']), ally, foe], ['ally', 'foe'], tileMap);
  assert.equal(safeDmg.length, 1);
  assert.equal(safeDmg[0].targetId, 'foe');

  // Cold mode switches resistance to cold
  const [coldKin] = inNimbus([kin], 'kin', 'cold');
  assert.deepEqual(kineticAuraDamageDefenses([coldKin], coldKin, foe, undefined, tileMap, true).resistances, [{ type: 'cold', value: 4 }]);
}

// 2. Trance of Celerity (+5/+10/+15 status Speed by Cursebound) & Accelerating Touch (+10 status Speed)
{
  const oracle1 = makeActor({
    id: 'ora',
    className: 'Oracle',
    conditions: [{ name: 'Cursebound', value: 1 }],
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'ora', targetId: 'ora', sourceId: TRANCE_OF_CELERITY_SOURCE, option: 'active' }, { kind: 'turns', actorId: 'ora', boundary: 'end', remaining: 10 }),
  });
  assert.deepEqual(l4StatusSpeedModifiers(oracle1), [{ source: TRANCE_OF_CELERITY_SOURCE, type: 'status', value: 5 }]);
  assert.deepEqual(l4StatusSpeedModifiers({ ...oracle1, conditions: [{ name: 'Cursebound', value: 2 }] }), [{ source: TRANCE_OF_CELERITY_SOURCE, type: 'status', value: 10 }]);
  assert.deepEqual(l4StatusSpeedModifiers({ ...oracle1, conditions: [{ name: 'Cursebound', value: 3 }] }), [{ source: TRANCE_OF_CELERITY_SOURCE, type: 'status', value: 15 }]);

  const healed = makeActor({
    id: 'ally2',
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'ally2', targetId: 'ally2', sourceId: ACCELERATING_TOUCH_SOURCE, option: 'active' }, { kind: 'turns', actorId: 'ally2', boundary: 'end', remaining: 1 }),
  });
  assert.deepEqual(l4StatusSpeedModifiers(healed), [{ source: ACCELERATING_TOUCH_SOURCE, type: 'status', value: 10 }]);
  assert.deepEqual(l4StatusSpeedModifiers({ ...healed, defeated: true }), []);
}

console.log('Thermal Nimbus aura (resistance, turn-start damage, Safe Elements) and L4 status Speed modifiers passed.');
