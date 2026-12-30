import { type CompendiumSpell, listCompendiumSpells, normalizeRulesName } from '../pf2eRulesCompendium';
import { actionCostKey, matchesSource, tokenizeSearch, searchScore, type ActionCostKey, type SourceFilter } from './searchVocabulary';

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

export function filterSpells(query: SpellQuery, owned: Set<string> = new Set(),dmInterpreted=false): SpellResult[] {
  const tokens = tokenizeSearch(query.text);
  const out: SpellResult[] = [];
  for (const s of listCompendiumSpells(undefined,{dmInterpreted})) {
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

