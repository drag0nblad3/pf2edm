import { shiftSpellEnergy } from './spellEnergy';
import {isPlayedFromEntry} from '../../compendium/compiledSpells';
import { fontChoiceShapeValid } from '../integration/fontChoice';
import { blendedCantrips, slotsAtRank } from './dailySlotUses';
import { curriculumShapeValid, curriculumSlot, isCurriculumChoice } from '../integration/curriculumResources';
import type { CharacterSheet, SpellEntry, SpellcasterProfile, PreparedSlot } from '../../../types/pf2e';
import { lookupCompendiumSpell, normalizeRulesName, spellFromCompendium } from '../../pf2eRulesCompendium';
import { resolveSpellEntry } from '../../pf2eCompendium';
import {materializeSpellRankProfile} from '../integration/spellRankProfiles';
import {effectiveSpellRank} from '../integration/spellChecks';
import {projectPrimitiveSaveSpell,requiresPrimitiveCastChoice,requiresPrimitiveActionTargets,isPrimitiveInnateSaveSource} from '../../compendium/primitiveSpellDisplay';
import {legacyPreparationAccess,mainPreparedBookCaster} from './preparationAccess';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';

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
  return isPreparedCaster(sc)&&(sc.preparationAccess??legacyPreparationAccess(sc,className))==='tradition';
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
    return slotsAtRank(sc, rank).filter((s) => s.spellName && !s.expended).length;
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
    const pool = sc.archetypeDedicationSourceId ? [] : atRank.length ? atRank : lower;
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
      // Versatile Font: a slot may hold the other font spell; casting checks ownership.
      const other = prev?.versatileFont === true && (prev.spellName === 'Heal' || prev.spellName === 'Harm') && prev.spellName !== fontName;
      const name = other ? prev!.spellName : fontName;
      if (!prev || prev.spellName !== name || (prev.versatileFont === true) !== other) changed = true;
      slots.push({ spellName: name, expended: prev?.expended ?? false, font: true, ...(other ? { versatileFont: true } : {}) });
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
  return level >=19 ? 1 : level % 2 === 1 ? 2 : 3;
}

/**
 * Applies class rules the stored casters may be missing (older saves, builder characters):
 * Divine Font slots for clerics. Pathbuilder includes font slots in its per-day counts;
 * the builder and older saves don't, so they're added on top.
 */
