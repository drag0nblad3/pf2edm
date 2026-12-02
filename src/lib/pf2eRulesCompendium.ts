/**
 * Bundled PF2e rules compendium: every feat (levels 1–20) and every spell (cantrips,
 * ranks 1–10 and focus spells), generated from the
 * Foundry VTT PF2e system's ORC/OGL pack data by scripts/build-pf2e-compendium.mjs.
 *
 * Remastered printings win over legacy printings that share a name.
 */
import featsData from '../data/compendium/feats.json';
import spellsData from '../data/compendium/spells.json';
import familiarData from '../data/compendium/familiar-abilities.json';
import stavesData from '../data/compendium/staves.json';
import tacticsData from '../data/compendium/tactics.json';
import type { ImportedFeat, SpellEntry, CompendiumSourceRecord } from '../types/pf2e';

interface SourcePrinting { rawRules?: CompendiumSourceRecord; alternatePrintings?: SourcePrinting[]; referenceOnly?: boolean }

export interface CompendiumFeat extends SourcePrinting {
  n: string; // name
  l: number; // level
  c: string; // foundry category: class | ancestry | skill | general | bonus
  a: string; // '1' | '2' | '3' | 'r' (reaction) | 'f' (free) | 'p' (passive)
  t: string[]; // traits
  ra?: string; // rarity when not common
  pre?: string; // prerequisites
  fr?: string; // frequency, e.g. "1/day"
  tr?: string; // trigger
  rq?: string; // requirements
  d: string; // rules text
  src: string; // source book
  rm: number; // 1 = remastered printing
}

export interface CompendiumSpell extends SourcePrinting {
  n: string;
  r: number; // base rank (0 = cantrip)
  a: string; // casting time: '1' | '2' | '3' | 'reaction' | 'free' | '1 to 3' | '10 minutes' ...
  tr: string[]; // traditions
  t: string[]; // traits
  ra?: string; // rarity when not common
  fo?: number; // focus spell
  rng?: string;
  ar?: { t: string; v: number };
  tg?: string;
  sv?: 'fortitude' | 'reflex' | 'will';
  b?: number; // basic save
  pd?: string; // passive defense (e.g. "ac")
  atk?: number; // spell attack roll
  dm?: Array<{ id?: string; category?: string; f: string; t: string; h?: number; p?: number; m?: number }>;
  hi?: { i?: number; dmg?: Record<string, string>; area?: number; fixed?: Record<string, Record<string, string>> };
  du?: string;
  su?: number;
  d: string;
  src: string;
  rm: number;
}

const FEATS = featsData as unknown as Record<string, CompendiumFeat>;
const SPELLS = spellsData as unknown as Record<string, CompendiumSpell>;

/** Lower-cases, unifies apostrophes/dashes and trims a rules name for lookup. */
export function normalizeRulesName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ');
}

/** Legacy names Pathbuilder may still export, mapped to their remastered names. */
const LEGACY_FEAT_ALIASES: Record<string, string> = {
  'power attack': 'vicious swing',
  'attack of opportunity': 'reactive strike',
};

function candidates(name: string): string[] {
  const norm = normalizeRulesName(name);
  const out = [norm];
  // "Arcane School Spell (Battle Magic)" -> "arcane school spell"
  const noParen = norm.replace(/\s*\([^)]*\)\s*$/, '').trim();
  if (noParen !== norm) out.push(noParen);
  // "Assurance - Athletics" / "Assurance: Athletics" -> "assurance"
  const noSuffix = norm.split(/\s+[-:]\s+|:\s*/)[0].trim();
  if (noSuffix && !out.includes(noSuffix)) out.push(noSuffix);
  return out;
}

export function lookupCompendiumFeat(name: string): CompendiumFeat | null {
  for (const key of candidates(name)) {
    const hit = FEATS[key] ?? (LEGACY_FEAT_ALIASES[key] ? FEATS[LEGACY_FEAT_ALIASES[key]] : undefined);
    if (hit) return hit;
  }
  return null;
}

