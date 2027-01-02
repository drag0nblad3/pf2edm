import {builderSkillIncreases,skillIncreaseCap} from './builderSkillIncreases';
import {selectedChampionDeity,selectedChampionDevotion} from './rules/progression/championDeity';
import {innovationArmorCatalog} from './rules/integration/inventorArmorInnovation';
import { resolveDruidVoiceOfNature } from './druidVoiceOfNature';
import { druidOrder } from './classFeatSlots';
import { restoreImportedArmorInventory } from './inventoryArmor';
import { BUILDER_ANCESTRIES } from '../data/characterBuilder/ancestries';
import { backgroundBoosts, resolveBuilderBackground } from '../data/characterBuilder/backgrounds';
import { ARMOR_CATALOG, SHIELD_CATALOG, WEAPON_CATALOG } from '../data/characterBuilder/equipment';
import type { CharacterBuilderDraft } from './characterBuilderDraft';
import { builderKeyAbility, builderLockedSkills } from './characterBuilderChoices';
import { ensureCharacterInventory } from './inventorySynthesis';
import { ALL_SKILLS } from './pf2eRules';
import type {
  AttributeBoostLedger,
  AttributeKey,
  CharacterCreationRecord,
  CharacterLevelChoiceRecord,
  CharacterSheet,
  ImportedFeat,
  ProficiencyRank,
  RecordedFeatChoice,
  RecordedSkillIncrease,
  RecordedSpellChoice,
  SkillKey,
} from '../types/pf2e';

const ATTR_KEYS: readonly AttributeKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const ATTR_MAP: Record<string, AttributeKey> = {
  str: 'str', strength: 'str', dex: 'dex', dexterity: 'dex', con: 'con', constitution: 'con',
  int: 'int', intelligence: 'int', wis: 'wis', wisdom: 'wis', cha: 'cha', charisma: 'cha',
};

const normalizeAttr = (raw: unknown): AttributeKey | null => ATTR_MAP[String(raw ?? '').trim().toLowerCase()] ?? null;

import {toRecordedFeat,collectSheetSpells} from './characterRecordedChoices';

