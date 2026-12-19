import type { CharacterSheet, ImportedFeat, ProficiencyRank, SkillKey, SpellcasterProfile } from '../types/pf2e';
import type { SpellTradition } from '../data/archetypes/dedications';
import { isDniCompendiumFeat, isDniCompendiumSpell, isDniFeat } from './compendium/contentDni';
import { listCompendiumFeats, listCompendiumSpells, lookupArchivedFeatMechanics, lookupCompendiumFeat, lookupCompendiumSpell, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter } from './rulesFilter';
import { ownedArchetypeGrant } from './rules/imports/archetypeGrants';
import { loreIdentity, projectNamedLoreRankFloor } from './rules/exploration/skillTrainingFeats';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';

const BASIC_CAPTIVATOR_ID = 'feats:kmIgbWLbaarqmMaY';
const VERSATILE_MUTATION_ID = 'feats:oZLRpBqlzFxvf33I';
const MORTIFICATION_ID = 'feats:gqQK7dDrGPkQDfQQ';
const WORMSKIN_ID = 'feats:7vziuNGHBwN1EKnr';
const MAGIC_WARRIOR_DED_ID = 'feats:5FOqVC9Q0eEKEf3w';
const MAGIC_WARRIOR_ASPECT_ID = 'feats:G43fiFtxFR24CWRs';
const MAGIC_WARRIOR_TRANSFORM_ID = 'feats:x62kd1CYJNqO2ZsS';
const JALMERI_HEAVENSEEKER_ID = 'feats:Ze9vb0wlRmWWqnXC';
export const SPOT_TRANSLATE_ID = 'feats:jsXDbQAAH3yMchPU';

const CAPTIVATOR_POOL_NAME = 'Captivator Dedication (Innate)';
const MAGIC_WARRIOR_SPELLS = {
  [MAGIC_WARRIOR_ASPECT_ID]: { name: 'Magic Warrior Aspect', grant: 'magicWarriorAspect', spell: 'Magic Warrior Aspect', spellId: 'spells:b6UnLNikoq2Std1f', rank: 2 },
  [MAGIC_WARRIOR_TRANSFORM_ID]: { name: 'Magic Warrior Transformation', grant: 'magicWarriorTransformation', spell: 'Magic Warrior Transformation', spellId: 'spells:tp4K7mYDL5MRHvJc', rank: 2 },
} as const;
const QI_SPELLS = {
  'Inner Upheaval': 'spells:ZL8NTvB22NeEWhVG',
  'Qi Rush': 'spells:ps0nmhclT6aIXgd8',
} as const;

export function reviewedLevelFourFollowup(feat: CompendiumFeat): boolean {
  if (!feat.sourceId || isDniCompendiumFeat(feat)) return false;
  if (feat.l === 2) return feat.n === 'Magic Warrior Dedication' && feat.sourceId === MAGIC_WARRIOR_DED_ID;
  if (feat.l !== 4) return false;
  return (feat.n === 'Basic Captivator Spellcasting' && feat.sourceId === BASIC_CAPTIVATOR_ID) ||
    (feat.n === 'Versatile Mutation' && feat.sourceId === VERSATILE_MUTATION_ID) ||
    (feat.n === 'Mortification' && feat.sourceId === MORTIFICATION_ID) ||
    (feat.n === 'Wormskin' && feat.sourceId === WORMSKIN_ID) ||
    (feat.n === 'Magic Warrior Aspect' && feat.sourceId === MAGIC_WARRIOR_ASPECT_ID) ||
    (feat.n === 'Magic Warrior Transformation' && feat.sourceId === MAGIC_WARRIOR_TRANSFORM_ID) ||
    (feat.n === 'Jalmeri Heavenseeker Dedication' && feat.sourceId === JALMERI_HEAVENSEEKER_ID);
}

function trainOrExpert(pc: CharacterSheet, skill: SkillKey, allowExpert: boolean): CharacterSheet['skills'] {
  const current = pc.skills[skill];
  if (!current) return pc.skills;
  if (current.profRank === 0) {
    return { ...pc.skills, [skill]: { ...current, profRank: 2, modifier: current.modifier + pc.level + 2 } };
  }
  if (allowExpert && current.profRank === 2) {
    return { ...pc.skills, [skill]: { ...current, profRank: 4, modifier: current.modifier + 2 } };
  }
  return pc.skills;
}

