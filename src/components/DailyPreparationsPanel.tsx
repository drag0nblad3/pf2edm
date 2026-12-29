import {attunementIssue} from '../lib/animistApparitions';
import {supportMark} from '../lib/optionSupport';
import {SupportDot} from './SupportMark';
import {rootMagicGiftBonus} from '../lib/rules/exploration/rootMagic';
import {ownsVersatileFont} from '../lib/rules/integration/fontChoice';
import {dragonArcanaChoices,dragonArcanaPreparation} from '../lib/rules/spellcasting/dragonArcana';
import {archetypeRankOneGrants} from '../lib/rules/spellcasting/archetypeRankOneGrants';
import {ownedArchetypeGrant} from '../lib/rules/imports/archetypeGrants';
import {commanderSquadmates as legacyCommanderSquadmates,toggleCommanderSquadmate} from '../lib/commanderTactics';
import {offensiveBoostDailyWeapons} from '../lib/rules/integration/inventorOffensiveBoost';
import {ownsSkinIkon} from '../lib/rules/imports/scopedClassRules';
import {apparitionAccessSpells} from '../lib/rules/spellcasting/archetypeAnimist';
import {archetypeCasterEntitlement,toggleArchetypeSignature,toggleArchetypePreparedCantrip} from '../lib/rules/spellcasting/archetypeSlots';
import {useStatePerKey} from './useStatePerKey';
import {ArchetypeSpellAcquisitionPanel} from './ArchetypeSpellAcquisitionPanel';
import {DailyPreparationResources} from './DailyPreparationResources';
import {DailySlotUses} from './DailySlotUses';
import {blendedCantrips,preparationsOpen,preparedSlotRank,slotsInUse,takeBackSlot} from '../lib/rules/spellcasting/dailySlotUses';
import { selectArcaneBond,arcaneBondChoices,hasArcaneBond } from '../lib/rules/spellcasting/wizardArcaneBond';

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
import { swapSignature, versatileSignatureSwaps } from '../lib/rules/spellcasting/bardAcquisition';
import { editLegacyFontChoice } from '../lib/rules/integration/fontChoice';
import {clericDeitySpells,approvedClericPreparation} from '../lib/rules/integration/clericDomains';
import { curriculumChoices, prepareCurriculumSpell, editPreparedSlot, fillUnspentOrdinaryPreparations, clearUnspentPreparations } from '../lib/rules/integration/curriculumResources';
import { dailyPrepOptionsFor, setDailyChoiceFeat } from '../lib/restTracking';
import { classifyImportedFeat } from '../lib/pf2eCompendium';
import { listFamiliarAbilities, lookupCompendiumSpell, normalizeRulesName } from '../lib/pf2eRulesCompendium';
import {commanderDrillAvailable,commanderSquadmates,validCommanderDrill} from '../lib/commanderDrill';
import { applyFamiliarAbilities, ensureDailyResources, isCommander, ownedStaves, prepareStaff, staffChargesFor } from '../lib/dailyResources';
import { contextFromCharacter } from '../lib/rulesFilter';
import { canPrepareMaskFreeze, canAddFamiliarDailyChoice, removeFamiliarChoice } from '../lib/characterCompanionStats';
import { advancedAlchemyCapacity, advancedAlchemyPicks } from '../lib/alchemistClass';
import { realignCantrip, realignedCantrip } from '../lib/ancestryHeritageRules';
import { FeatBrowser, SpellBrowser } from './RulesBrowser';
import type { CompendiumFeat } from '../lib/pf2eRulesCompendium';

export interface DailyPrepPatch {
  spellcasters: SpellcasterProfile[];
  feats: ImportedFeat[];
  companions?: CompanionProfile[];
  daily?: DailyResources;
  animistPrimaryId?: string;
  /** All apparitions attuned to for the day. */
  animistAttuned?: string[];
  /** The apparition Relinquish Control was learned with, when first recorded. */
  boundApparitionId?: string;
  championArmamentChoice?:string;
  rootMagicRecipientId?:string;
}