function extractDraftClassChoices(d: CharacterBuilderDraft): Record<string, string | string[]> {
  const c: Record<string, string | string[]> = {};
  const set = (k: string, v: string | string[] | undefined) => {
    if (Array.isArray(v) ? v.length > 0 : Boolean(v)) c[k] = Array.isArray(v) ? [...v] : v!;
  };
  set('Subclass', d.subclassName);
  if(d.className==='Summoner'&&d.subclassName==='Dragon Eidolon')set('Dragon eidolon tradition',d.dragonBreathChoice?.tradition??'arcane');
  if(d.className==='Commander')set('Tactic folio', d.commanderTacticIds?.join(', '));
  set('Attuned apparitions (primary first)',d.animistApparitions);
  for(const choice of d.taggedClassChoices??[])set(choice.sourceId+':'+choice.flag,choice.value);
  set('Wizard Thesis', d.wizardThesis);
  set('Experimental Spellshaping Feat', d.wizardExperimentalFeat);
  if(d.wizardThesis==='Staff Nexus'&&d.makeshiftStaff?.cantrip&&d.makeshiftStaff.spell)set('Makeshift Staff',[d.makeshiftStaff.cantrip,d.makeshiftStaff.spell]);
  set('Psychic Subconscious Mind', d.psychicSubconscious);
  set('Fighter Weapon Group', d.fighterWeaponGroup);
  if (d.championBlessingChoice) {
    c['Blessing of the Devoted'] = d.championBlessingChoice === 'armament' && d.championArmamentSlot
      ? `Blessed Armament (${d.championArmamentSlot})`
      : `Blessed ${d.championBlessingChoice[0].toUpperCase()}${d.championBlessingChoice.slice(1)}`;
  }
  if (d.clericDomain) c['Deity Domain'] = `${d.clericDomain.domain} (${d.clericDomain.deityId})`;
  set('Sanctification', d.clericSanctification?.choice??d.championDeity?.sanctification);
  const champion=selectedChampionDeity(d.className,d.subclassName,d.championDeity);
  if(champion){set('Champion Deity',champion.id);set('Divine Skill',champion.skill);set('Devotion Spell',selectedChampionDevotion(d));}
  set('Qi Spell',d.monkQiSpell);
  set('Background Additional Lore',d.backgroundAdditionalLore);
  const background=resolveBuilderBackground(d);
  if(background.loreChoice)set('Background Lore',background.loreName);
  if(background.skillChoice)set('Background Skill',background.trainedSkills.at(-1));
  if(background.deityChoice)set('Background Deity',background.loreName.replace(/ Lore$/,''));
  set('Language Access',d.languageAccess);
  set('Voice of Nature', d.className === 'Druid' && druidOrder(d.className, d.subclassName) ? resolveDruidVoiceOfNature(d.druidVoiceOfNature, d.selectedFeats) : undefined);
  set('Order Explorer', d.druidExploredOrder);
  set('Witch Initial Hex', d.witchInitialHex);
  if (d.witchLesson) c['Witch Lesson'] = d.witchLessonSpell ? `${d.witchLesson} (${d.witchLessonSpell})` : d.witchLesson;
  set("Witch's Armament", d.witchArmament);
  set('Wilding Steward Spell', d.witchWildingSpell);
  set('Favored Terrain', d.rangerFavoredTerrain);
  set('Warden Spells', d.rangerWardenSpells);
  set('Advanced Warden Spells', d.rangerAdvancedWardenSpells);
  set('Mastermind Skill', d.rogueMastermindSkill);
  set('Methodology Skill', d.investigatorMethodologySkill);
  if (d.palatineCantrips) set('Palatine Detective Cantrips', [d.palatineCantrips.divine, d.palatineCantrips.occult].filter((n): n is string => !!n));
  set('Multifarious Muse', d.bardAdditionalMuse);
  set('Oracle Mystery Lore', d.oracleLore);
  set('Elemental Evolution', d.elementalEvolutionDamage);
  set('Chosen Alchemical Formulas', d.alchemistFormulas);
  set('Heritage Skill', d.heritageSkillChoice);
  set('Natural Skill Choices', d.naturalSkillChoices);
  if(d.ancestrySkillChoices)set('Ancestry Skill Choices',Object.entries(d.ancestrySkillChoices).map(([source,skill])=>source+': '+skill));
  set('General Training Feat', d.generalTrainingChoice);
  set('Gnome Obsession Lore', d.gnomeObsessionLore);
  if (d.heritageMagic) set('Heritage Magic', [d.heritageMagic.tradition, d.heritageMagic.cantrip].filter(Boolean).join(': '));
  if (d.versatileChoices) set('Versatile Heritage Choices', Object.entries(d.versatileChoices).filter(([, v]) => Boolean(v)).map(([k, v]) => `${k}: ${String(v)}`));
  if (d.dedicationChoices) {
    const dc = Object.entries(d.dedicationChoices).flatMap(([name, pick]) => {
      if (!pick) return [];
      const parts = [pick.option, ...(pick.skills ?? []), ...(pick.cantrips ?? []), ...Object.values(pick.spells ?? {}).flat(), pick.feat].filter(Boolean);
      return parts.length ? [`${name}: ${parts.join(', ')}`] : [];
    });
    set('Archetype Dedication Choices', dc);
  }
  return c;
}

