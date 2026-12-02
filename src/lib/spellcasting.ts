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
 *   ranked innate spells track per-spell daily uses.
 */
import type { CharacterSheet, DailyResources, SpellEntry, SpellcasterProfile, PreparedSlot } from '../types/pf2e';
import { lookupCompendiumSpell, lookupStaff, normalizeRulesName, spellFromCompendium } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';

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
export function isCantripEntry(s: SpellEntry): boolean {
  return Boolean(s.isCantrip || s.rank === 0 || lookupCompendiumSpell(s.name)?.t.includes('cantrip'));
}

export function rankedSpells(sc: SpellcasterProfile): SpellEntry[] {
  return sc.spells.filter((s) => !isCantripEntry(s) && !s.isFocus && !lookupCompendiumSpell(s.name)?.fo && s.rank > 0);
}

export function cantrips(sc: SpellcasterProfile): SpellEntry[] {
  return sc.spells.filter((s) => isCantripEntry(s) && !s.isFocus && !lookupCompendiumSpell(s.name)?.fo);
}

/**
 * Fills in `preparedSlots` for a prepared caster that has none yet (old saves, Pathbuilder
 * builds without a prepared list, builder characters). Keeps existing choices, sizes each
 * rank to slotsMax, and fills empty slots round-robin from spells of that rank, then from
 * lower-rank spells heightened up.
 */
