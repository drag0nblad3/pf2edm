import type { AttributeKey, CharacterSheet, ImportedFeat, ProficiencyRank, SkillKey, SpellcasterProfile, SpellEntry } from '../types/pf2e';
import {trainOrExpert} from './skillRank';
import featLinks from '../data/compendium/feats-source-links.json';
import type { RuleElement } from './rules/core/contracts';
import { DOMAIN_INITIAL_SPELLS } from './rules/progression/domainSpells';
import type { FeatOwner } from './rules/imports/runtimeModifiers';
import { isDniCompendiumFeat, isDniCompendiumSpell, isDniFeat } from './compendium/contentDni';
import { listCompendiumFeats, listCompendiumSpells, lookupCompendiumFeat, lookupCompendiumSpell, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { canonicalFeatName, checkFeatEligibility, contextFromCharacter } from './rulesFilter';
import { PSI_DEVELOPMENT, applyPsiDevelopment, psiDevelopmentOptions } from './rules/spellcasting/archetypePsychic';
import { DEVOUT_BLESSING_ID } from './rules/progression/champion';
import { applyDevoutBlessing, devoutBlessingOptions } from './campaigns/championBlessingAdvancement';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';
import { createFamiliar } from './pf2eCompanions';
import { projectNamedLoreRankFloor, loreIdentity } from './rules/exploration/skillTrainingFeats';
import { COMMON_LANGUAGES } from '../data/characterBuilder/languages';
import { applyOwnedDedicationSkillFloors } from './ownedDedicationSkillFloors';
import { isPalatineDetective } from './palatineDetectiveSource';
import {
  applyExistingLevelFourChoice,
  applyExistingLevelFourDirectGrant,
  existingLevelFourChoiceOptions,
  existingLevelFourDefenseElements,
  reviewedExistingLevelFourChoice,
} from './archetypeLevelFourExistingGrants';
import {
  applyClassDedicationL4Choice,
  applyClassDedicationL4Direct,
  classDedicationL4ChoiceOptions,
  reviewedClassDedicationL4Choice,
} from './archetypeClassDedicationL4';

type Tradition = 'arcane' | 'divine' | 'occult' | 'primal';

const ACTION_NOTES: Readonly<Record<string, { actions: 1 | 2 | 3 | 'reaction' | 'free' | 'passive'; summary: string }>> = {
  'Offer Story': { actions: 2, summary: 'Share a tale tied to your exploration or encounter to bolster allies with Isthralei\'s aid.' },
  'Mystic Aegis': { actions: 'reaction', summary: 'With a free hand, when a creature you identified with Recall Knowledge would damage you: resistance to all of that damage equal to 2 + half your level, rounded up.' },
  'Stonestrike Stance': { actions: 1, summary: 'Enter Stonestrike Stance to empower unarmed Strikes with earthen force.' },
  'Starlit Transformation': { actions: 1, summary: 'Activate your constellation seal to transform into your sentinel form.' },
  'Binding Vow': { actions: 1, summary: 'Bind an agreement with eldritch force.' },
};

const DEDICATION_CHOICE_IDS = {
  stonebound: 'feats:jp7nDEmyRUtR5KFG',
  eldritchResearcher: 'feats:lslR2UfP3ze7TFYu',
  soulWarden: 'feats:yWawboNWFoJMVl0g',
  runescarred: 'feats:luKAFJAvdbAgEwV7',
  ghostHunter: 'feats:mkp6lhBbTASEmKwY',
  oatiaSkysage: 'feats:mrxAX7h5ya9Z7QV9',
  hedgeMage: 'feats:R8yrfP6GDYT7gb0z',
  campfireChronicler: 'feats:MFsCCVgU0z4N9bmY',
  pactbinder: 'feats:uD8J9wAE3KB2w0Cf',
} as const;

const DEDICATION_DIRECT_ROWS: Readonly<Record<string, { id: string; minLevel: 2 | 4; lores?: readonly string[]; skills?: readonly SkillKey[]; ability?: string }>> = {
  'Oozemorph Dedication': { id: 'feats:20jNBiIIxaiOVyi0', minLevel: 2, skills: ['occultism'], lores: ['Ooze Lore'] },
  'Kitharodian Actor Dedication': { id: 'feats:Xiv87UvRqfLPqvin', minLevel: 2, skills: ['society'], lores: ['Theater Lore'] },
  'Stone Brawler Dedication': { id: 'feats:sjVDquil4S6pIror', minLevel: 2, ability: 'Stonestrike Stance' },
  'Vigilante Dedication': { id: 'feats:uqIiSDbv80TbRwTQ', minLevel: 2 },
  'Crystal Keeper Dedication': { id: 'feats:ELdUj5ihdivlgb3H', minLevel: 4 },
  'Starstone Aspirant Dedication': { id: 'feats:2tF5kSGaSEmhQg1i', minLevel: 2 },
  'Palatine Detective Dedication': { id: 'feats:LlTIbv1py77nACkI', minLevel: 2, ability: 'Mystic Aegis' },
  'Starlit Sentinel Dedication': { id: 'feats:Tqarg0W2YEUfgEsn', minLevel: 2, ability: 'Starlit Transformation' },
  'Infernal Pactbreaker Dedication': { id: 'feats:GChkYVGsDVimNB40', minLevel: 2 },
  'Familiar Sage Dedication': { id: 'feats:YKBDNQEqYPKE8dlH', minLevel: 4 },
};

type DomainFeatSpec = {
  readonly id: string;
  readonly name: string;
  readonly rootId: string;
  readonly rootName: string;
  readonly domains: readonly string[];
  readonly tradition?: Tradition;
  readonly ability: AttributeKey;
  readonly maxPicks: number;
  readonly sanctification?: 'Holy';
  readonly unholyPact?: true;
};

const DOMAIN_FEAT_SPECS: readonly DomainFeatSpec[] = [
  { id: 'feats:2KZG1KvQjBgcSSNA', name: "Listener's Boon", rootId: DEDICATION_CHOICE_IDS.campfireChronicler, rootName: 'Campfire Chronicler Dedication', domains: ['fire', 'knowledge', 'protection', 'travel'], tradition: 'divine', ability: 'wis', maxPicks: 1 },
  { id: 'feats:vVqOBzWTpWirPbrK', name: 'Seeker of Truths', rootId: DEDICATION_CHOICE_IDS.eldritchResearcher, rootName: 'Eldritch Researcher Dedication', domains: ['knowledge', 'secrecy', 'truth'], ability: 'int', maxPicks: 3 },
  { id: 'feats:Q64lP7DFoiM4dAqo', name: 'Diabolic Usurpation', rootId: 'feats:GChkYVGsDVimNB40', rootName: 'Infernal Pactbreaker Dedication', domains: ['fire', 'trickery', 'tyranny'], tradition: 'divine', ability: 'int', maxPicks: 1 },
  { id: 'feats:p6TGLeRmYINvbLNW', name: 'Holy Bloom', rootId: 'feats:LlV0KHIebzdczgyD', rootName: 'Rose Warden Dedication', domains: ['freedom', 'zeal'], tradition: 'divine', ability: 'wis', maxPicks: 2, sanctification: 'Holy' },
  { id: 'feats:U7dntZ2dAklzsqw8', name: 'Blessing of the Sun Gods', rootId: 'feats:rJ1XxUEACaQA9Lyo', rootName: 'Bright Lion Dedication', domains: ['ambition', 'cities', 'darkness', 'dreams', 'family', 'fire', 'freedom', 'healing', 'moon', 'passion', 'sun'], tradition: 'divine', ability: 'cha', maxPicks: 1 },
  { id: 'feats:qpdhn8p77bzqw7YU', name: 'Unholy Pact', rootId: 'feats:DBWQQ5L6B8golwEZ', rootName: 'Hellbound Aspirant Dedication', domains: ['fire', 'trickery', 'tyranny'], tradition: 'divine', ability: 'cha', maxPicks: 1, unholyPact: true },
];

type ChosenFocusPairSpec = {
  readonly id: string;
  readonly name: string;
  readonly rootId: string;
  readonly rootName: string;
  readonly spells: readonly string[];
  readonly tradition: Tradition;
  readonly ability: AttributeKey;
  readonly maxPicks: number;
};

const CHOSEN_FOCUS_PAIR_SPECS: readonly ChosenFocusPairSpec[] = [
  { id: 'feats:lyJ3pPvZAr9nRco6', name: 'Hallowed Initiate', rootId: 'feats:63L2iSAxkHyq6qEt', rootName: 'Hallowed Necromancer Dedication', spells: ['Call of the Grave', "Death's Call"], tradition: 'divine', ability: 'wis', maxPicks: 2 },
  { id: 'feats:AizxNcCJIEuXDj4a', name: 'Special Sentinel Technique', rootId: 'feats:Tqarg0W2YEUfgEsn', rootName: 'Starlit Sentinel Dedication', spells: ['Luminous Stardust Healing', 'Shining Starlight Attack'], tradition: 'arcane', ability: 'cha', maxPicks: 2 },
  { id: 'feats:Fp2ITpUZMXrSg3YN', name: 'Wyldsinger', rootId: 'feats:pwiUuuUtifbAkaHl', rootName: 'Wylderheart Dedication', spells: ['Menacing Lament', 'Valiant Anthem'], tradition: 'primal', ability: 'wis', maxPicks: 2 },
];

const CHOICE_FOLLOWUP_IDS = {
  elementalExistence: 'feats:IUQPZnHQYQbnxFzo',
  socialPurview: 'feats:rNPeOwFZE5Ma18JJ',
  animalActor: 'feats:pShjDoTqAdX1m3DK',
  cycleSpell: 'feats:EsA2F4R3UwUdI8Px',
  spellRunes: 'feats:FItD6HmjasjbLdgS',
  esotericSpellcasting: 'feats:YtfmSKoUFjnqEH0T',
  spiritSpells: 'feats:Daap4ugeDZQWoPCx',
  minorDeificPower: 'feats:TUeIJ8TVGxIyd8dr',
  piratesPet: 'feats:TICDIaGvSqWHncox',
} as const;

const DIRECT_FOLLOWUP_IDS = {
  crystalWardSpells: 'feats:NrZt98r47sPSQ06j',
  pinTheSpears: 'feats:63HiyXoIndq7yYmV',
  wardingLight: 'feats:J1MURfqf0kbxrKG9',
  corpseTendersFont: 'feats:LQ5YW01UD9hGKk0l',
  huldraRenewal: 'feats:ByFircdZMLPOe58K',
  patronsGlamour: 'feats:ejGRaQTZYWFSFIW0',
  peerPastTheHedge: 'feats:h0d4RFPCZXnMA71w',
  stargazersEyes: 'feats:5KXJkEs39y1gaPEm',
  eyesOfNight: 'feats:0FhAVgP4Z44BM6c5',
  brilliantCrafter: 'feats:GV0lOcVgcetsUlLO',
  theDeadTellTales: 'feats:6WsUotDsr7TUVDkE',
  ghostlyResistance: 'feats:pwM4RGwCTLiVSic0',
  disturbingDefense: 'feats:zWEu9xuAxBnPoSrv',
  stoneySkin: 'feats:81jhTqJ4xLJvcZcr',
} as const;

export const EYES_OF_NIGHT_MIDNIGHT_ID = DIRECT_FOLLOWUP_IDS.eyesOfNight;

function ownsRoot(pc: { level: number; feats?: FeatOwner['feats'] }, rootId: string, rootName: string, minLevel = 2) {
  const matches = (pc.feats ?? []).filter((f) =>
    f.publishedFeatSourceId === rootId &&
    f.name === rootName &&
    Number.isSafeInteger(f.level) &&
    f.level >= minLevel &&
    f.level <= pc.level &&
    !isDniFeat(f.name, rootId) &&
    (!f.sourceLink || (f.sourceLink.documentId === rootId && f.sourceLink.revision === featLinks.revision)),
  );
  return matches.length === 1 ? matches[0] : undefined;
}

function appendAbilityNote(pc: CharacterSheet, featName: string, abilityName: string): ImportedFeat[] {
  if (pc.feats.some((f) => canonicalFeatName(f.name) === canonicalFeatName(abilityName))) return pc.feats;
  const classified = classifyImportedFeat(abilityName, 'Feature', pc.level);
  const note = ACTION_NOTES[abilityName];
  return [
    ...pc.feats,
    {
      ...classified,
      ...(classified.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: 'Granted by ' + featName,
    },
  ];
}

function sharedCasterRank(pc: CharacterSheet): ProficiencyRank | undefined {
  const ranks = pc.spellcasters.map((sc) =>
    advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0),
  );
  if (ranks.some((r) => r === undefined)) return;
  return Math.max(2, ...ranks.map((r) => r ?? 0)) as ProficiencyRank;
}

function syncCasterStats(pc: CharacterSheet, rank: ProficiencyRank): SpellcasterProfile[] {
  return pc.spellcasters.map((sc) => ({
    ...sc,
    proficiencyRank: rank,
    attackBonus: pc.attributes[sc.ability] + pc.level + rank,
    spellDC: 10 + pc.attributes[sc.ability] + pc.level + rank,
  }));
}

function appendOrUpdateInnatePool(
  pc: CharacterSheet,
  poolName: string,
  tradition: Tradition,
  ability: AttributeKey,
  entries: SpellEntry[],
): CharacterSheet | undefined {
  const rank = sharedCasterRank(pc);
  if (!rank) return;
  const existing = pc.spellcasters.find((sc) => sc.name === poolName);
  if (existing && (existing.castingType !== 'innate' || existing.tradition !== tradition)) return;
  const pools = syncCasterStats(pc, rank);
  const deduped = existing
    ? pools.map((sc) => sc.name === poolName
      ? { ...sc, spells: [...sc.spells, ...entries.filter((e) => !sc.spells.some((s) => s.publishedSpellSourceId === e.publishedSpellSourceId))] }
      : sc)
    : [
        ...pools,
        {
          name: poolName,
          castingSource: 'innate' as const,
          castingType: 'innate' as const,
          tradition,
          ability,
          proficiencyRank: rank,
          attackBonus: pc.attributes[ability] + pc.level + rank,
          spellDC: 10 + pc.attributes[ability] + pc.level + rank,
          slotsMax: {},
          slotsUsed: {},
          spells: entries,
        },
      ];
  return { ...pc, spellcasters: deduped };
}

function appendFocusGrant(
  pc: CharacterSheet,
  poolName: string,
  rootId: string,
  tradition: Tradition,
  ability: AttributeKey,
  spellName: string,
): CharacterSheet | undefined {
  const src = lookupCompendiumSpell(spellName);
  if (!src?.sourceId || !src.fo || isDniCompendiumSpell(src)) return;
  if (pc.focusSpells.some((s) => s.publishedSpellSourceId === src.sourceId || normalizeRulesName(s.name) === normalizeRulesName(src.n))) return;
  const entry = resolveSpellEntry(src.n, src.r, tradition, pc.level, true);
  if (!entry.isFocus || entry.publishedSpellSourceId !== src.sourceId || entry.ruleStatus === 'custom') return;
  const rank = sharedCasterRank(pc);
  if (!rank) return;
  const hasPool = pc.spellcasters.some((sc) => sc.archetypeDedicationSourceId === rootId || sc.name === poolName);
  const pools = syncCasterStats(pc, rank);
  if (!hasPool) {
    pools.push({
      name: poolName,
      castingSource: 'focus',
      archetypeDedicationSourceId: rootId,
      tradition,
      castingType: 'prepared',
      ability,
      proficiencyRank: rank,
      attackBonus: pc.attributes[ability] + pc.level + rank,
      spellDC: 10 + pc.attributes[ability] + pc.level + rank,
      slotsMax: {},
      slotsUsed: {},
      spells: [],
      preparedCantrips: [],
      preparationAccess: 'known',
    });
  }
  const max = pc.focusPointsMax;
  const current = pc.focusPointsCurrent;
  const nextMax = Math.min(3, max + 1);
  return {
    ...pc,
    spellcasters: pools,
    focusSpells: [...pc.focusSpells, entry],
    focusPointsMax: nextMax,
    focusPointsCurrent: Math.min(nextMax, current + (nextMax - max)),
  };
}

export function reviewedDomainInnateDirectDedication(feat: CompendiumFeat): boolean {
  if (isDniCompendiumFeat(feat)) return false;
  const row = DEDICATION_DIRECT_ROWS[feat.n];
  return !!row && feat.sourceId === row.id && feat.l === row.minLevel;
}

export function canAcquireDomainInnateDirectDedication(pc: CharacterSheet, feat: CompendiumFeat): boolean {
  if (!reviewedDomainInnateDirectDedication(feat) || pc.source !== 'builder' || pc.level < feat.l) return false;
  if (feat.sourceId === DEDICATION_DIRECT_ROWS['Familiar Sage Dedication'].id) {
    const hasFam = (pc.companions ?? []).some((c) => c.kind === 'familiar');
    const canCast = pc.spellcasters.length > 0;
    return hasFam && canCast;
  }
  return true;
}

export function applyDomainInnateDirectDedication(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedDomainInnateDirectDedication(feat)) return after;
  if (!canAcquireDomainInnateDirectDedication(before, feat)) return;
  const row = DEDICATION_DIRECT_ROWS[feat.n];
  if (!row) return;
  let next = after;
  for (const sk of row.skills ?? []) next = { ...next, skills: trainOrExpert(next, sk, true) };
  for (const lore of row.lores ?? []) {
    const hasLore = before.lores.some((l) => loreIdentity(l.name) === loreIdentity(lore));
    next = { ...next, lores: projectNamedLoreRankFloor(next.lores, lore, hasLore ? 4 : 2, next.level, next.attributes.int) };
  }
  if (row.ability) next = { ...next, feats: appendAbilityNote(next, feat.n, row.ability) };
  if (feat.sourceId === DEDICATION_DIRECT_ROWS['Familiar Sage Dedication'].id) {
    const child = classifyImportedFeat('Enhanced Familiar', 'Feature', next.level);
    if (!child.publishedFeatSourceId || isDniFeat(child.name, child.publishedFeatSourceId)) return;
    if (!next.feats.some((f) => f.publishedFeatSourceId === child.publishedFeatSourceId || canonicalFeatName(f.name) === 'enhanced familiar')) {
      next = { ...next, feats: [...next.feats, { ...child, slot: 'Granted by ' + feat.n }] };
    }
  }
  if (feat.sourceId === DEDICATION_DIRECT_ROWS['Infernal Pactbreaker Dedication'].id) {
    const rank = sharedCasterRank(next);
    if (!rank) return;
    const pools = syncCasterStats(next, rank);
    if (!pools.some((sc) => sc.archetypeDedicationSourceId === feat.sourceId)) {
      pools.push({
        name: 'Infernal Pactbreaker Dedication (Divine)',
        castingSource: 'archetype',
        archetypeDedicationSourceId: feat.sourceId,
        tradition: 'divine',
        castingType: 'prepared',
        preparationAccess: 'known',
        ability: 'int',
        proficiencyRank: rank,
        attackBonus: next.attributes.int + next.level + rank,
        spellDC: 10 + next.attributes.int + next.level + rank,
        slotsMax: {},
        slotsUsed: {},
        spells: [],
        preparedCantrips: [],
      });
    }
    next = { ...next, spellcasters: pools };
  }
  return next;
}