export function buildCreationRecordFromDraft(draft: CharacterBuilderDraft, sheet: CharacterSheet): CharacterCreationRecord {
  const anc = BUILDER_ANCESTRIES.find((a) => a.name === draft.ancestryName) ?? BUILDER_ANCESTRIES[0];
  const bg = resolveBuilderBackground(draft);
  const keyAbility = builderKeyAbility(draft);
  const lockedSkills = builderLockedSkills(draft);
  const attributeBoosts: AttributeBoostLedger = {
    useAlternateAncestryBoosts: Boolean(draft.useAlternateAncestryBoosts),
    ancestryFixed: draft.useAlternateAncestryBoosts ? [] : [...anc.fixedBoosts],
    ancestryFree: [...draft.ancestryFreeBoosts],
    ancestryFlaws: draft.useAlternateAncestryBoosts ? [] : anc.flaw ? [anc.flaw] : [],
    backgroundFixed: [draft.backgroundFixedBoost],
    backgroundFree: backgroundBoosts(draft).slice(1),
    classKey: keyAbility,
    initialFree: [...draft.freeBoostsLvl1],
  };
  const primaryWpn = WEAPON_CATALOG.find((w) => w.id === draft.primaryWeaponId)?.name;
  const secondaryWpn = draft.secondaryWeaponId ? WEAPON_CATALOG.find((w) => w.id === draft.secondaryWeaponId)?.name : undefined;
  const armorName = innovationArmorCatalog(sheet)?.name ?? ARMOR_CATALOG.find((a) => a.id === draft.armorId)?.name;
  const shieldName = SHIELD_CATALOG.find((s) => s.id === draft.shieldId)?.name;
  const startingSpells = collectSheetSpells(sheet).filter((s) => s.rank <= 1 || s.isCantrip || s.isFocus);
  const classChoices = extractDraftClassChoices(draft);

  return {
    recordedAt: sheet.lastUpdatedAt,
    source: 'builder',
    startingLevel: sheet.level,
    ancestry: sheet.ancestry,
    heritage: sheet.heritage,
    background: bg.name,
    className: sheet.className,
    subclass: sheet.subclass,
    keyAbility,
    attributeBoosts,
    lockedSkills: [...lockedSkills],
    chosenSkills: [...draft.trainedSkills],
    trainedSkills: Array.from(new Set<SkillKey>([...lockedSkills, ...draft.trainedSkills])),
    startingLores: sheet.lores.map((l) => l.name),
    languages: [...sheet.languages],
    ...(Object.keys(classChoices).length > 0 ? { classChoices } : {}),
    startingFeats: sheet.feats.filter((f) => f.level <= 1).map(toRecordedFeat),
    ...(startingSpells.length > 0 ? { startingSpells } : {}),
    startingGear: {
      weapons: [...new Set([primaryWpn, secondaryWpn,...(draft.additionalWeaponIds??[]).map(id=>WEAPON_CATALOG.find(w=>w.id===id)?.name)].filter((w): w is string => Boolean(w)))],
      ...(armorName && armorName !== 'Unarmored' ? { armor: armorName } : {}),
      ...(shieldName && shieldName !== 'None' && shieldName !== 'No Shield' ? { shield: shieldName } : {}),
      equipment: [...sheet.equipment],
    },
    // The rendered portrait lives on the character, not in the replay ledger.
    builderDraft: JSON.parse(JSON.stringify({...draft,portraitUrl:undefined})) as CharacterBuilderDraft,
  };
}

export function buildInitialLevelHistoryFromDraft(draft: CharacterBuilderDraft, sheet: CharacterSheet): CharacterLevelChoiceRecord[] {
  const history: CharacterLevelChoiceRecord[] = [];
  const allSpells = collectSheetSpells(sheet);
  for (let lvl = 1; lvl <= sheet.level; lvl++) {
    const featsGained = sheet.feats.filter((f) => f.level === lvl).map(toRecordedFeat);
    const attributeBoosts: AttributeKey[] =
      lvl === 5 ? [...(draft.freeBoostsLvl5 ?? [])]
      : lvl === 10 ? [...(draft.freeBoostsLvl10 ?? draft.freeBoostsLvl5 ?? [])]
      : lvl === 15 ? [...(draft.freeBoostsLvl15 ?? draft.freeBoostsLvl5 ?? [])]
      : lvl === 20 ? [...(draft.freeBoostsLvl20 ?? draft.freeBoostsLvl5 ?? [])]
      : [];
    const skillIncreases: RecordedSkillIncrease[] = [];
    if (sheet.className === 'Rogue' && lvl >= 2 && draft.rogueSkillIncreases?.[lvl - 2]) {
      const pick = draft.rogueSkillIncreases[lvl - 2] as SkillKey;
      skillIncreases.push({ skill: pick, toRank: sheet.skills[pick]?.profRank ?? 4, source: 'Rogue Skill Increase' });
    } else if (sheet.className !== 'Rogue' && draft.skillIncreases) {
      for (const slot of builderSkillIncreases(sheet.className, sheet.subclass ?? '', lvl).filter((s) => s.level === lvl)) {
        const pick = draft.skillIncreases[slot.id];
        if (pick) skillIncreases.push({ skill: pick, toRank: Math.min(sheet.skills[pick]?.profRank ?? 4, skillIncreaseCap(lvl)) as ProficiencyRank, source: `${slot.label} Skill Increase` });
      }
    } else if (sheet.className === 'Ranger' && lvl === 3) {
      const pick = draft.rangerLevelThreeSkill ?? 'survival';
      skillIncreases.push({ skill: pick, toRank: sheet.skills[pick]?.profRank ?? 4, source: 'Level 3 Skill Increase' });
    }
    const rankUnlocked = lvl === 1 ? 1 : lvl % 2 === 1 ? Math.ceil(lvl / 2) : 0;
    const spellsGained = allSpells.filter((sp) => (lvl === 1 ? sp.isCantrip || sp.isFocus || sp.rank <= 1 : !sp.isCantrip && !sp.isFocus && rankUnlocked > 1 && sp.rank === rankUnlocked));
    const featuresGained = featsGained.filter((f) => f.category === 'Feature').map((f) => f.name);
    const notes = [
      ...(lvl === 1 ? [`Created as ${sheet.ancestry} (${sheet.heritage}) ${sheet.className}${sheet.subclass ? ` · ${sheet.subclass}` : ''}`] : []),
      ...(lvl === 5 && sheet.fighterWeaponGroup ? [`Fighter Weapon Mastery: ${sheet.fighterWeaponGroup}`] : []),
    ];
    history.push({
      level: lvl, recordedAt: sheet.lastUpdatedAt, source: 'builder',
      ...(lvl === sheet.level ? { maxHpAfter: sheet.maxHp } : {}),
      ...(attributeBoosts.length ? { attributeBoosts } : {}),
      ...(skillIncreases.length ? { skillIncreases } : {}),
      ...(featsGained.length ? { featsGained } : {}),
      ...(spellsGained.length ? { spellsGained } : {}),
      ...(featuresGained.length ? { featuresGained } : {}),
      ...(notes.length ? { notes } : {}),
    });
  }
  return history;
}

