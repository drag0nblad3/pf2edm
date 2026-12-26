import { X } from 'lucide-react';
import { useMemo } from 'react';
import { formulaGrantPools, grantedFormulaOptions, withFormulaChoices, type FormulaChoices } from '../lib/campaigns/formulas';
import { formulaFamily } from '../lib/alchemistClass';
import { FORMULA_FILTERS, formulaPick } from '../lib/builderPickerOptions';
import { alchemistBookChoices } from '../lib/characterBuilderChoices';
import { lookupEquipment } from '../lib/equipmentCompendium';
import type { CharacterSheet } from '../types/pf2e';
import type { CharacterBuilderViewContext } from './CharacterBuilder';
import { FilterPicker } from './FilterPicker';

function Chosen({ names, onRemove }: { names: readonly string[]; onRemove: (index: number) => void }) {
  return names.length > 0 && <ul className="flex flex-wrap gap-1.5">{names.map((name, i) => (
    <li key={name}><button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${name}`}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#D4A24C]/60 bg-[#D4A24C]/10 px-3 text-sm text-[#F3F4F6]">{name}<X className="h-4 w-4" /></button></li>
  ))}</ul>;
}

/** Formulas the character's feats and class let the player choose now. */
export function FormulaGrantFields({ pc, choices, onChange }: { pc: CharacterSheet; choices?: FormulaChoices; onChange: (choices: FormulaChoices) => void }) {
  const { base, pools } = useMemo(() => {
    const chosen = withFormulaChoices(pc, choices), before = new Map(formulaGrantPools(pc).map((p) => [p.key, p.chosen]));
    return { base: before, pools: formulaGrantPools(chosen).filter((p) => (before.get(p.key)?.length ?? 0) < p.count)
      .map((p) => ({ ...p, options: p.chosen.length < p.count ? grantedFormulaOptions(chosen, p).map((i) => formulaPick(i, p.byFamily ? formulaFamily(i.n) : i.n)) : [] })) };
  }, [pc, choices]);
  const set = (key: string, ids: string[]) => onChange({ ...choices, [key]: ids });
  return <>{pools.map((p) => {
    const mine = p.chosen.slice(base.get(p.key)?.length ?? 0), room = p.count - (base.get(p.key)?.length ?? 0);
    return <section key={p.key} className="space-y-2" data-testid="formula-pool">
      <h4 className="text-sm font-semibold text-[#E5B85C]">{p.source}: {mine.length} of {room} formulas chosen</h4>
      <Chosen names={mine.map((id) => { const n = lookupEquipment(id)?.n ?? id; return p.byFamily ? formulaFamily(n) : n; })} onRemove={(i) => set(p.key, mine.filter((_, x) => x !== i))} />
      {mine.length < room && <FilterPicker label="Add a formula" placeholder="Choose a formula" value="" filters={FORMULA_FILTERS} options={p.options} onChange={(id) => set(p.key, [...mine, id])} />}
    </section>;
  })}</>;
}

/** Every formula a new character starts with: the alchemist's book, then grants. */
export function BuilderFormulas({ context }: { context: CharacterBuilderViewContext }) {
  const { draft, setDraft, livePreview } = context;
  // The preview already holds the picks; the fields need the character without them.
  const pc = useMemo(() => ({ ...livePreview, grantedFormulas: undefined }), [livePreview]);
  const book = livePreview.formulaBook?.length || draft.className === 'Alchemist' && draft.alchemistFormulas ? alchemistBookChoices(draft) : undefined;
  if (!book && !formulaGrantPools(pc).length) return null;
  const set = (alchemistFormulas: string[]) => setDraft((prev) => ({ ...prev, alchemistFormulas }));
  return <section className="space-y-3 border-t border-white/10 pt-3" aria-label="Formulas">
    <h3 className="font-display text-lg font-bold text-[#F3F4F6]">Formulas</h3>
    {book && <div className="space-y-2" data-testid="alchemist-formulas">
      <h4 className="text-sm font-semibold text-[#E5B85C]">Formula book: {book.chosen.length} of {book.budget} chosen</h4>
      <p className="text-xs text-[#B4BAC6]">{book.fixed.length > 0 && `Your research field adds ${book.fixed.join(' and ')}. `}One formula covers every type of that item.</p>
      <Chosen names={book.chosen} onRemove={(i) => set(book.chosen.filter((_, x) => x !== i))} />
      {book.chosen.length < book.budget && <FilterPicker label="Add a formula" placeholder="Choose a formula" value="" filters={FORMULA_FILTERS}
        options={book.options.map((r) => formulaPick(r, formulaFamily(r.n), formulaFamily(r.n)))} onChange={(f) => set([...book.chosen, f])} />}
    </div>}
    <FormulaGrantFields pc={pc} choices={draft.grantedFormulas} onChange={(grantedFormulas) => setDraft((prev) => ({ ...prev, grantedFormulas }))} />
  </section>;
}
