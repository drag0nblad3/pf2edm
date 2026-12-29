import React, { useEffect, useMemo, useState } from 'react';
import {
  BELLS_MYSTERIES,
  resolveBellsMysteryAttempt,
} from '../../data/campaigns/bells-of-the-seven-fold-seal/crossActMysteries';
import {
  ALL_BELLS_MAPS,
  BELLS_ACT1_ENCOUNTERS,
} from '../../data/campaigns/bells-of-the-seven-fold-seal/encountersAct1';
import {
  adjustBellsEncounter,
  BELLS_AP_MODULE,
} from '../../data/campaigns/bells-of-the-seven-fold-seal/module';
import {
  createInitialBellsState,
  getActSevenBellStakes,
  isValidBellsState,
  KAMI_RELIC_GIFTS,
  kamiRelicSubsystem,
  SEASONAL_TABOOS,
  shrineHarmonySubsystem,
  WARD_BELLS,
} from '../../data/campaigns/bells-of-the-seven-fold-seal/subsystems';
import type {
  BellsApState,
  BellsMysteryId,
  KamiRelicAspectId,
} from '../../data/campaigns/bells-of-the-seven-fold-seal/types';
import { compileEncounterSpec } from '../../lib/campaigns/apFramework/compiler';
import {
  clearSideCampaignSlot,
  getActiveSideSlot,
  readSideCampaignSlotRaw,
  setActiveSideSlot,
  writeSideCampaignSlotRaw,
  type SaveSlotId,
} from '../../lib/campaigns/sideCampaignSaveManager';
import { playSideCampaignSfx } from '../../lib/campaigns/sideCampaignSfx';
import {
  buildDefaultTournamentParty,
  scalePartyForCircuitLevel,
} from '../../lib/campaigns/tournament/tournamentCareerStore';
import { transferPressure } from '../../lib/optionalPuzzleMechanics';
import { hydrateSideCampaignEncounterSprites } from '../../data/sideCampaignSpriteAtlas';
import type { CampaignState, CharacterSheet, CombatEncounterData } from '../../types/pf2e';
import { InspectProvider } from '../InspectOverlay';
import { TacticalCombatBoard } from '../TacticalCombatBoard';
import { SideCampaignSaveBar } from './SideCampaignSaveBar';
import { SideCampaignSpriteGallery } from './SideCampaignSpriteGallery';

const BELLS_STORAGE_KEY = 'pf2edm.bells.sandbox.v1';

type BellsHubTab = 'shrines' | 'mysteries' | 'relics' | 'encounters' | 'roadmap';

function loadBellsSlot(slotId: SaveSlotId): BellsApState {
  const raw = readSideCampaignSlotRaw('bells', slotId, BELLS_STORAGE_KEY);
  if (!raw) return createInitialBellsState();
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidBellsState(parsed) ? parsed : createInitialBellsState();
  } catch {
    return createInitialBellsState();
  }
}

