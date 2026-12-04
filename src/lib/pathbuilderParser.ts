import { reviewedDoctrineShieldGrant } from './classFeatSlots';
import { classGrantsShieldBlock } from './rules/imports/actionGrants';
import { importedArmorRunes, explicitRuneTier } from './rules/imports/equipmentProvenance';
import { preserveCampaignCharacterState } from './characterSync';
import { divineFontCount } from './spellcasting';
import { lookupCompendiumSpell } from './pf2eRulesCompendium';
import {
  AttributeKey,
  CharacterDiffItem,
  CharacterSheet,
  ClericDoctrineChoice,
  CompanionProfile,
  ConsumableItem,
  CharacterImportReport,
  ImportedFeat,
  ProficiencyRank,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
  WeaponGroup,
} from '../types/pf2e';
import {
  classifyImportedFeat,
  inferAncestryVision,
  inferWeaponGroup,
  resolveSpellEntry,
} from './pf2eCompendium';
import {
  createAnimalCompanion,
  createEidolon,
  acquireNativeEidolon,
  createFamiliar,
} from './pf2eCompanions';
import {
  computeProfAtLevel,
  computeSneakAttack,
  estimatePathbuilderGearValueGp,
  getArchetypeSlotsForRankAtLevel,
  getFreeArchetypeSlotCount,
  getClassProgressionProfile,
  getClassWeaponRank,
  isFighterWeaponGroup,
  type WeaponProficiencyCategory,
  getReviewedEarlyClericRanks,
  getExpectedWealthGp,
  getMaxArmorPotencyAtLevel,
  getMaxResilientBonusAtLevel,
  getMaxSkillRankAtLevel,
  getMaxStrikingDiceAtLevel,
  getMaxWeaponPotencyAtLevel,
  getSkillIncreaseBudgetAtLevel,
  getStandardSlotsForRankAtLevel,
  getWeaponSpecializationBonus,
} from './pf2eClassProgression';
import { ALL_SKILLS } from './pf2eRules';
import { searchEquipment } from './equipmentCompendium';
import { FULLBODY_TOKEN_ASSETS } from '../data/tokenAssets';
import { createExtendedIconics } from '../data/iconicCharacters';

export interface PathbuilderParseOptions {
  targetLevel?: number;
  /** Explicit user confirmation, not inferred from exported equipment or display names. */
  fighterWeaponGroup?: WeaponGroup;
  autoSyncLevel?: boolean;
  /** Actual user-confirmed Cleric doctrine, not a guessed export label. */
  clericDoctrine?: ClericDoctrineChoice;
  /** When true (default), audits carried gear value against PF2e starting wealth for targetLevel and clears out-of-band gear for cash. */
  auditEquipmentWealth?: boolean;
  /** Whether the campaign uses the Free Archetype variant rule. When set, the import report checks the character's archetype slots against it. */
  freeArchetype?: boolean;
}

const reviewedWeaponClasses = new Set(['fighter','cleric','rogue','wizard','ranger','barbarian','bard','champion','druid','monk','sorcerer','summoner','magus','swashbuckler','investigator','thaumaturge','witch','kineticist']);
function weaponCategory(value: unknown): WeaponProficiencyCategory | undefined {
  return value === 'simple' || value === 'martial' || value === 'advanced' || value === 'unarmed' ? value : undefined;
}
// Exact base name, with agreement across all matching records. A heuristic
// display group may still be shown, but never authorizes selected mastery.
function importedWeaponGroup(raw: Record<string, unknown>, category: WeaponProficiencyCategory): WeaponGroup | undefined {
  const name = typeof raw.name === 'string' ? raw.name.trim().toLowerCase() : '';
  if (category === 'unarmed' && (name === 'fist' || name === 'unarmed strike')) return 'brawling';
  if (!name) return undefined;
  const matches = searchEquipment({query:name,type:'weapon',maxLevel:0}).filter(x=>x.n.trim().toLowerCase()===name && x.category===category);
  const groups = new Set(matches.map(x=>x.group));
  if (groups.size !== 1) return undefined;
  const group = [...groups][0];
  return isFighterWeaponGroup(group) ? group : undefined;
}
const FREE_ARCHETYPE_SLOT_RE = /free\s*archetype/i;

function isDedicationName(name: string): boolean {
  return /\bdedication\b/i.test(name);
}

function normalizeAttrKey(raw: unknown): AttributeKey | null {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'str' || s === 'strength') return 'str';
  if (s === 'dex' || s === 'dexterity') return 'dex';
  if (s === 'con' || s === 'constitution') return 'con';
  if (s === 'int' || s === 'intelligence') return 'int';
  if (s === 'wis' || s === 'wisdom') return 'wis';
  if (s === 'cha' || s === 'charisma') return 'cha';
  return null;
}

/**
 * Reconstructs exact PF2e ability modifiers at `targetLevel` from Pathbuilder's
 * `abilities.breakdown` (ancestry, background, class, and mapLevelledBoosts).
 */
