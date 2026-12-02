/**
 * Search, filtering and eligibility checks for the bundled PF2e compendium.
 *
 * Used by the character builder's feat and spell browsers, the roster sheet, daily
 * preparations, and the in-combat action lists. Everything here is pure so it can be
 * shared between screens.
 */
import type { AttributeKey, CharacterSheet, ProficiencyRank, SkillKey } from '../types/pf2e';
import {
  CompendiumFeat,
  CompendiumSpell,
  CORE_FEAT_SOURCES,
  listCompendiumFeats,
  listCompendiumSpells,
  lookupCompendiumFeat,
  normalizeRulesName,
} from './pf2eRulesCompendium';

// ---------------------------------------------------------------------------
// Shared vocabulary
// ---------------------------------------------------------------------------

/** Action cost buckets shared by feats, spells and combat actions. */
export type ActionCostKey = '1' | '2' | '3' | 'r' | 'f' | 'p' | 'v';

export const ACTION_COST_LABELS: Record<ActionCostKey, string> = {
  '1': '1 action',
  '2': '2 actions',
  '3': '3 actions',
  r: 'Reaction',
  f: 'Free action',
  p: 'Passive',
  v: 'Variable / longer',
};

export const ACTION_COST_GLYPHS: Record<ActionCostKey, string> = {
  '1': '◆',
  '2': '◆◆',
  '3': '◆◆◆',
  r: '↺',
  f: '◇',
  p: '—',
  v: '⋯',
};

/** Maps any action value used in the app (1, 'reaction', '1 to 3', 'r', ...) to a bucket. */
export function actionCostKey(value: unknown): ActionCostKey {
  if (value === 1 || value === '1') return '1';
  if (value === 2 || value === '2') return '2';
  if (value === 3 || value === '3') return '3';
  const v = String(value ?? '').trim().toLowerCase();
  if (v === 'r' || v === 'reaction') return 'r';
  if (v === 'f' || v === 'free') return 'f';
  if (v === 'p' || v === 'passive' || v === '') return 'p';
  return 'v';
}

export const CLASS_NAMES = [
  'alchemist',
  'animist',
  'barbarian',
  'bard',
  'champion',
  'cleric',
  'commander',
  'druid',
  'exemplar',
  'fighter',
  'guardian',
  'gunslinger',
  'inventor',
  'investigator',
  'kineticist',
  'magus',
  'monk',
  'necromancer',
  'oracle',
  'psychic',
  'ranger',
  'rogue',
  'runesmith',
  'sorcerer',
  'summoner',
  'swashbuckler',
  'thaumaturge',
  'witch',
  'wizard',
] as const;
const CLASS_SET = new Set<string>(CLASS_NAMES);

const SKILL_NAMES: Record<string, SkillKey> = {
  acrobatics: 'acrobatics',
  arcana: 'arcana',
  athletics: 'athletics',
  crafting: 'crafting',
  deception: 'deception',
  diplomacy: 'diplomacy',
  intimidation: 'intimidation',
  medicine: 'medicine',
  nature: 'nature',
  occultism: 'occultism',
  performance: 'performance',
  religion: 'religion',
  society: 'society',
  stealth: 'stealth',
  survival: 'survival',
  thievery: 'thievery',
};

const ATTRIBUTE_NAMES: Record<string, AttributeKey> = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
};

const RANK_VALUES: Record<string, ProficiencyRank> = { trained: 2, expert: 4, master: 6, legendary: 8 };

/** Core rulebooks for the "core books only" filter (same books the builder suggests by default). */
export const CORE_SOURCES = CORE_FEAT_SOURCES;

/** Source filter shared by feats and spells: 'all', 'core' (Player Core 1/2, GM Core), or one book title. */
export type SourceFilter = 'all' | 'core' | string;

export function matchesSource(src: string, filter: SourceFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'core') return CORE_SOURCES.has(src);
  return src === filter;
}

/** Splits a search string into lower-case words; quoted phrases stay together. */
export function tokenizeSearch(text: string): string[] {
  const out: string[] = [];
  const re = /"([^"]+)"|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text.toLowerCase()))) out.push((m[1] ?? m[2]).trim());
  return out.filter(Boolean);
}

/**
 * Scores how well a name (and optionally body text) matches the search words.
 * Returns -1 when any word is missing. Name hits score higher than text hits, and a
 * name that starts with the query scores highest.
 */
