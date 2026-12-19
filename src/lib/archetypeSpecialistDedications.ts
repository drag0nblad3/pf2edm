import type { CharacterSheet, ImportedFeat, ProficiencyRank, SkillKey, SpellcasterProfile } from '../types/pf2e';
import { GRANTED_ABILITY_NOTES } from '../data/archetypes/dedications';
import { isDniCompendiumFeat, isDniCompendiumSpell, isDniFeat } from './compendium/contentDni';
import { listCompendiumSpells, lookupCompendiumFeat, lookupCompendiumSpell, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat, resolveSpellEntry } from './pf2eCompendium';
import { canonicalFeatName } from './rulesFilter';
import { ownedArchetypeGrant } from './rules/imports/archetypeGrants';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';
import { RANGER_FAVORED_TERRAINS, validRangerTerrain } from './rules/integration/rangerTerrain';

const CAPTIVATOR_ID = 'feats:IrxtH1BFlUOS0DnQ';
const GUERRILLA_ID = 'feats:EVgqBU9BsEdPlRxD';
const HORIZON_WALKER_ID = 'feats:pZMBq7gn66SEEA0n';
const ASSASSIN_ID = 'feats:iBmqKjsq4iTtoqvl';
const CELEBRITY_ID = 'feats:MNArjo5Z5LUYITQm';
const WEAPON_IMPROVISER_ID = 'feats:MndcBMz6I7e6SRqx';
const VEIL_DANCER_ID = 'feats:gYr2hmM4fprfK8td';
const FAVORED_TERRAIN_ID = 'feats:sgo7J9BVofBqwlsF';
const CAPTIVATOR_POOL_NAME = 'Captivator Dedication (Innate)';

export function reviewedSpecialistChoiceDedication(feat: CompendiumFeat): boolean {
  if (feat.l !== 2 || isDniCompendiumFeat(feat)) return false;
  return (feat.n === 'Captivator Dedication' && feat.sourceId === CAPTIVATOR_ID) ||
    (feat.n === 'Guerrilla Dedication' && feat.sourceId === GUERRILLA_ID) ||
    (feat.n === 'Horizon Walker Dedication' && feat.sourceId === HORIZON_WALKER_ID);
}

export function reviewedDirectSpecialistDedication(feat: CompendiumFeat): boolean {
  if (feat.l !== 2 || isDniCompendiumFeat(feat)) return false;
  return (feat.n === 'Assassin Dedication' && feat.sourceId === ASSASSIN_ID) ||
    (feat.n === 'Celebrity Dedication' && feat.sourceId === CELEBRITY_ID) ||
    (feat.n === 'Weapon Improviser Dedication' && feat.sourceId === WEAPON_IMPROVISER_ID) ||
    (feat.n === 'Veil Dancer Dedication' && feat.sourceId === VEIL_DANCER_ID);
}

export function isWeaponImproviserDedication(feat: CompendiumFeat): boolean {
  return feat.n === 'Weapon Improviser Dedication' && feat.sourceId === WEAPON_IMPROVISER_ID && feat.l === 2 && !isDniCompendiumFeat(feat);
}

function captivatorCantrips(): readonly { name: string; sourceId: string }[] {
  return listCompendiumSpells()
    .filter((s) => s.r === 0 && !s.fo && s.tr.includes('occult') && (s.t.includes('illusion') || s.t.includes('mental')) && !!s.sourceId && !isDniCompendiumSpell(s))
    .map((s) => ({ name: s.n, sourceId: s.sourceId! }))
    .sort((a, b) => a.name.localeCompare(b.name));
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

export function specialistChoiceDedicationOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  if (!reviewedSpecialistChoiceDedication(feat) || pc.source !== 'builder' || pc.level < 2) return [];
  if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n)) return [];

  if (feat.sourceId === CAPTIVATOR_ID) {
    if (pc.attributes.cha < 2 || ((pc.skills.deception?.profRank ?? 0) < 2 && (pc.skills.diplomacy?.profRank ?? 0) < 2)) return [];
    if (pc.spellcasters.some((sc) => sc.name === CAPTIVATOR_POOL_NAME)) return [];
    if (pc.spellcasters.some((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0) === undefined)) return [];
    const cantrips = captivatorCantrips();
    const out: string[] = [];
    for (const skill of ['deception', 'diplomacy'] as const) {
      for (let i = 0; i < cantrips.length; i++) {
        for (let j = i + 1; j < cantrips.length; j++) {
          out.push(`${skill} | ${cantrips[i].name} | ${cantrips[j].name}`);
        }
      }
    }
    return out;
  }

  if (feat.sourceId === GUERRILLA_ID) {
    if ((pc.skills.stealth?.profRank ?? 0) < 2 || (pc.skills.survival?.profRank ?? 0) < 2) return [];
    const untrained = (['deception', 'thievery'] as const).filter((k) => (pc.skills[k]?.profRank ?? 0) === 0);
    return untrained.length ? [...untrained] : ['deception', 'thievery'];
  }

  if (feat.sourceId === HORIZON_WALKER_ID) {
    if ((pc.skills.survival?.profRank ?? 0) < 2) return [];
    return [...RANGER_FAVORED_TERRAINS];
  }

  return [];
}

