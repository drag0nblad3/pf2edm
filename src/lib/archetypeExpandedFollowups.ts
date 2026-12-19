import type { CharacterSheet, ImportedFeat, ProficiencyRank, SpellcasterProfile } from '../types/pf2e';
import type { SpellTradition } from '../data/archetypes/dedications';
import { isDniCompendiumSpell, isDniFeat } from './compendium/contentDni';
import { canonicalFeatName } from './compendium/featFiltering';
import { listCompendiumSpells, lookupCompendiumSpell, type CompendiumFeat } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';
import { advanceVerifiedCasterRank } from './characterSheetPresentation';
import { commanderArchetypeTacticPool, commanderTacticRecord } from './commanderTactics';

export const TACTICAL_EXCELLENCE_ID = 'feats:a7sCZ2ehfsLQutvO';
export const WAYFINDER_RESONANCE_TINKERER_ID = 'feats:UyMQ1X8KLSZvm7AT';
export const VENTURE_GOSSIP_ID = 'feats:bdo2ubH7XAs7eG9m';
export const BASIC_SUMMONER_SPELLCASTING_ID = 'feats:YY7wmYQ9ccAO8fut';

const COMMANDER_DEDICATION_ID = 'feats:e9iVLfL7KIfUG3NV';
const PATHFINDER_AGENT_ID = 'feats:QnB5ArlO4wlRXQ2E';
const SUMMONER_DEDICATION_ID = 'feats:SwzPqEsLzZpNufvm';

const TRADITIONS: readonly SpellTradition[] = ['arcane', 'divine', 'occult', 'primal'];
const VENTURE_GOSSIP_SKILLS = ['deception', 'diplomacy', 'intimidation'] as const;

function ownsRoot(pc: Pick<CharacterSheet, 'feats'>, sourceId: string, name: string): boolean {
  const canon = canonicalFeatName(name);
  return pc.feats.some((f) => f.publishedFeatSourceId === sourceId || canonicalFeatName(f.name) === canon);
}

function verifiedMaxCasterRank(pc: CharacterSheet): ProficiencyRank | undefined {
  const ranks = pc.spellcasters.map((sc) =>
    advanceVerifiedCasterRank(sc, pc.level, pc.level, pc.attributes[sc.ability], pc.attributes[sc.ability], 0),
  );
  if (ranks.some((r) => r === undefined)) return undefined;
  return Math.max(2, ...ranks.map((r) => r ?? 0)) as ProficiencyRank;
}

function syncVerifiedCasters(pc: CharacterSheet, rank: ProficiencyRank, added?: SpellcasterProfile): SpellcasterProfile[] {
  const project = (sc: SpellcasterProfile): SpellcasterProfile => ({
    ...sc,
    proficiencyRank: rank,
    attackBonus: pc.attributes[sc.ability] + pc.level + rank,
    spellDC: 10 + pc.attributes[sc.ability] + pc.level + rank,
  });
  return [...pc.spellcasters.map(project), ...(added ? [project(added)] : [])];
}

export function reviewedExpandedFollowupChoice(feat: CompendiumFeat): boolean {
  if (!feat.sourceId || isDniFeat(feat.n, feat.sourceId) || feat.l !== 4) return false;
  return (
    (feat.sourceId === TACTICAL_EXCELLENCE_ID && feat.n === 'Tactical Excellence') ||
    (feat.sourceId === WAYFINDER_RESONANCE_TINKERER_ID && feat.n === 'Wayfinder Resonance Tinkerer') ||
    (feat.sourceId === VENTURE_GOSSIP_ID && feat.n === 'Venture-Gossip Dedication') ||
    (feat.sourceId === BASIC_SUMMONER_SPELLCASTING_ID && feat.n === 'Basic Summoner Spellcasting')
  );
}

