import { ProficiencyRank, WeaponGroup } from '../types/pf2e';
import { classSourceFacts } from './characterSourceFacts';
import {isAdditionalClass} from '../data/characterBuilder/additionalClasses';
import {sourceClassRankFloor,sourceNoncasterProfile,sourceClassProfile} from './sourceClassProgression';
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

/** Published class HP, with a conservative legacy fallback for unknown classes. */
export function getClassHpPerLevel(className: string): number {
  return classSourceFacts(className)?.hp ?? 8;
}

// Reviewed direct class-feature rank increases (pinned archive, issue #127).
// Move the existing first bump rather than introduce a second expert increase.
// The builder and Pathbuilder reslicer consume the same profile. Later bumps
// retain existing behavior pending a separate higher-level source review.
const reviewedEarlyRanks: Readonly<Record<string, Partial<Record<
  'fortBumpLevels' | 'refBumpLevels' | 'willBumpLevels' | 'perceptionBumpLevels', number
>>>> = {
  bard: { refBumpLevels: 3 }, // UKinY: Reflex Expertise
  druid: { fortBumpLevels: 3, perceptionBumpLevels: 3 }, // ZdbqS, XOa0H
  sorcerer: { fortBumpLevels: 5 }, // tr1s2: Magical Fortitude
  summoner: { perceptionBumpLevels: 3 }, // 4mev6: Shared Vigilance (summoner's own rank)
  magus: { refBumpLevels: 5 }, // yKZAU: Reflex Expertise
  swashbuckler: { fortBumpLevels: 3 }, // t8VSZ: Fortitude Expertise
  witch: { fortBumpLevels: 5 }, // vkt9a: Magical Fortitude
  oracle: { refBumpLevels: 13, willBumpLevels: 7 }, // Premonition Reflexes (13), Mysterious Resolve (7)
};

export function getClassProgressionProfile(className: string, subclass?: string): ClassProgressionProfile {
  const profile = getBaseClassProgressionProfile(className, subclass);
  const review = reviewedEarlyRanks[className.trim().toLowerCase()];
  if (!review) return profile;
  for (const key of Object.keys(review) as Array<keyof typeof review>) {
    const level = review[key];
    if (level !== undefined) profile[key] = [level, ...profile[key].slice(1)];
  }
  return profile;
}

