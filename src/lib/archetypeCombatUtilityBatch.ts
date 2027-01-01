import type { CharacterSheet, ImportedFeat, InventoryItemEntry, ProficiencyRank, SkillKey, WeaponAttack, WeaponGroup } from '../types/pf2e';
import { stanceAttacks, stancesFromFeat } from './earlyClassFeatures';
import {atRank} from './skillRank';
import { WEAPON_CATALOG } from '../data/characterBuilder/equipment';
import { isDniFeat } from './compendium/contentDni';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter, prereqClauseStatus } from './compendium/featFiltering';
import { ALL_SKILLS } from './pf2eRules';
import { classifyImportedFeat } from './pf2eCompendium';
import { listCompendiumFeats, lookupCompendiumFeat, normalizeRulesName, type CompendiumFeat as RulesCompendiumFeat } from './pf2eRulesCompendium';
import { classProficiencyFloor } from './characterSourceFacts';
import { getClassWeaponRank } from './pf2eClassProgression';
import { mundaneWeaponProfile } from './inventoryWeapon';
import { reprojectVerifiedArmorRanks } from './inventoryArmor';

export const ARMIGERS_PROTECTION_ID = 'feats:h1TgAE6YeoiJnmex';
export const WANDERING_CHEF_ID = 'feats:9dPz3x6uLCFEB3yK';
export const ALCHEMICAL_CRAFTING_ID = 'feats:is3Oz9wt11lNq62K';
export const MIND_SMITH_ID = 'feats:juikoiIA0Jy8PboY';
export const MENTAL_FORGE_ID = 'feats:yantkiDNmsT5ONZX';
export const SPELL_TRICKSTER_ID = 'feats:CbqaiI0TKsyDywDr';

const ARTILLERIST_ID = 'feats:txWKzKuJus7UBebX';
const CLAWDANCER_ID = 'feats:q2Njx3zvDg2IM2sJ';
const THLIPIT_CONTESTANT_ID = 'feats:LKHfdSmIg8ZNWDyc';
const WINGED_WARRIOR_ID = 'feats:c3JnbVKag8I19OA1';
const GEOMANCER_ID = 'feats:E8SDesgMD6Zbye2j';
const REANIMATOR_ID = 'feats:5Cm2TYHzoO2DbQNM';
const SNIPING_DUO_ID = 'feats:6PP57Aa5HmSr0qIZ';

const DIRECT_DEDICATION_IDS = new Set([
  ARTILLERIST_ID,
  CLAWDANCER_ID,
  THLIPIT_CONTESTANT_ID,
  WINGED_WARRIOR_ID,
  GEOMANCER_ID,
  REANIMATOR_ID,
  SNIPING_DUO_ID,
]);

const HELLKNIGHT_ARMOR_BY_NAME: Readonly<Record<string, { sourceId: string; bulk: number }>> = {
  'Hellknight Breastplate': { sourceId: 'equipment:LF7HSNnlGxLJyDZS', bulk: 2 },
  'Hellknight Half Plate': { sourceId: 'equipment:U6XqhSFUUowHnnkk', bulk: 3 },
  'Hellknight Plate': { sourceId: 'equipment:lCgXeV52eYYl5cUX', bulk: 4 },
};

const MIND_WEAPON_PROFILES: Readonly<Record<string, { die: number; hands: 1 | 2; traits: readonly string[]; reachFt: number }>> = {
  '1d4 agile finesse': { die: 4, hands: 1, traits: ['agile', 'finesse'], reachFt: 5 },
  '1d6 finesse': { die: 6, hands: 1, traits: ['finesse'], reachFt: 5 },
  '1d8': { die: 8, hands: 1, traits: [], reachFt: 5 },
  '1d10 reach': { die: 10, hands: 2, traits: ['reach'], reachFt: 10 },
};

const MIND_WEAPON_DAMAGE_GROUPS: Readonly<Record<'bludgeoning' | 'piercing' | 'slashing', WeaponGroup>> = {
  bludgeoning: 'club',
  piercing: 'spear',
  slashing: 'sword',
};

