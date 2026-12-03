import { fontChoiceShapeValid } from './rules/integration/fontChoice';
import { curriculumShapeValid, curriculumProgressionValid, curriculumSlot, isCurriculumChoice } from './rules/integration/curriculumResources';
/**
 * Prepared vs spontaneous spellcasting.
 *
 * - Prepared casters (wizard, cleric, druid, witch, magus...) put a specific spell in each
 *   slot during daily preparations. Casting expends that slot; a spell prepared in a higher
 *   slot is heightened to that rank.
 * - Spontaneous casters (sorcerer, bard, oracle, psychic, summoner...) know a repertoire and
 *   spend any free slot of the spell's rank. Signature spells can be cast from any higher
 *   slot as well, heightened.
 * - Cantrips are at will and heighten to half your level; focus spells cost a Focus Point;
 *   innate spells are tracked by the GM.
 */
import type { CharacterSheet, DailyResources, SpellEntry, SpellcasterProfile, PreparedSlot } from '../types/pf2e';
import { lookupCompendiumSpell, lookupStaff, normalizeRulesName, spellFromCompendium } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';
import {materializeSpellRankProfile} from './rules/integration/spellRankProfiles';
import {effectiveSpellRank} from './rules/integration/spellChecks';

export function isPreparedCaster(sc: SpellcasterProfile): boolean {
  return sc.castingType === 'prepared';
}

export function isSpontaneousCaster(sc: SpellcasterProfile): boolean {
  return sc.castingType === 'spontaneous';
}

/**
 * Clerics and druids prepare from every common spell of their tradition, not just a
 * spellbook. Wizards, witches and magi prepare from their spellbook or familiar.
 */
export function preparesFromFullList(sc: SpellcasterProfile, className?: string): boolean {
  if (!isPreparedCaster(sc)) return false;
  const text = `${sc.name} ${className ?? ''}`.toLowerCase();
  if (/wizard|witch|magus|alchemist/.test(sc.name.toLowerCase())) return false;
  return /cleric|druid|animist/.test(text);
}

/** Ranks that have at least one slot, low to high. */
export function slotRanks(sc: SpellcasterProfile): number[] {
  return Object.entries(sc.slotsMax ?? {})
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([r]) => Number(r))
    .filter((r) => r > 0)
    .sort((a, b) => a - b);
}

export function freeSlots(sc: SpellcasterProfile, rank: number): number {
  if (isPreparedCaster(sc) && sc.preparedSlots?.[rank]) {
    return sc.preparedSlots[rank].filter((s) => s.spellName && !s.expended).length;
  }
  return Math.max(0, (sc.slotsMax?.[rank] ?? 0) - (sc.slotsUsed?.[rank] ?? 0));
}

/** Spells in the caster's list (spellbook / repertoire), excluding cantrips and focus spells. */
export function rankedSpells(sc: SpellcasterProfile): SpellEntry[] {
  return sc.spells.filter((s) => !s.isCantrip && !s.isFocus && s.rank > 0);
}

export function cantrips(sc: SpellcasterProfile): SpellEntry[] {
  return sc.spells.filter((s) => s.isCantrip || s.rank === 0);
}

/**
 * Fills in `preparedSlots` for a prepared caster that has none yet (old saves, Pathbuilder
 * builds without a prepared list, builder characters). Keeps existing choices, sizes each
 * rank to slotsMax, and fills empty slots round-robin from spells of that rank, then from
 * lower-rank spells heightened up.
 */