function captivatorPoolIndex(pc: CharacterSheet): number {
  const indices = pc.spellcasters.flatMap((sc, i) =>
    sc.name === CAPTIVATOR_POOL_NAME && sc.tradition === 'occult' && sc.castingSource === 'innate' ? [i] : [],
  );
  return indices.length === 1 ? indices[0] : -1;
}

function magicWarriorTraditions(pc: CharacterSheet): SpellTradition[] {
  const valid = new Set<SpellTradition>(['arcane', 'divine', 'occult', 'primal']);
  const found = new Set<SpellTradition>();
  for (const sc of pc.spellcasters) {
    if (valid.has(sc.tradition as SpellTradition)) found.add(sc.tradition as SpellTradition);
  }
  for (const sp of pc.focusSpells) {
    if (valid.has(sp.tradition as SpellTradition)) found.add(sp.tradition as SpellTradition);
  }
  return [...found].sort();
}

function eligibleMonkLevelOneFeats(pc: CharacterSheet): string[] {
  const ctx = { ...contextFromCharacter(pc), className: 'Monk' };
  const owned = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  return listCompendiumFeats()
    .filter((f) => {
      if (f.l !== 1 || f.c !== 'class' || !f.t.includes('monk') || (f.ra && f.ra !== 'common')) return false;
      if (!f.sourceId || isDniCompendiumFeat(f) || owned.has(canonicalFeatName(f.n))) return false;
      const rules = lookupArchivedFeatMechanics(f.sourceId)?.system.rules;
      if (Array.isArray(rules) && rules.some((r) => r && typeof r === 'object' && r.key === 'ChoiceSet')) return false;
      if (/\b(?:choose|select|pick) (?:one|a|an|two|three|four|five|up to) /i.test(f.d)) return false;
      return checkFeatEligibility(f, ctx, { slotLevel: 1 }).status === 'ok';
    })
    .map((f) => f.n)
    .sort((a, b) => a.localeCompare(b));
}

export function levelFourFollowupOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  if (!reviewedLevelFourFollowup(feat) || pc.source !== 'builder' || pc.level < feat.l) return [];
  if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n)) return [];

  if (feat.sourceId === BASIC_CAPTIVATOR_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'captivator')) return [];
    const idx = captivatorPoolIndex(pc);
    if (idx < 0) return [];
    const known = new Set(pc.spellcasters[idx].spells.map((s) => s.name.toLowerCase()));
    return listCompendiumSpells()
      .filter((s) => s.r === 1 && !s.fo && s.tr.includes('occult') && (s.t.includes('illusion') || s.t.includes('mental')) &&
        (!s.ra || s.ra === 'common') && !!s.sourceId && !isDniCompendiumSpell(s) && !known.has(s.n.toLowerCase()))
      .map((s) => s.n)
      .sort((a, b) => a.localeCompare(b));
  }

  if (feat.sourceId === VERSATILE_MUTATION_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'ostilli')) return [];
    return ['acid', 'cold', 'electricity', 'fire', 'sonic'];
  }

  if (feat.sourceId === MORTIFICATION_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'hellknight')) return [];
    return ['bludgeoning', 'piercing', 'slashing'];
  }

  if (feat.sourceId === WORMSKIN_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'wormCaller')) return [];
    return ['bludgeoning', 'cold', 'fire'];
  }

  if (feat.sourceId === MAGIC_WARRIOR_DED_ID) {
    if ((pc.focusPointsMax ?? 0) <= 0) return [];
    return ['arcana', 'nature'];
  }

  if (feat.sourceId === MAGIC_WARRIOR_ASPECT_ID || feat.sourceId === MAGIC_WARRIOR_TRANSFORM_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'magicWarrior')) return [];
    const spec = MAGIC_WARRIOR_SPELLS[feat.sourceId];
    const max = pc.focusPointsMax;
    if (typeof max !== 'number' || !Number.isSafeInteger(max) || max < 0 || max > 3) return [];
    if (pc.focusSpells.some((s) => s.publishedSpellSourceId === spec.spellId || s.name === spec.spell)) return [];
    return magicWarriorTraditions(pc);
  }

  if (feat.sourceId === JALMERI_HEAVENSEEKER_ID) {
    const untrained = (['acrobatics', 'occultism'] as const).filter((k) => (pc.skills[k]?.profRank ?? 0) === 0);
    const skillChoices = untrained.length ? [...untrained] : (['acrobatics', 'occultism'] as const);
    const hasQiSpells = pc.feats.some((f) => canonicalFeatName(f.name) === 'qi spells');
    if (hasQiSpells) {
      const monkFeats = eligibleMonkLevelOneFeats(pc);
      return skillChoices.flatMap((sk) => monkFeats.map((mf) => `${sk} | ${mf}`));
    }
    const max = pc.focusPointsMax;
    if (typeof max !== 'number' || !Number.isSafeInteger(max) || max < 0 || max > 3) return [];
    if (pc.spellcasters.some((sc) => sc.archetypeDedicationSourceId === feat.sourceId)) return [];
    if (pc.spellcasters.some((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0) === undefined)) return [];
    const spells = (Object.keys(QI_SPELLS) as (keyof typeof QI_SPELLS)[]).filter(
      (name) => !pc.focusSpells.some((s) => s.publishedSpellSourceId === QI_SPELLS[name] || s.name === name),
    );
    return skillChoices.flatMap((sk) => spells.map((sp) => `${sk} | ${sp}`));
  }

  return [];
}

