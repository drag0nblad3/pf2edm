import type { EnemyStatblock } from '../../../types/pf2e';

/**
 * Complex hazards of Book 5 that take turns in a fight. They have no creature
 * entry in the pinned bestiary, so their published numbers are authored here.
 */
type Placement = Pick<EnemyStatblock, 'id' | 'name' | 'spawnX' | 'spawnY'>;
type Hazard = Omit<EnemyStatblock, keyof Placement>;

/** What every hazard object shares: it has no mind, no body and no weak spot. */
const OBJECT: Pick<Hazard, 'intelligenceMod' | 'sentience' | 'languages' | 'attributes' | 'skills' | 'vision'> = {
  intelligenceMod: -5,
  sentience: 'mindless',
  languages: [],
  attributes: { str: 0, dex: 0, con: 0, int: -5, wis: 0, cha: 0 },
  skills: {},
  vision: 'darkvision',
};
const OBJECT_IMMUNITIES = ['critical-hits', 'precision', 'bleed', 'death-effects', 'disease', 'healing', 'mental', 'nonlethal-attacks', 'poison', 'doomed', 'drained', 'fatigued', 'paralyzed', 'sickened', 'unconscious'];

const AUTO_TURRET: Hazard = {
  ...OBJECT,
  traits: ['magical', 'trap', 'construct', 'mindless'],
  size: 'Medium',
  // It breaks, and stops working, at half of its 100 HP.
  // A turret that cannot see a target walks 20 feet on its folding legs.
  level: 15, maxHp: 50, ac: 37, speedFt: 20,
  // Stealth +33 is its initiative.
  perception: 33, saves: { fortitude: 29, reflex: 27, will: 0 },
  immunities: OBJECT_IMMUNITIES,
  // Hardness 24.
  resistances: [{ type: 'all-damage', value: 24 }],
  weapons: [{
    id: 'turret-longrifle', name: 'Turret Longrifle', group: 'firearm', attackBonus: 30,
    damageDice: 4, damageDie: 8, damageBonus: 18, damageType: 'piercing', propertyRunes: [],
    isRanged: true, rangeIncrementFt: 60, reachFt: 5, reload: 0, loaded: true,
    traits: ['backstabber', 'concussive', 'fatal-d12'], hazardRoutine: true,
  }],
  abilities: [],
  recallKnowledgeDC: 35,
  recallKnowledgeSkills: ['arcana', 'crafting'],
  tactics: 'ranged_skirmisher',
  tokenColor: '#6B7280',
};

const ENTROPY_CHOIR: Hazard = {
  ...OBJECT,
  traits: ['haunt', 'spirit', 'incorporeal', 'mindless'],
  size: 'Large',
  // It breaks, and falls silent, at half of its 90 HP.
  level: 15, maxHp: 45, ac: 36, speedFt: 0,
  // It enters the fight by singing: Performance +33.
  perception: 33, saves: { fortitude: 23, reflex: 25, will: 29 },
  immunities: [...OBJECT_IMMUNITIES, 'void'],
  weaknesses: [{ type: 'vitality', value: 15 }],
  resistances: [{ type: 'all-damage', value: 24 }],
  weapons: [],
  abilities: [{
    name: 'Soul-Shattering Chorus',
    actions: 1,
    traits: ['auditory', 'divine', 'sonic'],
    description: 'The choir turns on one living creature, never the same one twice in a round. It makes a DC 36 Fortitude save against 10d6 sonic damage: half on a success, half again as much and Drained 1 on a critical failure.',
    type: 'debuff', rangeFt: 60, oncePerTargetPerRound: true,
    saveType: 'fortitude', dc: 36, damageFormula: '10d6', damageType: 'sonic',
    saveOutcomes: {
      criticalSuccess: { damageMultiplier: 0, conditions: [] },
      success: { damageMultiplier: 0.5, conditions: [] },
      failure: { damageMultiplier: 1, conditions: [] },
      criticalFailure: { damageMultiplier: 1.5, conditions: [{ name: 'Drained', value: 1 }] },
    },
  }],
  recallKnowledgeDC: 36,
  recallKnowledgeSkills: ['religion', 'occultism'],
  tactics: 'caster_support',
  tokenColor: '#312E81',
};

/** No published AC or saves: it is an unattended object. */
const SOUL_CANNON: Hazard = {
  ...OBJECT,
  traits: ['magical', 'construct', 'mindless'],
  size: 'Large',
  level: 15, maxHp: 150, ac: 10, speedFt: 0,
  perception: -5, saves: { fortitude: 0, reflex: 0, will: 0 },
  immunities: OBJECT_IMMUNITIES,
  // Hardness 20.
  resistances: [{ type: 'all-damage', value: 20 }],
  weapons: [],
  abilities: [],
  recallKnowledgeDC: 34,
  recallKnowledgeSkills: ['arcana', 'crafting'],
  tactics: 'caster_support',
  tokenColor: '#4D7C0F',
};

const HAZARDS = { autoTurret: AUTO_TURRET, entropyChoir: ENTROPY_CHOIR, soulCannon: SOUL_CANNON };

export function book5Hazard(kind: keyof typeof HAZARDS, id: string, name: string, spawnX: number, spawnY: number): EnemyStatblock {
  return { ...structuredClone(HAZARDS[kind]), id, name, spawnX, spawnY };
}
