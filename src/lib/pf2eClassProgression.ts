import { ProficiencyRank, WeaponGroup } from '../types/pf2e';
export { getMaxWeaponPotencyAtLevel, getMaxStrikingDiceAtLevel, getMaxArmorPotencyAtLevel, getMaxResilientBonusAtLevel, PF2E_EXPECTED_WEALTH_GP, getExpectedWealthGp, estimatePathbuilderGearValueGp } from './rules/progression/gearEconomics';

/** Monk Powerful Fist, progression edge iqbky, class-features:SB8UJ8rZmvbcBweJ.
 * Applies to a constructed baseline fist, not other unarmed attacks or
 * explicit imported damage dice. */
export function getClassFistDie(className:string):4|6{
  return className.trim().toLowerCase()==='monk'?6:4;
}

export interface ClassProgressionProfile {
  weaponBumpLevels: number[];
  armorBumpLevels: number[];
  spellBumpLevels: number[];
  fortBumpLevels: number[];
  refBumpLevels: number[];
  willBumpLevels: number[];
  perceptionBumpLevels: number[];
  classDcBumpLevels: number[];
  weaponSpecLevels: number[];
  startProf: {
    weapon: ProficiencyRank;
    armor: ProficiencyRank;
    spell: ProficiencyRank;
    fort: ProficiencyRank;
    ref: ProficiencyRank;
    will: ProficiencyRank;
    perception: ProficiencyRank;
    classDc: ProficiencyRank;
  };
  isFullCaster: boolean;
  isBoundedCaster: boolean;
  extraSlotsPerRank: number;
  skillIncreaseEveryLevel: boolean;
}

export function getClassHpPerLevel(className: string): number {
  const lower = className.toLowerCase();
  if (lower.includes('barbarian') || lower.includes('guardian')) return 12;
  if (
    lower.includes('fighter') ||
    lower.includes('champion') ||
    lower.includes('ranger') ||
    lower.includes('monk') ||
    lower.includes('swashbuckler') ||
    lower.includes('summoner') ||
    lower.includes('exemplar')
  ) {
    return 10;
  }
  if (
    lower.includes('wizard') ||
    lower.includes('sorcerer') ||
    lower.includes('witch') ||
    lower.includes('psychic')
  ) {
    return 6;
  }
  return 8;
}

// Reviewed direct class-feature rank increases (pinned archive, issue #127).
// Move the existing first bump rather than introduce a second expert increase.
// The builder and Pathbuilder reslicer consume the same profile. Later bumps
// retain existing behavior pending a separate higher-level source review.
const reviewedEarlyRanks: Readonly<Record<string, Partial<Record<
  'fortBumpLevels' | 'refBumpLevels' | 'willBumpLevels' | 'perceptionBumpLevels', number
>>>> = {
  cleric: { perceptionBumpLevels: 5 }, // BhM5T: Perception Expertise
  bard: { refBumpLevels: 3 }, // UKinY: Reflex Expertise
  druid: { fortBumpLevels: 3, perceptionBumpLevels: 3 }, // ZdbqS, XOa0H
  sorcerer: { fortBumpLevels: 5 }, // tr1s2: Magical Fortitude
  summoner: { perceptionBumpLevels: 3 }, // 4mev6: Shared Vigilance (summoner's own rank)
  magus: { refBumpLevels: 5 }, // yKZAU: Reflex Expertise
  swashbuckler: { fortBumpLevels: 3 }, // t8VSZ: Fortitude Expertise
  thaumaturge: { refBumpLevels: 3 }, // o1UCf: Reflex Expertise
  witch: { fortBumpLevels: 5 }, // vkt9a: Magical Fortitude
  kineticist: { willBumpLevels: 3 }, // lS1AZ: Will Expertise
};

export function getClassProgressionProfile(className: string): ClassProgressionProfile {
  const profile = getBaseClassProgressionProfile(className);
  const review = reviewedEarlyRanks[className.trim().toLowerCase()];
  if (!review) return profile;
  for (const key of Object.keys(review) as Array<keyof typeof review>) {
    const level = review[key];
    if (level !== undefined) profile[key] = [level, ...profile[key].slice(1)];
  }
  return profile;
}