const MENTAL_FORGE_TRAITS = ['grapple', 'modular', 'nonlethal', 'shove', 'trip'] as const;

const SPELL_TRICKSTER_L4_NAMES = [
  'Agile Hand',
  'Barrier Shield',
  'Forceful Push',
  'Shining Arms',
  'Summon Ensemble',
  'Tracing Sigil',
  'Wild Lights',
] as const;

export function ownsCombatUtilityFeat(pc: Pick<CharacterSheet, 'feats'>, sourceId: string, name: string): boolean {
  const canon = canonicalFeatName(name);
  return pc.feats.some((f) => f.publishedFeatSourceId === sourceId || canonicalFeatName(f.name) === canon);
}

export function reviewedCombatUtilityDirectDedication(feat: RulesCompendiumFeat): boolean {
  return feat.l === 2 && !isDniFeat(feat.n, feat.sourceId) && !!feat.sourceId && DIRECT_DEDICATION_IDS.has(feat.sourceId);
}

export function isCombatUtilityBatchChoice(feat: RulesCompendiumFeat): boolean {
  if (!feat.sourceId || isDniFeat(feat.n, feat.sourceId)) return false;
  return (
    (feat.sourceId === ARMIGERS_PROTECTION_ID && feat.n === "Armiger's Protection") ||
    (feat.sourceId === WANDERING_CHEF_ID && feat.n === 'Wandering Chef Dedication') ||
    (feat.sourceId === MIND_SMITH_ID && feat.n === 'Mind Smith Dedication') ||
    (feat.sourceId === MENTAL_FORGE_ID && feat.n === 'Mental Forge') ||
    (feat.sourceId === SPELL_TRICKSTER_ID && feat.n === 'Spell Trickster Dedication')
  );
}

export function isArmigerHeavyQualified(pc: Pick<CharacterSheet, 'sheetDetails'>): boolean {
  const armor = pc.sheetDetails?.proficiencies?.armor;
  return (armor?.light ?? 0) >= 2 && (armor?.medium ?? 0) >= 2;
}

export function armigerArmorRank(pc: Pick<CharacterSheet, 'className' | 'level' | 'subclass'>): ProficiencyRank {
  const floor = classProficiencyFloor(pc.className, pc.level, pc.subclass);
  return Math.max(
    2,
    floor?.light ?? 0,
    floor?.medium ?? 0,
    floor?.heavy ?? 0,
    pc.level >= 13 && (floor?.unarmored ?? 0) >= 4 ? 4 : 0,
  ) as ProficiencyRank;
}

function spellTricksterEligibleFeats(pc: CharacterSheet): RulesCompendiumFeat[] {
  const ctx = contextFromCharacter(pc);
  // Check ability to cast spells + tradition skill for Spell Trickster Dedication first
  const dedFeat = lookupCompendiumFeat('Spell Trickster Dedication');
  if (!dedFeat || checkFeatEligibility(dedFeat, ctx, { slotLevel: pc.level }).status !== 'ok') return [];
  const owned = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  return SPELL_TRICKSTER_L4_NAMES.flatMap((name) => {
    const f = listCompendiumFeats((x) => x.n === name && x.l === 4 && x.t.includes('archetype'))[0];
    if (!f || !f.sourceId || owned.has(canonicalFeatName(f.n))) return [];
    const clauses = (f.pre ?? '')
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s && !/^spell trickster dedication$/i.test(s));
    const met = clauses.every((cl) => prereqClauseStatus(cl, ctx).met === true);
    return met ? [f] : [];
  });
}

