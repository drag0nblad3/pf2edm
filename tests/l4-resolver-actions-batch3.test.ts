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
  GUARDIAN_FEAT_IDS,
  bodyguardChargeId,
  blockedFromAllyMoveReactions,
} from '../src/lib/rules/integration/guardianFollowups';
import { THAUMATURGE_FEAT_IDS } from '../src/lib/rules/integration/thaumaturgeFollowups';
import { CORE_FINISH_FEAT_SPECS } from '../src/lib/rules/integration/classFeatsL4CoreFinish';
import { MAGUS_FEAT_IDS } from '../src/lib/rules/integration/magusFollowups';
import { classStanceActionId } from '../src/lib/earlyClassFeatures';
import { hasCondition } from '../src/lib/rules/combat/conditionState';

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
  id: 'l4-batch3-test',
  title: 'L4 Batch 3 Test',
  subtitle: 'ActionResolver verification',
  description: 'Bodyguard, Shielded Attrition, Call Implement, Scatter Swarm, and Burning Cascade',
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
    skills: {},
    skillRanks: {},
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

const fixedRandom = { next: () => 0.5 };
assert.ok(L4_CLASS_FEAT_ACTION_SPECS.length >= 27, 'expected Batch 1 + Batch 2 + Batch 3 actions registered');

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

function assertRejected(actor: Combatant, others: Combatant[], actionId: string, targetIds: string[] = []) {
  const res = dispatchCombatAction(
    initialCombatantSnapshot([actor, ...others]),
    l4ClassFeatRequest(`rej:${actionId}`, actor.id, actionId, targetIds),
    0,
    makeGeometry(actor.id),
    fixedRandom,
  );
  assert.equal(res.snapshot.revision, 0, `${actionId} should reject when requirements are not met`);
}

const ally = makeActor({ id: 'ally', name: 'Ally', x: 3, y: 2 });
const foe = makeActor({ id: 'foe', name: 'Goblin', side: 'enemy', x: 3, y: 2 });

// 1. Guardian: Bodyguard & Shielded Attrition
{
  const guardian = makeActor({
    id: 'guard',
    className: 'Guardian',
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    shieldHeld: true,
    feats: [
      makeFeat(GUARDIAN_FEAT_IDS.bodyguard, 'Bodyguard', 1),
      makeFeat(GUARDIAN_FEAT_IDS.shieldedAttrition, 'Shielded Attrition', 4),
    ],
  });

  const sBody = runAction(guardian, [ally], GUARDIAN_FEAT_IDS.bodyguard, [ally.id]);
  assert.equal(bodyguardChargeId(sBody.find((c) => c.id === guardian.id)!), ally.id);
  assertRejected(guardian, [foe], GUARDIAN_FEAT_IDS.bodyguard, [foe.id]);
  assertRejected(makeActor({ id: 'no-bg', className: 'Guardian' }), [ally], GUARDIAN_FEAT_IDS.bodyguard, [ally.id]);

  const farFoe = makeActor({ id: 'far-foe', name: 'Far Goblin', side: 'enemy', x: 8, y: 8 });
  const sAttr = runAction(guardian, [foe, farFoe], GUARDIAN_FEAT_IDS.shieldedAttrition);
  assert.ok(hasCondition(sAttr.find((c) => c.id === guardian.id)!, 'Shield Raised'));
  assert.equal(blockedFromAllyMoveReactions(sAttr.find((c) => c.id === foe.id)!), true);
  assert.equal(blockedFromAllyMoveReactions(sAttr.find((c) => c.id === farFoe.id)!), false);
  assertRejected({ ...guardian, shieldHeld: false }, [foe], GUARDIAN_FEAT_IDS.shieldedAttrition);
}

// 2. Thaumaturge: Call Implement
{
  const thaum = makeActor({
    id: 'thaum',
    className: 'Thaumaturge',
    thaumaturgeImplement: 'amulet',
    freeHands: 1,
    feats: [makeFeat(THAUMATURGE_FEAT_IDS.callImplement, 'Call Implement', 2)],
  });
  runAction(thaum, [], THAUMATURGE_FEAT_IDS.callImplement);
  assertRejected({ ...thaum, freeHands: 0, heldWeaponHands: {} }, [], THAUMATURGE_FEAT_IDS.callImplement);
}

// 3. Witch: Scatter Swarm
{
  const witch = makeActor({
    id: 'witch',
    className: 'Witch',
    feats: [makeFeat(CORE_FINISH_FEAT_SPECS.scatterSwarm.id, 'Scatter Swarm', 2)],
  });
  const swarm = makeActor({
    id: 'swarm',
    name: 'Rat Swarm',
    side: 'enemy',
    x: 4,
    y: 2,
    weaknesses: [{ type: 'area damage', value: 5 }],
  });
  const familiar = makeActor({
    id: 'fam',
    name: 'Raven',
    side: 'pc',
    masterCombatantId: witch.id,
    x: 4,
    y: 2,
  });
  const sSwarm = runAction(witch, [swarm, familiar], CORE_FINISH_FEAT_SPECS.scatterSwarm.id, [swarm.id]);
  assert.equal(sSwarm.find((c) => c.id === swarm.id)!.currentHp, swarm.currentHp - 5);
  assertRejected(witch, [swarm, { ...familiar, x: 1, y: 1 }], CORE_FINISH_FEAT_SPECS.scatterSwarm.id, [swarm.id]);
}

// 4. Magus: Burning Cascade
{
  const cascadeId = classStanceActionId('Arcane Cascade');
  const magus = makeActor({
    id: 'magus',
    className: 'Magus',
    stanceState: { active: { id: cascadeId, effectIds: [cascadeId] }, lastEnteredTurn: 0 },
    feats: [makeFeat(MAGUS_FEAT_IDS.burningCascade, 'Burning Cascade', 4)],
  });
  const sCascade = runAction(magus, [foe], MAGUS_FEAT_IDS.burningCascade, [], 1, { mode: 'fire' });
  assert.ok(sCascade.find((c) => c.id === foe.id)!.currentHp < foe.currentHp, 'Burning Cascade should damage adjacent foe');
  assertRejected({ ...magus, stanceState: {} }, [foe], MAGUS_FEAT_IDS.burningCascade);
}

console.log('L4 ActionResolver Batch 3 (5 Guardian/Thaumaturge/Witch/Magus actions) passed.');