function getBaseClassProgressionProfile(className: string, subclass?: string): ClassProgressionProfile {
  const lower = className.trim().toLowerCase();
  if (isAdditionalClass(className)) {
    const sourced=sourceClassProfile(className);
    if(sourced)return sourced;
  }
  if (['animist','necromancer'].includes(lower)) {
    const profile=sourceClassProfile(className);
    if(profile)return profile;
  }
  if (lower === 'gunslinger'||lower === 'inventor') {
    const profile=sourceNoncasterProfile(className);
    if(profile)return profile;
  }
  if (lower === 'fighter') {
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
  if (lower === 'champion') {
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
  if (lower === 'barbarian') {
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
  if (lower === 'monk') {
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
  if (lower === 'ranger') {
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
  if (lower === 'rogue' || lower === 'investigator') {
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
  if (lower === 'thaumaturge') {
    return {
      weaponBumpLevels: [5, 13],
      armorBumpLevels: [11, 19],
      spellBumpLevels: [],
      fortBumpLevels: [15],
      refBumpLevels: [3],
      willBumpLevels: [7, 13],
      perceptionBumpLevels: [9],
      classDcBumpLevels: [9, 17],
      weaponSpecLevels: [7, 15],
      startProf: { weapon: 2, armor: 2, spell: 0, fort: 4, ref: 2, will: 4, perception: 4, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower === 'kineticist') {
    return {
      weaponBumpLevels: [11],
      armorBumpLevels: [13, 19],
      spellBumpLevels: [],
      fortBumpLevels: [7, 15],
      refBumpLevels: [11],
      willBumpLevels: [3],
      perceptionBumpLevels: [9],
      classDcBumpLevels: [7, 15, 19],
      weaponSpecLevels: [13],
      startProf: { weapon: 2, armor: 2, spell: 0, fort: 4, ref: 4, will: 2, perception: 2, classDc: 2 },
      isFullCaster: false,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  if (lower === 'swashbuckler' || lower === 'gunslinger' || lower === 'inventor') {
    const isGunslinger = lower === 'gunslinger';
    // Starting saves and Perception per class (Player Core 2 / Guns & Gears).
    const T = 2 as ProficiencyRank;
    const E = 4 as ProficiencyRank;
    const saveStart = lower === 'inventor'
      ? { fort: E, ref: T, will: E, perception: T }
      : isGunslinger
      ? { fort: E, ref: E, will: T, perception: E }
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
  if (lower === 'alchemist') {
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
  if (lower === 'summoner' || lower === 'magus') {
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
  const noncaster=sourceNoncasterProfile(className);
  if(noncaster)return noncaster;
  if (lower === 'cleric') {
    const warpriest = subclass === 'Warpriest';
    return {
      weaponBumpLevels: warpriest ? [7] : [11],
      armorBumpLevels: [13],
      spellBumpLevels: warpriest ? [11, 19] : [7, 15, 19],
      fortBumpLevels: warpriest ? [15] : [3],
      refBumpLevels: [11],
      willBumpLevels: [9],
      perceptionBumpLevels: [5],
      classDcBumpLevels: [11],
      weaponSpecLevels: [13],
      startProf: {
        weapon: 2,
        armor: 2,
        spell: 2,
        fort: warpriest ? 4 : 2,
        ref: 2,
        will: 4,
        perception: 2,
        classDc: 2,
      },
      isFullCaster: true,
      isBoundedCaster: false,
      extraSlotsPerRank: 0,
      skillIncreaseEveryLevel: false,
    };
  }
  // Full Casters (Wizard, Druid, Bard, Sorcerer, Witch, Psychic, Oracle, Animist)
  const isThreeSlotCaster = lower === 'sorcerer' || lower === 'wizard';
  const isBard = lower === 'bard';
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

/** Pinned Secrets of Magic bounded class pool, excluding separately acquired
 * restricted slots. Do not use the newer Impossible Magic progression until
 * the class source revision changes and its acquisition model is reviewed. */
export function pinnedBoundedSlotCapacity(level:number):Record<number,number>{
 if(!Number.isInteger(level)||level<1||level>20)return {};
 if(level===1)return {1:1};
 if(level===2)return {1:2};
 if(level===3)return {1:2,2:1};
 const top=Math.min(9,Math.ceil(level/2));
 return {[top-1]:2,[top]:2};
}

/**
 * Standard PF2e Remastered spell slots per day for a specific spell rank at `level`.
 */
export function getStandardSlotsForRankAtLevel(
  level: number,
  rank: number,
  profile: ClassProgressionProfile
): number {
  if ((!profile.isFullCaster&&!profile.isBoundedCaster)||rank <= 0 || rank > 10) return 0;
  if(profile.isBoundedCaster)return pinnedBoundedSlotCapacity(level)[rank]??0;
  const maxRank = Math.min(10, Math.ceil(level / 2));
  if (rank > maxRank) return 0;
  if (rank === 10) return level >= 19 ? 1 : 0;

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
  if (className.trim().toLowerCase()==='rogue') {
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
/** Pinned Cleric base ranks and first/second/third doctrine floors, levels 1–8.
 * Accept only an actual native builder option. This is not imported-choice
 * reconstruction and does not account for independent deity/feat grants.
 * Native rank encoding is twice the Foundry 0–4 rank. */
export function getReviewedEarlyClericRanks(className:string,level:number,subclass?:string) {
  if(className !== 'Cleric' || !Number.isSafeInteger(level) || level < 1 || level > 8) return undefined;
  const warpriest = subclass === 'Warpriest';
  const cloistered = subclass === 'Cloistered Cleric';
  return {
    fortitude: (warpriest || (cloistered && level >= 3) ? 4 : 2) as ProficiencyRank,
    armor: {unarmored:2,light:warpriest?2:0,medium:warpriest?2:0,heavy:0} as Record<'unarmored'|'light'|'medium'|'heavy',ProficiencyRank>,
    martial: (warpriest ? (level >= 7 ? 4 : level >= 3 ? 2 : 0) : 0) as ProficiencyRank,
    spell: (cloistered && level >= 7 ? 4 : 2) as ProficiencyRank,
  };
}
export type WeaponProficiencyCategory = 'simple' | 'martial' | 'advanced' | 'unarmed';
// This gate denotes reviewed progression coverage, not weapon eligibility.
// Category eligibility and starting ranks come from the source class record.
const reviewedWeaponProgression = new Set(['alchemist','oracle','psychic','cleric','druid','monk','sorcerer','summoner','witch','wizard','kineticist','barbarian','bard','champion','investigator','magus','ranger','rogue','swashbuckler','thaumaturge']);
export const FIGHTER_WEAPON_GROUPS: readonly WeaponGroup[] = ['sword','axe','hammer','flail','knife','bow','spear','polearm','pick','brawling','club','firearm','sling','crossbow','dart','shield','bomb'];
export function isFighterWeaponGroup(value: unknown): value is WeaponGroup {
  return typeof value === 'string' && FIGHTER_WEAPON_GROUPS.some(group => group === value);
}
export function getClassWeaponRank(
  className: string, level: number, category: WeaponProficiencyCategory,
  group: WeaponGroup, selectedGroup?: WeaponGroup, subclass?: string
): ProficiencyRank {
  const name = className.trim().toLowerCase();
  const source=classSourceFacts(name);
  const startingRank=clampProfRank(2*(source?.attacks[category]??0));
  // Pinned Gunslinger class MartialProficiency rules, Weapon Mastery
  // (9nRT8aq05Fy2D3i3), Gunslinging Legend (ULOAZWZEokbJC6Rq).
  if (name === 'gunslinger' && source) {
    const mastery = source.grants.some(g => g.acquisition?.sourceId === 'class-features:9nRT8aq05Fy2D3i3' && g.level <= level);
    const legend = source.grants.some(g => g.acquisition?.sourceId === 'class-features:ULOAZWZEokbJC6Rq' && g.level <= level);
    const specialized = ['firearm','crossbow'].includes(group) && category !== 'unarmed';
    if (specialized) return clampProfRank((category === 'advanced' ? 2 : 4) + (legend ? 4 : mastery ? 2 : 0));
    return startingRank === 0 ? 0 : clampProfRank(startingRank + (legend ? 4 : mastery ? 2 : 0));
  }
  if (name === 'fighter' && source) {
    const selected = isFighterWeaponGroup(selectedGroup) && selectedGroup === group;
    // Weapon Mastery (5), Weapon Legend (13), Versatile Legend (19).
    return clampProfRank(startingRank + (level >= 19 ? 4 : (level >= 13 ? 2 : 0) + (selected && level >= 5 ? 2 : 0)));
  }
  if (reviewedWeaponProgression.has(name) && source) {
    if(category==='advanced'&&startingRank===0)return 0;
    const doctrine = getReviewedEarlyClericRanks(className,level,subclass);
    if (category === 'martial' && doctrine) return doctrine.martial;
    if (name === 'cleric' && subclass === 'Warpriest' && level >= 7) return 4;
    if (startingRank===0) return 0;
    // The summoner's level-five upgrade is eidolon-only. Kinetic Expertise
    // is likewise not a weapon upgrade. Both have weapon expertise at 11.
    const bumps = name === 'summoner' || name === 'kineticist' ? [11] : getClassProgressionProfile(name, subclass).weaponBumpLevels;
    return computeProfAtLevel(startingRank, bumps, level);
  }
  // Known new classes have direct source category ranks rather than a caster fallback.
  if(source&&isAdditionalClass(className)){
    const rank=sourceClassRankFloor(className,level,subclass)?.[category]??0;
    // Pinned class MartialProficiency rules include firearms AND crossbows;
    // at level 5 Weapon Mastery raises simple/martial to master, advanced to expert.
    if(name==='gunslinger'&&(group==='firearm'||group==='crossbow')){
      if(category==='advanced')return clampProfRank(level>=19?6:level>=13?6:level>=5?4:2);
      if(category==='simple'||category==='martial')return clampProfRank(level>=19?8:level>=13?8:level>=5?6:4);
    }
    return clampProfRank(rank);
  }
  return 0;
}

/** Read-only class training reference for the currently reviewed low-level
 * range. Does not include ancestry familiarity, archetype, deity or item grants. */
export function getReviewedClassWeaponTraining(className:string,level:number,selectedGroup?:WeaponGroup,subclass?:string) {
  const name=className.trim().toLowerCase();
  if(!Number.isSafeInteger(level)||level<1||level>5||!classSourceFacts(name)||
    (name!=='fighter'&&!reviewedWeaponProgression.has(name)))return undefined;
  if(name==='cleric'&&subclass!=='Warpriest'&&subclass!=='Cloistered Cleric')return undefined;
  const categories=['unarmed','simple','martial','advanced'] as const;
  const baseline=categories.map(category=>({category,rank:getClassWeaponRank(className,level,category,'brawling',undefined,subclass)}));
  const mastery=name==='fighter'&&level>=5&&isFighterWeaponGroup(selectedGroup)
    ? baseline.filter(row=>row.category!=='unarmed'||selectedGroup==='brawling')
      .map(row=>({...row,rank:getClassWeaponRank(className,level,row.category,selectedGroup,selectedGroup,subclass)}))
      .filter(row=>row.rank!==baseline.find(base=>base.category===row.category)?.rank)
    : [];
  return {baseline,mastery,group:mastery.length?selectedGroup:undefined};
}
