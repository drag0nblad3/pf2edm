import assert from 'node:assert/strict';
import type { CombatEncounterData, Combatant, GridTile, ImportedFeat } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import type { GroundGeometry } from '../src/lib/rules/integration/groundMovement';
import {
  L4_CLASS_FEAT_ACTION_SPECS,
  L4_CLASS_FEAT_EFFECT,
  applyL4ClassFeatChange,
  l4ClassFeatRequest,
} from '../src/lib/rules/integration/l4ClassFeatActions';
import {
  MARSHAL_DEDICATION_ID,
  INSPIRING_MARSHAL_STANCE_ID,
  DREAD_MARSHAL_STANCE_ID,
  STEEL_YOURSELF_ID,
  SNAP_OUT_OF_IT_MARSHAL_ID,
  PUSH_BACK_THE_DEAD_ID,
} from '../src/lib/rules/integration/marshalFollowups';
import { NONCORE_MARTIAL_FEAT_SPECS } from '../src/lib/rules/integration/classFeatsL4NonCoreMartial';
import { THERMAL_NIMBUS_SOURCE, activeThermalNimbusMode } from '../src/lib/rules/integration/kineticistAuraJunctions';

function makeFeat(id: string, name: string, level = 2, category: ImportedFeat['category'] = 'Class'): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category, level, summary: '', ruleStatus: 'resolved' };
}

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 12; x++) {
  for (let y = 0; y < 12; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
}

const encounter: CombatEncounterData = {
  id: 'l4-batch2-test',
  title: 'L4 Batch 2 Test',
  subtitle: 'ActionResolver verification',
  description: 'Marshal, Commander, Magus, and Kineticist L1-L4 actions',
  severity: 'Low',
  xpReward: 0,
  gridWidth: 12,
  gridHeight: 12,
  terrainTiles: [],
  pcSpawns: [{ x: 2, y: 2 }],
  ambientLight: 'bright',
  enemies: [],
};

function makeGeometry(turnOwnerId: string): GroundGeometry {
  return {
    encounter,
    tileMap,
    strike: { encounter, tileMap, lightSources: [], darknessZones: [], turnOwnerId, round: 1, nowSeconds: 0 },
  };
}

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'actor',
    name: 'Hero',
    side: 'pc',
    level: 4,
    className: 'Fighter',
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
    abilityMods: { str: 4, dex: 2, con: 3, int: 2, wis: 1, cha: 3 },
    playerAttributes: { str: 4, dex: 2, con: 3, int: 2, wis: 1, cha: 3 },
    skills: { diplomacy: 12, intimidation: 12, society: 10 },
    skillRanks: { diplomacy: 4, intimidation: 4, society: 2 },
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

const fixedRandom = { next: () => 0.99 };
assert.ok(L4_CLASS_FEAT_ACTION_SPECS.length >= 22, 'expected Batch 1 + Batch 2 actions registered');

function runAction(
  actor: Combatant,
  others: Combatant[],
  actionId: string,
  targetIds: string[] = [],
  cost = 1,
  choices?: Record<string, string | number | boolean>,
) {
  const start = initialCombatantSnapshot([actor, ...others]);
  const g = makeGeometry(actor.id);
  const req = l4ClassFeatRequest(`req:${actionId}`, actor.id, actionId, targetIds, choices);
  const preview = previewBasicAction(start, req, g);
  assert.ok(preview.route === 'resolver' && preview.result.allowed, `${actionId} preview denied: ${JSON.stringify(preview)}`);
  const done = dispatchCombatAction(start, req, 0, g, fixedRandom);
  assert.equal(done.snapshot.receipts[0]?.status, 'completed', `${actionId} did not complete`);
  const updatedActor = done.snapshot.state.find((c) => c.id === actor.id)!;
  assert.equal(updatedActor.actionsRemaining, actor.actionsRemaining - cost, `${actionId} should debit ${cost} actions`);
  const change = done.snapshot.receipts[0]?.changes?.find((c) => c.type === L4_CLASS_FEAT_EFFECT);
  assert.ok(change, `${actionId} should emit state change`);
  const replayed = applyL4ClassFeatChange(
    start.state.map((c) => (c.id === actor.id ? { ...c, actionsRemaining: c.actionsRemaining - cost } : c)),
    change,
    g.strike,
  );
  assert.equal(replayed.length, start.state.length);
  return done.snapshot.state;
}

const ally = makeActor({ id: 'ally', name: 'Ally', x: 3, y: 2 });

// 1. Marshal (#1132): Inspiring, Dread, Steel Yourself!, Snap Out of It!, Push Back the Dead!
{
  const marshalFeats = [
    makeFeat(MARSHAL_DEDICATION_ID, 'Marshal Dedication', 2, 'Archetype'),
    makeFeat(INSPIRING_MARSHAL_STANCE_ID, 'Inspiring Marshal Stance', 4, 'Archetype'),
    makeFeat(DREAD_MARSHAL_STANCE_ID, 'Dread Marshal Stance', 4, 'Archetype'),
    makeFeat(STEEL_YOURSELF_ID, 'Steel Yourself!', 4, 'Archetype'),
    makeFeat(SNAP_OUT_OF_IT_MARSHAL_ID, 'Snap Out of It! (Marshal)', 4, 'Archetype'),
    makeFeat(PUSH_BACK_THE_DEAD_ID, 'Push Back the Dead!', 4, 'Archetype'),
  ];
  const marshal = makeActor({ id: 'marshal', feats: marshalFeats });

  const s1 = runAction(marshal, [ally], INSPIRING_MARSHAL_STANCE_ID);
  assert.ok(s1.find((c) => c.id === marshal.id)!.stanceState?.active, 'Inspiring Marshal Stance should activate stance');

  const s2 = runAction(marshal, [ally], DREAD_MARSHAL_STANCE_ID);
  assert.ok(s2.find((c) => c.id === marshal.id)!.stanceState?.active, 'Dread Marshal Stance should activate stance');

  const s3 = runAction(marshal, [ally], STEEL_YOURSELF_ID, [ally.id]);
  assert.ok(s3.find((c) => c.id === ally.id)!.tempHp > 0, 'Steel Yourself! should grant temp HP to ally');

  const frightenedAlly: Combatant = {
    ...ally,
    conditions: [
      {
        name: 'Frightened',
        value: 2,
        sourceId: 'e1',
        durationRounds: 3,
        effectSave: { save: 'will', dc: 18, traits: ['mental', 'emotion', 'fear'] },
      },
    ],
  };
  const s4 = runAction(marshal, [frightenedAlly], SNAP_OUT_OF_IT_MARSHAL_ID, [ally.id]);
  assert.ok(s4.find((c) => c.id === ally.id)!.conditions.some((c) => c.name === 'Snap Out of It Immunity'));

  const s5 = runAction(marshal, [ally], PUSH_BACK_THE_DEAD_ID, [ally.id]);
  assert.ok(s5.find((c) => c.id === ally.id)!.conditions.some((c) => c.name === 'Push Back the Dead!'));
}

// 2. Commander (#1138): Plant Banner & Banner's Inspiration
{
  const cmdr = makeActor({
    id: 'cmdr',
    className: 'Commander',
    feats: [
      makeFeat(NONCORE_MARTIAL_FEAT_SPECS.plantBanner.id, 'Plant Banner', 1),
      makeFeat(NONCORE_MARTIAL_FEAT_SPECS.bannersInspiration.id, "Banner's Inspiration", 4),
    ],
  });
  const s1 = runAction(cmdr, [ally], NONCORE_MARTIAL_FEAT_SPECS.plantBanner.id);
  assert.ok(s1.find((c) => c.id === ally.id)!.tempHp >= 4, 'Plant Banner should grant temp HP to allies');

  const scaredAlly: Combatant = { ...ally, conditions: [{ name: 'Frightened', value: 2 }] };
  const s2 = runAction(cmdr, [scaredAlly], NONCORE_MARTIAL_FEAT_SPECS.bannersInspiration.id);
  assert.equal(s2.find((c) => c.id === ally.id)!.conditions.find((c) => c.name === 'Frightened')?.value, 1);
}

// 3. Magus (#1138): Recharging Flurry (2 actions)
{
  const magus = makeActor({
    id: 'magus',
    className: 'Magus',
    spellstrikeSpent: true,
    feats: [makeFeat(NONCORE_MARTIAL_FEAT_SPECS.rechargingFlurry.id, 'Recharging Flurry', 4)],
  });
  const s1 = runAction(magus, [ally], NONCORE_MARTIAL_FEAT_SPECS.rechargingFlurry.id, [], 2);
  assert.equal(s1.find((c) => c.id === magus.id)!.spellstrikeSpent, false, 'Recharging Flurry should recharge Spellstrike');
}

// 4. Kineticist (#1140): Thermal Nimbus with fire/cold mode choice
{
  const kin = makeActor({
    id: 'kin',
    className: 'Kineticist',
    kineticAuraActive: true,
    feats: [makeFeat(THERMAL_NIMBUS_SOURCE, 'Thermal Nimbus', 4)],
  });
  const sCold = runAction(kin, [ally], THERMAL_NIMBUS_SOURCE, [], 1, { mode: 'cold' });
  assert.equal(activeThermalNimbusMode(sCold.find((c) => c.id === kin.id)!), 'cold');

  const rejected = dispatchCombatAction(
    initialCombatantSnapshot([{ ...kin, kineticAuraActive: false }, ally]),
    l4ClassFeatRequest('tn-reject', kin.id, THERMAL_NIMBUS_SOURCE),
    0,
    makeGeometry(kin.id),
    fixedRandom,
  );
  assert.equal(rejected.snapshot.revision, 0, 'Thermal Nimbus must reject without active kinetic aura');
}

console.log('L4 ActionResolver Batch 2 (9 Marshal/Commander/Magus/Kineticist actions) passed.');