export function lookupCompendiumSpell(name: string): CompendiumSpell | null {
  for (const key of candidates(name)) {
    const hit = SPELLS[key];
    if (hit) return hit;
  }
  return null;
}

/** Includes reference-only records and retained alternate printings for audits. */
export function listAllRulesRecords() { return { feats:Object.values(FEATS), spells:Object.values(SPELLS), familiar:Object.values(familiarData), staves:Object.values(stavesData), tactics:Object.values(tacticsData) }; }

export function getCompendiumStats() {
  return { feats: Object.keys(FEATS).length, spells: Object.keys(SPELLS).length };
}

/** All compendium feats, for builder pickers. */
export function listCompendiumFeats(filter?: (f: CompendiumFeat) => boolean): CompendiumFeat[] {
  const all = Object.values(FEATS).filter(f=>!f.referenceOnly);
  return filter ? all.filter(filter) : all;
}

export interface CompendiumFamiliarAbility extends SourcePrinting {
  n: string;
  m?: number; // 1 = master ability
  ra?: string;
  d: string;
  src: string;
  rm: number;
}

/** General familiar and master abilities (familiar-specific ones are left out). */
export function listFamiliarAbilities(): CompendiumFamiliarAbility[] {
  return Object.values(familiarData as unknown as Record<string, CompendiumFamiliarAbility>).filter(f=>!f.referenceOnly).sort((a, b) =>
    a.n.localeCompare(b.n)
  );
}

export interface CompendiumStaff extends SourcePrinting {
  n: string;
  l: number;
  ra?: string;
  /** Spells by rank (0 = cantrip). */
  sp: Array<{ n: string; r: number }>;
  src: string;
  rm: number;
}

export function listStaves(): CompendiumStaff[] {
  return Object.values(stavesData as unknown as Record<string, CompendiumStaff>).filter(f=>!f.referenceOnly).sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
}

export function lookupStaff(name: string): CompendiumStaff | undefined {
  return (stavesData as unknown as Record<string, CompendiumStaff>)[name.trim().toLowerCase()];
}

export interface CompendiumTactic extends SourcePrinting {
  n: string;
  /** '1' | '2' | '3' | 'r' | 'f' | 'p' */
  a: string;
  t: string[];
  d: string;
  src: string;
  rm: number;
}

export function listTactics(): CompendiumTactic[] {
  return Object.values(tacticsData as unknown as Record<string, CompendiumTactic>).sort((a, b) => a.n.localeCompare(b.n));
}

export function lookupTactic(name: string): CompendiumTactic | undefined {
  return (tacticsData as unknown as Record<string, CompendiumTactic>)[name.trim().toLowerCase()];
}

/** All compendium spells, for spell browsers. */
export function listCompendiumSpells(filter?: (s: CompendiumSpell) => boolean): CompendiumSpell[] {
  const all = Object.values(SPELLS).filter(s=>!s.referenceOnly);
  return filter ? all.filter(filter) : all;
}

/** The core rulebooks. The builder suggests only common feats from these unless the player asks for everything. */
export const CORE_FEAT_SOURCES = new Set(['Pathfinder Player Core', 'Pathfinder Player Core 2']);

export function isCoreCommonFeat(f: CompendiumFeat): boolean {
  return CORE_FEAT_SOURCES.has(f.src) && !f.ra;
}

/** First sentence or two of rules text, for compact list rows. */
export function shortRulesSummary(text: string, maxLen = 220): string {
  const firstPara = text.split('\n')[0] ?? text;
  if (firstPara.length <= maxLen) return firstPara;
  const cut = firstPara.slice(0, maxLen);
  const lastStop = cut.lastIndexOf('. ');
  return lastStop > 80 ? cut.slice(0, lastStop + 1) : `${cut.trimEnd()}…`;
}

function featActions(code: string): NonNullable<ImportedFeat['actions']> {
  if (code === '1' || code === '2' || code === '3') return Number(code) as 1 | 2 | 3;
  if (code === 'r') return 'reaction';
  if (code === 'f') return 'free';
  return 'passive';
}

