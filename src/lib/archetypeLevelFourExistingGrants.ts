import type { AttributeKey, CharacterSheet, ImportedFeat, ProficiencyRank, SpellEntry, SpellcasterProfile } from '../types/pf2e';
import { WEAPON_CATALOG } from '../data/characterBuilder/equipment';
import type { RuleElement } from './rules/core/contracts';
import type { FeatOwner } from './rules/imports/runtimeModifiers';
import { isDniCompendiumFeat, isDniCompendiumSpell, isDniFeat } from './compendium/contentDni';
import { normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { canonicalFeatName } from './rulesFilter';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';
import { ANIMAL_COMPANION_PRESETS, createAnimalCompanion } from './pf2eCompanions';
import { getClassWeaponRank } from './pf2eClassProgression';
import { mundaneWeaponProfile } from './inventoryWeapon';
import { rogueRacketName } from './rules/integration/sneakAttack';

type Tradition = 'arcane' | 'divine' | 'occult' | 'primal';

const IDS = {
  hedgeMageDed: 'feats:R8yrfP6GDYT7gb0z',
  basicHedgeMage: 'feats:Ps2uQGJbRhAVu2Zx',
  pactbreakerDed: 'feats:GChkYVGsDVimNB40',
  basicPactbreaker: 'feats:aUQg6y0Q1sbpreoZ',
  stoneboundDed: 'feats:jp7nDEmyRUtR5KFG',
  stoneGuardian: 'feats:AGEr2Zby6Nc5g0bR',
  guerrillaDed: 'feats:EVgqBU9BsEdPlRxD',
  snareExpert: 'feats:BTE7BTAwnw2O5fz3',
  guerrillaWeaponry: 'feats:1xzeh0vQ1WWFVO3j',
  talismanDabblerDed: 'feats:1t5479E6bdvFs4E7',
  quickFix: 'feats:RlhvppSmQRqL2RUe',
  corpseTenderDed: 'feats:SNhhx0hPWlERpQRr',
  commandCorpse: 'feats:vCsvT7xqBIolF7zH',
  wormCallerDed: 'feats:PNKJhSy3MxdGLpTP',
  wormSense: 'feats:CBJ3GZZsrAXioDNM',
  starstoneDed: 'feats:2tF5kSGaSEmhQg1i',
  norgorbersSecret: 'feats:JVrA68GeZBvlE9Nv',
  lastwallDed: 'feats:bWYnjNa2RknMoibg',
  lastwallNecromantic: 'feats:MnqDDUekqd40HTZc',
  undeadSlayerDed: 'feats:pPA2YF6Dal0PClWA',
  slayerNecromantic: 'feats:MkLujXEplJUt6Arv',
  hellboundDed: 'feats:DBWQQ5L6B8golwEZ',
  fiendishArms: 'feats:7W5VJV9n6um3lBwu',
  wylderheartDed: 'feats:pwiUuuUtifbAkaHl',
  demonHuntingCompanion: 'feats:cTTOH6yJibgvRlLX',
  soulWardenDed: 'feats:yWawboNWFoJMVl0g',
  psychopompFamiliar: 'feats:GkPbsX5RZWyI0qFj',
} as const;

const GRANTED_ACTION_NOTES: Readonly<Record<string, { actions: 1 | 2 | 3 | 'reaction' | 'free' | 'passive'; summary: string }>> = {
  'Affix a Talisman': { actions: 'passive', summary: 'Spend 10 minutes affixing a talisman to an item (1 minute for up to four with Quick Fix).' },
  'Guerrilla Assault': { actions: 1, summary: 'Interact to reload a sling or blowgun and Strike; deals bonus damage if undetected or unnoticed.' },
  'Invoke Infernal Flames': { actions: 'free', summary: 'Trigger: Critically hit with Fiendish Arms while doomed. Deal an extra die of fire damage.' },
};

/** Owned feat rows: full sheet feats, or combatant FeatOwner rows (which carry
 * the sheet's slot at runtime, though FeatOwner's type leaves it optional). */
type RootFeat = Pick<ImportedFeat, 'publishedFeatSourceId' | 'level'> & Partial<Pick<ImportedFeat, 'category' | 'slot'>>;

function ownsRootRecord<T extends RootFeat>(feats: readonly T[], level: number, rootId: string, minLevel = 2): T | undefined {
  const matches = feats.filter((f) => f.publishedFeatSourceId === rootId && f.category === 'Archetype' && !!f.slot);
  if (matches.length !== 1) return;
  const row = matches[0];
  if (!Number.isSafeInteger(row.level) || row.level < minLevel || row.level > level) return;
  return row;
}

function ownsEarlierRoot(before: CharacterSheet, after: CharacterSheet, rootId: string, currentId: string): boolean {
  const root = ownsRootRecord(before.feats, before.level, rootId, 2);
  if (!root) return false;
  const added = after.feats.filter((f) => f.publishedFeatSourceId === currentId);
  if (added.length !== 1 || before.feats.some((f) => f.publishedFeatSourceId === currentId)) return false;
  const cur = added[0];
  return !!cur.slot && cur.category === 'Archetype' && root.slot !== cur.slot && root.level < cur.level &&
    after.feats.filter((f) => f.slot === cur.slot).length === 1;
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
  const nextPools = existing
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
  return { ...pc, spellcasters: nextPools };
}

function appendGrantedFeat(pc: CharacterSheet, grantName: string, category: 'Skill' | 'Class', sourceFeatName: string, expectedId: string): ImportedFeat[] {
  if (pc.feats.some((f) => f.publishedFeatSourceId === expectedId || canonicalFeatName(f.name) === canonicalFeatName(grantName))) {
    return pc.feats;
  }
  const classified = classifyImportedFeat(grantName, category, pc.level);
  if (classified.publishedFeatSourceId !== expectedId || isDniFeat(classified.name, classified.publishedFeatSourceId)) {
    return pc.feats;
  }
  return [...pc.feats, { ...classified, slot: 'Granted by ' + sourceFeatName }];
}

function appendActionNote(pc: CharacterSheet, sourceFeatName: string, abilityName: string): ImportedFeat[] {
  if (pc.feats.some((f) => canonicalFeatName(f.name) === canonicalFeatName(abilityName))) return pc.feats;
  const classified = classifyImportedFeat(abilityName, 'Feature', pc.level);
  const note = GRANTED_ACTION_NOTES[abilityName];
  return [
    ...pc.feats,
    {
      ...classified,
      ...(classified.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: 'Granted by ' + sourceFeatName,
    },
  ];
}

function upgradeBasicSpellcastingPool(pc: CharacterSheet, dedicationId: string): CharacterSheet | undefined {
  const rank = sharedCasterRank(pc);
  if (!rank) return;
  const matches = pc.spellcasters.filter((sc) => sc.archetypeDedicationSourceId === dedicationId && sc.castingSource === 'archetype');
  if (matches.length !== 1) return;
  const pool = matches[0];
  if (pool.castingType !== 'prepared' || Object.keys(pool.slotsMax).length > 0) return;
  const pools = syncCasterStats(pc, rank).map((sc) =>
    sc.archetypeDedicationSourceId === dedicationId && sc.castingSource === 'archetype'
      ? { ...sc, slotsMax: { ...sc.slotsMax, 1: 1 }, slotsUsed: { ...sc.slotsUsed, 1: sc.slotsUsed[1] ?? 0 } }
      : sc,
  );
  return { ...pc, spellcasters: pools };
}

const DIRECT_IDS = new Set<string>([
  IDS.basicHedgeMage,
  IDS.basicPactbreaker,
  IDS.stoneGuardian,
  IDS.snareExpert,
  IDS.quickFix,
  IDS.commandCorpse,
  IDS.wormSense,
  IDS.norgorbersSecret,
  IDS.guerrillaWeaponry,
  IDS.fiendishArms,
]);

export function reviewedExistingLevelFourDirect(feat: CompendiumFeat): boolean {
  return !isDniCompendiumFeat(feat) && feat.l === 4 && !!feat.sourceId && DIRECT_IDS.has(feat.sourceId);
}

export function applyExistingLevelFourDirectGrant(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedExistingLevelFourDirect(feat)) return after;
  if (before.source !== 'builder' || after.source !== 'builder' || before.level !== after.level || before.level < 4) return;

  if (feat.sourceId === IDS.basicHedgeMage) {
    if (!ownsEarlierRoot(before, after, IDS.hedgeMageDed, feat.sourceId)) return;
    return upgradeBasicSpellcastingPool(after, IDS.hedgeMageDed);
  }

  if (feat.sourceId === IDS.basicPactbreaker) {
    if (!ownsEarlierRoot(before, after, IDS.pactbreakerDed, feat.sourceId)) return;
    return upgradeBasicSpellcastingPool(after, IDS.pactbreakerDed);
  }

  if (feat.sourceId === IDS.stoneGuardian) {
    if (!ownsEarlierRoot(before, after, IDS.stoneboundDed, feat.sourceId)) return;
    const rank = Math.max(2, Math.ceil(after.level / 2));
    const entry = resolveSpellEntry('Summon Elemental', rank, 'primal', after.level, false, true);
    if (!entry.publishedSpellSourceId || entry.ruleStatus === 'custom') return;
    return appendOrUpdateInnatePool(after, 'Stone Guardian (Innate)', 'primal', 'cha', [{ ...entry, innateUsesPerDay: 1 }]);
  }

  if (feat.sourceId === IDS.snareExpert) {
    if (!ownsEarlierRoot(before, after, IDS.guerrillaDed, feat.sourceId) || (before.skills.crafting?.profRank ?? 0) < 2) return;
    return { ...after, feats: appendGrantedFeat(after, 'Snare Crafting', 'Skill', feat.n, 'feats:DMetdzt1VJL2Y62i') };
  }

  if (feat.sourceId === IDS.quickFix) {
    if (!ownsEarlierRoot(before, after, IDS.talismanDabblerDed, feat.sourceId)) return;
    const withRapid: CharacterSheet = { ...after, feats: appendGrantedFeat(after, 'Rapid Affixture', 'Skill', feat.n, 'feats:x9xA8P2Vlz98He7C') };
    return { ...withRapid, feats: appendActionNote(withRapid, feat.n, 'Affix a Talisman') };
  }

  if (feat.sourceId === IDS.commandCorpse) {
    if (!ownsEarlierRoot(before, after, IDS.corpseTenderDed, feat.sourceId)) return;
    const canCastHarm = before.spellcasters.some((sc) => sc.spells.some((s) => normalizeRulesName(s.name) === 'harm'));
    if (!canCastHarm) return;
    return { ...after, feats: appendGrantedFeat(after, 'Command Undead', 'Class', feat.n, 'feats:xYakFeP6olBsxpZN') };
  }

  if (feat.sourceId === IDS.wormSense) {
    if (!ownsEarlierRoot(before, after, IDS.wormCallerDed, feat.sourceId)) return;
    const range = after.level >= 12 ? 15 : after.level >= 8 ? 10 : 5;
    const filteredSpecials = after.specials.filter((s) => !/^Tremorsense \(imprecise\)/i.test(s));
    return {
      ...after,
      vision: 'darkvision',
      specials: [...filteredSpecials, `Tremorsense (imprecise) ${range} ft`],
    };
  }

  if (feat.sourceId === IDS.norgorbersSecret) {
    return ownsEarlierRoot(before, after, IDS.starstoneDed, feat.sourceId) ? after : undefined;
  }

  if (feat.sourceId === IDS.guerrillaWeaponry) {
    if (!ownsEarlierRoot(before, after, IDS.guerrillaDed, feat.sourceId)) return;
    const weapons = after.weapons.map((w) => {
      if (!w.name.toLowerCase().includes('blowgun')) return w;
      const traits = w.traits.some((t) => t.toLowerCase() === 'deadly d4') ? w.traits : [...w.traits, 'Deadly d4'];
      return { ...w, damageDie: Math.max(w.damageDie, 4), traits };
    });
    const withWeapons: CharacterSheet = { ...after, weapons };
    return { ...withWeapons, feats: appendActionNote(withWeapons, feat.n, 'Guerrilla Assault') };
  }

  if (feat.sourceId === IDS.fiendishArms) {
    if (!ownsEarlierRoot(before, after, IDS.hellboundDed, feat.sourceId)) return;
    const fist = WEAPON_CATALOG.find((w) => w.id === 'fist');
    if (!fist) return;
    const rank = getClassWeaponRank(after.className, after.level, 'unarmed', 'brawling', after.fighterWeaponGroup, after.subclass);
    const thief = after.className === 'Rogue' && rogueRacketName(after.subclass ?? '') === 'thief';
    const hoofId = 'wpn-b-' + feat.sourceId + '-hoof';
    const hornId = 'wpn-b-' + feat.sourceId + '-horn';
    const nextWeapons = [...after.weapons];
    if (!nextWeapons.some((w) => w.id === hoofId)) {
      nextWeapons.push(mundaneWeaponProfile(
        { ...fist, id: 'hoof', name: 'Hoof', die: 4, damageType: 'bludgeoning', traits: ['Agile', 'Finesse', 'Sanctified', 'Unarmed'] },
        hoofId,
        after.className,
        after.level,
        after.attributes,
        rank,
        thief,
      ));
    }
    if (!nextWeapons.some((w) => w.id === hornId)) {
      nextWeapons.push(mundaneWeaponProfile(
        { ...fist, id: 'horn', name: 'Horn', die: 6, damageType: 'piercing', traits: ['Finesse', 'Sanctified', 'Unarmed'] },
        hornId,
        after.className,
        after.level,
        after.attributes,
        rank,
        thief,
      ));
    }
    const withWeapons: CharacterSheet = { ...after, weapons: nextWeapons };
    return { ...withWeapons, feats: appendActionNote(withWeapons, feat.n, 'Invoke Infernal Flames') };
  }

  return after;
}

export function reviewedExistingLevelFourChoice(feat: CompendiumFeat): boolean {
  if (isDniCompendiumFeat(feat) || feat.l !== 4) return false;
  return (feat.sourceId === IDS.demonHuntingCompanion && feat.n === 'Demon-Hunting Companion') ||
    (feat.sourceId === IDS.psychopompFamiliar && feat.n === 'Psychopomp Familiar');
}

export function existingLevelFourChoiceOptions(pc: CharacterSheet, feat: CompendiumFeat): { options: string[]; allowNewLore: boolean } | undefined {
  if (!reviewedExistingLevelFourChoice(feat) || pc.source !== 'builder' || pc.level < 4) return;
  if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n)) return { options: [], allowNewLore: false };

  if (feat.sourceId === IDS.demonHuntingCompanion) {
    if (!ownsRootRecord(pc.feats, pc.level, IDS.wylderheartDed, 2)) return { options: [], allowNewLore: false };
    if ((pc.companions ?? []).some((c) => c.kind === 'animal_companion')) return { options: [], allowNewLore: false };
    const options = ANIMAL_COMPANION_PRESETS
      .filter((p) => (p.minLevel ?? 1) <= pc.level && !p.note?.includes('access') && !p.note?.includes('Access'))
      .map((p) => p.subtype);
    return { options, allowNewLore: false };
  }

  if (feat.sourceId === IDS.psychopompFamiliar) {
    if (!ownsRootRecord(pc.feats, pc.level, IDS.soulWardenDed, 2)) return { options: [], allowNewLore: false };
    if (!(pc.companions ?? []).some((c) => c.kind === 'familiar')) return { options: [], allowNewLore: false };
    return { options: ['Soul Sight', 'Spirit Touch'], allowNewLore: false };
  }

  return;
}

