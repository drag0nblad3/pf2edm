import assert from 'node:assert/strict';
import type { Combatant, GridTile, ImportedFeat } from '../src/types/pf2e';
import {
  extendPoisonMaxDurationForTenaciousToxins,
  TENACIOUS_TOXINS_FEAT_ID,
  type AfflictionDefinition,
} from '../src/lib/rules/effects/afflictions';
import { markThermalNimbus } from '../src/lib/rules/integration/kineticistAuraJunctions';
import { settleTurnBoundary } from '../src/lib/rules/integration/turnBoundary';
import { nativePrimitiveHealing } from '../src/lib/rules/integration/nativePrimitiveHealing';
import { ACCELERATING_TOUCH_SOURCE, l4StatusSpeedModifiers } from '../src/lib/rules/combat/l4StatusSpeedModifiers';
import type { ActionDefinition, StateChange } from '../src/lib/rules/core/contracts';

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 10; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
}

// The stance itself is entered through the shared stance slot.
const inNimbus = (state: Combatant[], id: string, mode: 'fire' | 'cold') =>
  markThermalNimbus(state, id, mode).map((c) => (c.id === id ? { ...c, stanceState: { active: { id: 'feats:XJCsa3UbQtsKcqve', effectIds: ['feats:XJCsa3UbQtsKcqve'] } } } : c));

function makeFeat(id: string, name: string, level: number): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category: 'Class', level, summary: '', ruleStatus: 'resolved' };
}

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'pc',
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
    ...overrides,
  } as unknown as Combatant;
}

// 1. Tenacious Toxins: extends poison max duration by stage 1 interval, capped at 2x base
{
  const poison: AfflictionDefinition = {
    id: 'poison:giant-centipede-venom',
    kind: 'poison',
    maximumSeconds: 36,
    stages: [
      { intervalSeconds: 6, effectIds: ['s1'] },
      { intervalSeconds: 6, effectIds: ['s2'] },
    ],
  };
  const alchemist = {
    level: 4,
    feats: [makeFeat(TENACIOUS_TOXINS_FEAT_ID, 'Tenacious Toxins', 4)],
  };
  const extended = extendPoisonMaxDurationForTenaciousToxins(poison, alchemist);
  assert.equal(extended.maximumSeconds, 42, '36s + 6s stage 1 interval = 42s');

  const shortPoison: AfflictionDefinition = {
    id: 'poison:short',
    kind: 'poison',
    maximumSeconds: 6,
    stages: [{ intervalSeconds: 12, effectIds: ['s1'] }],
  };
  assert.equal(extendPoisonMaxDurationForTenaciousToxins(shortPoison, alchemist).maximumSeconds, 12, 'capped at 2x base (12s)');

  const disease: AfflictionDefinition = { ...poison, kind: 'disease' };
  assert.equal(extendPoisonMaxDurationForTenaciousToxins(disease, alchemist).maximumSeconds, 36, 'diseases unchanged');
  assert.equal(extendPoisonMaxDurationForTenaciousToxins(poison, { level: 4, feats: [] }).maximumSeconds, 36, 'unowned unchanged');
}

// 2. Thermal Nimbus turn-start damage settled via turnBoundary.advanceEncounterTurn
{
  const [kin] = inNimbus([makeActor({ id: 'kin', x: 2, y: 2, level: 4, kineticAuraActive: true })], 'kin', 'fire');
  const foe = makeActor({ id: 'foe', side: 'enemy', x: 3, y: 2, currentHp: 20, maxHp: 20, kineticAuraActive: false });
  const next = settleTurnBoundary(
    [kin, foe],
    'kin',
    1,
    new Set(['kin']),
    {
      encounterStartSeconds: 0,
      encounterId: 'tn-enc',
      sizeGeometry: {
        encounter: { gridWidth: 10, gridHeight: 10 },
        tileMap,
      },
    },
  );
  const damagedFoe = next.state.find((c) => c.id === 'foe')!;
  assert.equal(damagedFoe.currentHp, 18, 'Thermal Nimbus should deal floor(4/2) = 2 fire damage at turn start');
}

// 3. Accelerating Touch: Lay on Hands healing grants +10 ft status Speed via nativePrimitiveHealing
{
  const layOnHandsSource = { id: 'spells:zNN9212H2FGfM7VS', kind: 'spell' as const, name: 'Lay on Hands' };
  const actionDef: ActionDefinition = {
    id: 'spell:lay-on-hands',
    source: layOnHandsSource,
    automation: 'automated',
    traits: { spell: [{ id: 'vitality' }, { id: 'healing' }] },
    costs: [{ id: 'c1', resource: 'actions', amount: 1 }],
    target: { kind: 'creature', min: 1, max: 1 },
    effects: [{ id: 'heal', type: 'primitive.native-healing', scope: 'target', data: { recipient: 'recipient', magical: true, formula: '6' } }],
  };
  const healing = nativePrimitiveHealing((id) => (id === actionDef.id ? actionDef : undefined), () => true);
  const champ = makeActor({
    id: 'champ',
    className: 'Champion',
    level: 4,
    feats: [makeFeat(ACCELERATING_TOUCH_SOURCE, 'Accelerating Touch', 4)],
  });
  const injuredAlly = makeActor({ id: 'ally', side: 'pc', currentHp: 10, maxHp: 40 });
  const tx = 'tx-loh-1';
  const change: StateChange = {
    id: JSON.stringify([tx, 'heal', injuredAlly.id]) + ':heal',
    type: 'primitive.native-healing',
    entityId: injuredAlly.id,
    source: layOnHandsSource,
    data: { actionId: actionDef.id, effectId: 'heal', transactionId: tx, originId: champ.id, amount: 6, dice: [], restored: 6, recoveredFromDying: false },
  };
  const after = healing.mutate([champ, injuredAlly], change);
  const healedAlly = after.find((c) => c.id === injuredAlly.id)!;
  assert.equal(healedAlly.currentHp, 16);
  assert.deepEqual(l4StatusSpeedModifiers(healedAlly), [{ source: ACCELERATING_TOUCH_SOURCE, type: 'status', value: 10 }]);
}

console.log('Tenacious Toxins duration, Thermal Nimbus turn-start damage, and Accelerating Touch Lay on Hands passed.');
