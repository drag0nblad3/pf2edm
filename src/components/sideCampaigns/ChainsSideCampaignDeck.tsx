import React, { useEffect, useMemo, useState } from 'react';
import {
  CHAINS_MYSTERIES,
  resolveChainsMysteryAttempt,
} from '../../data/campaigns/chains-of-the-ashen-crown/crossActMysteries';
import {
  ALL_CHAINS_MAPS,
  CHAINS_ACT1_ENCOUNTERS,
} from '../../data/campaigns/chains-of-the-ashen-crown/encountersAct1';
import {
  adjustChainsEncounter,
  CHAINS_AP_MODULE,
} from '../../data/campaigns/chains-of-the-ashen-crown/module';
import {
  createInitialChainsState,
  getActSevenCharterStakes,
  INFERNAL_LOOPHOLES,
  isValidChainsState,
  OATH_RELIC_GIFTS,
  oathRelicSubsystem,
  safehouseHeatSubsystem,
} from '../../data/campaigns/chains-of-the-ashen-crown/subsystems';
import type {
  ChainsApState,
  ChainsMysteryId,
  OathRelicAspectId,
} from '../../data/campaigns/chains-of-the-ashen-crown/types';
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
import { hydrateSideCampaignEncounterSprites } from '../../data/sideCampaignSpriteAtlas';
import type { CampaignState, CharacterSheet, CombatEncounterData } from '../../types/pf2e';
import { InspectProvider } from '../InspectOverlay';
import { TacticalCombatBoard } from '../TacticalCombatBoard';
import { SideCampaignSaveBar } from './SideCampaignSaveBar';
import { SideCampaignSpriteGallery } from './SideCampaignSpriteGallery';

const CHAINS_STORAGE_KEY = 'pf2edm.chains.sandbox.v1';

type ChainsHubTab = 'dossier' | 'mysteries' | 'relics' | 'encounters' | 'roadmap';

function loadChainsSlot(slotId: SaveSlotId): ChainsApState {
  const raw = readSideCampaignSlotRaw('chains', slotId, CHAINS_STORAGE_KEY);
  if (!raw) return createInitialChainsState();
  try {
    const parsed: unknown = JSON.parse(raw);
    return isValidChainsState(parsed) ? parsed : createInitialChainsState();
  } catch {
    return createInitialChainsState();
  }
}