const isSpellshapeFeat = (f: CompendiumFeat) => f.t.includes('spellshape');
const FAMILIAR_ABILITIES = listFamiliarAbilities();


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
          daily: (()=>{const d=ensureDailyResources(pc);return isCommander(pc)?{...d,squadmateIds:commanderDrillAvailable(pc)?commanderSquadmates(pc,characters,d):legacyCommanderSquadmates(pc,characters,d)}:d;})(),
          animistPrimaryId: pc.animistApparitions?.[0],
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
  const [polymathBrowser,setPolymathBrowser]=useState<{pcId:string;casterIndex:number}|null>(null);

  const active = withOptions.find((w) => w.pc.id === activeId) ?? withOptions[0];
  const owner = active?.pc.id ?? '';
  const [choosingFeat, setChoosingFeat] = useStatePerKey<string | null>(owner, null);
  const [cantripBrowser, setCantripBrowser] = useStatePerKey<number | null>(owner, null);
  const [bookSearch, setBookSearch] = useStatePerKey(owner, '');
  const [famSearch, setFamSearch] = useStatePerKey(owner, '');
  const [staffSearch, setStaffSearch] = useStatePerKey(owner, '');
  const [tacticSearch, setTacticSearch] = useStatePerKey(owner, '');
  if (!active) return null;
  const { pc, opts } = active;
  const draft = drafts[pc.id];

  const realigned = mode==='daily'?realignedCantrip({...pc,spellcasters:draft.spellcasters}):undefined;
  const updateCaster = (casterIndex: number, fn: (sc: SpellcasterProfile) => SpellcasterProfile) =>
    setDrafts((prev) => ({
      ...prev,
      [pc.id]: {
        ...prev[pc.id],
        spellcasters: prev[pc.id].spellcasters.map((sc, i) => (i === casterIndex ? fn(sc) : sc)),
      },
    }));

  const setSlot = (ref: SlotRef, spellName: string | null) =>
    updateCaster(ref.casterIndex, sc => editPreparedSlot(sc,ref.rank,ref.slot,spellName,{...pc,feats:draft.feats}));

  const autoFill = (casterIndex: number) =>
    updateCaster(casterIndex, fillUnspentOrdinaryPreparations);

  const clearAll = (casterIndex: number) =>
    updateCaster(casterIndex, clearUnspentPreparations);

  const toggleSignature = (casterIndex: number, name: string) =>
    updateCaster(casterIndex, (sc) => {
      if(pc.className==='Animist'&&sc.castingSource==='class'&&sc.name==='Apparition (Divine)')return sc;
      if(sc.castingSource==='archetype')return toggleArchetypeSignature({...pc,feats:draft.feats},sc,name);
      const list = sc.signatureSpells ?? [];
      const has = list.some((n) => normalizeRulesName(n) === normalizeRulesName(name));
      return { ...sc, signatureSpells: has ? list.filter((n) => normalizeRulesName(n) !== normalizeRulesName(name)) : [...list, name] };
    });

  const toggleCantrip = (casterIndex: number, name: string, limit: number) =>
    updateCaster(casterIndex, (sc) => {
      if(sc.castingSource==='archetype')return toggleArchetypePreparedCantrip({...pc,feats:draft.feats},sc,name);
      const list = sc.preparedCantrips ?? [];
      const has = list.some((n) => normalizeRulesName(n) === normalizeRulesName(name));
      if (has) return { ...sc, preparedCantrips: list.filter((n) => normalizeRulesName(n) !== normalizeRulesName(name)) };
      if(sc.fontAcquisition&&!approvedClericPreparation(sc,name,0)&&!dragonArcanaPreparation({...pc,feats:draft.feats},sc,name,0))return sc;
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
      if(name==='Mask Freeze'&&!list.includes(name)&&!canPrepareMaskFreeze({...pc,feats:prev[pc.id].feats}))return prev;
      const next = list.includes(name) ? removeFamiliarChoice(list,name) : !canAddFamiliarDailyChoice({...pc,feats:prev[pc.id].feats,spellcasters:prev[pc.id].spellcasters},list,name,limit) ? list : [...list, name];
      comps[famIndex] = { ...fam, dailyAbilities: next };
      // Apply what the abilities do (Spell Battery slot, Tough, Fast Movement, Darkvision) right away.
      const applied = applyFamiliarAbilities({ ...pc, spellcasters: prev[pc.id].spellcasters, companions: comps });
      const before=prev[pc.id],daily=before.daily;
      const batch=daily?.advancedAlchemyPlan??daily?.advancedAlchemy;
      const plan=batch&&name==='Extra Alchemy'?advancedAlchemyPicks({...applied,feats:before.feats},batch):undefined;
      const adjusted=plan?{...daily,advancedAlchemyPlan:plan,...(mode==='daily'?{advancedAlchemy:plan}:{})}:daily;
      return { ...prev, [pc.id]: { ...before, daily:adjusted, companions: applied.companions, spellcasters: applied.spellcasters } };
    });

  const updateDaily = (fn: (d: DailyResources) => DailyResources) =>
    setDrafts((prev) => ({ ...prev, [pc.id]: { ...prev[pc.id], daily: fn(prev[pc.id].daily ?? {}) } }));

  const chooseStaff = (name: string | null) => {
    // Once spells or charges are spent, the day's staff is settled.
    if (daily.staff && draft.spellcasters.some((sc) => slotsInUse(sc,'staff').length > 0 && !preparationsOpen(sc,daily.staff))) return;
    updateDaily((d) => {
      const keep = name && d.staff?.name === name ? d.staff : prepareStaff({ spellcasters: draft.spellcasters }, name ?? null, d.staff);
      return { ...d, staff: keep };
    });
    // Without a staff, the slots put into it come back.
    if (!name) setDrafts((prev) => ({ ...prev, [pc.id]: { ...prev[pc.id], spellcasters: prev[pc.id].spellcasters.map((sc) => slotsInUse(sc,'staff').reduce((s,r)=>takeBackSlot(s,r,'staff'),sc)) } }));
  };

  const toggleFolio = (name: string, max: number) =>
    updateDaily((d) => {
      if(pc.source==='builder'&&isCommander(pc))return d;
      const folio = d.folio ?? [];
      if (folio.includes(name)) return { ...d, folio: folio.filter((n) => n !== name), preparedTactics: (d.preparedTactics ?? []).filter((n) => n !== name) };
      return folio.length >= max ? d : { ...d, folio: [...folio, name] };
    });

  const togglePrepared = (name: string, max: number) =>
    updateDaily((d) => {
      if(!(d.folio??[]).includes(name))return d;
      const list = d.preparedTactics ?? [];
      if (!(d.folio ?? []).includes(name)) return d;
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
  const quickStudy = mode==='daily' && ownedArchetypeGrant({...pc,side:'pc'},'quickStudy');
  const hasOracularWarning = draft.feats.some((f) => f.name.trim().toLowerCase() === 'oracular warning');
  const alchemyPc = { ...pc, companions:draft.companions, feats: draft.feats, daily };
  const alchemyLimit = advancedAlchemyCapacity(alchemyPc);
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
    (mode==='daily'&&rootMagicGiftBonus(pc)>0)||!!quickStudy || opts.preparedCasters.length + opts.spontaneousCasters.length + opts.featChoices.length > 0 ||
    opts.familiarIndex >= 0 ||
    staffCharges > 0 ||
    owned.length > 0 ||
    !!daily.vials ||
    !!daily.advancedAlchemy ||
    hasOracularWarning ||
    !!daily.archetypeItems?.length ||
    commander||ownsSkinIkon({...pc,side:'pc'})||offensiveBoostDailyWeapons(pc).length>0;
  const mainCantripMax = cantripLimit({ companions: draft.companions, ...((draft.spellcasters.length===1||pc.className==='Animist')?{className:pc.className,level:pc.level,feats:draft.feats}:{}) });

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

      {hasArcaneBond({...pc,spellcasters:draft.spellcasters})&&(
        <div className="space-y-2 rounded-lg border border-white/10 bg-[#11141B]/60 p-2.5">
          {pc.wizardThesis==='Improved Familiar Attunement'?<p className="text-xs text-[#E5B85C]">Drain Familiar · {daily.arcaneBond?.itemName??'Familiar unavailable'}</p>:<label className="block text-xs font-semibold text-[#E5B85C]">Arcane Bond
            <select value={daily.arcaneBond?.itemName??''}
              disabled={Boolean(daily.arcaneBond?.usedRanks.length)}
              onChange={e=>updateDaily(d=>selectArcaneBond(pc,d,e.target.value))}
              className="block w-full mt-1 rounded bg-[#1A1F2B] border border-white/15 p-2 text-xs text-[#F3F4F6]">
              <option value="">Select a bonded item you possess</option>
              {arcaneBondChoices(pc).map(n=><option key={n} value={n}>{n}</option>)}
            </select>
          </label>}
          <p className="text-[11px] text-[#9CA3AF]">{pc.wizardThesis==='Improved Familiar Attunement'?'Drain Familiar':'Drain Bonded Item'} recasts a spell already cast today. Confirm your bonded item or familiar is available before use. {pc.subclass==='School of Unified Magical Theory'?'One use per spell rank each day.':'One use each day.'} Used ranks: {daily.arcaneBond?.usedRanks.join(', ')||'none'}.</p>
        </div>
      )}
      {mode==='manage'&&draft.spellcasters.map((sc,i)=><ArchetypeSpellAcquisitionPanel key={pc.id+':'+i} pc={{...pc,feats:draft.feats}} caster={sc} onChange={fn=>updateCaster(i,fn)}/>)}
      {/* Prepared casters */}
      {opts.preparedCasters.map((ci) => {
        const sc = draft.spellcasters[ci];
        const entitlement=archetypeCasterEntitlement({...pc,feats:draft.feats},sc);
        const cantripMax=entitlement?.cantripsPrepared??(sc.castingSource==='archetype'?(sc.preparedCantrips?.length??0):mainCantripMax+blendedCantrips(sc));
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
                ? `Prepares from every ${sc.tradition} spell. A lower-rank spell in a higher slot is heightened. Common spells are shown by default; uncommon ones need GM access.`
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
                  new Set([...listCantrips(sc).map((c) => c.name), ...(sc.preparedCantrips ?? []), ...(fullList?dragonArcanaChoices({...pc,feats:draft.feats},sc,0).map(s=>s.n):[])])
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
                      <SupportDot kind="spell" name={name}/> {name}
                    </button>
                  );
                })}
              </div>
              {cantripBrowser === ci && (
                <SpellBrowser
                  key={pc.id}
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
            <DailySlotUses pc={{...pc,feats:draft.feats,companions:draft.companions,spellcasters:draft.spellcasters}} caster={sc} daily={daily}
              onChange={(caster,next)=>{updateCaster(ci,()=>caster);updateDaily(()=>next);}}/>
            {sc.curriculum && (
              <div className="rounded-md border border-[#9DB4FF]/30 p-2 space-y-1">
                <label className="text-[11px] text-[#9DB4FF]">
                  Extra curriculum cantrip
                  <select className="block w-full bg-[#11141B] text-[#F3F4F6] mt-1 p-1 rounded"
                    value={sc.curriculum.cantripName ?? ''}
                    onChange={e=>updateCaster(ci,c=>prepareCurriculumSpell(c,0,e.target.value||null))}>
                    <option value="">Unprepared</option>
                    {curriculumChoices(sc,0).map(([name,id])=><option key={id} value={name}>{supportMark('spell',name)}{name}</option>)}
                  </select>
                </label>
              </div>
            )}
            {slotRanks(sc).map((rank) => {
              const edited=editingSlot?.pcId===pc.id&&editingSlot.casterIndex===ci&&editingSlot.rank===rank?sc.preparedSlots?.[rank]?.[editingSlot.slot]:undefined;
              const slotRank=edited?preparedSlotRank(edited,rank):rank;
              return (
              <div key={rank} className="space-y-1">
                <div className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">Rank {rank}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {(sc.preparedSlots?.[rank] ?? []).map((slot, si) => {
                    const ref: SlotRef = { pcId: pc.id, casterIndex: ci, rank, slot: si };
                    const isEditing =
                      editingSlot?.pcId === pc.id && editingSlot.casterIndex === ci && editingSlot.rank === rank && editingSlot.slot === si;
                    if (slot.dayUse) {
                      return (
                        <div key={si} className="rounded-md border border-dashed border-white/15 px-2 py-1.5 text-xs text-[#9CA3AF]">
                          Given up today: {slot.dayUse==='staff'?'staff charges':slot.dayUse==='cantrips'?'two cantrips':'a higher slot'}
                        </div>
                      );
                    }
                    if (slot.curriculum) {
                      return (
                        <label key={si} className="rounded-md border border-[#9DB4FF]/30 p-2 text-xs text-[#9DB4FF]">
                          Curriculum slot {slot.expended ? '(cast)' : ''}
                          <select className="block w-full bg-[#11141B] text-[#F3F4F6] mt-1 p-1 rounded"
                            disabled={slot.expended}
                            value={slot.spellName ?? ''}
                            onChange={e=>setSlot(ref,e.target.value||null)}>
                            <option value="">Unprepared</option>
                            {curriculumChoices(sc,rank).map(([name,id])=><option key={id} value={name}>{supportMark('spell',name)}{name}</option>)}
                          </select>
                        </label>
                      );
                    }
                    if (slot.font && ownsVersatileFont({...pc,feats:draft.feats})) {
                      return (
                        <label key={si} className="rounded-md border border-[#62C38E]/30 bg-[#62C38E]/5 p-2 text-xs text-[#62C38E]">
                          Divine Font (Versatile Font) {slot.expended ? '(cast)' : ''}
                          <select className="block w-full bg-[#11141B] text-[#F3F4F6] mt-1 p-1 rounded"
                            disabled={slot.expended}
                            value={slot.spellName ?? ''}
                            onChange={e=>setSlot(ref,e.target.value)}>
                            <option value="Heal">Heal</option>
                            <option value="Harm">Harm</option>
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
                    const effectiveSlotRank = preparedSlotRank(slot, rank);
                    const baseSpellRank = slot.spellName ? lookupCompendiumSpell(slot.spellName)?.r : undefined;
                    const isHeightenedSlot = baseSpellRank !== undefined && baseSpellRank > 0 && baseSpellRank < effectiveSlotRank;
                    return (
                      <div
                        key={si}
                        className={`flex items-center gap-1 rounded-md border px-2 py-1.5 min-h-[38px] text-xs ${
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
                          className="flex-1 min-w-0 text-left truncate flex items-center gap-1"
                        >
                          {slot.spellName ? (
                            <span className="text-[#F3F4F6] truncate">{slot.spellName}</span>
                          ) : (
                            <span className="text-[#6B7280] italic truncate">Empty slot — choose a spell</span>
                          )}
                          {isHeightenedSlot && <span className="text-[10px] text-[#E5B85C] shrink-0">↑ from R{baseSpellRank}</span>}
                          {slot.blendedRank !== undefined && <span className="text-[10px] text-[#E5B85C] shrink-0">blended, R{slot.blendedRank}</span>}
                          {slot.expended && <span className="text-[10px] text-[#9CA3AF] shrink-0">(cast)</span>}
                        </button>
                        {slot.spellName && !slot.expended && (
                          <button type="button" onClick={() => setSlot(ref, null)} className="p-1.5 -mr-1 text-[#6B7280] hover:text-[#E26A66]" title="Empty this slot">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {editingSlot && editingSlot.pcId === pc.id && editingSlot.casterIndex === ci && editingSlot.rank === rank && (
                  fullList ? (
                    <div className="space-y-2">
                      {dragonArcanaChoices({...pc,feats:draft.feats},sc,rank).filter(g=>dragonArcanaPreparation({...pc,feats:draft.feats},sc,g.n,rank)).map(g=><button type="button" key={g.sourceId} className="rounded border border-[#D4A24C]/40 px-2 py-1 text-xs text-[#E5B85C]" onClick={()=>{setSlot(editingSlot,g.n);setEditingSlot(null);}}>Dragon Arcana · {g.n} (rank {g.r})</button>)}
                      {archetypeRankOneGrants({...pc,feats:draft.feats},sc).filter(g=>g.rank<=rank).map(g=>
                        <button type="button" key={g.id} className="rounded border border-[#D4A24C]/40 px-2 py-1 text-xs text-[#E5B85C]"
                          onClick={()=>{setSlot(editingSlot,g.name);setEditingSlot(null);}}>Deity · <SupportDot kind="spell" name={g.name}/> {g.name} (rank {g.rank})</button>)}
                      {apparitionAccessSpells({...pc,feats:draft.feats},sc).filter(g=>g.rank>0&&g.rank<=rank).map(g=>
                        <button type="button" key={g.id} className="rounded border border-[#D4A24C]/40 px-2 py-1 text-xs text-[#E5B85C]"
                          onClick={()=>{setSlot(editingSlot,g.name);setEditingSlot(null);}}>Apparition · <SupportDot kind="spell" name={g.name}/> {g.name} (rank {g.rank})</button>)}
                      {sc.fontAcquisition&&<div className="flex flex-wrap gap-1">
                        {clericDeitySpells(sc.fontAcquisition.deityId).filter(g=>g.rank<=rank&&approvedClericPreparation(sc,g.name,rank)).map(g=>
                          <button type="button" key={g.name} className="rounded border border-[#D4A24C]/40 px-2 py-1 text-xs text-[#E5B85C]"
                            onClick={()=>{setSlot(editingSlot,g.name);setEditingSlot(null);}}>Deity · <SupportDot kind="spell" name={g.name}/> {g.name} (rank {g.rank})</button>)}
                      </div>}
                    <SpellBrowser
                      key={`${ci}-${rank}-${editingSlot.slot}`}
                      title={rank > 1 ? `Prepare a rank ${rank} slot (lower ranks heighten to R${rank})` : `Prepare a rank ${rank} slot`}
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
                          className="w-full pl-6 pr-2 py-1 min-h-[36px] rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
                        />
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-0.5">
                        {book
                          .filter((s) => s.rank <= slotRank && s.name.toLowerCase().includes(bookSearch.toLowerCase()))
                          .sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name))
                          .map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                setSlot(editingSlot, s.name);
                                setEditingSlot(null);
                              }}
                              className="w-full text-left px-2 py-1.5 min-h-[38px] rounded hover:bg-white/5 text-xs text-[#F3F4F6] flex items-center justify-between gap-2"
                            >
                              <span className="truncate"><SupportDot kind="spell" name={s.name}/> {s.name}</span>
                              <span className="text-[10px] shrink-0 tabular-nums">
                                <span className="text-[#9CA3AF]">R{s.rank}</span>
                                {s.rank < slotRank && <span className="text-[#E5B85C]"> → heighten R{slotRank}</span>}
                              </span>
                            </button>
                          ))}
                        {book.filter((s) => s.rank <= slotRank).length === 0 && (
                          <p className="text-[11px] text-[#9CA3AF] p-1">No spellbook spells of rank {slotRank} or lower.</p>
                        )}
                      </div>
                    </div>
                  )
                )}
              </div>
              );
            })}
          </div>
        );
      })}

      {/* Spontaneous casters */}
      {opts.spontaneousCasters.map((ci) => {
        const sc = draft.spellcasters[ci];
        const sigs = new Set((sc.signatureSpells ?? []).map(normalizeRulesName));
        const repertoire = rankedSpells(sc).sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
        const bard=pc.className.toLowerCase()==='bard'&&sc.castingSource!=='archetype';
        const apparition=pc.className==='Animist'&&sc.castingSource==='class'&&sc.name==='Apparition (Divine)';
        const signatureLimit=archetypeCasterEntitlement({...pc,feats:draft.feats},sc)?.signatureLimit??0;
        const owner={...pc,feats:draft.feats,spellcasters:draft.spellcasters};
        const poly=hasEsotericPolymath(owner,sc);
        const polyChoices=poly?polymathChoices(owner,sc):[];
        const before=pc.spellcasters[ci],swaps=mode==='daily'&&before?versatileSignatureSwaps({...pc,feats:draft.feats},before):[];
        const swapped=swaps.findIndex(w=>sigs.has(normalizeRulesName(w.to))&&!sigs.has(normalizeRulesName(w.from)));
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
            {sc.castingSource==='archetype'&&<p className="text-xs text-[#9CA3AF]">Signature choices: {sigs.size}/{signatureLimit}</p>}
            <div className="flex flex-wrap gap-1">
              {repertoire.map((s) => {
                const on = sigs.has(normalizeRulesName(s.name));
                return (
                  <button
                    key={s.id}
                    type="button"
                    disabled={bard||apparition||sc.castingSource==='archetype'&&(mode!=='manage'||!on&&sigs.size>=signatureLimit)}
                    onClick={() => toggleSignature(ci, s.name)}
                    title={apparition?'All apparition ranked spells are signature spells.':bard?'Permanent signature choice; set during creation or advancement.':on ? 'Signature spell — tap to unmark' : 'Mark as signature spell'}
                    className={`inline-flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-full border text-[11px] ${
                      on ? 'border-[#E5B85C] text-[#F3F4F6] bg-[#D4A24C]/15' : 'border-white/15 text-[#B4BAC6]'
                    }`}
                  >
                    <Star className={`w-3 h-3 ${on ? 'fill-[#E5B85C] text-[#E5B85C]' : 'text-[#6B7280]'}`} />
                    <SupportDot kind="spell" name={s.name}/> {s.name} <span className="text-[10px] opacity-70">R{s.rank}</span>
                  </button>
                );
              })}
            </div>
            {swaps.length>0&&<label className="block text-xs text-[#E5B85C]">Versatile Signature · change one signature spell
              <select className="block w-full mt-1 bg-[#11141B] border border-white/15 text-[#F3F4F6] rounded p-2" value={swapped}
                onChange={e=>updateCaster(ci,s=>({...s,signatureSpells:swapSignature(before,swaps[Number(e.target.value)])}))}>
                <option value={-1}>Keep my signature spells</option>
                {swaps.map((w,i)=><option key={w.from+w.to} value={i}>{w.from} becomes {w.to} (R{w.rank})</option>)}
              </select>
            </label>}
            {poly&&<div className="rounded border border-[#D4A24C]/30 p-2 space-y-2 text-xs">
              <div className="font-semibold text-[#E5B85C]">Esoteric Polymath · daily spellbook choice</div>
              <p className="text-[#9CA3AF]">Repertoire spells are in your book automatically. Choose one additional signature spell or a learned spell for today; no extra slots.</p>
              <select className="block w-full bg-[#11141B] border border-white/15 text-[#F3F4F6] rounded p-2" disabled={!canPrepare} value={sc.polymathPrepared?JSON.stringify([sc.polymathPrepared.name,sc.polymathPrepared.rank]):''} onChange={e=>{const choice=polyChoices.find(c=>JSON.stringify([c.name,c.rank])===e.target.value);updateCaster(ci,c=>preparePolymathSpell(owner,c,choice?.name??'',choice?.rank??0));}}>
                <option value="">No daily choice</option>{polyChoices.map(c=><option key={c.name+':'+c.rank} value={JSON.stringify([c.name,c.rank])}>{supportMark('spell',c.name)}{c.name} (R{c.rank}, {c.signature?'extra signature':'temporary repertoire'})</option>)}
              </select>
              <p className="text-[#9CA3AF]">Learned book spells: {(sc.polymathBook??[]).join(', ')||'None yet'}. Record only spells already learned and paid for using the Learn a Spell rules.</p>
              <button type="button" className="rounded border border-white/15 p-2" onClick={()=>setPolymathBrowser({pcId:pc.id,casterIndex:ci})}>Record a learned spell</button>
              {polymathBrowser?.pcId===pc.id&&polymathBrowser.casterIndex===ci&&<SpellBrowser title="Record spell already learned" preset={{traditions:['occult'],kinds:['spell','cantrip'],rarities:['common'],hideOwned:true}} lockTraditions maxRank={Math.max(0,...slotRanks(sc))} ownedNames={[...sc.spells.map(s=>s.name),...(sc.polymathBook??[])]} pickLabel="Confirm learned" onPick={s=>{updateCaster(ci,c=>recordPolymathLearned(owner,c,s.n));setPolymathBrowser(null);}} onClose={()=>setPolymathBrowser(null)}/>}
            </div>}
          </div>
        );
      })}

      {quickStudy && <label className="block text-sm">Quick Study · Choose a subject encountered yesterday or prepared before.
        <input className="block w-full rounded bg-black/30 p-2" maxLength={70} placeholder="Subject, e.g. Sailing"
          value={daily.quickStudyLore??''} onChange={event=>{const subject=event.target.value; updateDaily(d=>({...d,quickStudyLore:subject}));}}/>
      </label>}
      {mode==='daily'&&rootMagicGiftBonus(pc)>0&&!daily.rootMagicGifted&&<label className="block text-xs text-[#B4BAC6] space-y-1">
        Root Magic · give a talisman to an ally (+{rootMagicGiftBonus(pc)} circumstance on their first spell or haunt save today)
        <select className="block w-full rounded bg-[#11141B] border border-white/15 px-2 py-1" value={draft.rootMagicRecipientId??''} onChange={e=>setDrafts(prev=>({...prev,[pc.id]:{...prev[pc.id],rootMagicRecipientId:e.target.value||undefined}}))}>
          <option value="">No gift</option>{characters.filter(p=>p.id!==pc.id).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>}
      {realigned&&<label className="block rounded-lg border border-white/10 p-2.5 text-xs text-[#E5B85C]">Fey-Touched Gnome · primal cantrip
        <select className="block w-full mt-2 rounded bg-[#11141B] text-[#F3F4F6] p-2" value={realigned.current} onChange={e=>updateCaster(realigned.casterIndex,c=>realignCantrip(c,e.target.value,pc.level))}>
          {realigned.options.map(n=><option key={n} value={n}>{n}</option>)}
        </select><span className="block mt-1 text-[#9CA3AF]">A 10-minute meditation changes it once per day.</span>
      </label>}
      <DailyPreparationResources {...{opts,draft,pc,characters,famSearch,setFamSearch,toggleFamiliarAbility,staffCharges,owned,daily,staffSearch,setStaffSearch,chooseStaff,mode,alchemyUsed,alchemyLimit,alchemyPc,alchemyBatch,setAlchemyCount,hasOracularWarning,updateDaily,commander,tacticSearch,setTacticSearch,togglePrepared,toggleFolio,toggleSquadmate:(id:string)=>updateDaily(d=>toggleCommanderSquadmate(pc,characters,d,id))}} onAnimist={change=>setDrafts(prev=>({...prev,[pc.id]:{...prev[pc.id],...change}}))} onChampionArmament={value=>setDrafts(prev=>({...prev,[pc.id]:{...prev[pc.id],championArmamentChoice:value}}))}/>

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
                key={pc.id}
                title={`${choice.label}: ${choice.className ?? ''} feats up to level ${choice.maxFeatLevel}`}
                poolFilter={choice.spellshapeOnly ? isSpellshapeFeat : undefined}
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
          disabled={mode==='daily'&&characters.some(pc=>!!drafts[pc.id]?.animistAttuned&&!!attunementIssue(pc,drafts[pc.id]))}
          onClick={() => {
            if(mode!=='daily')return onSave(drafts);
            const next={...drafts};
            for(const owner of characters.filter(commanderDrillAvailable)){
              const patch=drafts[owner.id],d=patch.daily??{};
              const ids=commanderSquadmates(owner,characters,d);
              if(!validCommanderDrill(owner,characters,d.preparedTactics??[],ids))return;
              next[owner.id]={...patch,daily:{...d,commanderSquadmateIds:ids,squadmateIds:ids}};
            }
            onSave(next);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold disabled:opacity-40"
        >
          <Check className="w-3.5 h-3.5" />
          Save preparations
        </button>
      </div>
    </div>
  );
};
