export interface PickerOption {
  value: string;
  label: string;
  /** Short text at the end of the first line, such as the boosts. `spoken` says it in full. */
  badge?: { text: string; spoken: string };
  /** Second line in the list, also searched. */
  detail?: string;
  /** Searched, but not shown on the row. */
  keywords?: string;
  /** What each filter matches this option on. */
  tags?: Readonly<Record<string, string | readonly string[]>>;
}
/** A heading shows as a drop-down. `chips` shows a button for each value instead, in that order: several can be on, and an option must match them all. */
export type PickerFilter = string | { heading: string; chips: readonly string[] };
export type PickerChoice = Readonly<Record<string, readonly string[]>>;

const values = (option: PickerOption, tag: string) => { const v = option.tags?.[tag]; return v === undefined ? [] : typeof v === 'string' ? [v] : v; };

export const tagValues = (options: readonly PickerOption[], tag: string) =>
  [...new Set(options.flatMap((o) => values(o, tag)))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

export function pickerMatches(options: readonly PickerOption[], text: string, chosen: PickerChoice): PickerOption[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean), active = Object.entries(chosen).filter(([, v]) => v.length);
  return options.filter((o) => {
    const searched = words.length ? [o.label, o.detail, o.keywords].join(' ').toLowerCase() : '';
    return words.every((w) => searched.includes(w)) && active.every(([tag, wanted]) => { const has = values(o, tag); return wanted.every((v) => has.includes(v)); });
  });
}
/** How many options each value of a filter would leave, given the search and the other filters. Chips add to those already on. */
export function valueCounts(options: readonly PickerOption[], text: string, chosen: PickerChoice, tag: string, adds: boolean): Map<string, number> {
  const counts = new Map<string, number>();
  for (const o of pickerMatches(options, text, adds ? chosen : { ...chosen, [tag]: [] })) for (const v of new Set(values(o, tag))) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
}