export const ChainsSideCampaignDeck: React.FC = () => {
  const [activeSlot, setActiveSlot] = useState<SaveSlotId>(() => getActiveSideSlot('chains'));
  const [state, setState] = useState<ChainsApState>(() => loadChainsSlot(getActiveSideSlot('chains')));
  const [tab, setTab] = useState<ChainsHubTab>('dossier');
  const [notice, setNotice] = useState<string | null>(null);
  const [activeBattle, setActiveBattle] = useState<{
    encounter: CombatEncounterData;
    party: CharacterSheet[];
  } | null>(null);

  // Mystery inputs
  const [selectedMysteryId, setSelectedMysteryId] = useState<ChainsMysteryId>(
    'chains-mystery-red-wax-cipher',
  );
  const [cipherAnswer, setCipherAnswer] = useState('');
  const [selectedCoord, setSelectedCoord] = useState<{ x: number; y: number } | null>(null);
  const [dialSelections, setDialSelections] = useState<Record<string, string>>({
    'clause-witness': 'Sealed by Vex',
    'clause-jurisdiction': 'Single Maritime Levy',
    'clause-sublease': 'Approved by Dis',
    'clause-default': 'Paid in Full',
  });

  // Relic inputs
  const [selectedCharId, setSelectedCharId] = useState<string>('pc-chains-1');
  const [secondaryChoice, setSecondaryChoice] = useState<OathRelicAspectId>('metal');

  const act7Stakes = useMemo(() => getActSevenCharterStakes(state), [state]);
  const activeMystery =
    CHAINS_MYSTERIES.find((m) => m.id === selectedMysteryId) ?? CHAINS_MYSTERIES[0];

  useEffect(() => {
    writeSideCampaignSlotRaw(
      'chains',
      activeSlot,
      JSON.stringify(state),
      {
        summary: `Heat ${state.safehouseHeat}/6 (${state.heatTier}) · ${state.collectedLoopholes.length}/6 Loopholes · ${state.solvedMysteryIds.length}/3 Mysteries`,
        alertText: state.compromisedSweepActive ? 'Compromised Door Sweep!' : null,
      },
      CHAINS_STORAGE_KEY,
    );
  }, [state, activeSlot]);

  const handleSelectSlot = (slotId: SaveSlotId) => {
    setActiveSideSlot('chains', slotId);
    setActiveSlot(slotId);
    setState(loadChainsSlot(slotId));
    setActiveBattle(null);
    setNotice(`Loaded ${slotId.replace('-', ' ').toUpperCase()}.`);
  };

  const launchEncounter = async (encounterId: string) => {
    const spec = CHAINS_ACT1_ENCOUNTERS.find((e) => e.id === encounterId);
    if (!spec) return;
    const baseCompiled = compileEncounterSpec(spec);
    const flags = new Set<string>(
      state.solvedMysteryIds.map((id) =>
        id === 'chains-mystery-red-wax-cipher'
          ? 'chains_mystery_red_wax_decoded'
          : id === 'chains-mystery-velvet-grid'
            ? 'chains_mystery_velvet_grid_solved'
            : 'chains_mystery_voiding_seal_solved',
      ),
    );
    const adjusted = adjustChainsEncounter({} as CampaignState, state, baseCompiled, flags);
    const hydrated = await hydrateSideCampaignEncounterSprites(adjusted, 'chains');
    const party = scalePartyForCircuitLevel(buildDefaultTournamentParty(), spec.intendedPartyLevel);
    playSideCampaignSfx('warhorn');
    setActiveBattle({ encounter: hydrated, party });
  };

  const submitMystery = () => {
    let result;
    if (activeMystery.puzzle.mechanic?.kind === 'cipher') {
      result = resolveChainsMysteryAttempt(state, activeMystery.id, {
        kind: 'cipher',
        answer: cipherAnswer,
      });
    } else if (activeMystery.puzzle.mechanic?.kind === 'triangulation') {
      if (!selectedCoord) {
        setNotice('Choose a 5×5 district sector before dispatching the Velvet Alley lookout.');
        return;
      }
      result = resolveChainsMysteryAttempt(state, activeMystery.id, {
        kind: 'triangulation',
        x: selectedCoord.x,
        y: selectedCoord.y,
      });
    } else {
      result = resolveChainsMysteryAttempt(state, activeMystery.id, {
        kind: 'dials',
        selections: dialSelections,
      });
    }
    setState(result.state);
    setNotice(result.message);
    playSideCampaignSfx(result.solved ? 'crowdSwell' : 'warhorn');
  };

  if (activeBattle) {
    return (
      <section className="rounded-xl border border-[#C73848]/60 bg-[#0F131B] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#151A24] p-4">
          <div>
            <p className="text-xs font-medium text-[#E5A946]">
              Chains of the Ashen Crown · Live Tactical Encounter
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
            Slip Back to Sunken Proscenium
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
              setNotice(`Operation complete: ${activeBattle.encounter.title}! Cell slipped cleanly through the canal hatches.`);
            }}
            onDefeat={() => {
              const res = safehouseHeatSubsystem.applyAction(
                state,
                {
                  type: 'adjust-heat',
                  delta: 1,
                  reason: `Withdrawal from ${activeBattle.encounter.title}`,
                },
                {} as CampaignState,
              );
              setState(res.state);
              setActiveBattle(null);
              setNotice(`Retreated under curfew (+1 Heat).`);
            }}
          />
        </InspectProvider>
      </section>
    );
  }

  const activeRelic =
    state.characterRelics.find((r) => r.characterId === selectedCharId) ?? state.characterRelics[0];

  return (
    <section className="rounded-xl border border-[#C73848]/45 bg-[#151A24] p-5 space-y-5">
      {/* Header Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center border-b border-white/10 pb-4">
        <div className="lg:col-span-8 space-y-1">
          <p className="text-xs font-medium text-[#E5A946]">
            Cheliax, Ravounel &amp; Dis Revolutionary Noir · Levels 1–20 · Isolated Side-Campaign Module
          </p>
          <h2 className="text-2xl font-display font-bold text-[#F3F4F6]">
            {CHAINS_AP_MODULE.title}
          </h2>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">{CHAINS_AP_MODULE.overarchingPlot}</p>
        </div>
        <div className="lg:col-span-4 rounded-lg overflow-hidden border border-white/10 bg-[#0B0E14]">
          <img
            src={ALL_CHAINS_MAPS[0].url}
            alt={ALL_CHAINS_MAPS[0].label}
            referrerPolicy="no-referrer"
            className="w-full h-32 object-cover block"
          />
        </div>
      </div>

      <SideCampaignSaveBar
        campaignId="chains"
        activeSlot={activeSlot}
        legacyKey={CHAINS_STORAGE_KEY}
        onSelectSlot={handleSelectSlot}
        onExportJson={() => JSON.stringify(state)}
        onImportJson={(raw) => {
          try {
            const parsed: unknown = JSON.parse(raw);
            if (!isValidChainsState(parsed)) return { ok: false, message: 'Invalid Chains save JSON.' };
            setState(parsed);
            return { ok: true, message: 'Imported Chains rebel cell save.' };
          } catch {
            return { ok: false, message: 'Malformed JSON payload.' };
          }
        }}
        onResetSlot={() => {
          clearSideCampaignSlot('chains', activeSlot, CHAINS_STORAGE_KEY);
          setState(createInitialChainsState());
          setNotice('Reset Sunken Proscenium cell slot.');
        }}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Thrune Scrutiny (Heat)</p>
          <p
            className={`text-base font-semibold tabular-nums ${
              state.safehouseHeat >= 4 ? 'text-[#F87171]' : state.safehouseHeat >= 2 ? 'text-[#E5A946]' : 'text-[#52C28E]'
            }`}
          >
            {state.safehouseHeat} / 6 · {state.heatTier}
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Cover Identities</p>
          <p
            className={`text-base font-semibold ${
              state.coverIdentityStatus === 'Fresh'
                ? 'text-[#52C28E]'
                : state.coverIdentityStatus === 'Suspected'
                  ? 'text-[#E5A946]'
                  : 'text-[#F87171]'
            }`}
          >
            {state.coverIdentityStatus}
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Infernal Loopholes</p>
          <p className="text-base font-semibold text-[#F3F4F6] tabular-nums">
            {state.collectedLoopholes.length} / 6 ({state.invokedLoopholes.length} invoked)
          </p>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#0F131B] px-3 py-2">
          <p className="text-[11px] text-[#9CA3AF]">Campaign Mysteries</p>
          <p className="text-base font-semibold text-[#52C28E] tabular-nums">
            {state.solvedMysteryIds.length} / {CHAINS_MYSTERIES.length} Cracked
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#E5A946]/40 bg-[#E5A946]/10 px-3.5 py-2 text-xs text-[#F5D38E]">
          {notice}
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-3 text-xs">
        {(
          [
            ['dossier', 'Safehouse Heat & Loopholes'],
            ['mysteries', `Campaign Mysteries (${state.solvedMysteryIds.length}/3)`],
            ['relics', 'Unbound Oath-Relics (Purify/Subvert)'],
            ['encounters', 'Act I Tactical Encounters (5)'],
            ['roadmap', '7-Act Revolution (L1–20)'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-md border font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === id
                ? 'border-[#C73848] bg-[#C73848]/20 text-[#F8FAFC]'
                : 'border-white/10 bg-[#0F131B] text-[#CBD5E1] hover:border-white/25'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'dossier' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2.5">
              <p className="font-semibold text-[#F3F4F6]">Sunken Proscenium Cell Controls</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const res = safehouseHeatSubsystem.applyAction(
                      state,
                      { type: 'run-broadsheet-counter-rumor' },
                      {} as CampaignState,
                    );
                    setState(res.state);
                    setNotice(res.logEntry ?? null);
                    playSideCampaignSfx('receiptStamp');
                  }}
                  className="px-3 py-1.5 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[#A7F3D0]"
                >
                  Print Broadsheets (-1 Heat / Refresh Cover)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = safehouseHeatSubsystem.applyAction(
                      state,
                      {
                        type: 'adjust-heat',
                        delta: 1,
                        reason: 'Loud curfew raid reported by Dottari patrol',
                      },
                      {} as CampaignState,
                    );
                    setState(res.state);
                    setNotice(res.logEntry ?? null);
                  }}
                  className="px-3 py-1.5 rounded border border-[#F87171]/50 bg-[#F87171]/10 text-[#FCA5A5]"
                >
                  Trigger Patrol Alert (+1 Heat)
                </button>
                {state.compromisedSweepActive && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = safehouseHeatSubsystem.applyAction(
                        state,
                        { type: 'resolve-compromised-sweep' },
                        {} as CampaignState,
                      );
                      setState(res.state);
                      setNotice(res.logEntry ?? null);
                      playSideCampaignSfx('stoneLatch');
                    }}
                    className="w-full py-1.5 rounded border border-[#E5A946] bg-[#E5A946]/20 text-white font-semibold"
                  >
                    Repel Compromised Door Sweep (Drops Heat → 2)
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
              <p className="font-semibold text-[#E5A946]">Act VII · Contract Chancellery of Dis Stakes</p>
              <p className="text-[#CBD5E1] leading-relaxed">{act7Stakes.baalzerekCondition}</p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {INFERNAL_LOOPHOLES.map((lp) => {
              const collected = state.collectedLoopholes.includes(lp.id);
              const invoked = state.invokedLoopholes.includes(lp.id);
              return (
                <div
                  key={lp.id}
                  className={`rounded-lg border p-3 space-y-1.5 ${
                    invoked
                      ? 'border-[#52C28E]/50 bg-[#52C28E]/5'
                      : collected
                        ? 'border-[#E5A946]/50 bg-[#E5A946]/5'
                        : 'border-white/10 bg-[#0F131B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#F3F4F6]">{lp.title}</p>
                    <span className="text-[10px] text-[#E5A946]">Act {lp.actNumber}</span>
                  </div>
                  <p className="text-[11px] text-[#9CA3AF]">Target: {lp.targetBoss}</p>
                  <p className="text-[11px] text-[#CBD5E1]">{lp.tacticalPayoff}</p>
                  <div className="flex gap-1.5 pt-1">
                    {!collected ? (
                      <button
                        type="button"
                        onClick={() => {
                          const res = safehouseHeatSubsystem.applyAction(
                            state,
                            { type: 'collect-loophole', loopholeId: lp.id },
                            {} as CampaignState,
                          );
                          setState(res.state);
                          setNotice(res.logEntry ?? null);
                        }}
                        className="px-2.5 py-1 rounded border border-[#E5A946]/60 bg-[#E5A946]/15 text-[#F5D38E]"
                      >
                        Notarize Clause
                      </button>
                    ) : !invoked ? (
                      <button
                        type="button"
                        onClick={() => {
                          const res = safehouseHeatSubsystem.applyAction(
                            state,
                            { type: 'invoke-loophole', loopholeId: lp.id },
                            {} as CampaignState,
                          );
                          setState(res.state);
                          setNotice(res.logEntry ?? null);
                          playSideCampaignSfx('crowdSwell');
                        }}
                        className="px-2.5 py-1 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[#A7F3D0]"
                      >
                        Invoke Against Boss
                      </button>
                    ) : (
                      <span className="text-[11px] text-[#52C28E] font-medium">Invoked on Record</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'mysteries' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap gap-1.5">
            {CHAINS_MYSTERIES.map((m, idx) => {
              const done = state.solvedMysteryIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMysteryId(m.id)}
                  className={`px-3 py-1.5 rounded border whitespace-nowrap shrink-0 ${
                    m.id === activeMystery.id
                      ? 'border-[#E5A946] bg-[#E5A946]/20 text-white font-medium'
                      : done
                        ? 'border-[#52C28E]/50 bg-[#52C28E]/10 text-[#A7F3D0]'
                        : 'border-white/10 bg-[#0F131B] text-[#9CA3AF]'
                  }`}
                >
                  {done ? 'Cracked · ' : `Mystery ${idx + 1} · `}
                  {m.title}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{activeMystery.title}</h3>
                <span className="text-[11px] text-[#E5A946]">{activeMystery.actSpan}</span>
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
                <p className="text-[11px] font-semibold text-[#E5A946]">Corvin Talos’s Case Notes</p>
                {(activeMystery.puzzle.clueFlags ?? []).map((c) => (
                  <p key={c.flag} className="text-[11px] text-[#9CA3AF]">• {c.hint}</p>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
              {state.solvedMysteryIds.includes(activeMystery.id) ? (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-[#52C28E]">Dossier Verified</p>
                  <p className="text-[#CBD5E1]">{activeMystery.puzzle.solveNarration}</p>
                </div>
              ) : activeMystery.puzzle.mechanic?.kind === 'cipher' ? (
                <div className="space-y-2.5">
                  <p className="font-mono text-base tracking-widest text-[#E5A946] bg-[#151A24] rounded px-3 py-2 text-center border border-white/10">
                    {activeMystery.puzzle.mechanic.ciphertext}
                  </p>
                  <input
                    type="text"
                    value={cipherAnswer}
                    onChange={(e) => setCipherAnswer(e.target.value)}
                    placeholder="Enter charter name..."
                    aria-label="Decoded Chains cipher answer"
                    className="w-full px-3 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6] font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={submitMystery}
                    className="w-full py-1.5 rounded border border-[#C73848] bg-[#C73848]/25 text-white font-semibold"
                  >
                    Crack Red-Wax Seal
                  </button>
                </div>
              ) : activeMystery.puzzle.mechanic?.kind === 'triangulation' ? (
                <div className="space-y-2.5">
                  <p className="font-semibold text-[#F3F4F6]">5×5 Westcrown Watch-Tower Grid</p>
                  <div className="grid grid-cols-5 gap-1">
                    {Array.from({ length: 25 }, (_, i) => {
                      const x = i % 5;
                      const y = Math.floor(i / 5);
                      const picked = selectedCoord?.x === x && selectedCoord?.y === y;
                      const isTower =
                        activeMystery.puzzle.mechanic?.kind === 'triangulation' &&
                        activeMystery.puzzle.mechanic.bearings.some((b) => b.x === x && b.y === y);
                      return (
                        <button
                          key={`${x}-${y}`}
                          type="button"
                          onClick={() => setSelectedCoord({ x, y })}
                          className={`h-8 rounded border font-mono text-[11px] ${
                            picked
                              ? 'border-[#C73848] bg-[#C73848]/35 text-white font-bold'
                              : isTower
                                ? 'border-[#E5A946]/50 bg-[#E5A946]/10 text-[#F5D38E]'
                                : 'border-white/10 bg-[#151A24] text-[#9CA3AF]'
                          }`}
                        >
                          {x},{y}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={submitMystery}
                    className="w-full py-1.5 rounded border border-[#C73848] bg-[#C73848]/25 text-white font-semibold"
                  >
                    Intercept Relay Vault ({selectedCoord ? `${selectedCoord.x}, ${selectedCoord.y}` : 'Pick Square'})
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="font-semibold text-[#F3F4F6]">Four-Clause Dis Contradiction Lock</p>
                  {activeMystery.puzzle.dials.map((dial) => (
                    <label key={dial.id} className="block space-y-1">
                      <span className="text-[11px] text-[#9CA3AF]">{dial.label}</span>
                      <select
                        value={dialSelections[dial.id] ?? dial.options[0]}
                        onChange={(e) =>
                          setDialSelections((prev) => ({ ...prev, [dial.id]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                      >
                        {dial.options.map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={submitMystery}
                    className="w-full py-1.5 rounded border border-[#C73848] bg-[#C73848]/25 text-white font-semibold"
                  >
                    File Motion of Material Breach
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'relics' && activeRelic && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 space-y-2">
            {state.characterRelics.map((r) => (
              <button
                key={r.characterId}
                type="button"
                onClick={() => setSelectedCharId(r.characterId)}
                className={`w-full text-left rounded-lg border p-3 space-y-1 ${
                  r.characterId === activeRelic.characterId
                    ? 'border-[#E5A946] bg-[#E5A946]/10'
                    : 'border-white/10 bg-[#0F131B]'
                }`}
              >
                <p className="font-semibold text-[#F3F4F6]">{r.characterName}</p>
                <p className="text-[#E5A946]">{r.relicName} ({r.stance.toUpperCase()} · {r.tier})</p>
                <p className="text-[11px] text-[#9CA3AF]">
                  Primary: {r.primaryAspect} {r.secondaryAspect ? `· Secondary: ${r.secondaryAspect}` : ''} · {r.awakenedGiftIds.length} gifts
                </p>
              </button>
            ))}
            <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-2">
              <p className="font-semibold text-[#F3F4F6]">Awaken Level 9 Secondary Aspect</p>
              <div className="flex gap-2">
                <select
                  value={secondaryChoice}
                  onChange={(e) => setSecondaryChoice(e.target.value as OathRelicAspectId)}
                  className="flex-1 px-2 py-1 rounded border border-white/15 bg-[#151A24] text-[#F3F4F6]"
                >
                  {(['light', 'celestial', 'air', 'fire', 'shadow', 'mind', 'metal'] as const).map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const res = oathRelicSubsystem.applyAction(
                      state,
                      {
                        type: 'awaken-secondary-aspect',
                        characterId: activeRelic.characterId,
                        secondaryAspect: secondaryChoice,
                      },
                      {} as CampaignState,
                    );
                    setState(res.state);
                    setNotice(res.logEntry ?? null);
                  }}
                  className="px-2.5 py-1 rounded border border-[#E5A946]/60 bg-[#E5A946]/15 text-[#F5D38E]"
                >
                  Reforge
                </button>
              </div>
            </div>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {OATH_RELIC_GIFTS.filter(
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
                    <span className="text-[10px] text-[#E5A946] uppercase">
                      Lv {gift.minLevel} {gift.alignment}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#CBD5E1]">{gift.pf2eEffect}</p>
                  {!unlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = oathRelicSubsystem.applyAction(
                          state,
                          {
                            type: 'awaken-gift',
                            characterId: activeRelic.characterId,
                            giftId: gift.id,
                          },
                          {} as CampaignState,
                        );
                        setState(res.state);
                        setNotice(res.logEntry ?? null);
                      }}
                      className="px-2.5 py-1 rounded border border-[#E5A946]/60 bg-[#E5A946]/15 text-[#F5D38E]"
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
            {CHAINS_ACT1_ENCOUNTERS.map((enc) => (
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
                    <p className="text-[11px] text-[#E5A946]">{enc.subtitle}</p>
                    <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{enc.title}</h3>
                    <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{enc.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void launchEncounter(enc.id);
                    }}
                    className="w-full py-1.5 rounded border border-[#C73848] bg-[#C73848]/20 text-[#F8FAFC] font-semibold hover:bg-[#C73848]/35"
                  >
                    Launch Live Combat (Lv {enc.intendedPartyLevel})
                  </button>
                </div>
              </div>
            ))}
          </div>
          <SideCampaignSpriteGallery
            campaignId="chains"
            accentClass="text-[#E5A946]"
            heading="Chains of the Ashen Crown — Westcrown & Dis Standee Roster"
            subtitle="All 16 Act I–VII Dottari, Nidal spies, Hellknights, devils, and Pit Fiend Baalzerek sliced from two 4×2 sheets."
          />
        </div>
      )}

      {tab === 'roadmap' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {CHAINS_AP_MODULE.roadmap.map((act) => (
            <div key={act.actNumber} className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{act.title}</h3>
                <span className="text-[11px] text-[#E5A946]">{act.levelBand}</span>
              </div>
              <p className="text-[11px] text-[#9CA3AF]">{act.region} — {act.summary}</p>
              <div className="space-y-1 border-t border-white/10 pt-2">
                {act.chapters.map((ch) => (
                  <p key={ch.sessionNumber} className="text-[11px] text-[#CBD5E1]">
                    <span className="text-[#E5A946] font-medium">S{ch.sessionNumber}: {ch.title}</span> — {ch.premise}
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
