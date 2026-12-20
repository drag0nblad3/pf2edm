import assert from 'node:assert/strict';
import type { Combatant, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { NONCORE_CASTER_FEAT_SPECS, resolveDefendSummoner } from '../src/lib/rules/integration/classFeatsL4NonCoreCasters';
import { getEffectiveAC } from '../src/lib/rules/combat/armorClass';
import { MAGUS_FEAT_IDS, settleDevastatingSpellstrikeSplash } from '../src/lib/rules/integration/magusFollowups';
import { classStanceActionId } from '../src/lib/earlyClassFeatures';

function makeFeat(id: string, name: string, level = 4, category: ImportedFeat['category'] = 'Class'): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category, level, summary: '', ruleStatus: 'resolved' };
}

const reachClaw: WeaponAttack = {
  id: 'claw',
  name: 'Claw',
  group: 'brawling',
  attackBonus: 10,
  damageDice: 1,
  damageDie: 6,
  damageBonus: 4,
  damageType: 'slashing',
  propertyRunes: [],
  isRanged: false,
  reachFt: 10,
  reload: 0,
  traits: ['unarmed'],
};

const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 12; x++) {
  for (let y = 0; y < 12; y++) {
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
    weapons: [],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

// 1. Defend Summoner: eidolon action + getEffectiveAC integration
{
  const summoner = makeActor({
    id: 'sum',
    className: 'Summoner',
    x: 2,
    y: 2,
    feats: [makeFeat(NONCORE_CASTER_FEAT_SPECS.defendSummoner.id, 'Defend Summoner', 4)],
  });
  const eidolon = makeActor({
    id: 'eid',
    name: 'Eidolon',
    masterCombatantId: summoner.id,
    x: 4,
    y: 2, // 10 ft away — within reachClaw's 10-ft reach
    weapons: [reachClaw],
  });
  const foe = makeActor({ id: 'foe', name: 'Goblin', side: 'enemy', x: 1, y: 2 });

  const baseAc = getEffectiveAC(summoner, foe, [summoner, eidolon, foe], tileMap).ac;
  const after = resolveDefendSummoner([summoner, eidolon, foe], eidolon.id);
  assert.ok(after, 'Defend Summoner should succeed within eidolon reach');
  assert.equal(after.find((c) => c.id === eidolon.id)!.actionsRemaining, 2, 'Should debit 1 action from eidolon');
  assert.equal(
    getEffectiveAC(after.find((c) => c.id === summoner.id)!, foe, after, tileMap).ac,
    baseAc + 2,
    'Summoner should gain +2 circumstance AC while within eidolon reach',
  );

  // Moving eidolon out of reach drops the bonus
  const moved = after.map((c) => (c.id === eidolon.id ? { ...c, x: 8, y: 8 } : c));
  assert.equal(
    getEffectiveAC(moved.find((c) => c.id === summoner.id)!, foe, moved, tileMap).ac,
    baseAc,
    'Bonus must not apply when outside eidolon reach',
  );

  // Rejects when out of reach or unowned
  assert.equal(resolveDefendSummoner([summoner, { ...eidolon, x: 8, y: 8 }, foe], eidolon.id), undefined);
  assert.equal(resolveDefendSummoner([{ ...summoner, feats: [] }, eidolon, foe], eidolon.id), undefined);
}

// 2. Devastating Spellstrike splash damage (Inexorable Iron, Arcane Cascade bonus)
{
  const magus = makeActor({
    id: 'magus',
    className: 'Magus',
    playerSubclass: 'Inexorable Iron',
    x: 2,
    y: 2,
    feats: [makeFeat(MAGUS_FEAT_IDS.devastatingSpellstrike, 'Devastating Spellstrike', 4)],
  });
  const primary = makeActor({ id: 'primary', name: 'Orc', side: 'enemy', x: 3, y: 2 });
  const adjacentFoe = makeActor({ id: 'adj', name: 'Goblin', side: 'enemy', x: 4, y: 2 });
  const farFoe = makeActor({ id: 'far', name: 'Archer', side: 'enemy', x: 8, y: 8 });
  const ally = makeActor({ id: 'ally', name: 'Cleric', side: 'pc', x: 3, y: 3 });

  const afterNoCascade = settleDevastatingSpellstrikeSplash([magus, primary, adjacentFoe, farFoe, ally], magus.id, primary.id, 'fire', () => 1);
  assert.equal(afterNoCascade.find((c) => c.id === primary.id)!.currentHp, primary.currentHp, 'Primary target must not take splash');
  assert.equal(afterNoCascade.find((c) => c.id === adjacentFoe.id)!.currentHp, adjacentFoe.currentHp - 2, 'Adjacent foe takes 2 splash at L4');
  assert.equal(afterNoCascade.find((c) => c.id === farFoe.id)!.currentHp, farFoe.currentHp, 'Far foe takes no splash');
  assert.equal(afterNoCascade.find((c) => c.id === ally.id)!.currentHp, ally.currentHp, 'Ally takes no splash');

  const cascadeId = classStanceActionId('Arcane Cascade');
  const cascadeMagus: Combatant = { ...magus, stanceState: { active: { id: cascadeId, effectIds: [cascadeId] }, lastEnteredTurn: 0 } };
  const afterCascade = settleDevastatingSpellstrikeSplash([cascadeMagus, primary, adjacentFoe], magus.id, primary.id, 'fire', () => 1);
  assert.equal(afterCascade.find((c) => c.id === adjacentFoe.id)!.currentHp, adjacentFoe.currentHp - 3, 'Arcane Cascade adds +1 status damage at L4');

  // Non-Inexorable Iron deals no splash
  const otherMagus: Combatant = { ...magus, playerSubclass: 'Laughing Shadow' };
  const afterOther = settleDevastatingSpellstrikeSplash([otherMagus, primary, adjacentFoe], magus.id, primary.id, 'fire', () => 1);
  assert.equal(afterOther.find((c) => c.id === adjacentFoe.id)!.currentHp, adjacentFoe.currentHp);
}

console.log('Defend Summoner AC integration & Devastating Spellstrike splash passed.');