export const BellsSideCampaignDeck: React.FC = () => {
  const [activeSlot, setActiveSlot] = useState<SaveSlotId>(() => getActiveSideSlot('bells'));
  const [state, setState] = useState<BellsApState>(() => loadBellsSlot(getActiveSideSlot('bells')));
  const [tab, setTab] = useState<BellsHubTab>('shrines');
  const [notice, setNotice] = useState<string | null>(null);
  const [activeBattle, setActiveBattle] = useState<{
    encounter: CombatEncounterData;
    party: CharacterSheet[];
  } | null>(null);

  // Mystery puzzle inputs
  const [selectedMysteryId, setSelectedMysteryId] = useState<BellsMysteryId>('bells-mystery-clapper-cipher');
  const [cipherAnswer, setCipherAnswer] = useState('');
  const [basinValues, setBasinValues] = useState<number[]>([5, 1, 0]);
  const [basinMoves, setBasinMoves] = useState(0);
  const [bellChord, setBellChord] = useState<string[]>([]);

  // Relic forge inputs
  const [selectedCharId, setSelectedCharId] = useState<string>('pc-bells-1');
  const [secondaryChoice, setSecondaryChoice] = useState<KamiRelicAspectId>('air');

  const act7Stakes = useMemo(() => getActSevenBellStakes(state), [state]);
  const activeMystery =
    BELLS_MYSTERIES.find((m) => m.id === selectedMysteryId) ?? BELLS_MYSTERIES[0];

  useEffect(() => {
    writeSideCampaignSlotRaw(
      'bells',
      activeSlot,
      JSON.stringify(state),
      {
        summary: `${state.restoredBells.length}/6 Ward-Bells · ${state.spiritHarmony} · ${state.solvedMysteryIds.length}/3 Mysteries`,
        alertText: state.purificationRequired ? 'Purification Rite Required' : null,
      },
      BELLS_STORAGE_KEY,
    );
  }, [state, activeSlot]);

  const handleSelectSlot = (slotId: SaveSlotId) => {
    setActiveSideSlot('bells', slotId);
    setActiveSlot(slotId);
    setState(loadBellsSlot(slotId));
    setActiveBattle(null);
    setNotice(`Loaded ${slotId.replace('-', ' ').toUpperCase()}.`);
  };

  const launchEncounter = async (encounterId: string) => {
    const spec = BELLS_ACT1_ENCOUNTERS.find((e) => e.id === encounterId);
    if (!spec) return;
    const baseCompiled = compileEncounterSpec(spec);
    const flags = new Set<string>(
      state.solvedMysteryIds.map((id) =>
        id === 'bells-mystery-clapper-cipher'
          ? 'bells_mystery_clapper_decoded'
          : id === 'bells-mystery-tide-weir-balance'
            ? 'bells_mystery_weir_harmonized'
            : 'bells_mystery_sevenfold_chord_solved',
      ),
    );
    const adjusted = adjustBellsEncounter({} as CampaignState, state, baseCompiled, flags);
    const hydrated = await hydrateSideCampaignEncounterSprites(adjusted, 'bells');
    const party = scalePartyForCircuitLevel(buildDefaultTournamentParty(), spec.intendedPartyLevel);
    playSideCampaignSfx('arenaBell');
    setActiveBattle({ encounter: hydrated, party });
  };

  const submitMystery = () => {
    const result =
      activeMystery.mechanic.kind === 'cipher'
        ? resolveBellsMysteryAttempt(state, activeMystery.id, { kind: 'cipher', answer: cipherAnswer })
        : activeMystery.mechanic.kind === 'pressure'
          ? resolveBellsMysteryAttempt(state, activeMystery.id, {
              kind: 'pressure',
              values: basinValues,
              moves: basinMoves,
            })
          : resolveBellsMysteryAttempt(state, activeMystery.id, { kind: 'melody', notes: bellChord });
    setState(result.state);
    setNotice(result.message);
    playSideCampaignSfx(result.solved ? 'crowdSwell' : 'warhorn');
  };

  if (activeBattle) {
    return (
      <section className="rounded-xl border border-[#C94A38]/60 bg-[#0F131B] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#151A24] p-4">
          <div>
            <p className="text-xs font-medium text-[#E5B24E]">
              Bells of the Seven-Fold Seal · Live Tactical Encounter
            </p>
            <h3 className="text-lg font-display font-semibold text-[#F3F4F6]">
              {activeBattle.encounter.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setActiveBattle(null)}
            className="px-3 py-1.5 rounded border border-white/15 bg-[#0F131B] text-xs text-[#CBD5E1] hover:text-white"
          >
            Return to Shrine Barge
          </button>
        </div>
        <InspectProvider>
          <TacticalCombatBoard
            encounter={activeBattle.encounter}
            encounterStartSeconds={0}
            party={activeBattle.party}
            worldFlags={[]}
            onComplete={() => {
              setActiveBattle(null);
              setNotice(`Victory in ${activeBattle.encounter.title}! Shrine spirits sing across the harbor.`);
            }}
            onDefeat={() => {
              setActiveBattle(null);
              setNotice(`Regrouped aboard the Quiet Reed after ${activeBattle.encounter.title}.`);
            }}
          />
        </InspectProvider>
      </section>
    );
  }

  const relicList = Object.values(state.characterRelics);
  const activeRelic = state.characterRelics[selectedCharId] ?? relicList[0];

  return (
    <section className="rounded-xl border border-[#C94A38]/45 bg-[#151A24] p-5 space-y-5">
      {/* Header Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center border-b border-white/10 pb-4">
        <div className="lg:col-span-8 space-y-1">
          <p className="text-xs font-medium text-[#E5B24E]">
            Tian Xia Mythic Pilgrimage · Levels 1–20 · Isolated Side-Campaign Module
          </p>
          <h2 className="text-2xl font-display font-bold text-[#F3F4F6]">
            {BELLS_AP_MODULE.title}
          </h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">{BELLS_AP_MODULE.overarchingPlot}</p>
        </div>
        <div className="lg:col-span-4 rounded-lg overflow-hidden border border-white/10 bg-[#0B0E14]">
          <img
            src={ALL_BELLS_MAPS[0].url}
            alt={ALL_BELLS_MAPS[0].label}
            referrerPolicy="no-referrer"
            className="w-full h-32 object-cover block"
          />
        </div>
      </div>

      <SideCampaignSaveBar
        campaignId="bells"
        activeSlot={activeSlot}
        legacyKey={BELLS_STORAGE_KEY}
        onSelectSlot={handleSelectSlot}
        onExportJson={() => JSON.stringify(state)}
        onImportJson={(raw) => {
          try {
            const parsed: unknown = JSON.parse(raw);
            if (!isValidBellsState(parsed)) return { ok: false, message: 'Invalid Bells save JSON.' };
            setState(parsed);
            return { ok: true, message: 'Imported Bells pilgrimage save.' };
          } catch {
            return { ok: false, message: 'Malformed JSON payload.' };
          }
        }}
        onResetSlot={() => {
          clearSideCampaignSlot('bells', activeSlot, BELLS_STORAGE_KEY);
          setState(createInitialBellsState());
          setNotice('Reset Mist-Cedar Harbor pilgrimage slot.');
        }}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Ward-Bells Restored</p>
          <p className="text-base font-semibold text-[#F3F4F6] tabular-nums">
            {state.restoredBells.length} / 6
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Spirit-Court Harmony</p>
          <p className="text-base font-semibold text-[#E5B24E] tabular-nums">
            {state.spiritHarmony} ({state.harmonyScore >= 0 ? `+${state.harmonyScore}` : state.harmonyScore})
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Tian Xia Mysteries</p>
          <p className="text-base font-semibold text-[#52C28E] tabular-nums">
            {state.solvedMysteryIds.length} / {BELLS_MYSTERIES.length} Solved
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Etiquette Standing</p>
          <p className={`text-base font-semibold ${state.purificationRequired ? 'text-[#F87171]' : 'text-[#52C28E]'}`}>
            {state.purificationRequired ? 'Purification Needed' : 'In Harmony'}
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#E5B24E]/40 bg-[#E5B24E]/10 px-3.5 py-2 text-xs text-[#F5D38E]">
          {notice}
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3 text-xs">
        {(
          [
            ['shrines', 'Shrine Harmony & Ward-Bells'],
            ['mysteries', `Campaign Mysteries (${state.solvedMysteryIds.length}/3)`],
            ['relics', 'Kami-Bound Relics'],
            ['encounters', 'Act I Tactical Encounters (5)'],
            ['roadmap', '7-Act Pilgrimage (L1–20)'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-md border font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === id
                ? 'border-[#C94A38] bg-[#C94A38]/20 text-[#F8FAFC]'
                : 'border-white/10 bg-[#0F131B] text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'shrines' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-7 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">Six Provincial Ward-Bells</h3>
              {state.purificationRequired && (
                <button
                  type="button"
                  onClick={() => {
                    const res = shrineHarmonySubsystem.applyAction(
                      state,
                      { type: 'perform-purification-rite' },
                      {} as CampaignState,
                    );
                    setState(res.state);
                    setNotice(res.logEntry ?? 'Purification complete.');
                    playSideCampaignSfx('stoneLatch');
                  }}
                  className="px-3 py-1 rounded border border-[#52C28E] bg-[#52C28E]/15 text-[#A7F3D0] font-medium"
                >
                  Perform Purification Rite
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WARD_BELLS.map((bell) => {
                const restored = state.restoredBells.includes(bell.id);
                return (
                  <div
                    key={bell.id}
                    className={`rounded-lg border p-3 space-y-1.5 ${
                      restored ? 'border-[#52C28E]/50 bg-[#52C28E]/5' : 'border-white/10 bg-[#0F131B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[#F3F4F6]">{bell.title}</p>
                      <span className="text-[10px] text-[#E5B24E]">Act {bell.actNumber}</span>
                    </div>
                    <p className="text-[11px] text-[#9CA3AF]">{bell.region} · {bell.pitchNote}</p>
                    <p className="text-[11px] text-[#CBD5E1]">{bell.actSevenEffect}</p>
                    {!restored && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = shrineHarmonySubsystem.applyAction(
                            state,
                            { type: 'restore-bell', bellId: bell.id },
                            {} as CampaignState,
                          );
                          setState(res.state);
                          setNotice(res.logEntry ?? null);
                          playSideCampaignSfx('arenaBell');
                        }}
                        className="mt-1 px-2.5 py-1 rounded border border-[#E5B24E]/60 bg-[#E5B24E]/15 text-[#F5D38E] hover:bg-[#E5B24E]/25"
                      >
                        Recast Ward-Bell (+1 Harmony)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
              <p className="font-semibold text-[#E5B24E]">Act VII · Sanctum of the Seventh Seal Stakes</p>
              <p className="text-[#CBD5E1] leading-relaxed">{act7Stakes.summary}</p>
              <p className="text-[11px] text-[#9CA3AF]">
                Tor Linnorm Status:{' '}
                <span className={act7Stakes.torLinnormPacified ? 'text-[#52C28E] font-semibold' : 'text-[#F5D38E]'}>
                  {act7Stakes.torLinnormPacified ? 'Pacified by Harmonized Bells' : 'Awake & Restless'}
                </span>
              </p>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
              <p className="font-semibold text-[#F3F4F6]">Seasonal Spirit Taboos</p>
              {SEASONAL_TABOOS.map((taboo) => {
                const honored = state.honoredTabooIds.includes(taboo.id);
                const broken = state.brokenTabooIds.includes(taboo.id);
                return (
                  <div key={taboo.id} className="rounded border border-white/10 bg-[#151A24] p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-[#F3F4F6]">{taboo.title}</p>
                      <span className="text-[10px] text-[#9CA3AF]">Act {taboo.actNumber}</span>
                    </div>
                    <p className="text-[11px] text-[#9CA3AF]">{taboo.rule}</p>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={honored}
                        onClick={() => {
                          const res = shrineHarmonySubsystem.applyAction(
                            state,
                            { type: 'honor-taboo', tabooId: taboo.id },
                            {} as CampaignState,
                          );
                          setState(res.state);
                          setNotice(res.logEntry ?? null);
                        }}
                        className="px-2 py-0.5 rounded border border-[#52C28E]/50 bg-[#52C28E]/10 text-[#A7F3D0] disabled:opacity-40"
                      >
                        {honored ? 'Honored' : 'Honor (+1)'}
                      </button>
                      <button
                        type="button"
                        disabled={broken}
                        onClick={() => {
                          const res = shrineHarmonySubsystem.applyAction(
                            state,
                            { type: 'break-taboo', tabooId: taboo.id },
                            {} as CampaignState,
                          );
                          setState(res.state);
                          setNotice(res.logEntry ?? null);
                        }}
                        className="px-2 py-0.5 rounded border border-[#F87171]/50 bg-[#F87171]/10 text-[#FCA5A5] disabled:opacity-40"
                      >
                        {broken ? 'Violated' : 'Violate (-2)'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'mysteries' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {BELLS_MYSTERIES.map((m, idx) => {
              const done = state.solvedMysteryIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMysteryId(m.id)}
                  className={`px-3 py-1.5 rounded border whitespace-nowrap shrink-0 ${
                    m.id === activeMystery.id
                      ? 'border-[#E5B24E] bg-[#E5B24E]/20 text-white font-medium'
                      : done
                        ? 'border-[#52C28E]/50 bg-[#52C28E]/10 text-[#A7F3D0]'
                        : 'border-white/10 bg-[#0F131B] text-[#9CA3AF]'
                  }`}
                >
                  {done ? 'Solved · ' : `Mystery ${idx + 1} · `}
                  {m.title}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{activeMystery.title}</h3>
                <span className="text-[11px] text-[#E5B24E]">{activeMystery.actSpan}</span>
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">{activeMystery.prompt}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded border border-[#52C28E]/30 bg-[#52C28E]/5 p-2.5">
                  <p className="font-semibold text-[#52C28E]">Payoff on Solve</p>
                  <p className="text-[#CBD5E1] mt-0.5">{activeMystery.rewardSummary}</p>
                </div>
                <div className="rounded border border-[#F87171]/30 bg-[#F87171]/5 p-2.5">
                  <p className="font-semibold text-[#FCA5A5]">Stake on Failure</p>
                  <p className="text-[#CBD5E1] mt-0.5">{activeMystery.stakeSummary}</p>
                </div>
              </div>
              <div className="rounded border border-white/10 bg-[#151A24] p-2.5 space-y-1">
                <p className="text-[11px] font-semibold text-[#E5B24E]">Shrine Clues</p>
                {(activeMystery.puzzle.clueFlags ?? []).map((c) => (
                  <p key={c.flag} className="text-[11px] text-[#9CA3AF]">• {c.hint}</p>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
              {state.solvedMysteryIds.includes(activeMystery.id) ? (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#52C28E]">Mystery Harmonized</p>
                  <p className="text-[#CBD5E1]">{activeMystery.puzzle.solveNarration}</p>
                </div>
              ) : activeMystery.mechanic.kind === 'cipher' ? (
                <div className="space-y-2.5">
                  <p className="font-mono text-base tracking-widest text-[#E5B24E] bg-[#151A24] rounded px-3 py-2 text-center border border-white/10">
                    {activeMystery.mechanic.ciphertext}
                  </p>
                  <input
                    type="text"
                    value={cipherAnswer}
                    onChange={(e) => setCipherAnswer(e.target.value)}
                    placeholder="Decode Oni warlord name..."
                    aria-label="Decoded Bells cipher answer"
                    className="w-full px-3 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6] font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={submitMystery}
                    className="w-full py-1.5 rounded border border-[#C94A38] bg-[#C94A38]/25 text-white font-semibold"
                  >
                    Speak True Name
                  </button>
                </div>
              ) : activeMystery.mechanic.kind === 'pressure' ? (
                <div className="space-y-2.5">
                  <div className="flex justify-between">
                    <p className="font-semibold text-[#F3F4F6]">Offering Basins (Target 2/2/2)</p>
                    <span className="text-[#E5B24E] tabular-nums">
                      Pours: {basinMoves}/{activeMystery.mechanic.maxMoves}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {activeMystery.mechanic.chambers.map((label, i) => (
                      <div key={label} className="rounded border border-white/10 bg-[#151A24] p-2">
                        <p className="text-[10px] text-[#9CA3AF] truncate">{label}</p>
                        <p className="text-lg font-bold text-[#F3F4F6]">{basinValues[i]}</p>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {(
                      [
                        [0, 1, 'Harbor -> Weir'],
                        [0, 2, 'Harbor -> Cedar'],
                        [1, 0, 'Weir -> Harbor'],
                        [1, 2, 'Weir -> Cedar'],
                        [2, 0, 'Cedar -> Harbor'],
                        [2, 1, 'Cedar -> Weir'],
                      ] as const
                    ).map(([from, to, label]) => (
                      <button
                        key={label}
                        type="button"
                        disabled={basinValues[from] <= 0}
                        onClick={() => {
                          setBasinValues((prev) => transferPressure(prev, from, to));
                          setBasinMoves((m) => m + 1);
                        }}
                        className="px-2 py-1 rounded border border-white/15 bg-[#151A24] text-[#CBD5E1] disabled:opacity-40"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBasinValues([5, 1, 0]);
                        setBasinMoves(0);
                      }}
                      className="px-3 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#9CA3AF]"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={submitMystery}
                      className="flex-1 py-1.5 rounded border border-[#C94A38] bg-[#C94A38]/25 text-white font-semibold"
                    >
                      Offer Still Water
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="font-semibold text-[#F3F4F6]">Strike Six Ward-Bells in Pilgrimage Order</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {activeMystery.mechanic.notes.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          playSideCampaignSfx('arenaBell');
                          setBellChord((prev) => (prev.length >= 6 ? [n.id] : [...prev, n.id]));
                        }}
                        className="px-2 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6] hover:border-[#E5B24E]"
                      >
                        {n.label}
                      </button>
                    ))}
                  </div>
                  <p className="font-mono text-[11px] text-[#E5B24E] bg-[#151A24] rounded px-2.5 py-1.5 border border-white/10">
                    {bellChord.length ? bellChord.join(' -> ').toUpperCase() : '(Select 6 bells)'}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setBellChord([])}
                      className="px-3 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#9CA3AF]"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={submitMystery}
                      className="flex-1 py-1.5 rounded border border-[#C94A38] bg-[#C94A38]/25 text-white font-semibold"
                    >
                      Sound Seventh-Fold Chord
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'relics' && activeRelic && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 space-y-2">
            {relicList.map((r) => (
              <button
                key={r.characterId}
                type="button"
                onClick={() => setSelectedCharId(r.characterId)}
                className={`w-full text-left rounded-lg border p-3 space-y-1 ${
                  r.characterId === activeRelic.characterId
                    ? 'border-[#E5B24E] bg-[#E5B24E]/10'
                    : 'border-white/10 bg-[#0F131B]'
                }`}
              >
                <p className="font-semibold text-[#F3F4F6]">{r.kamiName}</p>
                <p className="text-[#E5B24E]">{r.vesselName} ({r.mode})</p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Primary: {r.primaryAspect ?? 'Unawakened'} {r.secondaryAspect ? `· Secondary: ${r.secondaryAspect}` : ''} · {r.awakenedGiftIds.length} gifts
                </p>
              </button>
            ))}
            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-2">
              <p className="font-semibold text-[#F3F4F6]">Awaken Level 9 Secondary Aspect</p>
              <div className="flex gap-2">
                <select
                  value={secondaryChoice}
                  onChange={(e) => setSecondaryChoice(e.target.value as KamiRelicAspectId)}
                  className="flex-1 px-2 py-1 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                >
                  {(['wood', 'water', 'air', 'fire', 'celestial', 'soul', 'beast'] as const).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const res = kamiRelicSubsystem.applyAction(
                      state,
                      {
                        type: 'awaken-secondary-aspect',
                        characterId: activeRelic.characterId,
                        aspect: secondaryChoice,
                        characterLevel: 9,
                      },
                      {} as CampaignState,
                    );
                    setState(res.state);
                    setNotice(res.logEntry ?? res.reason ?? null);
                  }}
                  className="px-2.5 py-1 rounded border border-[#E5B24E]/60 bg-[#E5B24E]/15 text-[#F5D38E]"
                >
                  Bond
                </button>
              </div>
            </div>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {KAMI_RELIC_GIFTS.filter(
              (g) => g.aspect === activeRelic.primaryAspect || g.aspect === activeRelic.secondaryAspect,
            ).map((gift) => {
              const unlocked = activeRelic.awakenedGiftIds.includes(gift.id);
              return (
                <div
                  key={gift.id}
                  className={`rounded-lg border p-3 space-y-1.5 ${
                    unlocked ? 'border-[#52C28E]/50 bg-[#52C28E]/5' : 'border-white/10 bg-[#0F131B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#F3F4F6]">{gift.name}</p>
                    <span className="text-[10px] text-[#E5B24E] uppercase">Lv {gift.minLevel} {gift.tier}</span>
                  </div>
                  <p className="text-[11px] text-[#CBD5E1]">{gift.mechanicalContract}</p>
                  {!unlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = kamiRelicSubsystem.applyAction(
                          state,
                          {
                            type: 'awaken-gift',
                            characterId: activeRelic.characterId,
                            giftId: gift.id,
                            characterLevel: gift.minLevel,
                          },
                          {} as CampaignState,
                        );
                        setState(res.state);
                        setNotice(res.logEntry ?? res.reason ?? null);
                      }}
                      className="px-2.5 py-1 rounded border border-[#E5B24E]/60 bg-[#E5B24E]/15 text-[#F5D38E]"
                    >
                      Awaken Gift
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'encounters' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {BELLS_ACT1_ENCOUNTERS.map((enc) => (
              <div key={enc.id} className="rounded-lg border border-white/10 bg-[#0F131B] overflow-hidden flex flex-col">
                {enc.backgroundMapUrl && (
                  <img
                    src={enc.backgroundMapUrl}
                    alt={enc.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover block border-b border-white/10"
                  />
                )}
                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <p className="text-[11px] text-[#E5B24E]">{enc.subtitle}</p>
                    <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{enc.title}</h3>
                    <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{enc.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void launchEncounter(enc.id);
                    }}
                    className="w-full py-1.5 rounded border border-[#C94A38] bg-[#C94A38]/20 text-[#F8FAFC] font-semibold hover:bg-[#C94A38]/35"
                  >
                    Launch Live Combat (Lv {enc.intendedPartyLevel})
                  </button>
                </div>
              </div>
            ))}
          </div>
          <SideCampaignSpriteGallery
            campaignId="bells"
            accentClass="text-[#E5B24E]"
            heading="Bells of the Seven-Fold Seal — Tian Xia Standee Roster"
            subtitle="All 16 Act I–VII spirits, kami, smugglers, dragons, and Oni bosses sliced from two 4×2 sheets."
          />
        </div>
      )}

      {tab === 'roadmap' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {BELLS_AP_MODULE.roadmap.map((act) => (
            <div key={act.actNumber} className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{act.title}</h3>
                <span className="text-[11px] text-[#E5B24E]">{act.levelBand}</span>
              </div>
              <p className="text-[11px] text-[#9CA3AF]">{act.region} — {act.summary}</p>
              <div className="space-y-1 border-t border-white/10 pt-2">
                {act.chapters.map((ch) => (
                  <p key={ch.sessionNumber} className="text-[11px] text-[#CBD5E1]">
                    <span className="text-[#E5B24E] font-medium">S{ch.sessionNumber}: {ch.title}</span> — {ch.premise}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