export function reviewedDomainInnateChoiceDedication(feat: CompendiumFeat): boolean {
  if (isDniCompendiumFeat(feat) || feat.l !== 2) return false;
  return Object.values(DEDICATION_CHOICE_IDS).includes(feat.sourceId as typeof DEDICATION_CHOICE_IDS[keyof typeof DEDICATION_CHOICE_IDS]);
}

function choiceDedicationOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  if (feat.sourceId === DEDICATION_CHOICE_IDS.soulWarden) {
    return Math.max(pc.skills.occultism.profRank,pc.skills.religion.profRank)>=2
      ? ['I worship Pharasma','I worship a psychopomp usher'] : [];
  }
  const allSkills = (Object.keys(pc.skills) as SkillKey[]).sort();
  const untrained = allSkills.filter((k) => (pc.skills[k]?.profRank ?? 0) === 0);

  if (feat.sourceId === DEDICATION_CHOICE_IDS.stonebound) {
    const hasLore = pc.lores.some((l) => loreIdentity(l.name) === 'plane of earth');
    const hasTerran = pc.languages.some((l) => l.trim().toLowerCase() === 'terran');
    const skillOpts = hasLore && untrained.length ? untrained.map((s) => 'Skill: ' + s) : ['Lore: Plane of Earth Lore'];
    const langOpts = hasTerran ? COMMON_LANGUAGES.filter((l) => !pc.languages.some((owned) => owned.trim().toLowerCase() === l.toLowerCase())).map((l) => 'Language: ' + l) : ['Language: Terran'];
    if (!hasLore && !hasTerran) return ['Standard'];
    const out: string[] = [];
    for (const sk of skillOpts) for (const lg of langOpts) out.push(`${sk} · ${lg}`);
    return out;
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.eldritchResearcher) {
    if ((pc.skills.arcana?.profRank ?? 0) < 2 || (pc.skills.occultism?.profRank ?? 0) < 2) return [];
    const cantrips = listCompendiumSpells().filter((s) => s.r === 0 && !s.fo && (!s.ra || s.ra === 'common') && !isDniCompendiumSpell(s) && (s.tr.includes('arcane') || s.tr.includes('occult'))).sort((a, b) => a.n.localeCompare(b.n));
    const out: string[] = [];
    for (const sk of ['arcana', 'occultism'] as const) {
      for (const c of cantrips) {
        if (c.tr.includes('arcane')) out.push(`Expert: ${sk} · Arcane: ${c.n}`);
        if (c.tr.includes('occult')) out.push(`Expert: ${sk} · Occult: ${c.n}`);
      }
    }
    return out;
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.runescarred) {
    if ((pc.skills.arcana?.profRank ?? 0) < 2) return [];
    return listCompendiumSpells()
      .filter((s) => s.r === 0 && !s.fo && s.tr.includes('arcane') && (!s.ra || s.ra === 'common') && !isDniCompendiumSpell(s))
      .map((s) => s.n)
      .sort((a, b) => a.localeCompare(b));
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.ghostHunter) {
    if ((pc.skills.occultism?.profRank ?? 0) < 2 && (pc.skills.religion?.profRank ?? 0) < 2) return [];
    return ['Spirit Lore', 'Haunt Lore'];
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.oatiaSkysage) {
    if ((pc.skills.occultism?.profRank ?? 0) < 2) return [];
    const cantrips = ['Detect Magic', 'Guidance', 'Know the Way', 'Read Aura'];
    const skills = pc.lores.some((l) => loreIdentity(l.name) === 'astronomy') ? ['Occultism (Expert)'] : ['Astronomy Lore', 'Occultism (Expert)'];
    const out: string[] = [];
    for (const sk of skills) {
      for (let i = 0; i < cantrips.length; i++) {
        for (let j = i + 1; j < cantrips.length; j++) out.push(`${sk} | ${cantrips[i]} | ${cantrips[j]}`);
      }
    }
    return out;
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.hedgeMage) {
    const abilities = (['int', 'wis'] as const).filter((a) => pc.attributes[a] >= 2);
    if (!abilities.length) return [];
    const out: string[] = [];
    for (const sk of ['arcana', 'nature', 'occultism', 'religion'] as const) {
      for (const ab of abilities) out.push(`Skill: ${sk} · Ability: ${ab}`);
    }
    return out;
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.campfireChronicler) {
    const rel = (pc.skills.religion?.profRank ?? 0) >= 2;
    const sur = (pc.skills.survival?.profRank ?? 0) >= 2;
    if (!rel && !sur) return ['Standard'];
    if (rel && sur) {
      const out: string[] = [];
      for (let i = 0; i < untrained.length; i++) for (let j = i + 1; j < untrained.length; j++) out.push(`Skills: ${untrained[i]}, ${untrained[j]}`);
      return out.length ? out : ['Standard'];
    }
    return untrained.length ? untrained.map((s) => 'Skill: ' + s) : ['Standard'];
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.pactbinder) {
    if ((pc.skills.diplomacy?.profRank ?? 0) < 2) return [];
    return (['arcana', 'nature', 'occultism', 'religion'] as const).filter((k) => (pc.skills[k]?.profRank ?? 0) >= 2);
  }

  return [];
}

