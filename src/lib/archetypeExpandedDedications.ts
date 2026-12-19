import type { AttributeKey, CharacterSheet, ImportedFeat, ProficiencyRank, SkillKey, SpellcasterProfile } from '../types/pf2e';
import { findDedication, GRANTED_ABILITY_NOTES, type DedicationOption, type SpellTradition } from '../data/archetypes/dedications';
import { isDniCompendiumFeat, isDniCompendiumSpell, isDniFeat, isDniSpell } from './compendium/contentDni';
import { listCompendiumFeats, listCompendiumSpells, lookupArchivedFeatMechanics, lookupCompendiumFeat, lookupCompendiumSpell, type CompendiumFeat } from './pf2eRulesCompendium';
import { resolveDedications } from './archetypeDedications';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter } from './rulesFilter';
import { ownedArchetypeGrant } from './rules/imports/archetypeGrants';
import { reprojectVerifiedArmorRanks } from './inventoryArmor';
import { loreIdentity, projectNamedLoreRankFloor } from './rules/exploration/skillTrainingFeats';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';
import { nativeAncestryWeaponRank } from './ancestryFeatEffects';
import { fighterWeaponRankInput } from './campaigns/classAdvancementChoices';
import { getWeaponSpecializationBonus } from './pf2eClassProgression';
import {
  acquireClassArchetypeChoice,
  applyClassArchetypeDirect,
  applyClassArchetypeL4Direct,
  canAcquireClassArchetypeDirect,
  classArchetypeChoiceOptions,
  reviewedClassArchetypeChoice,
  reviewedClassArchetypeDirect,
  reviewedClassArchetypeL4Direct,
} from './archetypeClassArchetypes';

type ExpandedChoiceGrant =
  | 'rogue'
  | 'thaumaturge'
  | 'runesmith'
  | 'summoner'
  | 'agent'
  | 'dragonDisciple'
  | 'magaambyan'
  | 'studentOfPerfection'
  | 'gunslinger'
  | 'inventor'
  | 'exemplar';

type ExpandedDirectGrant =
  | 'commander'
  | 'wingedWarrior'
  | 'ostilli'
  | 'invoker'
  | 'rivethunInvolutionist'
  | 'spiritWarrior'
  | 'stalwart';

const expandedChoiceRoots: Readonly<Record<string, { id: string; grant: ExpandedChoiceGrant }>> = {
  'Rogue Dedication': { id: 'feats:bCWieNDC1CD35tin', grant: 'rogue' },
  'Thaumaturge Dedication': { id: 'feats:gQAQRHxpFKEkNQFs', grant: 'thaumaturge' },
  'Runesmith Dedication': { id: 'feats:q80NDr8pDhyCyyAl', grant: 'runesmith' },
  'Summoner Dedication': { id: 'feats:SwzPqEsLzZpNufvm', grant: 'summoner' },
  'Pathfinder Agent Dedication': { id: 'feats:QnB5ArlO4wlRXQ2E', grant: 'agent' },
  'Dragon Disciple Dedication': { id: 'feats:oo34CloLefFRi72w', grant: 'dragonDisciple' },
  'Magaambyan Attendant Dedication': { id: 'feats:ZhToff996PnTESwb', grant: 'magaambyan' },
  'Student of Perfection Dedication': { id: 'feats:eHjqNXgylSuvA887', grant: 'studentOfPerfection' },
  'Gunslinger Dedication': { id: 'feats:USt0jwK8XI5loG4E', grant: 'gunslinger' },
  'Inventor Dedication': { id: 'feats:JIpjpZ8VneQomkZw', grant: 'inventor' },
  'Exemplar Dedication': { id: 'feats:qvWmW5JWpVBDyGqe', grant: 'exemplar' },
};