export function acquireLevelFourFollowup(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  if (!reviewedLevelFourFollowup(feat) || record.name !== feat.n || record.category !== 'Archetype' || record.level !== pc.level || !record.slot ||
    record.publishedFeatSourceId !== feat.sourceId || lookupCompendiumFeat(feat.n)?.sourceId !== feat.sourceId || !record.extra) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  if (!levelFourFollowupOptions(before, feat).includes(record.extra)) return;

  if (feat.sourceId === BASIC_CAPTIVATOR_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'basicCaptivatorSpellcasting')) return;
    const idx = captivatorPoolIndex(pc);
    if (idx < 0) return;
    const source = lookupCompendiumSpell(record.extra);
    if (!source?.sourceId || source.r !== 1 || source.fo || !source.tr.includes('occult') ||
      !(source.t.includes('illusion') || source.t.includes('mental')) || (source.ra && source.ra !== 'common') || isDniCompendiumSpell(source)) return;
    const spell = resolveSpellEntry(source.n, 1, 'occult', pc.level, false, true);
    if (spell.publishedSpellSourceId !== source.sourceId || !spell.isInnate || spell.ruleStatus === 'custom') return;
    const pool = pc.spellcasters[idx];
    return {
      ...pc,
      spellcasters: pc.spellcasters.map((sc, i) => i === idx ? { ...pool, spells: [...pool.spells, spell] } : sc),
    };
  }

  if (feat.sourceId === VERSATILE_MUTATION_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'versatileMutation')) return;
    return { ...pc, specials: [...pc.specials, 'Versatile Mutation: ' + record.extra] };
  }

  if (feat.sourceId === MORTIFICATION_ID) {
    return ownedArchetypeGrant({ ...pc, side: 'pc' }, 'mortification') ? pc : undefined;
  }

  if (feat.sourceId === WORMSKIN_ID) {
    return ownedArchetypeGrant({ ...pc, side: 'pc' }, 'wormskin') ? pc : undefined;
  }

  if (feat.sourceId === MAGIC_WARRIOR_DED_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'magicWarrior')) return;
    const skill = record.extra as SkillKey;
    if (skill !== 'arcana' && skill !== 'nature') return;
    const existingLore = pc.lores.find((l) => loreIdentity(l.name) === 'magic warrior');
    const loreRank: ProficiencyRank = existingLore && existingLore.profRank >= 2 ? 4 : 2;
    const lores = !existingLore || loreRank > existingLore.profRank
      ? projectNamedLoreRankFloor(pc.lores, existingLore?.name ?? 'Magic Warrior Lore', loreRank, pc.level, pc.attributes.int)
      : pc.lores;
    return { ...pc, skills: trainOrExpert(pc, skill, true), lores };
  }

  if (feat.sourceId === MAGIC_WARRIOR_ASPECT_ID || feat.sourceId === MAGIC_WARRIOR_TRANSFORM_ID) {
    const spec = MAGIC_WARRIOR_SPELLS[feat.sourceId];
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, spec.grant)) return;
    const tradition = record.extra as SpellTradition;
    if (!magicWarriorTraditions(before).includes(tradition)) return;
    const source = lookupCompendiumSpell(spec.spell);
    if (!source || source.sourceId !== spec.spellId || !source.fo || source.r !== spec.rank || isDniCompendiumSpell(source)) return;
    const spell = resolveSpellEntry(source.n, spec.rank, tradition, pc.level, true);
    if (!spell.isFocus || spell.publishedSpellSourceId !== spec.spellId || spell.ruleStatus === 'custom') return;
    const max = before.focusPointsMax, current = before.focusPointsCurrent;
    if (typeof max !== 'number' || typeof current !== 'number' || !Number.isSafeInteger(max) || max < 0 || max > 3 || !Number.isSafeInteger(current) || current < 0 || current > max) return;
    const nextMax = Math.min(3, max + 1);
    return {
      ...pc,
      focusSpells: [...pc.focusSpells, spell],
      focusPointsMax: nextMax,
      focusPointsCurrent: current + nextMax - max,
    };
  }

  if (feat.sourceId === JALMERI_HEAVENSEEKER_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'jalmeriHeavenseeker')) return;
    const parts = record.extra.split('|').map((s) => s.trim());
    if (parts.length !== 2) return;
    const [skillRaw, choiceName] = parts;
    if (skillRaw !== 'acrobatics' && skillRaw !== 'occultism') return;
    const bothTrained = (before.skills.acrobatics?.profRank ?? 0) >= 2 && (before.skills.occultism?.profRank ?? 0) >= 2;
    const skills = trainOrExpert(pc, skillRaw, bothTrained);
    const hasQiSpells = before.feats.some((f) => canonicalFeatName(f.name) === 'qi spells');

    if (hasQiSpells) {
      if (!eligibleMonkLevelOneFeats(before).includes(choiceName)) return;
      const granted = classifyImportedFeat(choiceName, 'Class', pc.level);
      if (!granted.publishedFeatSourceId || isDniFeat(granted.name, granted.publishedFeatSourceId)) return;
      return {
        ...pc,
        skills,
        feats: [...pc.feats, { ...granted, slot: 'Granted by Jalmeri Heavenseeker Dedication' }],
      };
    }

    if (!(choiceName in QI_SPELLS)) return;
    const spellId = QI_SPELLS[choiceName as keyof typeof QI_SPELLS];
    const source = lookupCompendiumSpell(choiceName);
    if (!source || source.sourceId !== spellId || !source.fo || source.r !== 1 || isDniCompendiumSpell(source)) return;
    const spell = resolveSpellEntry(source.n, 1, 'occult', pc.level, true);
    if (!spell.isFocus || spell.publishedSpellSourceId !== spellId || spell.ruleStatus === 'custom') return;
    const qiSpellsFeat = classifyImportedFeat('Qi Spells', 'Feature', pc.level);
    if (qiSpellsFeat.publishedFeatSourceId !== 'feats:yA9tsWT9uzL2REnw' || isDniFeat(qiSpellsFeat.name, qiSpellsFeat.publishedFeatSourceId)) return;
    const max = before.focusPointsMax, current = before.focusPointsCurrent;
    if (typeof max !== 'number' || typeof current !== 'number' || !Number.isSafeInteger(max) || max < 0 || max > 3 || !Number.isSafeInteger(current) || current < 0 || current > max) return;
    const ranks = pc.spellcasters.map((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0));
    if (ranks.some((r) => r === undefined)) return;
    const rank = Math.max(2, ...ranks.map((r) => r ?? 0)) as ProficiencyRank;
    const stat = (sc: SpellcasterProfile): SpellcasterProfile => ({
      ...sc,
      proficiencyRank: rank,
      attackBonus: pc.attributes[sc.ability] + pc.level + rank,
      spellDC: 10 + pc.attributes[sc.ability] + pc.level + rank,
    });
    const pool = stat({
      name: 'Jalmeri Heavenseeker Dedication (Focus)',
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
    return {
      ...pc,
      skills,
      feats: [...pc.feats, { ...qiSpellsFeat, slot: 'Granted by Jalmeri Heavenseeker Dedication' }],
      spellcasters: [...pc.spellcasters.map(stat), pool],
      focusSpells: [...pc.focusSpells, spell],
      focusPointsMax: nextMax,
      focusPointsCurrent: current + nextMax - max,
    };
  }

  return;
}