export function ensurePreparedSlots(sc: SpellcasterProfile): SpellcasterProfile {
  if (!isPreparedCaster(sc) || !curriculumShapeValid(sc) || !fontChoiceShapeValid(sc)) return sc;
  const ranks = slotRanks(sc);
  const top = ranks[ranks.length - 1];
  const known = rankedSpells(sc);
  const next: Record<number, PreparedSlot[]> = {};
  let changed = !sc.preparedSlots || Object.keys(sc.preparedSlots).some((r) => !ranks.includes(Number(r)));
  for (const r of ranks) {
    const max = sc.slotsMax[r] ?? 0;
    const font = r === top ? Math.min(max, sc.fontSlots ?? 0) : 0;
    const curriculum = curriculumSlot(sc,r);
    const normalMax = max - font - Number(curriculum);
    const existing = (sc.preparedSlots?.[r] ?? []).filter((s) => !s.font && !s.curriculum);
    const slots: PreparedSlot[] = existing.slice(0, normalMax).map((s) => ({ ...s }));
    if (slots.length !== existing.length) changed = true;
    const atRank = known.filter((s) => s.rank === r);
    const lower = known.filter((s) => s.rank < r).sort((a, b) => b.rank - a.rank);
    const pool = atRank.length ? atRank : lower;
    let i = 0;
    while (slots.length < normalMax) {
      changed = true;
      slots.push({ spellName: pool.length ? pool[i % pool.length].name : null, expended: false });
      i++;
    }
    // Legacy saves only tracked a count of used slots.
    const usedCount = sc.slotsUsed?.[r] ?? 0;
    const expendedNow = slots.filter((s) => s.expended).length;
    if (!sc.preparedSlots && usedCount > expendedNow) {
      let toMark = usedCount - expendedNow;
      for (const s of slots) if (toMark > 0 && !s.expended) {
        s.expended = true;
        toMark--;
      }
    }
    // Divine Font slots always hold the font spell.
    const oldFont = (sc.preparedSlots?.[r] ?? []).filter((s) => s.font);
    const fontName = sc.fontSpell === 'harm' ? 'Harm' : 'Heal';
    for (let f = 0; f < font; f++) {
      const prev = oldFont[f];
      if (!prev || prev.spellName !== fontName) changed = true;
      slots.push({ spellName: fontName, expended: prev?.expended ?? false, font: true });
    }
    if (oldFont.length !== font) changed = true;
    // Count-only legacy saves can have spent more slots than the ordinary pool
    // contains. Carry the remaining expenditure into the restricted slots instead
    // of silently restoring font uses when the prepared list is materialized.
    if (!sc.preparedSlots) {
      let remainingUsed = Math.max(0, usedCount - slots.filter((s) => s.expended).length);
      for (const slot of slots) {
        if (remainingUsed <= 0) break;
        if (slot.font && !slot.expended) {
          slot.expended = true;
          remainingUsed--;
        }
      }
    }
    if (curriculum) {
      const old = sc.preparedSlots![r].find(s=>s.curriculum)!;
      const spellName = isCurriculumChoice(sc,r,old.spellName) ? old.spellName : null;
      if(spellName!==old.spellName) changed=true;
      slots.push({...old,spellName});
    }
    next[r] = slots;
  }
  let preparedCantrips = sc.preparedCantrips;
  if (!preparedCantrips) {
    preparedCantrips = cantrips(sc).slice(0, 5).map((c) => c.name);
    changed = true;
  }
  if (!changed) return sc;
  return { ...sc, preparedSlots: next, preparedCantrips, slotsUsed: usedFromPrepared(next, sc.slotsUsed) };
}

/** Divine Font slots for a cleric of this level (remastered Player Core: 4, 5 at 5th, 6 at 15th). */
export function divineFontCount(level: number): number {
  return level >= 15 ? 6 : level >= 5 ? 5 : 4;
}

/** Standard slots at the highest rank for a full caster (2 at odd levels, when that rank is new). */
function standardTopSlots(level: number): number {
  return level % 2 === 1 && level < 19 ? 2 : 3;
}

/**
 * Applies class rules the stored casters may be missing (older saves, builder characters):
 * Divine Font slots for clerics. Pathbuilder includes font slots in its per-day counts;
 * the builder and older saves don't, so they're added on top.
 */