export function applyClassSpellRules(pc: CharacterSheet): CharacterSheet {
  if(pc.className==='Wizard'&&pc.level===20&&pc.feats.some(f=>f.slot&&f.name==="Archwizard's Might")&&
    ownsReviewedClassFeat({...pc,side:'pc'}, {source:'feats:tP26mgaFPpr6df1i',name:"Archwizard's Might",className:'wizard',level:20})){
    const caster=mainPreparedBookCaster(pc);
    if(caster?.slotsMax[10]===1){
      const next=ensurePreparedSlots({...caster,slotsMax:{...caster.slotsMax,10:2}});
      return {...pc,spellcasters:pc.spellcasters.map(sc=>sc===caster?next:sc)};
    }
  }
  if (pc.className.toLowerCase() !== 'cleric') return pc;
  const candidates=pc.spellcasters.map((sc,i)=>({sc,i})).filter(({sc})=>sc.castingType==='prepared'&&sc.tradition==='divine'&&sc.castingSource!=='archetype'&&!sc.archetypeDedicationSourceId&&(sc.castingSource==='class'||!sc.castingSource&&['cleric','cleric (divine)','cleric spellcasting','divine prepared spells'].includes(sc.name.trim().toLowerCase())));
  const idx=candidates.length===1?candidates[0].i:-1;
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

/** Cantrip Expansion, feats:A7ofsoPva0UtjqrX, level 2.
 * Main-class entitlement only. A multiclass spellcasting pool needs
 * separate acquisition provenance rather than multiplying this grant. */
export function cantripExpansionBonus(pc:Partial<Pick<CharacterSheet,'className'|'level'|'feats'>>):number{
 const eligible=['bard','cleric','magus','oracle','psychic','sorcerer','witch','wizard','necromancer'];
 // A heritage (Ambitious Human) can give it at level 1.
 return eligible.includes(pc.className?.trim().toLowerCase()??'')&&
  pc.feats?.some(f=>f.category==='Class'&&!pc.feats?.some(parent=>parent.category==='Archetype'&&f.id===parent.id+':grant:'+f.publishedFeatSourceId)&&f.name.trim().toLowerCase()==='cantrip expansion'&&(f.slot==='Heritage grant'||f.level>=2&&f.level<=(pc.level??0)))?2:0;
}
/** Prepared capacity plus separately acquired familiar benefit. */
export function cantripLimit(pc: Pick<CharacterSheet, 'companions'>&Partial<Pick<CharacterSheet,'className'|'level'|'feats'>>, pool?: SpellcasterProfile): number {
  const fam = (pc.companions ?? []).find((c) => c.kind === 'familiar');
  return (pc.className==='Animist'?2:5) + cantripExpansionBonus(pc) + blendedCantrips(pool) + ((fam?.dailyAbilities ?? []).some((a) => /cantrip connection/i.test(a)) ? 1 : 0);
}

export function usedFromPrepared(slots: Record<number, PreparedSlot[]>, prev: Record<number, number> = {}) {
  const used: Record<number, number> = { ...prev };
  for (const [r, list] of Object.entries(slots)) used[Number(r)] = list.filter((s) => s.expended).length;
  return used;
}

/** Retain an already acquired published identity across rank projection, including
 * spells granted outside their usual tradition. Never acquire a new identity here. */
function preserveAcquiredSpellIdentity(previous:SpellEntry,next:SpellEntry):SpellEntry{
 const hit=lookupCompendiumSpell(previous.name);
 if(next.publishedSpellSourceId||!previous.publishedSpellSourceId||hit?.sourceId!==previous.publishedSpellSourceId||
   hit.src!==previous.sourceBook||hit.src!==next.sourceBook||normalizeRulesName(hit.n)!==normalizeRulesName(next.name)||
   previous.tradition!==next.tradition||!!previous.isFocus!==!!next.isFocus||!!previous.isCantrip!==!!next.isCantrip)return next;
 return {...next,publishedSpellSourceId:previous.publishedSpellSourceId};
}

/** Refresh published cantrip scaling at the current character level. Preserve explicitly imported custom rules. */
export function refreshCantrip(spell: SpellEntry, level: number): SpellEntry {
  if(spell.rankProfiles!==undefined)return materializeSpellRankProfile(spell,effectiveSpellRank(spell,level));
  if (spell.ruleStatus === 'custom' || (spell.ruleStatus === 'resolved'&&!lookupCompendiumSpell(spell.name))) return spell;
  const refreshed = resolveSpellEntry(spell.name, 0, spell.tradition, level, Boolean(spell.isFocus), spell.isInnate);
  return { ...preserveAcquiredSpellIdentity(spell,refreshed), id: spell.id, isFocus: spell.isFocus, isCantrip: true,innateUsesPerDay:spell.innateUsesPerDay, ...(spell.manualOnly&&!((refreshed.publishedSpellSourceId==='spells:SnjhtQYexDtNDdEg'||isPlayedFromEntry(refreshed.publishedSpellSourceId)||isPrimitiveInnateSaveSource(refreshed)&&!!refreshed.saveOutcomes)&&refreshed.manualOnly===false&&(!spell.publishedSpellSourceId||spell.publishedSpellSourceId===refreshed.publishedSpellSourceId))?{manualOnly:true}: {}) };
}

export function refreshPublishedRanked(spell:SpellEntry,level:number):SpellEntry{
  const lower=spell.isFocus&&spell.focusRankLower&&!spell.isCantrip?Math.max(1,Math.ceil(level/2)-spell.focusRankLower):undefined;
  const resolveRank=lower!==undefined?Math.min(spell.rank,lower):spell.rank;
  const resolveLevel=lower!==undefined?lower*2:level;
  const keepLower=spell.focusRankLower?{focusRankLower:spell.focusRankLower}:{};
  // Re-resolve only exact published timed-buff roots. A stored manual flag
  // must not override a now-supported canonical rank profile. Other custom
  // or malformed profiles retain their existing fail-closed handling.
  if(spell.ruleStatus!=='custom'&&spell.manualOnly&&(isPlayedFromEntry(spell.publishedSpellSourceId)||requiresPrimitiveCastChoice(spell)||requiresPrimitiveActionTargets(spell))){
    const canonical=resolveSpellEntry(spell.name,resolveRank,spell.tradition,resolveLevel,spell.isFocus,spell.isInnate);
    if(canonical.manualOnly===false&&canonical.publishedSpellSourceId===spell.publishedSpellSourceId&&canonical.sourceBook===spell.sourceBook&&(canonical.rankProfiles||isPlayedFromEntry(canonical.publishedSpellSourceId)||requiresPrimitiveCastChoice(canonical)||requiresPrimitiveActionTargets(canonical)))
      return {...canonical,id:spell.id,innateUsesPerDay:spell.innateUsesPerDay,...keepLower};
  }
  if(spell.rankProfiles!==undefined)return {...materializeSpellRankProfile(spell,effectiveSpellRank(spell,level)),...keepLower};
  if(spell.ruleStatus==='custom'||!lookupCompendiumSpell(spell.name))return spell;
  const refreshed=resolveSpellEntry(spell.name,resolveRank,spell.tradition,resolveLevel,spell.isFocus,spell.isInnate);
  return {...preserveAcquiredSpellIdentity(spell,refreshed),id:spell.id,innateUsesPerDay:spell.innateUsesPerDay,...keepLower,...(spell.manualOnly&&!((isPlayedFromEntry(refreshed.publishedSpellSourceId)||isPrimitiveInnateSaveSource(refreshed)&&!!refreshed.saveOutcomes)&&refreshed.manualOnly===false&&(!spell.publishedSpellSourceId||spell.publishedSpellSourceId===refreshed.publishedSpellSourceId))?{manualOnly:true}: {})};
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
/** Signature spells learned at a heightened rank can also be cast at their
 * published minimum rank. Unknown/custom definitions never gain new ranks. */
export function signatureMinimumRank(spell:SpellEntry):number{
 if(spell.isCantrip||spell.isFocus||spell.isInnate||spell.ruleStatus==='custom')return spell.rank;
 const hit=lookupCompendiumSpell(spell.name);
 if(!hit||normalizeRulesName(hit.n)!==normalizeRulesName(spell.name)||hit.src!==spell.sourceBook||hit.fo||hit.r<1||hit.r>spell.rank)return spell.rank;
 return hit.r;
}

export function heightenSpell(spell: SpellEntry, rank: number): SpellEntry {
 if(spell.shiftedFrom&&spell.energyShift)return shiftSpellEnergy(heightenSpell(spell.shiftedFrom,rank),spell.energyShift);
 const result=preserveAcquiredSpellIdentity(spell,heightenSpellDisplay(spell,rank));
 const keepLower=spell.focusRankLower?{focusRankLower:spell.focusRankLower}:{};
 // Rank projection cannot turn an acquisition with unresolved casting
 // restrictions into an executable ordinary spell.
 return spell.manualOnly?{...result,...keepLower,manualOnly:true}:{...result,...keepLower};
}
function heightenSpellDisplay(spell: SpellEntry, rank: number): SpellEntry {
  if(spell.rankProfiles!==undefined)return materializeSpellRankProfile(spell,rank);
  if(rank<spell.rank&&!spell.isCantrip&&(rank>=signatureMinimumRank(spell)||spell.isFocus&&spell.ruleStatus!=='custom'&&rank>=1)){
    // Re-resolve instead of relabeling a higher-rank damage/effect payload.
    const scaled=resolveSpellEntry(spell.name,rank,spell.tradition,rank*2,spell.isFocus,spell.isInnate);
    return {...scaled,id:spell.id,innateUsesPerDay:spell.innateUsesPerDay};
  }
  if (rank <= spell.rank || spell.isCantrip) return rank === spell.rank ? spell : { ...spell, rank };
  // Hand-authored spell mechanics (e.g. two-action Heal and Force Barrage) must scale through their own resolver.
  if (spell.ruleStatus === 'automated') {
    const scaled = resolveSpellEntry(spell.name, rank, spell.tradition, rank * 2, spell.isFocus, spell.isInnate);
    if (scaled.ruleStatus === 'automated') return { ...spell, ...scaled, id: spell.id, rank, ...(spell.manualOnly?{manualOnly:true}: {}) };
  }
  const hit = lookupCompendiumSpell(spell.name);
  if (!hit) return { ...spell, rank };
  // Each count of actions has its own program, and each of those heightens.
  if (spell.castVariants && spell.ruleStatus === 'resolved') {
    const scaled = resolveSpellEntry(spell.name, rank, spell.tradition, rank * 2, spell.isFocus, spell.isInnate);
    if (scaled.castVariants) return { ...scaled, id: spell.id, innateUsesPerDay: spell.innateUsesPerDay };
  }
  const h = projectPrimitiveSaveSpell(spellFromCompendium(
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
  ),hit,rank);
  if((requiresPrimitiveCastChoice(spell)&&requiresPrimitiveCastChoice(h)||requiresPrimitiveActionTargets(spell)&&requiresPrimitiveActionTargets(h))&&!h.manualOnly)return {...h,id:spell.id,innateUsesPerDay:spell.innateUsesPerDay};
  return {
    ...spell,
    rank,
    damageFormula: spell.damageFormula ? h.damageFormula ?? spell.damageFormula : spell.damageFormula,
    healFormula: spell.healFormula ? h.healFormula ?? spell.healFormula : spell.healFormula,
    persistentDamage: spell.persistentDamage ? h.persistentDamage ?? spell.persistentDamage : spell.persistentDamage,
    damageComponents: h.damageComponents??spell.damageComponents,
    // Reviewed outcome tables can have rank-specific persistent riders.
    saveOutcomes: spell.ruleStatus==='custom' ? spell.saveOutcomes : h.saveOutcomes??spell.saveOutcomes,
    saveModifiers: spell.ruleStatus==='custom' ? spell.saveModifiers : h.saveOutcomes ? h.saveModifiers : spell.saveModifiers,
    ...(spell.ruleStatus!=='custom'&&h.saveOutcomes&&h.targetCount?{targetType:h.targetType,targetCount:h.targetCount}:{}),
    areaRadiusFt: spell.areaRadiusFt,
  };
}