export function expandedFollowupOptions(pc: CharacterSheet, feat: CompendiumFeat): string[] {
  if (!reviewedExpandedFollowupChoice(feat) || pc.source !== 'builder' || pc.level < 4) return [];

  if (feat.sourceId === TACTICAL_EXCELLENCE_ID) {
    if (!ownsRoot(pc, COMMANDER_DEDICATION_ID, 'Commander Dedication')) return [];
    const prior = pc.feats.filter(
      (f) => f.publishedFeatSourceId === TACTICAL_EXCELLENCE_ID || canonicalFeatName(f.name) === 'tactical excellence',
    ).length;
    if (prior >= 2 || (prior === 1 && pc.level < 8)) return [];
    const ownedTactics = new Set(pc.feats.map((f) => f.publishedFeatSourceId ?? canonicalFeatName(f.name)));
    const pool = commanderArchetypeTacticPool(prior === 1 && pc.level >= 8).filter(
      (t) => !ownedTactics.has(t.id) && !ownedTactics.has(canonicalFeatName(t.name)),
    );
    const pairs: string[] = [];
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        pairs.push(`${pool[i].name} | ${pool[j].name}`);
      }
    }
    return pairs;
  }

  if (feat.sourceId === WAYFINDER_RESONANCE_TINKERER_ID) {
    if (ownsRoot(pc, WAYFINDER_RESONANCE_TINKERER_ID, 'Wayfinder Resonance Tinkerer')) return [];
    if (!ownsRoot(pc, PATHFINDER_AGENT_ID, 'Pathfinder Agent Dedication')) return [];
    if (verifiedMaxCasterRank(pc) === undefined) return [];
    const out: string[] = [];
    for (const tradition of TRADITIONS) {
      const cantrips = [
        ...new Set(
          listCompendiumSpells(
            (s) => s.r === 0 && !s.fo && s.tr.includes(tradition) && (!s.ra || s.ra === 'common') && !!s.sourceId && !isDniCompendiumSpell(s),
          ).map((s) => s.n),
        ),
      ].sort((a, b) => a.localeCompare(b));
      for (const c of cantrips) out.push(`${tradition} | ${c}`);
    }
    return out;
  }

  if (feat.sourceId === VENTURE_GOSSIP_ID) {
    if (ownsRoot(pc, VENTURE_GOSSIP_ID, 'Venture-Gossip Dedication')) return [];
    if (!ownsRoot(pc, PATHFINDER_AGENT_ID, 'Pathfinder Agent Dedication')) return [];
    return [...VENTURE_GOSSIP_SKILLS];
  }

  if (feat.sourceId === BASIC_SUMMONER_SPELLCASTING_ID) {
    if (ownsRoot(pc, BASIC_SUMMONER_SPELLCASTING_ID, 'Basic Summoner Spellcasting')) return [];
    if (!ownsRoot(pc, SUMMONER_DEDICATION_ID, 'Summoner Dedication')) return [];
    if (pc.spellcasters.some((sc) => sc.archetypeDedicationSourceId === SUMMONER_DEDICATION_ID)) return [];
    if (verifiedMaxCasterRank(pc) === undefined) return [];
    return [...TRADITIONS];
  }

  return [];
}

