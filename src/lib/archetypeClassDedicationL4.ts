import type { CharacterSheet, ImportedFeat } from '../types/pf2e';
import { isDniCompendiumFeat, isDniCompendiumSpell } from './compendium/contentDni';
import { lookupCompendiumSpell, normalizeRulesName, type CompendiumFeat } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';
import { nativeEidolonPreset } from './companionPresets';

export const KINETICIST_DED_ID = 'feats:CbfszeYw3cf99kdv';
export const BASE_KINESIS_ID = 'feats:JX9RKSlI9jSqkXa0';
export const SUMMONER_DED_ID = 'feats:SwzPqEsLzZpNufvm';
export const INITIAL_EIDOLON_ABILITY_ID = 'feats:FWQSyjjYg8h0KpHq';
export const HALLOWED_NECROMANCER_DED_ID = 'feats:63L2iSAxkHyq6qEt';
export const SACRED_SPELLS_ID = 'feats:bJbWM6zcOeDvCOiZ';
export const SENESCHAL_WITCH_DED_ID = 'feats:HIu1miRRGvGvHevN';
export const SENESCHAL_SPELL_ID = 'feats:b91gmCBK63u52VSj';

export const SACRED_SPELL_NAMES = [
  'Void Warp',
  'Death Ward',
  'Vitality Lash',
  'Infuse Vitality',
  'Holy Cascade',
  'Magic Stone',
  'Sunburst',
] as const;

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

/** Archetype Base Kinesis scaling (kineticist level = half character level, rounded down).
 * Level (+4): +15 ft range and +1 Bulk (e.g., L10 character -> eff L5 -> 45 ft, 1 Bulk). */
export function archetypeBaseKinesisProfile(characterLevel: number): { effectiveLevel: number; rangeFt: number; maxBulk: string } {
  const effectiveLevel = Math.max(1, Math.floor(characterLevel / 2));
  const steps = Math.floor((effectiveLevel - 1) / 4);
  return {
    effectiveLevel,
    rangeFt: 30 + 15 * steps,
    maxBulk: steps === 0 ? 'L' : String(steps),
  };
}

/** Seneschal Spell (1 action, 1/hour): pure frequency check using trusted epoch seconds. */
export function seneschalSpellReady(
  actor: { level: number; feats?: readonly RootFeat[]; daily?: { actionReadyAt?: Record<string, number> } },
  nowSeconds?: number,
): boolean {
  const root = ownsRootRecord(actor.feats ?? [], actor.level, SENESCHAL_WITCH_DED_ID, 2);
  const feat = ownsRootRecord(actor.feats ?? [], actor.level, SENESCHAL_SPELL_ID, 4);
  if (!root || !feat || root.slot === feat.slot || root.level >= feat.level) return false;
  const readyAt = actor.daily?.actionReadyAt?.[SENESCHAL_SPELL_ID];
  if (readyAt === undefined) return true;
  return typeof nowSeconds === 'number' && Number.isSafeInteger(nowSeconds) && nowSeconds >= readyAt;
}

/** Spend Seneschal Spell's 1/hour frequency (3600 seconds when trusted time is provided). */
export function spendSeneschalSpell<T extends { daily?: { actionReadyAt?: Record<string, number> } }>(
  actor: T,
  nowSeconds?: number,
): T {
  const nextReady = typeof nowSeconds === 'number' && Number.isSafeInteger(nowSeconds)
    ? nowSeconds + 3600
    : Number.MAX_SAFE_INTEGER;
  return {
    ...actor,
    daily: {
      ...(actor.daily ?? {}),
      actionReadyAt: { ...(actor.daily?.actionReadyAt ?? {}), [SENESCHAL_SPELL_ID]: nextReady },
    },
  };
}

const DIRECT_IDS = new Set<string>([BASE_KINESIS_ID, INITIAL_EIDOLON_ABILITY_ID, SENESCHAL_SPELL_ID]);

export function reviewedClassDedicationL4Direct(feat: CompendiumFeat): boolean {
  return !isDniCompendiumFeat(feat) && feat.l === 4 && !!feat.sourceId && DIRECT_IDS.has(feat.sourceId);
}

export function applyClassDedicationL4Direct(before: CharacterSheet, after: CharacterSheet, feat: CompendiumFeat): CharacterSheet | undefined {
  if (!reviewedClassDedicationL4Direct(feat)) return after;
  if (before.source !== 'builder' || after.source !== 'builder' || before.level !== after.level || before.level < 4) return;

  if (feat.sourceId === BASE_KINESIS_ID) {
    if (!ownsEarlierRoot(before, after, KINETICIST_DED_ID, feat.sourceId)) return;
    const p = archetypeBaseKinesisProfile(after.level);
    const note = `Base Kinesis (effective kineticist level ${p.effectiveLevel}: ${p.rangeFt} ft, max ${p.maxBulk} Bulk)`;
    const filtered = after.specials.filter((s) => !s.startsWith('Base Kinesis (effective kineticist level '));
    return { ...after, specials: [...filtered, note] };
  }

  if (feat.sourceId === INITIAL_EIDOLON_ABILITY_ID) {
    if (!ownsEarlierRoot(before, after, SUMMONER_DED_ID, feat.sourceId)) return;
    const eidolon = (after.companions ?? []).find((c) => c.kind === 'eidolon');
    if (!eidolon) return;
    const preset = nativeEidolonPreset(eidolon.subtype);
    const ability = preset?.specialAbilities[2] ?? `Initial Eidolon Ability (${eidolon.subtype})`;
    const nextCompanions = (after.companions ?? []).map((c) =>
      c.id === eidolon.id
        ? { ...c, specialAbilities: [...new Set([...(c.specialAbilities ?? []), ability])] }
        : c,
    );
    return { ...after, companions: nextCompanions };
  }

  if (feat.sourceId === SENESCHAL_SPELL_ID) {
    if (!ownsEarlierRoot(before, after, SENESCHAL_WITCH_DED_ID, feat.sourceId)) return;
    const note = 'Seneschal Spell (1 action, 1/hour): cast originating from charge within 30 ft';
    return { ...after, specials: [...new Set([...after.specials, note])] };
  }

  return after;
}