export function applyClassSpellRules(pc: CharacterSheet): CharacterSheet {
  if (pc.className.toLowerCase() !== 'cleric') return pc;
  const idx = pc.spellcasters.findIndex((sc) => sc.castingType === 'prepared' && sc.tradition === 'divine');
  if (idx < 0 || pc.spellcasters[idx].fontSlots !== undefined) return pc;
  const sc = pc.spellcasters[idx];
  const ranks = slotRanks(sc);
  if (!ranks.length) return pc;
  const top = ranks[ranks.length - 1];
  const have = sc.slotsMax[top] ?? 0;
  const standard = standardTopSlots(pc.level);
  // If the sheet already has extra slots at the top rank (Pathbuilder counts font slots
  // in its per-day numbers), those extras are the font; otherwise add the font on top.
  const included = have > standard;
  const count = included ? have - standard : divineFontCount(pc.level);
  const featNames = [...pc.feats.map((f) => f.name.toLowerCase()), ...pc.specials.map((x) => x.toLowerCase())];
  const fontSpell: 'heal' | 'harm' =
    sc.fontSpell ??
    (featNames.some((n) => n.includes('harmful font') || n.includes('harm font')) || pc.sanctification === 'Unholy'
      ? 'harm'
      : 'heal');
  const updated: SpellcasterProfile = {
    ...sc,
    fontSpell,
    fontSlots: count,
    slotsMax: included ? sc.slotsMax : { ...sc.slotsMax, [top]: have + count },
  };
  return {
    ...pc,
    spellcasters: pc.spellcasters.map((c, i) => (i === idx ? ensurePreparedSlots({ ...updated, preparedSlots: sc.preparedSlots }) : c)),
  };
}

/**
 * Reattach an already identified Font after the native class progression code
 * removes the old extras and computes the next ordinary rank capacities.
 * Level advancement is not daily preparation: preserve already spent Font uses
 * when the pool moves to a new rank. Only handle the established standard pool;
 * unusual imported counts remain with the legacy migration path.
 */
export function advanceKnownDivineFont(previous: SpellcasterProfile, ordinary: SpellcasterProfile, fromLevel: number, toLevel: number): SpellcasterProfile {
  if (!isPreparedCaster(previous) || previous.tradition !== 'divine' ||
      previous.fontSlots !== divineFontCount(fromLevel) ||
      (previous.fontSpell !== 'heal' && previous.fontSpell !== 'harm') ||
      toLevel !== fromLevel + 1) return ordinary;
  const old = ensurePreparedSlots(previous);
  const ranks = slotRanks(ordinary);
  const top = ranks[ranks.length - 1];
  const oldTop = slotRanks(old).slice(-1)[0];
  if (!top || !oldTop || top < oldTop || top > oldTop + 1) return ordinary;
  const oldFont = (old.preparedSlots?.[oldTop] ?? []).filter(s => s.font);
  if (oldFont.length !== previous.fontSlots) return ordinary;
  const count = divineFontCount(toLevel);
  const used = oldFont.filter(s => s.expended).length;
  const preparedSlots: Record<number, PreparedSlot[]> = {};
  for (const rank of ranks) {
    preparedSlots[rank] = (old.preparedSlots?.[rank] ?? []).filter(s => !s.font)
      .slice(0, ordinary.slotsMax[rank]).map(s => ({ ...s }));
  }
  // Normalize ordinary slots first, so adding the restricted pool cannot
  // accidentally turn a new ordinary slot into a Font slot.
  const base = ensurePreparedSlots({ ...ordinary, preparedSlots, fontSlots: undefined, fontAcquisition: undefined });
  const fontName = previous.fontSpell === 'heal' ? 'Heal' : 'Harm';
  const nextSlots = { ...base.preparedSlots, [top]: [...(base.preparedSlots?.[top] ?? []),
    ...Array.from({ length: count }, (_, i): PreparedSlot => ({ spellName: fontName, expended: i < used, font: true }))] };
  return { ...base, fontSpell: previous.fontSpell, fontAcquisition: previous.fontAcquisition, fontSlots: count,
    slotsMax: { ...base.slotsMax, [top]: base.slotsMax[top] + count },
    preparedSlots: nextSlots, slotsUsed: usedFromPrepared(nextSlots) };
}

