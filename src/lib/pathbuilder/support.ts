import {publishedBombItem} from '../alchemistClass';
import { readRecordedWallet } from '../characterWallet';
import {ownedMaximumHpBonus} from '../rules/imports/ownedVitalityRuntime';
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
import { resolveEquipmentReference, resolveConsumableReference, isPublishedBomb, equipmentWeaponTraits, equipmentWeaponRange, equipmentWeaponReload, equipmentUnitPrice, type EquipmentRecord } from '../equipmentCompendium';

export const reviewedWeaponClasses = new Set(['fighter','cleric','rogue','wizard','ranger','barbarian','bard','champion','druid','monk','sorcerer','summoner','magus','swashbuckler','investigator','thaumaturge','witch','kineticist']);
export function weaponCategory(value: unknown): WeaponProficiencyCategory | undefined {
  return value === 'simple' || value === 'martial' || value === 'advanced' || value === 'unarmed' ? value : undefined;
}
// Exact base name, with agreement across all matching records. A heuristic
// display group may still be shown, but never authorizes selected mastery.
export function importedWeaponSource(raw:Record<string,unknown>, label?:string):EquipmentRecord|undefined {
  return resolveEquipmentReference(raw.equipmentSourceId,[raw.name,label?.replace(/^\+[1-3]\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,'')],'weapon');
}
export function importedWeaponGroup(raw: Record<string, unknown>, category: WeaponProficiencyCategory): WeaponGroup | undefined {
  const source=importedWeaponSource(raw);
  return source?.category===category&&isFighterWeaponGroup(source.group)?source.group:undefined;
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

export function inferWeaponTraits(name: string, rawTraits?: unknown, source?:EquipmentRecord): string[] {
  if (Array.isArray(rawTraits)) return rawTraits.map(String);
  return equipmentWeaponTraits(source??resolveEquipmentReference(undefined,[name],'weapon'));
}
export function inferReload(name: string, rawWeapon: Record<string, unknown>): number {
  if (typeof rawWeapon.reload === 'number' && Number.isInteger(rawWeapon.reload) && rawWeapon.reload>=0) return rawWeapon.reload;
  return equipmentWeaponReload(importedWeaponSource(rawWeapon,name))??0;
}
export function isWeaponRanged(name: string, rawWeapon: Record<string, unknown>): boolean {
  if (typeof rawWeapon.isRanged === 'boolean') return rawWeapon.isRanged;
  if(typeof rawWeapon.range==='number'&&rawWeapon.range>0)return true;
  return equipmentWeaponRange(importedWeaponSource(rawWeapon,name))!==undefined;
}
export function extractConsumables(rawEquipment: unknown): ConsumableItem[] {
  if (!Array.isArray(rawEquipment)) return [];
  return rawEquipment.flatMap((entry,idx):ConsumableItem[]=>{
    const record=entry&&typeof entry==='object'&&!Array.isArray(entry)?entry as Record<string,unknown>:undefined;
    const name=Array.isArray(entry)?String(entry[0]??''):String(record?record.name??'':entry??'');
    const qty=Array.isArray(entry)?entry[1]:record?.quantity;
    const source=resolveConsumableReference(record?.equipmentSourceId,name);
    if(!source)return [];
    if(isPublishedBomb(source)){
      const payload=publishedBombItem(source);
      const qtyValue=typeof qty==='number'&&Number.isFinite(qty)?Math.max(1,Math.floor(qty)):1;
      return [{...(payload??{category:'bomb' as const,equipmentSourceId:source.id,itemLevel:source.l,effectNote:source.d,riderManual:'Published activation not bound.'}),id:'cons-'+idx+'-'+source.id,name:name.trim()?name:source.n,quantity:qtyValue,usedThisSession:0}];
    }
    if(source.type!=='consumable')return [];
    const category=source.category;
    const damage=source.stats.damage as {formula?:unknown;kind?:unknown}|undefined;
    const healFormula=damage?.kind==='healing'&&typeof damage.formula==='string'?damage.formula:undefined;
    return [{
      id:'cons-'+idx+'-'+source.id,name:name.trim()?name:source.n,quantity:typeof qty==='number'&&Number.isFinite(qty)?Math.max(1,Math.floor(qty)):1,
      usedThisSession:0,equipmentSourceId:source.id,
      category:category==='potion'||category==='elixir'||category==='scroll'||category==='bomb'||category==='talisman'?category:'other',
      priceGp:equipmentUnitPrice(source),healFormula,
      effectNote:source.d,
    }];
  });
}

/** The unsliced Pathbuilder export is the authority for existing HP totals. */
export function importedMaximumHp(rawAttrs:Record<string,unknown>,con:number,level:number,isSlicedDown:boolean,importedFeats:ImportedFeat[]):number{
  const ancestryHp = typeof rawAttrs.ancestryhp === 'number' ? rawAttrs.ancestryhp : 8;
  const classHp = typeof rawAttrs.classhp === 'number' ? rawAttrs.classhp : 8;
  const rawBonusHp = typeof rawAttrs.bonushp === 'number' ? rawAttrs.bonushp : 0;
  const rawBonusHpPerLevel = typeof rawAttrs.bonushpPerLevel === 'number' ? rawAttrs.bonushpPerLevel : 0;
  // Unsliced exports are authoritative; a lower slice may retain only an
  // acquired, source-backed portion of the reported per-level bonus.
  const ownedHp=ownedMaximumHpBonus({id:'pathbuilder:hp',level,feats:importedFeats});
  const bonusHpPerLevel = isSlicedDown ? Math.min(rawBonusHpPerLevel,ownedHp/level) : rawBonusHpPerLevel;
  const bonusHp = isSlicedDown ? (level >= 3 ? Math.min(rawBonusHp, 5) : 0) : rawBonusHp;
  return Math.max(6, ancestryHp + (classHp + con + bonusHpPerLevel) * level + bonusHp);
}

/** Keep explicit Pathbuilder ranks separate from guessed legacy fallback totals. */
export function importedSheetProficiencies(raw: Record<string,unknown>, sliced: boolean, ranks: readonly [ProficiencyRank,ProficiencyRank,ProficiencyRank,ProficiencyRank,ProficiencyRank], doctrine: boolean, money?:unknown): CharacterSheet['sheetDetails'] {
  const explicit = (key: string): ProficiencyRank|undefined => typeof raw[key]==='number' && [0,2,4,6,8].includes(raw[key] as number) ? raw[key] as ProficiencyRank : undefined;
  const [perception,classDC,fortitude,reflex,will]=ranks;
  return {currency:sliced?undefined:readRecordedWallet(money),proficiencies:{
    perception:explicit('perception')===undefined?undefined:perception,
    classDC:explicit('classDC')===undefined?undefined:classDC,
    saves:{fortitude:explicit('fortitude')===undefined&&!doctrine?undefined:fortitude,reflex:explicit('reflex')===undefined?undefined:reflex,will:explicit('will')===undefined?undefined:will},
    ...(!sliced?{armor:{unarmored:explicit('unarmored'),light:explicit('light'),medium:explicit('medium'),heavy:explicit('heavy')},weapons:{unarmed:explicit('unarmed'),simple:explicit('simple'),martial:explicit('martial'),advanced:explicit('advanced')}}:{}),
  }};
}
