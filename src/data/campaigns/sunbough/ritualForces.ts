import type { CombatObjective, EnemyAbility, EnemyStatblock, WeaponAttack } from '../../../types/pf2e';

/**
 * The hive's last forces: the creatures that assault the Sun-Circle.
 * They are absent from the pinned bestiary, so their numbers are authored here
 * from the published OGL stat blocks (Foundry `strength-of-thousands-bestiary`).
 * Abilities of type `manual` are not played by the engine yet.
 */
type Placement = Pick<EnemyStatblock, 'id' | 'name' | 'spawnX' | 'spawnY'>;
type Creature = Omit<EnemyStatblock, keyof Placement>;

const notPlayed = (name: string, actions: EnemyAbility['actions'], description: string): EnemyAbility =>
  ({ name, actions, description, type: 'manual' });
const melee: Pick<WeaponAttack, 'propertyRunes' | 'isRanged' | 'reload' | 'loaded'> = { propertyRunes: [], isRanged: false, reload: 0, loaded: true };

const WEREANT: Pick<Creature, 'traits' | 'vision' | 'size' | 'languages' | 'recallKnowledgeSkills' | 'intelligenceMod' | 'sentience' | 'tokenColor'> = {
  traits: ['human', 'humanoid', 'werecreature', 'beast'],
  vision: 'darkvision',
  size: 'Medium',
  languages: ['common'],
  recallKnowledgeSkills: ['nature', 'society'],
  intelligenceMod: 0,
  sentience: 'sapient',
  tokenColor: '#7F1D1D',
};
const GNAWING_RETORT = notPlayed('Gnawing Retort', 'reaction',
  'When an adjacent creature critically misses it with a melee Strike, the wereant answers with a mandibles Strike.');

const DISCIPLE: Creature = {
  ...WEREANT,
  level: 16, maxHp: 305, ac: 39, speedFt: 40, alternateSpeeds: [{ type: 'fly', value: 60 }],
  perception: 28, saves: { fortitude: 28, reflex: 30, will: 25 },
  skills: { acrobatics: 31, athletics: 28, stealth: 29, survival: 28 },
  attributes: { str: 6, dex: 9, con: 5, int: 0, wis: 6, cha: 4 },
  weaknesses: [{ type: 'silver', value: 15 }],
  weapons: [
    { ...melee, id: 'carapace-fist', name: 'Carapace Fist', group: 'brawling', attackBonus: 32, damageDice: 3, damageDie: 8, damageBonus: 14, damageType: 'bludgeoning', reachFt: 5, traits: ['agile', 'finesse', 'unarmed'] },
    { ...melee, id: 'mandibles', name: 'Mandibles', group: 'brawling', attackBonus: 29, damageDice: 3, damageDie: 10, damageBonus: 14, damageType: 'slashing', reachFt: 5, traits: ['unarmed'] },
  ],
  abilities: [
    notPlayed('Staggering Blow', 'free', 'A creature damaged by the carapace fist makes a DC 35 Fortitude save or is Stunned 1 (Stunned 2 on a critical failure).'),
    notPlayed('Flying Leap', 2, 'Once per round, it Flies and Strikes two different targets along the way, with 2d6 extra precision damage against a target below it.'),
    GNAWING_RETORT,
  ],
  recallKnowledgeDC: 40,
  tactics: 'melee_flanker',
};

const POISONER: Creature = {
  ...WEREANT,
  level: 17, maxHp: 350, ac: 40, speedFt: 40,
  perception: 29, saves: { fortitude: 27, reflex: 32, will: 29 },
  skills: { acrobatics: 33, athletics: 30, intimidation: 30, society: 25, stealth: 32, survival: 30, thievery: 30 },
  attributes: { str: 6, dex: 9, con: 3, int: 0, wis: 6, cha: 5 },
  weaknesses: [{ type: 'silver', value: 15 }],
  weapons: [
    { ...melee, id: 'kukri', name: 'Envenomed Kukri', group: 'knife', attackBonus: 33, damageDice: 3, damageDie: 6, damageBonus: 12, damageType: 'slashing', damageComponents: [{ formula: '3d6+12', type: 'slashing' }, { formula: '2d6', type: 'poison', category: 'persistent' }], reachFt: 5, traits: ['agile', 'finesse', 'magical', 'trip'] },
    { ...melee, id: 'mandibles', name: 'Mandibles', group: 'brawling', attackBonus: 31, damageDice: 3, damageDie: 10, damageBonus: 12, damageType: 'slashing', damageComponents: [{ formula: '3d10+12', type: 'slashing' }, { formula: '2d6', type: 'poison', category: 'persistent' }], reachFt: 5, traits: ['unarmed'] },
  ],
  abilities: [
    notPlayed('Poisonous Flurry', 2, 'It makes two kukri Strikes and a mandibles Strike in any order.'),
    notPlayed('Vitriolic Strikes', 'free', 'After its critical hit with a melee Strike, the target cannot recover from persistent poison damage for 1 round.'),
    GNAWING_RETORT,
  ],
  recallKnowledgeDC: 41,
  tactics: 'melee_flanker',
};

