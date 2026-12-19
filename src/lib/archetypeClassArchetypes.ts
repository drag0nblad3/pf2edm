import type { AttributeKey, CharacterSheet, ImportedFeat, ProficiencyRank, SkillKey, SpellEntry, SpellcasterProfile } from '../types/pf2e';
import type { RuleElement } from './rules/core/contracts';
import type { FeatOwner } from './rules/imports/runtimeModifiers';
import { isDniCompendiumFeat, isDniCompendiumSpell, isDniFeat } from './compendium/contentDni';
import { lookupCompendiumSpell, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { canonicalFeatName } from './rulesFilter';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';
import { loreIdentity, projectNamedLoreRankFloor } from './rules/exploration/skillTrainingFeats';

type Tradition = 'arcane' | 'divine' | 'occult' | 'primal';

export const CLASS_ARCHETYPE_IDS = {
  battleHarbinger: 'feats:K7YK5ESDoreohCe8',
  bloodrager: 'feats:EcyPTxSwtdqrOtxY',
  elementalist: 'feats:tx9pkrpmtqe4FnvS',
  flexibleSpellcaster: 'feats:CrS0iDwHmjKqvKti',
  spellshot: 'feats:BwDIwjHasZwcd61Z',
  vindicator: 'feats:vU86WnzVmfTde7xc',
  catharticMage: 'feats:dkuY22d3yLUBcqhq',
  warMage: 'feats:OlGO7dCLaghUXlQb',
} as const;

export const CLASS_ARCHETYPE_L4_IDS = {
  auraEnhancement: 'feats:o1Bj8xvco9MtBVkl',
  tandemOnslaught: 'feats:zz7hFuycrynz3tgG',
  bloodCallsBlood: 'feats:svBQNCS2ZCPlKm6f',
  risingBloodMagic: 'feats:QRqs9NIWeh0ONRSP',
  dousingSpell: 'feats:nroOy0PBeEUGdUXD',
  elementalFamiliar: 'feats:KZJJ0WxcRd4RZKJR',
  spellWovenShot: 'feats:XfGJSMH4CifHXMtw',
  basicCatharticSpellcasting: 'feats:fVP8jX7yRUpyrcVO',
  magesFieldDressing: 'feats:buUSr6Dh9md9WqJx',
  shieldSpellReinforcement: 'feats:V6RsK1B39FTgmYMv',
  siegeRitualist: 'feats:L4PK2he79ikr4ToV',
} as const;

const TOUGHNESS_ID = 'feats:AmP0qu7c5dlBSath';
const ADDITIONAL_LORE_ID = 'feats:BocFD2KV0qgUC76x';
const BATTLE_MEDICINE_ID = 'feats:wYerMk6F1RZb0Fwt';

const BLOODRAGER_CANTRIPS: Readonly<Record<'arcane' | 'divine', { attack: readonly string[]; all: readonly string[] }>> = {
  arcane: {
    attack: ['Ignition', 'Needle Darts', 'Telekinetic Projectile'],
    all: ['Ignition', 'Needle Darts', 'Telekinetic Projectile', 'Electric Arc', 'Shield', 'Detect Magic', 'Light', 'Read Aura'],
  },
  divine: {
    attack: ['Divine Lance', 'Needle Darts'],
    all: ['Divine Lance', 'Needle Darts', 'Vitality Lash', 'Void Warp', 'Shield', 'Guidance', 'Light', 'Detect Magic'],
  },
};

const SPELLSHOT_CANTRIPS = ['Electric Arc', 'Ignition', 'Needle Darts', 'Telekinetic Projectile', 'Shield', 'Detect Magic', 'Light', 'Read Aura'] as const;
const ELEMENTALIST_ELEMENTS = ['air', 'earth', 'fire', 'metal', 'water', 'wood'] as const;
const ELEMENTAL_FAMILIAR_OPTIONS = ['Air', 'Earth', 'Fire', 'Metal', 'Water', 'Wood'] as const;
const CATHARTIC_EMOTIONS = ['Anger', 'Awe', 'Dedication', 'Fear', 'Hatred', 'Joy', 'Love', 'Misery', 'Pride', 'Remorse'] as const;
const CATHARTIC_CANTRIPS: Readonly<Record<Tradition, readonly string[]>> = {
  arcane: ['Ignition', 'Shield'],
  divine: ['Divine Lance', 'Guidance'],
  occult: ['Daze', 'Shield'],
  primal: ['Electric Arc', 'Light'],
};
const WAR_MAGE_LORES = ['Warfare Lore', 'Military Lore', 'Siege Lore', 'Tactics Lore', 'Arcana Lore'] as const;

const ACTION_NOTES: Readonly<Record<string, { actions: 1 | 2 | 3 | 'reaction' | 'free' | 'passive'; summary: string }>> = {
  'Harvest Blood': { actions: 1, summary: 'Drain a creature to reduce your Bloodrager Drained condition and fuel blood magic.' },
  'Catharsis': { actions: 'reaction', summary: 'Trigger matches your catharsis emotion: enter your emotional state for its cathartic benefit.' },
  'Settle Emotions': { actions: 3, summary: 'Concentrate to end the emotional fallout of your Catharsis reaction.' },
  'Blood Calls Blood': { actions: 'reaction', summary: 'Trigger: fail a flat check or spell would be disrupted. Finish casting and increase Drained by 1.' },
  'Dousing Spell': { actions: 1, summary: 'Spellshape: spell gains water trait; reduces persistent acid/fire flat check DC to 10 with immediate check.' },
  'Spell-Woven Shot': { actions: 3, summary: 'Combine a spell with a loaded crossbow or firearm Strike.' },
  "Mage's Field Dressing": { actions: 1, summary: 'After casting a wizard slot spell affecting an ally within 60 ft, use Battle Medicine on them without a toolkit.' },
  'Shield Spell Reinforcement': { actions: 'free', summary: 'Wielding a shield, next action Shield cantrip can protect an adjacent ally (you may Shield Block for them).' },
};

const CHOICE_IDS = new Set<string>([
  CLASS_ARCHETYPE_IDS.battleHarbinger,
  CLASS_ARCHETYPE_IDS.bloodrager,
  CLASS_ARCHETYPE_IDS.elementalist,
  CLASS_ARCHETYPE_IDS.spellshot,
  CLASS_ARCHETYPE_IDS.catharticMage,
  CLASS_ARCHETYPE_IDS.warMage,
]);

const DIRECT_IDS = new Set<string>([
  CLASS_ARCHETYPE_IDS.flexibleSpellcaster,
  CLASS_ARCHETYPE_IDS.vindicator,
]);

const L4_DIRECT_IDS = new Set<string>([
  CLASS_ARCHETYPE_L4_IDS.auraEnhancement,
  CLASS_ARCHETYPE_L4_IDS.tandemOnslaught,
  CLASS_ARCHETYPE_L4_IDS.bloodCallsBlood,
  CLASS_ARCHETYPE_L4_IDS.risingBloodMagic,
  CLASS_ARCHETYPE_L4_IDS.dousingSpell,
  CLASS_ARCHETYPE_L4_IDS.spellWovenShot,
  CLASS_ARCHETYPE_L4_IDS.basicCatharticSpellcasting,
  CLASS_ARCHETYPE_L4_IDS.magesFieldDressing,
  CLASS_ARCHETYPE_L4_IDS.shieldSpellReinforcement,
  CLASS_ARCHETYPE_L4_IDS.siegeRitualist,
]);

export function reviewedClassArchetypeChoice(feat: CompendiumFeat): boolean {
  if (isDniCompendiumFeat(feat) || !feat.sourceId) return false;
  if (feat.l === 2) return CHOICE_IDS.has(feat.sourceId);
  return feat.l === 4 && feat.sourceId === CLASS_ARCHETYPE_L4_IDS.elementalFamiliar && feat.n === 'Elemental Familiar';
}

export function reviewedClassArchetypeDirect(feat: CompendiumFeat): boolean {
  return !isDniCompendiumFeat(feat) && feat.l === 2 && !!feat.sourceId && DIRECT_IDS.has(feat.sourceId);
}

export function reviewedClassArchetypeL4Direct(feat: CompendiumFeat): boolean {
  return !isDniCompendiumFeat(feat) && feat.l === 4 && !!feat.sourceId && L4_DIRECT_IDS.has(feat.sourceId);
}

function ownsEarlierDedication(pc: Pick<CharacterSheet, 'level' | 'feats'>, rootId: string): boolean {
  const matches = pc.feats.filter((f) => f.publishedFeatSourceId === rootId && f.category === 'Archetype' && !!f.slot);
  if (matches.length !== 1) return false;
  const root = matches[0];
  return Number.isSafeInteger(root.level) && root.level >= 2 && root.level <= pc.level;
}

function elementalFamiliarAbilityText(element: string, level: number): string {
  const half = Math.max(1, Math.floor(level / 2));
  switch (element) {
    case 'Air': return 'Air Elemental: stays still 1 round to become Invisible until next action';
    case 'Earth': return `Earth Elemental: resistance ${half} to physical damage (except adamantine)`;
    case 'Fire': return 'Fire Elemental: bright light 20 ft (dim 20 ft) and wards severe cold within 15 ft';
    case 'Metal': return `Metal Elemental: resistance ${half} to physical damage from metal weapons`;
    case 'Water': return 'Water Elemental: move through 2-inch gaps without Squeezing (Squeeze 1 inch)';
    case 'Wood': return `Wood Elemental: fast healing ${half} after remaining in bright light for 1 round`;
    default: return `Elemental (${element})`;
  }
}

function trainSkill(pc: CharacterSheet, skill: SkillKey): CharacterSheet['skills'] {
  const cur = pc.skills[skill];
  if (!cur || cur.profRank >= 2) return pc.skills;
  return { ...pc.skills, [skill]: { ...cur, profRank: 2, modifier: cur.modifier + pc.level + 2 } };
}

function untrainedSkills(pc: CharacterSheet): SkillKey[] {
  return (Object.keys(pc.skills) as SkillKey[])
    .filter((k) => (pc.skills[k]?.profRank ?? 0) === 0)
    .sort();
}

function appendActionNote(pc: CharacterSheet, featName: string, actionName: string): ImportedFeat[] {
  if (pc.feats.some((f) => canonicalFeatName(f.name) === canonicalFeatName(actionName))) return pc.feats;
  const classified = classifyImportedFeat(actionName, 'Feature', pc.level);
  const note = ACTION_NOTES[actionName];
  return [
    ...pc.feats,
    {
      ...classified,
      ...(classified.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: 'Granted by ' + featName,
    },
  ];
}

function appendGrantedFeat(
  pc: CharacterSheet,
  featName: string,
  grantName: string,
  category: 'General' | 'Skill',
  expectedId: string,
  extra?: string,
): ImportedFeat[] {
  if (pc.feats.some((f) => f.publishedFeatSourceId === expectedId && (!extra || f.extra === extra))) return pc.feats;
  const classified = classifyImportedFeat(grantName, category, pc.level, extra);
  if (classified.publishedFeatSourceId !== expectedId || isDniFeat(classified.name, classified.publishedFeatSourceId)) return pc.feats;
  return [...pc.feats, { ...classified, slot: 'Granted by ' + featName }];
}

function verifiedMaxCasterRank(pc: CharacterSheet): ProficiencyRank | undefined {
  const ranks = pc.spellcasters.map((sc) =>
    advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0),
  );
  if (ranks.some((r) => r === undefined)) return;
  return Math.max(2, ...ranks.map((r) => r ?? 0)) as ProficiencyRank;
}

function syncCasters(pc: CharacterSheet, rank: ProficiencyRank): SpellcasterProfile[] {
  return pc.spellcasters.map((sc) => ({
    ...sc,
    proficiencyRank: rank,
    attackBonus: pc.attributes[sc.ability] + pc.level + rank,
    spellDC: 10 + pc.attributes[sc.ability] + pc.level + rank,
  }));
}

function resolveCantrip(name: string, tradition: Tradition, level: number): SpellEntry | undefined {
  const src = lookupCompendiumSpell(name);
  if (!src?.sourceId || src.r !== 0 || !src.tr.includes(tradition) || isDniCompendiumSpell(src)) return;
  const entry = resolveSpellEntry(src.n, 0, tradition, level);
  return entry.publishedSpellSourceId === src.sourceId && entry.ruleStatus !== 'custom' ? entry : undefined;
}

function spellshotLoadouts(): string[] {
  const out: string[] = [];
  const arr = SPELLSHOT_CANTRIPS;
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      for (let k = j + 1; k < arr.length; k++) {
        for (let l = k + 1; l < arr.length; l++) {
          out.push(`${arr[i]} | ${arr[j]} | ${arr[k]} | ${arr[l]}`);
        }
      }
    }
  }
  return out;
}

