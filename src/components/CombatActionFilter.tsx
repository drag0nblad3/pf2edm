import React from 'react';
import { Search, Star, X } from 'lucide-react';
import { ACTION_COST_GLYPHS, ACTION_COST_LABELS, ActionCostKey, ActionListQuery } from '../lib/rulesFilter';

const PIN_KEY = 'pf2edm_pinned_actions_v1';

/** Pinned combat actions per character (a per-device convenience, so browser storage is fine). */
export function loadPinnedActions(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

export function savePinnedActions(pins: Record<string, string[]>) {
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify(pins));
  } catch {
    // storage unavailable: pins last for this visit only
  }
}

export const PinButton: React.FC<{ pinned: boolean; onToggle: () => void }> = ({ pinned, onToggle }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    title={pinned ? 'Unpin' : 'Pin to top'}
    aria-pressed={pinned}
    className="p-1 shrink-0 cursor-pointer"
  >
    <Star className={`w-3.5 h-3.5 ${pinned ? 'fill-[#E5B85C] text-[#E5B85C]' : 'text-[#6B7280] hover:text-[#B4BAC6]'}`} />
  </button>
);

/**
 * Compact search + filter bar for the in-combat Feats and Spells tabs. Designed for the
 * narrow action dock: one search row, one row of toggle chips.
 */
export const CombatActionFilter: React.FC<{
  query: ActionListQuery;
  onChange: (q: ActionListQuery) => void;
  actionKeys: ActionCostKey[];
  /** Spell ranks present (0 = cantrip, -1 = focus). Omit for feats. */
  ranks?: number[];
  shown: number;
  total: number;
  placeholder: string;
}> = ({ query, onChange, actionKeys, ranks, shown, total, placeholder }) => {
  const set = (patch: Partial<ActionListQuery>) => onChange({ ...query, ...patch });
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const chip = (active: boolean) =>
    `px-1.5 py-0.5 min-h-[26px] rounded border text-[10px] whitespace-nowrap cursor-pointer ${
      active ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'bg-[#11141B] border-white/15 text-[#B4BAC6]'
    }`;
  const filtered =
    query.text || query.actions.length || query.ranks.length || query.usableOnly;
  return (
    <div className="space-y-1 pb-1 border-b border-white/5">
      <div className="relative">
        <Search className="w-3 h-3 text-[#9CA3AF] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query.text}
          onChange={(e) => set({ text: e.target.value })}
          placeholder={placeholder}
          className="w-full pl-6 pr-14 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
        />
        <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[9px] text-[#6B7280] tabular-nums">
          {shown}/{total}
        </span>
        {filtered ? (
          <button
            type="button"
            onClick={() => onChange({ text: '', actions: [], ranks: [], usableOnly: false })}
            className="absolute right-1 top-1/2 -translate-y-1/2 p-0.5 text-[#9CA3AF] hover:text-white cursor-pointer"
            title="Clear filters"
          >
            <X className="w-3 h-3" />
          </button>
        ) : null}
      </div>
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        <button type="button" className={chip(query.usableOnly)} onClick={() => set({ usableOnly: !query.usableOnly })}>
          Usable now
        </button>
        {actionKeys.map((k) => (
          <button
            key={k}
            type="button"
            title={ACTION_COST_LABELS[k]}
            className={chip(query.actions.includes(k))}
            onClick={() => set({ actions: toggle(query.actions, k) })}
          >
            {k === 'v' ? '1–3' : ACTION_COST_GLYPHS[k]}
          </button>
        ))}
        {ranks?.map((r) => (
          <button key={r} type="button" className={chip(query.ranks.includes(r))} onClick={() => set({ ranks: toggle(query.ranks, r) })}>
            {r === 0 ? 'C' : r === -1 ? 'Focus' : `R${r}`}
          </button>
        ))}
      </div>
    </div>
  );
};