export function searchScore(tokens: string[], name: string, body?: string, extra?: string): number {
  if (tokens.length === 0) return 0;
  const n = name.toLowerCase();
  const b = (body ?? '').toLowerCase();
  const x = (extra ?? '').toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (n.includes(t)) score += n.startsWith(t) ? 30 : new RegExp(`\\b${escapeRe(t)}`).test(n) ? 20 : 12;
    else if (x.includes(t)) score += 6;
    else if (b.includes(t)) score += 2;
    else return -1;
  }
  if (n === tokens.join(' ')) score += 100;
  else if (n.startsWith(tokens.join(' '))) score += 40;
  return score;
}

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------------------------------------------------------------------------
// Character context for eligibility checks
// ---------------------------------------------------------------------------

export interface CharacterFilterContext {
  level: number;
  className: string;
  ancestry: string;
  heritage: string;
  /** Normalized names of feats, class features and specials the character has. */
  owned: Set<string>;
  skills: Partial<Record<SkillKey, ProficiencyRank>>;
  lores: Array<{ name: string; rank: ProficiencyRank }>;
  attributes: Partial<Record<AttributeKey, number>>;
  vision?: string;
  hasFocusPool: boolean;
  hasSpellSlots: boolean;
}

export function contextFromCharacter(pc: CharacterSheet, extraOwned: string[] = []): CharacterFilterContext {
  const owned = new Set<string>();
  for (const f of pc.feats ?? []) owned.add(normalizeRulesName(f.name));
  for (const s of pc.specials ?? []) owned.add(normalizeRulesName(s));
  for (const s of extraOwned) owned.add(normalizeRulesName(s));
  if (pc.subclass) owned.add(normalizeRulesName(pc.subclass));
  const skills: Partial<Record<SkillKey, ProficiencyRank>> = {};
  for (const [k, v] of Object.entries(pc.skills ?? {})) skills[k as SkillKey] = v.profRank;
  return {
    level: pc.level,
    className: pc.className,
    ancestry: pc.ancestry,
    heritage: pc.heritage,
    owned,
    skills,
    lores: (pc.lores ?? []).map((l) => ({ name: l.name.toLowerCase(), rank: l.profRank })),
    attributes: pc.attributes ?? {},
    vision: pc.vision,
    hasFocusPool: (pc.focusPointsMax ?? 0) > 0,
    hasSpellSlots: (pc.spellcasters ?? []).some((sc) => Object.values(sc.slotsMax ?? {}).some((n) => n > 0)),
  };
}

// ---------------------------------------------------------------------------
// Feats
// ---------------------------------------------------------------------------

export type FeatKind = 'class' | 'ancestry' | 'skill' | 'general' | 'archetype' | 'bonus';

export function featKind(f: CompendiumFeat): FeatKind {
  if (f.t.includes('archetype')) return 'archetype';
  if (f.c === 'ancestry') return 'ancestry';
  if (f.c === 'skill') return 'skill';
  if (f.c === 'general') return 'general';
  if (f.c === 'bonus') return 'bonus';
  return 'class';
}