export function classArchetypeChoiceOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  if (!reviewedClassArchetypeChoice(feat) || pc.source !== 'builder' || pc.level < feat.l) return [];
  if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n)) return [];

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.elementalFamiliar) {
    if (!ownsEarlierDedication(pc, CLASS_ARCHETYPE_IDS.elementalist)) return [];
    if (!(pc.companions ?? []).some((c) => c.kind === 'familiar')) return [];
    return [...ELEMENTAL_FAMILIAR_OPTIONS];
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.battleHarbinger) {
    const core = (['acrobatics', 'athletics'] as const).filter((k) => (pc.skills[k]?.profRank ?? 0) === 0);
    return core.length ? [...core] : untrainedSkills(pc);
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.bloodrager) {
    const out: string[] = [];
    for (const trad of ['arcane', 'divine'] as const) {
      const cap = trad === 'arcane' ? 'Arcane' : 'Divine';
      const reqSkill: SkillKey = trad === 'arcane' ? 'arcana' : 'religion';
      const subs = (pc.skills[reqSkill]?.profRank ?? 0) >= 2 ? untrainedSkills(pc) : [];
      const pool = BLOODRAGER_CANTRIPS[trad];
      for (let i = 0; i < pool.all.length; i++) {
        for (let j = i + 1; j < pool.all.length; j++) {
          const c1 = pool.all[i], c2 = pool.all[j];
          if (!pool.attack.includes(c1) && !pool.attack.includes(c2)) continue;
          if (!subs.length) out.push(`${cap} | ${c1} | ${c2}`);
          else for (const sub of subs) out.push(`${cap} | ${c1} | ${c2} | Skill: ${sub}`);
        }
      }
    }
    return out;
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.elementalist) {
    return [...ELEMENTALIST_ELEMENTS];
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.spellshot) {
    const loadouts = spellshotLoadouts();
    const subs = (pc.skills.arcana?.profRank ?? 0) >= 2 ? untrainedSkills(pc) : [];
    if (!subs.length) return loadouts;
    const out: string[] = [];
    for (const lo of loadouts) for (const sub of subs) out.push(`${lo} | Skill: ${sub}`);
    return out;
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.catharticMage) {
    const hasSlots = pc.spellcasters.some((sc) => Object.values(sc.slotsMax).some(Boolean));
    if (!hasSlots && pc.attributes.cha < 2) return [];
    const traditions: Tradition[] = hasSlots
      ? [...new Set(pc.spellcasters.filter((sc) => sc.tradition !== 'innate').map((sc) => sc.tradition as Tradition))]
      : ['arcane', 'divine', 'occult', 'primal'];
    const out: string[] = [];
    for (const emotion of CATHARTIC_EMOTIONS) {
      for (const trad of traditions) {
        for (const c of CATHARTIC_CANTRIPS[trad]) out.push(`${emotion} | ${trad}: ${c}`);
      }
    }
    return out;
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.warMage) {
    const hasCasting = pc.spellcasters.some((sc) => sc.castingSource === 'class' || Object.values(sc.slotsMax).some(Boolean));
    if (!hasCasting) return [];
    const hasWarfare = pc.lores.some((l) => loreIdentity(l.name) === 'warfare');
    return hasWarfare
      ? WAR_MAGE_LORES.filter((l) => !pc.lores.some((owned) => loreIdentity(owned.name) === loreIdentity(l)))
      : ['Warfare Lore'];
  }

  return [];
}