export function acquireSpecialistChoiceDedication(pc: CharacterSheet, feat: CompendiumFeat, record: ImportedFeat): CharacterSheet | undefined {
  if (!reviewedSpecialistChoiceDedication(feat) || record.name !== feat.n || record.category !== 'Archetype' || record.level !== pc.level || !record.slot ||
    record.publishedFeatSourceId !== feat.sourceId || lookupCompendiumFeat(feat.n)?.sourceId !== feat.sourceId || !record.extra) return;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  if (!specialistChoiceDedicationOptions(before, feat).includes(record.extra)) return;

  if (feat.sourceId === CAPTIVATOR_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'captivator')) return;
    const parts = record.extra.split('|').map((s) => s.trim());
    if (parts.length !== 3) return;
    const [skill, first, second] = parts;
    if (skill !== 'deception' && skill !== 'diplomacy') return;
    const entries = [first, second].flatMap((name) => {
      const source = lookupCompendiumSpell(name);
      if (!source || !source.sourceId || source.r !== 0 || source.fo || !source.tr.includes('occult') ||
        !(source.t.includes('illusion') || source.t.includes('mental')) || isDniCompendiumSpell(source)) return [];
      const spell = resolveSpellEntry(name, 0, 'occult', pc.level, false, true);
      return spell.publishedSpellSourceId === source.sourceId && spell.isInnate && spell.isCantrip ? [spell] : [];
    });
    if (entries.length !== 2) return;
    const ranks = pc.spellcasters.map((sc) => advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0));
    if (ranks.some((r) => r === undefined)) return;
    const rank = Math.max(2, ...ranks.map((r) => r ?? 0)) as ProficiencyRank;
    const caster: SpellcasterProfile = {
      name: CAPTIVATOR_POOL_NAME,
      tradition: 'occult',
      castingSource: 'innate',
      castingType: 'innate',
      ability: 'cha',
      proficiencyRank: rank,
      attackBonus: pc.attributes.cha + pc.level + rank,
      spellDC: 10 + pc.attributes.cha + pc.level + rank,
      slotsMax: {},
      slotsUsed: {},
      spells: entries,
    };
    const spellcasters = [
      ...pc.spellcasters.map((sc) => ({
        ...sc,
        proficiencyRank: rank,
        attackBonus: pc.attributes[sc.ability] + pc.level + rank,
        spellDC: 10 + pc.attributes[sc.ability] + pc.level + rank,
      })),
      caster,
    ];
    return { ...pc, skills: trainOrExpert(pc, skill, true), spellcasters };
  }

  if (feat.sourceId === GUERRILLA_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'guerrilla')) return;
    const skill = record.extra as SkillKey;
    if (skill !== 'deception' && skill !== 'thievery') return;
    const bothTrained = (before.skills.deception?.profRank ?? 0) >= 2 && (before.skills.thievery?.profRank ?? 0) >= 2;
    return { ...pc, skills: trainOrExpert(pc, skill, bothTrained) };
  }

  if (feat.sourceId === HORIZON_WALKER_ID) {
    if (!ownedArchetypeGrant({ ...pc, side: 'pc' }, 'horizonWalker')) return;
    const terrain = record.extra;
    if (!validRangerTerrain(terrain)) return;
    const child = classifyImportedFeat('Favored Terrain', 'Feature', pc.level, terrain);
    if (child.publishedFeatSourceId !== FAVORED_TERRAIN_ID || isDniFeat(child.name, child.publishedFeatSourceId)) return;
    const alreadyOwned = before.feats.some((f) => f.publishedFeatSourceId === FAVORED_TERRAIN_ID || canonicalFeatName(f.name) === 'favored terrain');
    return {
      ...pc,
      rangerFavoredTerrain: pc.rangerFavoredTerrain ?? terrain,
      specials: [...pc.specials, 'Favored Terrain: ' + terrain],
      feats: alreadyOwned ? pc.feats : [...pc.feats, { ...child, slot: 'Granted by Horizon Walker Dedication' }],
    };
  }

  return;
}

function appendDirectGrant(pc: CharacterSheet, featName: string, abilityName: string): ImportedFeat[] {
  if (pc.feats.some((f) => canonicalFeatName(f.name) === canonicalFeatName(abilityName))) return pc.feats;
  const classified = classifyImportedFeat(abilityName, 'Feature', pc.level);
  const note = GRANTED_ABILITY_NOTES[abilityName];
  return [
    ...pc.feats,
    {
      ...classified,
      ...(classified.ruleStatus === 'custom' && note ? { actions: note.actions, summary: note.summary, ruleStatus: 'resolved' as const } : {}),
      slot: 'Granted by ' + featName,
    },
  ];
}

export function applyDirectSpecialistDedication(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedDirectSpecialistDedication(feat)) return after;
  if (before.source !== 'builder') return;

  if (feat.sourceId === ASSASSIN_ID) {
    if (!ownedArchetypeGrant({ ...after, side: 'pc' }, 'assassin')) return;
    return { ...after, feats: appendDirectGrant(after, feat.n, 'Mark for Death') };
  }
  if (feat.sourceId === CELEBRITY_ID) {
    if (!ownedArchetypeGrant({ ...after, side: 'pc' }, 'celebrity')) return;
    return { ...after, feats: appendDirectGrant(after, feat.n, 'Upstage') };
  }
  if (feat.sourceId === WEAPON_IMPROVISER_ID) {
    return ownedArchetypeGrant({ ...after, side: 'pc' }, 'weaponImproviser') ? after : undefined;
  }
  if (feat.sourceId === VEIL_DANCER_ID) {
    if (!ownedArchetypeGrant({ ...after, side: 'pc' }, 'veilDancer')) return;
    return { ...after, feats: appendDirectGrant(after, feat.n, 'Part the Veil') };
  }
  return after;
}
