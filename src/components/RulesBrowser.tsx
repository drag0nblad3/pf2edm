import { retakenGeneralFeat } from '../lib/generalFeatSlots';
import {useContext} from 'react';
import {DmInterpretedChoiceContext} from './DmInterpretedChoiceContext';
import {isRepeatableCreatedCasterGrant} from '../lib/archetypeClassFeatSources';
import type { FreeArchetypeRule } from '../lib/rules/core/campaignArchetypePolicy';
import React, { useDeferredValue, useMemo, useState } from 'react';
import {SupportDot} from './SupportMark';
import { Check, ChevronDown, ChevronUp, Filter, Plus, RotateCcw, Search, X } from 'lucide-react';
import type { CompendiumFeat, CompendiumSpell } from '../lib/pf2eRulesCompendium';
import { listCompendiumFeats, listCompendiumSpells, normalizeRulesName } from '../lib/pf2eRulesCompendium';
import {
  ACTION_COST_GLYPHS,
  ACTION_COST_LABELS,
  ActionCostKey,
  CLASS_NAMES,
  CharacterFilterContext,
  DEFAULT_FEAT_QUERY,
  DEFAULT_SPELL_QUERY,
  FeatKind,
  FeatQuery,
  FeatResult,
  SpellDefense,
  SpellKind,
  SpellQuery,
  SpellTradition,
  actionCostKey,
  filterFeats,
  filterSpells,
  listArchetypeNames,
  listSources,
  topTraits,
} from '../lib/rulesFilter';

const PAGE = 40;

// ---------------------------------------------------------------------------
// Small shared pieces
// ---------------------------------------------------------------------------