const expandedDirectRoots: Readonly<Record<string, { id: string; grant: ExpandedDirectGrant }>> = {
  'Commander Dedication': { id: 'feats:e9iVLfL7KIfUG3NV', grant: 'commander' },
  'Winged Warrior Dedication': { id: 'feats:c3JnbVKag8I19OA1', grant: 'wingedWarrior' },
  'Ostilli Host Dedication': { id: 'feats:RxDq7SB7a97EMJbW', grant: 'ostilli' },
  'Rivethun Invoker Dedication': { id: 'feats:U3W2T3kOWPdMt3Rv', grant: 'invoker' },
  'Rivethun Involutionist Dedication': { id: 'feats:uiX2xS6vTBRBjxdA', grant: 'rivethunInvolutionist' },
  'Spirit Warrior Dedication': { id: 'feats:lxfVXvlOK8id3MqA', grant: 'spiritWarrior' },
  'Stalwart Defender Dedication': { id: 'feats:6pDM5AjDpoXFwzXH', grant: 'stalwart' },
};

const INNER_UPHEAVAL_ID = 'spells:ZL8NTvB22NeEWhVG';

export function reviewedExpandedChoiceDedication(feat: CompendiumFeat): boolean {
  if (reviewedClassArchetypeChoice(feat)) return true;
  const row = expandedChoiceRoots[feat.n];
  return !!row && feat.sourceId === row.id && feat.l === 2 && !isDniCompendiumFeat(feat);
}

export function reviewedExpandedDirectDedication(feat: CompendiumFeat): boolean {
  if (reviewedClassArchetypeDirect(feat)) return true;
  const row = expandedDirectRoots[feat.n];
  return !!row && feat.sourceId === row.id && feat.l === 2 && !isDniCompendiumFeat(feat);
}

export function canAcquireExpandedDirectDedication(pc: CharacterSheet, feat: CompendiumFeat): boolean {
  if (reviewedClassArchetypeDirect(feat)) return canAcquireClassArchetypeDirect(pc, feat);
  const row = expandedDirectRoots[feat.n];
  if (!row || feat.sourceId !== row.id || feat.l !== 2 || pc.source !== 'builder' || pc.level < 2 || isDniCompendiumFeat(feat)) return false;
  const def = findDedication(feat.n);
  if (!def || def.className?.toLowerCase() === pc.className.toLowerCase()) return false;
  if (row.grant === 'rivethunInvolutionist') {
    if ((pc.skills.nature?.profRank ?? 0) < 2 || (pc.skills.religion?.profRank ?? 0) < 2) return false;
    if (pc.spellcasters.some((sc) => sc.archetypeDedicationSourceId === feat.sourceId || sc.name.startsWith(def.name))) return false;
    if (pc.spellcasters.some((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0) === undefined)) return false;
  }
  return true;
}

function bonusSkillFeatHasNoSubChoice(feat: CompendiumFeat): boolean {
  const rules = feat.sourceId ? lookupArchivedFeatMechanics(feat.sourceId)?.system.rules : undefined;
  if (Array.isArray(rules) && rules.some((r) => r && typeof r === 'object' && r.key === 'ChoiceSet')) return false;
  return !/^(assurance|additional lore|skill training|adopted ancestry)$/i.test(feat.n) &&
    !/\b(?:choose|select|pick) (?:one|a|an|two|three|four|five|up to) (?:skill|spell|cantrip|feat|language|ancestry|weapon group|archetype|heritage|familiar ability|alchemical item|formula|lesson|deity|domain)\b/i.test(feat.d);
}

function commonLevelOneSkillFeats(pc: CharacterSheet): readonly CompendiumFeat[] {
  const owned = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  return listCompendiumFeats()
    .filter((f) =>
      f.l === 1 && f.c === 'skill' && f.t.includes('skill') && (!f.ra || f.ra === 'common') &&
      !!f.sourceId && !isDniCompendiumFeat(f) && !owned.has(canonicalFeatName(f.n)) &&
      bonusSkillFeatHasNoSubChoice(f),
    )
    .sort((a, b) => a.n.localeCompare(b.n));
}