export function acquireClassArchetypeChoice(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  if (!reviewedClassArchetypeChoice(feat) || record.publishedFeatSourceId !== feat.sourceId || record.name !== feat.n || record.category !== 'Archetype' || !record.slot || !record.extra) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  if (!classArchetypeChoiceOptions(before, feat).includes(record.extra)) return;

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.elementalFamiliar) {
    const familiar = (pc.companions ?? []).find((c) => c.kind === 'familiar');
    if (!familiar) return;
    const text = elementalFamiliarAbilityText(record.extra, pc.level);
    return {
      ...pc,
      companions: (pc.companions ?? []).map((c) =>
        c.id === familiar.id
          ? { ...c, specialAbilities: [...new Set([...(c.specialAbilities ?? []), record.extra!, text])] }
          : c,
      ),
    };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.battleHarbinger) {
    const skill = record.extra as SkillKey;
    const hasToughness = before.feats.some((f) => f.publishedFeatSourceId === TOUGHNESS_ID || canonicalFeatName(f.name) === 'toughness');
    const feats = hasToughness ? pc.feats : appendGrantedFeat(pc, feat.n, 'Toughness', 'General', TOUGHNESS_ID);
    const specials = hasToughness
      ? [...new Set([...pc.specials, 'Battle Harbinger: choose a replacement general feat (Toughness already owned)'])]
      : pc.specials;
    return { ...pc, skills: trainSkill(pc, skill), feats, specials };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.bloodrager) {
    const m = /^(Arcane|Divine) \| ([^|]+) \| ([^|]+)(?: \| Skill: ([a-z]+))?$/.exec(record.extra);
    if (!m) return;
    const trad = m[1].toLowerCase() as 'arcane' | 'divine';
    const e1 = resolveCantrip(m[2].trim(), trad, pc.level);
    const e2 = resolveCantrip(m[3].trim(), trad, pc.level);
    if (!e1 || !e2 || e1.publishedSpellSourceId === e2.publishedSpellSourceId) return;
    const rank = verifiedMaxCasterRank(pc);
    if (!rank) return;
    const targetSkill: SkillKey = (m[4] as SkillKey | undefined) ?? (trad === 'arcane' ? 'arcana' : 'religion');
    const pools = syncCasters(pc, rank);
    pools.push({
      name: `Bloodrager Dedication (${m[1]})`,
      castingSource: 'archetype',
      archetypeDedicationSourceId: feat.sourceId,
      archetypeCantripAcquisition: true,
      tradition: trad,
      castingType: 'spontaneous',
      ability: 'cha',
      proficiencyRank: rank,
      attackBonus: pc.attributes.cha + pc.level + rank,
      spellDC: 10 + pc.attributes.cha + pc.level + rank,
      slotsMax: {},
      slotsUsed: {},
      spells: [e1, e2],
    });
    const note = 'Bloodrager: repertoire spells gain rage trait while Raging; casting increases Drained by 1 (reduce only via Harvest Blood)';
    return {
      ...pc,
      skills: trainSkill(pc, targetSkill),
      spellcasters: pools,
      feats: appendActionNote(pc, feat.n, 'Harvest Blood'),
      specials: [...new Set([...pc.specials, note])],
    };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.elementalist) {
    const element = record.extra;
    if (!(ELEMENTALIST_ELEMENTS as readonly string[]).includes(element)) return;
    const filtered = pc.specials.filter((s) => !s.startsWith('Elementalist Attunement: '));
    return { ...pc, specials: [...filtered, `Elementalist Attunement: ${element}`] };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.spellshot) {
    const parts = record.extra.split('|').map((s) => s.trim());
    const skillPart = parts.length === 5 && parts[4].startsWith('Skill: ') ? parts[4].slice(7) as SkillKey : undefined;
    const cantripNames = parts.slice(0, 4);
    if (cantripNames.length !== 4) return;
    const entries = cantripNames.flatMap((n) => {
      const e = resolveCantrip(n, 'arcane', pc.level);
      return e ? [e] : [];
    });
    if (entries.length !== 4 || new Set(entries.map((e) => e.publishedSpellSourceId)).size !== 4) return;
    const rank = verifiedMaxCasterRank(pc);
    if (!rank) return;
    const pools = syncCasters(pc, rank);
    pools.push({
      name: 'Spellshot Dedication (Arcane)',
      castingSource: 'archetype',
      archetypeDedicationSourceId: feat.sourceId,
      archetypeCantripAcquisition: true,
      tradition: 'arcane',
      castingType: 'prepared',
      preparationAccess: 'known',
      ability: 'int',
      proficiencyRank: rank,
      attackBonus: pc.attributes.int + pc.level + rank,
      spellDC: 10 + pc.attributes.int + pc.level + rank,
      slotsMax: {},
      slotsUsed: {},
      spells: entries,
      preparedCantrips: entries.slice(0, 2).map((e) => e.name),
    });
    const note = 'Spellshot Dedication: counts as Wizard Dedication for Basic Wizard Spellcasting';
    return {
      ...pc,
      skills: trainSkill(pc, skillPart ?? 'arcana'),
      spellcasters: pools,
      specials: [...new Set([...pc.specials, note])],
    };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.catharticMage) {
    const m = /^([A-Za-z]+) \| (arcane|divine|occult|primal): (.+)$/.exec(record.extra);
    if (!m) return;
    const [, emotion, tradStr, cantripName] = m;
    const trad = tradStr as Tradition;
    const entry = resolveCantrip(cantripName, trad, pc.level);
    if (!entry) return;
    const hasSlots = before.spellcasters.some((sc) => Object.values(sc.slotsMax).some(Boolean));
    let nextCasters: SpellcasterProfile[];
    if (hasSlots) {
      const idx = pc.spellcasters.findIndex((sc) => Object.values(sc.slotsMax).some(Boolean) && sc.tradition === trad);
      if (idx < 0) return;
      nextCasters = pc.spellcasters.map((sc, i) => i === idx
        ? {
            ...sc,
            spells: sc.spells.some((s) => s.publishedSpellSourceId === entry.publishedSpellSourceId) ? sc.spells : [...sc.spells, entry],
            ...(sc.castingType === 'prepared'
              ? { preparedCantrips: [...new Set([...(sc.preparedCantrips ?? []), entry.name])] }
              : {}),
          }
        : sc);
    } else {
      const rank = verifiedMaxCasterRank(pc);
      if (!rank) return;
      nextCasters = syncCasters(pc, rank);
      nextCasters.push({
        name: `Cathartic Mage Dedication (${trad[0].toUpperCase() + trad.slice(1)})`,
        castingSource: 'archetype',
        archetypeDedicationSourceId: feat.sourceId,
        archetypeCantripAcquisition: true,
        tradition: trad,
        castingType: 'spontaneous',
        ability: 'cha',
        proficiencyRank: rank,
        attackBonus: pc.attributes.cha + pc.level + rank,
        spellDC: 10 + pc.attributes.cha + pc.level + rank,
        slotsMax: {},
        slotsUsed: {},
        spells: [entry],
      });
    }
    let feats = appendActionNote(pc, feat.n, 'Catharsis');
    feats = appendActionNote({ ...pc, feats }, feat.n, 'Settle Emotions');
    return {
      ...pc,
      spellcasters: nextCasters,
      feats,
      specials: [...new Set([...pc.specials, `Catharsis Emotion: ${emotion}`])],
    };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.warMage) {
    const lore = record.extra;
    const rank: ProficiencyRank = pc.level >= 15 ? 8 : pc.level >= 7 ? 6 : 4;
    const nextLores = projectNamedLoreRankFloor(pc.lores, lore, loreIdentity(lore) === 'warfare' ? rank : 2, pc.level, pc.attributes.int);
    const feats = appendGrantedFeat(pc, feat.n, 'Additional Lore', 'Skill', ADDITIONAL_LORE_ID, lore);
    const note = 'War Mage: non-cantrip area damage spells push failed targets up to 10 ft (budget = Int modifier)';
    return {
      ...pc,
      lores: nextLores,
      feats,
      specials: [...new Set([...pc.specials, note])],
    };
  }

  return;
}

