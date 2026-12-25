import {normalizeRulesName} from './pf2eRulesCompendium';

/** How much of an option plays: every rule, some of them, or none yet. Worked out from the app's own code at build
 * time by scripts/option-support, never written by hand. */
export type SupportStatus = 'complete' | 'partial' | 'none';
export type SupportKind = 'feat' | 'spell' | 'item' | 'ancestry' | 'heritage' | 'background' | 'class' | 'subclass' | 'feature' | 'familiar' | 'tactic' | 'companion';
export type SupportData = Partial<Record<SupportKind, Record<SupportStatus, string[]>>>;

/** The mark is a shape as well as a color, so it also reads without color, and it is text because the picker
 * a phone opens for a drop-down shows no styling. */
export const SUPPORT: Record<SupportStatus, {mark: string; label: string; detail: string; color: string}> = {
  complete: {mark: '🟢', label: 'Complete', detail: 'Every rule of this option was checked and plays in the game.', color: '#62C38E'},
  partial: {mark: '🔶', label: 'Partly or mostly works', detail: 'It works in play, but some of its rules may be missing or have not all been checked.', color: '#F0A46C'},
  none: {mark: '🟥', label: 'Not yet functional', detail: 'You can choose it, but the game does not play its rules yet.', color: '#E26A66'},
};
export const SUPPORT_ORDER: readonly SupportStatus[] = ['complete', 'partial', 'none'];

export function foldSupport(rows: ReadonlyMap<SupportKind, ReadonlyMap<string, SupportStatus>>): SupportData {
  const out: SupportData = {};
  for (const [kind, names] of rows) {
    const lists: Record<SupportStatus, string[]> = {complete: [], partial: [], none: []};
    for (const [name, status] of names) lists[status].push(name);
    for (const list of Object.values(lists)) list.sort();
    out[kind] = lists;
  }
  return out;
}

let table = new Map<string, SupportStatus>();
export function installOptionSupport(data: SupportData) {
  table = new Map(Object.entries(data).flatMap(([kind, lists]) => SUPPORT_ORDER.flatMap((status) => (lists?.[status] ?? []).map((name) => [kind + '|' + name, status] as const))));
}

/** Undefined when the option is not in the catalog (a table of its own, or something a player typed). */
export function optionSupport(kind: SupportKind, name: string): SupportStatus | undefined {
  const key = normalizeRulesName(name), at = (n: string) => table.get(kind + '|' + n);
  // Supplies are also sold as "Minor Healing Potion", printed as "Healing Potion (Minor)".
  const tiered = key.replace(/^(minor|lesser|moderate|greater|major|true|supreme) (.+)$/, '$2 ($1)');
  return at(key) ?? at(tiered) ?? at(key.replace(/\s*\([^)]*\)\s*$/, ''));
}
/** The mark and a space, for the text of an <option>; empty when the status is unknown. */
export function supportMark(kind: SupportKind, name: string): string {
  const status = optionSupport(kind, name);
  return status ? SUPPORT[status].mark + ' ' : '';
}