function applyChoiceDedication(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  const extra = record.extra ?? '';
  if (!extra) return;

  if (feat.sourceId === DEDICATION_CHOICE_IDS.soulWarden) {
    if (!choiceDedicationOptions(pc,feat).includes(extra)) return;
    const entry=resolveSpellEntry('Vitality Lash',0,'divine',pc.level,false,true);
    if (!entry.isCantrip || entry.publishedSpellSourceId!=='spells:kcelf6IHl3L9VXXg' || isDniCompendiumSpell(lookupCompendiumSpell(entry.name)!)) return;
    return appendOrUpdateInnatePool(pc,'Soul Warden (Innate)','divine','wis',[entry]);
  }
  if (feat.sourceId === DEDICATION_CHOICE_IDS.stonebound) {
    const hasLore = pc.lores.some((l) => loreIdentity(l.name) === 'plane of earth');
    let next: CharacterSheet = {
      ...pc,
      lores: projectNamedLoreRankFloor(pc.lores, 'Plane of Earth Lore', 2, pc.level, pc.attributes.int),
    };
    if (extra !== 'Standard') {
      const skillMatch = /Skill: ([a-z]+)/.exec(extra);
      if (skillMatch && hasLore) next = { ...next, skills: trainOrExpert(next, skillMatch[1] as SkillKey, false) };
      const langMatch = /Language: (.+)$/.exec(extra);
      if (langMatch && !next.languages.some((l) => l.toLowerCase() === langMatch[1].toLowerCase())) {
        next = { ...next, languages: [...next.languages, langMatch[1]] };
      }
    } else if (!next.languages.some((l) => l.toLowerCase() === 'terran')) {
      next = { ...next, languages: [...next.languages, 'Terran'] };
    }
    return next;
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.eldritchResearcher) {
    const m = /^Expert: (arcana|occultism) · (Arcane|Occult): (.+)$/.exec(extra);
    if (!m) return;
    const [, skill, tradCap, spellName] = m;
    const trad = tradCap.toLowerCase() as 'arcane' | 'occult';
    const src = lookupCompendiumSpell(spellName);
    if (!src?.sourceId || src.r !== 0 || !src.tr.includes(trad) || isDniCompendiumSpell(src)) return;
    const entry = resolveSpellEntry(src.n, 0, trad, pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    const withSkill = { ...pc, skills: trainOrExpert(pc, skill as SkillKey, true) };
    return appendOrUpdateInnatePool(withSkill, 'Eldritch Researcher Dedication (' + tradCap + ')', trad, 'int', [entry]);
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.runescarred) {
    const src = lookupCompendiumSpell(extra);
    if (!src?.sourceId || src.r !== 0 || !src.tr.includes('arcane') || isDniCompendiumSpell(src)) return;
    const entry = resolveSpellEntry(src.n, 0, 'arcane', pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    const hasLore = pc.lores.some((l) => loreIdentity(l.name) === 'thassilon');
    const updated: CharacterSheet = {
      ...pc,
      skills: trainOrExpert(pc, 'arcana', true),
      lores: projectNamedLoreRankFloor(pc.lores, 'Thassilon Lore', hasLore ? 4 : 2, pc.level, pc.attributes.int),
    };
    return appendOrUpdateInnatePool(updated, 'Runescarred Dedication (Innate)', 'arcane', 'cha', [entry]);
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.ghostHunter) {
    if (extra !== 'Spirit Lore' && extra !== 'Haunt Lore') return;
    const id = loreIdentity(extra);
    const already = pc.lores.some((l) => loreIdentity(l.name) === id);
    return { ...pc, lores: projectNamedLoreRankFloor(pc.lores, extra, already ? 4 : 2, pc.level, pc.attributes.int) };
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.oatiaSkysage) {
    const parts = extra.split('|').map((s) => s.trim());
    if (parts.length !== 3) return;
    const [skPart, c1, c2] = parts;
    const entries = [c1, c2].flatMap((n) => {
      const s = lookupCompendiumSpell(n);
      if (!s?.sourceId || s.r !== 0 || isDniCompendiumSpell(s)) return [];
      const e = resolveSpellEntry(s.n, 0, 'occult', pc.level);
      return e.ruleStatus === 'custom' ? [] : [e];
    });
    if (entries.length !== 2) return;
    const rank = sharedCasterRank(pc);
    if (!rank) return;
    const nextSkills = skPart === 'Occultism (Expert)' ? trainOrExpert(pc, 'occultism', true) : pc.skills;
    const nextLores = skPart === 'Astronomy Lore' ? projectNamedLoreRankFloor(pc.lores, 'Astronomy Lore', 2, pc.level, pc.attributes.int) : pc.lores;
    const pools = syncCasterStats(pc, rank);
    pools.push({
      name: 'Oatia Skysage Dedication (Occult)',
      castingSource: 'archetype',
      archetypeDedicationSourceId: feat.sourceId,
      tradition: 'occult',
      castingType: 'spontaneous',
      ability: 'int',
      proficiencyRank: rank,
      attackBonus: pc.attributes.int + pc.level + rank,
      spellDC: 10 + pc.attributes.int + pc.level + rank,
      slotsMax: {},
      slotsUsed: {},
      spells: entries,
    });
    return { ...pc, skills: nextSkills, lores: nextLores, spellcasters: pools };
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.hedgeMage) {
    const m = /^Skill: (arcana|nature|occultism|religion) · Ability: (int|wis)$/.exec(extra);
    if (!m) return;
    const skill = m[1] as 'arcana' | 'nature' | 'occultism' | 'religion';
    const ability = m[2] as 'int' | 'wis';
    const trad: Tradition = skill === 'arcana' ? 'arcane' : skill === 'nature' ? 'primal' : skill === 'occultism' ? 'occult' : 'divine';
    const rank = sharedCasterRank(pc);
    if (!rank) return;
    const pools = syncCasterStats(pc, rank);
    pools.push({
      name: 'Hedge Mage Dedication (' + trad[0].toUpperCase() + trad.slice(1) + ')',
      castingSource: 'archetype',
      archetypeDedicationSourceId: feat.sourceId,
      tradition: trad,
      castingType: 'prepared',
      preparationAccess: 'known',
      ability,
      proficiencyRank: rank,
      attackBonus: pc.attributes[ability] + pc.level + rank,
      spellDC: 10 + pc.attributes[ability] + pc.level + rank,
      slotsMax: {},
      slotsUsed: {},
      spells: [],
      preparedCantrips: [],
    });
    return { ...pc, skills: trainOrExpert(pc, skill, true), spellcasters: pools };
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.campfireChronicler) {
    let next: CharacterSheet = {
      ...pc,
      skills: trainOrExpert({ ...pc, skills: trainOrExpert(pc, 'religion', false) }, 'survival', false),
      feats: appendAbilityNote(pc, feat.n, 'Offer Story'),
    };
    const m1 = /^Skill: ([a-z]+)$/.exec(extra);
    const m2 = /^Skills: ([a-z]+), ([a-z]+)$/.exec(extra);
    if (m1) next = { ...next, skills: trainOrExpert(next, m1[1] as SkillKey, false) };
    if (m2) next = { ...next, skills: trainOrExpert({ ...next, skills: trainOrExpert(next, m2[1] as SkillKey, false) }, m2[2] as SkillKey, false) };
    return next;
  }

  if (feat.sourceId === DEDICATION_CHOICE_IDS.pactbinder) {
    const sk = extra as SkillKey;
    if (!['arcana', 'nature', 'occultism', 'religion'].includes(sk)) return;
    const withSkills = { ...pc, skills: trainOrExpert({ ...pc, skills: trainOrExpert(pc, 'diplomacy', true) }, sk, true) };
    return { ...withSkills, feats: appendAbilityNote(withSkills, feat.n, 'Binding Vow') };
  }

  return;
}

export function reviewedDomainInnateChoice(feat: CompendiumFeat): boolean {
  if (isDniCompendiumFeat(feat)) return false;
  if (reviewedDomainInnateChoiceDedication(feat)) return true;
  if (feat.sourceId === DEVOUT_BLESSING_ID || feat.sourceId === PSI_DEVELOPMENT) return true;
  if (feat.l !== 4) return false;
  if (reviewedExistingLevelFourChoice(feat) || reviewedClassDedicationL4Choice(feat)) return true;
  return DOMAIN_FEAT_SPECS.some((s) => s.id === feat.sourceId && s.name === feat.n) ||
    CHOSEN_FOCUS_PAIR_SPECS.some((s) => s.id === feat.sourceId && s.name === feat.n) ||
    Object.values(CHOICE_FOLLOWUP_IDS).includes(feat.sourceId as typeof CHOICE_FOLLOWUP_IDS[keyof typeof CHOICE_FOLLOWUP_IDS]);
}

function ownedSocialPurviewDedicationChoices(pc: CharacterSheet): CompendiumFeat[] {
  const baseCtx = contextFromCharacter(pc);
  const ctx = { ...baseCtx, owned: new Set([...baseCtx.owned].filter((n) => !/ dedication$/i.test(n))) };
  const ownedNames = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  return listCompendiumFeats((f) =>
    f.l === 2 &&
    f.t.includes('archetype') &&
    f.t.includes('dedication') &&
    (!f.ra || f.ra === 'common') &&
    !isDniCompendiumFeat(f) &&
    !ownedNames.has(canonicalFeatName(f.n)) &&
    !canonicalFeatName(f.n).includes('multiclass') &&
    !['Sentinel Dedication', 'Champion Dedication', 'Barbarian Dedication', 'Fighter Dedication', 'Monk Dedication', 'Ranger Dedication', 'Rogue Dedication', 'Wizard Dedication', 'Cleric Dedication', 'Druid Dedication', 'Sorcerer Dedication', 'Bard Dedication', 'Witch Dedication', 'Oracle Dedication', 'Psychic Dedication', 'Alchemist Dedication', 'Kineticist Dedication', 'Magus Dedication', 'Necromancer Dedication', 'Animist Dedication'].includes(f.n) &&
    (reviewedDomainInnateDirectDedication(f) ||
      ['Scout Dedication', 'Bastion Dedication', 'Martial Artist Dedication', 'Blessed One Dedication', 'Familiar Master Dedication', 'Snarecrafter Dedication', 'Scroll Trickster Dedication', 'Herbalist Dedication', 'Poisoner Dedication', 'Talisman Dabbler Dedication', 'Wild Mimic Dedication', 'Assassin Dedication', 'Celebrity Dedication', 'Veil Dancer Dedication', 'Acrobat Dedication', 'Archaeologist Dedication'].includes(f.n)) &&
    checkFeatEligibility(f, ctx, { slotLevel: pc.level }).status === 'ok',
  ).sort((a, b) => a.n.localeCompare(b.n));
}

function oreadLevelOneOptions(pc: CharacterSheet): CompendiumFeat[] {
  const ctx = { ...contextFromCharacter(pc), ancestry: 'Oread', heritage: 'Oread' };
  const owned = new Set(pc.feats.map((f) => canonicalFeatName(f.name)));
  return listCompendiumFeats((f) =>
    f.c === 'ancestry' &&
    f.l === 1 &&
    f.t.includes('oread') &&
    (!f.ra || f.ra === 'common') &&
    !isDniCompendiumFeat(f) &&
    !owned.has(canonicalFeatName(f.n)) &&
    checkFeatEligibility(f, ctx, { slotLevel: 1 }).status === 'ok',
  ).sort((a, b) => a.n.localeCompare(b.n));
}

export function domainInnateFollowupOptions(pc: CharacterSheet, feat: CompendiumFeat): { options: string[]; allowNewLore: boolean } | undefined {
  if (!reviewedDomainInnateChoice(feat) || pc.source !== 'builder' || pc.level < feat.l) return;
  if (feat.sourceId === PSI_DEVELOPMENT) return { options: psiDevelopmentOptions(pc), allowNewLore: false };
  if (feat.sourceId === DEVOUT_BLESSING_ID) return { options: devoutBlessingOptions(pc), allowNewLore: false };
  if (reviewedExistingLevelFourChoice(feat)) return existingLevelFourChoiceOptions(pc, feat);
  if (reviewedClassDedicationL4Choice(feat)) return classDedicationL4ChoiceOptions(pc, feat);

  if (reviewedDomainInnateChoiceDedication(feat)) {
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n)) return { options: [], allowNewLore: false };
    return { options: choiceDedicationOptions(pc, feat), allowNewLore: false };
  }

  const domainSpec = DOMAIN_FEAT_SPECS.find((s) => s.id === feat.sourceId);
  if (domainSpec) {
    const ownedCount = pc.feats.filter((f) => f.publishedFeatSourceId === domainSpec.id).length;
    if (ownedCount >= domainSpec.maxPicks || !ownsRoot(pc, domainSpec.rootId, domainSpec.rootName)) return { options: [], allowNewLore: false };
    const options = domainSpec.domains
      .filter((d) => {
        const sp = DOMAIN_INITIAL_SPELLS[d]?.name;
        return !!sp && !pc.focusSpells.some((fs) => normalizeRulesName(fs.name) === normalizeRulesName(sp));
      })
      .map((d) => 'Domain: ' + d);
    return { options, allowNewLore: false };
  }

  const pairSpec = CHOSEN_FOCUS_PAIR_SPECS.find((s) => s.id === feat.sourceId);
  if (pairSpec) {
    const ownedCount = pc.feats.filter((f) => f.publishedFeatSourceId === pairSpec.id).length;
    if (ownedCount >= pairSpec.maxPicks || !ownsRoot(pc, pairSpec.rootId, pairSpec.rootName)) return { options: [], allowNewLore: false };
    return {
      options: pairSpec.spells.filter((sp) => !pc.focusSpells.some((fs) => normalizeRulesName(fs.name) === normalizeRulesName(sp))),
      allowNewLore: false,
    };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.elementalExistence) {
    if (!ownsRoot(pc, DEDICATION_CHOICE_IDS.stonebound, 'Stonebound Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    return { options: oreadLevelOneOptions(pc).map((f) => f.n), allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.socialPurview) {
    if (!ownsRoot(pc, DEDICATION_DIRECT_ROWS['Vigilante Dedication'].id, 'Vigilante Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    return { options: ownedSocialPurviewDedicationChoices(pc).map((f) => f.n), allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.animalActor) {
    if (!ownsRoot(pc, DEDICATION_DIRECT_ROWS['Kitharodian Actor Dedication'].id, 'Kitharodian Actor Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    return {
      options: ['Canine Lore', 'Equine Lore', 'Feline Lore', 'Primate Lore', 'Ursine Lore', 'Avian Lore'],
      allowNewLore: true,
    };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.cycleSpell) {
    if (!ownsRoot(pc, 'feats:yWawboNWFoJMVl0g', 'Soul Warden Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    return { options: ['Bless', 'Infuse Vitality', 'Heal'], allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.spellRunes) {
    if (!ownsRoot(pc, DEDICATION_CHOICE_IDS.runescarred, 'Runescarred Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    const options = listCompendiumSpells()
      .filter((s) => s.r === 1 && !s.fo && s.tr.includes('arcane') && (!s.ra || s.ra === 'common') && !isDniCompendiumSpell(s))
      .map((s) => s.n)
      .sort((a, b) => a.localeCompare(b));
    return { options, allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.esotericSpellcasting) {
    if (!ownsRoot(pc, DEDICATION_DIRECT_ROWS['Palatine Detective Dedication'].id, 'Palatine Detective Dedication')) return { options: [], allowNewLore: false };
    const existingTraditions = new Set(
      pc.feats.filter((f) => f.publishedFeatSourceId === feat.sourceId).map((f) => f.extra?.split(':')[0]?.trim().toLowerCase()),
    );
    if (existingTraditions.size >= 2) return { options: [], allowNewLore: false };
    const out: string[] = [];
    for (const s of listCompendiumSpells().filter((x) => x.r === 1 && !x.fo && (!x.ra || x.ra === 'common') && !isDniCompendiumSpell(x)).sort((a, b) => a.n.localeCompare(b.n))) {
      if (!existingTraditions.has('occult') && s.tr.includes('occult')) out.push('Occult: ' + s.n);
      if (!existingTraditions.has('divine') && s.tr.includes('divine')) out.push('Divine: ' + s.n);
    }
    return { options: out, allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.spiritSpells) {
    if (!ownsRoot(pc, DEDICATION_CHOICE_IDS.ghostHunter, 'Ghost Hunter Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    const options = listCompendiumSpells()
      .filter((s) => s.r === 1 && !s.fo && s.tr.includes('occult') && (!s.ra || s.ra === 'common') && !isDniCompendiumSpell(s))
      .map((s) => s.n)
      .sort((a, b) => a.localeCompare(b));
    return { options, allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.minorDeificPower) {
    if (!ownsRoot(pc, DEDICATION_DIRECT_ROWS['Starstone Aspirant Dedication'].id, 'Starstone Aspirant Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    const cantrips = listCompendiumSpells().filter((s) => s.r === 0 && !s.fo && s.tr.includes('divine') && (!s.ra || s.ra === 'common') && !isDniCompendiumSpell(s)).sort((a, b) => a.n.localeCompare(b.n));
    const rank1 = listCompendiumSpells().filter((s) => s.r === 1 && !s.fo && s.tr.includes('divine') && (!s.ra || s.ra === 'common') && !isDniCompendiumSpell(s)).sort((a, b) => a.n.localeCompare(b.n));
    const out: string[] = [];
    for (const c of cantrips) for (const s of rank1) out.push(`Cantrip: ${c.n} · Spell: ${s.n}`);
    return { options: out, allowNewLore: false };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.piratesPet) {
    if (!ownsRoot(pc, 'feats:l1eCHNahsBb7rUkT', 'Pirate Dedication')) return { options: [], allowNewLore: false };
    if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId)) return { options: [], allowNewLore: false };
    const options = ['Phase Familiar', 'Thoughtful Gift', "Familiar's Resurrection", 'Voice on the Breeze']
      .filter((n) => {
        const s = lookupCompendiumSpell(n);
        return !!s?.sourceId && !isDniCompendiumSpell(s);
      });
    return { options, allowNewLore: false };
  }

  return;
}

export function applyDomainInnateChoice(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  if (!reviewedDomainInnateChoice(feat) || record.publishedFeatSourceId !== feat.sourceId || record.name !== feat.n || record.category !== 'Archetype' || !record.slot || !record.extra) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  const offered = domainInnateFollowupOptions(before, feat);
  if (!offered) return;
  const valid = offered.options.includes(record.extra) || (offered.allowNewLore && /^[A-Za-z0-9' -]+ Lore$/i.test(record.extra));
  if (!valid) return;

  if (reviewedDomainInnateChoiceDedication(feat)) return applyChoiceDedication(pc, feat, record);
  if (feat.sourceId === DEVOUT_BLESSING_ID) return applyDevoutBlessing(pc, record);
  if (feat.sourceId === PSI_DEVELOPMENT) return applyPsiDevelopment(pc, record);
  if (reviewedExistingLevelFourChoice(feat)) return applyExistingLevelFourChoice(before, pc, feat, record);
  if (reviewedClassDedicationL4Choice(feat)) return applyClassDedicationL4Choice(before, pc, feat, record);

  const domainSpec = DOMAIN_FEAT_SPECS.find((s) => s.id === feat.sourceId);
  if (domainSpec) {
    const dom = record.extra.replace(/^Domain:\s*/i, '').trim().toLowerCase();
    const spellName = DOMAIN_INITIAL_SPELLS[dom]?.name;
    if (!spellName) return;
    let tradition: Tradition = domainSpec.tradition ?? 'arcane';
    if (domainSpec.id === 'feats:vVqOBzWTpWirPbrK') {
      const hasOccult = pc.spellcasters.some((sc) => sc.name.startsWith('Eldritch Researcher') && sc.tradition === 'occult');
      tradition = hasOccult ? 'occult' : 'arcane';
    }
    let next = appendFocusGrant(pc, domainSpec.rootName + ' (Focus)', domainSpec.rootId, tradition, domainSpec.ability, spellName);
    if (!next) return;
    if (domainSpec.sanctification && (!next.sanctification || next.sanctification === 'None')) {
      next = { ...next, sanctification: domainSpec.sanctification };
    }
    if (domainSpec.unholyPact) {
      next = {
        ...next,
        specials: [...new Set([...next.specials, 'Devil trait', 'Fiend trait', 'Unholy trait'])],
      };
    }
    return next;
  }

  const pairSpec = CHOSEN_FOCUS_PAIR_SPECS.find((s) => s.id === feat.sourceId);
  if (pairSpec) {
    return appendFocusGrant(pc, pairSpec.rootName + ' (Focus)', pairSpec.rootId, pairSpec.tradition, pairSpec.ability, record.extra);
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.elementalExistence) {
    const chosenFeat = oreadLevelOneOptions(before).find((f) => f.n === record.extra);
    if (!chosenFeat?.sourceId) return;
    const adopted = classifyImportedFeat('Adopted Ancestry', 'Feature', pc.level, 'Oread');
    const oreadFeat = classifyImportedFeat(chosenFeat.n, 'Ancestry', pc.level);
    let next: CharacterSheet = {
      ...pc,
      feats: [
        ...pc.feats,
        { ...adopted, slot: 'Granted by Elemental Existence' },
        { ...oreadFeat, slot: 'Granted by Elemental Existence' },
      ],
    };
    if (chosenFeat.n === 'Elemental Eyes') {
      next = { ...next, vision: 'darkvision' };
    }
    return next;
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.socialPurview) {
    const target = ownedSocialPurviewDedicationChoices(before).find((f) => f.n === record.extra);
    if (!target?.sourceId) return;
    const granted = classifyImportedFeat(target.n, 'Archetype', pc.level);
    let next: CharacterSheet = {
      ...pc,
      feats: [...pc.feats, { ...granted, slot: 'Granted by Social Purview' }],
    };
    if (reviewedDomainInnateDirectDedication(target)) {
      const applied = applyDomainInnateDirectDedication(before, next, target);
      if (applied) next = applied;
    } else {
      next = applyOwnedDedicationSkillFloors(next);
    }
    return next;
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.animalActor) {
    const hasLore = before.lores.some((l) => loreIdentity(l.name) === loreIdentity(record.extra!));
    return {
      ...pc,
      skills: trainOrExpert(pc, 'nature', true),
      lores: projectNamedLoreRankFloor(pc.lores, record.extra, hasLore ? 4 : 2, pc.level, pc.attributes.int),
    };
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.cycleSpell) {
    const src = lookupCompendiumSpell(record.extra);
    if (!src?.sourceId || isDniCompendiumSpell(src)) return;
    const entry = resolveSpellEntry(src.n, src.r, 'divine', pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    return appendOrUpdateInnatePool(pc, 'Cycle Spell (Innate)', 'divine', 'wis', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.spellRunes) {
    const src = lookupCompendiumSpell(record.extra);
    if (!src?.sourceId || src.r !== 1 || !src.tr.includes('arcane') || isDniCompendiumSpell(src)) return;
    const entry = resolveSpellEntry(src.n, 1, 'arcane', pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    return appendOrUpdateInnatePool(pc, 'Spell Runes (Innate)', 'arcane', 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.esotericSpellcasting) {
    const m = /^(Occult|Divine): (.+)$/.exec(record.extra);
    if (!m) return;
    const trad = m[1].toLowerCase() as 'occult' | 'divine';
    const src = lookupCompendiumSpell(m[2]);
    if (!src?.sourceId || src.r !== 1 || !src.tr.includes(trad) || isDniCompendiumSpell(src)) return;
    const entry = resolveSpellEntry(src.n, 1, trad, pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    return appendOrUpdateInnatePool(pc, `Esoteric Spellcasting (${m[1]})`, trad, isPalatineDetective(pc.className, pc.subclass) ? 'int' : 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.spiritSpells) {
    const src = lookupCompendiumSpell(record.extra);
    if (!src?.sourceId || src.r !== 1 || !src.tr.includes('occult') || isDniCompendiumSpell(src)) return;
    const entry = resolveSpellEntry(src.n, 1, 'occult', pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    return appendOrUpdateInnatePool(pc, 'Spirit Spells (Innate)', 'occult', 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.minorDeificPower) {
    const m = /^Cantrip: (.+) · Spell: (.+)$/.exec(record.extra);
    if (!m) return;
    const cantrip = lookupCompendiumSpell(m[1]);
    const rank1 = lookupCompendiumSpell(m[2]);
    if (!cantrip?.sourceId || !rank1?.sourceId || cantrip.r !== 0 || rank1.r !== 1 || isDniCompendiumSpell(cantrip) || isDniCompendiumSpell(rank1)) return;
    const e1 = resolveSpellEntry(cantrip.n, 0, 'divine', pc.level, false, true);
    const e2 = resolveSpellEntry(rank1.n, 1, 'divine', pc.level, false, true);
    if (e1.ruleStatus === 'custom' || e2.ruleStatus === 'custom') return;
    return appendOrUpdateInnatePool(pc, 'Minor Deific Power (Innate)', 'divine', 'cha', [e1, { ...e2, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === CHOICE_FOLLOWUP_IDS.piratesPet) {
    const petFeat = classifyImportedFeat('Pet', 'Feature', pc.level);
    const spell = lookupCompendiumSpell(record.extra);
    if (!petFeat.publishedFeatSourceId || !spell?.sourceId || isDniCompendiumSpell(spell)) return;
    const isPhase = spell.n === 'Phase Familiar';
    const entry = resolveSpellEntry(spell.n, spell.r, 'primal', pc.level, false, true);
    if (entry.ruleStatus === 'custom') return;
    const hasPetFeat = pc.feats.some((f) => f.publishedFeatSourceId === petFeat.publishedFeatSourceId || canonicalFeatName(f.name) === 'pet');
    const hasFamiliar = (pc.companions ?? []).some((c) => c.kind === 'familiar');
    const companions = hasFamiliar
      ? pc.companions
      : [...(pc.companions ?? []), { ...createFamiliar(pc.level, pc.ac, "Pirate's Pet"), id: pc.id + ':' + feat.sourceId + ':pet' }];
    const withPet: CharacterSheet = {
      ...pc,
      feats: hasPetFeat ? pc.feats : [...pc.feats, { ...petFeat, slot: "Granted by Pirate's Pet" }],
      companions,
    };
    return appendOrUpdateInnatePool(withPet, "Pirate's Pet (Innate)", 'primal', 'cha', [{ ...entry, isFocus: false, ...(isPhase ? {} : { innateUsesPerDay: 1 }) }]);
  }

  return;
}

export function reviewedDomainInnateDirectFollowup(feat: CompendiumFeat): boolean {
  if (isDniCompendiumFeat(feat) || feat.l !== 4) return false;
  return Object.values(DIRECT_FOLLOWUP_IDS).includes(feat.sourceId as typeof DIRECT_FOLLOWUP_IDS[keyof typeof DIRECT_FOLLOWUP_IDS]);
}

export function applyDomainInnateDirectFollowup(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedDomainInnateDirectFollowup(feat)) {
    const existing = applyExistingLevelFourDirectGrant(before, after, feat);
    return existing ? applyClassDedicationL4Direct(before, existing, feat) : undefined;
  }
  if (before.source !== 'builder' || after.source !== 'builder' || before.level < 4) return;

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.crystalWardSpells) {
    if (!ownsRoot(before, DEDICATION_DIRECT_ROWS['Crystal Keeper Dedication'].id, 'Crystal Keeper Dedication', 4)) return;
    return appendFocusGrant(after, 'Crystal Keeper (Focus)', DEDICATION_DIRECT_ROWS['Crystal Keeper Dedication'].id, 'arcane', 'int', 'Electrified Crystal Ward');
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.pinTheSpears) {
    if (!ownsRoot(before, 'feats:aObP7lhSmskzLhr6', 'Midnight Illusionist Dedication')) return;
    const baseCaster = before.spellcasters.find((sc) => sc.castingSource === 'class' || Object.values(sc.slotsMax).some(Boolean));
    const tradition = (baseCaster?.tradition === 'innate' || !baseCaster ? 'occult' : baseCaster.tradition) as Tradition;
    const ability = baseCaster?.ability ?? 'cha';
    return appendFocusGrant(after, 'Midnight Illusionist (Focus)', 'feats:aObP7lhSmskzLhr6', tradition, ability, 'Pin the Spears in the Lamb');
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.wardingLight) {
    if (!ownsRoot(before, 'feats:rJ1XxUEACaQA9Lyo', 'Bright Lion Dedication')) return;
    const entry = resolveSpellEntry('Light', 0, 'divine', after.level, false, true);
    return appendOrUpdateInnatePool(after, 'Warding Light (Innate)', 'divine', 'cha', [entry]);
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.corpseTendersFont) {
    if (!ownsRoot(before, 'feats:SNhhx0hPWlERpQRr', 'Corpse Tender Dedication')) return;
    const entry = resolveSpellEntry('Harm', Math.max(1, Math.ceil(after.level / 2)), 'divine', after.level, false, true);
    return appendOrUpdateInnatePool(after, "Corpse Tender's Font (Innate)", 'divine', 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.huldraRenewal) {
    if (!ownsRoot(before, DEDICATION_CHOICE_IDS.pactbinder, 'Pactbinder Dedication')) return;
    const entry = resolveSpellEntry('Entangling Flora', 2, 'primal', after.level, false, true);
    return appendOrUpdateInnatePool(after, "Pact of Huldra's Renewal (Innate)", 'primal', 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.patronsGlamour) {
    if (!ownsRoot(before, 'feats:HIu1miRRGvGvHevN', 'Seneschal Witch Dedication')) return;
    const witch = before.spellcasters.find((sc) => sc.tradition !== 'innate');
    const tradition = (witch?.tradition ?? 'occult') as Tradition;
    const entry = resolveSpellEntry('Illusory Disguise', Math.max(1, Math.ceil(after.level / 2)), tradition, after.level, false, true);
    return appendOrUpdateInnatePool(after, "Patron's Glamour (Innate)", tradition, 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.peerPastTheHedge) {
    if (!ownsRoot(before, DEDICATION_CHOICE_IDS.hedgeMage, 'Hedge Mage Dedication')) return;
    const pool = after.spellcasters.find((sc) => sc.archetypeDedicationSourceId === DEDICATION_CHOICE_IDS.hedgeMage);
    if (!pool) return;
    const entry = resolveSpellEntry('Detect Magic', 0, pool.tradition as Tradition, after.level);
    if (pool.spells.some((s) => s.publishedSpellSourceId === entry.publishedSpellSourceId)) return after;
    return {
      ...after,
      spellcasters: after.spellcasters.map((sc) => sc === pool ? { ...sc, spells: [...sc.spells, entry] } : sc),
    };
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.stargazersEyes) {
    if (!ownsRoot(before, DEDICATION_CHOICE_IDS.oatiaSkysage, 'Oatia Skysage Dedication')) return;
    const nextVision = after.vision === 'normal' ? 'low-light' : 'darkvision';
    return { ...after, vision: nextVision };
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.eyesOfNight) {
    if (!ownsRoot(before, 'feats:aObP7lhSmskzLhr6', 'Midnight Illusionist Dedication')) return;
    return after.vision === 'darkvision'
      ? { ...after, specials: [...new Set([...after.specials, 'Greater Darkvision'])] }
      : { ...after, vision: 'darkvision' };
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.brilliantCrafter) {
    const cur = after.skills.crafting;
    if (!cur) return after;
    const targetRank: ProficiencyRank = after.level >= 15 ? 8 : after.level >= 7 ? 6 : 4;
    if (cur.profRank >= targetRank) return after;
    const modifier = cur.modifier + (targetRank - cur.profRank) + (cur.profRank === 0 ? after.level : 0);
    return { ...after, skills: { ...after.skills, crafting: { ...cur, profRank: targetRank, modifier } } };
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.theDeadTellTales) {
    return ownsRoot(before, DEDICATION_CHOICE_IDS.campfireChronicler, 'Campfire Chronicler Dedication') ? after : undefined;
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.ghostlyResistance) {
    return ownsRoot(before, 'feats:52nzskpmUt9AjUf8', 'Ghost Dedication') ? after : undefined;
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.disturbingDefense) {
    return ownsRoot(before, DEDICATION_DIRECT_ROWS['Oozemorph Dedication'].id, 'Oozemorph Dedication') ? after : undefined;
  }

  if (feat.sourceId === DIRECT_FOLLOWUP_IDS.stoneySkin) {
    return ownsRoot(before, DEDICATION_DIRECT_ROWS['Stone Brawler Dedication'].id, 'Stone Brawler Dedication') ? after : undefined;
  }

  return after;
}

export function domainInnateVitalityDeltaElements(owner: FeatOwner): RuleElement[] {
  if (!owner.id || owner.side === 'enemy' || !Number.isSafeInteger(owner.level) || owner.level! < 1 || owner.level! > 20) return [];
  const level = owner.level!;
  const feats = owner.feats ?? [];
  const out: RuleElement[] = [];

  if (ownsRoot({ level, feats }, DEDICATION_CHOICE_IDS.stonebound, 'Stonebound Dedication')) {
    out.push({
      id: JSON.stringify([owner.id, DEDICATION_CHOICE_IDS.stonebound, 'stonebound-hp']),
      source: { id: DEDICATION_CHOICE_IDS.stonebound, name: 'Stonebound Dedication', kind: 'feat' },
      type: 'FlatModifier',
      data: { selector: 'maximum-hp', type: 'untyped', value: level },
    });
  }

  if (ownsRoot({ level, feats }, 'feats:52nzskpmUt9AjUf8', 'Ghost Dedication') &&
      ownsRoot({ level, feats }, DIRECT_FOLLOWUP_IDS.ghostlyResistance, 'Ghostly Resistance', 4)) {
    out.push({
      id: JSON.stringify([owner.id, DIRECT_FOLLOWUP_IDS.ghostlyResistance, 'ghostly-hp']),
      source: { id: DIRECT_FOLLOWUP_IDS.ghostlyResistance, name: 'Ghostly Resistance', kind: 'feat' },
      type: 'FlatModifier',
      data: { selector: 'maximum-hp', type: 'untyped', value: -level },
    });
  }

  return out;
}

export function domainInnateDefenseElements(owner: FeatOwner): RuleElement[] {
  if (!owner.id || owner.side !== 'pc' || !Number.isSafeInteger(owner.level) || owner.level! < 1 || owner.level! > 20) return [];
  const level = owner.level!;
  const feats = owner.feats ?? [];
  const out: RuleElement[] = [];

  if (ownsRoot({ level, feats }, DEDICATION_CHOICE_IDS.campfireChronicler, 'Campfire Chronicler Dedication') &&
      ownsRoot({ level, feats }, DIRECT_FOLLOWUP_IDS.theDeadTellTales, 'The Dead Tell Tales', 4)) {
    for (const type of ['spirit', 'void']) {
      out.push({
        id: JSON.stringify([owner.id, DIRECT_FOLLOWUP_IDS.theDeadTellTales, type]),
        source: { id: DIRECT_FOLLOWUP_IDS.theDeadTellTales, name: 'The Dead Tell Tales', kind: 'feat' },
        type: 'Resistance',
        data: { type, value: level },
      });
    }
  }

  if (ownsRoot({ level, feats }, 'feats:52nzskpmUt9AjUf8', 'Ghost Dedication') &&
      ownsRoot({ level, feats }, DIRECT_FOLLOWUP_IDS.ghostlyResistance, 'Ghostly Resistance', 4)) {
    out.push({
      id: JSON.stringify([owner.id, DIRECT_FOLLOWUP_IDS.ghostlyResistance, 'all-damage']),
      source: { id: DIRECT_FOLLOWUP_IDS.ghostlyResistance, name: 'Ghostly Resistance', kind: 'feat' },
      type: 'Resistance',
      data: { type: 'all-damage', value: level >= 10 ? 2 : 1 },
    });
  }

  if (ownsRoot({ level, feats }, DEDICATION_DIRECT_ROWS['Oozemorph Dedication'].id, 'Oozemorph Dedication') &&
      ownsRoot({ level, feats }, DIRECT_FOLLOWUP_IDS.disturbingDefense, 'Disturbing Defense', 4)) {
    const count = feats.filter((f) => f.publishedFeatSourceId === DEDICATION_DIRECT_ROWS['Oozemorph Dedication'].id || f.publishedFeatSourceId === DIRECT_FOLLOWUP_IDS.disturbingDefense).length;
    out.push({
      id: JSON.stringify([owner.id, DIRECT_FOLLOWUP_IDS.disturbingDefense, 'precision']),
      source: { id: DIRECT_FOLLOWUP_IDS.disturbingDefense, name: 'Disturbing Defense', kind: 'feat' },
      type: 'Resistance',
      data: { type: 'precision', value: 2 + count },
    });
  }

  if (ownsRoot({ level, feats }, DEDICATION_DIRECT_ROWS['Stone Brawler Dedication'].id, 'Stone Brawler Dedication') &&
      ownsRoot({ level, feats }, DIRECT_FOLLOWUP_IDS.stoneySkin, 'Stoney Skin', 4)) {
    const count = feats.filter((f) => f.publishedFeatSourceId === DEDICATION_DIRECT_ROWS['Stone Brawler Dedication'].id || f.publishedFeatSourceId === DIRECT_FOLLOWUP_IDS.stoneySkin).length;
    out.push({
      id: JSON.stringify([owner.id, DIRECT_FOLLOWUP_IDS.stoneySkin, 'physical']),
      source: { id: DIRECT_FOLLOWUP_IDS.stoneySkin, name: 'Stoney Skin', kind: 'feat' },
      type: 'Resistance',
      data: { type: 'physical', value: count },
    });
  }

  if (ownsRoot({ level, feats }, 'feats:DBWQQ5L6B8golwEZ', 'Hellbound Aspirant Dedication') &&
      ownsRoot({ level, feats }, 'feats:qpdhn8p77bzqw7YU', 'Unholy Pact', 4)) {
    const value = Math.floor(level / 2);
    if (value > 0) {
      out.push({
        id: JSON.stringify([owner.id, 'feats:qpdhn8p77bzqw7YU', 'holy-weakness']),
        source: { id: 'feats:qpdhn8p77bzqw7YU', name: 'Unholy Pact', kind: 'feat' },
        type: 'Weakness',
        data: { type: 'holy', value },
      });
    }
  }

  out.push(...existingLevelFourDefenseElements(owner));
  return out;
}

/** Palatine Detective feats on a character created with them: the dedication's
 * reaction, and Esoteric Spellcasting with the spell chosen in the builder. */
export const esotericSpellOptions = (pc: CharacterSheet): string[] => {
  const feat = lookupCompendiumFeat('Esoteric Spellcasting'), row = pc.feats.find((f) => f.publishedFeatSourceId === CHOICE_FOLLOWUP_IDS.esotericSpellcasting);
  return feat && row ? domainInnateFollowupOptions({ ...pc, feats: pc.feats.filter((f) => f !== row) }, feat)?.options ?? [] : [];
};
export function withCreatedPalatineFeats(pc: CharacterSheet, spell?: string): CharacterSheet {
  const root = DEDICATION_DIRECT_ROWS['Palatine Detective Dedication'];
  if (!pc.feats.some((f) => f.publishedFeatSourceId === root.id)) return pc;
  const next = { ...pc, feats: appendAbilityNote(pc, 'Palatine Detective Dedication', root.ability!) };
  const feat = lookupCompendiumFeat('Esoteric Spellcasting'), row = next.feats.find((f) => f.publishedFeatSourceId === CHOICE_FOLLOWUP_IDS.esotericSpellcasting);
  if (!feat || !row || row.extra || !spell || !esotericSpellOptions(next).includes(spell)) return next;
  const record = { ...row, extra: spell };
  return applyDomainInnateChoice({ ...next, feats: next.feats.map((f) => (f === row ? record : f)) }, feat, record) ?? next;
}
