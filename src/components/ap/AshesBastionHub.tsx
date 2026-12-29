import React, { useMemo, useState } from 'react';
import {
  Flame,
  Shield,
  Sparkles,
  Users,
  ScrollText,
  Play,
  CheckCircle2,
  AlertTriangle,
  Compass,
  Award,
  RefreshCw,
} from 'lucide-react';
import type { CampaignState, CharacterSheet } from '../../types/pf2e';
import { readApModuleState } from '../../lib/campaigns/apFramework/compiler';
import { ASHES_AP_MODULE } from '../../data/campaigns/ashes-of-the-whispering-tyrant/module';
import {
  CONSECRATION_SITES,
  CRUSADER_RELIC_GIFTS,
  bastionVigilanceSubsystem,
  crusaderRelicSubsystem,
  describePressureBand,
} from '../../data/campaigns/ashes-of-the-whispering-tyrant/subsystems';
import { describeRelicGiftStatus } from '../../data/campaigns/ashes-of-the-whispering-tyrant/relicRuntime';
import type {
  AshesApState,
  AshesFactionId,
  BastionUpgradeId,
  CrusaderRelicAspectId,
  KeepsakeFormId,
} from '../../data/campaigns/ashes-of-the-whispering-tyrant/types';
import { ResolvedArtImg } from '../ResolvedArtImg';
import { AshesWatchTablePanel } from './AshesWatchTablePanel';

type BastionTab = 'chapters' | 'watch-table' | 'bastion' | 'relics' | 'cast';

interface AshesBastionHubProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onGoToRoster: () => void;
  onStartSession: (sessionId: string) => void;
  onDispatchApAction: (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => { readonly ok: boolean; readonly message: string };
}

const BASTION_UPGRADES: readonly {
  readonly id: BastionUpgradeId;
  readonly name: string;
  readonly benefit: string;
}[] = [
  {
    id: 'silvered-lanterns',
    name: 'Silvered Rampart Lanterns',
    benefit: 'Cuts Gravelands mist concealment on wall approaches and lowers breach risk.',
  },
  {
    id: 'consecrated-forge',
    name: 'Consecrated Silver-Glass Forge',
    benefit: 'Enables silvered weapon prep, oil crafting, and Crusader Relic maintenance.',
  },
  {
    id: 'pharasmin-infirmary',
    name: 'Pharasmin Triage Infirmary',
    benefit: 'Grants Treat Disease / Treat Wounds support against ghoul fever and blight.',
  },
  {
    id: 'scout-stables',
    name: 'Ash-Line Scout Stables',
    benefit: 'Early warning on road convoys and +1 initiative in border ambushes.',
  },
];

const KEEPSAKE_FORMS: readonly { readonly id: KeepsakeFormId; readonly label: string }[] = [
  { id: 'sword-pommel', label: 'Sword Pommel' },
  { id: 'lantern-charm', label: 'Lantern Charm' },
  { id: 'phylactery-locket', label: 'Phylactery Locket' },
  { id: 'shield-boss', label: 'Shield Boss' },
  { id: 'pharasmin-censer', label: 'Pharasmin Censer' },
];

const RELIC_ASPECTS: readonly { readonly id: CrusaderRelicAspectId; readonly label: string }[] = [
  { id: 'life', label: 'Life' },
  { id: 'soul', label: 'Soul' },
  { id: 'light', label: 'Light' },
  { id: 'shadow', label: 'Shadow' },
  { id: 'death', label: 'Death' },
  { id: 'metal', label: 'Metal' },
];

