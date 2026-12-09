import {legacyPreparationAccess} from '../rules/spellcasting/preparationAccess';
import { divineFontCount } from '../spellcasting';
import { lookupCompendiumSpell } from '../pf2eRulesCompendium';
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
  inferWeaponGroup,
  resolveSpellEntry,
} from '../pf2eCompendium';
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
import { normalizeProf, profBonus } from './support';

export function importSpellcasters(context: { build: Record<string, unknown>; level: number; sourceLevel: number; isSlicedDown: boolean; className: string; classLower: string; attributes: Record<AttributeKey, number>; profile: ReturnType<typeof getClassProgressionProfile>; keyAbility: AttributeKey; featNameStrings: string[]; }) {
  const { build, level, sourceLevel, isSlicedDown, className, classLower, attributes, profile, keyAbility, featNameStrings } = context;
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
          ...(castingType==='prepared'?{preparationAccess:legacyPreparationAccess({name:String(rsc.name??''),tradition,castingType},className)}:{}),
          ability,
          proficiencyRank: typeof rsc.proficiency === 'number' && [0,2,4,6,8].includes(rsc.proficiency) ? profRank : undefined,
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
    const focusCap = level >= 6 ? 3 : level >= 3 || classLower === 'psychic' ? 2 : 1;
    focusPointsMax = Math.min(focusPointsMax, focusCap);
  }
  return { spellcasters, focusPointsMax, focusSpells, rituals };
}
