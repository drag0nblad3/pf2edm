import type { CharacterSheet, ImportedFeat, SpellEntry } from '../types/pf2e';
import { isDniFeat, isDniSpell, dmInterpretedEntry } from './compendium/contentDni';
import { checkFeatEligibility, contextFromCharacter, featKind, canonicalFeatName } from './compendium/featFiltering';
import { classifyImportedFeat } from './compendium/characterRules';
import { resolveSpellEntry } from './compendium/spellRules';
import { listCompendiumFeats, listCompendiumSpells, lookupCompendiumFeat, normalizeRulesName } from './pf2eRulesCompendium';
import { withFeatTotals } from './characterStatistics';

/** One Do Not Implement selection on a saved character sheet. The player must
 * rechoose or set it aside before the next expedition launches (AGENTS.md "Content
 * suitability gate"). Nothing is removed until the player picks. */
export type DniSelection =
  | { kind: 'feat'; key: string; name: string; level: number; category: ImportedFeat['category']; featIndex: number }
  | { kind: 'spell'; key: string; name: string; rank: number; tradition: SpellEntry['tradition']; casterIndex: number; spellIndex: number; isCantrip: boolean }
  | { kind: 'focus'; key: string; name: string; rank: number; focusIndex: number };

export interface DniReplacementRecord {
  kind: DniSelection['kind'];
  from: string;
  /** Absent when the player set aside the unavailable selection. */
  to?: string;
  recordedAt: string;
}

const pinned = (id: string | undefined) => (id && /^(feats|actions|spells):/.test(id) ? id : undefined);

export function characterDniSelections(pc: CharacterSheet,dmInterpreted=false): DniSelection[] {
  const out: DniSelection[] = [];
  (pc.feats ?? []).forEach((f, featIndex) => {
    const approved=dmInterpreted&&dmInterpretedEntry(f.publishedFeatSourceId,f.name),row=approved&&lookupCompendiumFeat(f.name);
    if (isDniFeat(f.name, f.publishedFeatSourceId, pinned(f.id))&&!(row&&row.sourceId===f.publishedFeatSourceId&&row.l<=f.level&&f.level<=pc.level))
      out.push({ kind: 'feat', key: 'feat:' + featIndex + ':' + f.name, name: f.name, level: f.level, category: f.category, featIndex });
  });
  (pc.spellcasters ?? []).forEach((sc, casterIndex) => sc.spells.forEach((s, spellIndex) => {
    if (s.isFocus || !isDniSpell(s.name, s.publishedSpellSourceId)||dmInterpreted&&dmInterpretedEntry(s.publishedSpellSourceId,s.name)) return;
    const isCantrip = !!s.isCantrip || s.rank === 0;
    out.push({ kind: 'spell', key: 'spell:' + casterIndex + ':' + spellIndex + ':' + s.name, name: s.name, rank: isCantrip ? 0 : s.rank,
      tradition: sc.tradition === 'innate' ? s.tradition : sc.tradition, casterIndex, spellIndex, isCantrip });
  }));
  (pc.focusSpells ?? []).forEach((s, focusIndex) => {
    if (isDniSpell(s.name, s.publishedSpellSourceId))
      out.push({ kind: 'focus', key: 'focus:' + focusIndex + ':' + s.name, name: s.name, rank: s.rank, focusIndex });
  });
  return out;
}

/** Launch gate message, or undefined when every deployed sheet is suitable. */
export function partyDniIssue(party: readonly CharacterSheet[],dmInterpreted=false): string | undefined {
  const pending = party.flatMap((pc) => {
    const picks = characterDniSelections(pc,dmInterpreted);
    return picks.length ? [pc.name + ' (' + picks.map((p) => p.name).join(', ') + ')'] : [];
  });
  return pending.length
    ? 'Set aside or rechoose options that are not implemented in this game before adventuring. Open the Roster: ' + pending.join('; ') + '.'
    : undefined;
}

const featTraitFor = (pc: CharacterSheet, sel: Extract<DniSelection, { kind: 'feat' }>) => {
  const hit = lookupCompendiumFeat(sel.name);
  if (hit) return { kind: featKind(hit), classTrait: featKind(hit) === 'class' ? hit.t.find((t) => t === pc.className.trim().toLowerCase()) ?? hit.t[0] : undefined, ancestryTraits: hit.c === 'ancestry' ? hit.t.filter((t) => t !== 'ancestry') : [] };
  // Granted actions (e.g. Pointed Question) have no feat row: fall back to the slot category.
  const kind = sel.category === 'Ancestry' ? 'ancestry' : sel.category === 'Skill' ? 'skill' : sel.category === 'General' ? 'general' : sel.category === 'Archetype' ? 'archetype' : 'class';
  return { kind, classTrait: kind === 'class' ? pc.className.trim().toLowerCase() : undefined, ancestryTraits: [pc.ancestry.trim().toLowerCase()] };
};

/** Suitable replacements of the same kind and no higher level or rank. The
 * DNI pick itself is ignored for prerequisites; DNI rows never appear because
 * the compendium pools exclude them. */