export function applyExistingLevelFourChoice(before: CharacterSheet, pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  if (!reviewedExistingLevelFourChoice(feat) || !record.extra) return;

  if (feat.sourceId === IDS.demonHuntingCompanion) {
    const root = ownsRootRecord(before.feats, before.level, IDS.wylderheartDed, 2);
    if (!root || root.slot === record.slot || root.level >= record.level) return;
    if ((before.companions ?? []).some((c) => c.kind === 'animal_companion')) return;
    const id = pc.id + ':' + feat.sourceId + ':animal';
    const animal = createAnimalCompanion(record.extra, pc.level, { isMature: false });
    return {
      ...pc,
      companions: [
        ...(pc.companions ?? []),
        {
          ...animal,
          id,
          specialAbilities: [...(animal.specialAbilities ?? []), 'Scent (imprecise) 30 ft (fiends only)'],
        },
      ],
    };
  }

  if (feat.sourceId === IDS.psychopompFamiliar) {
    const root = ownsRootRecord(before.feats, before.level, IDS.soulWardenDed, 2);
    if (!root || root.slot === record.slot || root.level >= record.level) return;
    const familiar = (pc.companions ?? []).find((c) => c.kind === 'familiar');
    if (!familiar) return;
    const abilityText = record.extra === 'Soul Sight'
      ? 'Soul Sight: Lifesense (imprecise) 30 ft'
      : 'Spirit Touch: Touch incorporeal creatures & Ghost Touch spell delivery';
    const updatedAbilities = [...new Set([...(familiar.specialAbilities ?? []), 'Speech', 'Monitor', 'Psychopomp', abilityText])];
    return {
      ...pc,
      companions: (pc.companions ?? []).map((c) => c.id === familiar.id ? { ...c, specialAbilities: updatedAbilities } : c),
    };
  }

  return;
}

