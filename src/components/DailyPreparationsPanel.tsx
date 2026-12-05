import { selectArcaneBond } from '../lib/rules/spellcasting/wizardArcaneBond';
import {witchPatron} from '../lib/rules/integration/witchPatrons';
import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Moon, RotateCcw, Search, Sparkles, Star, Wand2, X } from 'lucide-react';
import type { CharacterSheet, CompanionProfile, DailyResources, ImportedFeat, SpellcasterProfile } from '../types/pf2e';
import {
  cantripLimit,
  cantrips as listCantrips,
  ensurePreparedSlots,
  preparesFromFullList,
  rankedSpells,
  slotRanks,
} from '../lib/spellcasting';
import { hasEsotericPolymath, polymathChoices, recordPolymathLearned, preparePolymathSpell } from '../lib/rules/spellcasting/bardPolymath';
import { editLegacyFontChoice } from '../lib/rules/integration/fontChoice';
import {clericDeitySpells,approvedClericPreparation} from '../lib/rules/integration/clericDomains';
import { curriculumChoices, prepareCurriculumSpell, editPreparedSlot, fillUnspentOrdinaryPreparations, clearUnspentPreparations } from '../lib/rules/integration/curriculumResources';
import { dailyPrepOptionsFor, setDailyChoiceFeat } from '../lib/restTracking';
import { classifyImportedFeat } from '../lib/pf2eCompendium';
import { listFamiliarAbilities, listStaves, lookupStaff, normalizeRulesName } from '../lib/pf2eRulesCompendium';
import {
  ALL_TACTICS,
  applyFamiliarAbilities,
  ensureDailyResources,
  setPreparedInWilderness,
  folioSize,
  isCommander,
  ownedStaves,
  preparedTacticLimit,
  prepareStaff,
  staffChargesFor,
} from '../lib/dailyResources';
import { contextFromCharacter } from '../lib/rulesFilter';
import { advancedAlchemyLimit, advancedAlchemyOptions, advancedAlchemyPicks, bestItemForFormula } from '../lib/alchemistClass';
import { FeatBrowser, SpellBrowser } from './RulesBrowser';

export interface DailyPrepPatch {
  spellcasters: SpellcasterProfile[];
  feats: ImportedFeat[];
  companions?: CompanionProfile[];
  daily?: DailyResources;
}