/** How many cantrips a prepared caster prepares each day (5, +1 per Cantrip Connection). */
export function cantripLimit(pc: Pick<CharacterSheet, 'companions'>): number {
  const fam = (pc.companions ?? []).find((c) => c.kind === 'familiar');
  return 5 + ((fam?.dailyAbilities ?? []).some((a) => /cantrip connection/i.test(a)) ? 1 : 0);
}

function usedFromPrepared(slots: Record<number, PreparedSlot[]>, prev: Record<number, number> = {}) {
  const used: Record<number, number> = { ...prev };
  for (const [r, list] of Object.entries(slots)) used[Number(r)] = list.filter((s) => s.expended).length;
  return used;
}

/** Refresh published cantrip scaling at the current character level. Preserve explicitly imported custom rules. */
function refreshCantrip(spell: SpellEntry, level: number): SpellEntry {
  if(spell.rankProfiles!==undefined)return materializeSpellRankProfile(spell,effectiveSpellRank(spell,level));
  if (spell.ruleStatus === 'custom' || (spell.ruleStatus === 'resolved'&&!lookupCompendiumSpell(spell.name))) return spell;
  const refreshed = resolveSpellEntry(spell.name, 0, spell.tradition, level, Boolean(spell.isFocus), spell.isInnate);
  return { ...refreshed, id: spell.id, isFocus: spell.isFocus, isCantrip: true,innateUsesPerDay:spell.innateUsesPerDay };
}

function refreshPublishedRanked(spell:SpellEntry,level:number):SpellEntry{
  if(spell.rankProfiles!==undefined)return materializeSpellRankProfile(spell,effectiveSpellRank(spell,level));
  if(spell.ruleStatus==='custom'||!lookupCompendiumSpell(spell.name))return spell;
  const refreshed=resolveSpellEntry(spell.name,spell.rank,spell.tradition,level,spell.isFocus,spell.isInnate);
  return {...refreshed,id:spell.id,innateUsesPerDay:spell.innateUsesPerDay};
}

/** Finds a spell by name in the caster's list, or resolves it from the rules compendium. */
export function findOrResolveSpell(sc: SpellcasterProfile, name: string, casterLevel: number): SpellEntry {
  const norm = normalizeRulesName(name);
  const known = sc.spells.find((s) => normalizeRulesName(s.name) === norm);
  if (known) return known.isCantrip || known.rank === 0 ? refreshCantrip(known, casterLevel) : refreshPublishedRanked(known,casterLevel);
  const hit = lookupCompendiumSpell(name);
  const baseRank = hit ? (hit.r === 0 || hit.t.includes('cantrip') ? 0 : hit.r) : 1;
  const tradition = sc.tradition === 'innate' ? 'innate' : sc.tradition;
  return resolveSpellEntry(hit?.n ?? name, baseRank, tradition, casterLevel);
}

/**
 * Returns the spell as cast from a slot of `rank`. Damage, healing and persistent damage
 * are heightened from the compendium's heightening data; other hand-tuned fields stay.
 */
export function heightenSpell(spell: SpellEntry, rank: number): SpellEntry {
  if(spell.rankProfiles!==undefined)return materializeSpellRankProfile(spell,rank);
  if (rank <= spell.rank || spell.isCantrip) return rank === spell.rank ? spell : { ...spell, rank };
  // Hand-authored spell mechanics (e.g. two-action Heal and Force Barrage) must scale through their own resolver.
  if (spell.ruleStatus === 'automated') {
    const scaled = resolveSpellEntry(spell.name, rank, spell.tradition, rank * 2, spell.isFocus, spell.isInnate);
    if (scaled.ruleStatus === 'automated') return { ...spell, ...scaled, id: spell.id, rank };
  }
  const hit = lookupCompendiumSpell(spell.name);
  if (!hit) return { ...spell, rank };
  const h = spellFromCompendium(
    hit,
    {
      id: spell.id,
      name: spell.name,
      rank,
      tradition: spell.tradition,
      isFocus: spell.isFocus,
      isCantrip: spell.isCantrip,
      isInnate: spell.isInnate,
    },
    rank
  );
  return {
    ...spell,
    rank,
    damageFormula: spell.damageFormula ? h.damageFormula ?? spell.damageFormula : spell.damageFormula,
    healFormula: spell.healFormula ? h.healFormula ?? spell.healFormula : spell.healFormula,
    persistentDamage: spell.persistentDamage ? h.persistentDamage ?? spell.persistentDamage : spell.persistentDamage,
    damageComponents: h.damageComponents??spell.damageComponents,
    // Reviewed outcome tables can have rank-specific persistent riders.
    saveOutcomes: spell.ruleStatus==='custom' ? spell.saveOutcomes : h.saveOutcomes??spell.saveOutcomes,
    areaRadiusFt: spell.areaRadiusFt,
  };
}