/** Builds an ImportedFeat from compendium data. Active feats get a generic combat action that spends actions and logs the rule. */
export function featFromCompendium(
  hit: CompendiumFeat,
  base: Pick<ImportedFeat, 'id' | 'name' | 'category' | 'level' | 'extra'>
): ImportedFeat {
  const actions = featActions(hit.a);
  const summary = shortRulesSummary(hit.d);
  const isActive = actions !== 'passive';
  return {
    ...base,
    actions,
    summary,
    rulesText: hit.d,
    traits: hit.t,
    prerequisites: hit.pre,
    requirements: hit.rq,
    rawRules: hit.rawRules,
    trigger: hit.tr,
    frequency: hit.fr,
    sourceBook: hit.src,
    combatActionKey: isActive ? 'custom_active' : undefined,
    customRule: isActive
      ? {
          actions: actions as 1 | 2 | 3 | 'reaction' | 'free',
          rollType: 'none',
          notes: `${hit.tr ? `Trigger: ${hit.tr} ` : ''}${summary}`,
        }
      : undefined,
    ruleStatus: 'custom',
  };
}

// ---------------- Spells ----------------

function parseDice(formula: string): { dice: Record<number, number>; flat: number } | null {
  const dice: Record<number, number> = {};
  let flat = 0;
  const cleaned = formula.replace(/\s+/g, '');
  if (!/^[0-9d+\-]+$/.test(cleaned)) return null;
  for (const term of cleaned.replace(/-/g, '+-').split('+').filter(Boolean)) {
    const m = /^(-?\d*)d(\d+)$/.exec(term);
    if (m) {
      const count = m[1] === '' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
      dice[Number(m[2])] = (dice[Number(m[2])] ?? 0) + count;
    } else if (/^-?\d+$/.test(term)) {
      flat += Number(term);
    } else {
      return null;
    }
  }
  return { dice, flat };
}

/** Adds `times` copies of `extra` to `base` dice formula, e.g. addDice('6d6', '2d6', 2) = '10d6'. */
export function addDice(base: string, extra: string, times: number): string {
  if (times <= 0) return base;
  const a = parseDice(base);
  const b = parseDice(extra);
  if (!a || !b) return times > 0 ? `${base}+${Array(times).fill(extra).join('+')}` : base;
  for (const [die, count] of Object.entries(b.dice)) {
    a.dice[Number(die)] = (a.dice[Number(die)] ?? 0) + count * times;
  }
  a.flat += b.flat * times;
  const parts = Object.entries(a.dice)
    .filter(([, c]) => c !== 0)
    .sort((x, y) => Number(y[0]) - Number(x[0]))
    .map(([die, c]) => `${c}d${die}`);
  if (a.flat) parts.push(String(a.flat));
  return parts.join('+').replace(/\+-/g, '-') || '0';
}

function heightenedFormula(spell: CompendiumSpell, index: number, effRank: number): string | undefined {
  const entry = spell.dm?.[index];
  if (!entry) return undefined;
  const baseRank = Math.max(1, spell.r);
  const hi = spell.hi;
  const componentId = entry.id ?? String(index);
  if (hi?.fixed) {
    const ranks = Object.keys(hi.fixed)
      .map(Number)
      .filter((r) => r <= effRank)
      .sort((x, y) => y - x);
    for (const r of ranks) {
      const f = hi.fixed[String(r)]?.[componentId];
      if (f) return f;
    }
    return entry.f;
  }
  if (hi?.dmg && hi.dmg[componentId]) {
    const steps = Math.floor((effRank - baseRank) / (hi.i || 1));
    return addDice(entry.f, hi.dmg[componentId], steps);
  }
  return entry.f;
}

function spellActions(a: string): SpellEntry['actions'] {
  const v = a.trim().toLowerCase();
  if (v === '1' || v === '2' || v === '3') return Number(v) as 1 | 2 | 3;
  if (v === 'reaction') return 'reaction';
  if (v === 'free') return 'free';
  return 'variable';
}