export function buildRecordsFromPathbuilder(rawBuild: Record<string, unknown>, sheet: CharacterSheet): {
  creationRecord: CharacterCreationRecord;
  levelHistory: CharacterLevelChoiceRecord[];
} {
  const breakdown = ((rawBuild.abilities as Record<string, unknown> | undefined)?.breakdown ?? {}) as Record<string, unknown>;
  const parseList = (v: unknown) => (Array.isArray(v) ? v.map(normalizeAttr).filter((k): k is AttributeKey => k !== null) : []);
  const levelled = (breakdown.mapLevelledBoosts ?? {}) as Record<string, unknown>;
  const bgBoosts = parseList(breakdown.backgroundBoosts);
  const allSpells = collectSheetSpells(sheet);
  const classChoices: Record<string, string | string[]> = {};
  if (sheet.subclass) classChoices['Subclass / Doctrine'] = sheet.subclass;
  if (sheet.fighterWeaponGroup) classChoices['Fighter Weapon Group'] = sheet.fighterWeaponGroup;
  if (sheet.rangerEdge) classChoices["Hunter's Edge"] = sheet.rangerEdge;
  if (sheet.specials.length) classChoices['Imported Specials'] = sheet.specials.slice(0, 12);

  const creationRecord: CharacterCreationRecord = {
    recordedAt: sheet.lastUpdatedAt,
    source: 'pathbuilder',
    startingLevel: sheet.level,
    ancestry: sheet.ancestry,
    heritage: sheet.heritage,
    background: sheet.background,
    className: sheet.className,
    subclass: sheet.subclass,
    keyAbility: sheet.keyAbility,
    attributeBoosts: {
      ancestryFixed: parseList(breakdown.ancestryBoosts),
      ancestryFree: parseList(breakdown.ancestryFree),
      ancestryFlaws: parseList(breakdown.ancestryFlaws),
      backgroundFixed: bgBoosts.slice(0, 1),
      backgroundFree: bgBoosts.slice(1),
      classKey: parseList(breakdown.classBoosts)[0] ?? sheet.keyAbility,
      initialFree: parseList(levelled['1']),
    },
    trainedSkills: ALL_SKILLS.filter((sk) => (sheet.skills[sk.key]?.profRank ?? 0) >= 2).map((sk) => sk.key),
    startingLores: sheet.lores.map((l) => l.name),
    languages: [...sheet.languages],
    ...(Object.keys(classChoices).length ? { classChoices } : {}),
    startingFeats: sheet.feats.filter((f) => f.level <= 1).map(toRecordedFeat),
    ...(allSpells.length ? { startingSpells: allSpells.filter((s) => s.rank <= 1 || s.isCantrip || s.isFocus) } : {}),
    startingGear: {
      weapons: sheet.weapons.map((w) => w.name),
      ...(sheet.shield ? { shield: sheet.shield.name } : {}),
      equipment: [...sheet.equipment],
    },
  };

  const levelHistory: CharacterLevelChoiceRecord[] = [];
  for (let lvl = 1; lvl <= sheet.level; lvl++) {
    const featsGained = sheet.feats.filter((f) => f.level === lvl).map(toRecordedFeat);
    const attributeBoosts = lvl > 1 ? parseList(levelled[String(lvl)]) : [];
    const rankUnlocked = lvl === 1 ? 1 : lvl % 2 === 1 ? Math.ceil(lvl / 2) : 0;
    const spellsGained = allSpells.filter((sp) => (lvl === 1 ? sp.isCantrip || sp.isFocus || sp.rank <= 1 : !sp.isCantrip && !sp.isFocus && rankUnlocked > 1 && sp.rank === rankUnlocked));
    const featuresGained = featsGained.filter((f) => f.category === 'Feature').map((f) => f.name);
    levelHistory.push({
      level: lvl, recordedAt: sheet.lastUpdatedAt, source: 'pathbuilder-import',
      ...(lvl === sheet.level ? { maxHpAfter: sheet.maxHp } : {}),
      ...(attributeBoosts.length ? { attributeBoosts } : {}),
      ...(featsGained.length ? { featsGained } : {}),
      ...(spellsGained.length ? { spellsGained } : {}),
      ...(featuresGained.length ? { featuresGained } : {}),
    });
  }
  return { creationRecord, levelHistory };
}

