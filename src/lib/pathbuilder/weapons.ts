import { importedArmorRunes, explicitRuneTier } from '../rules/imports/equipmentProvenance';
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
  classifyImportedFeat,
  inferAncestryVision,
  resolveSpellEntry,
} from '../pf2eCompendium';
import {
  computeProfAtLevel,
  computeSneakAttack,
  estimatePathbuilderGearValueGp,
  getArchetypeSlotsForRankAtLevel,
  getFreeArchetypeSlotCount,
  getClassFistDie,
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
import { equipmentWeaponRange, equipmentWeaponTraits } from '../equipmentCompendium';
import { reviewedWeaponClasses, importedWeaponSource, weaponCategory, importedWeaponGroup, normalizeProf, profBonus, parseDieNumber, strikingDiceCount, parsePropertyRunes, inferReload, isWeaponRanged } from './support';

export function importWeapons(context: { build: Record<string, unknown>; level: number; sourceLevel: number; isSlicedDown: boolean; className: string; classLower: string; attributes: Record<AttributeKey, number>; profile: ReturnType<typeof getClassProgressionProfile>; rawProfs: Record<string, unknown>; confirmedFighterGroup?: WeaponGroup; report: CharacterImportReport; allFeatureLower: string[]; }) {
  const { build, level, sourceLevel, isSlicedDown, className, classLower, attributes, profile, rawProfs, confirmedFighterGroup, report, allFeatureLower } = context;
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
      const source = importedWeaponSource(rw,rawName);
      const traits = Array.isArray(rw.traits)?rw.traits.map(String):equipmentWeaponTraits(source);
      if(!source&&!Array.isArray(rw.traits))report.needsAdjudication.push(rawName+': unresolved equipment source; missing traits require confirmation.');
      const ranged = isWeaponRanged(rawName, rw);
      const rawPot = typeof rw.pot === 'number' ? rw.pot : 0;
      const rawDiceCount = strikingDiceCount(rw.str);
      const sourceDamage=source?.stats.damage as {die?:unknown;damageType?:unknown}|undefined;
      const dieSides = parseDieNumber(rw.die ?? sourceDamage?.die ?? 'd6');
      const profKey = String(rw.prof ?? '').trim().toLowerCase();
      const category = weaponCategory(profKey)??weaponCategory(source?.category);
      const exactGroup = category ? importedWeaponGroup(rw,category) : undefined;
      const group = exactGroup ?? (isFighterWeaponGroup(rw.group)?rw.group:undefined) ?? (isFighterWeaponGroup(source?.group)?source.group:undefined) ?? 'other';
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
      const rawDt = String(rw.damageType ?? sourceDamage?.damageType ?? 'S');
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
        group,
        equipmentSourceId:source?.id,
        weaponCategory: category,
        ...(typeof rw.itemLevel === 'number' && Number.isSafeInteger(rw.itemLevel) && rw.itemLevel >= 0 ? {sourceItemLevel: rw.itemLevel} : {}),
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
        rangeIncrementFt: ranged ? (typeof rw.range === 'number' && rw.range>0 ? rw.range : equipmentWeaponRange(source)) : undefined,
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
      weaponCategory: 'unarmed',
      attackBonus: Math.max(attributes.str, attributes.dex) + profBonus(level, unarmedRank),
      damageDice: 1,
      damageDie: getClassFistDie(className),
      damageBonus: (isThiefRacket ? Math.max(attributes.dex,attributes.str) : attributes.str) + getWeaponSpecializationBonus(className, level, unarmedRank),
      damageType: 'bludgeoning',
      propertyRunes: [],
      isRanged: false,
      reachFt: 5,
      reload: 0,
      loaded: true,
      traits: ['Agile', 'Finesse', 'Nonlethal', 'Unarmed'],
    });
  }
  return { weapons };
}