function eligibleRogueBonusSkillFeats(pc: CharacterSheet, trainedSkills: ReadonlySet<SkillKey>, pool: readonly CompendiumFeat[]): string[] {
  const skills = { ...pc.skills };
  for (const k of trainedSkills) {
    if (skills[k] && skills[k].profRank === 0) {
      skills[k] = { ...skills[k], profRank: 2, modifier: skills[k].modifier + pc.level + 2 };
    }
  }
  const preview: CharacterSheet = { ...pc, skills };
  const ctx = contextFromCharacter(preview);
  return pool.filter((f) => checkFeatEligibility(f, ctx, { slotLevel: 1 }).status === 'ok').map((f) => f.n);
}

function commonTraditionCantrips(tradition: SpellTradition): readonly string[] {
  return [...new Set(
    listCompendiumSpells((s) =>
      s.r === 0 && !s.fo && s.tr.includes(tradition) && (!s.ra || s.ra === 'common') && !!s.sourceId && !isDniCompendiumSpell(s),
    ).map((s) => s.n),
  )].sort((a, b) => a.localeCompare(b));
}

type Choice = {
  label: string;
  option?: DedicationOption;
  skills: SkillKey[];
  bonusFeat?: string;
  tradition?: SpellTradition;
  cantrip?: string;
  ability?: AttributeKey;
};