export function withPathbuilderRecords(rawBuild: Record<string, unknown>, sheet: CharacterSheet): CharacterSheet {
  const { creationRecord, levelHistory } = buildRecordsFromPathbuilder(rawBuild, sheet);
  return restoreImportedArmorInventory({ ...sheet, creationRecord, levelHistory },rawBuild);
}

export interface AppendLevelUpOptions {
  source: CharacterLevelChoiceRecord['source'];
  highlights?: string[];
  hpGain?: number;
  recordedAt?: string;
}

export function appendLevelUpChoiceRecord(
  before: CharacterSheet,
  after: CharacterSheet,
  options: AppendLevelUpOptions
): CharacterLevelChoiceRecord[] {
  const baseHistory = before.levelHistory?.length ? [...before.levelHistory] : resolveDisplayBuildRecord(before).levels;
  const attributeBoosts = ATTR_KEYS.filter((k) => (after.attributes?.[k] ?? 0) > (before.attributes?.[k] ?? 0));
  const priorPartials = new Set(before.iconicPartialBoosts ?? []);
  const partialBoosts = (after.iconicPartialBoosts ?? []).filter((k) => !priorPartials.has(k));

  const skillIncreases: RecordedSkillIncrease[] = [];
  for (const sk of ALL_SKILLS) {
    const prev = before.skills[sk.key]?.profRank ?? 0;
    const next = after.skills[sk.key]?.profRank ?? 0;
    if (next > prev) skillIncreases.push({ skill: sk.label, fromRank: prev, toRank: next });
  }
  const prevLores = new Map((before.lores ?? []).map((l) => [l.name.toLowerCase(), l.profRank]));
  for (const lore of after.lores ?? []) {
    const prev = prevLores.get(lore.name.toLowerCase()) ?? 0;
    if (lore.profRank > prev) skillIncreases.push({ skill: lore.name, fromRank: prev, toRank: lore.profRank });
  }

  const oldFeats = new Set(before.feats.map((f) => `${f.name.toLowerCase()}::${f.extra ?? ''}`));
  const featsGained = after.feats.filter((f) => !oldFeats.has(`${f.name.toLowerCase()}::${f.extra ?? ''}`)).map(toRecordedFeat);
  const oldSpells = new Set(collectSheetSpells(before).map((s) => `${s.rank}:${s.name.toLowerCase()}:${s.isFocus ? 'f' : 's'}`));
  const spellsGained = collectSheetSpells(after).filter((s) => !oldSpells.has(`${s.rank}:${s.name.toLowerCase()}:${s.isFocus ? 'f' : 's'}`));
  const oldSpecials = new Set((before.specials ?? []).map((s) => s.toLowerCase()));
  const featuresGained = Array.from(new Set([...featsGained.filter((f) => f.category === 'Feature').map((f) => f.name), ...(after.specials ?? []).filter((s) => !oldSpecials.has(s.toLowerCase()))]));

  const rawHighlights = options.highlights ?? [];
  const profRe = /proficiency|mastery|specialization|potency|striking|resilient|spell slot|spells unlocked|bounded slots/i;
  const proficiencyChanges = rawHighlights.filter((h) => profRe.test(h));
  const notes = rawHighlights.filter((h) => !profRe.test(h));

  const record: CharacterLevelChoiceRecord = {
    level: after.level,
    recordedAt: options.recordedAt ?? new Date().toISOString(),
    source: options.source,
    hpGain: options.hpGain ?? Math.max(0, after.maxHp - before.maxHp),
    maxHpAfter: after.maxHp,
    ...(attributeBoosts.length ? { attributeBoosts } : {}),
    ...(partialBoosts.length ? { partialBoosts } : {}),
    ...(skillIncreases.length ? { skillIncreases } : {}),
    ...(featsGained.length ? { featsGained } : {}),
    ...(spellsGained.length ? { spellsGained } : {}),
    ...(featuresGained.length ? { featuresGained } : {}),
    ...(proficiencyChanges.length ? { proficiencyChanges } : {}),
    ...(notes.length ? { notes } : {}),
  };
  return [...baseHistory.filter((e) => e.level !== after.level), record].sort((a, b) => a.level - b.level);
}