/** The archetype a feat belongs to: its own name for dedications, else the dedication its prerequisites name. */
export function featArchetype(f: CompendiumFeat): string | null {
  if (!f.t.includes('archetype')) return null;
  const own = /^(.*?) dedication$/i.exec(f.n);
  if (own) return own[1];
  const pre = /([A-Z][\w' -]*?) Dedication/.exec(f.pre ?? '');
  return pre ? pre[1].trim() : null;
}

/** Mechanical identity for the two renamed feats already supported by the engine. */
export function canonicalFeatName(name: string): string {
  const normalized = normalizeRulesName(name);
  if (normalized === 'power attack') return 'vicious swing';
  if (normalized === 'attack of opportunity') return 'reactive strike';
  return normalizeRulesName(lookupCompendiumFeat(name)?.n ?? name);
}

export function isRepeatableFeat(f: CompendiumFeat): boolean {
  return /(?:can|may) (?:select|take) this feat (?:more than once|multiple times|again|any number of times|up to \\w+ times|twice)/i.test(f.d);
}

export type EligibilityStatus = 'ok' | 'check' | 'blocked';

export interface FeatEligibility {
  status: EligibilityStatus;
  /** Unmet requirements (blocked) or requirements the app can't check (check). */
  reasons: string[];
  owned: boolean;
}

function prereqClauseStatus(clause: string, ctx: CharacterFilterContext): { met: boolean | null; label: string } {
  const c = clause.trim();
  const lower = c.toLowerCase();

  // "trained in Athletics", "expert in Arcana, Nature, Occultism, or Religion", "trained in Sailing Lore"
  const rank = /^(trained|expert|master|legendary) in (.+)$/i.exec(c);
  if (rank) {
    const need = RANK_VALUES[rank[1].toLowerCase()];
    const hasAnd = /\band\b/i.test(rank[2]);
    const hasOr = /\bor\b/i.test(rank[2]);
    // Mixed conjunctions and bare comma lists are ambiguous; do not silently
    // treat them as alternatives and accept an unmet prerequisite.
    if (hasAnd && hasOr || !hasAnd && !hasOr && rank[2].includes(',')) return { met: null, label: c };
    const parts = rank[2]
      .split(/,\s*(?:or\s+|and\s+)?|\s+or\s+|\s+and\s+/i)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    const results = parts.map((p): boolean | null => {
      const sk = SKILL_NAMES[p];
      if (sk) return (ctx.skills[sk] ?? 0) >= need;
      if (p.endsWith(' lore')) {
        const name = p.replace(/ lore$/, '');
        return ctx.lores.some(l => l.name.replace(/ lore$/, '') === name && l.rank >= need);
      }
      if (p === 'lore' || p === 'a lore skill') return ctx.lores.some(l => l.rank >= need);
      if (p === 'at least one skill') return Object.values(ctx.skills).some(r => (r ?? 0) >= need);
      return null;
    });
    if (hasAnd) return { met: results.includes(false) ? false : results.every(r => r === true) ? true : null, label: c };
    return { met: results.includes(true) ? true : results.every(r => r === false) ? false : null, label: c };
  }

  // "Charisma +2"
  const attr = /^(strength|dexterity|constitution|intelligence|wisdom|charisma) \+?(\d+)$/i.exec(c);
  if (attr) {
    const key = ATTRIBUTE_NAMES[attr[1].toLowerCase()];
    return { met: (ctx.attributes[key] ?? 0) >= Number(attr[2]), label: c };
  }

  if (lower === 'focus pool') return { met: ctx.hasFocusPool, label: c };
  if (lower === 'ability to cast spells from spell slots') return { met: ctx.hasSpellSlots, label: c };
  if (lower === 'low-light vision') return { met: ctx.vision === 'low-light' || ctx.vision === 'darkvision', label: c };
  if (lower === 'darkvision') return { met: ctx.vision === 'darkvision', label: c };

  // Explicit alternatives, including different feat names. Preserve unknown
  // alternatives for GM verification instead of incorrectly blocking the feat.
  if (/\s+or\s+/i.test(c) && !/\s+and\s+/i.test(c)) {
    const alternatives = c.split(/\s+or\s+/i).map(p => prereqClauseStatus(p, ctx).met);
    return { met: alternatives.includes(true) ? true : alternatives.every(m => m === false) ? false : null, label: c };
  }

  // A feat or class feature by name
  const norm = normalizeRulesName(c);
  if (ctx.owned.has(norm)) return { met: true, label: c };
  for (const o of ctx.owned) if (o.startsWith(`${norm} (`) || o.startsWith(`${norm}:`)) return { met: true, label: c };
  const known = lookupCompendiumFeat(c);
  if (known && [...ctx.owned].some(o => canonicalFeatName(o) === canonicalFeatName(known.n))) return { met: true, label: c };
  if (/ dedication$/i.test(c) || known) return { met: false, label: c };

  // "leaf order", "dragonscaled kobold heritage", "deity with ..." etc.: we can only check a few by keyword
  if (/ heritage$/i.test(c)) {
    const h = lower.replace(/ heritage$/, '');
    return { met: ctx.heritage.toLowerCase().includes(h) ? true : null, label: c };
  }
  return { met: null, label: c };
}

/** Dedication lock: you can't take another dedication until you have two other feats from your latest archetype. */
function dedicationLock(ctx: CharacterFilterContext, archetypeFeats: CompendiumFeat[]): string | null {
  const ownedDedications = [...ctx.owned].filter((n) => n.endsWith(' dedication'));
  for (const ded of ownedDedications) {
    const arche = ded.replace(/ dedication$/, '');
    // Class archetype dedications for your own class don't count (they can't be taken anyway).
    const count = archetypeFeats.filter(
      (f) => ctx.owned.has(normalizeRulesName(f.n)) && !/ dedication$/i.test(f.n) && (featArchetype(f) ?? '').toLowerCase() === arche
    ).length;
    if (count < 2) return `Needs 2 more ${titleCase(arche)} feats before another dedication (${count}/2)`;
  }
  return null;
}

function titleCase(s: string) {
  return s.replace(/\b\w/g, (m) => m.toUpperCase());
}

const LOCK_CACHE = new WeakMap<CharacterFilterContext, string | null>();
let ARCHETYPE_FEATS_CACHE: CompendiumFeat[] | null = null;
function allArchetypeFeats() {
  if (!ARCHETYPE_FEATS_CACHE) ARCHETYPE_FEATS_CACHE = listCompendiumFeats((f) => f.t.includes('archetype'));
  return ARCHETYPE_FEATS_CACHE;
}

export function checkFeatEligibility(
  f: CompendiumFeat,
  ctx: CharacterFilterContext,
  opts: { slotLevel?: number; ignoreDedicationLock?: boolean } = {}
): FeatEligibility {
  const reasons: string[] = [];
  const unknown: string[] = [];
  const owned = ctx.owned.has(normalizeRulesName(f.n)) || [...ctx.owned].some(o => canonicalFeatName(o) === canonicalFeatName(f.n));
  const maxLevel = opts.slotLevel ?? ctx.level;
  if (f.l > maxLevel) reasons.push(`Level ${f.l} (slot is ${maxLevel})`);
  if (owned && !isRepeatableFeat(f)) reasons.push('Already taken');

  const kind = featKind(f);
  const cls = ctx.className.toLowerCase();
  if (kind === 'class') {
    const classTraits = f.t.filter((t) => CLASS_SET.has(t));
    if (classTraits.length > 0 && !classTraits.includes(cls)) {
      reasons.push(`${titleCase(classTraits.join('/'))} feat`);
    }
  }
  let special: string | null = null;
  if (kind === 'class' && !f.t.some((t) => CLASS_SET.has(t))) {
    special = `Special feat (${f.t.filter((t) => !['magical', 'attack'].includes(t)).join(', ') || 'no class'}) — GM approval`;
  }
  if (kind === 'ancestry') {
    const anc = `${ctx.ancestry} ${ctx.heritage}`.toLowerCase();
    const ok = f.t.some((t) => t !== 'lineage' && (anc.includes(t) || anc.includes(t.replace(/-/g, ' '))));
    // Versatile heritage / mixed ancestry feats use their own trait; only block when no trait matches.
    if (!ok) reasons.push(`${titleCase(f.t.filter((t) => !['lineage', 'uncommon', 'rare'].includes(t))[0] ?? 'other')} ancestry`);
  }
  if (kind === 'archetype' && /dedication$/i.test(f.n)) {
    const arche = (featArchetype(f) ?? '').toLowerCase();
    if (arche === cls) reasons.push(`You're already a ${titleCase(cls)}`);
    if (!opts.ignoreDedicationLock && !owned) {
      let lock = LOCK_CACHE.get(ctx);
      if (lock === undefined) {
        lock = dedicationLock(ctx, allArchetypeFeats());
        LOCK_CACHE.set(ctx, lock);
      }
      if (lock) reasons.push(lock);
    }
  }

  if (f.pre) {
    for (const clause of f.pre.split(/;\s*/)) {
      if (!clause.trim()) continue;
      const res = prereqClauseStatus(clause, ctx);
      if (res.met === false) reasons.push(`Needs ${res.label}`);
      else if (res.met === null) unknown.push(res.label);
    }
  }

  if (reasons.length > 0) return { status: 'blocked', reasons, owned };
  if (special) unknown.unshift(special);
  if (unknown.length > 0)
    return { status: 'check', reasons: unknown.map((u) => (u.startsWith('Special') ? u : `Check: ${u}`)), owned };
  return { status: 'ok', reasons: [], owned };
}

export interface FeatQuery {
  text: string;
  /** Also search rules text, not only names and traits. */
  searchRules: boolean;
  kinds: FeatKind[];
  actions: ActionCostKey[];
  levelMin: number;
  levelMax: number;
  /** Feats must have every one of these traits. */
  traits: string[];
  rarities: Array<'common' | 'uncommon' | 'rare' | 'unique'>;
  /** Limit to one class's feats (by class trait) — or 'any'. */
  className: string | 'any';
  /** Limit to one archetype's feats (dedication + follow-ups) — or 'any'. */
  archetype: string | 'any';
  /** 'eligible' hides blocked feats, 'all' shows everything. */
  eligibility: 'eligible' | 'all';
  hideOwned: boolean;
  remasterOnly: boolean;
  source: SourceFilter;
  sort: 'relevance' | 'name' | 'level-desc' | 'level-asc';
}

export const DEFAULT_FEAT_QUERY: FeatQuery = {
  text: '',
  searchRules: false,
  kinds: [],
  actions: [],
  levelMin: 0,
  levelMax: 20,
  traits: [],
  rarities: [],
  className: 'any',
  archetype: 'any',
  eligibility: 'eligible',
  hideOwned: true,
  remasterOnly: false,
  source: 'all',
  sort: 'relevance',
};

export interface FeatResult {
  feat: CompendiumFeat;
  kind: FeatKind;
  eligibility: FeatEligibility | null;
  score: number;
}

export function filterFeats(
  query: FeatQuery,
  ctx: CharacterFilterContext | null,
  opts: { pool?: CompendiumFeat[]; slotLevel?: number; ignoreDedicationLock?: boolean } = {}
): FeatResult[] {
  const tokens = tokenizeSearch(query.text);
  const pool = opts.pool ?? listCompendiumFeats();
  const out: FeatResult[] = [];
  for (const f of pool) {
    if (f.l < query.levelMin || f.l > query.levelMax) continue;
    const kind = featKind(f);
    if (query.kinds.length && !query.kinds.includes(kind)) continue;
    if (query.actions.length && !query.actions.includes(actionCostKey(f.a))) continue;
    if (query.traits.length && !query.traits.every((t) => f.t.includes(t))) continue;
    if (query.rarities.length && !query.rarities.includes((f.ra ?? 'common') as FeatQuery['rarities'][number])) continue;
    if (query.remasterOnly && !f.rm) continue;
    if (!matchesSource(f.src, query.source)) continue;
    if (query.className !== 'any' && !f.t.includes(query.className.toLowerCase())) continue;
    if (query.archetype !== 'any' && (featArchetype(f) ?? '').toLowerCase() !== query.archetype.toLowerCase()) continue;
    const score = searchScore(tokens, f.n, query.searchRules ? f.d : undefined, `${f.t.join(' ')} ${f.pre ?? ''}`);
    if (score < 0) continue;
    const eligibility = ctx ? checkFeatEligibility(f, ctx, opts) : null;
    if (eligibility) {
      if (query.hideOwned && eligibility.owned) continue;
      if (query.eligibility === 'eligible' && eligibility.status === 'blocked') continue;
    }
    out.push({ feat: f, kind, eligibility, score });
  }
  const byName = (a: FeatResult, b: FeatResult) => a.feat.n.localeCompare(b.feat.n);
  out.sort((a, b) => {
    if (query.sort === 'name') return byName(a, b);
    if (query.sort === 'level-desc') return b.feat.l - a.feat.l || byName(a, b);
    if (query.sort === 'level-asc') return a.feat.l - b.feat.l || byName(a, b);
    // relevance: search score, then eligible-before-check, then higher level (more impactful), then name
    const elig = (r: FeatResult) => (r.eligibility?.status === 'ok' ? 0 : r.eligibility?.status === 'check' ? 1 : 2);
    return b.score - a.score || elig(a) - elig(b) || b.feat.l - a.feat.l || byName(a, b);
  });
  return out;
}

/** Trait counts across a result set, most common first — used for trait suggestion chips. */
export function topTraits(items: Array<{ t: string[] }>, exclude: string[] = [], limit = 24): Array<[string, number]> {
  const counts = new Map<string, number>();
  const skip = new Set([...exclude, 'general', 'skill', 'archetype', ...CLASS_NAMES]);
  for (const it of items) for (const t of it.t) if (!skip.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

/** Archetype names that have a dedication in the compendium. */
export function listArchetypeNames(): string[] {
  return allArchetypeFeats()
    .filter((f) => /dedication$/i.test(f.n))
    .map((f) => f.n.replace(/ Dedication$/i, ''))
    .sort((a, b) => a.localeCompare(b));
}

/** Source books in a list, most entries first. */
export function listSources(items: Array<{ src: string }>): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const it of items) if (it.src) counts.set(it.src, (counts.get(it.src) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

// ---------------------------------------------------------------------------
// Spells
// ---------------------------------------------------------------------------

export type SpellTradition = 'arcane' | 'divine' | 'occult' | 'primal';
export type SpellKind = 'cantrip' | 'spell' | 'focus';
export type SpellDefense = 'attack' | 'fortitude' | 'reflex' | 'will' | 'none';

export interface SpellQuery {
  text: string;
  searchRules: boolean;
  traditions: SpellTradition[];
  /** 0 = cantrip. Empty = any rank. */
  ranks: number[];
  kinds: SpellKind[];
  actions: ActionCostKey[];
  defenses: SpellDefense[];
  /** Must have every trait (e.g. fire, healing, mental). */
  traits: string[];
  rarities: Array<'common' | 'uncommon' | 'rare' | 'unique'>;
  remasterOnly: boolean;
  source: SourceFilter;
  /** Hide spells already in the list being built. */
  hideOwned: boolean;
  sort: 'relevance' | 'name' | 'rank-asc' | 'rank-desc';
}

export const DEFAULT_SPELL_QUERY: SpellQuery = {
  text: '',
  searchRules: false,
  traditions: [],
  ranks: [],
  kinds: [],
  actions: [],
  defenses: [],
  traits: [],
  rarities: [],
  remasterOnly: false,
  source: 'all',
  hideOwned: true,
  sort: 'relevance',
};

export function spellKind(s: CompendiumSpell): SpellKind {
  if (s.fo) return 'focus';
  if (s.r === 0 || s.t.includes('cantrip')) return 'cantrip';
  return 'spell';
}

export function spellDefense(s: CompendiumSpell): SpellDefense {
  if (s.atk) return 'attack';
  return s.sv ?? 'none';
}

export interface SpellResult {
  spell: CompendiumSpell;
  kind: SpellKind;
  score: number;
  owned: boolean;
}

export function filterSpells(query: SpellQuery, owned: Set<string> = new Set()): SpellResult[] {
  const tokens = tokenizeSearch(query.text);
  const out: SpellResult[] = [];
  for (const s of listCompendiumSpells()) {
    const kind = spellKind(s);
    if (query.kinds.length && !query.kinds.includes(kind)) continue;
    if (query.ranks.length && !query.ranks.includes(kind === 'cantrip' ? 0 : s.r)) continue;
    if (query.traditions.length && !query.traditions.some((t) => s.tr.includes(t))) continue;
    if (query.actions.length && !query.actions.includes(actionCostKey(s.a))) continue;
    if (query.defenses.length && !query.defenses.includes(spellDefense(s))) continue;
    if (query.traits.length && !query.traits.every((t) => s.t.includes(t))) continue;
    if (query.rarities.length && !query.rarities.includes((s.ra ?? 'common') as SpellQuery['rarities'][number])) continue;
    if (query.remasterOnly && !s.rm) continue;
    if (!matchesSource(s.src, query.source)) continue;
    const isOwned = owned.has(normalizeRulesName(s.n));
    if (query.hideOwned && isOwned) continue;
    const score = searchScore(tokens, s.n, query.searchRules ? s.d : undefined, s.t.join(' '));
    if (score < 0) continue;
    out.push({ spell: s, kind, score, owned: isOwned });
  }
  const byName = (a: SpellResult, b: SpellResult) => a.spell.n.localeCompare(b.spell.n);
  out.sort((a, b) => {
    if (query.sort === 'name') return byName(a, b);
    if (query.sort === 'rank-asc') return a.spell.r - b.spell.r || byName(a, b);
    if (query.sort === 'rank-desc') return b.spell.r - a.spell.r || byName(a, b);
    const common = (r: SpellResult) => (r.spell.ra ? 1 : 0);
    return b.score - a.score || common(a) - common(b) || byName(a, b);
  });
  return out;
}

// ---------------------------------------------------------------------------
// Generic list filtering (combat actions, roster lists)
// ---------------------------------------------------------------------------

export interface ActionListQuery {
  text: string;
  actions: ActionCostKey[];
  /** Only things the combatant can use right now. */
  usableOnly: boolean;
  /** Spell ranks (0 = cantrip, -1 = focus). Empty = any. */
  ranks: number[];
}

export const DEFAULT_ACTION_LIST_QUERY: ActionListQuery = { text: '', actions: [], usableOnly: false, ranks: [] };

export interface FilterableAction {
  name: string;
  actions: unknown;
  text?: string;
  traits?: string[];
  usable?: boolean;
  rank?: number;
}

export function matchesActionQuery(item: FilterableAction, q: ActionListQuery): boolean {
  if (q.usableOnly && item.usable === false) return false;
  if (q.actions.length && !q.actions.includes(actionCostKey(item.actions))) return false;
  if (q.ranks.length && item.rank !== undefined && !q.ranks.includes(item.rank)) return false;
  const tokens = tokenizeSearch(q.text);
  if (tokens.length && searchScore(tokens, item.name, item.text, (item.traits ?? []).join(' ')) < 0) return false;
  return true;
}
