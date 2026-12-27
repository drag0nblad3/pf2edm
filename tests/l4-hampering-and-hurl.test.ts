import assert from 'node:assert/strict';
import type { CombatEncounterData, Combatant, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { refreshScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import { hamperingStanceDifficultKeys } from '../src/lib/rules/combat/hamperingStanceTerrain';
import { movementTraversalProfile, movementTraversalStep } from '../src/lib/rules/combat/movementTraversal';
import { NONCORE_MARTIAL_FEAT_SPECS, thrownIncrementWithHurlAtTheHorizon } from '../src/lib/rules/integration/classFeatsL4NonCoreMartial';
import { validateStrike } from '../src/lib/rules/integration/strikeCheck';

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 30; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
}

const encounter: CombatEncounterData = {
  id: 'hampering-hurl-enc',
  title: 'Hampering & Hurl Test',
  subtitle: 'Dynamic difficult terrain and thrown range',
  description: 'End-to-end verification of Hampering Stance and Hurl at the Horizon',
  severity: 'Low',
  xpReward: 0,
  gridWidth: 30,
  gridHeight: 10,
  terrainTiles: [],
  pcSpawns: [{ x: 2, y: 2 }],
  ambientLight: 'bright',
  enemies: [],
};

function makeFeat(id: string, name: string, level: number): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category: 'Class', level, summary: '', ruleStatus: 'resolved' };
}

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'a',
    name: 'Actor',
    side: 'pc',
    level: 4,
    className: 'Guardian',
    currentHp: 40,
    maxHp: 40,
    tempHp: 0,
    ac: 20,
    speed: 25,
    x: 4,
    y: 4,
    actionsRemaining: 3,
    attacksThisTurn: 0,
    reactionAvailable: true,
    defeated: false,
    saves: { fortitude: 10, reflex: 8, will: 8 },
    conditions: [],
    traits: ['human', 'humanoid'],
    abilityMods: { str: 4, dex: 2, con: 3, int: 1, wis: 1, cha: 1 },
    skills: {},
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

// 1. Hampering Stance makes adjacent squares difficult terrain for enemies only
{
  const guardian = makeActor({
    id: 'g',
    side: 'pc',
    x: 4,
    y: 4,
    stanceState: { active: { id: 'feats:UKXaMhb9qlPYw1HD', effectIds: ['feats:UKXaMhb9qlPYw1HD'] } },
  });
  const enemy = makeActor({ id: 'e', side: 'enemy', x: 6, y: 4 });
  const ally = makeActor({ id: 'ally', side: 'pc', x: 6, y: 4 });

  const enemyKeys = hamperingStanceDifficultKeys(enemy, [guardian, enemy], tileMap);
  assert.equal(enemyKeys.has('5,4'), true, 'square adjacent to Guardian should be difficult for enemy');
  assert.equal(enemyKeys.has('4,4'), false, 'Guardian own square should not be marked adjacent');
  assert.equal(enemyKeys.has('6,4'), false, 'square 10 ft away should not be difficult');
  assert.equal(hamperingStanceDifficultKeys(ally, [guardian, ally], tileMap).size, 0, 'allies ignore Hampering Stance');

  const highTiles=new Map(tileMap);
  highTiles.set('5,4',{x:5,y:4,terrain:'open',elevationFt:15});
  assert.equal(hamperingStanceDifficultKeys(enemy,[guardian,enemy],highTiles).has('5,4'),false);
  const wallTiles=new Map(tileMap);
  wallTiles.set('5,4',{x:5,y:4,terrain:'wall'});
  assert.equal(hamperingStanceDifficultKeys(enemy,[guardian,enemy],wallTiles).has('5,4'),false);
  assert.equal(hamperingStanceDifficultKeys(enemy,[{...guardian,defeated:true},enemy],tileMap).size,0);
  assert.equal(hamperingStanceDifficultKeys(enemy,[{...guardian,stanceState:undefined},enemy],tileMap).size,0);
  const large={...guardian,size:'Large' as const};
  assert.equal(hamperingStanceDifficultKeys(enemy,[large,enemy],tileMap).has('6,5'),true);
  const enemyProfile = movementTraversalProfile(enemy, 'stride', [guardian, enemy], encounter, tileMap);
  const stepInto = movementTraversalStep(enemy, { x: 6, y: 4 }, { x: 5, y: 4 }, tileMap, enemyProfile, 0, false);
  assert.equal(stepInto?.cost, 10, 'enemy moving into hampered square pays 10 ft (difficult terrain)');

  const allyProfile = movementTraversalProfile(ally, 'stride', [guardian, ally], encounter, tileMap);
  const allyStep = movementTraversalStep(ally, { x: 6, y: 4 }, { x: 5, y: 4 }, tileMap, allyProfile, 0, false);
  assert.equal(allyStep?.cost, 5, 'ally moving into square adjacent to Guardian pays normal 5 ft');

  const enemyStepProfile = movementTraversalProfile(enemy, 'step', [guardian, enemy], encounter, tileMap);
  assert.equal(
    movementTraversalStep(enemy, { x: 6, y: 4 }, { x: 5, y: 4 }, tileMap, enemyStepProfile, 0, false),
    undefined,
    'enemy cannot Step into Hampering Stance difficult terrain',
  );
}

// 2. Hurl at the Horizon adds +10 ft increment to thrown weapons in validateStrike
{
  const spec = NONCORE_MARTIAL_FEAT_SPECS.hurlAtTheHorizon;
  const exemplar = makeActor({
    id: 'ex',
    className: 'Exemplar',
    level: 4,
    x: 0,
    y: 0,
    feats: [makeFeat(spec.id, spec.name, spec.level)],
  });
  const plain = makeActor({ id: 'pl', className: 'Exemplar', level: 4, x: 0, y: 0 });
  const thrownJavelin: WeaponAttack = {
    id: 'jav',
    name: 'Javelin',
    group: 'dart',
    attackBonus: 10,
    damageDice: 1,
    damageDie: 6,
    damageBonus: 4,
    damageType: 'piercing',
    isRanged: true,
    rangeIncrementFt: 10,
    reachFt: 5,
    reload: 0,
    propertyRunes: [],
    traits: ['thrown-10'],
  };
  assert.equal(thrownIncrementWithHurlAtTheHorizon(exemplar, thrownJavelin.traits, 10), 20);
  assert.equal(thrownIncrementWithHurlAtTheHorizon(exemplar, [], 60), 60, 'non-thrown ranged weapon unchanged');

  // 14 squares = 70 ft: exceeds 6 * 10 = 60 ft for plain Exemplar, within 6 * 20 = 120 ft with Hurl at the Horizon
  const farEnemy = makeActor({ id: 'fe', side: 'enemy', x: 14, y: 0 });
  const plainCheck = validateStrike(plain, farEnemy, thrownJavelin, [plain, farEnemy], tileMap, 1, false);
  assert.equal(plainCheck.allowed, false);
  assert.equal(plainCheck.reason, 'range', 'plain Exemplar must fail due to 60 ft max range');
  assert.equal(validateStrike(exemplar, farEnemy, thrownJavelin, [exemplar, farEnemy], tileMap, 1, false).allowed, true);
}

console.log('Hampering Stance difficult terrain and Hurl at the Horizon thrown range passed.');