function mindWeaponAttack(pc: CharacterSheet, profileKey: string, damageType: 'bludgeoning' | 'piercing' | 'slashing'): WeaponAttack | undefined {
  const profile = MIND_WEAPON_PROFILES[profileKey];
  if (!profile) return undefined;
  const group = MIND_WEAPON_DAMAGE_GROUPS[damageType];
  const base = WEAPON_CATALOG.find((w) => w.id === 'fist');
  if (!base) return undefined;
  const rank = getClassWeaponRank(pc.className, pc.level, 'martial', group, pc.fighterWeaponGroup, pc.subclass);
  const wpn = mundaneWeaponProfile(
    {
      ...base,
      id: 'mind-weapon',
      name: 'Mind Weapon',
      category: 'martial',
      group,
      hands: profile.hands,
      die: profile.die,
      damageType,
      isRanged: false,
      reachFt: profile.reachFt,
      reload: 0,
      traits: [...profile.traits],
    },
    'wpn-mind-weapon',
    pc.className,
    pc.level,
    pc.attributes,
    rank,
    false,
  );
  return {
    ...wpn,
    traits: [...profile.traits],
    handsRequired: profile.hands,
    attackHands: profile.hands,
    reachFt: profile.reachFt,
  };
}

/** Adds the attacks of any stance this feat grants to a character who gains it in play. */
export function withStanceAttacks(pc: CharacterSheet, feat: { n: string }): CharacterSheet {
  if (!stancesFromFeat(feat.n).length) return pc;
  const catalog = WEAPON_CATALOG.find((w) => w.id === 'fist');
  const fist = pc.weapons.find((w) => w.id === 'wpn-b-fist') ??
    (catalog && mundaneWeaponProfile(catalog, 'wpn-b-fist', pc.className, pc.level, pc.attributes, getClassWeaponRank(pc.className, pc.level, 'unarmed', 'brawling', pc.fighterWeaponGroup, pc.subclass), false));
  const added = fist ? stanceAttacks(pc.className, [{ name: feat.n }], fist, pc.attributes).filter((w) => !pc.weapons.some((o) => o.id === w.id)) : [];
  return added.length ? { ...pc, weapons: [...pc.weapons, ...added] } : pc;
}

function thlipitLashAttack(pc: CharacterSheet): WeaponAttack | undefined {
  const base = WEAPON_CATALOG.find((w) => w.id === 'fist');
  if (!base) return undefined;
  const rank = getClassWeaponRank(pc.className, pc.level, 'unarmed', 'flail', pc.fighterWeaponGroup, pc.subclass);
  const wpn = mundaneWeaponProfile(
    {
      ...base,
      id: 'thlipit-lash',
      name: 'Lash',
      category: 'unarmed',
      group: 'flail',
      hands: 1,
      die: 4,
      damageType: 'bludgeoning',
      isRanged: false,
      reachFt: 10,
      reload: 0,
      traits: ['grapple', 'reach', 'unarmed'],
    },
    'wpn-thlipit-lash',
    pc.className,
    pc.level,
    pc.attributes,
    rank,
    false,
  );
  return { ...wpn, reachFt: 10, handsRequired: 0, attackHands: 0, traits: ['grapple', 'reach', 'unarmed'] };
}