export function reviewedClassDedicationL4Choice(feat: CompendiumFeat): boolean {
  return !isDniCompendiumFeat(feat) && feat.l === 4 && feat.sourceId === SACRED_SPELLS_ID && feat.n === 'Sacred Spells';
}

export function classDedicationL4ChoiceOptions(pc: CharacterSheet, feat: CompendiumFeat): { options: string[]; allowNewLore: boolean } | undefined {
  if (!reviewedClassDedicationL4Choice(feat) || pc.source !== 'builder' || pc.level < 4) return;
  if (pc.feats.some((f) => f.publishedFeatSourceId === feat.sourceId || f.name === feat.n)) return { options: [], allowNewLore: false };
  if (!ownsRootRecord(pc.feats, pc.level, HALLOWED_NECROMANCER_DED_ID, 2)) return { options: [], allowNewLore: false };

  const options: string[] = [];
  const hasPrepared = pc.spellcasters.some((sc) => sc.castingType === 'prepared' && sc.castingSource !== 'focus' && sc.castingSource !== 'innate');
  const hasSpontaneous = pc.spellcasters.some((sc) => sc.castingType === 'spontaneous' && sc.castingSource !== 'focus' && sc.castingSource !== 'innate');
  if (hasPrepared) options.push('Prepared: Refocus swap');
  if (hasSpontaneous) {
    const pool = pc.spellcasters.find((sc) => sc.castingType === 'spontaneous' && sc.castingSource !== 'focus' && sc.castingSource !== 'innate')!;
    const maxRank = Math.ceil(pc.level / 2);
    const eligible = SACRED_SPELL_NAMES.filter((name) => {
      const s = lookupCompendiumSpell(name);
      return !!s?.sourceId && !isDniCompendiumSpell(s) && s.r <= maxRank &&
        !pool.spells.some((sp) => sp.publishedSpellSourceId === s.sourceId || normalizeRulesName(sp.name) === normalizeRulesName(s.n));
    });
    for (let i = 0; i < eligible.length; i++) {
      for (let j = i + 1; j < eligible.length; j++) {
        options.push(`Spontaneous: ${eligible[i]} | ${eligible[j]}`);
      }
    }
  }
  return { options, allowNewLore: false };
}

export function applyClassDedicationL4Choice(
  before: CharacterSheet,
  pc: CharacterSheet,
  feat: CompendiumFeat,
  record: ImportedFeat,
): CharacterSheet | undefined {
  if (!reviewedClassDedicationL4Choice(feat) || !record.extra) return;
  const root = ownsRootRecord(before.feats, before.level, HALLOWED_NECROMANCER_DED_ID, 2);
  if (!root || root.slot === record.slot || root.level >= record.level) return;

  const listNote = `Sacred Spells: ${SACRED_SPELL_NAMES.join(', ')}`;
  if (record.extra === 'Prepared: Refocus swap') {
    const hasPrepared = before.spellcasters.some((sc) => sc.castingType === 'prepared' && sc.castingSource !== 'focus' && sc.castingSource !== 'innate');
    if (!hasPrepared) return;
    return {
      ...pc,
      specials: [...new Set([...pc.specials, `${listNote} (Refocus swap)`])],
    };
  }

  const m = /^Spontaneous: (.+) \| (.+)$/.exec(record.extra);
  if (!m) return;
  const chosenNames = [m[1], m[2]];
  if (chosenNames[0] === chosenNames[1]) return;
  const poolIndex = pc.spellcasters.findIndex((sc) => sc.castingType === 'spontaneous' && sc.castingSource !== 'focus' && sc.castingSource !== 'innate');
  if (poolIndex < 0) return;
  const pool = pc.spellcasters[poolIndex];
  const maxRank = Math.ceil(pc.level / 2);
  const addedEntries = chosenNames.flatMap((name) => {
    const src = lookupCompendiumSpell(name);
    if (!src?.sourceId || isDniCompendiumSpell(src) || src.r > maxRank) return [];
    const lookupTradition = pool.tradition !== 'innate' && src.tr.includes(pool.tradition)
      ? pool.tradition
      : (src.tr[0] as 'arcane' | 'divine' | 'occult' | 'primal' | undefined) ?? 'divine';
    const resolved = resolveSpellEntry(src.n, src.r, lookupTradition, pc.level, false);
    if (resolved.publishedSpellSourceId !== src.sourceId || resolved.ruleStatus === 'custom') return [];
    if (pool.spells.some((s) => s.publishedSpellSourceId === resolved.publishedSpellSourceId || normalizeRulesName(s.name) === normalizeRulesName(resolved.name))) return [];
    return [{ ...resolved, tradition: pool.tradition === 'innate' ? lookupTradition : pool.tradition }];
  });
  if (addedEntries.length !== 2) return;

  const nextCasters = pc.spellcasters.map((sc, i) =>
    i === poolIndex ? { ...sc, spells: [...sc.spells, ...addedEntries] } : sc,
  );
  return {
    ...pc,
    spellcasters: nextCasters,
    specials: [...new Set([...pc.specials, `${listNote} (Signature: ${chosenNames.join(', ')})`])],
  };
}
