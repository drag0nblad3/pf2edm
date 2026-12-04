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
} from '../../types/pf2e';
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
} from '../pf2eClassProgression';
import { searchEquipment } from '../equipmentCompendium';

export const reviewedWeaponClasses = new Set(['fighter','cleric','rogue','wizard','ranger','barbarian','bard','champion','druid','monk','sorcerer','summoner','magus','swashbuckler','investigator','thaumaturge','witch','kineticist']);
export function weaponCategory(value: unknown): WeaponProficiencyCategory | undefined {
  return value === 'simple' || value === 'martial' || value === 'advanced' || value === 'unarmed' ? value : undefined;
}
// Exact base name, with agreement across all matching records. A heuristic
// display group may still be shown, but never authorizes selected mastery.
export function importedWeaponGroup(raw: Record<string, unknown>, category: WeaponProficiencyCategory): WeaponGroup | undefined {
  const name = typeof raw.name === 'string' ? raw.name.trim().toLowerCase() : '';
  if (category === 'unarmed' && (name === 'fist' || name === 'unarmed strike')) return 'brawling';
  if (!name) return undefined;
  const matches = searchEquipment({query:name,type:'weapon',maxLevel:0}).filter(x=>x.n.trim().toLowerCase()===name && x.category===category);
  const groups = new Set(matches.map(x=>x.group));
  if (groups.size !== 1) return undefined;
  const group = [...groups][0];
  return isFighterWeaponGroup(group) ? group : undefined;
}
export const FREE_ARCHETYPE_SLOT_RE = /free\s*archetype/i;

export function isDedicationName(name: string): boolean {
  return /\bdedication\b/i.test(name);
}

export function normalizeAttrKey(raw: unknown): AttributeKey | null {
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
export function computeAttributesAtLevel(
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

export const PORTRAIT_COLORS = [
  '#C87B36',
  '#4B86B4',
  '#8C5E9C',
  '#4A9368',
  '#B84A4A',
  '#B8963B',
];

export function scoreToMod(val: unknown): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return 0;
  if (val >= 6) return Math.floor((val - 10) / 2);
  return Math.trunc(val);
}

export function normalizeProf(val: unknown): ProficiencyRank {
  if (typeof val !== 'number') return 0;
  if (val >= 8) return 8;
  if (val >= 6) return 6;
  if (val >= 4) return 4;
  if (val >= 2) return 2;
  return 0;
}

export function profBonus(level: number, rank: ProficiencyRank): number {
  return rank > 0 ? level + rank : 0;
}

export function parseDieNumber(dieStr: unknown): number {
  if (typeof dieStr === 'number') return dieStr;
  if (typeof dieStr === 'string') {
    const m = dieStr.match(/d?(\d+)/i);
    if (m) return parseInt(m[1], 10);
  }
  return 6;
}

export function strikingDiceCount(strRune: unknown): number {
  if (typeof strRune === 'number') return Math.max(1, strRune + 1);
  if (typeof strRune === 'string') {
    const s = strRune.toLowerCase();
    if (s.includes('major')) return 4;
    if (s.includes('greater')) return 3;
    if (s.includes('striking')) return 2;
  }
  return 1;
}

export function parsePropertyRunes(rawRunes: unknown): WeaponAttack['propertyRunes'] {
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

export function inferWeaponTraits(name: string, rawTraits?: unknown): string[] {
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

export function inferReload(name: string, rawWeapon: Record<string, unknown>): number {
  if (typeof rawWeapon.reload === 'number') return rawWeapon.reload;
  const n = name.toLowerCase();
  if (n.includes('heavy crossbow')) return 2;
  if (n.includes('crossbow') || n.includes('pistol') || n.includes('musket') || n.includes('arquebus') || n.includes('sling')) return 1;
  return 0;
}

export function isWeaponRanged(name: string, rawWeapon: Record<string, unknown>): boolean {
  if (typeof rawWeapon.isRanged === 'boolean') return rawWeapon.isRanged;
  const n = name.toLowerCase();
  return (
    n.includes('bow') || n.includes('sling') || n.includes('crossbow') ||
    n.includes('pistol') || n.includes('musket') || n.includes('arquebus') ||
    n.includes('dart') || n.includes('javelin') || n.includes('bomb')
  );
}

export function extractConsumables(rawEquipment: unknown): ConsumableItem[] {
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