const SENTINEL: Creature = {
  ...WEREANT,
  level: 19, maxHp: 400, ac: 43, speedFt: 40,
  perception: 32, saves: { fortitude: 35, reflex: 29, will: 32 },
  skills: { athletics: 37, intimidation: 33, society: 27 },
  attributes: { str: 10, dex: 5, con: 5, int: 0, wis: 5, cha: 6 },
  weaknesses: [{ type: 'silver', value: 20 }],
  weapons: [
    { ...melee, id: 'khopesh', name: 'Khopesh', group: 'sword', attackBonus: 38, damageDice: 3, damageDie: 8, damageBonus: 20, damageType: 'slashing', reachFt: 5, traits: ['magical', 'trip'] },
    { ...melee, id: 'mandibles', name: 'Mandibles', group: 'brawling', attackBonus: 36, damageDice: 3, damageDie: 10, damageBonus: 20, damageType: 'slashing', reachFt: 5, traits: ['unarmed'] },
  ],
  abilities: [
    notPlayed('Retributive Strike', 'reaction', 'When an enemy damages its ally and both are within 15 feet, the ally gains resistance 20 against that damage, and the sentinel Strikes the enemy if it is in reach.'),
    notPlayed("Sentinel's Focus", 1, 'It plants its feet: +2 circumstance bonus against Shove and Trip, and 2d8 extra mental damage on melee Strikes, until it leaves its square other than by Hasty Reposition.'),
    notPlayed('Hasty Reposition', 1, 'Once per round, it Steps up to 15 feet.'),
    notPlayed('Sturdy Shield', 1, 'Raises a major sturdy shield (+2 AC, Hardness 17, 136 HP) and can Shield Block with it.'),
    GNAWING_RETORT,
  ],
  recallKnowledgeDC: 44,
  tactics: 'brute',
};

const APOCALYPSE_ANT_SWARM: Creature = {
  traits: ['animal', 'swarm'],
  vision: 'darkvision',
  size: 'Gargantuan',
  languages: [],
  level: 18, maxHp: 260, ac: 41, speedFt: 30, alternateSpeeds: [{ type: 'fly', value: 30 }],
  perception: 30, saves: { fortitude: 31, reflex: 33, will: 27 },
  skills: { athletics: 27 },
  attributes: { str: -1, dex: 9, con: 7, int: -5, wis: 6, cha: -4 },
  intelligenceMod: -5,
  sentience: 'mindless',
  immunities: ['precision', 'swarm-mind'],
  weaknesses: [{ type: 'area-damage', value: 20 }, { type: 'splash-damage', value: 20 }],
  resistances: [{ type: 'bludgeoning', value: 10 }, { type: 'piercing', value: 20 }, { type: 'slashing', value: 20 }],
  weapons: [],
  abilities: [
    {
      name: 'Swarming Bites',
      actions: 1,
      description: 'Each enemy in its space takes 7d8 piercing damage (DC 39 basic Fortitude). On a failure the creature is Clumsy 1 for 1 round, or 1 minute on a critical failure.',
      type: 'aoe', areaShape: 'emanation', rangeFt: 5, areaRadiusFt: 5, sharesSpace: true,
      saveType: 'fortitude', dc: 39, damageFormula: '7d8', damageType: 'piercing',
      saveOutcomes: {
        criticalSuccess: { damageMultiplier: 0, conditions: [] },
        success: { damageMultiplier: 0.5, conditions: [] },
        failure: { damageMultiplier: 1, conditions: [{ name: 'Clumsy', value: 1, durationRounds: 1 }] },
        criticalFailure: { damageMultiplier: 2, conditions: [{ name: 'Clumsy', value: 1, durationRounds: 10 }] },
      },
    },
    notPlayed('Cling', 'reaction', 'When a creature leaves its space, the swarm loses 2d8 HP and the creature takes 7d8 persistent piercing damage. Any area damage to the creature ends it.'),
    notPlayed('Distracting Bites', 'free', 'A creature that failed against Swarming Bites needs a DC 5 flat check for each concentrate or manipulate action while it is Clumsy from them.'),
    notPlayed('Inexorable', 'free', 'It recovers from Slowed and Stunned as its turn ends and ignores Speed penalties and difficult terrain.'),
  ],
  recallKnowledgeDC: 40,
  recallKnowledgeSkills: ['nature'],
  tactics: 'brute',
  tokenColor: '#3F2A14',
};