export function withLevelUpRecord(
  before: CharacterSheet,
  after: CharacterSheet,
  source: CharacterLevelChoiceRecord['source'],
  highlights: string[],
  hpGain: number
): CharacterSheet {
  return {
    ...after,
    levelHistory: appendLevelUpChoiceRecord(before, after, { source, highlights, hpGain }),
    ...(before.inventory ? { inventory: ensureCharacterInventory(after) } : {}),
  };
}

export function mergePreservedBuildRecords(old: CharacterSheet, next: CharacterSheet): Pick<CharacterSheet, 'creationRecord' | 'levelHistory'> {
  const creationRecord = next.creationRecord ?? old.creationRecord;
  const byLevel = new Map<number, CharacterLevelChoiceRecord>();
  for (const e of old.levelHistory ?? []) if (e.level <= next.level) byLevel.set(e.level, e);
  for (const e of next.levelHistory ?? []) {
    const prior = byLevel.get(e.level);
    if (!prior) byLevel.set(e.level, e);
    else {
      const mergedNotes = Array.from(new Set([...(prior.notes ?? []), ...(e.notes ?? [])]));
      byLevel.set(e.level, { ...e, ...(mergedNotes.length ? { notes: mergedNotes } : {}) });
    }
  }
  const levelHistory = Array.from(byLevel.values()).sort((a, b) => a.level - b.level);
  return { ...(creationRecord ? { creationRecord } : {}), ...(levelHistory.length ? { levelHistory } : {}) };
}

export function addLevelChoiceNote(sheet: CharacterSheet, level: number, note: string): CharacterSheet {
  const clean = note.trim();
  if (!clean) return sheet;
  const existing = sheet.levelHistory?.length ? [...sheet.levelHistory] : resolveDisplayBuildRecord(sheet).levels;
  const found = existing.some((e) => e.level === level);
  const levelHistory = found
    ? existing.map((e) => (e.level === level ? { ...e, notes: [...(e.notes ?? []), clean] } : e))
    : [...existing, { level, recordedAt: new Date().toISOString(), source: 'manual' as const, notes: [clean] }].sort((a, b) => a.level - b.level);
  return { ...sheet, levelHistory };
}