export function existingLevelFourDefenseElements(owner: FeatOwner): RuleElement[] {
  if (!owner.id || owner.side !== 'pc' || !Number.isSafeInteger(owner.level) || owner.level! < 4 || owner.level! > 20) return [];
  const level = owner.level!;
  const feats: readonly RootFeat[] = owner.feats ?? [];
  const out: RuleElement[] = [];

  const norgorberRoot = ownsRootRecord(feats, level, IDS.starstoneDed, 2);
  const norgorberFeat = ownsRootRecord(feats, level, IDS.norgorbersSecret, 4);
  if (norgorberRoot && norgorberFeat && norgorberRoot.slot !== norgorberFeat.slot && norgorberRoot.level < norgorberFeat.level) {
    out.push({
      id: JSON.stringify([owner.id, IDS.norgorbersSecret, 'mental']),
      source: { id: IDS.norgorbersSecret, name: "Norgorber's Secret", kind: 'feat' },
      type: 'Resistance',
      data: { type: 'mental', value: Math.max(1, Math.floor(level / 2)) },
    });
  }

  const voidValue = Math.floor(level / 2);
  if (voidValue > 0) {
    const lastwallRoot = ownsRootRecord(feats, level, IDS.lastwallDed, 2);
    const lastwallRes = ownsRootRecord(feats, level, IDS.lastwallNecromantic, 4);
    if (lastwallRoot && lastwallRes && lastwallRoot.slot !== lastwallRes.slot && lastwallRoot.level < lastwallRes.level) {
      out.push({
        id: JSON.stringify([owner.id, IDS.lastwallNecromantic, 'void']),
        source: { id: IDS.lastwallNecromantic, name: 'Necromantic Resistance', kind: 'feat' },
        type: 'Resistance',
        data: { type: 'void', value: voidValue },
      });
    }

    const slayerRoot = ownsRootRecord(feats, level, IDS.undeadSlayerDed, 2);
    const slayerRes = ownsRootRecord(feats, level, IDS.slayerNecromantic, 4);
    if (slayerRoot && slayerRes && slayerRoot.slot !== slayerRes.slot && slayerRoot.level < slayerRes.level) {
      out.push({
        id: JSON.stringify([owner.id, IDS.slayerNecromantic, 'void']),
        source: { id: IDS.slayerNecromantic, name: 'Necromantic Resistance (Undead Slayer)', kind: 'feat' },
        type: 'Resistance',
        data: { type: 'void', value: voidValue },
      });
    }
  }

  return out;
}
