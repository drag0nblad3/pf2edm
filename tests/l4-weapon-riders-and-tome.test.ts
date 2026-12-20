import assert from 'node:assert/strict';
import type { Combatant, GridTile, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import { refreshScopedEffect } from '../src/lib/rules/effects/sourceScopedEffects';
import {
  GHOSTLY_RESONANCE_SOURCE,
  PRAYER_TOUCHED_WEAPON_SOURCE,
  PSI_STRIKES_SOURCE,
  projectL4ClassWeapon,
} from '../src/lib/rules/integration/l4WeaponProjections';
import { getRecallSkillOptions } from '../src/lib/rules/combat/recallKnowledge';

function makeFeat(id: string, name: string, level: number): ImportedFeat {
  return { id, publishedFeatSourceId: id, name, category: 'Class', level, summary: '', ruleStatus: 'resolved' };
}

function makeActor(overrides: Partial<Combatant>): Combatant {
  return {
    id: 'pc',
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
    abilityMods: { str: 4, dex: 2, con: 3, int: 4, wis: 2, cha: 1 },
    skills: { arcana: 10, nature: 8, occultism: 8, religion: 8, society: 8 },
    skillRanks: { arcana: 2, nature: 2, occultism: 2, religion: 2, society: 2 },
    feats: [],
    weapons: [],
    sourceScopedEffects: [],
    ...overrides,
  } as unknown as Combatant;
}

const sword: WeaponAttack = {
  id: 'w-sword',
  name: 'Longsword',
  group: 'sword',
  attackBonus: 11,
  damageDice: 1,
  damageDie: 8,
  damageBonus: 4,
  damageType: 'slashing',
  isRanged: false,
  reachFt: 5,
  reload: 0,
  propertyRunes: [],
  traits: [],
};

const fist: WeaponAttack = {
  ...sword,
  id: 'w-fist',
  name: 'Fist',
  group: 'brawling',
  damageDie: 4,
  damageType: 'bludgeoning',
  traits: ['unarmed'],
};

// 1. Ghostly Resonance (Runesmith L4)
{
  const runesmith = makeActor({
    id: 'rs',
    className: 'Runesmith',
    feats: [makeFeat(GHOSTLY_RESONANCE_SOURCE, 'Ghostly Resonance', 4)],
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'rs', targetId: 'rs', sourceId: GHOSTLY_RESONANCE_SOURCE, option: 'w-sword' }, { kind: 'until-removed' }),
  });
  assert.ok(projectL4ClassWeapon(runesmith, sword).traits.includes('Ghost Touch'));
  assert.equal(projectL4ClassWeapon(runesmith, fist).traits.includes('Ghost Touch'), false);

  const unarmedRunesmith = {
    ...runesmith,
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'rs', targetId: 'rs', sourceId: GHOSTLY_RESONANCE_SOURCE, option: 'unarmed' }, { kind: 'until-removed' }),
  };
  assert.ok(projectL4ClassWeapon(unarmedRunesmith, fist).traits.includes('Ghost Touch'));
}

// 2. Psi Strikes (Psychic L4)
{
  const psychic = makeActor({
    id: 'psy',
    className: 'Psychic',
    feats: [makeFeat(PSI_STRIKES_SOURCE, 'Psi Strikes', 4)],
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'psy', targetId: 'psy', sourceId: PSI_STRIKES_SOURCE, option: 'force' }, { kind: 'turns', actorId: 'psy', boundary: 'end', remaining: 1 }),
  });
  assert.deepEqual(projectL4ClassWeapon(psychic, sword).damageComponents, [{ formula: '1d6', type: 'force' }]);

  const mental = {
    ...psychic,
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'psy', targetId: 'psy', sourceId: PSI_STRIKES_SOURCE, option: 'mental' }, { kind: 'turns', actorId: 'psy', boundary: 'end', remaining: 1 }),
  };
  assert.deepEqual(projectL4ClassWeapon(mental, sword).damageComponents, [{ formula: '1d6', type: 'mental' }]);
  assert.equal(projectL4ClassWeapon({ ...psychic, sourceScopedEffects: [] }, sword).damageComponents, undefined);
}

// 3. Prayer-Touched Weapon (Cleric / Oracle L4)
{
  const cleric = makeActor({
    id: 'clr',
    className: 'Cleric',
    feats: [makeFeat(PRAYER_TOUCHED_WEAPON_SOURCE, 'Prayer-Touched Weapon', 4)],
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'clr', targetId: 'w-sword', sourceId: PRAYER_TOUCHED_WEAPON_SOURCE, option: 'vitality' }, { kind: 'turns', actorId: 'clr', boundary: 'end', remaining: 1 }),
  });
  assert.deepEqual(projectL4ClassWeapon(cleric, sword).damageComponents, [{ formula: '1d6', type: 'vitality' }]);
  assert.equal(projectL4ClassWeapon(cleric, fist).damageComponents, undefined);

  const oracle = makeActor({
    id: 'ora',
    className: 'Oracle',
    feats: [makeFeat(PRAYER_TOUCHED_WEAPON_SOURCE, 'Prayer-Touched Weapon', 4)],
    sourceScopedEffects: refreshScopedEffect([], { ownerId: 'ora', targetId: 'ora', sourceId: PRAYER_TOUCHED_WEAPON_SOURCE, option: 'void' }, { kind: 'turns', actorId: 'ora', boundary: 'end', remaining: 1 }),
  });
  assert.deepEqual(projectL4ClassWeapon(oracle, sword).damageComponents, [{ formula: '1d6', type: 'void' }]);
}

// 4. Raise a Tome (Magus L1): +1 circumstance bonus to Recall Knowledge while Shield Raised
{
  const target = makeActor({ id: 'foe', side: 'enemy', traits: ['dragon'], x: 4, y: 2 });
  const tileMap = new Map<string, GridTile>();
  const magus = makeActor({
    id: 'mag',
    className: 'Magus',
    feats: [makeFeat('feats:JoxEspM0kbCop7og', 'Raise a Tome', 1)],
    conditions: [],
  });
  const baseArcana = getRecallSkillOptions(magus, target, 0, [magus, target], tileMap).find((o) => o.id === 'skill:arcana')!.modifier;
  const raisedArcana = getRecallSkillOptions({ ...magus, conditions: [{ name: 'Shield Raised' }] }, target, 0, [magus, target], tileMap).find((o) => o.id === 'skill:arcana')!.modifier;
  assert.equal(raisedArcana, baseArcana + 1, 'Raise a Tome should add +1 circumstance to Recall Knowledge while raised');
}

console.log('Ghostly Resonance, Psi Strikes, Prayer-Touched Weapon, and Raise a Tome passed.');