const FAMILIAR_ABILITIES = listFamiliarAbilities();
const ALL_STAVES = listStaves();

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
      characters.map((pc) => [
        pc.id,
        {
          spellcasters: pc.spellcasters.map(ensurePreparedSlots),
          feats: pc.feats,
          companions: pc.companions,
          daily: ensureDailyResources(pc),
        },
      ])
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
  const [polymathBrowser,setPolymathBrowser]=useState<{pcId:string;casterIndex:number}|null>(null);
  const [bookSearch, setBookSearch] = useState('');
  const [cantripBrowser, setCantripBrowser] = useState<number | null>(null);
  const [famSearch, setFamSearch] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [tacticSearch, setTacticSearch] = useState('');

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
    updateCaster(ref.casterIndex, sc => editPreparedSlot(sc,ref.rank,ref.slot,spellName));

  const autoFill = (casterIndex: number) =>
    updateCaster(casterIndex, fillUnspentOrdinaryPreparations);

  const clearAll = (casterIndex: number) =>
    updateCaster(casterIndex, clearUnspentPreparations);

  const toggleSignature = (casterIndex: number, name: string) =>
    updateCaster(casterIndex, (sc) => {
      const list = sc.signatureSpells ?? [];
      const has = list.some((n) => normalizeRulesName(n) === normalizeRulesName(name));
      return { ...sc, signatureSpells: has ? list.filter((n) => normalizeRulesName(n) !== normalizeRulesName(name)) : [...list, name] };
    });

  const toggleCantrip = (casterIndex: number, name: string, limit: number) =>
    updateCaster(casterIndex, (sc) => {
      const list = sc.preparedCantrips ?? [];
      const has = list.some((n) => normalizeRulesName(n) === normalizeRulesName(name));
      if (has) return { ...sc, preparedCantrips: list.filter((n) => normalizeRulesName(n) !== normalizeRulesName(name)) };
      if(sc.fontAcquisition&&!approvedClericPreparation(sc,name,0))return sc;
      return { ...sc, preparedCantrips: list.length >= limit ? [...list.slice(1), name] : [...list, name] };
    });

  const setFontSpell = (casterIndex: number, spell: 'heal' | 'harm') =>
    updateCaster(casterIndex, sc => editLegacyFontChoice(sc,spell));

  const toggleFamiliarAbility = (famIndex: number, name: string, limit: number) =>
    setDrafts((prev) => {
      const comps = [...(prev[pc.id].companions ?? [])];
      const fam = comps[famIndex];
      if (!fam) return prev;
      const list = fam.dailyAbilities ?? [];
      const next = list.includes(name) ? list.filter((n) => n !== name) : list.length >= limit ? list : [...list, name];
      comps[famIndex] = { ...fam, dailyAbilities: next };
      // Apply what the abilities do (Spell Battery slot, Tough, Fast Movement, Darkvision) right away.
      const applied = applyFamiliarAbilities({ ...pc, spellcasters: prev[pc.id].spellcasters, companions: comps });
      return { ...prev, [pc.id]: { ...prev[pc.id], companions: applied.companions, spellcasters: applied.spellcasters } };
    });

  const updateDaily = (fn: (d: DailyResources) => DailyResources) =>
    setDrafts((prev) => ({ ...prev, [pc.id]: { ...prev[pc.id], daily: fn(prev[pc.id].daily ?? {}) } }));

  const chooseStaff = (name: string | null) =>
    updateDaily((d) => {
      const keep = name && d.staff?.name === name ? d.staff : prepareStaff({ spellcasters: draft.spellcasters }, name);
      return { ...d, staff: keep };
    });

  const toggleFolio = (name: string, max: number) =>
    updateDaily((d) => {
      const folio = d.folio ?? [];
      if (folio.includes(name)) return { ...d, folio: folio.filter((n) => n !== name), preparedTactics: (d.preparedTactics ?? []).filter((n) => n !== name) };
      return folio.length >= max ? d : { ...d, folio: [...folio, name] };
    });

  const togglePrepared = (name: string, max: number) =>
    updateDaily((d) => {
      const list = d.preparedTactics ?? [];
      if (list.includes(name)) return { ...d, preparedTactics: list.filter((n) => n !== name) };
      return list.length >= max ? d : { ...d, preparedTactics: [...list, name] };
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
  const staffCharges = staffChargesFor({ spellcasters: draft.spellcasters });
  const owned = ownedStaves(pc);
  const commander = isCommander(pc);
  const daily = draft.daily ?? {};
  const hasOracularWarning = draft.feats.some((f) => f.name.trim().toLowerCase() === 'oracular warning');
  const alchemyPc = { ...pc, feats: draft.feats, daily };
  const alchemyLimit = advancedAlchemyLimit(pc.attributes?.int ?? 0, draft.feats.map((f) => f.name));
  const alchemyBatch = daily.advancedAlchemyPlan ?? daily.advancedAlchemy ?? [];
  const alchemyUsed = alchemyBatch.reduce((n, p) => n + p.count, 0);
  /** Advanced Alchemy: change tomorrow's plan; during daily preparations also make today's batch. */
  const setAlchemyCount = (formula: string, count: number) =>
    updateDaily((d) => {
      const base = (d.advancedAlchemyPlan ?? d.advancedAlchemy ?? []).filter((p) => p.formula !== formula);
      const plan = advancedAlchemyPicks(alchemyPc, count > 0 ? [...base, { formula, count }] : base);
      return mode === 'daily' ? { ...d, advancedAlchemyPlan: plan, advancedAlchemy: plan } : { ...d, advancedAlchemyPlan: plan };
    });
  const hasAnything =
    opts.preparedCasters.length + opts.spontaneousCasters.length + opts.featChoices.length > 0 ||
    opts.familiarIndex >= 0 ||
    staffCharges > 0 ||
    owned.length > 0 ||
    !!daily.vials ||
    !!daily.advancedAlchemy ||
    hasOracularWarning ||
    !!daily.archetypeItems?.length ||
    commander;
  const cantripMax = cantripLimit({ companions: draft.companions, ...(draft.spellcasters.length===1?{className:pc.className,level:pc.level,feats:draft.feats}:{}) });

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

      {pc.className==='Wizard'&&pc.subclass&&draft.spellcasters.some(sc=>sc.name==='Wizard (Arcane)')&&(
        <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
          {pc.wizardThesis==='Improved Familiar Attunement'?<p className="text-xs text-[#E5B85C]">Drain Familiar · {daily.arcaneBond?.itemName??'Familiar unavailable'}</p>:<label className="block text-xs font-semibold text-[#E5B85C]">Arcane Bond
            <select value={daily.arcaneBond?.itemName??''}
              disabled={Boolean(daily.arcaneBond?.usedRanks.length)}
              onChange={e=>updateDaily(d=>selectArcaneBond(pc,d,e.target.value))}
              className="block w-full mt-1 rounded bg-[#1A1F2B] border border-white/15 p-2 text-xs text-[#F3F4F6]">
              <option value="">Select a bonded item you possess</option>
              {[...new Set(pc.equipment)].filter(n=>n.trim()).map(n=><option key={n} value={n}>{n}</option>)}
            </select>
          </label>}
          <p className="text-[11px] text-[#9CA3AF]">{pc.wizardThesis==='Improved Familiar Attunement'?'Drain Familiar':'Drain Bonded Item'} recasts a spell already cast today. Confirm your bonded item or familiar is available before use. {pc.subclass==='School of Unified Magical Theory'?'One use per spell rank each day.':'One use each day.'} Used ranks: {daily.arcaneBond?.usedRanks.join(', ')||'none'}.</p>
        </div>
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
                : `Prepares from ${/witch/i.test(`${sc.name} ${pc.className}`) ? 'the familiar’s spells' : 'the spellbook'} (${book.length} spells). A spell in a higher slot is heightened.`}
            </p>
            {(sc.fontSlots ?? 0) > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#B4BAC6]">
                <span>
                  Divine Font: {sc.fontSlots} extra rank {slotRanks(sc).slice(-1)[0]} slots that hold only
                </span>
                {mode === 'manage' && !sc.fontAcquisition ? (
                  (['heal', 'harm'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFontSpell(ci, f)}
                      className={`px-2 py-0.5 min-h-[26px] rounded-full border capitalize ${
                        (sc.fontSpell ?? 'heal') === f ? 'border-[#62C38E] text-[#62C38E] bg-[#62C38E]/10' : 'border-white/15 text-[#9CA3AF]'
                      }`}
                    >
                      {f}
                    </button>
                  ))
                ) : (
                  <strong className="capitalize text-[#62C38E]">{sc.fontSpell ?? 'heal'}</strong>
                )}
                {sc.fontAcquisition ? <span className="text-[#6B7280]">Permanent deity choice</span> : mode === 'manage' && <span className="text-[#6B7280]">(legacy choice; deity eligibility not verified)</span>}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">
                  Cantrips ({(sc.preparedCantrips ?? []).length}/{cantripMax} prepared)
                </span>
                {fullList && (
                  <button
                    type="button"
                    onClick={() => setCantripBrowser(cantripBrowser === ci ? null : ci)}
                    className="text-[11px] text-[#E5B85C] hover:underline"
                  >
                    {cantripBrowser === ci ? 'Close' : `Browse ${sc.tradition} cantrips`}
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {Array.from(
                  new Set([...listCantrips(sc).map((c) => c.name), ...(sc.preparedCantrips ?? [])])
                ).map((name) => {
                  const on = (sc.preparedCantrips ?? []).some((n) => normalizeRulesName(n) === normalizeRulesName(name));
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => toggleCantrip(ci, name, cantripMax)}
                      className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] ${
                        on ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                      }`}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
              {cantripBrowser === ci && (
                <SpellBrowser
                  title={`${sc.tradition} cantrips`}
                  preset={{
                    traditions: [sc.tradition === 'innate' ? 'arcane' : sc.tradition],
                    kinds: ['cantrip'],
                    rarities: ['common'],
                  }}
                  lockTraditions
                  maxRank={0}
                  ownedNames={sc.preparedCantrips ?? []}
                  pickLabel="Prepare"
                  onPick={(s) => toggleCantrip(ci, s.n, cantripMax)}
                  onClose={() => setCantripBrowser(null)}
                />
              )}
            </div>
            {sc.curriculum && (
              <div className="rounded-md border border-[#9DB4FF]/30 p-2 space-y-1">
                <label className="text-[11px] text-[#9DB4FF]">
                  Extra curriculum cantrip
                  <select className="block w-full bg-[#11141B] text-[#F3F4F6] mt-1 p-1 rounded"
                    value={sc.curriculum.cantripName ?? ''}
                    onChange={e=>updateCaster(ci,c=>prepareCurriculumSpell(c,0,e.target.value||null))}>
                    <option value="">Unprepared</option>
                    {curriculumChoices(sc,0).map(([name,id])=><option key={id} value={name}>{name}</option>)}
                  </select>
                </label>
              </div>
            )}
            {slotRanks(sc).map((rank) => (
              <div key={rank} className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">Rank {rank}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {(sc.preparedSlots?.[rank] ?? []).map((slot, si) => {
                    const ref: SlotRef = { pcId: pc.id, casterIndex: ci, rank, slot: si };
                    const isEditing =
                      editingSlot?.pcId === pc.id && editingSlot.casterIndex === ci && editingSlot.rank === rank && editingSlot.slot === si;
                    if (slot.curriculum) {
                      return (
                        <label key={si} className="rounded-md border border-[#9DB4FF]/30 p-2 text-xs text-[#9DB4FF]">
                          Curriculum slot {slot.expended ? '(cast)' : ''}
                          <select className="block w-full bg-[#11141B] text-[#F3F4F6] mt-1 p-1 rounded"
                            disabled={slot.expended}
                            value={slot.spellName ?? ''}
                            onChange={e=>setSlot(ref,e.target.value||null)}>
                            <option value="">Unprepared</option>
                            {curriculumChoices(sc,rank).map(([name,id])=><option key={id} value={name}>{name}</option>)}
                          </select>
                        </label>
                      );
                    }
                    if (slot.font) {
                      return (
                        <div
                          key={si}
                          className="flex items-center gap-1 rounded-md border border-[#62C38E]/30 bg-[#62C38E]/5 px-2 py-1.5 text-xs"
                          title="Divine Font slot: holds only your font spell"
                        >
                          <span className="flex-1 min-w-0 truncate text-[#F3F4F6]">
                            {slot.spellName} <span className="text-[10px] text-[#62C38E]">Divine Font</span>
                          </span>
                          {slot.expended && <span className="text-[10px] text-[#9CA3AF]">(cast)</span>}
                        </div>
                      );
                    }
                    return (
                      <div
                        key={si}
                        className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs ${
                          isEditing ? 'border-[#D4A24C]' : 'border-white/10'
                        } bg-[#11141B]`}
                      >
                        <button
                          type="button"
                          disabled={slot.expended}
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
                        {slot.spellName && !slot.expended && (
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
                    <div className="space-y-2">
                      {sc.fontAcquisition&&<div className="flex flex-wrap gap-1">
                        {clericDeitySpells(sc.fontAcquisition.deityId).filter(g=>g.rank<=rank&&approvedClericPreparation(sc,g.name,rank)).map(g=>
                          <button type="button" key={g.name} className="rounded border border-[#D4A24C]/40 px-2 py-1 text-xs text-[#E5B85C]"
                            onClick={()=>{setSlot(editingSlot,g.name);setEditingSlot(null);}}>Deity · {g.name} (rank {g.rank})</button>)}
                      </div>}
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
                    </div>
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
        const bard=pc.className.toLowerCase()==='bard';
        const owner={...pc,feats:draft.feats,spellcasters:draft.spellcasters};
        const poly=hasEsotericPolymath(owner,sc);
        const polyChoices=poly?polymathChoices(owner,sc):[];
        const canPrepare=mode==='daily'||!Object.values(sc.slotsUsed??{}).some(n=>n>0);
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
                    disabled={bard}
                    onClick={() => toggleSignature(ci, s.name)}
                    title={bard?'Permanent signature choice; set during creation or advancement.':on ? 'Signature spell — tap to unmark' : 'Mark as signature spell'}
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
            {poly&&<div className="rounded border border-[#D4A24C]/30 p-2 space-y-2 text-xs">
              <div className="font-semibold text-[#E5B85C]">Esoteric Polymath · daily spellbook choice</div>
              <p className="text-[#9CA3AF]">Repertoire spells are in your book automatically. Choose one additional signature spell or a learned spell for today; no extra slots.</p>
              <select className="block w-full bg-[#11141B] border border-white/15 text-[#F3F4F6] rounded p-2" disabled={!canPrepare} value={sc.polymathPrepared?JSON.stringify([sc.polymathPrepared.name,sc.polymathPrepared.rank]):''} onChange={e=>{const choice=polyChoices.find(c=>JSON.stringify([c.name,c.rank])===e.target.value);updateCaster(ci,c=>preparePolymathSpell(owner,c,choice?.name??'',choice?.rank??0));}}>
                <option value="">No daily choice</option>{polyChoices.map(c=><option key={c.name+':'+c.rank} value={JSON.stringify([c.name,c.rank])}>{c.name} (R{c.rank}, {c.signature?'extra signature':'temporary repertoire'})</option>)}
              </select>
              <p className="text-[#9CA3AF]">Learned book spells: {(sc.polymathBook??[]).join(', ')||'None yet'}. Record only spells already learned and paid for using the Learn a Spell rules.</p>
              <button type="button" className="rounded border border-white/15 p-2" onClick={()=>setPolymathBrowser({pcId:pc.id,casterIndex:ci})}>Record a learned spell</button>
              {polymathBrowser?.pcId===pc.id&&polymathBrowser.casterIndex===ci&&<SpellBrowser title="Record spell already learned" preset={{traditions:['occult'],kinds:['spell','cantrip'],rarities:['common'],hideOwned:true}} lockTraditions maxRank={Math.max(0,...slotRanks(sc))} ownedNames={[...sc.spells.map(s=>s.name),...(sc.polymathBook??[])]} pickLabel="Confirm learned" onPick={s=>{updateCaster(ci,c=>recordPolymathLearned(owner,c,s.n));setPolymathBrowser(null);}} onClose={()=>setPolymathBrowser(null)}/>}
            </div>}
          </div>
        );
      })}

      {/* Familiar abilities */}
      {opts.familiarIndex >= 0 && draft.companions?.[opts.familiarIndex] && (() => {
        const fam = draft.companions![opts.familiarIndex];
        const chosen = fam.dailyAbilities ?? [];
        const fixedPatron=pc.className.toLowerCase()==='witch'?witchPatron(pc.subclass):undefined;
        const q = famSearch.toLowerCase();
        return (
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E5B85C]">
                {fam.name}’s abilities today ({chosen.length}/{opts.familiarAbilityCount})
              </span>
              <input
                type="search"
                value={famSearch}
                onChange={(e) => setFamSearch(e.target.value)}
                placeholder="Search abilities"
                className="w-36 px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
              />
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              {fixedPatron&&<span className="block mb-1">Always granted: {fixedPatron.familiarAbility} (not a daily pick).</span>}
              Pick familiar or master abilities (master abilities marked M). The count includes Enhanced Familiar and a
              witch’s extra abilities. Spell Battery adds a slot above, Cantrip Connection an extra cantrip, Familiar Focus a
              once-a-day Focus Point on the rest panel, and Tough, Fast Movement and Darkvision change the familiar’s stats.
            </p>
            <div className="flex flex-wrap gap-1 max-h-48 overflow-y-auto">
              {FAMILIAR_ABILITIES.filter((a) => !q || a.n.toLowerCase().includes(q) || chosen.includes(a.n)).map((a) => {
                const on = chosen.includes(a.n);
                return (
                  <button
                    key={a.n}
                    type="button"
                    title={a.d}
                    disabled={!on && chosen.length >= opts.familiarAbilityCount}
                    onClick={() => toggleFamiliarAbility(opts.familiarIndex, a.n, opts.familiarAbilityCount)}
                    className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] disabled:opacity-40 ${
                      on ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                    }`}
                  >
                    {a.n}
                    {a.m ? <span className="ml-1 text-[9px] opacity-70">M</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Staff */}
      {(staffCharges > 0 || owned.length > 0) && (() => {
        const current = daily.staff;
        const currentStaff = current ? lookupStaff(current.name) : undefined;
        const q = staffSearch.trim().toLowerCase();
        const matches = q
          ? ALL_STAVES.filter((s) => s.n.toLowerCase().includes(q)).slice(0, 24)
          : [];
        return (
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E5B85C]">
                Staff{current ? ` · ${current.name} (${current.charges}/${current.maxCharges} charges)` : ''}
              </span>
              {current && (
                <button type="button" onClick={() => chooseStaff(null)} className="text-[11px] text-[#9CA3AF] hover:text-white">
                  Don’t prepare a staff
                </button>
              )}
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              Prepare one staff a day. It gets charges equal to your highest spell slot rank ({staffCharges || 'none: no spell slots'}).
              Casting a spell from it costs charges equal to the spell’s rank; cantrips are free.
            </p>
            <div className="flex flex-wrap gap-1">
              {owned.map((s) => (
                <button
                  key={s.n}
                  type="button"
                  onClick={() => chooseStaff(s.n)}
                  className={`px-2 py-1 min-h-[30px] rounded-full border text-[11px] ${
                    current?.name === s.n ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                  }`}
                >
                  {s.n}
                </button>
              ))}
              <input
                type="search"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder={owned.length ? 'Another staff…' : 'Search staves'}
                className="w-40 px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
              />
            </div>
            {matches.length > 0 && (
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {matches.map((s) => (
                  <button
                    key={s.n}
                    type="button"
                    onClick={() => {
                      chooseStaff(s.n);
                      setStaffSearch('');
                    }}
                    className="px-2 py-1 min-h-[30px] rounded-full border border-white/15 text-[11px] text-[#B4BAC6] hover:bg-white/5"
                  >
                    {s.n} <span className="opacity-60">L{s.l}</span>
                  </button>
                ))}
              </div>
            )}
            {currentStaff && (
              <div className="text-[10px] text-[#9CA3AF]">
                Spells:{' '}
                {currentStaff.sp.map((sp, i) => (
                  <span key={`${sp.n}-${sp.r}`}>
                    {i > 0 && ', '}
                    {sp.n} <span className="text-[#E5B85C]">{sp.r === 0 ? 'C' : `R${sp.r}`}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Alchemist vials */}
      {daily.vials && (
        <div className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-1">
          <div className="text-xs font-semibold text-[#E5B85C]">
            Versatile vials: {mode === 'daily' ? daily.vials.max : daily.vials.current}/{daily.vials.max}
          </div>
          <p className="text-[10px] text-[#9CA3AF]">
            2 + Intelligence modifier each day. Every 10-minute rest gathers 2 more, up to the maximum. Quick Alchemy in combat
            spends one. Unused vials are gone at your next daily preparations.
          </p>
        </div>
      )}

      {/* Alchemist: Advanced Alchemy batch */}
      {daily.advancedAlchemy && (
        <div className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-1.5" data-testid="advanced-alchemy">
          <div className="text-xs font-semibold text-[#E5B85C]">
            Advanced Alchemy: {alchemyUsed}/{alchemyLimit} infused items
          </div>
          <p className="text-[10px] text-[#9CA3AF]">
            Made during daily preparations from your formula book (4 + Intelligence, 6 + Intelligence with Efficient Alchemy). They
            appear in combat as items and lose potency at your next preparations.
          </p>
          {advancedAlchemyOptions(alchemyPc).map((formula) => {
            const count = alchemyBatch.find((p) => p.formula === formula)?.count ?? 0;
            const item = bestItemForFormula(formula, pc.level);
            return (
              <div key={formula} className="flex items-center gap-2 text-xs">
                <span className="flex-1 min-w-0 truncate text-[#F3F4F6]">{item?.name ?? formula}</span>
                <button type="button" aria-label={`Fewer ${formula}`} disabled={count <= 0} onClick={() => setAlchemyCount(formula, count - 1)} className="w-7 h-7 rounded bg-white/5 disabled:opacity-30 cursor-pointer">−</button>
                <span className="font-mono w-5 text-center">{count}</span>
                <button type="button" aria-label={`More ${formula}`} disabled={alchemyUsed >= alchemyLimit} onClick={() => setAlchemyCount(formula, count + 1)} className="w-7 h-7 rounded bg-white/5 disabled:opacity-30 cursor-pointer">+</button>
              </div>
            );
          })}
          {mode === 'manage' && <p className="text-[10px] text-[#9CA3AF]">Changes apply from the next daily preparations.</p>}
        </div>
      )}

      {/* Oracle: Oracular Warning at initiative */}
      {hasOracularWarning && (
        <label className="flex items-start gap-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 text-xs cursor-pointer">
          <input type="checkbox" checked={Boolean(daily.oracularWarning)} onChange={(e) => updateDaily((d) => ({ ...d, oracularWarning: e.target.checked }))} />
          <span>
            <span className="font-semibold text-[#E5B85C]">Use Oracular Warning when rolling initiative</span>
            <span className="block text-[10px] text-[#9CA3AF]">Allies within 20 feet gain a status bonus to initiative and temporary HP; your cursebound rises by 1.</span>
          </span>
        </label>
      )}

      {/* Archetype daily items */}
      {!!daily.archetypeItems?.length && (
        <div className="rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5 space-y-1.5">
          <div className="text-xs font-semibold text-[#E5B85C]">Archetype items made today</div>
          {daily.archetypeItems.map((i) => (
            <div key={i.key} className="text-[11px] text-[#D1D5DB]">
              {i.label}: {mode === 'daily' ? i.max : i.current}/{i.max}{' '}
              <span className="text-[10px] text-[#9CA3AF]">({i.source}: {i.note})</span>
            </div>
          ))}
          {daily.archetypeItems.some((i) => i.key === 'herbal-items') && (
            <label className="flex items-center gap-2 text-[11px] text-[#D1D5DB]">
              <input
                type="checkbox"
                checked={daily.preparedInWilderness ?? true}
                onChange={(e) => updateDaily((d) => setPreparedInWilderness(pc, d, e.target.checked))}
              />
              Preparing in the wilderness (Herbalist: 4 herbal items, else 2)
            </label>
          )}
        </div>
      )}

      {/* Commander tactics */}
      {commander && (() => {
        const folio = daily.folio ?? [];
        const prepared = daily.preparedTactics ?? [];
        const maxFolio = folioSize(pc.level);
        const maxPrepared = preparedTacticLimit(pc.level);
        const q = tacticSearch.trim().toLowerCase();
        const addable = ALL_TACTICS.filter((t) => !folio.includes(t.n) && (!q || t.n.toLowerCase().includes(q)));
        return (
          <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
            <div className="text-xs font-semibold text-[#E5B85C]">
              Tactics prepared today ({prepared.length}/{maxPrepared})
            </div>
            <p className="text-[10px] text-[#9CA3AF]">
              Prepare {maxPrepared} tactics from your folio ({folio.length}/{maxFolio}) and drill your squadmates in them. Prepared
              tactics show on the commander’s Feats tab in combat.
            </p>
            {folio.length === 0 ? (
              <p className="text-[11px] text-[#9CA3AF] italic">Your folio is empty. Add the tactics you know below.</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {folio.map((n) => {
                  const on = prepared.includes(n);
                  return (
                    <span key={n} className="inline-flex items-center">
                      <button
                        type="button"
                        title={ALL_TACTICS.find((t) => t.n === n)?.d}
                        disabled={!on && prepared.length >= maxPrepared}
                        onClick={() => togglePrepared(n, maxPrepared)}
                        className={`px-2 py-1 min-h-[30px] rounded-l-full border text-[11px] disabled:opacity-40 ${
                          on ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold' : 'border-white/15 text-[#B4BAC6]'
                        }`}
                      >
                        {n}
                      </button>
                      <button
                        type="button"
                        title="Remove from folio"
                        onClick={() => toggleFolio(n, maxFolio)}
                        className="px-1.5 py-1 min-h-[30px] rounded-r-full border border-l-0 border-white/15 text-[11px] text-[#6B7280] hover:text-white"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
            {folio.length < maxFolio && (
              <details className="text-[11px]">
                <summary className="cursor-pointer text-[#B4BAC6]">Add tactics to the folio</summary>
                <input
                  type="search"
                  value={tacticSearch}
                  onChange={(e) => setTacticSearch(e.target.value)}
                  placeholder="Search tactics"
                  className="mt-1.5 w-44 px-2 py-1 min-h-[30px] rounded bg-[#11141B] border border-white/15 text-[11px] text-[#F3F4F6]"
                />
                <div className="mt-1.5 flex flex-wrap gap-1 max-h-40 overflow-y-auto">
                  {addable.map((t) => (
                    <button
                      key={t.n}
                      type="button"
                      title={t.d}
                      onClick={() => toggleFolio(t.n, maxFolio)}
                      className="px-2 py-1 min-h-[30px] rounded-full border border-white/15 text-[11px] text-[#B4BAC6] hover:bg-white/5"
                    >
                      {t.n} <span className="opacity-60">{t.a === 'f' ? 'free' : `${t.a}◆`}</span>
                    </button>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })()}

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