export function canAcquireClassArchetypeDirect(pc: CharacterSheet, feat: CompendiumFeat): boolean {
  return reviewedClassArchetypeDirect(feat) && pc.source === 'builder' && pc.level >= 2;
}

export function applyClassArchetypeDirect(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedClassArchetypeDirect(feat)) return after;
  if (!canAcquireClassArchetypeDirect(before, feat)) return;

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.flexibleSpellcaster) {
    const cantrips = after.level >= 4 ? 5 : 4;
    const filtered = after.specials.filter((s) => !s.startsWith('Flexible Spellcaster: '));
    return { ...after, specials: [...filtered, `Flexible Spellcaster: ${cantrips} cantrips per day`] };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_IDS.vindicator) {
    const note = 'Vindicator: Religion for Coerce/Gather Information/Make an Impression/Request (+2 circumstance vs hunted prey or fellow worshipper)';
    return { ...after, specials: [...new Set([...after.specials, note])] };
  }

  return after;
}

function unlockArchetypeFirstRankSlot(pc: CharacterSheet, dedicationId: string): CharacterSheet | undefined {
  const rank = verifiedMaxCasterRank(pc);
  if (!rank) return;
  const matches = pc.spellcasters.filter((sc) => sc.archetypeDedicationSourceId === dedicationId && sc.castingSource === 'archetype');
  if (matches.length !== 1) return;
  const pool = matches[0];
  if (Object.keys(pool.slotsMax).length > 0) return;
  const pools = syncCasters(pc, rank).map((sc) =>
    sc.archetypeDedicationSourceId === dedicationId && sc.castingSource === 'archetype'
      ? { ...sc, slotsMax: { ...sc.slotsMax, 1: 1 }, slotsUsed: { ...sc.slotsUsed, 1: sc.slotsUsed[1] ?? 0 } }
      : sc,
  );
  return { ...pc, spellcasters: pools };
}