export function dniReplacementOptions(pc: CharacterSheet, sel: DniSelection): string[] {
  if (sel.kind === 'feat') {
    const without = { ...pc, feats: pc.feats.filter((_, i) => i !== sel.featIndex) };
    const ctx = contextFromCharacter(without);
    const owned = new Set(without.feats.map((f) => canonicalFeatName(f.name)));
    const want = featTraitFor(pc, sel);
    return listCompendiumFeats((f) => {
      if (f.l > sel.level || f.ra || f.rm !== 1 || owned.has(canonicalFeatName(f.n))) return false;
      const kind = featKind(f);
      if (want.kind === 'class' ? kind !== 'class' || !f.t.includes(want.classTrait ?? '') :
        want.kind === 'ancestry' ? kind !== 'ancestry' || !want.ancestryTraits.some((t) => f.t.includes(t)) :
        want.kind === 'general' ? kind !== 'general' && !(kind === 'skill' && f.t.includes('general')) : kind !== want.kind) return false;
      return checkFeatEligibility(f, ctx, { slotLevel: sel.level }).status === 'ok';
    }).map((f) => f.n).sort((a, b) => a.localeCompare(b));
  }
  if (sel.kind === 'focus') return [];
  const caster = pc.spellcasters[sel.casterIndex];
  const known = new Set(caster.spells.map((s) => normalizeRulesName(s.name)));
  return listCompendiumSpells((s) => !s.fo && !s.t.includes('ritual') && (!s.ra || s.ra === 'common') && s.tr.includes(sel.tradition) &&
    (sel.isCantrip ? s.r === 0 || s.t.includes('cantrip') : s.r === sel.rank && !s.t.includes('cantrip')) && !known.has(normalizeRulesName(s.n)))
    .map((s) => s.n).sort((a, b) => a.localeCompare(b));
}

/** Apply one explicit player choice. Returns undefined when the choice is no
 * longer offered. The original pick is kept in dniReplacements. */
export function applyDniReplacement(pc: CharacterSheet, sel: DniSelection, replacement: string | undefined, recordedAt: string): CharacterSheet | undefined {
  const current = characterDniSelections(pc).find((s) => s.key === sel.key);
  if (!current) return undefined;
  const options = dniReplacementOptions(pc, current);
  const record = (to?: string): DniReplacementRecord[] => [...(pc.dniReplacements ?? []), { kind: current.kind, from: current.name, ...(to ? { to } : {}), recordedAt }];
  if (current.kind === 'focus') {
    // No generic focus replacement exists; the player explicitly sets it aside.
    if (replacement !== undefined || options.length) return undefined;
    const focusSpells = pc.focusSpells.filter((_, i) => i !== current.focusIndex);
    return { ...pc, focusSpells, ...(focusSpells.length ? {} : { focusPointsMax: 0, focusPointsCurrent: 0 }), dniReplacements: record() };
  }
  if (replacement !== undefined && !options.includes(replacement)) return undefined;
  if (current.kind === 'feat') {
    const old = pc.feats[current.featIndex];
    const fresh = replacement === undefined ? undefined : classifyImportedFeat(replacement, old.category, old.level);
    const feat: ImportedFeat | undefined = fresh && { ...fresh, ...(old.slot ? { slot: old.slot } : {}), ...(old.isFreeArchetype ? { isFreeArchetype: true } : {}) };
    const next = { ...pc, feats: pc.feats.flatMap((f, i) => i !== current.featIndex ? [f] : feat ? [feat] : []), dniReplacements: record(replacement) };
    return withFeatTotals(pc, next);
  }
  const caster = pc.spellcasters[current.casterIndex];
  const old = caster.spells[current.spellIndex];
  const spell = replacement === undefined ? undefined : { ...resolveSpellEntry(replacement, current.rank, current.tradition, pc.level, false, !!old.isInnate),
    ...(old.isInnate ? { isInnate: true, ...(old.innateUsesPerDay ? { innateUsesPerDay: old.innateUsesPerDay } : {}) } : {}) };
  const rename = (n: string | null) => (n !== null && normalizeRulesName(n) === normalizeRulesName(old.name) ? spell?.name ?? null : n);
  const preparedSlots = caster.preparedSlots && Object.fromEntries(Object.entries(caster.preparedSlots).map(([rank, slots]) => [rank, slots.map((s) => ({ ...s, spellName: rename(s.spellName) }))]));
  const signatureSpells = caster.signatureSpells?.flatMap(n => { const renamed=rename(n); return renamed===null?[]:[renamed]; });
  const spellcasters = pc.spellcasters.map((sc, i) => (i === current.casterIndex ? {
    ...sc, spells: sc.spells.flatMap((s, j) => j !== current.spellIndex ? [s] : spell ? [spell] : []),
    ...(preparedSlots ? { preparedSlots } : {}), ...(signatureSpells ? { signatureSpells } : {}),
  } : sc));
  return { ...pc, spellcasters, dniReplacements: record(replacement) };
}