function getBaseClassProgressionProfile(className: string): ClassProgressionProfile {
  const lower = className.toLowerCase();
  if (lower.includes('fighter')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [11, 17],
      spellBumpLevels: [],
      fortBumpLevels: [9],
      refBumpLevels: [15],
      willBumpLevels: [3],
      perceptionBumpLevels: [7],
      classDcBumpLevels: [11, 19],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 4, armor: 2, spell: 0, fort: 4, ref: 4, will: 2, perception: 4, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('champion')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [7, 13, 17],
      spellBumpLevels: [9, 17],
      fortBumpLevels: [9],
      refBumpLevels: [9],
      willBumpLevels: [11],
      perceptionBumpLevels: [11],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 2, spell: 2, fort: 4, ref: 2, will: 4, perception: 2, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('barbarian')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [13, 19],
      spellBumpLevels: [],
      fortBumpLevels: [7, 13],
      refBumpLevels: [9],
      willBumpLevels: [15],
      perceptionBumpLevels: [17],
      classDcBumpLevels: [11, 19],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 2, spell: 0, fort: 4, ref: 2, will: 4, perception: 4, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('monk')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [13, 17],
      spellBumpLevels: [9, 17],
      fortBumpLevels: [7, 15],
      refBumpLevels: [11],
      willBumpLevels: [11],
      perceptionBumpLevels: [5],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 4, spell: 2, fort: 4, ref: 4, will: 4, perception: 2, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('ranger')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [11, 19],
      spellBumpLevels: [],
      fortBumpLevels: [11],
      refBumpLevels: [7, 15],
      willBumpLevels: [3],
      perceptionBumpLevels: [7, 15],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 2, spell: 0, fort: 4, ref: 4, will: 2, perception: 4, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('rogue') || lower.includes('investigator')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [13, 19],
      spellBumpLevels: [],
      fortBumpLevels: [9],
      refBumpLevels: [7, 13],
      willBumpLevels: [17],
      perceptionBumpLevels: [7, 13],
      classDcBumpLevels: [11, 19],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 2, spell: 0, fort: 2, ref: 4, will: 4, perception: 4, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: true,
    };
  }
  if (lower.includes('swashbuckler') || lower.includes('gunslinger') || lower.includes('thaumaturge') || lower.includes('inventor') || lower.includes('kineticist')) {
    const isGunslinger = lower.includes('gunslinger');
    // Starting saves and Perception per class (Player Core 2 / Guns & Gears / Dark Archive / Rage of Elements).
    const T = 2 as ProficiencyRank;
    const E = 4 as ProficiencyRank;
    const saveStart = lower.includes('kineticist')
      ? { fort: E, ref: E, will: T, perception: T }
      : lower.includes('inventor')
      ? { fort: E, ref: T, will: E, perception: T }
      : isGunslinger
      ? { fort: E, ref: E, will: T, perception: E }
      : lower.includes('thaumaturge')
      ? { fort: E, ref: T, will: E, perception: E }
      : { fort: T, ref: E, will: E, perception: E }; // swashbuckler
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [13, 19],
      spellBumpLevels: [],
      fortBumpLevels: [9],
      refBumpLevels: [7, 15],
      willBumpLevels: [11],
      perceptionBumpLevels: [7, 15],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: isGunslinger ? 4 : 2, armor: 2, spell: 0, ...saveStart, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('alchemist')) {
    return {
      weaponBumpLevels: [7],
      armorBumpLevels: [13, 19],
      spellBumpLevels: [],
      fortBumpLevels: [11],
      refBumpLevels: [15],
      willBumpLevels: [7],
      perceptionBumpLevels: [9],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [13],
      startProf: { weapon: 2, armor: 2, spell: 0, fort: 4, ref: 4, will: 2, perception: 2, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower.includes('summoner') || lower.includes('magus')) {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [11, 17],
      spellBumpLevels: [9, 17],
      fortBumpLevels: [11],
      refBumpLevels: [9],
      willBumpLevels: [15],
      perceptionBumpLevels: [11],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 2, spell: 2, fort: 4, ref: 2, will: 4, perception: 2, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: true,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  // Full Casters (Wizard, Cleric, Druid, Bard, Sorcerer, Witch, Psychic, Oracle, Animist)
  const isThreeSlotCaster = lower.includes('sorcerer') || lower.includes('wizard');
  const isBard = lower.includes('bard');
  return {
    weaponBumpLevels: [11],
    armorBumpLevels: [13],
    spellBumpLevels: [7, 15, 19],
    fortBumpLevels: [9],
    refBumpLevels: [5],
    willBumpLevels: [17],
    perceptionBumpLevels: [11],
    classDcBumpLevels: [11],
    weaponSpecLevels: [13],
    startProf: {
      weapon: 2,
      armor: 2,
      spell: 2,
      fort: 2,
      ref: 2,
      will: 4,
      perception: isBard ? 4 : 2,
      classDc: 2,
    },
    isFullCaster: true,
    isBoundedCaster: false,
    extraSlotsPerRank: lower === 'psychic' ? -1 : isThreeSlotCaster ? 1 : 0,
    skillIncreaseEveryLevel: false,
  };
}

export function clampProfRank(val: number): ProficiencyRank {
  if (val >= 8) return 8;
  if (val >= 6) return 6;
  if (val >= 4) return 4;
  if (val >= 2) return 2;
  return 0;
}

/**
 * Computes the expected PF2e proficiency rank for a stat at `targetLevel`,
 * capped so it never exceeds the final proficiency present on an imported build.
 */
export function computeProfAtLevel(
  startRank: ProficiencyRank,
  bumpLevels: number[],
  targetLevel: number,
  finalRankCap?: ProficiencyRank
): ProficiencyRank {
  if (finalRankCap === 0) return 0;
  let rank = startRank;
  for (const lvl of bumpLevels) {
    if (targetLevel >= lvl) rank = clampProfRank(rank + 2);
  }
  if (finalRankCap !== undefined && rank > finalRankCap) {
    return finalRankCap;
  }
  return rank;
}

export function getMaxSkillRankAtLevel(level: number, className: string): ProficiencyRank {
  if (level >= 15) return 8;
  if (level >= 7) return 6;
  const profile = getClassProgressionProfile(className);
  if (level >= 3 || (level >= 2 && profile.skillIncreaseEveryLevel)) return 4;
  return 2;
}

export function getSkillIncreaseBudgetAtLevel(level: number, className: string): number {
  const profile = getClassProgressionProfile(className);
  if (profile.skillIncreaseEveryLevel) {
    return Math.max(0, level - 1);
  }
  // Standard PF2e classes gain skill increases at odd levels starting at Level 3
  return level < 3 ? 0 : Math.floor((level - 1) / 2);
}


export function getWeaponSpecializationBonus(
  className: string,
  level: number,
  weaponProfRank: ProficiencyRank
): number {
  if (weaponProfRank < 4) return 0;
  const profile = getClassProgressionProfile(className);
  const specLvl = profile.weaponSpecLevels[0] ?? 99;
  const greaterSpecLvl = profile.weaponSpecLevels[1] ?? 99;
  if (level < specLvl) return 0;
  const base = weaponProfRank >= 8 ? 4 : weaponProfRank >= 6 ? 3 : 2;
  return level >= greaterSpecLvl ? base * 2 : base;
}

/**
 * Standard PF2e Remastered spell slots per day for a specific spell rank at `level`.
 */
export function getStandardSlotsForRankAtLevel(
  level: number,
  rank: number,
  profile: ClassProgressionProfile
): number {
  if (rank <= 0 || rank > 10) return 0;
  const maxRank = Math.min(10, Math.ceil(level / 2));
  if (rank > maxRank) return 0;
  if (rank === 10) return level >= 19 ? 1 : 0;

  if (profile.isBoundedCaster) {
    // Bounded casters (Summoner, Magus) keep only their top 2 ranks (2 slots each, or 1 at L1)
    const minRank = Math.max(1, maxRank - 1);
    if (rank < minRank) return 0;
    if (level === 1 && rank === 1) return 1;
    if (level === 3 && rank === 1) return 1;
    return 2;
  }

  // Full caster standard slots: 2 slots when rank first unlocks (odd level), 3 slots one level later (even level)
  const unlockLevel = rank * 2 - 1;
  const baseSlots = level >= unlockLevel + 1 ? 3 : 2;
  return baseSlots + profile.extraSlotsPerRank;
}



/**
 * Sneak attack from the Rogue class or the Rogue archetype's Sneak Attacker feat.
 * Rogue: 1d6, 2d6 at 5th, 3d6 at 11th, 4d6 at 17th.
 * Sneak Attacker (archetype): 1d4, becoming 1d6 at 6th level. It never gains extra dice.
 */
export function computeSneakAttack(
  className: string,
  featureNames: string[],
  level: number
): { dice: number; die: number } {
  if (className.toLowerCase().includes('rogue')) {
    return { dice: level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1, die: 6 };
  }
  const lower = featureNames.map((f) => f.trim().toLowerCase());
  if (lower.some((f) => f === 'sneak attacker' || f.startsWith('sneak attacker '))) {
    return { dice: 1, die: level >= 6 ? 6 : 4 };
  }
  if (lower.some((f) => f === 'sneak attack')) {
    return { dice: level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1, die: 6 };
  }
  return { dice: 0, die: 6 };
}

/**
 * Spell slots granted by an archetype's multiclass spellcasting feats
 * (Basic / Expert / Master Spellcasting benefits, GM Core / Player Core rules).
 * Basic: one slot of 1st rank at 4th level, 2nd at 6th, 3rd at 8th.
 * Expert (12th+): 4th rank at 12th, 5th at 14th, 6th at 16th.
 * Master (18th+): 7th rank at 18th, 8th at 20th.
 * Ranks are only granted when the matching spellcasting feat is present.
 */
export function getArchetypeSlotsForRankAtLevel(
  level: number,
  rank: number,
  tiers: { basic: boolean; expert: boolean; master: boolean }
): number {
  const unlocks: Array<[number, number, boolean]> = [
    [1, 4, tiers.basic],
    [2, 6, tiers.basic],
    [3, 8, tiers.basic],
    [4, 12, tiers.expert],
    [5, 14, tiers.expert],
    [6, 16, tiers.expert],
    [7, 18, tiers.master],
    [8, 20, tiers.master],
  ];
  const entry = unlocks.find(([r]) => r === rank);
  if (!entry) return 0;
  const [, unlockLevel, hasTier] = entry;
  return hasTier && level >= unlockLevel ? 1 : 0;
}

/** Number of free archetype feat slots a character has at a level (one per even level). */
export function getFreeArchetypeSlotCount(level: number): number {
  return Math.floor(Math.max(0, level) / 2);
}

// Exact starting category ranks from pinned remaster class records, plus
// reviewed low-level feature gates. Conditional item/deity/feat grants are
// not inferred from a weapon name or category.
/** Pinned Cleric base ranks and first/second doctrine floors, levels 1–5.
 * Accept only an actual native builder option. This is not imported-choice
 * reconstruction and does not account for independent deity/feat grants.
 * Native rank encoding is twice the Foundry 0–4 rank. */
export function getReviewedEarlyClericRanks(className:string,level:number,subclass?:string) {
  if(className !== 'Cleric' || !Number.isSafeInteger(level) || level < 1 || level > 5) return undefined;
  const warpriest = subclass === 'Warpriest';
  const cloistered = subclass === 'Cloistered Cleric';
  return {
    fortitude: (warpriest || (cloistered && level >= 3) ? 4 : 2) as ProficiencyRank,
    armor: {unarmored:2,light:warpriest?2:0,medium:warpriest?2:0,heavy:0} as Record<'unarmored'|'light'|'medium'|'heavy',ProficiencyRank>,
    martial: (warpriest && level >= 3 ? 2 : 0) as ProficiencyRank,
  };
}
export type WeaponProficiencyCategory = 'simple' | 'martial' | 'advanced' | 'unarmed';
const simpleOnly = new Set(['psychic','cleric','druid','monk','sorcerer','summoner','witch','wizard','kineticist']);
const martialClasses = new Set(['barbarian','bard','champion','investigator','magus','ranger','rogue','swashbuckler','thaumaturge']);
export const FIGHTER_WEAPON_GROUPS: readonly WeaponGroup[] = ['sword','axe','hammer','flail','knife','bow','spear','polearm','pick','brawling','club','firearm','sling','crossbow','dart','shield','bomb'];
export function isFighterWeaponGroup(value: unknown): value is WeaponGroup {
  return typeof value === 'string' && FIGHTER_WEAPON_GROUPS.some(group => group === value);
}
export function getClassWeaponRank(
  className: string, level: number, category: WeaponProficiencyCategory,
  group: WeaponGroup, selectedGroup?: WeaponGroup, subclass?: string
): ProficiencyRank {
  const name = className.trim().toLowerCase();
  if (name === 'fighter') {
    const advanced = category === 'advanced';
    const selected = isFighterWeaponGroup(selectedGroup) && selectedGroup === group;
    // Fighter Weapon Mastery (5) and Weapon Legend (13).
    return clampProfRank((advanced ? 2 : 4) + (level >= 13 ? 2 : 0) + (selected && level >= 5 ? 2 : 0));
  }
  if (simpleOnly.has(name) || martialClasses.has(name)) {
    if (category === 'advanced') return 0;
    const doctrine = getReviewedEarlyClericRanks(className,level,subclass);
    if (category === 'martial' && doctrine) return doctrine.martial;
    if (name === 'cleric' && subclass === 'Warpriest' && level >= 7) return 4;
    if (category === 'martial' && simpleOnly.has(name)) return 0;
    // The summoner's level-five upgrade is eidolon-only. Kinetic Expertise
    // is likewise not a weapon upgrade. Both have weapon expertise at 11.
    const bumps = name === 'summoner' || name === 'kineticist' ? [11] : getClassProgressionProfile(name).weaponBumpLevels;
    return computeProfAtLevel(2, bumps, level);
  }
  // No new claims about classes outside the current native builder roster.
  return 0;
}