// ---------------------------------------------------------------------------
// What can be cast right now
// ---------------------------------------------------------------------------

export type CastKind = 'cantrip' | 'prepared' | 'spontaneous' | 'focus' | 'innate' | 'staff';

export interface CastRankChoice {
  rank: number;
  free: number;
}

export interface CastOption {
  key: string;
  kind: CastKind;
  /** Index into the combatant's spellcasters (for DC and attack); -1 for focus spells. */
  casterIndex: number;
  /** The spell at its default cast rank (heightened). */
  spell: SpellEntry;
  /** Slot ranks this option can be cast from, with free slots in each (slot spells only). */
  ranks: CastRankChoice[];
  /** Default slot rank to cast from (slot spells only). */
  defaultRank: number | null;
  /** Free uses left: slots for slot spells, Focus Points for focus spells, Infinity for cantrips. */
  remaining: number;
  /** Total prepared copies (prepared casters). */
  prepared?: number;
  /** The exact prepared resource pool. Undefined is the ordinary legacy pool. */
  preparedPool?: 'ordinary' | 'divine-font' | 'curriculum';
  isSignature?: boolean;
  /** Staff spells: charges this casting costs. */
  staffCost?: number;
  usable: boolean;
}

export interface CasterLike {
  id?: string;
  sourceCharacterId?: string;
  level: number;
  spellcasters?: SpellcasterProfile[];
  focusSpells?: SpellEntry[];
  focusPointsCurrent?: number;
  daily?: DailyResources;
}

