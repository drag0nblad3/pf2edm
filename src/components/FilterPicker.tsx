import { ChevronDown, Search } from 'lucide-react';
import { useId, useMemo, useRef, useState } from 'react';
import { pickerMatches, tagValues, valueCounts, type PickerFilter, type PickerOption } from '../lib/pickerFilter';

const PAGE = 20;
const box = 'rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]';
const sortKey = (label: string) => label.replace(/^[^\p{L}\p{N}]+/u, '');

/** One choice from a list too long for a drop-down: search by name, narrow by filter, then tap. */
export function FilterPicker({ label, value, options, filters, browse, onChange, placeholder = 'Choose', disabled }: {
  label: string;
  value: string;
  options: readonly PickerOption[];
  /** Tag to heading. A filter only shows when it can narrow the list. */
  filters: Readonly<Record<string, PickerFilter>>;
  /** A filter to open on: its values to tap, in place of the whole list, until something narrows it. */
  browse?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const [all, setAll] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const sorted = useMemo(() => [...options].sort((a, b) => {
    if ((a.value === '') !== (b.value === '')) return a.value === '' ? -1 : 1;
    return sortKey(a.label).localeCompare(sortKey(b.label), undefined, { sensitivity: 'base', numeric: true });
  }), [options]);
  const choices = useMemo(() => Object.entries(filters).map(([tag, filter]) => {
    const all = tagValues(sorted, tag), chips = typeof filter === 'string' ? undefined : filter.chips.filter((v) => all.includes(v));
    return { tag, heading: typeof filter === 'string' ? filter : filter.heading, all: chips ?? all, chips: !!chips };
  }).filter((c) => c.all.length > 1), [sorted, filters]);
  // The options can change while a filter is on, so one that no longer exists is ignored.
  const on = Object.fromEntries(choices.map((c) => [c.tag, (chosen[c.tag] ?? []).filter((v) => c.all.includes(v))]));
  const narrowed = Object.values(on).some((v) => v.length);
  const shown = open ? pickerMatches(sorted, text, on) : [];
  const groups = open && !all && !narrowed && !text.trim() ? choices.find((c) => c.tag === browse) : undefined;
  const groupCounts = groups && valueCounts(sorted, '', on, groups.tag, false);
  const set = (tag: string, next: string[]) => { setChosen((prev) => ({ ...prev, [tag]: next })); setLimit(PAGE); };
  const current = sorted.find((o) => o.value === value);
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
    // The list was long: bring the field back into view.
    requestAnimationFrame(() => trigger.current?.scrollIntoView({ block: 'center' }));
  };
  return (
    <div className="space-y-1">
      <span id={id + 'label'} className="block text-xs font-medium text-[#B4BAC6]">{label}</span>
      <button ref={trigger} type="button" id={id} disabled={disabled} aria-expanded={open} aria-labelledby={`${id}label ${id}`} onClick={() => {
        // A long list opens at the top of the screen, so that its first rows show under the filters.
        if (!open && choices.length > 2) requestAnimationFrame(() => trigger.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
        setOpen(!open);
      }}
        className={`${box} flex w-full min-h-[44px] scroll-mt-24 items-center justify-between gap-2 px-3 py-2 text-left`}>
        <span className={current ? '' : 'text-[#B4BAC6]'}>{current?.label ?? placeholder}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-[#B4BAC6] ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="space-y-2 rounded-md border border-[#D4A24C]/50 bg-[#141822] p-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B4BAC6]" />
            <input type="search" value={text} aria-label={`Search ${label.toLowerCase()}`} placeholder="Search"
              onChange={(e) => { setText(e.target.value); setLimit(PAGE); }} className={`${box} min-h-[44px] w-full pl-9 pr-3`} />
          </div>
          {choices.filter((c) => c.chips).map((c) => {
            const counts = valueCounts(sorted, text, on, c.tag, true);
            return <div key={c.tag} role="group" aria-label={c.heading}>
              <span className="mb-1 block text-xs text-[#B4BAC6]">{c.heading}</span>
              <div className="grid grid-cols-6 gap-1">
                {c.all.map((v) => {
                  const active = on[c.tag].includes(v);
                  return <button key={v} type="button" aria-pressed={active} disabled={!active && !counts.get(v)}
                    onClick={() => set(c.tag, active ? on[c.tag].filter((x) => x !== v) : [...on[c.tag], v])}
                    className={`min-h-[44px] rounded-md border text-xs font-medium disabled:opacity-40 ${active ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#E5B85C]' : 'border-white/15 bg-[#11141B] text-[#F3F4F6]'}`}>{v}</button>;
                })}
              </div>
            </div>;
          })}
          {choices.some((c) => !c.chips) && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {choices.filter((c) => !c.chips).map((c) => {
              const counts = valueCounts(sorted, text, on, c.tag, false), value = on[c.tag][0] ?? '';
              return <select key={c.tag} aria-label={c.heading} value={value} onChange={(e) => set(c.tag, e.target.value ? [e.target.value] : [])}
                className={`${box} min-h-[44px] w-full min-w-0 px-2 ${value ? 'border-[#D4A24C]' : ''}`}>
                <option value="">{c.heading}: any</option>
                {c.all.filter((v) => counts.get(v) || v === value).map((v) => <option key={v} value={v}>{v} ({counts.get(v) ?? 0})</option>)}
              </select>;
            })}
          </div>}
          <div className="flex min-h-[32px] items-center justify-between text-xs text-[#B4BAC6]">
            <span className="tabular-nums" role="status">{groups ? `Browse by ${groups.heading.toLowerCase()}, or filter above` : `${shown.length} of ${options.length}`}</span>
            {(narrowed || text || (all && browse)) && <button type="button" onClick={() => { setAll(false); setChosen({}); setText(''); setLimit(PAGE); }} className="px-2 py-2 text-[#E5B85C]">{browse ? 'Start over' : 'Clear filters'}</button>}
          </div>
          {groups && groupCounts ? <>
            <div role="group" aria-label={`Browse by ${groups.heading.toLowerCase()}`} className="grid grid-cols-2 gap-1 sm:grid-cols-3">
              {groups.all.map((v) => <button key={v} type="button" onClick={() => set(groups.tag, [v])}
                className={`${box} flex min-h-[44px] items-center justify-between gap-2 px-3 text-left`}>
                <span className="min-w-0">{v}</span><span className="text-xs tabular-nums text-[#B4BAC6]">{groupCounts.get(v) ?? 0}</span>
              </button>)}
            </div>
            <button type="button" onClick={() => setAll(true)} className={`${box} min-h-[44px] w-full`}>Show all {options.length}</button>
          </> : <>
            <ul className="space-y-1" aria-label={`${label} options`}>
              {shown.slice(0, limit).map((o) => (
                <li key={o.value}>
                  <button type="button" aria-pressed={o.value === value} onClick={() => pick(o.value)}
                    className={`w-full min-h-[44px] rounded-md border px-3 py-2 text-left text-sm text-[#F3F4F6] ${o.value === value ? 'border-[#D4A24C] bg-[#D4A24C]/15' : 'border-white/10 bg-[#11141B] hover:bg-white/5'}`}>
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0">{o.label}</span>
                      {o.badge && <span className="shrink-0 rounded bg-[#D4A24C]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#E5B85C]"><span aria-hidden="true">{o.badge.text}</span><span className="sr-only">{o.badge.spoken}</span></span>}
                    </span>
                    {o.detail && <span className="block text-xs text-[#B4BAC6]">{o.detail}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p className="text-sm text-[#B4BAC6]">Nothing matches. Clear a filter or change the search.</p>}
            {shown.length > limit && <button type="button" onClick={() => setLimit((l) => l + PAGE)} className={`${box} min-h-[44px] w-full`}>Show {Math.min(PAGE, shown.length - limit)} more</button>}
          </>}
        </div>
      )}
    </div>
  );
}