export const FilterChip: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
  disabled?: boolean;
}> = ({ active, onClick, children, title, disabled }) => (
  <button
    type="button"
    title={title}
    disabled={disabled}
    onClick={onClick}
    aria-pressed={active}
    className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] whitespace-nowrap transition-colors disabled:opacity-40 ${
      active
        ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold'
        : 'bg-[#11141B] border-white/15 text-[#B4BAC6] hover:border-white/30'
    }`}
  >
    {children}
  </button>
);

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export const ActionGlyph: React.FC<{ value: unknown }> = ({ value }) => {
  const k = actionCostKey(value);
  if (k === 'p') return null;
  return (
    <span className="font-mono text-[#E5B85C] shrink-0" title={ACTION_COST_LABELS[k]}>
      {k === 'v' ? String(value) : ACTION_COST_GLYPHS[k]}
    </span>
  );
};

const ACTION_KEYS: ActionCostKey[] = ['1', '2', '3', 'r', 'f', 'p', 'v'];

const ActionChips: React.FC<{
  value: ActionCostKey[];
  onChange: (v: ActionCostKey[]) => void;
  keys?: ActionCostKey[];
}> = ({ value, onChange, keys = ACTION_KEYS }) => (
  <>
    {keys.map((k) => (
      <FilterChip key={k} active={value.includes(k)} onClick={() => onChange(toggle(value, k))} title={ACTION_COST_LABELS[k]}>
        {k === 'p' ? 'Passive' : k === 'v' ? 'Varies' : ACTION_COST_GLYPHS[k]}
      </FilterChip>
    ))}
  </>
);

const SearchBox: React.FC<{
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}> = ({ value, onChange, placeholder, autoFocus }) => (
  <div className="relative flex-1 min-w-0">
    <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="search"
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full pl-8 pr-7 py-2 min-h-[40px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-[#9CA3AF] hover:text-white"
        title="Clear search"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-wrap items-center gap-1">
    <span className="text-[10px] uppercase tracking-wide text-[#9CA3AF] w-16 shrink-0">{label}</span>
    {children}
  </div>
);

const TraitPicker: React.FC<{
  selected: string[];
  suggestions: Array<[string, number]>;
  onChange: (v: string[]) => void;
  listId: string;
  allTraits: string[];
}> = ({ selected, suggestions, onChange, listId, allTraits }) => {
  const [input, setInput] = useState('');
  const add = (t: string) => {
    const clean = t.trim().toLowerCase();
    if (clean && !selected.includes(clean)) onChange([...selected, clean]);
    setInput('');
  };
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1">
        {selected.map((t) => (
          <FilterChip key={t} active onClick={() => onChange(selected.filter((x) => x !== t))} title="Remove trait">
            {t} ×
          </FilterChip>
        ))}
        <input
          value={input}
          list={listId}
          onChange={(e) => {
            const v = e.target.value;
            if (allTraits.includes(v.toLowerCase())) add(v);
            else setInput(v);
          }}
          onKeyDown={(e) => e.key === 'Enter' && add(input)}
          placeholder="Add trait…"
          className="w-28 px-2 py-1 min-h-[30px] rounded-full bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
        />
        <datalist id={listId}>
          {allTraits.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
      </div>
      <div className="flex flex-wrap gap-1">
        {suggestions
          .filter(([t]) => !selected.includes(t))
          .slice(0, 14)
          .map(([t, n]) => (
            <button
              key={t}
              type="button"
              onClick={() => add(t)}
              className="px-1.5 py-0.5 rounded border border-white/10 text-[10px] text-[#9CA3AF] hover:text-white hover:border-white/30"
            >
              {t} <span className="tabular-nums opacity-60">{n}</span>
            </button>
          ))}
      </div>
    </div>
  );
};

const RulesText: React.FC<{ text: string }> = ({ text }) => (
  <div className="text-[11px] text-[#B4BAC6] whitespace-pre-line leading-relaxed">{text}</div>
);

const TraitList: React.FC<{ traits: string[]; rarity?: string }> = ({ traits, rarity }) => (
  <div className="flex flex-wrap gap-1">
    {rarity && (
      <span
        className={`px-1.5 py-0.5 rounded text-[9px] uppercase tracking-wide ${
          rarity === 'uncommon' ? 'bg-[#C2703D]/30 text-[#F0A46C]' : 'bg-[#2E4AA8]/40 text-[#9DB4FF]'
        }`}
      >
        {rarity}
      </span>
    )}
    {traits.map((t) => (
      <span key={t} className="px-1.5 py-0.5 rounded bg-white/5 text-[9px] uppercase tracking-wide text-[#9CA3AF]">
        {t}
      </span>
    ))}
  </div>
);

// ---------------------------------------------------------------------------
// Feat browser
// ---------------------------------------------------------------------------

const KIND_LABELS: Record<FeatKind, string> = {
  class: 'Class',
  ancestry: 'Ancestry',
  skill: 'Skill',
  general: 'General',
  archetype: 'Archetype',
  bonus: 'Other',
};

let FEAT_TRAITS: string[] | null = null;
let FEAT_SOURCES: Array<[string, number]> | null = null;
let ARCHETYPES: string[] | null = null;

export interface FeatBrowserProps {
  /** Character to check prerequisites against. Null = no eligibility checks. */
  context: CharacterFilterContext | null;
  /** Starting filters, e.g. { kinds: ['archetype'] } for a free archetype slot. */
  preset?: Partial<FeatQuery>;
  /** Filters the user can't change (shown as fixed). */
  lockedKinds?: boolean;
  /** Part of a page rather than opened on demand: takes no focus and scrolls with the page. */
  embedded?: boolean;
  /** Highest feat level for the slot being filled; defaults to the character level. */
  slotLevel?: number;
  /** Skip the dedication lock (free archetype's first slot already handles this). */
  ignoreDedicationLock?: boolean;
  freeArchetype?: FreeArchetypeRule;
  /** Extra filter applied before everything else. */
  poolFilter?: (f: CompendiumFeat) => boolean;
  onPick: (feat: CompendiumFeat) => void;
  pickLabel?: string;
  /** Names already chosen in this picker, shown as added. */
  pickedNames?: string[];
  title?: string;
  onClose?: () => void;
}

export const FeatBrowser: React.FC<FeatBrowserProps> = ({
  context,
  preset,
  lockedKinds,
  embedded,
  slotLevel,
  ignoreDedicationLock,
  freeArchetype,
  poolFilter,
  onPick,
  pickLabel = 'Add',
  pickedNames = [],
  title = 'Feat browser',
  onClose,
}) => {
  const interpreted=useContext(DmInterpretedChoiceContext);
  const maxLevel = slotLevel ?? context?.level ?? 20;
  const initial: FeatQuery = useMemo(
    () => ({
      ...DEFAULT_FEAT_QUERY,
      levelMax: maxLevel,
      eligibility: context ? 'eligible' : 'all',
      ...preset,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [q, setQ] = useState<FeatQuery>(initial);
  const [showFilters, setShowFilters] = useState(false);
  const page = embedded ? 15 : PAGE;
  const [limit, setLimit] = useState(page);
  const [expanded, setExpanded] = useState<string | null>(null);
  const set = (patch: Partial<FeatQuery>) => {
    setQ((prev) => ({ ...prev, ...patch }));
    setLimit(page);
  };

  if (!FEAT_TRAITS) {
    const all = listCompendiumFeats();
    FEAT_TRAITS = Array.from(new Set(all.flatMap((f) => f.t))).sort();
    FEAT_SOURCES = listSources(all);
    ARCHETYPES = listArchetypeNames();
  }

  const pool = useMemo(() => (poolFilter||interpreted ? listCompendiumFeats(poolFilter,{dmInterpreted:interpreted}) : undefined), [poolFilter,interpreted]);
  // Defer filtering so typing stays responsive with thousands of feats.
  const deferredQ = useDeferredValue(q);
  const results: FeatResult[] = useMemo(
    () => {
      const found = filterFeats(deferredQ, context, { pool, slotLevel: maxLevel, ignoreDedicationLock, freeArchetype });
      // Several fixed kinds read as groups, in the order the caller gave them.
      return lockedKinds && deferredQ.kinds.length > 1 ? found.sort((a, b) => deferredQ.kinds.indexOf(a.kind) - deferredQ.kinds.indexOf(b.kind)) : found;
    },
    [deferredQ, context, pool, maxLevel, ignoreDedicationLock, freeArchetype, lockedKinds]
  );
  /** Feats of this level the character does not qualify for yet, so a short list explains itself. */
  const unqualified = useMemo(
    () => embedded && context && deferredQ.eligibility === 'eligible'
      ? filterFeats({ ...deferredQ, eligibility: 'all' }, context, { pool, slotLevel: maxLevel, ignoreDedicationLock, freeArchetype }).length - results.length : 0,
    [embedded, deferredQ, context, pool, maxLevel, ignoreDedicationLock, freeArchetype, results]
  );
  const traitSuggestions = useMemo(() => topTraits(results.map((r) => r.feat), q.traits), [results, q.traits]);
  const pickedSet = useMemo(() => new Set(pickedNames.map(normalizeRulesName)), [pickedNames]);
  const kindCounts = useMemo(() => {
    const m = new Map<FeatKind, number>();
    for (const r of results) m.set(r.kind, (m.get(r.kind) ?? 0) + 1);
    return m;
  }, [results]);

  const activeFilterCount =
    q.actions.length +
    q.traits.length +
    q.rarities.length +
    (q.className !== 'any' ? 1 : 0) +
    (q.archetype !== 'any' ? 1 : 0) +
    (q.source !== 'all' && q.source !== 'core' ? 1 : 0) +
    (q.remasterOnly ? 1 : 0) +
    (q.levelMin > 0 ? 1 : 0) +
    (q.levelMax < maxLevel ? 1 : 0) +
    (q.searchRules ? 1 : 0);

  return (
    <div className="rounded-lg border border-white/15 bg-[#141822] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#E5B85C]">{title}</span>
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[#9CA3AF] tabular-nums">{results.length} match</span>
          {onClose && (
            <button type="button" onClick={onClose} className="p-1 text-[#9CA3AF] hover:text-white" title="Close">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1.5">
        <SearchBox
          value={q.text}
          onChange={(text) => set({ text })}
          placeholder='Search names & traits (use "quotes" for phrases)'
          autoFocus={!embedded}
        />
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 min-h-[40px] rounded-md border text-xs ${
            showFilters || activeFilterCount ? 'border-[#D4A24C]/60 text-[#E5B85C]' : 'border-white/15 text-[#B4BAC6]'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>{activeFilterCount ? `Filters (${activeFilterCount})` : 'Filters'}</span>
        </button>
      </div>

      {/* Always-visible quick filters: feat type and eligibility */}
      <div className="flex flex-wrap items-center gap-1">
        {!lockedKinds && (Object.keys(KIND_LABELS) as FeatKind[]).filter((k) => k !== 'bonus' || kindCounts.get(k)).map((k) => (
          <FilterChip
            key={k}
            active={q.kinds.includes(k)}
            onClick={() => set({ kinds: toggle(q.kinds, k) })}
          >
            {KIND_LABELS[k]}
            {!q.kinds.length || q.kinds.includes(k) ? (
              <span className="ml-1 tabular-nums opacity-70">{kindCounts.get(k) ?? 0}</span>
            ) : null}
          </FilterChip>
        ))}
        <FilterChip
          active={q.source === 'core'}
          onClick={() =>
            q.source === 'core'
              ? set({ source: 'all', rarities: q.rarities.join() === 'common' ? [] : q.rarities })
              : set({ source: 'core' })
          }
          title="Only Player Core 1 & 2 (common feats in the builder). Turn off to see every book, uncommon and rare included."
        >
          Core books only
        </FilterChip>
        {context && (
          <FilterChip
            active={q.eligibility === 'eligible'}
            onClick={() => set({ eligibility: q.eligibility === 'eligible' ? 'all' : 'eligible' })}
            title="Hide feats whose level, class, ancestry or prerequisites the character doesn't meet"
          >
            <Check className="w-3 h-3 inline -mt-0.5 mr-0.5" />
            Eligible only
          </FilterChip>
        )}
      </div>

      {showFilters && (
        <div className="space-y-1.5 rounded-md border border-white/10 bg-[#11141B]/60 p-2">
          <Row label="Actions">
            <ActionChips value={q.actions} onChange={(actions) => set({ actions })} />
          </Row>
          <Row label="Level">
            <select
              value={q.levelMin}
              onChange={(e) => set({ levelMin: Number(e.target.value) })}
              className="px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
            >
              {Array.from({ length: 21 }, (_, i) => i).map((l) => (
                <option key={l} value={l}>
                  from {l}
                </option>
              ))}
            </select>
            <select
              value={q.levelMax}
              onChange={(e) => set({ levelMax: Number(e.target.value) })}
              className="px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
            >
              {Array.from({ length: 21 }, (_, i) => i).map((l) => (
                <option key={l} value={l}>
                  to {l}
                </option>
              ))}
            </select>
            {[maxLevel, Math.max(1, maxLevel - 1)].filter((v, i, a) => a.indexOf(v) === i).map((l) => (
              <FilterChip key={l} active={q.levelMin === l && q.levelMax === l} onClick={() => set({ levelMin: l, levelMax: l })}>
                Exactly {l}
              </FilterChip>
            ))}
          </Row>
          <Row label="Class">
            <select
              value={q.className}
              onChange={(e) => set({ className: e.target.value })}
              className="px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6] capitalize"
            >
              <option value="any">Any class</option>
              {CLASS_NAMES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={q.archetype}
              onChange={(e) => set({ archetype: e.target.value })}
              className="px-2 py-1 min-h-[30px] max-w-[11rem] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
            >
              <option value="any">Any archetype</option>
              {ARCHETYPES!.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </Row>
          <Row label="Rarity">
            {(['common', 'uncommon', 'rare'] as const).map((r) => (
              <FilterChip key={r} active={q.rarities.includes(r)} onClick={() => set({ rarities: toggle(q.rarities, r) })}>
                {r}
              </FilterChip>
            ))}
          </Row>
          <Row label="Source">
            <SourceSelect value={q.source} sources={FEAT_SOURCES!} onChange={(source) => set({ source })} />
            <FilterChip active={q.remasterOnly} onClick={() => set({ remasterOnly: !q.remasterOnly })} title="Hide legacy (pre-remaster) printings">
              Remaster only
            </FilterChip>
          </Row>
          <Row label="Traits">
            <TraitPicker
              selected={q.traits}
              suggestions={traitSuggestions}
              onChange={(traits) => set({ traits })}
              listId="feat-browser-traits"
              allTraits={FEAT_TRAITS!}
            />
          </Row>
          <Row label="Options">
            <FilterChip active={q.searchRules} onClick={() => set({ searchRules: !q.searchRules })} title="Also search rules text">
              Search rules text
            </FilterChip>
            {context && (
              <FilterChip active={!q.hideOwned} onClick={() => set({ hideOwned: !q.hideOwned })}>
                Show feats I have
              </FilterChip>
            )}
            <select
              value={q.sort}
              onChange={(e) => set({ sort: e.target.value as FeatQuery['sort'] })}
              className="px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
            >
              <option value="relevance">Sort: best match</option>
              <option value="level-desc">Sort: level, high first</option>
              <option value="level-asc">Sort: level, low first</option>
              <option value="name">Sort: name</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setQ(initial);
                setLimit(page);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded text-[11px] text-[#9CA3AF] hover:text-white"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </Row>
        </div>
      )}

      <div className={embedded ? 'space-y-1' : 'space-y-1 max-h-[26rem] overflow-y-auto overscroll-contain pr-0.5'}>
        {results.length === 0 && (
          <p className="text-[11px] text-[#9CA3AF] p-2">
            No feats match.{' '}
            {q.eligibility === 'eligible' && context ? 'Turn off "Eligible only" to see feats the character does not qualify for yet.' : ''}
          </p>
        )}
        {results.slice(0, limit).map((r) => {
          const f = r.feat;
          const key = f.n;
          const open = expanded === key;
          const picked = pickedSet.has(normalizeRulesName(f.n))&&!isRepeatableCreatedCasterGrant(f)&&!retakenGeneralFeat(f.n);
          const st = r.eligibility?.status;
          return (
            <div
              key={key}
              className={`rounded-md border text-xs ${
                st === 'blocked' ? 'border-[#E26A66]/30 bg-[#E26A66]/5' : 'border-white/10 bg-[#11141B]'
              }`}
            >
              <div className="flex items-start gap-2 px-2.5 py-2">
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : key)}
                  className="flex-1 min-w-0 text-left"
                  aria-expanded={open}
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <SupportDot kind="feat" name={f.n} sourceId={f.sourceId}/>
                    <span className="font-semibold text-[#F3F4F6]">{f.n}</span>
                    <ActionGlyph value={f.a} />
                    <span className="text-[10px] text-[#9CA3AF] tabular-nums">
                      {KIND_LABELS[r.kind]} {f.l}
                    </span>
                    {st === 'check' && (
                      <span className="text-[10px] text-[#E5B85C]" title={r.eligibility!.reasons.join('\n')}>
                        · verify
                      </span>
                    )}
                    {open ? <ChevronUp className="w-3 h-3 text-[#9CA3AF]" /> : <ChevronDown className="w-3 h-3 text-[#9CA3AF]" />}
                  </div>
                  {f.pre && <div className="text-[10px] text-[#9CA3AF] truncate">Prereq: {f.pre}</div>}
                  {st === 'blocked' && (
                    <div className="text-[10px] text-[#E26A66]">{r.eligibility!.reasons.join(' · ')}</div>
                  )}
                </button>
                <button
                  type="button"
                  disabled={picked}
                  onClick={() => onPick(f)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md text-[11px] font-semibold shrink-0 ${
                    picked
                      ? 'bg-[#62C38E]/15 text-[#62C38E]'
                      : st === 'blocked'
                      ? 'bg-white/5 text-[#B4BAC6] hover:bg-white/10'
                      : 'bg-[#D4A24C]/20 text-[#E5B85C] hover:bg-[#D4A24C] hover:text-[#11141B]'
                  }`}
                  title={st === 'blocked' ? 'Character does not meet the requirements (GM can still allow it)' : undefined}
                >
                  {picked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {picked ? 'Added' : pickLabel}
                </button>
              </div>
              {open && (
                <div className="px-2.5 pb-2.5 space-y-1.5 border-t border-white/5 pt-2">
                  <TraitList traits={f.t} rarity={f.ra} />
                  {f.fr && <div className="text-[11px] text-[#B4BAC6]">Frequency: {f.fr}</div>}
                  {f.tr && <div className="text-[11px] text-[#B4BAC6]">Trigger: {f.tr}</div>}
                  {f.rq && <div className="text-[11px] text-[#B4BAC6]">Requirements: {f.rq}</div>}
                  {st === 'check' && (
                    <div className="text-[11px] text-[#E5B85C]">{r.eligibility!.reasons.join(' · ')}</div>
                  )}
                  <RulesText text={f.d} />
                  <div className="text-[10px] text-[#6B7280]">{f.src}{f.rm ? ' (remastered)' : ''}</div>
                </div>
              )}
            </div>
          );
        })}
        {results.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((l) => l + page)}
            className="w-full py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-[#B4BAC6]"
          >
            Show {Math.min(page, results.length - limit)} more of {results.length - limit}
          </button>
        )}
        {unqualified > 0 && (
          <button type="button" onClick={() => set({ eligibility: 'all' })} className="w-full py-2 min-h-[44px] rounded-md border border-white/15 text-xs text-[#E5B85C]">
            {unqualified} more need something this character lacks. Show them
          </button>
        )}
      </div>
    </div>
  );
};