function choices(pc: CharacterSheet, feat: CompendiumFeat, settling = false): Choice[] {
  if (!reviewedExpandedChoiceDedication(feat) || pc.source !== 'builder' || pc.level < 2) return [];
  const def = findDedication(feat.n);
  if (!def || def.className?.toLowerCase() === pc.className.toLowerCase()) return [];
  if (pc.feats.filter((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n).length !== (settling ? 1 : 0)) return [];
  if (def.armor === 'light' && pc.sheetDetails?.proficiencies?.armor?.light === 0 && !reprojectVerifiedArmorRanks(pc, { light: 2 })) return [];

  if (feat.n === 'Exemplar Dedication') {
    return (['str', 'dex'] as const).map((ability) => ({ label: 'Class DC: ' + ability, skills: [], ability }));
  }

  if (feat.n === 'Magaambyan Attendant Dedication') {
    if (pc.spellcasters.some((sc) => sc.archetypeDedicationSourceId === feat.sourceId || sc.name.startsWith(def.name))) return [];
    if (pc.spellcasters.some((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0) === undefined)) return [];
  }

  if (feat.n === 'Student of Perfection Dedication') {
    const max = pc.focusPointsMax;
    if (typeof max !== 'number' || !Number.isSafeInteger(max) || max < 0 || max > 3) return [];
    if (pc.focusSpells.some((s) => s.publishedSpellSourceId === INNER_UPHEAVAL_ID || s.name === 'Inner Upheaval')) return [];
    if (pc.spellcasters.some((sc) => sc.archetypeDedicationSourceId === feat.sourceId)) return [];
    if (pc.spellcasters.some((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0) === undefined)) return [];
  }

  const allSkills = (Object.keys(pc.skills) as SkillKey[]).sort();
  const baseTrained = new Set(allSkills.filter((k) => pc.skills[k].profRank > 0));
  const options: readonly (DedicationOption | undefined)[] = def.option?.choices ?? [undefined];
  const grants = def.skills ?? [];
  const roguePool = def.bonusSkillFeat ? commonLevelOneSkillFeats(pc) : [];
  const cantripByTradition = feat.n === 'Magaambyan Attendant Dedication'
    ? ([['arcane', commonTraditionCantrips('arcane')], ['primal', commonTraditionCantrips('primal')]] as const)
    : undefined;
  const result: Choice[] = [];

  for (const option of options) {
    const walk = (index: number, trained: Set<SkillKey>, picks: SkillKey[], autoTrained: SkillKey[], prevUnrestricted?: SkillKey) => {
      if (index === grants.length) {
        const baseParts: string[] = [];
        if (option && def.option) baseParts.push(def.option.label + ': ' + option.name);
        else if (option) baseParts.push(option.name);
        if (cantripByTradition) {
          for (const [tradition, cantrips] of cantripByTradition) {
            for (const cantrip of cantrips) {
              const parts = [...baseParts, tradition, cantrip, ...(picks.length ? ['Skills: ' + picks.join(', ')] : [])];
              result.push({ label: parts.join(' · '), option, skills: picks, tradition, cantrip });
            }
          }
          return;
        }
        if (picks.length) baseParts.push('Skills: ' + picks.join(', '));
        else if (autoTrained.length) baseParts.push('Trained: ' + autoTrained.join(', '));
        else if (!option) baseParts.push('Standard');
        if (def.bonusSkillFeat) {
          for (const bonusFeat of eligibleRogueBonusSkillFeats(pc, trained, roguePool)) {
            result.push({ label: [...baseParts, 'Skill feat: ' + bonusFeat].join(' · '), option, skills: picks, bonusFeat });
          }
          return;
        }
        result.push({ label: baseParts.join(' · '), option, skills: picks });
        return;
      }
      const g = grants[index];
      const untrained = (keys: readonly SkillKey[] = allSkills) => keys.filter((k) => pc.skills[k] !== undefined && !trained.has(k));
      if (g.kind === 'train') {
        if (!trained.has(g.skill)) {
          walk(index + 1, new Set([...trained, g.skill]), picks, [...autoTrained, g.skill]);
          return;
        }
        for (const k of untrained()) {
          if (prevUnrestricted && k <= prevUnrestricted) continue;
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
        }
        return;
      }
      if (g.kind === 'trainAny' || g.kind === 'trainChoice') {
        for (const k of untrained()) {
          if (prevUnrestricted && k <= prevUnrestricted) continue;
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
        }
        return;
      }
      if (g.kind === 'trainOneOf') {
        const open = untrained(g.options);
        if (open.length === 1) {
          walk(index + 1, new Set([...trained, open[0]]), picks, [...autoTrained, open[0]]);
          return;
        }
        const candidates = open.length > 1 ? open : untrained();
        for (const k of candidates) {
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, open.length > 1 ? undefined : k);
        }
        return;
      }
      if (g.kind === 'trainOption') {
        const own = option?.skills ?? [];
        if (!own.length) {
          for (const k of untrained()) {
            walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
          }
          return;
        }
        const open = untrained(own);
        if (open.length === own.length) {
          walk(index + 1, new Set([...trained, ...own]), picks, [...autoTrained, ...own]);
          return;
        }
        for (const k of untrained()) {
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained, k);
        }
        return;
      }
      if (g.kind === 'trainOrExpertAny' || g.kind === 'trainOrExpertOneOf') {
        const pool = g.kind === 'trainOrExpertAny'
          ? allSkills
          : g.preferUntrained && untrained(g.options).length
            ? untrained(g.options)
            : g.options.filter((k) => pc.skills[k] !== undefined);
        for (const k of pool) {
          walk(index + 1, new Set([...trained, k]), [...picks, k], autoTrained);
        }
      }
    };
    walk(0, baseTrained, [], []);
  }
  return result;
}

export function expandedChoiceDedicationOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  if (reviewedClassArchetypeChoice(feat)) return classArchetypeChoiceOptions(pc, feat);
  return choices(pc, feat).map((x) => x.label);
}