export function combatUtilityBatchOptions(pc: CharacterSheet, feat: RulesCompendiumFeat): string[] {
  if (!isCombatUtilityBatchChoice(feat) || pc.source !== 'builder' || pc.level < feat.l) return [];
  if (ownsCombatUtilityFeat(pc, feat.sourceId!, feat.n)) return [];

  if (feat.sourceId === ARMIGERS_PROTECTION_ID) {
    if (!ownsCombatUtilityFeat(pc, 'feats:qhs0mWbaLKsdckZX', 'Hellknight Dedication')) return [];
    return isArmigerHeavyQualified(pc) ? ['Hellknight Half Plate', 'Hellknight Plate'] : ['Hellknight Breastplate'];
  }

  if (feat.sourceId === WANDERING_CHEF_ID) {
    if ((pc.skills.crafting?.profRank ?? 0) === 0) return ['crafting'];
    return ALL_SKILLS.filter((s) => (pc.skills[s.key]?.profRank ?? 0) === 0)
      .map((s) => s.key)
      .sort((a, b) => a.localeCompare(b));
  }

  if (feat.sourceId === MIND_SMITH_ID) {
    const out: string[] = [];
    for (const profile of Object.keys(MIND_WEAPON_PROFILES)) {
      for (const dmg of Object.keys(MIND_WEAPON_DAMAGE_GROUPS)) {
        out.push(`${profile} | ${dmg}`);
      }
    }
    return out;
  }

  if (feat.sourceId === MENTAL_FORGE_ID) {
    if (!ownsCombatUtilityFeat(pc, MIND_SMITH_ID, 'Mind Smith Dedication')) return [];
    if (!pc.weapons.some((w) => w.id === 'wpn-mind-weapon' || w.name === 'Mind Weapon')) return [];
    const out: string[] = [];
    for (let i = 0; i < MENTAL_FORGE_TRAITS.length; i++) {
      for (let j = i + 1; j < MENTAL_FORGE_TRAITS.length; j++) {
        out.push(`${MENTAL_FORGE_TRAITS[i]} | ${MENTAL_FORGE_TRAITS[j]}`);
      }
    }
    return out;
  }

  if (feat.sourceId === SPELL_TRICKSTER_ID) {
    const eligible = spellTricksterEligibleFeats(pc);
    const out: string[] = [];
    for (let i = 0; i < eligible.length; i++) {
      for (let j = i + 1; j < eligible.length; j++) {
        out.push(`${eligible[i].n} | ${eligible[j].n}`);
      }
    }
    for (const f of eligible) out.push(f.n);
    out.push('None');
    return out;
  }

  return [];
}

