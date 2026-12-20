import assert from 'node:assert/strict';
import type { Combatant, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { GUARDIAN_FEAT_IDS, resolveShieldedAttrition } from '../src/lib/rules/integration/guardianFollowups';
import { reactiveStrikeCandidates } from '../src/lib/rules/integration/legacyReactiveStrike';
import { EXPLOIT_VULNERABILITY, applyExploitChange } from '../src/lib/rules/integration/thaumaturgeActions';
import { THAUMATURGE_FEAT_IDS } from '../src/lib/rules/integration/thaumaturgeFollowups';
import { esotericWardenBonusLeaf } from '../src/lib/rules/integration/priorityClassDefenses';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';

function makeFeat(id: string, name: string, level = 2, category: ImportedFeat['category'] = 'Class'): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category, level, summary: '', ruleStatus: 'resolved' };
}

const sword: WeaponAttack = {
  id: 'w1',
  name: 'Longsword',
  group: 'sword',
  attackBonus: 10,
  damageDice: 1,
  damageDie: 8,
  damageBonus: 4,
  damageType: 'slashing',
  propertyRunes: [],
  isRanged: false,
  reachFt: 5,
  reload: 0,
  traits: [],
};

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 10; x++) {
  for (let y = 0; y < 10; y++) {
    tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
  }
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
    skills: {},
    feats: [],
    weapons: [sword],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

// 1. Shielded Attrition suppresses enemy move reactions against Guardian's allies only
{
  const guardian = makeActor({
    id: 'guard',
    className: 'Guardian',
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    shieldHeld: true,
    x: 2,
    y: 2,
    feats: [makeFeat(GUARDIAN_FEAT_IDS.shieldedAttrition, 'Shielded Attrition', 4)],
  });
  const ally = makeActor({ id: 'ally', name: 'Ally', x: 4, y: 2 });
  const markedEnemy = makeActor({
    id: 'e1',
    name: 'Hobgoblin',
    side: 'enemy',
    x: 3,
    y: 2,
    hasReactiveStrike: true,
    heldWeaponHands: { [sword.id]: 1 },
  });
  const unmarkedEnemy = makeActor({
    id: 'e2',
    name: 'Bandit',
    side: 'enemy',
    x: 4,
    y: 3,
    hasReactiveStrike: true,
    heldWeaponHands: { [sword.id]: 1 },
  });

  const after = resolveShieldedAttrition([guardian, ally, markedEnemy, unmarkedEnemy], guardian.id, [markedEnemy.id]);
  assert.ok(after, 'Shielded Attrition should resolve');
  const gAfter = after.find((c) => c.id === guardian.id)!;
  const aAfter = after.find((c) => c.id === ally.id)!;
  const clear = () => true;

  const vsAllyMove = reactiveStrikeCandidates(aAfter, { x: aAfter.x, y: aAfter.y, zFt: aAfter.zFt }, after, 'departure', clear);
  assert.deepEqual(
    vsAllyMove.map((c) => c.reactor.id),
    [unmarkedEnemy.id],
    'Marked enemy must not react to ally departure move, while unmarked enemy still reacts',
  );

  const vsAllyStationary = reactiveStrikeCandidates(aAfter, { x: aAfter.x, y: aAfter.y, zFt: aAfter.zFt }, after, 'stationary', clear);
  assert.deepEqual(
    vsAllyStationary.map((c) => c.reactor.id),
    [unmarkedEnemy.id],
    'Marked enemy must not react to ally stationary move',
  );

  const vsGuardianMove = reactiveStrikeCandidates(gAfter, { x: gAfter.x, y: gAfter.y, zFt: gAfter.zFt }, after, 'departure', clear);
  assert.ok(
    vsGuardianMove.some((c) => c.reactor.id === markedEnemy.id),
    'Marked enemy must still be able to react to the Guardian itself',
  );

  const vsAllyManipulate = reactiveStrikeCandidates(aAfter, { x: aAfter.x, y: aAfter.y, zFt: aAfter.zFt }, after, 'manipulate', clear);
  assert.ok(
    vsAllyManipulate.some((c) => c.reactor.id === markedEnemy.id),
    'Shielded Attrition must only suppress move reactions, not manipulate reactions',
  );
}

// 2. Exploit Vulnerability grants Esoteric Warden AC & save bonuses on success / criticalSuccess
{
  const thaum = makeActor({
    id: 'thaum',
    className: 'Thaumaturge',
    feats: [makeFeat(THAUMATURGE_FEAT_IDS.esotericWarden, 'Esoteric Warden', 2)],
  });
  const foe1 = makeActor({ id: 'foe1', name: 'Skeleton', side: 'enemy', x: 3, y: 2 });
  const foe2 = makeActor({ id: 'foe2', name: 'Zombie', side: 'enemy', x: 4, y: 2 });

  const baseAc = getEffectiveAC(thaum, foe1, [thaum, foe1, foe2], tileMap);
  const s1 = applyExploitChange([thaum, foe1, foe2], {
    id: 'ev:1',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: thaum.id,
    data: { targetId: foe1.id, degree: 'success', round: 1, encounterId: 'enc-1', total: 20 },
  });
  const t1 = s1.find((c) => c.id === thaum.id)!;
  assert.equal(esotericWardenBonusLeaf(t1, foe1.id, 'ac'), 1);
  assert.equal(esotericWardenBonusLeaf(t1, foe1.id, 'save'), 1);
  assert.equal(getEffectiveAC(t1, foe1, s1, tileMap).ac, baseAc.ac + 1, 'getEffectiveAC should include Esoteric Warden +1 status AC');

  // Re-exploiting the same creature the same day should NOT upgrade/re-grant
  const sRepeat = applyExploitChange(s1, {
    id: 'ev:repeat',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: thaum.id,
    data: { targetId: foe1.id, degree: 'criticalSuccess', round: 2, encounterId: 'enc-1', total: 30 },
  });
  const tRepeat = sRepeat.find((c) => c.id === thaum.id)!;
  assert.equal(esotericWardenBonusLeaf(tRepeat, foe1.id, 'ac'), 0, 'Same creature cannot re-grant Esoteric Warden in one day');

  // Different creature critical success grants +2
  const s2 = applyExploitChange(sRepeat, {
    id: 'ev:2',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: thaum.id,
    data: { targetId: foe2.id, degree: 'criticalSuccess', round: 3, encounterId: 'enc-1', total: 32 },
  });
  const t2 = s2.find((c) => c.id === thaum.id)!;
  assert.equal(esotericWardenBonusLeaf(t2, foe2.id, 'ac'), 2);
  assert.equal(esotericWardenBonusLeaf(t2, foe2.id, 'save'), 2);

  // Without Esoteric Warden feat -> no bonus granted
  const plainThaum = makeActor({ id: 'plain', className: 'Thaumaturge' });
  const sPlain = applyExploitChange([plainThaum, foe1], {
    id: 'ev:plain',
    type: EXPLOIT_VULNERABILITY,
    source: { id: EXPLOIT_VULNERABILITY, kind: 'class', name: 'Exploit Vulnerability' },
    entityId: plainThaum.id,
    data: { targetId: foe1.id, degree: 'criticalSuccess', round: 1, encounterId: 'enc-1', total: 30 },
  });
  assert.equal(esotericWardenBonusLeaf(sPlain.find((c) => c.id === plainThaum.id)!, foe1.id, 'ac'), 0);
}

console.log('Shielded Attrition suppression & Esoteric Warden Exploit grant passed.');
