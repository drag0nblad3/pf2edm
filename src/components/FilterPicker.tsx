import { ChevronDown, Search } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

export interface PickerOption {
  value: string;
  label: string;
  /** Second line in the list, also searched. */
  detail?: string;
  /** What each filter matches this option on. */
  tags?: Readonly<Record<string, string | readonly string[]>>;
}

const PAGE = 20;
const box = 'rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]';
const values = (option: PickerOption, tag: string) => { const v = option.tags?.[tag]; return v === undefined ? [] : typeof v === 'string' ? [v] : v; };
const sortKey = (label: string) => label.replace(/^[^\p{L}\p{N}]+/u, '');

/** One choice from a list too long for a drop-down: search by name, narrow by filter, then tap. */
export function FilterPicker({ label, value, options, filters, onChange, placeholder = 'Choose', disabled }: {
  label: string;
  value: string;
  options: readonly PickerOption[];
  /** Tag to heading. A filter only shows when it can narrow the list. */
  filters: Readonly<Record<string, string>>;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [limit, setLimit] = useState(PAGE);
  const sorted = useMemo(() => [...options].sort((a, b) => {
    if ((a.value === '') !== (b.value === '')) return a.value === '' ? -1 : 1;
    return sortKey(a.label).localeCompare(sortKey(b.label), undefined, { sensitivity: 'base', numeric: true });
  }), [options]);
  const choices = useMemo(() => Object.entries(filters).map(([tag, heading]) => ({
    tag, heading, all: [...new Set(sorted.flatMap((o) => values(o, tag)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
  })).filter((c) => c.all.length > 1), [sorted, filters]);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const active = choices.filter((c) => c.all.includes(chosen[c.tag]));
  const shown = open ? sorted.filter((o) => {
    const searched = `${o.label} ${o.detail ?? ''}`.toLowerCase();
    return words.every((w) => searched.includes(w)) && active.every((c) => values(o, c.tag).includes(chosen[c.tag]));
  }) : [];
  const current = sorted.find((o) => o.value === value);
  const pick = (next: string) => { onChange(next); setOpen(false); };
  return (
    <div className="space-y-1">
      <span id={id + 'label'} className="block text-xs font-medium text-[#B4BAC6]">{label}</span>
      <button type="button" id={id} disabled={disabled} aria-expanded={open} aria-labelledby={`${id}label ${id}`} onClick={() => setOpen((o) => !o)}
        className={`${box} flex w-full min-h-[44px] items-center justify-between gap-2 px-3 py-2 text-left`}>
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
          {choices.length > 0 && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {choices.map((c) => (
              <select key={c.tag} aria-label={c.heading} value={active.includes(c) ? chosen[c.tag] : ''}
                onChange={(e) => { setChosen((prev) => ({ ...prev, [c.tag]: e.target.value })); setLimit(PAGE); }}
                className={`${box} min-h-[44px] w-full min-w-0 px-2 ${active.includes(c) ? 'border-[#D4A24C]' : ''}`}>
                <option value="">{c.heading}: any</option>
                {c.all.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            ))}
          </div>}
          <div className="flex min-h-[32px] items-center justify-between text-xs text-[#B4BAC6]">
            <span className="tabular-nums" role="status">{shown.length} of {options.length}</span>
            {(active.length > 0 || text) && <button type="button" onClick={() => { setChosen({}); setText(''); setLimit(PAGE); }} className="px-2 py-2 text-[#E5B85C]">Clear filters</button>}
          </div>
          <ul className="space-y-1" aria-label={`${label} options`}>
            {shown.slice(0, limit).map((o) => (
              <li key={o.value}>
                <button type="button" aria-pressed={o.value === value} onClick={() => pick(o.value)}
                  className={`w-full min-h-[44px] rounded-md border px-3 py-2 text-left text-sm text-[#F3F4F6] ${o.value === value ? 'border-[#D4A24C] bg-[#D4A24C]/15' : 'border-white/10 bg-[#11141B] hover:bg-white/5'}`}>
                  {o.label}
                  {o.detail && <span className="block text-xs text-[#B4BAC6]">{o.detail}</span>}
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="text-sm text-[#B4BAC6]">Nothing matches. Clear a filter or change the search.</p>}
          {shown.length > limit && <button type="button" onClick={() => setLimit((l) => l + PAGE)} className={`${box} min-h-[44px] w-full`}>Show {Math.min(PAGE, shown.length - limit)} more</button>}
        </div>
      )}
    </div>
  );
}