const SourceSelect: React.FC<{
  value: string;
  sources: Array<[string, number]>;
  onChange: (v: string) => void;
}> = ({ value, sources, onChange }) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value)}
    className="px-2 py-1 min-h-[30px] max-w-[14rem] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
  >
    <option value="all">All books</option>
    <option value="core">Core books (Player Core 1 & 2)</option>
    {sources.map(([s, n]) => (
      <option key={s} value={s}>
        {s.replace(/^Pathfinder /, '')} ({n})
      </option>
    ))}
  </select>
);

// ---------------------------------------------------------------------------
// Spell browser
// ---------------------------------------------------------------------------

let SPELL_TRAITS: string[] | null = null;
let SPELL_SOURCES: Array<[string, number]> | null = null;

const DEFENSE_LABELS: Record<SpellDefense, string> = {
  attack: 'Spell attack',
  fortitude: 'Fortitude',
  reflex: 'Reflex',
  will: 'Will',
  none: 'No save',
};

export interface SpellBrowserProps {
  preset?: Partial<SpellQuery>;
  /** Hide the tradition chips (e.g. a cleric only ever picks divine spells). */
  lockTraditions?: boolean;
  /** Highest rank to offer in the rank chips. */
  maxRank?: number;
  /** Spells already in the list being built. */
  ownedNames?: string[];
  onPick: (spell: CompendiumSpell) => void;
  pickLabel?: string;
  title?: string;
  onClose?: () => void;
}