export function applyClassArchetypeL4Direct(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedClassArchetypeL4Direct(feat)) return after;
  if (before.source !== 'builder' || after.source !== 'builder' || before.level !== after.level || before.level < 4) return;

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.auraEnhancement) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.battleHarbinger)) return;
    const note = 'Aura Enhancement: Benediction and Malediction added as divine font battle auras';
    const nextCasters = after.spellcasters.map((sc) => {
      if (sc.tradition !== 'divine' || sc.castingSource === 'focus' || sc.castingSource === 'innate') return sc;
      const added = (['Benediction', 'Malediction'] as const).flatMap((name) => {
        if (sc.spells.some((s) => canonicalFeatName(s.name) === canonicalFeatName(name))) return [];
        const e = resolveSpellEntry(name, 1, 'divine', after.level);
        return e.publishedSpellSourceId && e.ruleStatus !== 'custom' ? [e] : [];
      });
      return added.length ? { ...sc, spells: [...sc.spells, ...added] } : sc;
    });
    return { ...after, spellcasters: nextCasters, specials: [...new Set([...after.specials, note])] };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.tandemOnslaught) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.battleHarbinger)) return;
    const note = 'Tandem Onslaught: first weapon/unarmed Strike hit each round automatically Sustains 1 active battle aura';
    return { ...after, specials: [...new Set([...after.specials, note])] };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.bloodCallsBlood) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.bloodrager)) return;
    return { ...after, feats: appendActionNote(after, feat.n, 'Blood Calls Blood') };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.risingBloodMagic) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.bloodrager)) return;
    const upgraded = unlockArchetypeFirstRankSlot(after, CLASS_ARCHETYPE_IDS.bloodrager);
    if (!upgraded) return;
    const note = 'Rising Blood Magic: +1 extra Rage spell damage while Drained 1 or higher';
    return { ...upgraded, specials: [...new Set([...upgraded.specials, note])] };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.dousingSpell) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.elementalist)) return;
    return { ...after, feats: appendActionNote(after, feat.n, 'Dousing Spell') };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.spellWovenShot) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.spellshot)) return;
    return { ...after, feats: appendActionNote(after, feat.n, 'Spell-Woven Shot') };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.basicCatharticSpellcasting) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.catharticMage)) return;
    return unlockArchetypeFirstRankSlot(after, CLASS_ARCHETYPE_IDS.catharticMage);
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.magesFieldDressing) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.warMage)) return;
    const hasBm = before.feats.some((f) => f.publishedFeatSourceId === BATTLE_MEDICINE_ID || canonicalFeatName(f.name) === 'battle medicine');
    if (!hasBm) return;
    return { ...after, feats: appendActionNote(after, feat.n, "Mage's Field Dressing") };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.shieldSpellReinforcement) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.warMage)) return;
    const knowsShield = before.spellcasters.some((sc) => sc.spells.some((s) => canonicalFeatName(s.name) === 'shield'));
    if (!knowsShield) return;
    return { ...after, feats: appendActionNote(after, feat.n, 'Shield Spell Reinforcement') };
  }

  if (feat.sourceId === CLASS_ARCHETYPE_L4_IDS.siegeRitualist) {
    if (!ownsEarlierDedication(before, CLASS_ARCHETYPE_IDS.warMage)) return;
    const maxRank = Math.max(2, Math.floor(after.level / 2));
    const note = `Siege Ritualist: +2 circumstance to Warfare Lore checks as ritual caster (max siege ritual rank ${maxRank})`;
    const filtered = after.specials.filter((s) => !s.startsWith('Siege Ritualist: '));
    return { ...after, specials: [...filtered, note] };
  }

  return after;
}

/** Elementalist Dedication resistance: half level (minimum 1) against attuned
 * elemental damage type (currently directly projected for fire). */
export function classArchetypeDefenseElements(owner: FeatOwner): RuleElement[] {
  if (!owner.id || owner.side !== 'pc' || !Number.isSafeInteger(owner.level) || owner.level! < 2 || owner.level! > 20) return [];
  const match = (owner.feats ?? []).find(
    (f) => f.publishedFeatSourceId === CLASS_ARCHETYPE_IDS.elementalist && f.category === 'Archetype' && f.extra === 'fire',
  );
  if (!match) return [];
  return [{
    id: JSON.stringify([owner.id, CLASS_ARCHETYPE_IDS.elementalist, 'fire']),
    source: { id: CLASS_ARCHETYPE_IDS.elementalist, name: 'Elementalist Dedication', kind: 'feat' },
    type: 'Resistance',
    data: { type: 'fire', value: Math.max(1, Math.floor(owner.level! / 2)) },
  }];
}