function computeAttributesAtLevel(
  rawAbilities: Record<string, unknown>,
  targetLevel: number,
  sourceLevel: number,
  keyAbility: AttributeKey
): Record<AttributeKey, number> {
  const finalMods: Record<AttributeKey, number> = {
    str: scoreToMod(rawAbilities.str ?? 10),
    dex: scoreToMod(rawAbilities.dex ?? 10),
    con: scoreToMod(rawAbilities.con ?? 10),
    int: scoreToMod(rawAbilities.int ?? 10),
    wis: scoreToMod(rawAbilities.wis ?? 10),
    cha: scoreToMod(rawAbilities.cha ?? 10),
  };

  if (targetLevel >= sourceLevel) {
    return finalMods;
  }

  const breakdown = rawAbilities.breakdown as Record<string, unknown> | undefined;
  if (breakdown && typeof breakdown === 'object') {
    const scores: Record<AttributeKey, number> = { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
    const applyBoost = (val: unknown) => {
      const k = normalizeAttrKey(val);
      if (!k) return;
      scores[k] = scores[k] < 18 ? scores[k] + 2 : scores[k] + 1;
    };
    const applyFlaw = (val: unknown) => {
      const k = normalizeAttrKey(val);
      if (!k) return;
      scores[k] -= 2;
    };

    const hasAnyBreakdown =
      Array.isArray(breakdown.ancestryFree) ||
      Array.isArray(breakdown.ancestryBoosts) ||
      Array.isArray(breakdown.backgroundBoosts) ||
      Array.isArray(breakdown.classBoosts) ||
      (breakdown.mapLevelledBoosts && typeof breakdown.mapLevelledBoosts === 'object');

    if (hasAnyBreakdown) {
      if (Array.isArray(breakdown.ancestryBoosts)) breakdown.ancestryBoosts.forEach(applyBoost);
      if (Array.isArray(breakdown.ancestryFree)) breakdown.ancestryFree.forEach(applyBoost);
      if (Array.isArray(breakdown.ancestryFlaws)) breakdown.ancestryFlaws.forEach(applyFlaw);
      if (Array.isArray(breakdown.backgroundBoosts)) breakdown.backgroundBoosts.forEach(applyBoost);
      if (Array.isArray(breakdown.classBoosts)) breakdown.classBoosts.forEach(applyBoost);

      const levelled = breakdown.mapLevelledBoosts as Record<string, unknown> | undefined;
      if (levelled && typeof levelled === 'object') {
        const sortedLevels = Object.keys(levelled)
          .map((k) => ({ key: k, num: parseInt(k, 10) }))
          .filter((entry) => !Number.isNaN(entry.num) && entry.num <= targetLevel)
          .sort((a, b) => a.num - b.num);
        for (const entry of sortedLevels) {
          const list = levelled[entry.key];
          if (Array.isArray(list)) list.forEach(applyBoost);
        }
      }

      return {
        str: Math.floor((scores.str - 10) / 2),
        dex: Math.floor((scores.dex - 10) / 2),
        con: Math.floor((scores.con - 10) / 2),
        int: Math.floor((scores.int - 10) / 2),
        wis: Math.floor((scores.wis - 10) / 2),
        cha: Math.floor((scores.cha - 10) / 2),
      };
    }
  }

  // Fallback when breakdown is absent: remove milestone boosts above targetLevel proportionally
  const milestonesMissed = [5, 10, 15, 20].filter((m) => m > targetLevel && m <= sourceLevel).length;
  const maxKeyMod = targetLevel >= 20 ? 6 : targetLevel >= 10 ? 5 : 4;
  const maxOtherMod = targetLevel >= 15 ? 5 : targetLevel >= 5 ? 4 : 3;
  const scaled: Record<AttributeKey, number> = { ...finalMods };
  for (let m = 0; m < milestonesMissed; m++) {
    const keysByHigh = (Object.keys(scaled) as AttributeKey[]).sort((a, b) => scaled[b] - scaled[a]);
    let removed = 0;
    for (const k of keysByHigh) {
      if (removed >= 4) break;
      if (scaled[k] > (k === keyAbility ? 4 : 0)) {
        scaled[k] -= 1;
        removed += 1;
      }
    }
  }
  for (const k of Object.keys(scaled) as AttributeKey[]) {
    const cap = k === keyAbility ? maxKeyMod : maxOtherMod;
    if (scaled[k] > cap) scaled[k] = cap;
  }
  return scaled;
}

const PORTRAIT_COLORS = [
  '#C87B36',
  '#4B86B4',
  '#8C5E9C',
  '#4A9368',
  '#B84A4A',
  '#B8963B',
];

function scoreToMod(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 0;
  if (val >= 6) return Math.floor((val - 10) / 2);
  return Math.trunc(val);
}

function normalizeProf(val: unknown): ProficiencyRank {
  if (typeof val !== 'number') return 0;
  if (val >= 8) return 8;
  if (val >= 6) return 6;
  if (val >= 4) return 4;
  if (val >= 2) return 2;
  return 0;
}

function profBonus(level: number, rank: ProficiencyRank): number {
  return rank > 0 ? level + rank : 0;
}

function parseDieNumber(dieStr: unknown): number {
  if (typeof dieStr === 'number') return dieStr;
  if (typeof dieStr === 'string') {
    const m = dieStr.match(/d?(\d+)/i);
    if (m) return parseInt(m[1], 10);
  }
  return 6;
}

function strikingDiceCount(strRune: unknown): number {
  if (typeof strRune === 'number') return Math.max(1, strRune + 1);
  if (typeof strRune === 'string') {
    const s = strRune.toLowerCase();
    if (s.includes('major')) return 4;
    if (s.includes('greater')) return 3;
    if (s.includes('striking')) return 2;
  }
  return 1;
}

function parsePropertyRunes(rawRunes: unknown): WeaponAttack['propertyRunes'] {
  if (!Array.isArray(rawRunes)) return [];
  return rawRunes.map((r) => {
    const name = String(r);
    const n = name.toLowerCase();
    if (n.includes('flaming')) return { name, damageFormula: '1d6', damageType: 'fire' };
    if (n.includes('frost')) return { name, damageFormula: '1d6', damageType: 'cold' };
    if (n.includes('shock')) return { name, damageFormula: '1d6', damageType: 'electricity' };
    if (n.includes('corrosive')) return { name, damageFormula: '1d6', damageType: 'acid' };
    if (n.includes('astral') || n.includes('holy')) return { name, damageFormula: '1d6', damageType: 'spirit' };
    if (n.includes('fearsome')) return { name, onCritCondition: 'Frightened' };
    return { name };
  });
}

function inferWeaponTraits(name: string, rawTraits?: unknown): string[] {
  if (Array.isArray(rawTraits) && rawTraits.length > 0) {
    return rawTraits.map(String);
  }
  const n = name.toLowerCase();
  const traits: string[] = [];
  if (n.includes('dagger') || n.includes('shortsword') || n.includes('kukri') || n.includes('starknife') || n.includes('claw') || n.includes('fist')) {
    traits.push('Agile', 'Finesse');
  } else if (n.includes('rapier')) {
    traits.push('Deadly d8', 'Disarm', 'Finesse');
  } else if (n.includes('scimitar')) {
    traits.push('Forceful', 'Sweep');
  } else if (n.includes('longsword') || n.includes('greatsword')) {
    traits.push('Versatile P');
  } else if (n.includes('glaive') || n.includes('guisarme') || n.includes('halberd') || n.includes('whip') || n.includes('spear')) {
    traits.push('Reach');
  } else if (n.includes('shortbow') || n.includes('longbow')) {
    traits.push('Deadly d10');
  } else if (n.includes('pick') || n.includes('pistol') || n.includes('musket') || n.includes('arquebus')) {
    traits.push('Fatal d10');
  }
  return traits;
}

function inferReload(name: string, rawWeapon: Record<string, unknown>): number {
  if (typeof rawWeapon.reload === 'number') return rawWeapon.reload;
  const n = name.toLowerCase();
  if (n.includes('heavy crossbow')) return 2;
  if (n.includes('crossbow') || n.includes('pistol') || n.includes('musket') || n.includes('arquebus') || n.includes('sling')) return 1;
  return 0;
}

function isWeaponRanged(name: string, rawWeapon: Record<string, unknown>): boolean {
  if (typeof rawWeapon.isRanged === 'boolean') return rawWeapon.isRanged;
  const n = name.toLowerCase();
  return (
    n.includes('bow') || n.includes('sling') || n.includes('crossbow') ||
    n.includes('pistol') || n.includes('musket') || n.includes('arquebus') ||
    n.includes('dart') || n.includes('javelin') || n.includes('bomb')
  );
}

function extractConsumables(rawEquipment: unknown): ConsumableItem[] {
  const items: ConsumableItem[] = [];
  if (!Array.isArray(rawEquipment)) return items;
  rawEquipment.forEach((entry, idx) => {
    const name = Array.isArray(entry) ? String(entry[0] ?? '') : String(entry ?? '');
    const qty = Array.isArray(entry) && typeof entry[1] === 'number' ? entry[1] : 1;
    const n = name.toLowerCase();
    if (
      n.includes('potion') ||
      n.includes('elixir') ||
      n.includes('scroll') ||
      n.includes('bomb') ||
      n.includes('alchemist') ||
      n.includes('talisman') ||
      n.includes('oil') ||
      n.includes('vial')
    ) {
      const isHeal = n.includes('healing') || n.includes('elixir of life');
      const healFormula = isHeal
        ? n.includes('moderate')
          ? '3d8+10'
          : n.includes('lesser')
          ? '2d8+5'
          : '1d8'
        : undefined;
      items.push({
        id: `cons-${idx}-${n.replace(/[^a-z0-9]/g, '_')}`,
        name,
        quantity: Math.max(1, qty),
        usedThisSession: 0,
        category: n.includes('potion')
          ? 'potion'
          : n.includes('elixir') || n.includes('vial')
          ? 'elixir'
          : n.includes('scroll')
          ? 'scroll'
          : n.includes('bomb')
          ? 'bomb'
          : 'talisman',
        healFormula,
        effectNote: isHeal ? `Restores ${healFormula} HP (1◆ Interact).` : 'Consumable item tracked for session changes.',
      });
    }
  });
  return items;
}

/**
 * Parses official Pathbuilder 2e JSON — importing 100% of spells (prepared, spontaneous,
 * cantrips, focus, innate, rituals) and 100% of feats/specials from ALL official rulebooks!
 * Optionally slices a higher-level build (e.g. Level 20) cleanly down to `options.targetLevel`
 * while preserving the full Pathbuilder blueprint for automatic level-by-level progression.
 */
export function parsePathbuilderJson(
  rawInput: unknown,
  pathbuilderId?: string,
  bio?: { physicalDescription?: string; backgroundSummary?: string; personalHooks?: string },
  options?: PathbuilderParseOptions
): CharacterSheet {
  if (!rawInput || typeof rawInput !== 'object') {
    throw new Error('Invalid JSON payload. Expected a Pathbuilder 2e export object.');
  }

  const root = rawInput as Record<string, unknown>;
  const build = (root.build && typeof root.build === 'object' ? root.build : root) as Record<string, unknown>;

  if (!build.name && !build.class) {
    throw new Error('Could not locate Pathbuilder character fields ("name" or "class").');
  }

  const sourceLevel = typeof build.level === 'number' ? Math.max(1, Math.min(20, Math.trunc(build.level))) : 1;
  const requestedLevel =
    typeof options?.targetLevel === 'number'
      ? Math.max(1, Math.min(sourceLevel, Math.trunc(options.targetLevel)))
      : sourceLevel;
  const level = requestedLevel;
  const isSlicedDown = level < sourceLevel;

  const className = String(build.class ?? 'Fighter');
  const classLower = className.toLowerCase();
  const profile = getClassProgressionProfile(className);
  const confirmedFighterGroup = classLower === 'fighter' && sourceLevel >= 5 && isFighterWeaponGroup(options?.fighterWeaponGroup)
    ? options.fighterWeaponGroup : undefined;
  const confirmedDoctrine = className === 'Cleric' && (options?.clericDoctrine === 'Warpriest' || options?.clericDoctrine === 'Cloistered Cleric') ? options.clericDoctrine : undefined;
  const doctrineRanks = confirmedDoctrine ? getReviewedEarlyClericRanks(className,level,confirmedDoctrine) : undefined;
  const ancestry = String(build.ancestry ?? 'Human');
  const heritage = String(build.heritage ?? 'Versatile Human');

  const keyAbilityRaw = String(build.keyability ?? 'str').toLowerCase() as AttributeKey;
  const keyAbility: AttributeKey = ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(keyAbilityRaw)
    ? keyAbilityRaw
    : 'str';

  const rawAbilities = (build.abilities ?? {}) as Record<string, unknown>;
  const attributes = computeAttributesAtLevel(rawAbilities, level, sourceLevel, keyAbility);

  // Import Feats — when slicing down, keep only feats acquired at or before `level`!
  // Pathbuilder feat rows look like [name, choice, type, level, slotLabel, choiceType, parent].
  // The slot label ("Free Archetype 2", "Fighter Feat 4") tells us which feat slot was used.
  const importedFeats: ImportedFeat[] = [];
  const featNameStrings: string[] = [];
  const report: CharacterImportReport = {
    needsAdjudication: [],
    skipped: [],
    warnings: [],
    freeArchetypeFeats: [],
  };
  const addFeat = (
    fname: string,
    extra: string | undefined,
    rawTypeIn: string,
    fLevel: number,
    slot: string | undefined
  ) => {
    if (isSlicedDown && fLevel > level) return;
    const rawType = rawTypeIn.toLowerCase();
    const isFreeArchetype = Boolean(slot && FREE_ARCHETYPE_SLOT_RE.test(slot));
    const cat: ImportedFeat['category'] =
      isFreeArchetype || rawType.includes('archetype') || isDedicationName(fname)
        ? 'Archetype'
        : rawType.includes('ancestry')
        ? 'Ancestry'
        : rawType.includes('skill')
        ? 'Skill'
        : rawType.includes('general')
        ? 'General'
        : 'Class';
    featNameStrings.push(fname);
    const feat = classifyImportedFeat(fname, cat, fLevel, extra);
    if (slot) feat.slot = slot;
    if (isFreeArchetype) {
      feat.isFreeArchetype = true;
      report.freeArchetypeFeats.push(fname);
    }
    importedFeats.push(feat);
  };
  if (Array.isArray(build.feats)) {
    for (const f of build.feats) {
      if (Array.isArray(f) && typeof f[0] === 'string' && f[0].trim()) {
        addFeat(
          f[0].trim(),
          f[1] ? String(f[1]) : undefined,
          String(f[2] ?? 'Class'),
          typeof f[3] === 'number' ? f[3] : 1,
          typeof f[4] === 'string' && f[4].trim() ? f[4].trim() : undefined
        );
      } else if (typeof f === 'string' && f.trim()) {
        addFeat(f.trim(), undefined, 'Class', 1, undefined);
      } else if (f && typeof f === 'object' && !Array.isArray(f) && typeof (f as Record<string, unknown>).name === 'string') {
        const o = f as Record<string, unknown>;
        addFeat(
          String(o.name).trim(),
          o.choice ? String(o.choice) : undefined,
          String(o.type ?? 'Class'),
          typeof o.level === 'number' ? o.level : 1,
          typeof o.slot === 'string' ? o.slot : undefined
        );
      } else {
        report.skipped.push(`Unreadable feat entry: ${JSON.stringify(f)?.slice(0, 60) ?? String(f)}`);
      }
    }
  }

  const rawSpecials: string[] = Array.isArray(build.specials) ? build.specials.map(String) : [];
  const specials = isSlicedDown
    ? rawSpecials.filter((sp) => {
        const s = sp.toLowerCase();
        if (level < 15 && s.includes('greater weapon specialization')) return false;
        if (level < 7 && s.includes('weapon specialization')) return false;
        if (level < 13 && (s.includes('mastery') || s.includes('legendary'))) return false;
        if (level < 5 && s.includes('weapon expertise')) return false;
        return true;
      })
    : rawSpecials;

  for (const sp of specials) {
    if (!featNameStrings.some((fn) => fn.toLowerCase() === sp.toLowerCase())) {
      const classified = classifyImportedFeat(sp, 'Feature', 1);
      if (classified.combatActionKey) {
        importedFeats.push(classified);
      }
    }
  }

  const allFeatureLower = [...featNameStrings, ...specials].map((s) => s.toLowerCase());

  const rawAttrs = (build.attributes ?? {}) as Record<string, unknown>;
  const ancestryHp = typeof rawAttrs.ancestryhp === 'number' ? rawAttrs.ancestryhp : 8;
  const classHp = typeof rawAttrs.classhp === 'number' ? rawAttrs.classhp : 8;
  const rawBonusHp = typeof rawAttrs.bonushp === 'number' ? rawAttrs.bonushp : 0;
  const rawBonusHpPerLevel = typeof rawAttrs.bonushpPerLevel === 'number' ? rawAttrs.bonushpPerLevel : 0;
  const hasToughness = allFeatureLower.some((t) => t.includes('toughness'));
  const bonusHpPerLevel = isSlicedDown
    ? Math.min(rawBonusHpPerLevel, hasToughness ? 1 : 0)
    : rawBonusHpPerLevel;
  const bonusHp = isSlicedDown ? (level >= 3 ? Math.min(rawBonusHp, 5) : 0) : rawBonusHp;
  const maxHp = Math.max(6, ancestryHp + (classHp + attributes.con + bonusHpPerLevel) * level + bonusHp);

  const baseSpeed = typeof rawAttrs.speed === 'number' ? rawAttrs.speed : 25;
  const speedBonus = typeof rawAttrs.speedBonus === 'number' ? rawAttrs.speedBonus : 0;
  const effectiveSpeedBonus = isSlicedDown
    ? Math.min(speedBonus, allFeatureLower.some((t) => t.includes('fleet')) ? 5 : 0)
    : speedBonus;
  const speedFt = Math.max(15, baseSpeed + effectiveSpeedBonus);

  const rawProfs = (build.proficiencies ?? {}) as Record<string, unknown>;
  const percRank = isSlicedDown
    ? computeProfAtLevel(profile.startProf.perception, profile.perceptionBumpLevels, level, normalizeProf(rawProfs.perception ?? 2))
    : normalizeProf(rawProfs.perception ?? 2);
  const classDcRank = isSlicedDown
    ? computeProfAtLevel(profile.startProf.classDc, profile.classDcBumpLevels, level, normalizeProf(rawProfs.classDC ?? 2))
    : normalizeProf(rawProfs.classDC ?? 2);
  // A confirmed choice establishes the reviewed class floor, not the timing
  // of unrelated higher imported ranks. Never exceed an explicit source cap.
  const doctrineRankAtSlice = (expected:ProficiencyRank,raw:unknown,label:string):ProficiencyRank => {
    if(typeof raw !== 'number' || ![0,2,4,6,8].includes(raw)) {
      report.warnings.push('Confirmed doctrine: '+label+' source rank missing or invalid; using reviewed class rank for this slice.');
      return expected;
    }
    const cap=normalizeProf(raw);
    if(cap<expected) report.warnings.push('Confirmed doctrine: '+label+' source rank below reviewed class rank; retaining source cap.');
    if(cap>expected) report.warnings.push('Confirmed doctrine: '+label+' higher source rank may include other grants; their acquisition timing is unresolved.');
    return Math.min(expected,cap) as ProficiencyRank;
  };
  const fortRank = isSlicedDown
    ? doctrineRanks ? doctrineRankAtSlice(doctrineRanks.fortitude,rawProfs.fortitude,'Fortitude')
      : computeProfAtLevel(profile.startProf.fort, profile.fortBumpLevels, level, normalizeProf(rawProfs.fortitude ?? 2))
    : normalizeProf(rawProfs.fortitude ?? 2);
  const refRank = isSlicedDown
    ? computeProfAtLevel(profile.startProf.ref, profile.refBumpLevels, level, normalizeProf(rawProfs.reflex ?? 2))
    : normalizeProf(rawProfs.reflex ?? 2);
  const willRank = isSlicedDown
    ? computeProfAtLevel(profile.startProf.will, profile.willBumpLevels, level, normalizeProf(rawProfs.will ?? 2))
    : normalizeProf(rawProfs.will ?? 2);

  const importedArmor=importedArmorRunes(build.armor);
  const armorPotency=explicitRuneTier(isSlicedDown?Math.min(importedArmor.potency,getMaxArmorPotencyAtLevel(level)):importedArmor.potency)!;
  const resilientBonus=explicitRuneTier(isSlicedDown?Math.min(importedArmor.resilient,getMaxResilientBonusAtLevel(level)):importedArmor.resilient)!;
  const perception = attributes.wis + profBonus(level, percRank);
  const classDC = 10 + attributes[keyAbility] + profBonus(level, classDcRank);

  const saves = {
    fortitude: attributes.con + profBonus(level, fortRank) + resilientBonus,
    reflex: attributes.dex + profBonus(level, refRank) + resilientBonus,
    will: attributes.wis + profBonus(level, willRank) + resilientBonus,
  };

  // Skills — when slicing down, respect PF2e level caps & skill increase budget!
  const skills = {} as CharacterSheet['skills'];
  const maxSkillRank = isSlicedDown ? getMaxSkillRankAtLevel(level, className) : 8;
  if (!isSlicedDown) {
    for (const s of ALL_SKILLS) {
      const rank = normalizeProf(rawProfs[s.key] ?? 0);
      skills[s.key] = { profRank: rank, modifier: attributes[s.ability] + profBonus(level, rank) };
    }
  } else {
    const targetRanks: Record<string, ProficiencyRank> = {};
    const finalSkillRanks: Array<{ key: (typeof ALL_SKILLS)[number]['key']; ability: AttributeKey; finalRank: ProficiencyRank }> = [];
    for (const s of ALL_SKILLS) {
      const finalRank = normalizeProf(rawProfs[s.key] ?? 0);
      finalSkillRanks.push({ key: s.key, ability: s.ability, finalRank });
      targetRanks[s.key] = finalRank > 0 ? 2 : 0;
    }
    let increaseBudget = getSkillIncreaseBudgetAtLevel(level, className);
    // Spend skill increases prioritizing skills the player invested highest into in their blueprint
    const upgradeCandidates = [...finalSkillRanks]
      .filter((s) => s.finalRank > 2)
      .sort((a, b) => b.finalRank - a.finalRank || attributes[b.ability] - attributes[a.ability]);

    // Allocate E (4), then M (6), then L (8) within level cap & budget
    for (const tier of [4, 6, 8] as ProficiencyRank[]) {
      if (tier > maxSkillRank || increaseBudget <= 0) break;
      for (const cand of upgradeCandidates) {
        if (increaseBudget <= 0) break;
        if (cand.finalRank >= tier && targetRanks[cand.key] < tier) {
          targetRanks[cand.key] = tier;
          increaseBudget -= 1;
        }
      }
    }
    for (const s of ALL_SKILLS) {
      const rank = targetRanks[s.key] ?? 0;
      skills[s.key] = { profRank: rank, modifier: attributes[s.ability] + profBonus(level, rank) };
    }
  }

  const lores: CharacterSheet['lores'] = [];
  if (Array.isArray(build.lores)) {
    for (const loreEntry of build.lores) {
      if (Array.isArray(loreEntry) && loreEntry.length >= 2) {
        const loreName = String(loreEntry[0]);
        const finalRank = normalizeProf(loreEntry[1]);
        const rank = isSlicedDown ? (Math.min(finalRank, maxSkillRank) as ProficiencyRank) : finalRank;
        lores.push({
          name: loreName.toLowerCase().includes('lore') ? loreName : `${loreName} Lore`,
          profRank: rank,
          modifier: attributes.int + profBonus(level, rank),
        });
      }
    }
  }

  const rawAc = (build.acTotal ?? {}) as Record<string, unknown>;
  let ac: number;
  if (!isSlicedDown && typeof rawAc.acTotal === 'number') {
    ac = rawAc.acTotal;
  } else {
    const wornArmor=importedArmor.worn;
    const armorProfKey = String(wornArmor?.prof ?? 'unarmored').toLowerCase();
    const finalArmorRank = normalizeProf(
      rawProfs[armorProfKey] ?? rawProfs.medium ?? rawProfs.light ?? rawProfs.unarmored ?? 2
    );
    const knownDoctrineArmor = doctrineRanks && !importedArmor.ambiguous && (armorProfKey === 'unarmored' || armorProfKey === 'light' || armorProfKey === 'medium' || armorProfKey === 'heavy')
      ? doctrineRanks.armor[armorProfKey] : undefined;
    const armorProfRank = isSlicedDown
      ? knownDoctrineArmor !== undefined ? doctrineRankAtSlice(knownDoctrineArmor,rawProfs[armorProfKey],armorProfKey+' armor')
        : computeProfAtLevel(profile.startProf.armor, profile.armorBumpLevels, level, finalArmorRank)
      : finalArmorRank;

    const rawItemBonus = typeof rawAc.acItemBonus === 'number' ? rawAc.acItemBonus : 0;
    const rawArmorPot=importedArmor.potency;
    const targetArmorPot=armorPotency;
    const baseArmorItemBonus = Math.max(0, rawItemBonus - rawArmorPot);
    const scaledArmorItemBonus = baseArmorItemBonus + targetArmorPot;

    const rawDexCap =
      typeof wornArmor?.dexCap === 'number'
        ? wornArmor.dexCap
        : typeof rawAc.acAbilityBonus === 'number' && !isSlicedDown
        ? rawAc.acAbilityBonus
        : armorProfKey === 'heavy'
        ? Math.max(0, Math.min(1, attributes.dex))
        : armorProfKey === 'medium'
        ? Math.min(2, attributes.dex)
        : attributes.dex;
    const dexBonus = Math.min(attributes.dex, rawDexCap);
    ac = 10 + dexBonus + scaledArmorItemBonus + profBonus(level, armorProfRank);
  }

  const vision = inferAncestryVision(ancestry, heritage, [...featNameStrings, ...specials]);

  const hasReactiveStrike =
    classLower === 'fighter' ||
    allFeatureLower.some((t) => t.includes('reactive strike') || t.includes('attack of opportunity'));
  const hasShieldBlock =
    classGrantsShieldBlock(className,level) ||
    Boolean(confirmedDoctrine && reviewedDoctrineShieldGrant(className,confirmedDoctrine,level)) ||
    allFeatureLower.some((t) => t.includes('shield block'));
  const hasNimbleDodge = allFeatureLower.some((t) => t.includes('nimble dodge'));
  const hasChampionsReaction =
    classLower === 'champion' ||
    allFeatureLower.some((t) => t.includes('retributive strike') || t.includes('glimpse of redemption'));
  const hasBattleMedicine = allFeatureLower.some((t) => t.includes('battle medicine'));
  const hasGangUp = allFeatureLower.some((t) => t.includes('gang up'));
  const hasCatFall = allFeatureLower.some((t) => t.includes('cat fall'));
  const hasBravery = (classLower === 'fighter'&&level>=3) || allFeatureLower.some((t) => t.includes('bravery'));

  const sneak = computeSneakAttack(className, [...featNameStrings, ...specials], level);
  const sneakAttackDice = sneak.dice;
  const sneakAttackDie = sneak.die;

  let rangerEdge: CharacterSheet['rangerEdge'];
  if(classLower==='ranger'){
    if (allFeatureLower.some(t=>/^(?:hunter.s edge[: (]*)?flurry(?: edge|\))?$/.test(t))) rangerEdge='flurry';
    else if(allFeatureLower.some(t=>/^(?:hunter.s edge[: (]*)?precision(?: edge|\))?$/.test(t)))rangerEdge='precision';
    else if(allFeatureLower.some(t=>/^(?:hunter.s edge[: (]*)?outwit(?: edge|\))?$/.test(t)))rangerEdge='outwit';
  }

  // Shield
  let shield: CharacterSheet['shield'];
  if (typeof rawAc.shieldBonus === 'number' && rawAc.shieldBonus > 0) {
    shield = {
      name: rawAc.shieldBonus >= 2 ? 'Steel Shield' : 'Buckler',
      acBonus: rawAc.shieldBonus,
      hardness: rawAc.shieldBonus >= 2 ? 5 : 3,
      maxHp: rawAc.shieldBonus >= 2 ? 20 : 6,
      currentHp: rawAc.shieldBonus >= 2 ? 20 : 6,
    };
  }

  // Weapons (with groups, scaled potency/striking/property runes, reload, traits)
  const isThiefRacket = classLower === 'rogue' && allFeatureLower.some((t) => t.includes('thief'));
  const weapons: WeaponAttack[] = [];
  const rankForWeapon = (category: WeaponProficiencyCategory | undefined, group: WeaponGroup | undefined, importedRank: ProficiencyRank, label: string): ProficiencyRank => {
    if (!category || !reviewedWeaponClasses.has(classLower)) {
      if (isSlicedDown) report.needsAdjudication.push(label + ': weapon proficiency progression is not source-bound; retained legacy reslice.');
      return isSlicedDown ? computeProfAtLevel(profile.startProf.weapon, profile.weaponBumpLevels, level, importedRank) : importedRank;
    }
    // Never recalculate opaque source-level attack totals. Category rank is
    // not a selected group rank, so only a confirmed choice and exact group
    // may authorize the reviewed group increment when reconstructing.
    const baseAtSource = getClassWeaponRank(className,sourceLevel,category,group??'other');
    if (!isSlicedDown) {
      // Explicit exported attack/damage totals still take precedence below.
      // This only corrects reconstruction when a total is not exported.
      if (classLower === 'fighter' && group && confirmedFighterGroup === group && importedRank >= baseAtSource) {
        return Math.max(importedRank,getClassWeaponRank(className,sourceLevel,category,group,confirmedFighterGroup)) as ProficiencyRank;
      }
      return importedRank;
    }
    const baseAtTarget = getClassWeaponRank(className,level,category,group??'other');
    if (importedRank > baseAtSource && !(confirmedFighterGroup && group === confirmedFighterGroup)) {
      report.needsAdjudication.push(label + ': imported rank exceeds reviewed class baseline; acquisition timing of additional proficiency is unknown.');
    }
    if (classLower === 'fighter' && level >= 5 && (!confirmedFighterGroup || !group)) {
      report.needsAdjudication.push(label + ': Fighter weapon group not independently confirmed; reslice uses category baseline only.');
    }
    const cappedBase = Math.min(baseAtTarget, importedRank) as ProficiencyRank;
    if (classLower === 'fighter' && group && confirmedFighterGroup === group && importedRank >= baseAtSource) {
      return getClassWeaponRank(className,level,category,group,confirmedFighterGroup);
    }
    return cappedBase;
  };
  if (Array.isArray(build.weapons)) {
    build.weapons.forEach((w, idx) => {
      if (!w || typeof w !== 'object') return;
      const rw = w as Record<string, unknown>;
      const rawName = String(rw.display ?? rw.name ?? `Weapon ${idx + 1}`);
      const traits = inferWeaponTraits(rawName, rw.traits);
      const ranged = isWeaponRanged(rawName, rw);
      const rawPot = typeof rw.pot === 'number' ? rw.pot : 0;
      const rawDiceCount = strikingDiceCount(rw.str);
      const dieSides = parseDieNumber(rw.die ?? 'd6');
      const profKey = String(rw.prof ?? '').trim().toLowerCase();
      const category = weaponCategory(profKey);
      const exactGroup = category ? importedWeaponGroup(rw,category) : undefined;
      const explicitRank = rawProfs[profKey];
      // Preserve existing source-level fallback for incomplete legacy imports.
      // For reviewed category reslices do not borrow another category's rank.
      const fallback = isSlicedDown && category && reviewedWeaponClasses.has(classLower)
        ? getClassWeaponRank(className,sourceLevel,category,exactGroup??'other')
        : rawProfs.martial ?? rawProfs.simple ?? 2;
      if (isSlicedDown && category && typeof explicitRank !== 'number') report.needsAdjudication.push(rawName + ': missing explicit imported category rank; using reviewed class baseline where supported.');
      const finalWpnProf = normalizeProf(explicitRank ?? fallback);
      const profRank = rankForWeapon(category,exactGroup,finalWpnProf,rawName);

      const pot = isSlicedDown ? Math.min(rawPot, getMaxWeaponPotencyAtLevel(level)) : rawPot;
      const diceCount = isSlicedDown ? Math.min(rawDiceCount, getMaxStrikingDiceAtLevel(level)) : rawDiceCount;
      const usesDex = ranged || traits.some((t) => t.toLowerCase().includes('finesse'));
      const atkMod = usesDex ? Math.max(attributes.dex, ranged ? attributes.dex : attributes.str) : attributes.str;

      const attackBonus =
        !isSlicedDown && typeof rw.attack === 'number'
          ? rw.attack
          : atkMod + profBonus(level, profRank) + pot;
      const specBonus = getWeaponSpecializationBonus(className, level, profRank);
      const damageBonus =
        !isSlicedDown && typeof rw.damageBonus === 'number'
          ? rw.damageBonus
          : ranged
          ? (traits.some((t) => t.toLowerCase().includes('propulsive')) ? Math.floor(attributes.str / 2) : 0) + specBonus
          : (isThiefRacket && traits.some((t) => t.toLowerCase().includes('finesse'))
              ? Math.max(attributes.dex, attributes.str)
              : attributes.str) + specBonus;

      const reachFt = !ranged && traits.some((t) => t.toLowerCase().includes('reach')) ? 10 : 5;
      const damageTypeMap: Record<string, string> = { S: 'slashing', P: 'piercing', B: 'bludgeoning' };
      const rawDt = String(rw.damageType ?? 'S');
      const damageType = damageTypeMap[rawDt] ?? rawDt.toLowerCase();
      const reload = inferReload(rawName, rw);
      const allPropRunes = parsePropertyRunes(rw.runes);
      const propertyRunes = isSlicedDown
        ? level >= 8
          ? allPropRunes.slice(0, Math.max(1, pot))
          : []
        : allPropRunes;

      // Clean weapon display label when sliced down so a Level 2 sword doesn't say "+3 Major Striking"
      const baseCleanName = isSlicedDown
        ? rawName
            .replace(/^\+\d+\s+/i, '')
            .replace(/\b(major|greater)\s+striking\s+/gi, '')
            .replace(/\bstriking\s+/gi, '')
            .trim()
        : rawName;
      const slicedLabelPrefix = isSlicedDown
        ? `${pot > 0 ? `+${pot} ` : ''}${diceCount >= 4 ? 'Major Striking ' : diceCount === 3 ? 'Greater Striking ' : diceCount === 2 ? 'Striking ' : ''}`
        : '';
      const displayName = `${slicedLabelPrefix}${baseCleanName}`.trim();

      weapons.push({
        id: `wpn-${idx}-${baseCleanName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        name: displayName,
        group: exactGroup ?? inferWeaponGroup(baseCleanName),
        attackBonus,
        potency:pot,
        striking:explicitRuneTier(diceCount-1),
        ...(Array.isArray(rw.runes)&&rw.runes.length===0?{damageSourceInventory:{propertyRunesKnown:true as const}}:{}),
        attackAttribute:ranged?'dex':usesDex&&attributes.dex>attributes.str?'dex':'str',
        damageDice: diceCount,
        damageDie: dieSides,
        damageBonus,
        damageType,
        propertyRunes,
        isRanged: ranged,
        rangeIncrementFt: ranged ? (typeof rw.range === 'number' ? rw.range : 60) : undefined,
        reachFt,
        reload,
        loaded: true,
        traits,
      });
    });
  }

  if (weapons.length === 0) {
    const unarmedFinal = normalizeProf(rawProfs.unarmed ?? 2);
    const unarmedRank = rankForWeapon('unarmed','brawling',unarmedFinal,'Fist');
    weapons.push({
      id: 'wpn-fist',
      name: 'Fist',
      group: 'brawling',
      attackBonus: Math.max(attributes.str, attributes.dex) + profBonus(level, unarmedRank),
      damageDice: 1,
      damageDie: 4,
      damageBonus: attributes.str + getWeaponSpecializationBonus(className, level, unarmedRank),
      damageType: 'bludgeoning',
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      loaded: true,
      traits: ['Agile', 'Finesse', 'Nonlethal', 'Unarmed'],
    });
  }

  // Import 100% of Spellcasters (Prepared, Spontaneous, Innate) & Focus Spells & Rituals!
  const spellcasters: SpellcasterProfile[] = [];
  let focusPointsMax = 0;
  const focusSpells: SpellEntry[] = [];
  const rituals: string[] = Array.isArray(build.rituals) ? build.rituals.map(String) : [];
  const maxSpellRankAtLevel = Math.min(10, Math.ceil(level / 2));

  if (Array.isArray(build.spellCasters)) {
    for (const sc of build.spellCasters) {
      if (!sc || typeof sc !== 'object') continue;
      const rsc = sc as Record<string, unknown>;
      const tradRaw = String(rsc.magicTradition ?? 'arcane').toLowerCase();
      const tradition: SpellcasterProfile['tradition'] =
        tradRaw === 'divine' || tradRaw === 'occult' || tradRaw === 'primal' || tradRaw === 'innate'
          ? tradRaw
          : 'arcane';
      const abilityRaw = String(rsc.ability ?? keyAbility).toLowerCase() as AttributeKey;
      const ability: AttributeKey = ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(abilityRaw)
        ? abilityRaw
        : keyAbility;
      // Multiclass archetype casting (e.g. a Fighter with Wizard Dedication) follows the
      // archetype's Basic/Expert/Master Spellcasting feats, not the main class's slot table.
      const scNameLower = String(rsc.name ?? '').trim().toLowerCase();
      const scIsInnate =
        tradRaw === 'innate' || String(rsc.spellcastingType ?? '').toLowerCase() === 'innate';
      const featLowerAll = featNameStrings.map((f) => f.toLowerCase());
      const rawFeatLowerAll = (Array.isArray(build.feats) ? build.feats : [])
        .map((f) => (Array.isArray(f) ? String(f[0] ?? '') : typeof f === 'string' ? f : ''))
        .map((f) => f.toLowerCase());
      const isArchetypeCaster =
        !scIsInnate &&
        scNameLower.length > 0 &&
        !classLower.includes(scNameLower) &&
        !scNameLower.includes(classLower) &&
        rawFeatLowerAll.some((f) => f.startsWith(scNameLower) && f.includes('dedication'));
      if (isArchetypeCaster && isSlicedDown && !featLowerAll.some((f) => f.startsWith(scNameLower) && f.includes('dedication'))) {
        // Sliced below the level the dedication was taken: no archetype casting yet.
        continue;
      }
      const archetypeTiers = {
        basic: featLowerAll.some((f) => /^basic .*spellcasting$/.test(f) && f.includes(scNameLower)),
        expert: featLowerAll.some((f) => /^expert .*spellcasting$/.test(f) && f.includes(scNameLower)),
        master: featLowerAll.some((f) => /^master .*spellcasting$/.test(f) && f.includes(scNameLower)),
      };
      const finalSpellProf = normalizeProf(rsc.proficiency ?? 2);
      const profRank = !isSlicedDown
        ? finalSpellProf
        : isArchetypeCaster
        ? computeProfAtLevel(
            2,
            [...(archetypeTiers.expert ? [12] : []), ...(archetypeTiers.master ? [18] : [])],
            level,
            finalSpellProf
          )
        : computeProfAtLevel(profile.startProf.spell || 2, profile.spellBumpLevels, level, finalSpellProf);
      const attackBonus = attributes[ability] + profBonus(level, profRank);
      const spellDC = 10 + attackBonus;

      if (typeof rsc.focusPoints === 'number') {
        focusPointsMax = Math.max(focusPointsMax, rsc.focusPoints);
      }

      // Recognize only an exact low-level main Cleric total. Other imported
      // capacity remains opaque; a name or sanctification is not Font choice proof.
      const sourceTop=Math.ceil(sourceLevel/2);
      const explicitFontTotal=classLower==='cleric'&&
        ['cleric','cleric spellcasting','cleric (divine)'].includes(scNameLower)&&
        tradition==='divine'&&!scIsInnate&&
        String(rsc.spellcastingType??'prepared').toLowerCase()==='prepared'&&
        sourceLevel>=1&&sourceLevel<=5&&Array.isArray(rsc.perDay)&&
        rsc.perDay[sourceTop]===getStandardSlotsForRankAtLevel(sourceLevel,sourceTop,profile)+divineFontCount(sourceLevel);
      // Exact ordinary-only capacity is not school acquisition.
      const ordinaryPerDay=Array.isArray(rsc.perDay)?rsc.perDay:[];
      const explicitOrdinaryWizard=classLower==='wizard'&&
        ['wizard','wizard spellcasting','wizard (arcane)'].includes(scNameLower)&&
        tradition==='arcane'&&!scIsInnate&&
        String(rsc.spellcastingType??'prepared').toLowerCase()==='prepared'&&
        sourceLevel>=1&&sourceLevel<=5&&
        Array.from({length:sourceTop},(_,i)=>i+1).every(r=>ordinaryPerDay[r]===(sourceLevel>=2*r?3:2))&&
        ordinaryPerDay.slice(sourceTop+1).every(n=>n===0);
      const slotsMax: Record<number, number> = {};
      const slotsUsed: Record<number, number> = {};
      if (Array.isArray(rsc.perDay)) {
        rsc.perDay.forEach((count, rankIdx) => {
          if (rankIdx > 0 && typeof count === 'number' && count > 0) {
            if (isSlicedDown && isArchetypeCaster) {
              const capped = Math.min(count, getArchetypeSlotsForRankAtLevel(level, rankIdx, archetypeTiers));
              if (capped > 0) {
                slotsMax[rankIdx] = capped;
                slotsUsed[rankIdx] = 0;
              }
            } else if (isSlicedDown) {
              if (rankIdx > maxSpellRankAtLevel) return;
              const stdSlots = getStandardSlotsForRankAtLevel(level, rankIdx, profile);
              // Clerics retain Divine Font extra slots on their highest available rank
              const fontBonus =
                classLower === 'cleric' && rankIdx === maxSpellRankAtLevel ? 4 : 0;
              const capped = explicitFontTotal
                ? Math.min(count-(rankIdx===sourceTop?divineFontCount(sourceLevel):0),stdSlots)
                  +(rankIdx===maxSpellRankAtLevel?divineFontCount(level):0)
                : explicitOrdinaryWizard ? Math.min(count,level>=2*rankIdx?3:2)
                : Math.min(count, stdSlots + fontBonus);
              if (capped > 0) {
                slotsMax[rankIdx] = capped;
                slotsUsed[rankIdx] = 0;
              }
            } else {
              slotsMax[rankIdx] = count;
              slotsUsed[rankIdx] = 0;
            }
          }
        });
      }

      const spells: SpellEntry[] = [];
      const isInnate = tradition === 'innate' || String(rsc.spellcastingType ?? '').toLowerCase() === 'innate';
      if (Array.isArray(rsc.spells)) {
        for (const group of rsc.spells) {
          if (!group || typeof group !== 'object') continue;
          const rg = group as Record<string, unknown>;
          const spellRank = typeof rg.spellLevel === 'number' ? rg.spellLevel : 0;
          if (isSlicedDown && spellRank > maxSpellRankAtLevel) continue;
          if (isSlicedDown && isArchetypeCaster && spellRank > 0 && !slotsMax[spellRank]) continue;
          const list = Array.isArray(rg.list) ? rg.list : [];
          for (const spellName of list) {
            if (typeof spellName === 'string' && spellName.trim()) {
              spells.push(resolveSpellEntry(spellName, spellRank, tradition, level, false, isInnate));
            }
          }
        }
      }

      // Prepared casters: Pathbuilder lists what's in each slot under `prepared`.
      const castingType: SpellcasterProfile['castingType'] = isInnate
        ? 'innate'
        : String(rsc.spellcastingType ?? 'prepared').toLowerCase() === 'spontaneous'
        ? 'spontaneous'
        : 'prepared';
      let preparedSlots: SpellcasterProfile['preparedSlots'];
      if (castingType === 'prepared' && Array.isArray(rsc.prepared)) {
        preparedSlots = {};
        for (const group of rsc.prepared) {
          if (!group || typeof group !== 'object') continue;
          const rg = group as Record<string, unknown>;
          const r = typeof rg.spellLevel === 'number' ? rg.spellLevel : 0;
          if (r <= 0 || !slotsMax[r]) continue;
          const names = (Array.isArray(rg.list) ? rg.list : []).filter((n): n is string => typeof n === 'string' && n.trim() !== '');
          preparedSlots[r] = names.slice(0, slotsMax[r]).map((n) => ({ spellName: n, expended: false }));
          for (const n of names) {
            if (!spells.some((sp) => sp.name.toLowerCase() === n.toLowerCase())) {
              const baseRank = lookupCompendiumSpell(n)?.r;
              spells.push(resolveSpellEntry(n, baseRank && baseRank > 0 ? baseRank : r, tradition, level, false, isInnate));
            }
          }
        }
        if (Object.keys(preparedSlots).length === 0) preparedSlots = undefined;
      }
      const signatureSpells = Array.isArray(rsc.signatureSpells)
        ? rsc.signatureSpells.filter((n): n is string => typeof n === 'string')
        : undefined;

      if (!isSlicedDown || spells.length > 0 || Object.keys(slotsMax).length > 0) {
        spellcasters.push({
          ...(preparedSlots ? { preparedSlots } : {}),
          ...(signatureSpells?.length ? { signatureSpells } : {}),
          name: String(rsc.name ?? `${className} Spellcasting`),
          tradition,
          castingType,
          ability,
          attackBonus,
          spellDC,
          slotsMax,
          slotsUsed,
          spells,
        });
      }
    }
  }

  // Focus spells + Focus cantrips from build.focus
  if (build.focus && typeof build.focus === 'object') {
    const focusObj = build.focus as Record<string, unknown>;
    for (const tradKey of Object.keys(focusObj)) {
      const tradVal = focusObj[tradKey];
      if (!tradVal || typeof tradVal !== 'object') continue;
      for (const abilKey of Object.keys(tradVal as Record<string, unknown>)) {
        const block = (tradVal as Record<string, unknown>)[abilKey] as Record<string, unknown>;
        if (!block || typeof block !== 'object') continue;
        const fSpells = Array.isArray(block.focusSpells) ? block.focusSpells : [];
        const fCantrips = Array.isArray(block.focusCantrips) ? block.focusCantrips : [];
        for (const fsName of fSpells) {
          if (typeof fsName === 'string' && fsName.trim()) {
            focusSpells.push(resolveSpellEntry(fsName, Math.ceil(level / 2), 'focus', level, true, false));
            focusPointsMax = Math.max(focusPointsMax, 1);
          }
        }
        for (const fcName of fCantrips) {
          if (typeof fcName === 'string' && fcName.trim()) {
            focusSpells.push(resolveSpellEntry(fcName, 0, 'focus', level, false, false));
          }
        }
      }
    }
  }

  if (isSlicedDown && focusPointsMax > 0) {
    const focusCap = level >= 6 ? 3 : level >= 3 ? 2 : 1;
    focusPointsMax = Math.min(focusPointsMax, focusCap);
  }

  let equipment: string[] = Array.isArray(build.equipment)
    ? build.equipment.map((e) => (Array.isArray(e) ? `${e[0]}${e[1] && Number(e[1]) > 1 ? ` (×${e[1]})` : ''}` : String(e)))
    : [];
  let consumables = extractConsumables(build.equipment);

  // PF2e Wealth Audit: if imported equipment value is outside the expected band for `level`,
  // clear magic gear/runes/consumables and grant the PF2e Table 10-10 lump-sum cash stipend instead!
  let startingWealthStipendGp: number | undefined;
  let equipmentResetNote: string | undefined;
  let finalWeapons = weapons;
  let finalAc = ac;
  let finalSaves = saves;
  let finalArmorPotency=armorPotency,finalArmorResilient=resilientBonus;

  if (options?.auditEquipmentWealth !== false) {
    const gearAudit = estimatePathbuilderGearValueGp(build);
    const expectedGp = getExpectedWealthGp(level);
    const overBudget =
      gearAudit.totalGp > expectedGp * 1.5 || gearAudit.hasOverLevelRunesFor(level);
    const underBudget =
      level >= 2 &&
      gearAudit.totalGp < expectedGp * 0.25 &&
      consumables.length === 0;

    if (overBudget || underBudget) {
      startingWealthStipendGp = expectedGp;
      equipmentResetNote = overBudget
        ? `Imported gear (~${Math.round(gearAudit.totalGp).toLocaleString()} gp) exceeded Level ${level} expected wealth (${expectedGp.toLocaleString()} gp). Equipment & magic runes were cleared and ${expectedGp.toLocaleString()} gp cash was issued to your Campaign Treasury.`
        : `Imported gear (~${Math.round(gearAudit.totalGp).toLocaleString()} gp) was below Level ${level} expected wealth (${expectedGp.toLocaleString()} gp). Equipment was reset and ${expectedGp.toLocaleString()} gp cash was issued to your Campaign Treasury.`;

      // Strip weapon potency/striking/property runes down to mundane base weapons
      finalWeapons = weapons.map((w) => {
        const cleanName = w.name
          .replace(/^\+\d+\s+/i, '')
          .replace(/\b(major|greater)\s+striking\s+/gi, '')
          .replace(/\bstriking\s+/gi, '')
          .trim();
        const hadPotMatch = w.name.match(/^\+(\d+)\s+/);
        const strippedPot = w.potency ?? (hadPotMatch ? parseInt(hadPotMatch[1], 10) : 0);
        return {
          ...w,
          name: cleanName || w.name,
          attackBonus: w.attackBonus - strippedPot,
          potency:0,
          striking:0,
          damageDice: 1,
          propertyRunes: [],
        };
      });

      // Strip armor potency/resilient bonuses so player re-equips fairly with their cash stipend
      const armorPotToStrip=armorPotency;
      const resilientToStrip=resilientBonus;
      finalArmorPotency=0;finalArmorResilient=0;
      if (armorPotToStrip > 0) {
        finalAc = Math.max(10 + attributes.dex, finalAc - armorPotToStrip);
      }
      if (resilientToStrip > 0) {
        finalSaves = {
          fortitude: finalSaves.fortitude - resilientToStrip,
          reflex: finalSaves.reflex - resilientToStrip,
          will: finalSaves.will - resilientToStrip,
        };
      }

      consumables = [];
      equipment = [
        'Wayfinder',
        'Mundane Adventurer’s Kit',
        `${expectedGp.toLocaleString()} gp Starting Cash Stipend (credited to Treasury)`,
      ];
    }
  }

  const languages: string[] = Array.isArray(build.languages) ? build.languages.map(String) : ['Common'];
  const colorIdx =
    Math.abs(
      String(build.name ?? 'Agent')
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % PORTRAIT_COLORS.length;

  // Import Pathbuilder 2e Pets (Animal Companions, Eidolons, Familiars) + Class/Feat Auto-Detection
  const companions: CompanionProfile[] = [];
  let explicitEidolonPet=false;
  if (Array.isArray(build.pets)) {
    for (const rawPet of build.pets) {
      if (!rawPet || typeof rawPet !== 'object') continue;
      const p = rawPet as Record<string, unknown>;
      const pType = String(p.type ?? '').toLowerCase();
      const pName = p.name ? String(p.name) : undefined;
      const pAnimal = String(p.animal ?? p.specific ?? p.subtype ?? 'Wolf');
      if (pType.includes('eidolon')) {
        explicitEidolonPet=true;
        const eidolon=acquireNativeEidolon(className,pAnimal,level,maxHp,companions,pName);
        if(eidolon) companions.push(eidolon);
        else report.warnings.push('Eidolon not acquired: unsupported owner, duplicate eidolon or unsupported preset '+pAnimal+'. Review manually.');
      } else if (pType.includes('familiar')) {
        companions.push(createFamiliar(level, finalAc, pName ?? 'Familiar'));
      } else if (pType.includes('animal') || pType.includes('companion') || pType.includes('construct')) {
        companions.push(
          createAnimalCompanion(pAnimal, level, {
            name: pName,
            isMature:
              level >= 4 &&
              (Boolean(p.mature) || allFeatureLower.some((t) => t.includes('mature animal companion'))),
            isMount: pAnimal.toLowerCase().includes('horse') || pAnimal.toLowerCase().includes('drake'),
          })
        );
      }
    }
  }

  // Fallback auto-detection when Pathbuilder JSON omits build.pets
  if (classLower === 'summoner' && !explicitEidolonPet && !companions.some((c) => c.kind === 'eidolon')) {
    const eidSub = specials.find((s) => s.toLowerCase().includes('eidolon'));
    const eidolon=acquireNativeEidolon(className,eidSub ?? 'Dragon Eidolon',level,maxHp,companions);
    if(eidolon) companions.push(eidSub ? eidolon : {...eidolon,eidolonArmorBase:undefined});
    if(!eidSub) report.warnings.push('Eidolon subtype not supplied; legacy Dragon preset is a placeholder, not a confirmed selection.');
    else if(!eidolon) report.warnings.push('Unrecognized eidolon subtype '+eidSub+'; review manually.');
  }
  if (
    !companions.some((c) => c.kind === 'animal_companion') &&
    allFeatureLower.some(
      (t) =>
        t.includes('animal companion') ||
        t.includes('beastmaster dedication') ||
        t.includes('cavalier dedication')
    )
  ) {
    const isCavalier = allFeatureLower.some((t) => t.includes('cavalier'));
    companions.push(
      createAnimalCompanion(isCavalier ? 'Horse' : 'Wolf', level, {
        isMature: level >= 4 && allFeatureLower.some((t) => t.includes('mature')),
        isMount: isCavalier,
      })
    );
  }
  if (
    !companions.some((c) => c.kind === 'familiar') &&
    allFeatureLower.some((t) => t === 'familiar' || t.includes('enhanced familiar') || t.includes('witch'))
  ) {
    companions.push(createFamiliar(level, finalAc));
  }

  // ---- Import report: what the GM should look at ----
  for (const ft of importedFeats) {
    if (ft.ruleStatus === 'custom') report.needsAdjudication.push(ft.name);
  }
  for (const sp of [...spellcasters.flatMap((sc) => sc.spells), ...focusSpells]) {
    if (sp.ruleStatus === 'custom') report.needsAdjudication.push(`${sp.name} (spell)`);
  }
  const faSlots = getFreeArchetypeSlotCount(level);
  const faCount = report.freeArchetypeFeats.length;
  if (options?.freeArchetype === true) {
    if (faCount === 0 && faSlots > 0) {
      report.warnings.push(
        `This campaign uses Free Archetype, but the export has no free archetype feats. Turn on Free Archetype in Pathbuilder's options and re-export (expected ${faSlots} at level ${level}).`
      );
    } else if (faCount < faSlots) {
      report.warnings.push(
        `Free Archetype: ${faCount} of ${faSlots} free archetype feat slots are filled at level ${level}.`
      );
    } else if (faCount > faSlots) {
      report.warnings.push(
        `Free Archetype: ${faCount} free archetype feats but only ${faSlots} slots at level ${level}.`
      );
    }
    if (faCount > 0 && !importedFeats.some((f) => f.isFreeArchetype && isDedicationName(f.name))) {
      report.warnings.push('Free Archetype: no dedication feat is in a free archetype slot.');
    }
  } else if (options?.freeArchetype === false && faCount > 0) {
    report.warnings.push(
      `This character uses Free Archetype (${faCount} feat${faCount === 1 ? '' : 's'}), but this campaign doesn't. The feats are kept; remove them or turn on Free Archetype for the campaign.`
    );
  }

  return {
    id: `pc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: 'pathbuilder',
    pathbuilderId,
    pathbuilderBlueprint: {
      rawBuild: build,
      sourceLevel,
      autoSyncLevel: options?.autoSyncLevel ?? isSlicedDown,
      fighterWeaponGroup: confirmedFighterGroup,
      clericDoctrine: confirmedDoctrine,
    },
    lastUpdatedAt: new Date().toISOString(),
    name: String(build.name ?? 'Unnamed Pathfinder'),
    ancestry,
    heritage,
    background: String(build.background ?? 'Field Commissioned'),
    className,
    fighterWeaponGroup: level >= 5 ? confirmedFighterGroup : undefined,
    subclass: confirmedDoctrine,
    level,
    xp: isSlicedDown ? 0 : typeof build.xp === 'number' ? build.xp : 0,
    faction: 'Grand Archive',
    sanctification: 'None',
    vision,
    keyAbility,
    attributes,
    maxHp,
    currentHp: maxHp,
    tempHp: 0,
    ac: finalAc,
    armorPotency:importedArmor.ambiguous?undefined:finalArmorPotency,
    armorResilient:importedArmor.ambiguous?undefined:finalArmorResilient,
    speedFt,
    perception,
    classDC,
    saves: finalSaves,
    skills,
    lores,
    weapons: finalWeapons,
    shield,
    spellcasters,
    focusPointsMax,
    focusPointsCurrent: focusPointsMax,
    focusSpells,
    rituals,
    feats: importedFeats,
    specials,
    languages,
    equipment,
    passiveItemBase:'pathbuilder-skill-perception-v1',
    passiveSaveBase:importedArmor.ambiguous?undefined:'pathbuilder-resilient-v1',
    consumables,
    heroPoints: 1,
    hasReactiveStrike,
    hasShieldBlock,
    hasNimbleDodge,
    hasChampionsReaction,
    hasBattleMedicine,
    hasGangUp,
    hasCatFall,
    hasBravery,
    sneakAttackDice,
    sneakAttackDie,
    rangerEdge,
    explorationActivity: 'Scout',
    portraitColor: PORTRAIT_COLORS[colorIdx],
    physicalDescription: bio?.physicalDescription?.trim() || '',
    backgroundSummary: bio?.backgroundSummary?.trim() || '',
    personalHooks: bio?.personalHooks?.trim() || '',
    companions,
    sessionsPlayed: [],
    startingWealthStipendGp,
    equipmentResetNote,
    importReport: report,
  };
}

/**
 * Re-slices a character with a stored Pathbuilder blueprint to any target level (1..sourceLevel),
 * preserving identity, bio, faction, portraits, session history, XP, and active consumables.
 */
export function sliceCharacterFromBlueprint(
  existing: CharacterSheet,
  targetLevel: number
): CharacterSheet {
  const bp = existing.pathbuilderBlueprint;
  if (!bp || !bp.rawBuild) return existing;
  const clampedTarget = Math.max(1, Math.min(bp.sourceLevel, Math.trunc(targetLevel)));
  const rebuilt = parsePathbuilderJson(
    { build: bp.rawBuild },
    existing.pathbuilderId,
    {
      physicalDescription: existing.physicalDescription,
      backgroundSummary: existing.backgroundSummary,
      personalHooks: existing.personalHooks,
    },
    { targetLevel: clampedTarget, autoSyncLevel: bp.autoSyncLevel, auditEquipmentWealth: false, fighterWeaponGroup: bp.fighterWeaponGroup, clericDoctrine: bp.clericDoctrine }
  );

  // Preserve custom companion portraits if names match
  const mergedCompanions = rebuilt.companions?.map((rc) => {
    const match = existing.companions?.find(
      (ec) => ec.name.toLowerCase() === rc.name.toLowerCase() || ec.kind === rc.kind
    );
    return match ? { ...rc, id: match.id, portraitUrl: match.portraitUrl ?? rc.portraitUrl, tokenArtRequest: match.tokenArtRequest } : rc;
  });

  return preserveCampaignCharacterState(existing, {
    ...rebuilt,
    id: existing.id,
    pathbuilderId: existing.pathbuilderId,
    pathbuilderBlueprint: bp,
    faction: existing.faction,
    sanctification: existing.sanctification ?? rebuilt.sanctification,
    portraitColor: existing.portraitColor,
    portraitUrl: existing.portraitUrl,
    tokenArtRequest: existing.tokenArtRequest,
    physicalDescription: existing.physicalDescription,
    backgroundSummary: existing.backgroundSummary,
    personalHooks: existing.personalHooks,
    explorationActivity: existing.explorationActivity,
    sessionsPlayed: existing.sessionsPlayed,
    xp: existing.xp,
    heroPoints: existing.heroPoints,
    consumables: existing.consumables.length > 0 ? existing.consumables : rebuilt.consumables,
    companions: mergedCompanions,
    downtimeCompletedSession: existing.downtimeCompletedSession,
    pendingLevelUp: existing.pendingLevelUp,
    lastUpdatedAt: new Date().toISOString(),
  });
}

/**
 * Merges a freshly imported Pathbuilder 2e build onto an EXISTING character,
 * updating all mechanics while preserving ID, custom bio/description, faction,
 * portrait color, and session history — and returns a clear Before -> After diff!
 */
export function computePathbuilderUpdateMerge(
  existing: CharacterSheet,
  incoming: CharacterSheet
): { merged: CharacterSheet; diffs: CharacterDiffItem[] } {
  const diffs: CharacterDiffItem[] = [];

  if (existing.level !== incoming.level) {
    diffs.push({ field: 'Level', before: `Level ${existing.level}`, after: `Level ${incoming.level}` });
  }
  if (existing.pathbuilderBlueprint?.clericDoctrine !== incoming.pathbuilderBlueprint?.clericDoctrine) {
    diffs.push({ field: 'Confirmed Cleric doctrine', before: existing.pathbuilderBlueprint?.clericDoctrine ?? 'Not confirmed', after: incoming.pathbuilderBlueprint?.clericDoctrine ?? 'Not confirmed' });
  }
  if (existing.saves.fortitude !== incoming.saves.fortitude) {
    diffs.push({ field: 'Fortitude', before: String(existing.saves.fortitude), after: String(incoming.saves.fortitude) });
  }
  if (existing.hasShieldBlock !== incoming.hasShieldBlock) {
    diffs.push({ field: 'Shield Block', before: existing.hasShieldBlock ? 'Available' : 'Not acquired', after: incoming.hasShieldBlock ? 'Available' : 'Not acquired' });
  }
  if (existing.maxHp !== incoming.maxHp) {
    diffs.push({ field: 'Max HP', before: `${existing.maxHp} HP`, after: `${incoming.maxHp} HP` });
  }
  if (existing.ac !== incoming.ac) {
    diffs.push({ field: 'Armor Class', before: `AC ${existing.ac}`, after: `AC ${incoming.ac}` });
  }
  if (existing.perception !== incoming.perception) {
    diffs.push({ field: 'Perception', before: `+${existing.perception}`, after: `+${incoming.perception}` });
  }

  const oldFeatNames = new Set(existing.feats.map((f) => f.name));
  const addedFeats = incoming.feats.filter((f) => !oldFeatNames.has(f.name)).map((f) => f.name);
  if (addedFeats.length > 0) {
    diffs.push({ field: 'New Feats', before: `${existing.feats.length} feats`, after: `+${addedFeats.join(', ')}` });
  }

  const oldSpells = new Set(
    [...existing.spellcasters.flatMap((s) => s.spells), ...existing.focusSpells].map((sp) => sp.name)
  );
  const newSpells = [...incoming.spellcasters.flatMap((s) => s.spells), ...incoming.focusSpells]
    .filter((sp) => !oldSpells.has(sp.name))
    .map((sp) => sp.name);
  if (newSpells.length > 0) {
    diffs.push({ field: 'New Spells', before: `${oldSpells.size} spells`, after: `+${newSpells.join(', ')}` });
  }

  const oldWeapons = existing.weapons.map((w) => `${w.name} (+${w.attackBonus})`).join(', ');
  const newWeapons = incoming.weapons.map((w) => `${w.name} (+${w.attackBonus})`).join(', ');
  if (oldWeapons !== newWeapons) {
    diffs.push({ field: 'Weapons', before: oldWeapons, after: newWeapons });
  }

  if (diffs.length === 0) {
    diffs.push({ field: 'Sync Status', before: 'Up to date', after: 'No mechanical stat changes detected' });
  }

  const merged: CharacterSheet = {
    ...incoming,
    id: existing.id,
    pathbuilderId: incoming.pathbuilderId ?? existing.pathbuilderId,
    pathbuilderBlueprint: incoming.pathbuilderBlueprint ?? existing.pathbuilderBlueprint,
    faction: existing.faction,
    portraitColor: existing.portraitColor,
    portraitUrl: existing.portraitUrl,
    tokenArtRequest: existing.tokenArtRequest,
    physicalDescription: existing.physicalDescription,
    backgroundSummary: existing.backgroundSummary,
    personalHooks: existing.personalHooks,
    companions: incoming.companions?.length ? incoming.companions.map(comp => {
      const old = existing.companions?.find(c => c.name.toLowerCase() === comp.name.toLowerCase() && c.kind === comp.kind);
      return old ? { ...comp, id: old.id, portraitUrl: old.portraitUrl ?? comp.portraitUrl, tokenArtRequest: old.tokenArtRequest } : comp;
    }) : existing.companions,
    explorationActivity: existing.explorationActivity,
    sessionsPlayed: existing.sessionsPlayed,
    lastUpdatedAt: new Date().toISOString(),
  };

  diffs.push({ field: 'Campaign inventory & resources', before: 'Current campaign state', after: 'Preserved; new planned equipment is not granted automatically' });
  return { merged: preserveCampaignCharacterState(existing, merged), diffs };
}

/**
 * Full 14-Hero Pathfinder Society Iconic Starter Roster (all Level 2)
 * so players immediately have a balanced Level 2 squad and can swap
 * any Iconic into their active party out of the box.
 */
export function createStarterRoster(): CharacterSheet[] {
  const valeros: CharacterSheet = {
    id: 'iconic-valeros',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Valeros',
    ancestry: 'Human',
    heritage: 'Versatile Human',
    background: 'Farmhand',
    className: 'Fighter',
    subclass: 'Sword & Shield',
    level: 2,
    xp: 0,
    faction: "Envoy's Alliance",
    sanctification: 'None',
    vision: 'normal',
    keyAbility: 'str',
    attributes: { str: 4, dex: 2, con: 2, int: 0, wis: 1, cha: 1 },
    maxHp: 32,
    currentHp: 32,
    tempHp: 0,
    ac: 19,
    speedFt: 25,
    perception: 7,
    classDC: 18,
    saves: { fortitude: 8, reflex: 8, will: 5 },
    skills: {
      acrobatics: { modifier: 2, profRank: 0 },
      arcana: { modifier: 0, profRank: 0 },
      athletics: { modifier: 8, profRank: 2 },
      crafting: { modifier: 4, profRank: 2 },
      deception: { modifier: 1, profRank: 0 },
      diplomacy: { modifier: 5, profRank: 2 },
      intimidation: { modifier: 5, profRank: 2 },
      medicine: { modifier: 1, profRank: 0 },
      nature: { modifier: 1, profRank: 0 },
      occultism: { modifier: 0, profRank: 0 },
      performance: { modifier: 1, profRank: 0 },
      religion: { modifier: 1, profRank: 0 },
      society: { modifier: 0, profRank: 0 },
      stealth: { modifier: 1, profRank: 0 },
      survival: { modifier: 5, profRank: 2 },
      thievery: { modifier: 2, profRank: 0 },
    },
    lores: [
      { name: 'Warfare Lore', modifier: 4, profRank: 2 },
      { name: 'Alcohol Lore', modifier: 4, profRank: 2 },
    ],
    weapons: [
      {
        id: 'val-longsword',
        name: '+1 Longsword',
        group: 'sword',
        attackBonus: 11,
        damageDice: 1,
        damageDie: 8,
        damageBonus: 4,
        damageType: 'slashing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Versatile P'],
      },
      {
        id: 'val-shortbow',
        name: 'Shortbow',
        group: 'bow',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 60,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Deadly d10'],
      },
    ],
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    spellcasters: [],
    focusPointsMax: 0,
    focusPointsCurrent: 0,
    focusSpells: [],
    rituals: [],
    feats: [
      classifyImportedFeat('Reactive Strike', 'Feature', 1),
      classifyImportedFeat('Shield Block', 'General', 1),
      classifyImportedFeat('Sudden Charge', 'Class', 1),
      classifyImportedFeat('Vicious Swing', 'Class', 1),
      classifyImportedFeat('Intimidating Glare', 'Skill', 1),
      classifyImportedFeat('Bravery', 'Feature', 2),
    ],
    specials: ['Expert Martial Weapons', 'Bravery'],
    languages: ['Common', 'Varisian'],
    equipment: ['Breastplate', 'Steel Shield', '+1 Longsword', 'Shortbow', 'Wayfinder', 'Minor Healing Potion (×2)'],
    consumables: [
      { id: 'val-pot', name: 'Minor Healing Potion', quantity: 2, usedThisSession: 0, category: 'potion', healFormula: '1d8', effectNote: 'Restores 1d8 HP (1◆ Interact).' },
    ],
    heroPoints: 1,
    hasReactiveStrike: true,
    hasShieldBlock: true,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: true,
    sneakAttackDice: 0,
    explorationActivity: 'Defend',
    portraitColor: '#C87B36',
    physicalDescription: 'Broad-shouldered Andoran veteran with tousled brown hair, scarred knuckles, and a dented breastplate polished every dawn.',
    backgroundSummary: 'Left his family farm in Andoran to chase adventure across the Inner Sea, earning a reputation as a loyal shield-brother and frequent tavern patron.',
    personalHooks: 'Owes a quiet favor to an Absalom dockmaster and never leaves a fellow Pathfinder behind.',
    sessionsPlayed: [],
  };

  const kyra: CharacterSheet = {
    id: 'iconic-kyra',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Kyra',
    ancestry: 'Human',
    heritage: 'Skilled Human',
    background: 'Acolyte',
    className: 'Cleric',
    subclass: 'Warpriest of Sarenrae',
    level: 2,
    xp: 0,
    faction: 'Radiant Oath',
    sanctification: 'Holy',
    vision: 'normal',
    keyAbility: 'wis',
    attributes: { str: 3, dex: 1, con: 2, int: 0, wis: 4, cha: 2 },
    maxHp: 28,
    currentHp: 28,
    tempHp: 0,
    ac: 18,
    speedFt: 25,
    perception: 8,
    classDC: 18,
    saves: { fortitude: 8, reflex: 5, will: 10 },
    skills: {
      acrobatics: { modifier: 1, profRank: 0 },
      arcana: { modifier: 0, profRank: 0 },
      athletics: { modifier: 7, profRank: 2 },
      crafting: { modifier: 0, profRank: 0 },
      deception: { modifier: 2, profRank: 0 },
      diplomacy: { modifier: 6, profRank: 2 },
      intimidation: { modifier: 2, profRank: 0 },
      medicine: { modifier: 8, profRank: 2 },
      nature: { modifier: 4, profRank: 0 },
      occultism: { modifier: 0, profRank: 0 },
      performance: { modifier: 2, profRank: 0 },
      religion: { modifier: 8, profRank: 2 },
      society: { modifier: 4, profRank: 2 },
      stealth: { modifier: 0, profRank: 0 },
      survival: { modifier: 4, profRank: 0 },
      thievery: { modifier: 1, profRank: 0 },
    },
    lores: [{ name: 'Sarenrae Lore', modifier: 4, profRank: 2 }],
    weapons: [
      {
        id: 'kyra-scimitar',
        name: 'Scimitar',
        group: 'sword',
        attackBonus: 7,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 3,
        damageType: 'slashing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Forceful', 'Sweep'],
      },
    ],
    shield: { name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20, currentHp: 20 },
    spellcasters: [
      {
        name: 'Divine Prepared Spells',
        tradition: 'divine',
        castingType: 'prepared',
        ability: 'wis',
        attackBonus: 8,
        spellDC: 18,
        slotsMax: { 1: 7 },
        slotsUsed: { 1: 0 },
        spells: [
          resolveSpellEntry('Light', 0, 'divine', 2),
          resolveSpellEntry('Vitality Lash', 0, 'divine', 2),
          resolveSpellEntry('Shield', 0, 'divine', 2),
          resolveSpellEntry('Heal', 1, 'divine', 2),
          resolveSpellEntry('Bless', 1, 'divine', 2),
          resolveSpellEntry('Fear', 1, 'divine', 2),
        ],
      },
    ],
    focusPointsMax: 1,
    focusPointsCurrent: 1,
    focusSpells: [resolveSpellEntry('Fire Ray', 1, 'focus', 2, true)],
    rituals: [],
    feats: [
      classifyImportedFeat('Shield Block', 'General', 1),
      classifyImportedFeat('Battle Medicine', 'Skill', 1),
      classifyImportedFeat('Healing Hands', 'Class', 2),
      classifyImportedFeat('Domain Initiate', 'Class', 1, 'Fire'),
    ],
    specials: ['Remastered Divine Font (4× Heal)', 'Holy Sanctification'],
    languages: ['Common', 'Kelish'],
    equipment: ['Chain Mail', 'Steel Shield', 'Scimitar', 'Healer’s Toolkit', 'Scroll of Bless', 'Wayfinder'],
    consumables: [
      { id: 'kyra-scr', name: 'Scroll of Bless', quantity: 1, usedThisSession: 0, category: 'scroll', effectNote: 'Casts Bless without expending a spell slot.' },
    ],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: true,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: true,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    explorationActivity: 'Detect Magic',
    portraitColor: '#D4A24C',
    physicalDescription: 'Qadiran priestess draped in sun-gold linen over mail, bearing Sarenrae’s ankh and a keenly balanced curved blade.',
    backgroundSummary: 'Survived a cult raid on her desert village as a child and swore to bring both Sarenrae’s mercy and swift solar justice to the oppressed.',
    personalHooks: 'Seeks whispers of lost Dawnflower shrines buried beneath the Cairnlands.',
    sessionsPlayed: [],
  };

  const ezren: CharacterSheet = {
    id: 'iconic-ezren',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Ezren',
    ancestry: 'Human',
    heritage: 'Versatile Human',
    background: 'Scholar',
    className: 'Wizard',
    subclass: 'School of Battle Magic',
    level: 2,
    xp: 0,
    faction: 'Grand Archive',
    sanctification: 'None',
    vision: 'normal',
    keyAbility: 'int',
    attributes: { str: 0, dex: 2, con: 2, int: 4, wis: 2, cha: 0 },
    maxHp: 24,
    currentHp: 24,
    tempHp: 0,
    ac: 16,
    speedFt: 25,
    perception: 6,
    classDC: 18,
    saves: { fortitude: 6, reflex: 6, will: 8 },
    skills: {
      acrobatics: { modifier: 2, profRank: 0 },
      arcana: { modifier: 8, profRank: 2 },
      athletics: { modifier: 0, profRank: 0 },
      crafting: { modifier: 8, profRank: 2 },
      deception: { modifier: 0, profRank: 0 },
      diplomacy: { modifier: 4, profRank: 2 },
      intimidation: { modifier: 0, profRank: 0 },
      medicine: { modifier: 2, profRank: 0 },
      nature: { modifier: 6, profRank: 2 },
      occultism: { modifier: 8, profRank: 2 },
      performance: { modifier: 0, profRank: 0 },
      religion: { modifier: 6, profRank: 2 },
      society: { modifier: 8, profRank: 2 },
      stealth: { modifier: 2, profRank: 0 },
      survival: { modifier: 2, profRank: 0 },
      thievery: { modifier: 2, profRank: 0 },
    },
    lores: [
      { name: 'Academia Lore', modifier: 8, profRank: 2 },
      { name: 'Absalom Lore', modifier: 8, profRank: 2 },
    ],
    weapons: [
      {
        id: 'ez-staff',
        name: 'Bonded Cane',
        group: 'club',
        attackBonus: 4,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'bludgeoning',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Two-Hand d8'],
      },
    ],
    spellcasters: [
      {
        name: 'Arcane Prepared Spells',
        tradition: 'arcane',
        castingType: 'prepared',
        ability: 'int',
        attackBonus: 8,
        spellDC: 18,
        slotsMax: { 1: 4 },
        slotsUsed: { 1: 0 },
        spells: [
          resolveSpellEntry('Electric Arc', 0, 'arcane', 2),
          resolveSpellEntry('Ignition', 0, 'arcane', 2),
          resolveSpellEntry('Light', 0, 'arcane', 2),
          resolveSpellEntry('Shield', 0, 'arcane', 2),
          resolveSpellEntry('Force Barrage', 1, 'arcane', 2),
          resolveSpellEntry('Breathe Fire', 1, 'arcane', 2),
          resolveSpellEntry('Runic Weapon', 1, 'arcane', 2),
          resolveSpellEntry('Grease', 1, 'arcane', 2),
          resolveSpellEntry('Summon Construct', 1, 'arcane', 2),
        ],
      },
    ],
    focusPointsMax: 1,
    focusPointsCurrent: 1,
    focusSpells: [resolveSpellEntry('Force Bolt', 1, 'focus', 2, true)],
    rituals: [],
    feats: [
      classifyImportedFeat('Reach Spell', 'Class', 1),
      classifyImportedFeat('Recognize Spell', 'Skill', 1),
      classifyImportedFeat('Arcane Sense', 'Skill', 1),
      classifyImportedFeat('Quick Identification', 'Skill', 2),
    ],
    specials: ['Drain Bonded Item', 'School of Battle Magic Curriculum'],
    languages: ['Common', 'Draconic', 'Elven', 'Thassilonian'],
    equipment: ['Spellbook', 'Bonded Cane', 'Scroll of Force Barrage', 'Wayfinder'],
    consumables: [
      { id: 'ez-scr', name: 'Scroll of Force Barrage', quantity: 1, usedThisSession: 0, category: 'scroll', effectNote: 'Casts Rank 1 Force Barrage.' },
    ],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    explorationActivity: 'Investigate',
    portraitColor: '#4B86B4',
    physicalDescription: 'Silver-bearded Absalom scholar in ink-stained slate robes, spectacles perched low, carrying a brass-shod cane.',
    backgroundSummary: 'Came to wizardry later in life after uncovering a political frame-up against his merchant father; joined the Grand Archive to preserve forgotten truth.',
    personalHooks: 'Archivist Tessa Vane once disputed his treatise on Azlanti astrolabes.',
    sessionsPlayed: [],
  };

  const merisiel: CharacterSheet = {
    id: 'iconic-merisiel',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Merisiel',
    ancestry: 'Elf',
    heritage: 'Cavern Elf',
    background: 'Urchin',
    className: 'Rogue',
    subclass: 'Thief Racket',
    level: 2,
    xp: 0,
    faction: 'Horizon Hunters',
    sanctification: 'None',
    vision: 'darkvision',
    keyAbility: 'dex',
    attributes: { str: 1, dex: 4, con: 1, int: 1, wis: 1, cha: 2 },
    maxHp: 24,
    currentHp: 24,
    tempHp: 0,
    ac: 19,
    speedFt: 30,
    perception: 7,
    classDC: 18,
    saves: { fortitude: 5, reflex: 10, will: 7 },
    skills: {
      acrobatics: { modifier: 8, profRank: 2 },
      arcana: { modifier: 1, profRank: 0 },
      athletics: { modifier: 5, profRank: 2 },
      crafting: { modifier: 1, profRank: 0 },
      deception: { modifier: 6, profRank: 2 },
      diplomacy: { modifier: 6, profRank: 2 },
      intimidation: { modifier: 6, profRank: 2 },
      medicine: { modifier: 1, profRank: 0 },
      nature: { modifier: 1, profRank: 0 },
      occultism: { modifier: 1, profRank: 0 },
      performance: { modifier: 2, profRank: 0 },
      religion: { modifier: 1, profRank: 0 },
      society: { modifier: 5, profRank: 2 },
      stealth: { modifier: 10, profRank: 4 },
      survival: { modifier: 5, profRank: 2 },
      thievery: { modifier: 10, profRank: 4 },
    },
    lores: [{ name: 'Underworld Lore', modifier: 5, profRank: 2 }],
    weapons: [
      {
        id: 'mer-rapier',
        name: 'Rapier',
        group: 'sword',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 4,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Deadly d8', 'Disarm', 'Finesse'],
      },
      {
        id: 'mer-shortbow',
        name: 'Shortbow',
        group: 'bow',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 60,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Deadly d10'],
      },
    ],
    spellcasters: [],
    focusPointsMax: 0,
    focusPointsCurrent: 0,
    focusSpells: [],
    rituals: [],
    feats: [
      classifyImportedFeat('Nimble Dodge', 'Class', 1),
      classifyImportedFeat('Mobility', 'Class', 2),
      classifyImportedFeat('Cat Fall', 'Skill', 1),
      classifyImportedFeat('Tumble Behind', 'Class', 1),
      classifyImportedFeat('Surprise Attack', 'Feature', 1),
    ],
    specials: ['Sneak Attack (1d6)', 'Thief Racket (DEX to Damage)', 'Darkvision'],
    languages: ['Common', 'Elven', 'Varisian'],
    equipment: ['Leather Armor', 'Rapier', 'Shortbow', 'Thieves’ Toolkit', 'Minor Elixir of Life', 'Wayfinder'],
    consumables: [
      { id: 'mer-elix', name: 'Minor Elixir of Life', quantity: 1, usedThisSession: 0, category: 'elixir', healFormula: '1d6', effectNote: 'Restores 1d6 HP (+1 vs diseases/poisons).' },
    ],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: true,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: true,
    hasBravery: false,
    sneakAttackDice: 1,
    explorationActivity: 'Avoid Notice',
    portraitColor: '#4A9368',
    physicalDescription: 'Lithe white-haired elf in dark tailored leathers with a dozen hidden knives and a grin sharpened in Varisian alleys.',
    backgroundSummary: 'Grew up dodging dockside gangs and corrupt watchmen across Varisia before finding a family of sorts in the Pathfinder Society.',
    personalHooks: 'Recognizes Aspis smuggling codes from her years working the Puddles district docks.',
    sessionsPlayed: [],
  };

  // Reserve Agent #5 (Level 2 Dwarven Ranger) so swapping & testing 4-PC party rules works out of the box!
  const harsk: CharacterSheet = {
    id: 'iconic-harsk',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Harsk',
    ancestry: 'Dwarf',
    heritage: 'Rock Dwarf',
    background: 'Scout',
    className: 'Ranger',
    subclass: 'Flurry Edge',
    level: 2,
    xp: 0,
    faction: 'Vigilant Seal',
    sanctification: 'None',
    vision: 'darkvision',
    keyAbility: 'dex',
    attributes: { str: 2, dex: 4, con: 2, int: 0, wis: 2, cha: -1 },
    maxHp: 34,
    currentHp: 34,
    tempHp: 0,
    ac: 19,
    speedFt: 20,
    perception: 8,
    classDC: 18,
    saves: { fortitude: 8, reflex: 10, will: 6 },
    skills: {
      acrobatics: { modifier: 4, profRank: 0 },
      arcana: { modifier: 0, profRank: 0 },
      athletics: { modifier: 6, profRank: 2 },
      crafting: { modifier: 4, profRank: 2 },
      deception: { modifier: -1, profRank: 0 },
      diplomacy: { modifier: -1, profRank: 0 },
      intimidation: { modifier: -1, profRank: 0 },
      medicine: { modifier: 6, profRank: 2 },
      nature: { modifier: 6, profRank: 2 },
      occultism: { modifier: 0, profRank: 0 },
      performance: { modifier: -1, profRank: 0 },
      religion: { modifier: 2, profRank: 0 },
      society: { modifier: 0, profRank: 0 },
      stealth: { modifier: 8, profRank: 2 },
      survival: { modifier: 6, profRank: 2 },
      thievery: { modifier: 4, profRank: 0 },
    },
    lores: [{ name: 'Tea Lore', modifier: 4, profRank: 2 }],
    weapons: [
      {
        id: 'harsk-xbow',
        name: 'Heavy Crossbow',
        group: 'crossbow',
        attackBonus: 8,
        damageDice: 1,
        damageDie: 10,
        damageBonus: 0,
        damageType: 'piercing',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 120,
        reachFt: 5,
        reload: 2,
        loaded: true,
        traits: ['Crossbow'],
      },
      {
        id: 'harsk-axe',
        name: 'Battle Axe',
        group: 'axe',
        attackBonus: 6,
        damageDice: 1,
        damageDie: 8,
        damageBonus: 2,
        damageType: 'slashing',
        propertyRunes: [],
        isRanged: false,
        reachFt: 5,
        reload: 0,
        loaded: true,
        traits: ['Sweep'],
      },
    ],
    spellcasters: [],
    focusPointsMax: 0,
    focusPointsCurrent: 0,
    focusSpells: [],
    rituals: [],
    feats: [
      classifyImportedFeat('Hunt Prey', 'Feature', 1),
      classifyImportedFeat('Hunted Shot', 'Class', 1),
      classifyImportedFeat('Animal Companion', 'Class', 1),
      classifyImportedFeat('Battle Medicine', 'Skill', 1),
      classifyImportedFeat('Quick Draw', 'Class', 2),
      classifyImportedFeat('Terrain Stalker', 'Skill', 2),
    ],
    specials: ['Flurry Edge', 'Darkvision', 'Animal Companion (Bramble)'],
    languages: ['Common', 'Dwarven'],
    equipment: ['Studded Leather', 'Heavy Crossbow', 'Battle Axe', 'Teapot', 'Wayfinder'],
    consumables: [],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: true,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    rangerEdge: 'flurry',
    explorationActivity: 'Scout',
    portraitColor: '#B84A4A',
    physicalDescription: 'Gravel-voiced dwarf with a copper-braided beard, heavy crossbow slung across his shoulders, and a tin of bitter mountain tea.',
    backgroundSummary: 'Swore off ale after failing to save his brother’s border patrol from giants; now tracks threats relentlessly for the Vigilant Seal.',
    personalHooks: 'Knows rare herbal blends and can spot a nervous tea-house regular from across the room.',
    companions: [createAnimalCompanion('Badger', 2, { name: 'Bramble', isMature: false })],
    sessionsPlayed: [],
  };

  // Reserve Agent #6 (Level 2 Summoner with Aurex, Dragon Eidolon) so Eidolons & Summon Minions work immediately!
  const talia: CharacterSheet = {
    id: 'iconic-talia',
    source: 'iconic',
    lastUpdatedAt: new Date().toISOString(),
    name: 'Talia',
    ancestry: 'Human',
    heritage: 'Versatile Human',
    background: 'Emissary',
    className: 'Summoner',
    subclass: 'Dragon Eidolon',
    level: 2,
    xp: 0,
    faction: 'Grand Archive',
    sanctification: 'None',
    vision: 'normal',
    keyAbility: 'cha',
    attributes: { str: 0, dex: 2, con: 2, int: 1, wis: 1, cha: 4 },
    maxHp: 32,
    currentHp: 32,
    tempHp: 0,
    ac: 17,
    speedFt: 25,
    perception: 5,
    classDC: 18,
    saves: { fortitude: 8, reflex: 6, will: 7 },
    skills: {
      acrobatics: { modifier: 2, profRank: 0 },
      arcana: { modifier: 5, profRank: 2 },
      athletics: { modifier: 0, profRank: 0 },
      crafting: { modifier: 1, profRank: 0 },
      deception: { modifier: 8, profRank: 2 },
      diplomacy: { modifier: 8, profRank: 2 },
      intimidation: { modifier: 8, profRank: 2 },
      medicine: { modifier: 1, profRank: 0 },
      nature: { modifier: 1, profRank: 0 },
      occultism: { modifier: 5, profRank: 2 },
      performance: { modifier: 4, profRank: 0 },
      religion: { modifier: 1, profRank: 0 },
      society: { modifier: 5, profRank: 2 },
      stealth: { modifier: 2, profRank: 0 },
      survival: { modifier: 1, profRank: 0 },
      thievery: { modifier: 2, profRank: 0 },
    },
    lores: [{ name: 'Dragon Lore', modifier: 5, profRank: 2 }],
    weapons: [
      {
        id: 'talia-sling',
        name: 'Sling',
        group: 'sling',
        attackBonus: 6,
        damageDice: 1,
        damageDie: 6,
        damageBonus: 0,
        damageType: 'bludgeoning',
        propertyRunes: [],
        isRanged: true,
        rangeIncrementFt: 50,
        reachFt: 5,
        reload: 1,
        loaded: true,
        traits: ['Propulsive'],
      },
    ],
    spellcasters: [
      {
        name: 'Bounded Arcane Spellcasting',
        tradition: 'arcane',
        castingType: 'spontaneous',
        ability: 'cha',
        attackBonus: 8,
        spellDC: 18,
        slotsMax: { 1: 2 },
        slotsUsed: { 1: 0 },
        spells: [
          resolveSpellEntry('Boost Eidolon', 0, 'arcane', 2),
          resolveSpellEntry('Electric Arc', 0, 'arcane', 2),
          resolveSpellEntry('Shield', 0, 'arcane', 2),
          resolveSpellEntry('Summon Animal', 1, 'arcane', 2),
          resolveSpellEntry('Force Barrage', 1, 'arcane', 2),
        ],
      },
    ],
    focusPointsMax: 1,
    focusPointsCurrent: 1,
    focusSpells: [resolveSpellEntry('Reinforce Eidolon', 1, 'focus', 2, true)],
    rituals: [],
    feats: [
      classifyImportedFeat('Act Together', 'Feature', 1),
      classifyImportedFeat('Intimidating Glare', 'Skill', 1),
    ],
    specials: ['Dragon Eidolon (Aurex)', 'Shared HP Pool', 'Act Together (Tandem)'],
    languages: ['Common', 'Draconic'],
    equipment: ['Explorer’s Clothing', 'Sling', 'Wayfinder'],
    consumables: [],
    heroPoints: 1,
    hasReactiveStrike: false,
    hasShieldBlock: false,
    hasNimbleDodge: false,
    hasChampionsReaction: false,
    hasBattleMedicine: false,
    hasGangUp: false,
    hasCatFall: false,
    hasBravery: false,
    sneakAttackDice: 0,
    explorationActivity: 'Detect Magic',
    portraitColor: '#8C5E9C',
    physicalDescription: 'Keen-eyed Taldan envoy wearing a copper-scaled mantle whose shadow occasionally flares with translucent bronze dragon wings.',
    backgroundSummary: 'Bonded with the brass-scaled Dragon Eidolon Aurex during a collapsed ruin survey outside Oppara; joined the Grand Archive to trace draconic ley relays.',
    personalHooks: 'Aurex reacts restlessly whenever Azlanti Starstone resonance hums nearby.',
    companions: [createEidolon('Dragon Eidolon', 2, 32, 'Aurex')],
    sessionsPlayed: [],
  };

  valeros.portraitUrl = FULLBODY_TOKEN_ASSETS.valeros;
  kyra.portraitUrl = FULLBODY_TOKEN_ASSETS.kyra;
  ezren.portraitUrl = FULLBODY_TOKEN_ASSETS.ezren;
  merisiel.portraitUrl = FULLBODY_TOKEN_ASSETS.merisiel;
  harsk.portraitUrl = FULLBODY_TOKEN_ASSETS.harsk;
  talia.portraitUrl = FULLBODY_TOKEN_ASSETS.talia;

  return [valeros, kyra, ezren, merisiel, ...createExtendedIconics(), harsk, talia];
}