export const SpellBrowser: React.FC<SpellBrowserProps> = ({
  preset,
  lockTraditions,
  maxRank = 10,
  ownedNames = [],
  onPick,
  pickLabel = 'Add',
  title = 'Spell browser',
  onClose,
}) => {
  const interpreted=useContext(DmInterpretedChoiceContext);
  const initial: SpellQuery = useMemo(() => ({ ...DEFAULT_SPELL_QUERY, ...preset }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [q, setQ] = useState<SpellQuery>(initial);
  const [showFilters, setShowFilters] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [expanded, setExpanded] = useState<string | null>(null);
  const set = (patch: Partial<SpellQuery>) => {
    setQ((prev) => ({ ...prev, ...patch }));
    setLimit(PAGE);
  };
  if (!SPELL_TRAITS) {
    const all = listCompendiumSpells();
    SPELL_TRAITS = Array.from(new Set(all.flatMap((s) => s.t))).sort();
    SPELL_SOURCES = listSources(all);
  }
  const owned = useMemo(() => new Set(ownedNames.map(normalizeRulesName)), [ownedNames]);
  const deferredQ = useDeferredValue(q);
  const results = useMemo(() => filterSpells(deferredQ, owned,interpreted), [deferredQ, owned,interpreted]);
  const traitSuggestions = useMemo(
    () => topTraits(results.map((r) => r.spell), [...q.traits, 'cantrip', 'focus', 'concentrate', 'manipulate']),
    [results, q.traits]
  );
  const rankOptions = Array.from({ length: Math.min(10, maxRank) + 1 }, (_, i) => i);
  const activeFilterCount =
    q.actions.length + q.defenses.length + q.traits.length + q.rarities.length + (q.source !== 'all' ? 1 : 0) + (q.remasterOnly ? 1 : 0) + (q.searchRules ? 1 : 0);

  return (
    <div className="rounded-lg border border-white/15 bg-[#141822] p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#E5B85C]">{title}</span>
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-[#9CA3AF] tabular-nums">{results.length} match</span>
          {onClose && (
            <button type="button" onClick={onClose} className="p-1 text-[#9CA3AF] hover:text-white" title="Close">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      <div className="flex gap-1.5">
        <SearchBox value={q.text} onChange={(text) => set({ text })} placeholder="Search spell names & traits" autoFocus />
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 min-h-[40px] rounded-md border text-xs ${
            showFilters || activeFilterCount ? 'border-[#D4A24C]/60 text-[#E5B85C]' : 'border-white/15 text-[#B4BAC6]'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>{activeFilterCount ? `Filters (${activeFilterCount})` : 'Filters'}</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {rankOptions.map((r) => (
          <FilterChip key={r} active={q.ranks.includes(r)} onClick={() => set({ ranks: toggle(q.ranks, r) })}>
            {r === 0 ? 'Cantrip' : `R${r}`}
          </FilterChip>
        ))}
        {!lockTraditions &&
          (['arcane', 'divine', 'occult', 'primal'] as SpellTradition[]).map((t) => (
            <FilterChip key={t} active={q.traditions.includes(t)} onClick={() => set({ traditions: toggle(q.traditions, t) })}>
              <span className="capitalize">{t}</span>
            </FilterChip>
          ))}
      </div>
      {showFilters && (
        <div className="space-y-1.5 rounded-md border border-white/10 bg-[#11141B]/60 p-2">
          <Row label="Kind">
            {(['cantrip', 'spell', 'focus'] as SpellKind[]).map((k) => (
              <FilterChip key={k} active={q.kinds.includes(k)} onClick={() => set({ kinds: toggle(q.kinds, k) })}>
                <span className="capitalize">{k}</span>
              </FilterChip>
            ))}
          </Row>
          <Row label="Cast">
            <ActionChips value={q.actions} onChange={(actions) => set({ actions })} keys={['1', '2', '3', 'r', 'f', 'v']} />
          </Row>
          <Row label="Defense">
            {(Object.keys(DEFENSE_LABELS) as SpellDefense[]).map((d) => (
              <FilterChip key={d} active={q.defenses.includes(d)} onClick={() => set({ defenses: toggle(q.defenses, d) })}>
                {DEFENSE_LABELS[d]}
              </FilterChip>
            ))}
          </Row>
          <Row label="Rarity">
            {(['common', 'uncommon', 'rare'] as const).map((r) => (
              <FilterChip key={r} active={q.rarities.includes(r)} onClick={() => set({ rarities: toggle(q.rarities, r) })}>
                {r}
              </FilterChip>
            ))}
          </Row>
          <Row label="Source">
            <SourceSelect value={q.source} sources={SPELL_SOURCES!} onChange={(source) => set({ source })} />
            <FilterChip active={q.remasterOnly} onClick={() => set({ remasterOnly: !q.remasterOnly })}>
              Remaster only
            </FilterChip>
          </Row>
          <Row label="Traits">
            <TraitPicker
              selected={q.traits}
              suggestions={traitSuggestions}
              onChange={(traits) => set({ traits })}
              listId="spell-browser-traits"
              allTraits={SPELL_TRAITS!}
            />
          </Row>
          <Row label="Options">
            <FilterChip active={q.searchRules} onClick={() => set({ searchRules: !q.searchRules })}>
              Search rules text
            </FilterChip>
            <FilterChip active={!q.hideOwned} onClick={() => set({ hideOwned: !q.hideOwned })}>
              Show spells I have
            </FilterChip>
            <select
              value={q.sort}
              onChange={(e) => set({ sort: e.target.value as SpellQuery['sort'] })}
              className="px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
            >
              <option value="relevance">Sort: best match</option>
              <option value="rank-desc">Sort: rank, high first</option>
              <option value="rank-asc">Sort: rank, low first</option>
              <option value="name">Sort: name</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setQ(initial);
                setLimit(PAGE);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded text-[11px] text-[#9CA3AF] hover:text-white"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </Row>
        </div>
      )}
      <div className="space-y-1 max-h-[26rem] overflow-y-auto overscroll-contain pr-0.5">
        {results.length === 0 && <p className="text-[11px] text-[#9CA3AF] p-2">No spells match.</p>}
        {results.slice(0, limit).map((r) => {
          const s = r.spell;
          const open = expanded === s.n;
          return (
            <div key={s.n} className="rounded-md border border-white/10 bg-[#11141B] text-xs">
              <div className="flex items-start gap-2 px-2.5 py-2">
                <button type="button" onClick={() => setExpanded(open ? null : s.n)} className="flex-1 min-w-0 text-left" aria-expanded={open}>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <SupportDot kind="spell" name={s.n} sourceId={s.sourceId}/>
                    <span className="font-semibold text-[#F3F4F6]">{s.n}</span>
                    <span className="text-[10px] font-mono text-[#E5B85C]">{r.kind === 'cantrip' ? 'Cantrip' : r.kind === 'focus' ? `Focus ${s.r}` : `R${s.r}`}</span>
                    <ActionGlyph value={s.a} />
                    {s.ra && <span className="text-[10px] text-[#F0A46C] capitalize">{s.ra}</span>}
                    {open ? <ChevronUp className="w-3 h-3 text-[#9CA3AF]" /> : <ChevronDown className="w-3 h-3 text-[#9CA3AF]" />}
                  </div>
                  <div className="text-[10px] text-[#9CA3AF] truncate">
                    {[s.tr.join('/'), s.sv ? `${s.b ? 'basic ' : ''}${s.sv}` : s.atk ? 'spell attack' : null, s.rng, s.ar ? `${s.ar.v}-ft ${s.ar.t}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </button>
                <button
                  type="button"
                  disabled={r.owned}
                  onClick={() => onPick(s)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md text-[11px] font-semibold shrink-0 ${
                    r.owned ? 'bg-[#62C38E]/15 text-[#62C38E]' : 'bg-[#D4A24C]/20 text-[#E5B85C] hover:bg-[#D4A24C] hover:text-[#11141B]'
                  }`}
                >
                  {r.owned ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {r.owned ? 'Added' : pickLabel}
                </button>
              </div>
              {open && (
                <div className="px-2.5 pb-2.5 space-y-1.5 border-t border-white/5 pt-2">
                  <TraitList traits={s.t} rarity={s.ra} />
                  {s.tg && <div className="text-[11px] text-[#B4BAC6]">Targets: {s.tg}</div>}
                  {s.du && <div className="text-[11px] text-[#B4BAC6]">Duration: {s.du}</div>}
                  <RulesText text={s.d} />
                  <div className="text-[10px] text-[#6B7280]">{s.src}{s.rm ? ' (remastered)' : ''}</div>
                </div>
              )}
            </div>
          );
        })}
        {results.length > limit && (
          <button
            type="button"
            onClick={() => setLimit((l) => l + PAGE)}
            className="w-full py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-[#B4BAC6]"
          >
            Show {Math.min(PAGE, results.length - limit)} more of {results.length - limit}
          </button>
        )}
      </div>
    </div>
  );
};