export function acquireExpandedFollowup(
  pc: CharacterSheet,
  feat: CompendiumFeat,
  record: ImportedFeat,
): CharacterSheet | undefined {
  if (!reviewedExpandedFollowupChoice(feat) || record.publishedFeatSourceId !== feat.sourceId || !record.slot) return undefined;
  const before: CharacterSheet = { ...pc, feats: pc.feats.filter((f) => f.id !== record.id) };
  const extra = record.extra?.trim();
  const options = expandedFollowupOptions(before, feat);
  if (!extra || !options.includes(extra)) return undefined;

  if (feat.sourceId === TACTICAL_EXCELLENCE_ID) {
    const names = extra.split('|').map((s) => s.trim());
    if (names.length !== 2 || names[0] === names[1]) return undefined;
    const prior = before.feats.filter(
      (f) => f.publishedFeatSourceId === TACTICAL_EXCELLENCE_ID || canonicalFeatName(f.name) === 'tactical excellence',
    ).length;
    const pool = commanderArchetypeTacticPool(prior === 1 && before.level >= 8);
    const added: ImportedFeat[] = [];
    for (const name of names) {
      const hit = pool.find((t) => t.name === name);
      const tactic = hit && commanderTacticRecord(hit.entry, pc.level);
      if (!tactic || pc.feats.some((f) => f.publishedFeatSourceId === tactic.publishedFeatSourceId)) return undefined;
      added.push({ ...tactic, id: `${tactic.id}:${record.id}`, slot: 'Granted by Tactical Excellence' });
    }
    const label = prior > 0 ? 'Tactical Excellence (+1 prepared tactic #2)' : 'Tactical Excellence (+1 prepared tactic)';
    const specials = pc.specials.includes(label) ? pc.specials : [...pc.specials, label];
    return { ...pc, feats: [...pc.feats, ...added], specials };
  }

  if (feat.sourceId === WAYFINDER_RESONANCE_TINKERER_ID) {
    const parts = extra.split('|').map((s) => s.trim());
    if (parts.length !== 2) return undefined;
    const [tradition, cantripName] = parts;
    if (!TRADITIONS.includes(tradition as SpellTradition)) return undefined;
    const src = lookupCompendiumSpell(cantripName);
    if (!src?.sourceId || src.r !== 0 || src.fo || !src.tr.includes(tradition as SpellTradition) || isDniCompendiumSpell(src)) {
      return undefined;
    }
    const spell = resolveSpellEntry(src.n, 0, tradition as SpellTradition, pc.level, false, true);
    if (spell.publishedSpellSourceId !== src.sourceId || spell.ruleStatus === 'custom' || !spell.isInnate || !spell.isCantrip) {
      return undefined;
    }
    const maxRank = verifiedMaxCasterRank(pc);
    if (maxRank === undefined) return undefined;
    const rank = Math.max(maxRank, pc.level >= 12 ? 4 : 2) as ProficiencyRank;
    const caster: SpellcasterProfile = {
      name: 'Wayfinder Resonance Tinkerer (Innate)',
      castingSource: 'innate',
      castingType: 'innate',
      tradition: tradition as SpellTradition,
      ability: 'cha',
      proficiencyRank: rank,
      attackBonus: 0,
      spellDC: 0,
      slotsMax: {},
      slotsUsed: {},
      spells: [spell],
    };
    const label = `Wayfinder Cantrip: ${src.n} (${tradition})`;
    const specials = pc.specials.includes(label) ? pc.specials : [...pc.specials, label];
    return { ...pc, spellcasters: syncVerifiedCasters(pc, rank, caster), specials };
  }

  if (feat.sourceId === VENTURE_GOSSIP_ID) {
    const added = [`Venture-Gossip: ${extra}`, 'Tell Me More'].filter((s) => !pc.specials.includes(s));
    return { ...pc, specials: [...pc.specials, ...added] };
  }

  if (feat.sourceId === BASIC_SUMMONER_SPELLCASTING_ID) {
    if (!TRADITIONS.includes(extra as SpellTradition)) return undefined;
    const maxRank = verifiedMaxCasterRank(pc);
    if (maxRank === undefined) return undefined;
    const trad = extra as SpellTradition;
    const caster: SpellcasterProfile = {
      name: `Summoner Dedication (${trad[0].toUpperCase()}${trad.slice(1)})`,
      castingSource: 'archetype',
      archetypeDedicationSourceId: SUMMONER_DEDICATION_ID,
      tradition: trad,
      castingType: 'spontaneous',
      ability: 'cha',
      proficiencyRank: maxRank,
      attackBonus: 0,
      spellDC: 0,
      slotsMax: { 1: 1 },
      slotsUsed: {},
      spells: [],
    };
    return { ...pc, spellcasters: syncVerifiedCasters(pc, maxRank, caster) };
  }

  return undefined;
}
