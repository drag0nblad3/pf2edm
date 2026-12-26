import {normalizeRulesName} from './pf2eRulesCompendium';

/** Rules text by name for what the feat, spell and equipment lists do not hold. Built by scripts/rules-glossary.mjs. */
export type GlossaryKind = 'condition' | 'action' | 'feature' | 'class' | 'ancestry' | 'heritage' | 'background' | 'deity' | 'trait';
type GlossaryRow = [name: string, text: string, source?: string, traits?: string[], cost?: string, level?: number];
export type GlossaryData = Partial<Record<GlossaryKind, GlossaryRow[]>>;
export interface GlossaryEntry {name: string; text: string; source: string; traits: readonly string[]; cost: string; level: number}

let table = new Map<string, GlossaryRow>();
export function installRulesGlossary(data: GlossaryData) {
  table = new Map(Object.entries(data).flatMap(([kind, rows]) => rows.map((row) => [kind + '|' + normalizeRulesName(row[0]), row] as const)));
}
export function glossaryEntry(kind: GlossaryKind, name: string): GlossaryEntry | undefined {
  const row = table.get(kind + '|' + normalizeRulesName(name));
  if (!row) return undefined;
  const [title, text, source = '', traits = [], cost = '', level = 0] = row;
  return {name: title, text, source, traits, cost, level};
}
