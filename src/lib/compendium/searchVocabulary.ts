import { CORE_FEAT_SOURCES } from '../pf2eRulesCompendium';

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

/** Trait counts across a result set, most common first — used for trait suggestion chips. */
export function topTraits(items: Array<{ t: string[] }>, exclude: string[] = [], limit = 24): Array<[string, number]> {
  const counts = new Map<string, number>();
  const skip = new Set([...exclude, 'general', 'skill', 'archetype', ...CLASS_NAMES]);
  for (const it of items) for (const t of it.t) if (!skip.has(t)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);
}

/** Source books in a list, most entries first. */
export function listSources(items: Array<{ src: string }>): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const it of items) if (it.src) counts.set(it.src, (counts.get(it.src) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