export function resolveDisplayBuildRecord(sheet: CharacterSheet): {
  creation: CharacterCreationRecord;
  levels: CharacterLevelChoiceRecord[];
  isReconstructed: boolean;
} {
  if (sheet.creationRecord && sheet.levelHistory?.length) {
    return { creation: sheet.creationRecord, levels: [...sheet.levelHistory].sort((a, b) => a.level - b.level), isReconstructed: false };
  }
  if (sheet.pathbuilderBlueprint?.rawBuild) {
    const fromPb = buildRecordsFromPathbuilder(sheet.pathbuilderBlueprint.rawBuild, sheet);
    return {
      creation: sheet.creationRecord ?? fromPb.creationRecord,
      levels: sheet.levelHistory?.length ? [...sheet.levelHistory].sort((a, b) => a.level - b.level) : fromPb.levelHistory,
      isReconstructed: !sheet.creationRecord,
    };
  }
  const classChoices: Record<string, string | string[]> = {};
  if (sheet.subclass) classChoices['Subclass'] = sheet.subclass;
  if (sheet.wizardThesis) classChoices['Wizard Thesis'] = sheet.wizardThesis;
  if (sheet.fighterWeaponGroup) classChoices['Fighter Weapon Group'] = sheet.fighterWeaponGroup;
  if (sheet.rangerEdge) classChoices["Hunter's Edge"] = sheet.rangerEdge;
  if (sheet.rangerFavoredTerrain) classChoices['Favored Terrain'] = sheet.rangerFavoredTerrain;
  if (sheet.championBlessing) classChoices['Blessing of the Devoted'] = sheet.championBlessing.kind;
  if (sheet.specials.length) classChoices['Class Specials'] = sheet.specials.slice(0, 12);
  const allSpells = collectSheetSpells(sheet);
  const creation: CharacterCreationRecord = sheet.creationRecord ?? {
    recordedAt: sheet.lastUpdatedAt,
    source: sheet.source,
    startingLevel: 1,
    ancestry: sheet.ancestry,
    heritage: sheet.heritage,
    background: sheet.background,
    className: sheet.className,
    subclass: sheet.subclass,
    keyAbility: sheet.keyAbility,
    attributeBoosts: { ancestryFixed: [], ancestryFree: [], ancestryFlaws: [], backgroundFixed: [], backgroundFree: [], classKey: sheet.keyAbility, initialFree: [] },
    trainedSkills: ALL_SKILLS.filter((sk) => (sheet.skills[sk.key]?.profRank ?? 0) >= 2).map((sk) => sk.key),
    startingLores: sheet.lores.map((l) => l.name),
    languages: [...sheet.languages],
    ...(Object.keys(classChoices).length ? { classChoices } : {}),
    startingFeats: sheet.feats.filter((f) => f.level <= 1).map(toRecordedFeat),
    ...(allSpells.length ? { startingSpells: allSpells.filter((s) => s.rank <= 1 || s.isCantrip || s.isFocus) } : {}),
    startingGear: { weapons: sheet.weapons.map((w) => w.name), ...(sheet.shield ? { shield: sheet.shield.name } : {}), equipment: [...sheet.equipment] },
  };
  if (sheet.levelHistory?.length) {
    return { creation, levels: [...sheet.levelHistory].sort((a, b) => a.level - b.level), isReconstructed: !sheet.creationRecord };
  }
  const levels: CharacterLevelChoiceRecord[] = [];
  for (let lvl = 1; lvl <= sheet.level; lvl++) {
    const featsGained = sheet.feats.filter((f) => f.level === lvl).map(toRecordedFeat);
    const rankUnlocked = lvl === 1 ? 1 : lvl % 2 === 1 ? Math.ceil(lvl / 2) : 0;
    const spellsGained = allSpells.filter((sp) => (lvl === 1 ? sp.isCantrip || sp.isFocus || sp.rank <= 1 : !sp.isCantrip && !sp.isFocus && rankUnlocked > 1 && sp.rank === rankUnlocked));
    const featuresGained = featsGained.filter((f) => f.category === 'Feature').map((f) => f.name);
    levels.push({
      level: lvl, recordedAt: sheet.lastUpdatedAt,
      source: sheet.source === 'iconic' ? 'iconic-plan' : sheet.source === 'pathbuilder' ? 'pathbuilder-import' : 'builder',
      ...(lvl === sheet.level ? { maxHpAfter: sheet.maxHp } : {}),
      ...(featsGained.length ? { featsGained } : {}),
      ...(spellsGained.length ? { spellsGained } : {}),
      ...(featuresGained.length ? { featuresGained } : {}),
    });
  }
  return { creation, levels, isReconstructed: true };
}