function appendGrantedAbilities(
  pc: CharacterSheet,
  featName: string,
  grants: readonly { name: string; level: number; category?: 'Skill' }[],
): ImportedFeat[] {
  const seen = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  const added: ImportedFeat[] = [];
  for (const grant of grants) {
    const key = canonicalFeatName(grant.name);
    if (seen.has(key)) continue;
    seen.add(key);
    const compendiumCategory = lookupCompendiumFeat(grant.name)?.c;
    const category: ImportedFeat['category'] = grant.category
      ?? (compendiumCategory === 'skill' ? 'Skill' : compendiumCategory === 'general' ? 'General' : 'Feature');
    const classified = classifyImportedFeat(grant.name, category, grant.level);
    const note = GRANTED_ABILITY_NOTES[grant.name];
    added.push({
      ...classified,
      ...(classified.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: 'Granted by ' + featName,
    });
  }
  return [...pc.feats, ...added];
}

function projectDedicationLores(pc: CharacterSheet, lores: readonly string[], upgradeKnownLore = false): CharacterSheet['lores'] {
  let out = pc.lores;
  for (const lore of lores) {
    const existing = out.find((l) => loreIdentity(l.name) === loreIdentity(lore));
    const rank: ProficiencyRank = existing && upgradeKnownLore && existing.profRank >= 2 ? 4 : 2;
    if (!existing || rank > existing.profRank) {
      out = projectNamedLoreRankFloor(out, existing?.name ?? lore, rank, pc.level, pc.attributes.int);
    }
  }
  return out;
}

function reprojectWeaponProficiencies(before: CharacterSheet, after: CharacterSheet, setMartialDetail = false): CharacterSheet {
  const weapons = after.weapons.map((w) => {
    const input = fighterWeaponRankInput(before, w);
    if (!input) return w;
    const rank = (sheet: CharacterSheet) => nativeAncestryWeaponRank(sheet.className, sheet.level, input, sheet.feats, sheet.fighterWeaponGroup, sheet.subclass);
    const oldRank = rank(before), newRank = rank(after);
    return oldRank === newRank ? w : {
      ...w,
      attackBonus: w.attackBonus + (newRank ? after.level + newRank : 0) - (oldRank ? before.level + oldRank : 0),
      damageBonus: w.damageBonus + getWeaponSpecializationBonus(after.className, after.level, newRank) - getWeaponSpecializationBonus(before.className, before.level, oldRank),
    };
  });
  const sheetDetails = setMartialDetail && after.sheetDetails?.proficiencies?.weapons
    ? {
        ...after.sheetDetails,
        proficiencies: {
          ...after.sheetDetails.proficiencies,
          weapons: {
            ...after.sheetDetails.proficiencies.weapons,
            martial: Math.max(after.sheetDetails.proficiencies.weapons.martial ?? 0, 2) as ProficiencyRank,
          },
        },
      }
    : after.sheetDetails;
  return { ...after, weapons, ...(sheetDetails ? { sheetDetails } : {}) };
}

function verifiedCasterMaxRank(pc: CharacterSheet): ProficiencyRank | undefined {
  const ranks = pc.spellcasters.map((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0));
  if (ranks.some((r) => r === undefined)) return;
  return Math.max(2, ...ranks.map((r) => r ?? 0)) as ProficiencyRank;
}

export function acquireExpandedChoiceDedication(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  if (reviewedClassArchetypeChoice(feat)) return acquireClassArchetypeChoice(pc, feat, record);
  const row = expandedChoiceRoots[feat.n];
  const def = findDedication(feat.n);
  if (!row || !def || record.name !== feat.n || record.category !== 'Archetype' || record.level !== pc.level || !record.slot ||
    record.publishedFeatSourceId !== feat.sourceId || lookupCompendiumFeat(feat.n)?.sourceId !== feat.sourceId) return;
  if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, row.grant)) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  const picked = choices(before, feat).find((x) => x.label === record.extra);
  if (!picked) return;

  const ranks = Object.fromEntries(Object.entries(before.skills).map(([key, value]) => [key, value.profRank])) as Record<SkillKey, ProficiencyRank>;
  const owned = new Set(before.feats.map((f) => f.name.toLowerCase()));
  const resolved = resolveDedications({
    className: before.className,
    level: before.level,
    feats: [{ name: feat.n, level: before.level }],
    baseSkillRanks: ranks,
    attributes: before.attributes,
    classArmorRank: 2,
    owned,
    hasFamiliar: !!before.companions?.some((c) => c.kind === 'familiar'),
    hasSlotSpellcasting: before.spellcasters.some((s) => Object.values(s.slotsMax).some(Boolean)),
    choices: {
      [feat.n]: {
        option: picked.option?.name,
        skills: picked.skills,
        feat: picked.bonusFeat,
        tradition: picked.tradition,
        ability: picked.ability,
        ...(picked.cantrip ? { cantrips: [picked.cantrip] } : {}),
      },
    },
    cantripPool: () => [],
    validSkillFeat: (name) => {
      const f = lookupCompendiumFeat(name);
      return f && f.l === 1 && f.c === 'skill' && !isDniFeat(f.n, f.sourceId) ? f.n : undefined;
    },
  });
  const applied = resolved.applied[0];
  if (!applied || applied.blocked || applied.skillPicks.length !== picked.skills.length || applied.skillPicks.some((p) => p.defaulted)) return;

  const skills = { ...pc.skills };
  for (const key of Object.keys(skills) as SkillKey[]) {
    const prior = skills[key], nextRank = resolved.skillRanks[key];
    if (nextRank > prior.profRank) {
      skills[key] = { ...prior, profRank: nextRank, modifier: prior.modifier + nextRank - prior.profRank + (prior.profRank === 0 ? pc.level : 0) };
    }
  }

  let next: CharacterSheet = {
    ...pc,
    skills,
    lores: projectDedicationLores(pc, resolved.lores, !!def.upgradeKnownLore),
    feats: appendGrantedAbilities(pc, feat.n, resolved.grants),
    ...(picked.option && def.option ? { specials: [...pc.specials, def.option.label + ': ' + picked.option.name] } : {}),
  };

  if (def.armor === 'light' && next.sheetDetails?.proficiencies?.armor?.light === 0) {
    const projected = reprojectVerifiedArmorRanks(next, { light: 2 });
    if (!projected) return;
    next = projected;
  }

  if (row.grant === 'gunslinger' || row.grant === 'exemplar') {
    next = reprojectWeaponProficiencies(before, next, row.grant === 'exemplar');
  }

  if (row.grant === 'magaambyan') {
    const casting = resolved.spellcasting[0];
    if (!casting || !picked.tradition || !picked.cantrip || casting.tradition !== picked.tradition) return;
    const source = lookupCompendiumSpell(picked.cantrip);
    if (!source?.sourceId || source.r !== 0 || source.fo || !source.tr.includes(picked.tradition) || isDniCompendiumSpell(source)) return;
    const spell = resolveSpellEntry(source.n, 0, picked.tradition, next.level);
    if (spell.publishedSpellSourceId !== source.sourceId || spell.ruleStatus === 'custom' || !spell.isCantrip) return;
    const rank = verifiedCasterMaxRank(next);
    if (rank === undefined) return;
    const stat = (sc: SpellcasterProfile): SpellcasterProfile => ({
      ...sc,
      proficiencyRank: rank,
      attackBonus: next.attributes[sc.ability] + next.level + rank,
      spellDC: 10 + next.attributes[sc.ability] + next.level + rank,
    });
    const caster = stat({
      name: def.name + ' (' + casting.tradition[0].toUpperCase() + casting.tradition.slice(1) + ')',
      castingSource: 'archetype',
      archetypeDedicationSourceId: feat.sourceId,
      tradition: casting.tradition,
      castingType: casting.castingType,
      ability: casting.ability,
      proficiencyRank: rank,
      attackBonus: 0,
      spellDC: 0,
      slotsMax: {},
      slotsUsed: {},
      spells: [spell],
    });
    next = { ...next, spellcasters: [...next.spellcasters.map(stat), caster] };
  }

  if (row.grant === 'studentOfPerfection') {
    const source = lookupCompendiumSpell('Inner Upheaval');
    if (!source || source.sourceId !== INNER_UPHEAVAL_ID || !source.fo || source.r !== 1 || isDniSpell(source.n, source.sourceId)) return;
    const spell = resolveSpellEntry(source.n, 1, 'occult', next.level, true);
    if (!spell.isFocus || spell.publishedSpellSourceId !== INNER_UPHEAVAL_ID || spell.ruleStatus === 'custom') return;
    const max = before.focusPointsMax, current = before.focusPointsCurrent;
    if (typeof max !== 'number' || typeof current !== 'number' || !Number.isSafeInteger(max) || max < 0 || max > 3 || !Number.isSafeInteger(current) || current < 0 || current > max) return;
    const rank = verifiedCasterMaxRank(next);
    if (rank === undefined) return;
    const stat = (sc: SpellcasterProfile): SpellcasterProfile => ({
      ...sc,
      proficiencyRank: rank,
      attackBonus: next.attributes[sc.ability] + next.level + rank,
      spellDC: 10 + next.attributes[sc.ability] + next.level + rank,
    });
    const pool = stat({
      name: def.name + ' (Focus)',
      castingSource: 'focus',
      archetypeDedicationSourceId: feat.sourceId,
      tradition: 'occult',
      castingType: 'prepared',
      ability: 'wis',
      proficiencyRank: rank,
      attackBonus: 0,
      spellDC: 0,
      slotsMax: {},
      slotsUsed: {},
      spells: [],
      preparedCantrips: [],
      preparationAccess: 'known',
    });
    const nextMax = Math.min(3, max + 1);
    next = {
      ...next,
      spellcasters: [...next.spellcasters.map(stat), pool],
      focusSpells: [...next.focusSpells, spell],
      focusPointsMax: nextMax,
      focusPointsCurrent: current + nextMax - max,
    };
  }

  return next;
}