export function buildCastOptions(pc: CasterLike): CastOption[] {
  const out: CastOption[] = [];
  (pc.spellcasters ?? []).forEach((rawSc, ci) => {
    const owner=pc.sourceCharacterId??pc.id;
    if (!curriculumShapeValid(rawSc) || !fontChoiceShapeValid(rawSc) ||
        (rawSc.curriculum && (rawSc.curriculum.ownerId!==owner || !curriculumProgressionValid(rawSc,pc.level))) ||
        (rawSc.fontAcquisition && rawSc.fontAcquisition.ownerId!==owner)) return;
    const seenCantrips = new Set<string>();
    const sc = ensurePreparedSlots(rawSc);
    const castableCantrips =
      isPreparedCaster(sc) && sc.preparedCantrips
        ? [...sc.preparedCantrips, ...(sc.curriculum?.cantripName && isCurriculumChoice(sc,0,sc.curriculum.cantripName) ? [sc.curriculum.cantripName] : [])].map((n) => findOrResolveSpell(sc, n, pc.level))
        : cantrips(sc);
    for (const sp of castableCantrips) {
      const k = normalizeRulesName(sp.name);
      if (seenCantrips.has(k)) continue;
      seenCantrips.add(k);
      out.push({
        key: `c${ci}-${sp.id}`,
        kind: 'cantrip',
        casterIndex: ci,
        spell: refreshCantrip(sp, pc.level),
        ranks: [],
        defaultRank: null,
        remaining: Infinity,
        usable: true,
      });
    }

    if (sc.castingType === 'innate') {
      for (const entry of rankedSpells(sc)) {
        const sp=refreshPublishedRanked(entry,pc.level);
        const key=`i${ci}-${sp.id}`;
        const remaining=sp.innateUsesPerDay===undefined?Infinity:Math.max(0,sp.innateUsesPerDay-(pc.daily?.innateUsed?.[key]??0));
        out.push({ key, kind: 'innate', casterIndex: ci, spell: sp, ranks: [], defaultRank: null, remaining, usable:remaining>0 });
      }
      return;
    }

    if (isPreparedCaster(sc)) {
      // One row per (spell, slot rank), counting prepared copies and how many are left.
      const groups = new Map<string, { name: string; rank: number; total: number; free: number; pool: 'ordinary' | 'divine-font' | 'curriculum' }>();
      for (const r of slotRanks(sc)) {
        for (const slot of sc.preparedSlots?.[r] ?? []) {
          if (!slot.spellName) continue;
          if(slot.curriculum&&!isCurriculumChoice(sc,r,slot.spellName))continue;
          const pool = slot.curriculum ? 'curriculum' : slot.font ? 'divine-font' : 'ordinary';
          const k = `${normalizeRulesName(slot.spellName)}@${r}@${pool}`;
          const g = groups.get(k) ?? { name: slot.spellName, rank: r, total: 0, free: 0, pool };
          g.total++;
          if (!slot.expended) g.free++;
          groups.set(k, g);
        }
      }
      for (const g of groups.values()) {
        const base = findOrResolveSpell(sc, g.name, pc.level);
        out.push({
          key: `p${ci}-${normalizeRulesName(g.name)}-${g.rank}${g.pool === 'divine-font' ? '-font' : g.pool === 'curriculum' ? '-curriculum' : ''}`,
          kind: 'prepared',
          casterIndex: ci,
          spell: heightenSpell(base, g.rank),
          ranks: [{ rank: g.rank, free: g.free }],
          defaultRank: g.rank,
          remaining: g.free,
          prepared: g.total,
          preparedPool: g.pool,
          usable: g.free > 0,
        });
      }
      return;
    }

    // Spontaneous
    const signatures = new Set((sc.signatureSpells ?? []).map(normalizeRulesName));
    const allRanks = slotRanks(sc);
    for (const sp of rankedSpells(sc)) {
      const isSig = signatures.has(normalizeRulesName(sp.name));
      const ranks = allRanks
        .filter((r) => (isSig ? r >= sp.rank : r === sp.rank))
        .map((r) => ({ rank: r, free: freeSlots(sc, r) }));
      const firstFree = ranks.find((r) => r.free > 0);
      const defaultRank = firstFree?.rank ?? ranks[0]?.rank ?? sp.rank;
      const remaining = ranks.reduce((n, r) => n + r.free, 0);
      out.push({
        key: `s${ci}-${sp.id}`,
        kind: 'spontaneous',
        casterIndex: ci,
        spell: heightenSpell(refreshPublishedRanked(sp,pc.level), defaultRank),
        ranks,
        defaultRank,
        remaining,
        isSignature: isSig,
        usable: remaining > 0,
      });
    }
  });

  // Spells from today's prepared staff: spend charges equal to the spell's rank.
  const staffState = pc.daily?.staff;
  const staff = staffState ? lookupStaff(staffState.name) : undefined;
  if (staff && staffState) {
    const casters = pc.spellcasters ?? [];
    let best = -1;
    casters.forEach((sc, i) => {
      if (sc.castingType !== 'innate' && (best < 0 || sc.spellDC > casters[best].spellDC)) best = i;
    });
    const sc = best >= 0 ? casters[best] : undefined;
    for (const entry of staff.sp) {
      const base = sc
        ? findOrResolveSpell({ ...sc, spells: [] }, entry.n, pc.level)
        : resolveSpellEntry(entry.n, entry.r, 'arcane', pc.level);
      const isCantrip = entry.r === 0;
      const spell = isCantrip ? base : heightenSpell(base, entry.r);
      const cost = isCantrip ? 0 : entry.r;
      out.push({
        key: `st-${normalizeRulesName(entry.n)}-${entry.r}`,
        kind: 'staff',
        casterIndex: best,
        spell: { ...spell, id: `${spell.id}-staff-${entry.r}` },
        ranks: [],
        defaultRank: isCantrip ? null : entry.r,
        remaining: isCantrip ? Infinity : Math.floor(staffState.charges / cost),
        staffCost: cost,
        usable: staffState.charges >= cost,
      });
    }
  }

  const fp = pc.focusPointsCurrent ?? 0;
  const focusRank = Math.max(1, Math.ceil(pc.level / 2));
  for (const sp of pc.focusSpells ?? []) {
    const isFocusCantrip = Boolean(sp.isCantrip||lookupCompendiumSpell(sp.name)?.t.includes('cantrip'));
    out.push({
      key: `f-${sp.id}`,
      kind: isFocusCantrip ? 'cantrip' : 'focus',
      casterIndex: -1,
      spell: isFocusCantrip ? refreshCantrip({...sp,isFocus:true,isCantrip:true,rank:0}, pc.level) : heightenSpell(refreshPublishedRanked(sp,pc.level), Math.max(sp.rank, focusRank)),
      ranks: [],
      defaultRank: null,
      remaining: isFocusCantrip ? Infinity : fp,
      usable: isFocusCantrip || fp > 0,
    });
  }
  return out;
}

