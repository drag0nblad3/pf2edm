import { archiveHeritageSize } from '../../data/characterBuilder/ancestryArchive';
import { esotericLore, selectedImplement, resolveImplementWeapon } from '../rules/integration/thaumaturge';
import { ancestryStartingLanguages } from '../ancestryFeatSlots';
import { PSYCHIC_MINDS, psychicMind } from '../../data/characterBuilder/classes';
import { isPsychicMainCaster } from '../rules/spellcasting/psychicCantrips';
import { normalizeCreatureSize, defaultAncestrySize } from '../rules/combat/gridGeometry';
import { reviewedDoctrineShieldGrant } from '../classFeatSlots';
import { resolveChampionCause, CHAMPION_REACTIONS } from '../rules/progression/champion';
import { classGrantsShieldBlock } from '../rules/imports/actionGrants';
import { importedArmorRunes, explicitRuneTier } from '../rules/imports/equipmentProvenance';
import {
  AttributeKey,
  CharacterSheet,
  ProficiencyRank,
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
import { ALL_SKILLS } from '../pf2eRules';
import type { PathbuilderParseOptions } from './types';
import { isDedicationName, computeAttributesAtLevel, PORTRAIT_COLORS, normalizeProf, profBonus, extractConsumables, importedMaximumHp } from './support';
import { importFeats } from './feats';
import { importWeapons } from './weapons';
import { importSpellcasters } from './spells';
import { importCompanions } from './companions';
import { withPathbuilderRecords } from '../characterBuildRecord';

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

  const { importedFeats, featNameStrings, report, specials, allFeatureLower } = importFeats({ build, level, isSlicedDown });


  const rawAttrs = (build.attributes ?? {}) as Record<string, unknown>;
  const maxHp=importedMaximumHp(rawAttrs,attributes.con,level,isSlicedDown,importedFeats);

  const baseSpeed = typeof rawAttrs.speed === 'number' ? rawAttrs.speed : 25;
  const speedBonus = typeof rawAttrs.speedBonus === 'number' ? rawAttrs.speedBonus : 0;
  const effectiveSpeedBonus = isSlicedDown
    ? Math.min(speedBonus, allFeatureLower.includes('fleet') ? 5 : 0)
    : speedBonus;
  const speedFt = Math.max(15, baseSpeed + effectiveSpeedBonus);

  const rawProfs = (build.proficiencies ?? {}) as Record<string, unknown>;
  const explicitRank = (key: string): ProficiencyRank | undefined => typeof rawProfs[key] === 'number' && [0,2,4,6,8].includes(rawProfs[key] as number) ? rawProfs[key] as ProficiencyRank : undefined;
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

  if(classLower==='thaumaturge'){
    const lore=esotericLore(level,attributes.cha);
    const index=lores.findIndex(l=>/^esoteric(?: lore)?$/i.test(l.name.trim()));
    if(index<0)lores.push(lore);else lores[index]=lore;
    if(!importedFeats.some(f=>f.name.toLowerCase()==='dubious knowledge'))importedFeats.push(classifyImportedFeat('Dubious Knowledge','Feature',1));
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
    allFeatureLower.some(t=>t==='reactive strike'||t==='attack of opportunity');
  const hasShieldBlock =
    classGrantsShieldBlock(className,level) ||
    Boolean(confirmedDoctrine && reviewedDoctrineShieldGrant(className,confirmedDoctrine,level)) ||
    allFeatureLower.includes('shield block');
  const hasNimbleDodge = allFeatureLower.includes('nimble dodge');
  const championCause = resolveChampionCause(undefined, [...specials, ...featNameStrings]);
  const hasChampionsReaction = classLower === 'champion' ||
    Boolean(championCause && allFeatureLower.includes(CHAMPION_REACTIONS[championCause].toLowerCase()));
  const hasBattleMedicine = allFeatureLower.includes('battle medicine');
  const hasGangUp = allFeatureLower.includes('gang up');
  const hasCatFall = allFeatureLower.includes('cat fall');
  const hasBravery = (classLower === 'fighter'&&level>=3) || allFeatureLower.includes('bravery');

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

  const { weapons } = importWeapons({ build, level, sourceLevel, isSlicedDown, className, classLower, attributes, profile, rawProfs, confirmedFighterGroup, report, allFeatureLower });

  let { spellcasters, focusPointsMax, focusSpells, rituals } = importSpellcasters({ build, level, sourceLevel, isSlicedDown, className, classLower, attributes, profile, keyAbility, featNameStrings });

  const mindChoices=classLower==='psychic'?Object.keys(PSYCHIC_MINDS).filter(n=>allFeatureLower.includes(n.toLowerCase())):[];
  const confirmedMind=mindChoices.length===1?mindChoices[0]:undefined;
  const mind=confirmedMind?psychicMind(confirmedMind):undefined;
  const psychicCasters=spellcasters.filter(sc=>isPsychicMainCaster({className},sc));
  if(mind&&psychicCasters.length===1){
    const sc=psychicCasters[0];
    const psiNames=new Set(mind.psi.map(n=>n.toLowerCase()));
    const spells=sc.spells.filter(s=>!(s.isCantrip&&psiNames.has(s.name.toLowerCase())));
    for(const name of mind.psi)spells.push({...resolveSpellEntry(name,0,'occult',level),manualOnly:true});
    for(let rank=1;rank<=Math.min(2,Math.ceil(level/2));rank++){
      const name=mind.ranked[rank-1];
      if(!spells.some(s=>s.rank===rank&&s.name.toLowerCase()===name.toLowerCase()))spells.push(resolveSpellEntry(name,rank,'occult',level));
    }
    const reviewed=spells.map(s=>confirmedMind==='The Oscillating Wave'&&mind.ranked.some(n=>n.toLowerCase()===s.name.toLowerCase())?{...s,manualOnly:true}:s);
    spellcasters=spellcasters.map(c=>c===sc?{...c,spells:reviewed,...(level<3?{signatureSpells:undefined}:{})}:c);
    focusSpells=focusSpells.filter(s=>!(s.isCantrip&&psiNames.has(s.name.toLowerCase())));
    focusPointsMax=Math.max(2,focusPointsMax);
  } else if(classLower==='psychic')report.warnings.push('Psychic conscious mind or main spellcasting source is ambiguous; verify psi grants and Focus Points before using amps.');
  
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
    const valuationComplete = gearAudit.unresolvedItems.length === 0;
    if (!valuationComplete) report.warnings.push('Equipment valuation incomplete; wealth reset not inferred from partial prices. Review: '+gearAudit.unresolvedItems.join(', '));
    const overBudget =
      (valuationComplete && gearAudit.totalGp > expectedGp * 1.5) || gearAudit.hasOverLevelRunesFor(level);
    const underBudget =
      valuationComplete && level >= 2 &&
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

  const languages: string[] = Array.isArray(build.languages) ? build.languages.map(String) : ancestryStartingLanguages(ancestry);
  const colorIdx =
    Math.abs(
      String(build.name ?? 'Agent')
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % PORTRAIT_COLORS.length;

  const { companions } = importCompanions({ build, className, classLower, level, maxHp, finalAc, report, allFeatureLower, specials });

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

  return withPathbuilderRecords(build, {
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
    size:normalizeCreatureSize(typeof build.size==='string'?build.size:undefined)??archiveHeritageSize(ancestry,heritage)??defaultAncestrySize(ancestry),
    heritage,
    background: String(build.background ?? 'Field Commissioned'),
    className,
    fighterWeaponGroup: level >= 5 ? confirmedFighterGroup : undefined,
    subclass: confirmedDoctrine ?? confirmedMind ?? (classLower === 'champion' && championCause ? championCause + ' cause' : classLower==='thaumaturge'?specials.find(s=>selectedImplement([s])!==undefined):undefined),
    thaumaturgeImplementWeaponId:classLower==='thaumaturge'&&selectedImplement(specials)==='weapon'?resolveImplementWeapon(finalWeapons):undefined,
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
    sheetDetails: { proficiencies: {
      perception: explicitRank('perception') === undefined ? undefined : percRank,
      classDC: explicitRank('classDC') === undefined ? undefined : classDcRank,
      saves: { fortitude: explicitRank('fortitude') === undefined && !doctrineRanks ? undefined : fortRank, reflex: explicitRank('reflex') === undefined ? undefined : refRank, will: explicitRank('will') === undefined ? undefined : willRank },
      ...(!isSlicedDown ? { armor: { unarmored: explicitRank('unarmored'), light: explicitRank('light'), medium: explicitRank('medium'), heavy: explicitRank('heavy') }, weapons: { unarmed: explicitRank('unarmed'), simple: explicitRank('simple'), martial: explicitRank('martial'), advanced: explicitRank('advanced') } } : {}),
    } },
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
  });
}