const IRONCLAD_ANNIHILATOR: Creature = {
  traits: ['beast'],
  vision: 'darkvision',
  size: 'Gargantuan',
  languages: [],
  level: 21, maxHp: 400, ac: 49, speedFt: 30, alternateSpeeds: [{ type: 'fly', value: 30 }],
  perception: 36, saves: { fortitude: 38, reflex: 32, will: 35 },
  skills: { acrobatics: 36, athletics: 42 },
  attributes: { str: 10, dex: 6, con: 10, int: -5, wis: 5, cha: -1 },
  intelligenceMod: -5,
  sentience: 'instinctive',
  weapons: [
    { ...melee, id: 'mandible', name: 'Mandible', group: 'brawling', attackBonus: 39, damageDice: 4, damageDie: 12, damageBonus: 20, damageType: 'piercing', reachFt: 20, traits: ['magical', 'unarmed'] },
    { ...melee, id: 'foot', name: 'Foot', group: 'brawling', attackBonus: 37, damageDice: 4, damageDie: 8, damageBonus: 20, damageType: 'bludgeoning', reachFt: 15, traits: ['magical', 'unarmed'] },
  ],
  abilities: [
    {
      name: 'Earthquake Stomp',
      actions: 1,
      frequency: { kind: 'scope', scope: 'round', limit: 1 },
      description: 'Once per round, every creature within 30 feet makes a DC 44 Fortitude save or falls Prone and is Stunned 1 (Stunned for 1 round on a critical failure).',
      type: 'aoe', areaShape: 'emanation', rangeFt: 30, areaRadiusFt: 30,
      saveType: 'fortitude', dc: 44,
      saveOutcomes: {
        criticalSuccess: { damageMultiplier: 0, conditions: [] },
        success: { damageMultiplier: 0, conditions: [] },
        failure: { damageMultiplier: 0, conditions: [{ name: 'Prone' }, { name: 'Stunned', value: 1 }] },
        criticalFailure: { damageMultiplier: 0, conditions: [{ name: 'Prone' }, { name: 'Stunned', durationRounds: 1, expiresOn: 'caster', expiresAt: 'start' }] },
      },
    },
    notPlayed('Improved Grab', 'free', 'A creature hit by its mandible is Grabbed; it can then Constrict for 4d6+20 bludgeoning damage (DC 44 basic Fortitude).'),
    notPlayed('Oviposit', 2, 'It pierces a Grabbed creature for 4d6+20 bludgeoning damage (DC 44 basic Fortitude) and leaves an egg and 4d6 persistent bleed damage on a failure.'),
    notPlayed('Trample', 3, 'It moves over Huge or smaller creatures for its foot damage (DC 44 basic Reflex).'),
    notPlayed('Carapace Deflection', 'reaction', '+2 circumstance bonus to AC against one attack it can see; if the attack misses, it can Step.'),
  ],
  recallKnowledgeDC: 47,
  recallKnowledgeSkills: ['nature', 'arcana'],
  tactics: 'brute',
  tokenColor: '#1F2937',
};

const RITUAL_FORCES = {
  disciple: DISCIPLE,
  poisoner: POISONER,
  sentinel: SENTINEL,
  swarm: APOCALYPSE_ANT_SWARM,
  annihilator: IRONCLAD_ANNIHILATOR,
};

export function ritualForce(kind: keyof typeof RITUAL_FORCES, id: string, name: string, spawnX: number, spawnY: number): EnemyStatblock {
  return { ...structuredClone(RITUAL_FORCES[kind]), id, name, spawnX, spawnY };
}

/** Somebody in the gazebo has to keep the ritual going every round. The first
 * round nobody does brings another swarm; every later one, an annihilator. */
export function sustainTheSunCircle(wave: number): CombatObjective {
  return {
    id: `sun-circle-ritual-w${wave}`,
    title: 'Sustain the ritual',
    description: 'From inside the Sun-Circle, one hero each round lends their learning: Arcana or Nature DC 35, or Occultism or Religion DC 40.',
    completionText: 'The Sun-Circle holds this round.',
    kind: 'sustain_rounds',
    x: 18, y: 12, rangeFt: 15,
    skills: ['arcana', 'nature', 'occultism', 'religion'],
    dc: 35,
    skillDcs: { occultism: 40, religion: 40 },
    traits: ['concentrate'],
    actions: 1,
    spriteId: 'mech_arcane_prism',
    reinforcements: [
      ritualForce('swarm', 'ritual-burrowing-swarm', 'Burrowing Ant Swarm', 17, 17),
      ritualForce('annihilator', 'ritual-annihilator', 'Ironclad Annihilator', 24, 16),
    ],
  };
}