/** Spends the slot for casting `option` at `rank`. Returns the caster list unchanged if nothing applies. */
export function expendSlot(spellcasters: SpellcasterProfile[], option: CastOption, rank: number): SpellcasterProfile[] {
  if (option.kind !== 'prepared' && option.kind !== 'spontaneous') return spellcasters;
  return spellcasters.map((raw, i) => {
    if (i !== option.casterIndex || !curriculumShapeValid(raw) || !fontChoiceShapeValid(raw)) return raw;
    const sc = ensurePreparedSlots(raw);
    if (option.kind === 'prepared' && sc.preparedSlots) {
      const list = (sc.preparedSlots[rank] ?? []).map((s) => ({ ...s }));
      const target = list.find(
        (s) => !s.expended && Boolean(s.font) === (option.preparedPool === 'divine-font') && Boolean(s.curriculum) === (option.preparedPool === 'curriculum') && (!s.curriculum || isCurriculumChoice(sc,rank,s.spellName)) && s.spellName && normalizeRulesName(s.spellName) === normalizeRulesName(option.spell.name)
      );
      if (!target) return raw;
      target.expended = true;
      const preparedSlots = { ...sc.preparedSlots, [rank]: list };
      return { ...sc, preparedSlots, slotsUsed: usedFromPrepared(preparedSlots, sc.slotsUsed) };
    }
    const used = sc.slotsUsed?.[rank] ?? 0;
    if (used >= (sc.slotsMax?.[rank] ?? 0)) return sc;
    return { ...sc, slotsUsed: { ...sc.slotsUsed, [rank]: used + 1 } };
  });
}

/** Daily preparations: every slot comes back. Prepared choices stay until changed. */
export function refreshSlots(sc: SpellcasterProfile): SpellcasterProfile {
  const slotsUsed: Record<number, number> = {};
  for (const r of Object.keys(sc.slotsMax ?? {})) slotsUsed[Number(r)] = 0;
  const preparedSlots = sc.preparedSlots
    ? Object.fromEntries(Object.entries(sc.preparedSlots).map(([r, list]) => [r, list.map((s) => ({ ...s, expended: false }))]))
    : undefined;
  return { ...sc, slotsUsed, ...(preparedSlots ? { preparedSlots } : {}) };
}

export interface SlotSummary {
  rank: number;
  max: number;
  free: number;
}

export function slotSummary(sc: SpellcasterProfile): SlotSummary[] {
  const s = ensurePreparedSlots(sc);
  return slotRanks(s).map((r) => ({ rank: r, max: s.slotsMax[r] ?? 0, free: freeSlots(s, r) }));
}

/** True when any slot or Focus Point has been spent since the last daily preparations. */
export function hasSpentResources(sc: SpellcasterProfile): boolean {
  return slotSummary(sc).some((s) => s.free < s.max);
}