export function applyExpandedDirectDedication(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (reviewedClassArchetypeDirect(feat)) return applyClassArchetypeDirect(before, after, feat);
  if (reviewedClassArchetypeL4Direct(feat)) return applyClassArchetypeL4Direct(before, after, feat);
  const row = expandedDirectRoots[feat.n];
  if (!row || feat.sourceId !== row.id || feat.l !== 2) return after;
  if (!canAcquireExpandedDirectDedication(before, feat) || !ownedArchetypeGrant({ ...after, side: 'pc' }, row.grant)) return;
  const def = findDedication(feat.n);
  if (!def) return;
  const grants = (def.grants ?? []).map((name) => ({ name, level: after.level }));
  let next: CharacterSheet = {
    ...after,
    lores: projectDedicationLores(after, def.lores ?? [], !!def.upgradeKnownLore),
    feats: appendGrantedAbilities(after, feat.n, grants),
  };

  if (row.grant === 'spiritWarrior') {
    next = {
      ...next,
      weapons: next.weapons.map((w) =>
        w.id === 'wpn-b-fist' && w.weaponCategory === 'unarmed' && w.group === 'brawling' && w.damageDie === 4 &&
        w.traits.some((t) => t.toLowerCase() === 'unarmed')
          ? { ...w, damageDie: 6 }
          : w,
      ),
    };
  }

  if (row.grant === 'rivethunInvolutionist') {
    const rank = verifiedCasterMaxRank(next);
    if (rank === undefined) return;
    const stat = (sc: SpellcasterProfile): SpellcasterProfile => ({
      ...sc,
      proficiencyRank: rank,
      attackBonus: next.attributes[sc.ability] + next.level + rank,
      spellDC: 10 + next.attributes[sc.ability] + next.level + rank,
    });
    const caster = stat({
      name: def.name + ' (Divine)',
      castingSource: 'archetype',
      archetypeDedicationSourceId: feat.sourceId,
      archetypeCantripAcquisition: true,
      tradition: 'divine',
      castingType: 'spontaneous',
      ability: 'wis',
      proficiencyRank: rank,
      attackBonus: 0,
      spellDC: 0,
      slotsMax: {},
      slotsUsed: {},
      spells: [],
    });
    next = { ...next, spellcasters: [...next.spellcasters.map(stat), caster] };
  }

  return next;
}