export function ensurePreparedSlots(sc: SpellcasterProfile): SpellcasterProfile {
  if (!isPreparedCaster(sc)) return sc;
  const ranks = slotRanks(sc);
  const top = ranks[ranks.length - 1];
  const known = rankedSpells(sc);
  const next: Record<number, PreparedSlot[]> = {};
  let changed = !sc.preparedSlots;
  for (const r of ranks) {
    const max = sc.slotsMax[r] ?? 0;
    const font = r === top ? Math.min(max, sc.fontSlots ?? 0) : 0;
    const normalMax = max - font;
    const existing = (sc.preparedSlots?.[r] ?? []).filter((s) => !s.font);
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

/** Finds a spell by name in the caster's list, or resolves it from the rules compendium. */
export function findOrResolveSpell(sc: SpellcasterProfile, name: string, casterLevel: number): SpellEntry {
  const norm = normalizeRulesName(name);
  const known = sc.spells.find((s) => normalizeRulesName(s.name) === norm);
  if (known) return refreshKnownSpell(known, casterLevel);
  const hit = lookupCompendiumSpell(name);
  const baseRank = hit ? (hit.r === 0 || hit.t.includes('cantrip') ? 0 : hit.r) : 1;
  const tradition = sc.tradition === 'innate' ? 'innate' : sc.tradition;
  return resolveSpellEntry(hit?.n ?? name, baseRank, tradition, casterLevel);
}

/**
 * Returns the spell as cast from a slot of `rank`. Damage, healing and persistent damage
 * are heightened from the compendium's heightening data; other hand-tuned fields stay.
 */
export function refreshKnownSpell(spell: SpellEntry, level: number): SpellEntry {
  if (!lookupCompendiumSpell(spell.name)) return spell;
  return { ...resolveSpellEntry(spell.name, spell.isCantrip ? 0 : spell.rank, spell.tradition, level, spell.isFocus, spell.isInnate), id: spell.id };
}

export function heightenSpell(spell: SpellEntry, rank: number): SpellEntry {
  if (isCantripEntry(spell)) return spell;
  const minimum = lookupCompendiumSpell(spell.name)?.r ?? spell.rank;
  if (rank < minimum) return spell;
  if (lookupCompendiumSpell(spell.name)) return { ...resolveSpellEntry(spell.name, rank, spell.tradition, rank * 2 - 1, spell.isFocus, spell.isInnate), id: spell.id };
  if (rank === spell.rank) return spell;
  if (spell.ruleStatus === 'automated') return { ...resolveSpellEntry(spell.name, rank, spell.tradition, rank * 2 - 1, spell.isFocus, spell.isInnate), id: spell.id };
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
    damageComponents: h.damageComponents ?? spell.damageComponents,
    saveDamage: h.saveDamage ?? spell.saveDamage,
    healFormula: spell.healFormula ? h.healFormula ?? spell.healFormula : spell.healFormula,
    persistentDamage: spell.persistentDamage ? h.persistentDamage ?? spell.persistentDamage : spell.persistentDamage,
    areaRadiusFt: h.areaRadiusFt ?? spell.areaRadiusFt,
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
  isSignature?: boolean;
  /** Staff spells: charges this casting costs. */
  staffCost?: number;
  usable: boolean;
}

export interface CasterLike {
  level: number;
  spellcasters?: SpellcasterProfile[];
  focusSpells?: SpellEntry[];
  focusPointsCurrent?: number;
  daily?: DailyResources;
}

/** A side is not a creature type. Explicit physiology takes priority over traits. */
export function healingPhysiology(target: { healingPhysiology?: 'living' | 'void-healing' | 'construct'; traits?: string[] }): 'living' | 'void-healing' | 'construct' {
  if (target.healingPhysiology) return target.healingPhysiology;
  const traits = (target.traits ?? []).map(t => t.toLowerCase());
  if (traits.some(t => ['undead', 'void healing', 'negative healing', 'void-healing', 'negative-healing'].includes(t))) return 'void-healing';
  return traits.includes('construct') ? 'construct' : 'living';
}

export function energySpellEffect(name: 'heal' | 'harm', target: Parameters<typeof healingPhysiology>[0]): 'heal' | 'damage' | 'none' {
  const type = healingPhysiology(target);
  if (type === 'construct') return 'none';
  return (name === 'heal') === (type === 'living') ? 'heal' : 'damage';
}

/** Willingness is approximated by friendly allegiance for single-target healing. */
export function canTargetEnergySpell(name: 'heal' | 'harm', casterSide: string, target: Parameters<typeof healingPhysiology>[0] & { side: string; defeated?: boolean }): boolean {
  const effect = energySpellEffect(name, target);
  return !target.defeated && (effect === 'damage' || (effect === 'heal' && (target.side === casterSide || casterSide === 'pc' && target.side === 'ally')));
}

export function canTargetLifeCantrip(name: string, target: Parameters<typeof healingPhysiology>[0]): boolean {
  const norm = name.toLowerCase();
  if (['void warp', 'chill touch'].includes(norm)) return healingPhysiology(target) === 'living';
  if (['vitality lash', 'disrupt undead'].includes(norm)) return healingPhysiology(target) === 'void-healing';
  return true;
}

export function energySpellHealing(base: number, rank: number, cost: 1 | 2 | 3): number {
  return base + (cost === 2 ? 8 * rank : 0);
}

/** Resolve the selected casting activity before targeting, previewing or spending. */
export function spellForActions(spell: SpellEntry, cost: 1 | 2 | 3): SpellEntry {
  const name=spell.name.toLowerCase();
  if (name==='gravitational pull') {
    const distance=cost===2?20:10;
    return {...spell,targetType:cost===3?'multiEnemy':'singleEnemy',maxTargets:cost===3?5:1,rangeFt:30,
      traits:[...new Set([...(spell.traits ?? []),...(cost>1?['concentrate']:[])])],
      savePullFt:{failure:distance,criticalFailure:distance},saveEffects:{criticalFailure:[{name:'Prone'}]}};
  }
  if (name==='kinetic ram') {
    return {...spell,targetType:cost===3?'emanation':'singleEnemy',rangeFt:cost===1?15:cost===2?30:5,areaRadiusFt:cost===3?5:undefined,
      savePushFt:{failure:cost===2?20:10,criticalFailure:20},
      ...(cost===2?{damageFormula:'1d6',damageType:'bludgeoning',saveDamage:{criticalSuccess:0,success:0,failure:0,criticalFailure:1},saveEffects:{criticalFailure:[{name:'Prone'}]}}:{})};
  }
  if (name==='concordant choir') {
    const traits=[...new Set([...(spell.traits ?? []),...(cost>1?['manipulate']:[])])];
    return {...spell, traits, targetType:cost===1?'singleEnemy':cost===2?'aoeBurst':'emanation',
      rangeFt:30, areaRadiusFt:cost===1?undefined:cost===2?10:30, damageFormula:`${spell.rank*(cost===1?1:2)}d4`};
  }
  if (name==='disorienting flash') {
    const effects:import('../types/pf2e').ConditionInstance[]=[{name:'Dazzled',durationRounds:2,expiresAt:'end'},...(cost===3?[{name:'Deafened' as const,durationRounds:2,expiresAt:'end' as const}]:[])];
    return {...spell, targetType:'aoeBurst',rangeFt:60,areaRadiusFt:cost===1?5:cost===2?10:20,singleSquareArea:cost===1,
      damageFormula:`${Math.max(1,spell.rank-(cost===1?1:0))}d10`,saveEffects:{failure:effects,criticalFailure:effects}};
  }
  return spell;
}
export function spellActionChoices(spell: SpellEntry): Array<1 | 2 | 3> {
  return typeof spell.actions === 'number' ? [spell.actions] : spell.actions === 'variable' ? spell.actionChoices ?? [] : [];
}

export function innateSpellKey(spell: Pick<SpellEntry,'name'|'rank'>): string {
  return `${normalizeRulesName(spell.name)}@${spell.rank}`;
}
export function innateRemaining(sc: SpellcasterProfile, spell: SpellEntry): number {
  if (spell.isCantrip || spell.rank===0) return Infinity;
  const key=innateSpellKey(spell);
  const limit=sc.innateLimits?.[key] ?? Math.max(1,sc.spells.filter(x=>innateSpellKey(x)===key).length);
  return limit==='at-will' ? Infinity : Math.max(0,limit-(sc.innateUsed?.[key] ?? 0));
}
/** Eligibility is independent of remaining slots: spent slots do not reduce spell rank access. */
export function staffCasterIndex(casters: SpellcasterProfile[], name: string, rank: number): number {
  const hit = lookupCompendiumSpell(name);
  let best = -1;
  casters.forEach((sc, i) => {
    if (sc.castingType === 'innate' || sc.tradition === 'innate') return;
    const highest = Math.max(0, ...slotRanks(sc));
    if (rank > highest || (rank === 0 && highest === 0 && cantrips(sc).length === 0)) return;
    if (!hit || hit.fo || rank < hit.r || (rank === 0) !== (hit.r === 0 || hit.t.includes('cantrip'))) return;
    const known = sc.spells.some(s => normalizeRulesName(s.name) === normalizeRulesName(name) && !s.isFocus && !s.isInnate);
    if (!hit.tr.includes(sc.tradition) && !known) return;
    if (best < 0 || sc.spellDC > casters[best].spellDC || (sc.spellDC === casters[best].spellDC && sc.attackBonus > casters[best].attackBonus)) best = i;
  });
  return best;
}
export function validPreparedSpell(spell: SpellEntry, rank: number): boolean {
  const hit = lookupCompendiumSpell(spell.name);
  return rank > 0 && !isCantripEntry(spell) && !spell.isFocus && !spell.isInnate && !hit?.fo && rank >= (hit?.r ?? spell.rank);
}
export function buildCastOptions(pc: CasterLike): CastOption[] {
  const out: CastOption[] = [];
  const seenCantrips = new Set<string>();
  const currentCantrip = (sp: SpellEntry) => lookupCompendiumSpell(sp.name)
    ? { ...resolveSpellEntry(sp.name, 0, sp.tradition, pc.level, sp.isFocus, sp.isInnate), id: sp.id }
    : sp;
  (pc.spellcasters ?? []).forEach((rawSc, ci) => {
    const sc = ensurePreparedSlots(rawSc);
    const castableCantrips =
      isPreparedCaster(sc) && sc.preparedCantrips
        ? sc.preparedCantrips.map((n) => findOrResolveSpell(sc, n, pc.level))
        : cantrips(sc);
    for (const sp of castableCantrips) {
      if (!isCantripEntry(sp) || sp.isFocus || lookupCompendiumSpell(sp.name)?.fo) continue;
      const k = `${ci}:${normalizeRulesName(sp.name)}`;
      if (seenCantrips.has(k)) continue;
      seenCantrips.add(k);
      out.push({
        key: `c${ci}-${sp.id}`,
        kind: 'cantrip',
        casterIndex: ci,
        spell: currentCantrip(sp),
        ranks: [],
        defaultRank: null,
        remaining: Infinity,
        usable: true,
      });
    }

    if (sc.castingType === 'innate') {
      const seen = new Set<string>();
      for (const sp of rankedSpells(sc)) {
        const key = innateSpellKey(sp);
        if (seen.has(key)) continue;
        seen.add(key);
        const remaining = innateRemaining(sc,sp);
        out.push({ key: `i${ci}-${key}`, kind: 'innate', casterIndex: ci, spell: refreshKnownSpell(sp, pc.level), ranks: [], defaultRank: null, remaining, usable: remaining>0 });
      }
      return;
    }

    if (isPreparedCaster(sc)) {
      // One row per (spell, slot rank), counting prepared copies and how many are left.
      const groups = new Map<string, { name: string; rank: number; total: number; free: number }>();
      for (const r of slotRanks(sc)) {
        for (const slot of sc.preparedSlots?.[r] ?? []) {
          if (!slot.spellName) continue;
          const k = `${normalizeRulesName(slot.spellName)}@${r}`;
          const g = groups.get(k) ?? { name: slot.spellName, rank: r, total: 0, free: 0 };
          g.total++;
          if (!slot.expended) g.free++;
          groups.set(k, g);
        }
      }
      for (const g of groups.values()) {
        const base = findOrResolveSpell(sc, g.name, pc.level);
        // Older imported or edited saves can contain illegal preparations. Never cast
        // a ranked spell below its published minimum, or a focus spell from a slot.
        if (!validPreparedSpell(base, g.rank)) continue;
        out.push({
          key: `p${ci}-${normalizeRulesName(g.name)}-${g.rank}`,
          kind: 'prepared',
          casterIndex: ci,
          spell: heightenSpell(base, g.rank),
          ranks: [{ rank: g.rank, free: g.free }],
          defaultRank: g.rank,
          remaining: g.free,
          prepared: g.total,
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
        .filter((r) => (isSig ? r >= (lookupCompendiumSpell(sp.name)?.r || sp.rank) : r === sp.rank))
        .map((r) => ({ rank: r, free: freeSlots(sc, r) }));
      const firstFree = ranks.find((r) => r.free > 0);
      const defaultRank = firstFree?.rank ?? ranks[0]?.rank ?? sp.rank;
      const remaining = ranks.reduce((n, r) => n + r.free, 0);
      out.push({
        key: `s${ci}-${sp.id}`,
        kind: 'spontaneous',
        casterIndex: ci,
        spell: heightenSpell(sp, defaultRank),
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
    for (const entry of staff.sp) {
      const best = staffCasterIndex(casters, entry.n, entry.r);
      if (best < 0) continue;
      const sc = casters[best];
      const base = findOrResolveSpell({ ...sc, spells: [] }, entry.n, pc.level);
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
    const isFocusCantrip = isCantripEntry(sp);
    out.push({
      key: `f-${sp.id}`,
      kind: isFocusCantrip ? 'cantrip' : 'focus',
      casterIndex: -1,
      spell: isFocusCantrip ? { ...currentCantrip(sp), isCantrip: true, rank: 0 } : heightenSpell(sp, Math.max(sp.rank, focusRank)), 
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
  if (option.kind === 'innate') return spellcasters.map((sc,i)=>{
    if (i!==option.casterIndex || sc.castingType!=='innate') return sc;
    const remaining=innateRemaining(sc,option.spell);
    if (!Number.isFinite(remaining) || remaining<=0) return sc;
    const key=innateSpellKey(option.spell);
    return {...sc,innateUsed:{...sc.innateUsed,[key]:(sc.innateUsed?.[key] ?? 0)+1}};
  });
  if (option.kind !== 'prepared' && option.kind !== 'spontaneous') return spellcasters;
  if (!option.ranks.some((choice) => choice.rank === rank && choice.free > 0)) return spellcasters;
  return spellcasters.map((raw, i) => {
    if (i !== option.casterIndex) return raw;
    const sc = ensurePreparedSlots(raw);
    if (option.kind === 'prepared' && sc.castingType !== 'prepared' || option.kind === 'spontaneous' && sc.castingType !== 'spontaneous') return raw;
    if (option.kind === 'prepared' && sc.preparedSlots) {
      if (!validPreparedSpell(option.spell, rank) || !slotRanks(sc).includes(rank)) return raw;
      const list = (sc.preparedSlots[rank] ?? []).map((s) => ({ ...s }));
      const target = list.find(
        (s) => !s.expended && s.spellName && normalizeRulesName(s.spellName) === normalizeRulesName(option.spell.name)
      );
      if (!target) return sc;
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
  return { ...sc, slotsUsed, ...(sc.castingType==='innate' ? {innateUsed:{}} : {}), ...(preparedSlots ? { preparedSlots } : {}) };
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
  return slotSummary(sc).some((s) => s.free < s.max) || Object.values(sc.innateUsed ?? {}).some(n=>n>0);
}