export const AshesBastionHub: React.FC<AshesBastionHubProps> = ({
  campaign,
  activeParty,
  onGoToRoster,
  onStartSession,
  onDispatchApAction,
}) => {
  const apState: AshesApState | null = useMemo(
    () => readApModuleState(ASHES_AP_MODULE, campaign),
    [campaign],
  );
  const [tab, setTab] = useState<BastionTab>('chapters');
  const [selectedPcId, setSelectedPcId] = useState<string>(activeParty[0]?.id ?? '');
  const [keepsakeForm, setKeepsakeForm] = useState<KeepsakeFormId>('lantern-charm');
  const [keepsakeName, setKeepsakeName] = useState<string>('Vigil Silver-Wick Keepsake');
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const selectedPc = activeParty.find((p) => p.id === selectedPcId) ?? activeParty[0];
  const sessions = campaign.sessions.length > 0 ? campaign.sessions : [...(ASHES_AP_MODULE.sessions ?? [])];
  const sessionByNumber = useMemo(() => {
    const map = new Map<number, (typeof sessions)[number]>();
    for (const s of sessions) map.set(s.sessionNumber, s);
    return map;
  }, [sessions]);

  const dispatchAction = (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => {
    const res = onDispatchApAction(subsystemId, action);
    setFeedback(res);
  };

  if (!apState) {
    return (
      <div className="rounded-xl border border-amber-800/50 bg-[#191D26] p-6 text-slate-200">
        Initializing Lantern Watch Bastion ledger…
      </div>
    );
  }

  const completedIds = new Set((campaign.completedSessions ?? []).map((c) => c.sessionId));
  const pressurePct = Math.min(100, Math.round((apState.ashLinePressure / 6) * 100));
  const selectedRelic = selectedPc ? apState.characterRelics[selectedPc.id] : undefined;
  const availableGifts = selectedRelic
    ? CRUSADER_RELIC_GIFTS.filter(
        (g) =>
          g.aspect === selectedRelic.primaryAspect ||
          g.aspect === selectedRelic.secondaryAspect,
      )
    : [];

  return (
    <div
      className="space-y-4 text-slate-100"
      style={{ fontFamily: ASHES_AP_MODULE.theme.typography.bodyFont }}
    >
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-700/40 bg-[#191D26] shadow-xl">
        <div className="relative h-44 md:h-52 w-full">
          <ResolvedArtImg
            src={ASHES_AP_MODULE.theme.bannerImageUrl}
            alt="Lantern Watch Bastion"
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111318] via-[#111318]/70 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-4 md:p-6 flex flex-col md:flex-row md:items-end md:justify-between gap-3">
            <div>
              <div className="text-xs uppercase tracking-widest text-amber-400 font-semibold">
                {ASHES_AP_MODULE.terminology.hubLabel} · {ASHES_AP_MODULE.subtitle}
              </div>
              <h2
                className="text-2xl md:text-3xl font-bold text-[#F2EFE9] mt-0.5"
                style={{ fontFamily: ASHES_AP_MODULE.theme.typography.displayFont }}
              >
                {ASHES_AP_MODULE.title}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-amber-500/40 bg-amber-950/60 px-3 py-1 text-amber-200">
                Pressure: {apState.ashLinePressure}/6 ({apState.bastionMorale})
              </span>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-950/60 px-3 py-1 text-emerald-200">
                Consecrated: {apState.consecratedSites.length}/{CONSECRATION_SITES.length}
              </span>
              <button
                type="button"
                onClick={onGoToRoster}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800/90 px-3 py-1.5 font-medium text-slate-100 hover:bg-slate-700"
              >
                <Users className="h-3.5 w-3.5" />
                Border Wardens ({activeParty.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2">
        {(
          [
            ['chapters', 'Watch Chapters', Compass],
            ['watch-table', 'Watch-Table & Vigil', Flame],
            ['bastion', 'Lantern Watch Ledger', Shield],
            ['relics', 'Crusader Relics', Sparkles],
            ['cast', 'Cast & Chronicle', ScrollText],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
              tab === id
                ? 'bg-amber-600 text-slate-950 shadow'
                : 'bg-[#191D26] text-slate-300 border border-slate-700/70 hover:bg-[#232936]'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm flex items-center justify-between ${
            feedback.ok
              ? 'border-emerald-600/50 bg-emerald-950/50 text-emerald-200'
              : 'border-red-600/50 bg-red-950/50 text-red-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100 ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab === 'watch-table' && (
        <AshesWatchTablePanel
          campaign={campaign}
          apState={apState}
          onDispatch={dispatchAction}
        />
      )}

      {/* TAB 1: WATCH CHAPTERS */}
      {tab === 'chapters' && (
        <div className="space-y-4">
          {ASHES_AP_MODULE.roadmap.map((act) => (
            <section
              key={act.actNumber}
              className="rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3
                    className="text-lg font-bold text-amber-300"
                    style={{ fontFamily: ASHES_AP_MODULE.theme.typography.displayFont }}
                  >
                    {act.title}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {act.levelBand} · {act.region}
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-300">{act.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {act.chapters.map((ch) => {
                  const session = sessionByNumber.get(ch.sessionNumber);
                  const isDone = session ? completedIds.has(session.id) : false;
                  return (
                    <div
                      key={ch.sessionNumber}
                      className="rounded-lg border border-slate-700/70 bg-[#232936]/80 p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs text-amber-400 font-semibold">
                          <span>
                            Session {ch.sessionNumber} · Lvl {ch.levelRange.min}
                            {ch.levelRange.max !== ch.levelRange.min ? `–${ch.levelRange.max}` : ''}
                          </span>
                          {isDone && (
                            <span className="inline-flex items-center gap-1 text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Complete
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-slate-100">{ch.title}</div>
                        <p className="text-xs text-slate-300 line-clamp-3">{ch.premise}</p>
                      </div>
                      {session && (
                        <button
                          type="button"
                          onClick={() => onStartSession(session.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-500 transition"
                        >
                          <Play className="h-3.5 w-3.5" />
                          {isDone ? 'Replay Session' : 'Play Session'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* TAB 2: LANTERN WATCH BASTION */}
      {tab === 'bastion' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Ash-Line Pressure */}
          <section className="rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-amber-300 flex items-center gap-2">
                <Flame className="h-4 w-4" />
                Ash-Line Pressure Clock
              </h3>
              <span className="text-sm font-mono font-bold text-amber-200">
                {apState.ashLinePressure} / 6
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  apState.breachActive
                    ? 'bg-red-600'
                    : apState.ashLinePressure >= 4
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${pressurePct}%` }}
              />
            </div>
            <p className="text-xs text-slate-300">{describePressureBand(apState.ashLinePressure)}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                type="button"
                onClick={() =>
                  dispatchAction(bastionVigilanceSubsystem.id, {
                    type: 'adjust-pressure',
                    delta: -1,
                    reason: 'Patrol and consecrated salt-line upkeep at Lantern Watch',
                  })
                }
                className="rounded-lg border border-emerald-600/50 bg-emerald-950/60 px-3 py-1.5 text-emerald-200 hover:bg-emerald-900/60"
              >
                −1 Pressure (Patrol)
              </button>
              <button
                type="button"
                onClick={() =>
                  dispatchAction(bastionVigilanceSubsystem.id, {
                    type: 'adjust-pressure',
                    delta: 1,
                    reason: 'Whispering Way raid activity along the Ustalav border',
                  })
                }
                className="rounded-lg border border-amber-600/50 bg-amber-950/60 px-3 py-1.5 text-amber-200 hover:bg-amber-900/60"
              >
                +1 Pressure (Raid)
              </button>
              {apState.breachActive && (
                <button
                  type="button"
                  onClick={() =>
                    dispatchAction(bastionVigilanceSubsystem.id, {
                      type: 'resolve-breach-defense',
                      survived: true,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white hover:bg-red-500"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Resolve Breach Defense
                </button>
              )}
            </div>

            {/* Bastion Upgrades */}
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <h4 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                Bastion Fortifications ({apState.bastionUpgrades.length}/{BASTION_UPGRADES.length})
              </h4>
              <div className="space-y-2">
                {BASTION_UPGRADES.map((u) => {
                  const installed = apState.bastionUpgrades.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      className="rounded-lg border border-slate-800 bg-[#232936]/70 p-2.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-slate-100">{u.name}</div>
                        <div className="text-xs text-slate-400">{u.benefit}</div>
                      </div>
                      {installed ? (
                        <span className="text-xs font-semibold text-emerald-400 shrink-0">Installed</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            dispatchAction(bastionVigilanceSubsystem.id, {
                              type: 'install-upgrade',
                              upgradeId: u.id,
                            })
                          }
                          className="rounded-md bg-amber-600 px-2.5 py-1 text-xs font-bold text-slate-950 hover:bg-amber-500 shrink-0"
                        >
                          Install
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Consecration Sites & Factions */}
          <section className="rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-4">
            <div className="space-y-2">
              <h3 className="font-bold text-amber-300 flex items-center gap-2">
                <Award className="h-4 w-4" />
                Five Consecration Sites ({apState.consecratedSites.length}/5)
              </h3>
              <div className="space-y-2">
                {CONSECRATION_SITES.map((site) => {
                  const consecrated = apState.consecratedSites.includes(site.id);
                  return (
                    <div
                      key={site.id}
                      className="rounded-lg border border-slate-800 bg-[#232936]/70 p-2.5 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm font-semibold text-slate-100">
                          Act {site.actNumber} · {site.title}
                        </div>
                        <div className="text-xs text-slate-400">{site.gallowspireWardWeakened}</div>
                      </div>
                      {consecrated ? (
                        <span className="text-xs font-semibold text-emerald-400 shrink-0">Purified</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            dispatchAction(bastionVigilanceSubsystem.id, {
                              type: 'consecrate-site',
                              siteId: site.id,
                            })
                          }
                          className="rounded-md border border-emerald-500/50 bg-emerald-950/60 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-900/60 shrink-0"
                        >
                          Consecrate
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2">
              <h4 className="text-xs uppercase tracking-wider text-slate-400 font-semibold">
                Frontier Faction Trust
              </h4>
              {(ASHES_AP_MODULE.terminology.customFactions ?? []).map((f) => {
                const fid = f.id as AshesFactionId;
                const score = apState.factionStandings[fid] ?? f.initialStanding;
                return (
                  <div
                    key={f.id}
                    className="rounded-lg border border-slate-800 bg-[#232936]/60 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-sm font-semibold text-slate-100">{f.name}</div>
                      <div className="text-xs text-slate-400">Standing: {score}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          dispatchAction(bastionVigilanceSubsystem.id, {
                            type: 'adjust-faction-standing',
                            factionId: fid,
                            delta: -1,
                            reason: `Friction with ${f.name}`,
                          })
                        }
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs hover:bg-slate-700"
                      >
                        −1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          dispatchAction(bastionVigilanceSubsystem.id, {
                            type: 'adjust-faction-standing',
                            factionId: fid,
                            delta: 1,
                            reason: `Service rendered to ${f.name}`,
                          })
                        }
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs hover:bg-slate-700"
                      >
                        +1
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: CRUSADER RELICS */}
      {tab === 'relics' && (
        <section className="rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {activeParty.map((pc) => (
                <button
                  key={pc.id}
                  type="button"
                  onClick={() => setSelectedPcId(pc.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    selectedPc?.id === pc.id
                      ? 'bg-amber-600 text-slate-950'
                      : 'border border-slate-700 bg-[#232936] text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {pc.name} (Lvl {pc.level})
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {activeParty.some((pc) => !apState.characterRelics[pc.id]) && (
                <button
                  type="button"
                  onClick={() => {
                    const defaultForms: KeepsakeFormId[] = [
                      'lantern-charm',
                      'sword-pommel',
                      'shield-boss',
                      'pharasmin-censer',
                      'phylactery-locket',
                    ];
                    let bound = 0;
                    activeParty.forEach((pc, idx) => {
                      if (!apState.characterRelics[pc.id]) {
                        const res = onDispatchApAction(crusaderRelicSubsystem.id, {
                          type: 'inherit-keepsake',
                          characterId: pc.id,
                          keepsakeForm: defaultForms[idx % defaultForms.length],
                          keepsakeName: `${pc.name.split(' ')[0]}’s Vigil Keepsake`,
                        });
                        if (res.ok) bound++;
                      }
                    });
                    setFeedback({
                      ok: bound > 0,
                      message:
                        bound > 0
                          ? `Bound dormant Lastwall keepsakes for ${bound} Border Warden(s).`
                          : 'All active Border Wardens already carry a keepsake.',
                    });
                  }}
                  className="rounded-lg bg-amber-600/90 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-500"
                >
                  Muster All Keepsakes
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  dispatchAction(crusaderRelicSubsystem.id, { type: 'reset-daily-relics' })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#232936] px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Daily Relic Reset
              </button>
            </div>
          </div>

          {selectedPc && !selectedRelic && (
            <div className="rounded-lg border border-amber-700/40 bg-[#232936]/70 p-4 space-y-3">
              <div className="text-sm font-semibold text-amber-200">
                Inherit a Dormant Lastwall Keepsake for {selectedPc.name}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select
                  value={keepsakeForm}
                  onChange={(e) => setKeepsakeForm(e.target.value as KeepsakeFormId)}
                  className="rounded-lg border border-slate-700 bg-[#111318] px-3 py-2 text-sm text-slate-100"
                >
                  {KEEPSAKE_FORMS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={keepsakeName}
                  onChange={(e) => setKeepsakeName(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#111318] px-3 py-2 text-sm text-slate-100"
                  placeholder="Keepsake name"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  dispatchAction(crusaderRelicSubsystem.id, {
                    type: 'inherit-keepsake',
                    characterId: selectedPc.id,
                    keepsakeForm,
                    keepsakeName: keepsakeName.trim() || 'Lastwall Keepsake',
                  })
                }
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-500"
              >
                Bind Keepsake
              </button>
            </div>
          )}

          {selectedPc && selectedRelic && (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-800 bg-[#232936]/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-base font-bold text-amber-200">{selectedRelic.keepsakeName}</div>
                  <div className="text-xs text-slate-400">
                    Form: {selectedRelic.keepsakeForm} · Primary: {selectedRelic.primaryAspect ?? 'Dormant'} · Secondary: {selectedRelic.secondaryAspect ?? 'Locked (Lvl 9)'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    dispatchAction(crusaderRelicSubsystem.id, {
                      type: 'activate-capstone-flare',
                      characterId: selectedPc.id,
                      characterLevel: selectedPc.level,
                    })
                  }
                  disabled={selectedRelic.capstoneFlareUsedToday}
                  className="rounded-lg border border-purple-500/50 bg-purple-950/60 px-3 py-1.5 text-xs font-semibold text-purple-200 hover:bg-purple-900/60 disabled:opacity-40"
                >
                  {selectedRelic.capstoneFlareUsedToday ? 'Capstone Flare Used' : 'Activate Capstone Flare (Lvl 17+)'}
                </button>
              </div>

              {!selectedRelic.primaryAspect && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Awaken Primary Aspect (Level 2+)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {RELIC_ASPECTS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          dispatchAction(crusaderRelicSubsystem.id, {
                            type: 'awaken-primary-aspect',
                            characterId: selectedPc.id,
                            aspect: a.id,
                            characterLevel: selectedPc.level,
                            milestoneConfirmed: true,
                          })
                        }
                        className="rounded-lg border border-amber-500/40 bg-amber-950/50 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/60"
                      >
                        Bind {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedRelic.primaryAspect && !selectedRelic.secondaryAspect && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Awaken Secondary Aspect (Level 9+)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {RELIC_ASPECTS.filter((a) => a.id !== selectedRelic.primaryAspect).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() =>
                          dispatchAction(crusaderRelicSubsystem.id, {
                            type: 'awaken-secondary-aspect',
                            characterId: selectedPc.id,
                            aspect: a.id,
                            characterLevel: selectedPc.level,
                            milestoneConfirmed: true,
                          })
                        }
                        className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
                      >
                        Add {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {availableGifts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {availableGifts.map((gift) => {
                    const status = describeRelicGiftStatus(
                      gift,
                      selectedRelic,
                      selectedPc.level,
                      apState.consecratedSites.length,
                    );
                    return (
                      <div
                        key={gift.id}
                        className="rounded-lg border border-slate-800 bg-[#232936]/70 p-3 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-amber-400 font-semibold">
                            <span>
                              {gift.aspect.toUpperCase()} · {gift.tier} (Lvl {gift.minLevel}+)
                            </span>
                            <span>{gift.actionCost}</span>
                          </div>
                          <div className="font-semibold text-slate-100 mt-0.5">{gift.name}</div>
                          <p className="text-xs text-slate-300 mt-1">{gift.summary}</p>
                          <p className="text-[11px] text-slate-400 mt-1">{gift.mechanicalContract}</p>
                        </div>
                        {status.kind === 'live-in-combat' ? (
                          <span className="text-xs font-semibold text-emerald-400">{status.detail}</span>
                        ) : status.kind === 'locked' ? (
                          <span className="text-xs text-slate-400">{status.detail}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              dispatchAction(crusaderRelicSubsystem.id, {
                                type: 'awaken-gift',
                                characterId: selectedPc.id,
                                giftId: gift.id,
                                characterLevel: selectedPc.level,
                              })
                            }
                            className="rounded-md bg-amber-600 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-500 self-start"
                          >
                            Awaken Gift
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: CAST & CHRONICLE */}
      {tab === 'cast' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <section className="lg:col-span-2 rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-3">
            <h3 className="font-bold text-amber-300">
              Border Allies & Adversaries ({campaign.knownNpcs.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {campaign.knownNpcs.map((npc) => (
                <div
                  key={npc.id}
                  className="rounded-lg border border-slate-800 bg-[#232936]/70 p-3 flex items-start gap-3"
                >
                  <ResolvedArtImg
                    src={npc.portraitUrl}
                    alt={npc.name}
                    className="h-14 w-14 rounded-lg object-cover border border-amber-700/40 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-100 truncate">{npc.name}</div>
                    <div className="text-xs text-amber-400">{npc.role}</div>
                    <div className="text-[11px] text-slate-400">
                      {npc.faction} · {npc.attitude}
                    </div>
                    <p className="text-xs text-slate-300 mt-1 line-clamp-3">{npc.summary}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-2">
            <h3 className="font-bold text-amber-300">Vigil Chronicle</h3>
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {apState.chronicleLog.slice().reverse().map((entry, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-slate-800 bg-[#232936]/60 p-2.5 text-xs text-slate-300"
                >
                  {entry}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