function parseRangeFt(rng?: string): number {
  if (!rng) return 0;
  const v = rng.toLowerCase();
  if (v.includes('touch')) return 5;
  if (v.includes('planetary') || v.includes('unlimited')) return 0; // manual range, not an invented limit
  const m = /(\d+)\s*(feet|foot|ft)/.exec(v);
  if (m) return Number(m[1]);
  const miles = /(\d+)\s*mile/.exec(v);
  if (miles) return Number(miles[1]) * 5280;
  return 0;
}

/** Builds a SpellEntry from compendium data, heightening damage to `effRank`. */
export function spellFromCompendium(
  hit: CompendiumSpell,
  base: Pick<SpellEntry, 'id' | 'name' | 'rank' | 'tradition' | 'isFocus' | 'isCantrip' | 'isInnate'>,
  effRank: number
): SpellEntry {
  const traits = hit.t ?? [];
  const isHealing = traits.includes('healing');
  const damageIdx = (hit.dm ?? []).findIndex((d) => !d.h && !d.p);
  const persistentIdx = (hit.dm ?? []).findIndex((d) => d.p);
  const healIdx = (hit.dm ?? []).findIndex((d) => d.h);
  const damageFormula = damageIdx >= 0 ? heightenedFormula(hit, damageIdx, effRank) : undefined;
  const healFormula =
    healIdx >= 0
      ? heightenedFormula(hit, healIdx, effRank)
      : isHealing && damageIdx >= 0
      ? damageFormula
      : undefined;

  const rangeFt = parseRangeFt(hit.rng);
  const target = (hit.tg ?? '').toLowerCase();
  let targetType: SpellEntry['targetType'];
  let areaRadiusFt: number | undefined;
  if (hit.ar) {
    areaRadiusFt = hit.ar.v;
    targetType =
      hit.ar.t === 'cone' ? 'aoeCone' : hit.ar.t === 'line' ? 'aoeLine' : hit.ar.t === 'emanation' ? 'emanation' : 'aoeBurst';
  } else if (isHealing && !damageFormula) {
    targetType = 'singleAlly';
  } else if (/willing|ally|allies/.test(target) && !hit.sv && !hit.atk) {
    targetType = 'singleAlly';
  } else if (!hit.rng && !hit.tg) {
    targetType = 'self';
  } else if ((hit.sv || hit.atk || damageFormula) && /(\d+|two|three|four|five|up to|or more) (creatures|targets|enemies)|or 2 creatures/.test(target)) {
    targetType = 'multiEnemy';
  } else if (hit.sv || hit.atk || damageFormula) {
    targetType = 'singleEnemy';
  } else if (/willing|ally|creature you touch|1 creature/.test(target) && isHealing) {
    targetType = 'singleAlly';
  } else {
    targetType = 'utility';
  }

  const notes: string[] = [];
  if (hit.dm?.some((d) => d.m)) notes.push('Add your spellcasting attribute modifier to the damage/healing.');
  const description = `${hit.d}${notes.length ? `\n${notes.join(' ')}` : ''}`;

  return {
    ...base,
    actions: spellActions(hit.a),
    targetType,
    rangeFt,
    rangeText: hit.rng,
    targetText: hit.tg,
    basicSave: hit.b === 1,
    rawRules: hit.rawRules,
    damageComponents: (hit.dm??[]).map((d,i)=>({id:d.id??String(i),formula:heightenedFormula(hit,i,effRank)??d.f,type:d.t,category:d.category??(d.p?'persistent':undefined),healing:Boolean(d.h),applyModifier:Boolean(d.m)})),
    areaRadiusFt,
    saveType: hit.sv,
    isSpellAttack: Boolean(hit.atk),
    damageFormula: isHealing && healIdx < 0 && !hit.sv ? undefined : damageFormula,
    damageType: damageIdx >= 0 ? hit.dm![damageIdx].t : undefined,
    healFormula,
    persistentDamage:
      persistentIdx >= 0
        ? { formula: heightenedFormula(hit, persistentIdx, effRank) ?? hit.dm![persistentIdx].f, type: hit.dm![persistentIdx].t }
        : undefined,
    description,
    sourceBook: hit.src,
    ruleStatus: 'custom',
    traits,
  };
}
