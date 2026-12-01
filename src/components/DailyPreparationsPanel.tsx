import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Moon, RotateCcw, Search, Sparkles, Star, Wand2, X } from 'lucide-react';
import type { CharacterSheet, ImportedFeat, SpellcasterProfile } from '../types/pf2e';
import {
  ensurePreparedSlots,
  preparesFromFullList,
  rankedSpells,
  slotRanks,
} from '../lib/spellcasting';
import { dailyPrepOptionsFor, setDailyChoiceFeat } from '../lib/restTracking';
import { classifyImportedFeat } from '../lib/pf2eCompendium';
import { normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { contextFromCharacter } from '../lib/rulesFilter';
import { FeatBrowser, SpellBrowser } from './RulesBrowser';

export interface DailyPrepPatch {
  spellcasters: SpellcasterProfile[];
  feats: ImportedFeat[];
}

interface DailyPreparationsPanelProps {
  characters: CharacterSheet[];
  /** 'daily' after a night's rest; 'manage' from the roster to set up default preparations. */
  mode: 'daily' | 'manage';
  /** Lines describing what the rest restored, shown at the top. */
  restSummary?: string[];
  onSave: (patches: Record<string, DailyPrepPatch>) => void;
  onClose: () => void;
}

type SlotRef = { pcId: string; casterIndex: number; rank: number; slot: number };

export const DailyPreparationsPanel: React.FC<DailyPreparationsPanelProps> = ({
  characters,
  mode,
  restSummary,
  onSave,
  onClose,
}) => {
  const [drafts, setDrafts] = useState<Record<string, DailyPrepPatch>>(() =>
    Object.fromEntries(
      characters.map((pc) => [pc.id, { spellcasters: pc.spellcasters.map(ensurePreparedSlots), feats: pc.feats }])
    )
  );
  const withOptions = useMemo(
    () => characters.map((pc) => ({ pc, opts: dailyPrepOptionsFor(pc) })),
    [characters]
  );
  const [activeId, setActiveId] = useState<string>(
    () =>
      withOptions.find((w) => w.opts.preparedCasters.length || w.opts.featChoices.length)?.pc.id ?? characters[0]?.id ?? ''
  );
  const [editingSlot, setEditingSlot] = useState<SlotRef | null>(null);
  const [choosingFeat, setChoosingFeat] = useState<string | null>(null);
  const [bookSearch, setBookSearch] = useState('');

  const active = withOptions.find((w) => w.pc.id === activeId) ?? withOptions[0];
  if (!active) return null;
  const { pc, opts } = active;
  const draft = drafts[pc.id];

  const updateCaster = (casterIndex: number, fn: (sc: SpellcasterProfile) => SpellcasterProfile) =>
    setDrafts((prev) => ({
      ...prev,
      [pc.id]: {
        ...prev[pc.id],
        spellcasters: prev[pc.id].spellcasters.map((sc, i) => (i === casterIndex ? fn(sc) : sc)),
      },
    }));

  const setSlot = (ref: SlotRef, spellName: string | null) =>
    updateCaster(ref.casterIndex, (sc) => {
      const list = [...(sc.preparedSlots?.[ref.rank] ?? [])];
      list[ref.slot] = { spellName, expended: false };
      return { ...sc, preparedSlots: { ...sc.preparedSlots, [ref.rank]: list } };
    });

  const autoFill = (casterIndex: number) =>
    updateCaster(casterIndex, (sc) => {
      const cleared = { ...sc, preparedSlots: undefined };
      const filled = ensurePreparedSlots(cleared);
      // keep slots the player already chose
      const merged: NonNullable<SpellcasterProfile['preparedSlots']> = {};
      for (const r of slotRanks(filled)) {
        merged[r] = (filled.preparedSlots?.[r] ?? []).map((s, i) => sc.preparedSlots?.[r]?.[i]?.spellName ? sc.preparedSlots[r][i] : s);
      }
      return { ...sc, preparedSlots: merged };
    });

  const clearAll = (casterIndex: number) =>
    updateCaster(casterIndex, (sc) => ({
      ...sc,
      preparedSlots: Object.fromEntries(
        Object.entries(sc.preparedSlots ?? {}).map(([r, list]) => [r, list.map(() => ({ spellName: null, expended: false }))])
      ),
    }));

  const toggleSignature = (casterIndex: number, name: string) =>
    updateCaster(casterIndex, (sc) => {
      const list = sc.signatureSpells ?? [];
      const has = list.some((n) => normalizeRulesName(n) === normalizeRulesName(name));
      return { ...sc, signatureSpells: has ? list.filter((n) => normalizeRulesName(n) !== normalizeRulesName(name)) : [...list, name] };
    });

  const pickDailyFeat = (choiceId: string, featName: string, level: number) => {
    const feat = classifyImportedFeat(featName, 'Class', level);
    setDrafts((prev) => ({
      ...prev,
      [pc.id]: { ...prev[pc.id], feats: setDailyChoiceFeat(prev[pc.id].feats, choiceId, feat) },
    }));
    setChoosingFeat(null);
  };

  const ctx = contextFromCharacter({ ...pc, feats: draft.feats.filter((f) => !f.dailyChoice) });
  const hasAnything =
    opts.preparedCasters.length + opts.spontaneousCasters.length + opts.featChoices.length > 0;

  return (
    <div className="rounded-xl bg-[#1A1F2B] border border-[#7C8CF0]/45 p-3 md:p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#F3F4F6] flex items-center gap-1.5">
            <Moon className="w-4 h-4 text-[#9DB4FF]" />
            {mode === 'daily' ? 'Daily preparations' : 'Spell preparation & daily choices'}
          </h3>
          <p className="text-[11px] text-[#9CA3AF] mt-0.5">
            {mode === 'daily'
              ? 'A new day: change prepared spells and daily choices, or keep yesterday’s.'
              : 'Set what each character prepares. These carry into the next session and every daily rest.'}
          </p>
        </div>
        <button type="button" onClick={onClose} className="p-1 text-[#9CA3AF] hover:text-white" title="Close">
          <X className="w-4 h-4" />
        </button>
      </div>

      {restSummary && restSummary.length > 0 && (
        <ul className="rounded-md border border-[#62C38E]/30 bg-[#62C38E]/10 p-2 text-[11px] text-[#D1D5DB] space-y-0.5">
          {restSummary.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}

      {characters.length > 1 && (
        <div className="flex gap-1 overflow-x-auto pb-1">
          {withOptions.map(({ pc: c, opts: o }) => {
            const count = o.preparedCasters.length + o.featChoices.length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveId(c.id);
                  setEditingSlot(null);
                  setChoosingFeat(null);
                }}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-md text-xs whitespace-nowrap border ${
                  c.id === pc.id ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'bg-[#11141B] border-white/15 text-[#B4BAC6]'
                }`}
              >
                {c.name}
                {count > 0 && <span className="ml-1 opacity-70">({count})</span>}
              </button>
            );
          })}
        </div>
      )}

      {!hasAnything && (
        <p className="text-xs text-[#9CA3AF]">{pc.name} has no prepared spells or daily choices to change.</p>
      )}

      {/* Prepared casters */}
      {opts.preparedCasters.map((ci) => {
        const sc = draft.spellcasters[ci];
        const fullList = preparesFromFullList(sc, pc.className);
        const book = rankedSpells(sc);
        return (
          <div key={ci} className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                {sc.name} · prepared
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => autoFill(ci)}
                  className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#B4BAC6]"
                >
                  <Wand2 className="w-3 h-3" /> Fill empty slots
                </button>
                <button
                  type="button"
                  onClick={() => clearAll(ci)}
                  className="inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#B4BAC6]"
                >
                  <RotateCcw className="w-3 h-3" /> Clear
                </button>
              </div>
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              {fullList
                ? `Prepares from every ${sc.tradition} spell. Common spells are shown by default; uncommon ones need GM access.`
                : `Prepares from the spellbook (${book.length} spells). A spell in a higher slot is heightened.`}
            </p>
            {slotRanks(sc).map((rank) => (
              <div key={rank} className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">Rank {rank}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {(sc.preparedSlots?.[rank] ?? []).map((slot, si) => {
                    const ref: SlotRef = { pcId: pc.id, casterIndex: ci, rank, slot: si };
                    const isEditing =
                      editingSlot?.pcId === pc.id && editingSlot.casterIndex === ci && editingSlot.rank === rank && editingSlot.slot === si;
                    return (
                      <div
                        key={si}
                        className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs ${
                          isEditing ? 'border-[#D4A24C]' : 'border-white/10'
                        } bg-[#11141B]`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSlot(isEditing ? null : ref);
                            setBookSearch('');
                          }}
                          className="flex-1 min-w-0 text-left truncate"
                        >
                          {slot.spellName ? (
                            <span className="text-[#F3F4F6]">{slot.spellName}</span>
                          ) : (
                            <span className="text-[#6B7280] italic">Empty slot — choose a spell</span>
                          )}
                          {slot.expended && <span className="ml-1 text-[10px] text-[#9CA3AF]">(cast)</span>}
                        </button>
                        {slot.spellName && (
                          <button type="button" onClick={() => setSlot(ref, null)} className="p-0.5 text-[#6B7280] hover:text-[#E26A66]" title="Empty this slot">
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {editingSlot && editingSlot.pcId === pc.id && editingSlot.casterIndex === ci && editingSlot.rank === rank && (
                  fullList ? (
                    <SpellBrowser
                      key={`${ci}-${rank}-${editingSlot.slot}`}
                      title={`Prepare a rank ${rank} slot`}
                      preset={{
                        traditions: [sc.tradition === 'innate' ? 'arcane' : sc.tradition],
                        ranks: Array.from({ length: rank }, (_, i) => i + 1),
                        kinds: ['spell'],
                        rarities: ['common'],
                        hideOwned: false,
                        sort: 'rank-desc',
                      }}
                      lockTraditions
                      maxRank={rank}
                      pickLabel="Prepare"
                      onPick={(s) => {
                        setSlot(editingSlot, s.n);
                        setEditingSlot(null);
                      }}
                      onClose={() => setEditingSlot(null)}
                    />
                  ) : (
                    <div className="rounded-md border border-white/15 bg-[#141822] p-2 space-y-1.5">
                      <div className="relative">
                        <Search className="w-3 h-3 text-[#9CA3AF] absolute left-2 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          autoFocus
                          value={bookSearch}
                          onChange={(e) => setBookSearch(e.target.value)}
                          placeholder="Search spellbook"
                          className="w-full pl-6 pr-2 py-1 min-h-[32px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-0.5">
                        {book
                          .filter((s) => s.rank <= rank && s.name.toLowerCase().includes(bookSearch.toLowerCase()))
                          .sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name))
                          .map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSlot(editingSlot, s.name);
                                setEditingSlot(null);
                              }}
                              className="w-full text-left px-2 py-1.5 min-h-[32px] rounded hover:bg-white/5 text-[11px] text-[#F3F4F6] flex items-center justify-between gap-2"
                            >
                              <span className="truncate">{s.name}</span>
                              <span className="text-[10px] text-[#9CA3AF] shrink-0">
                                R{s.rank}
                                {s.rank < rank ? ` → heightened to ${rank}` : ''}
                              </span>
                            </button>
                          ))}
                        {book.filter((s) => s.rank <= rank).length === 0 && (
                          <p className="text-[11px] text-[#9CA3AF] p-1">No spellbook spells of rank {rank} or lower.</p>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
            ))}
          </div>
        );
      })}

      {/* Spontaneous casters */}
      {opts.spontaneousCasters.map((ci) => {
        const sc = draft.spellcasters[ci];
        const sigs = new Set((sc.signatureSpells ?? []).map(normalizeRulesName));
        const repertoire = rankedSpells(sc).sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
        return (
          <div key={ci} className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <span className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {sc.name} · spontaneous repertoire
            </span>
            <p className="text-[10px] text-[#9CA3AF]">
              Nothing to prepare: any free slot of a spell’s rank casts it. Signature spells (★) can also be cast from higher
              slots, heightened. The repertoire itself changes when you level up or retrain.
            </p>
            <div className="flex flex-wrap gap-1">
              {repertoire.map((s) => {
                const on = sigs.has(normalizeRulesName(s.name));
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSignature(ci, s.name)}
                    title={on ? 'Signature spell — tap to unmark' : 'Mark as signature spell'}
                    className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-full border text-[11px] ${
                      on ? 'border-[#E5B85C] text-[#F3F4F6] bg-[#D4A24C]/15' : 'border-white/15 text-[#B4BAC6]'
                    }`}
                  >
                    <Star className={`w-3 h-3 ${on ? 'fill-[#E5B85C] text-[#E5B85C]' : 'text-[#6B7280]'}`} />
                    {s.name} <span className="text-[10px] opacity-70">R{s.rank}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Daily feat choices */}
      {opts.featChoices.map((choice) => {
        const current = draft.feats.find((f) => f.dailyChoice === choice.id);
        return (
          <div key={choice.id} className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E5B85C]">{choice.label}</span>
              <button
                type="button"
                onClick={() => setChoosingFeat(choosingFeat === choice.id ? null : choice.id)}
                className="px-2.5 py-1 min-h-[30px] rounded bg-[#D4A24C]/20 text-[11px] font-semibold text-[#E5B85C] hover:bg-[#D4A24C] hover:text-[#11141B]"
              >
                {current ? 'Change' : 'Choose a feat'}
              </button>
            </div>
            <p className="text-[10px] text-[#9CA3AF]">{choice.description}</p>
            <div className="text-xs text-[#F3F4F6]">
              Today: {current ? <strong>{current.name}</strong> : <span className="text-[#6B7280] italic">none chosen</span>}
            </div>
            {choosingFeat === choice.id && (
              <FeatBrowser
                title={`${choice.label}: fighter feats up to level ${choice.maxFeatLevel}`}
                context={ctx}
                preset={{ kinds: ['class'], className: choice.className ?? 'any', levelMax: choice.maxFeatLevel }}
                slotLevel={choice.maxFeatLevel}
                pickLabel="Use today"
                pickedNames={current ? [current.name] : []}
                onPick={(f) => pickDailyFeat(choice.id, f.n, f.l)}
                onClose={() => setChoosingFeat(null)}
              />
            )}
          </div>
        );
      })}

      {mode === 'daily' && opts.reminders.length > 0 && (
        <div className="rounded-lg border border-white/10 p-2.5 space-y-1">
          <div className="text-[11px] font-semibold text-[#B4BAC6]">Also at daily preparations</div>
          <ul className="text-[11px] text-[#9CA3AF] list-disc pl-4 space-y-0.5">
            {opts.reminders.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onClose}
          className="px-3 py-2 min-h-[38px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#B4BAC6]"
        >
          {mode === 'daily' ? 'Keep yesterday’s choices' : 'Cancel'}
        </button>
        <button
          type="button"
          onClick={() => onSave(drafts)}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold"
        >
          <Check className="w-3.5 h-3.5" />
          Save preparations
        </button>
      </div>
    </div>
  );
};