export function acquireCombatUtilityBatchChoice(
  pc: CharacterSheet,
  feat: RulesCompendiumFeat,
  record: ImportedFeat,
): CharacterSheet | undefined {
  if (!isCombatUtilityBatchChoice(feat) || record.publishedFeatSourceId !== feat.sourceId || !record.slot) return undefined;
  const before = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  const extra = record.extra?.trim();
  const valid = combatUtilityBatchOptions(before, feat);
  if (!extra || !valid.includes(extra)) return undefined;

  if (feat.sourceId === ARMIGERS_PROTECTION_ID) {
    const heavyQualified = isArmigerHeavyQualified(before);
    const rank = armigerArmorRank(before);
    let next: CharacterSheet = heavyQualified ? pc : (reprojectVerifiedArmorRanks(pc, { light: rank }) ?? pc);
    if (!heavyQualified && (next.sheetDetails?.proficiencies?.armor?.light ?? 0) < 2) return undefined;
    const armorSpec = HELLKNIGHT_ARMOR_BY_NAME[extra];
    if (!armorSpec) return undefined;
    const invId = 'inv-armiger-' + normalizeRulesName(extra).replace(/\s+/g, '-');
    const existingInv = next.inventory ?? [];
    const newItem: InventoryItemEntry = {
      id: invId,
      name: extra,
      quantity: 1,
      category: 'armor',
      carryState: 'stowed',
      bulk: armorSpec.bulk,
      equipmentSourceId: armorSpec.sourceId,
      armorRunes: { potency: 0, resilient: 0 },
    };
    const inventory = existingInv.some((i: InventoryItemEntry) => i.id === invId) ? existingInv : [...existingInv, newItem];
    const label = `Armiger's Protection: ${extra}`;
    const specials = next.specials.includes(label) ? next.specials : [...next.specials, label];
    return { ...next, inventory, specials };
  }

  if (feat.sourceId === WANDERING_CHEF_ID) {
    const skillKey = extra as SkillKey;
    const curSkill = pc.skills[skillKey];
    if (!curSkill || curSkill.profRank > 0) return undefined;
    const skills = {
      ...pc.skills,
      [skillKey]: atRank(curSkill,2,pc.level),
    };
    let feats = pc.feats;
    if (!ownsCombatUtilityFeat(pc, ALCHEMICAL_CRAFTING_ID, 'Alchemical Crafting')) {
      const child = classifyImportedFeat('Alchemical Crafting', 'Skill', pc.level);
      if (child.publishedFeatSourceId !== ALCHEMICAL_CRAFTING_ID || isDniFeat(child.name, child.publishedFeatSourceId)) {
        return undefined;
      }
      feats = [...feats, { ...child, slot: 'Granted by Wandering Chef Dedication' }];
    }
    const addedSpecials = ['Quick Alchemy (Alchemical Food)', 'Versatile Vials (4)'].filter((s) => !pc.specials.includes(s));
    return { ...pc, skills, feats, specials: [...pc.specials, ...addedSpecials] };
  }

  if (feat.sourceId === MIND_SMITH_ID) {
    const parts = extra.split('|').map((s) => s.trim());
    if (parts.length !== 2) return undefined;
    const [profileKey, damageType] = parts;
    if (damageType !== 'bludgeoning' && damageType !== 'piercing' && damageType !== 'slashing') return undefined;
    const weapon = mindWeaponAttack(pc, profileKey, damageType);
    if (!weapon) return undefined;
    const weapons = pc.weapons.some((w) => w.id === weapon.id) ? pc.weapons : [...pc.weapons, weapon];
    const label = `Mind Weapon: ${extra}`;
    const specials = pc.specials.includes(label) ? pc.specials : [...pc.specials, label];
    return { ...pc, weapons, specials };
  }

  if (feat.sourceId === MENTAL_FORGE_ID) {
    const chosenTraits = extra.split('|').map((s) => s.trim().toLowerCase());
    if (chosenTraits.length !== 2) return undefined;
    const target = pc.weapons.find((w) => w.id === 'wpn-mind-weapon' || w.name === 'Mind Weapon');
    if (!target) return undefined;
    const weapons = pc.weapons.map((w) =>
      w.id === target.id ? { ...w, traits: [...new Set([...w.traits, ...chosenTraits])] } : w,
    );
    const label = `Mental Forge: ${extra}`;
    const specials = pc.specials.includes(label) ? pc.specials : [...pc.specials, label];
    return { ...pc, weapons, specials };
  }

  if (feat.sourceId === SPELL_TRICKSTER_ID) {
    if (extra === 'None') return pc;
    const chosenNames = extra.split('|').map((s) => s.trim());
    const added: ImportedFeat[] = [];
    for (const name of chosenNames) {
      if (pc.feats.some((f) => canonicalFeatName(f.name) === canonicalFeatName(name))) continue;
      const child = classifyImportedFeat(name, 'Archetype', pc.level);
      const comp = lookupCompendiumFeat(name);
      if (!comp?.sourceId || child.publishedFeatSourceId !== comp.sourceId || isDniFeat(child.name, child.publishedFeatSourceId)) {
        return undefined;
      }
      added.push({ ...child, slot: 'Granted by Spell Trickster Dedication' });
    }
    return { ...pc, feats: [...pc.feats, ...added] };
  }

  return undefined;
}

export function applyCombatUtilityDirectDedication(
  before: CharacterSheet,
  after: CharacterSheet,
  feat: RulesCompendiumFeat,
): CharacterSheet | undefined {
  if (!reviewedCombatUtilityDirectDedication(feat)) return after;
  if (before.source !== 'builder') return undefined;

  if (feat.sourceId === THLIPIT_CONTESTANT_ID) {
    const lash = thlipitLashAttack(after);
    if (!lash) return undefined;
    const weapons = after.weapons.some((w) => w.id === lash.id) ? after.weapons : [...after.weapons, lash];
    return { ...after, weapons };
  }

  if (feat.sourceId === WINGED_WARRIOR_ID) {
    const note = 'Winged Warrior: +10 ft horizontal Leap (up to Speed), +5 ft fly Speed';
    return after.specials.includes(note) ? after : { ...after, specials: [...after.specials, note] };
  }

  return after;
}
