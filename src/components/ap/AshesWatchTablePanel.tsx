import React, { useState } from 'react';
import { Eye, Moon, FileSearch, CheckCircle2, Lock, Flame } from 'lucide-react';
import type { CampaignState } from '../../types/pf2e';
import {
  CONSECRATION_SITES,
  bastionVigilanceSubsystem,
} from '../../data/campaigns/ashes-of-the-whispering-tyrant/subsystems';
import type { AshesApState, AshesFactionId } from '../../data/campaigns/ashes-of-the-whispering-tyrant/types';

interface AshesWatchTablePanelProps {
  campaign: CampaignState;
  apState: AshesApState;
  onDispatch: (
    subsystemId: string,
    action: { readonly type: string; readonly [key: string]: unknown },
  ) => void;
}

interface DossierThread {
  readonly id: string;
  readonly title: string;
  readonly actSpan: string;
  readonly hook: string;
  readonly clues: readonly {
    readonly id: string;
    readonly label: string;
    readonly flags: readonly string[];
    readonly discoveredText: string;
    readonly rumorHint: string;
  }[];
}

const DOSSIER_THREADS: readonly DossierThread[] = [
  {
    id: 'seventh-lantern',
    title: 'The Seventh Lantern Conspiracy',
    actSpan: 'Acts I–VI',
    hook: 'Someone inside Ustalav’s own Palatine courier halls is leaking border schedules and laundering stolen Lastwall reliquaries.',
    clues: [
      {
        id: 'seal-19',
        label: 'Notched Palatine Seal #19',
        flags: ['ashes_seventh_lantern_clue'],
        discoveredText:
          'A duplicate Lepidstadt courier wax-die carrying a hidden siphon notch leaked Brother Oren’s Tamrivena salt-cart hour.',
        rumorHint: 'Inspect Brother Oren’s shattered dispatch tube on the Tamrivena road or decode Corvus’s abbey cipher.',
      },
      {
        id: 'corvus-visitation',
        label: 'Double-Stamped Visitation Wax',
        flags: ['ashes_s2_seal_examined', 'ashes_corvus_defeated'],
        discoveredText:
          'Brother Corvus Vael used a forged Pharasmin circuit-priest seal to unlock Sallowfield’s crypt from the inside.',
        rumorHint: 'Examine the shattered wax seal at Sallowfield’s crypt steps or unmask Corvus at the hilltop abbey.',
      },
      {
        id: 'evelina-crate',
        label: 'House Evelina Shipping Crest',
        flags: ['ashes_s4_evelina_crate_found', 'ashes_vampire_court_broken'],
        discoveredText:
          'Crimson-waxed Caliphas crates confirm aristocratic vampire brokers are moving stolen skull-caskets north.',
        rumorHint: 'Search Sallowfield Abbey’s vestibule crates or infiltrate House Evelina in Caliphas.',
      },
    ],
  },
  {
    id: 'oath-of-malrik',
    title: 'The Oath of Sir Malrik',
    actSpan: 'Acts I–VI',
    hook: 'The Graveknight hunting your Crusader Relics was once a Lastwall martyr who died holding a bridge for four hundred refugees.',
    clues: [
      {
        id: 'third-lance-ribbon',
        label: 'Torn Third Sun-Lance Pennon',
        flags: ['ashes_malrik_clue_1_banner'],
        discoveredText:
          'Embroidered along the scorched hem: "Commander Sir Malrik — Hold Until Dawn, Let None Pass the Sluice."',
        rumorHint: 'Search the Shudderwood approach pines near the wrecked Lastwall banner-wagon.',
      },
      {
        id: 'malrik-funeral',
        label: 'Ashes of the Third Bridge',
        flags: ['ashes_malrik_funeral_held', 'ashes_s12_malrik_honored'],
        discoveredText:
          'Honoring Malrik’s fallen lancers cracks the Whispering Way’s bitter geas over his armor.',
        rumorHint: 'Follow Sir Malrik’s trail into the Eastern Gravelands in Act III.',
      },
    ],
  },
  {
    id: 'fivefold-chord',
    title: 'The Fivefold Seal-Chord',
    actSpan: 'Acts I–VII',
    hook: 'Each purified Consecration Site strips one layer of the Pale Regent’s Second Fire wards around Gallowspire.',
    clues: CONSECRATION_SITES.map((site) => ({
      id: site.id,
      label: `Site ${site.actNumber}: ${site.title}`,
      flags: [site.worldFlag],
      discoveredText: `${site.gallowspireWardWeakened} (${site.refugeRestNote})`,
      rumorHint: `Unconsecrated shrine in ${site.region}.`,
    })),
  },
];

interface VigilBeat {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly vignette: string;
  readonly outcomeText: string;
  readonly action:
    | { readonly type: 'adjust-pressure'; readonly delta: number; readonly reason: string }
    | { readonly type: 'adjust-faction-standing'; readonly factionId: AshesFactionId; readonly delta: number; readonly reason: string };
}

const VIGIL_BEATS: readonly VigilBeat[] = [
  {
    id: 'vigil-salt-walk',
    title: 'Walk the Salt-Line with Tomas',
    subtitle: '−1 Ash-Line Pressure · Rampart Maintenance',
    vignette:
      'Cold sleet turns the southern trench to slush. Tomas grunts as you re-pour dry consecrated salt and trim the parabolic silver wicks before the fog bank rolls in.',
    outcomeText: 'The southern portcullis holds steady through the bell-watch; Ash-Line Pressure eases by 1.',
    action: {
      type: 'adjust-pressure',
      delta: -1,
      reason: 'Dusk-to-Dawn Vigil: repaired southern salt-line trench with Tomas Vane',
    },
  },
  {
    id: 'vigil-refugee-hearth',
    title: 'Keep Hearth-Watch for Border Refugees',
    subtitle: '+1 Knights of Lastwall Trust · Morale',
    vignette:
      'Beneath the chapel portico, displaced wheelwrights and children huddle around tin cups of hot thyme broth while distant wolf-howls drift off the ridge.',
    outcomeText: 'Your quiet presence steadies the portico; Knights of Lastwall refugee trust rises by 1.',
    action: {
      type: 'adjust-faction-standing',
      factionId: 'knights-of-lastwall',
      delta: 1,
      reason: 'Dusk-to-Dawn Vigil: stood hearth-watch with Lastwall refugees',
    },
  },
  {
    id: 'vigil-mirela-seals',
    title: 'Cross-Check Wax Seals with Mirela',
    subtitle: '+1 Church of Pharasma Trust · Lore',
    vignette:
      'By beeswax candlelight, Warden-Confessor Mirela lays broken Tamrivena and Sallowfield wax impressions side by side, measuring each hairline notch with silver calipers.',
    outcomeText: 'Mirela logs your cipher notes in the Pharasmin archive; Church of Pharasma trust rises by 1.',
    action: {
      type: 'adjust-faction-standing',
      factionId: 'church-of-pharasma',
      delta: 1,
      reason: 'Dusk-to-Dawn Vigil: catalogued forged Whispering Way wax seals with Mirela',
    },
  },
  {
    id: 'vigil-ridge-signal',
    title: 'Answer the Shudderwood Ridge Lantern',
    subtitle: '+1 Shudderwood Packs Trust · Border Truce',
    vignette:
      'A single amber eye blinks from the dripping spruce line beyond the outer parapet—pack scouts checking whether Lantern Watch still honors the truce.',
    outcomeText: 'You dip your hooded lantern twice in clean reply; Shudderwood Border Pack trust rises by 1.',
    action: {
      type: 'adjust-faction-standing',
      factionId: 'shudderwood-packs',
      delta: 1,
      reason: 'Dusk-to-Dawn Vigil: exchanged hooded lantern truce signals with Shudderwood scouts',
    },
  },
];

const BELL_LABELS = ['First Bell · Dusk', 'Second Bell · Midnight', 'Third Bell · Pre-Dawn'] as const;

export const AshesWatchTablePanel: React.FC<AshesWatchTablePanelProps> = ({
  campaign,
  apState,
  onDispatch,
}) => {
  const flagSet = new Set(campaign.worldFlags ?? []);
  const consecratedSet = new Set(apState.consecratedSites);
  const [spentBeats, setSpentBeats] = useState<string[]>([]);
  const [lastVignette, setLastVignette] = useState<{ title: string; vignette: string; outcome: string } | null>(null);

  const bellsRemaining = Math.max(0, 3 - spentBeats.length);

  return (
    <div className="space-y-4">
      {/* Dusk-to-Dawn Vigil Clock */}
      <section className="rounded-xl border border-amber-700/40 bg-[#191D26] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-amber-300 flex items-center gap-2">
              <Moon className="h-4 w-4" />
              Dusk-to-Dawn Vigil Clock
            </h3>
            <p className="text-xs text-slate-400">
              Choose up to three night-watch duties between sessions—each bell-watch leaves the unchosen border threats to gather in the fog.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {BELL_LABELS.map((label, idx) => {
              const spent = idx < spentBeats.length;
              return (
                <span
                  key={label}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                    spent
                      ? 'border-amber-500/60 bg-amber-950/60 text-amber-200'
                      : 'border-slate-700 bg-[#232936] text-slate-400'
                  }`}
                >
                  {label}
                </span>
              );
            })}
            {spentBeats.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSpentBeats([]);
                  setLastVignette(null);
                }}
                className="ml-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
              >
                New Night
              </button>
            )}
          </div>
        </div>

        {lastVignette && (
          <div className="rounded-lg border border-amber-500/40 bg-[#111318] p-3.5 space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5" />
              {lastVignette.title}
            </div>
            <p className="text-sm text-slate-200 italic">{lastVignette.vignette}</p>
            <p className="text-xs text-emerald-300 font-medium">{lastVignette.outcome}</p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {VIGIL_BEATS.map((beat) => {
            const done = spentBeats.includes(beat.id);
            const disabled = done || bellsRemaining === 0;
            return (
              <div
                key={beat.id}
                className="rounded-lg border border-slate-800 bg-[#232936]/75 p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-sm text-slate-100">{beat.title}</div>
                  <div className="text-[11px] text-amber-400 font-medium">{beat.subtitle}</div>
                  <p className="text-xs text-slate-300 mt-1">{beat.vignette}</p>
                </div>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onDispatch(bastionVigilanceSubsystem.id, beat.action);
                    setSpentBeats((prev) => [...prev, beat.id]);
                    setLastVignette({
                      title: beat.title,
                      vignette: beat.vignette,
                      outcome: beat.outcomeText,
                    });
                  }}
                  className="self-start rounded-md bg-amber-600 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-500 disabled:opacity-40"
                >
                  {done ? 'Watch Kept' : bellsRemaining === 0 ? 'Dawn Reached' : 'Keep This Watch'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Candlelit Evidence Dossier */}
      <section className="rounded-xl border border-slate-800 bg-[#191D26] p-4 space-y-3">
        <div>
          <h3 className="font-bold text-amber-300 flex items-center gap-2">
            <FileSearch className="h-4 w-4" />
            Candlelit Watch-Table · Evidence Dossier
          </h3>
          <p className="text-xs text-slate-400">
            Wax seals, torn lance-ribbons, and consecration ciphers pinned across Lantern Watch’s table—automatically updated from your campaign flags.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {DOSSIER_THREADS.map((thread) => {
            const foundCount = thread.clues.filter(
              (c) => c.flags.some((f) => flagSet.has(f)) || consecratedSet.has(c.id as never),
            ).length;
            return (
              <div
                key={thread.id}
                className="rounded-xl border border-slate-800 bg-[#232936]/70 p-3.5 space-y-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="font-bold text-sm text-amber-200">{thread.title}</h4>
                  <span className="text-[11px] font-mono text-slate-400">
                    {foundCount}/{thread.clues.length} · {thread.actSpan}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{thread.hook}</p>
                <div className="space-y-2 pt-1">
                  {thread.clues.map((clue) => {
                    const discovered =
                      clue.flags.some((f) => flagSet.has(f)) || consecratedSet.has(clue.id as never);
                    return (
                      <div
                        key={clue.id}
                        className={`rounded-lg border p-2.5 text-xs ${
                          discovered
                            ? 'border-amber-500/50 bg-amber-950/25 text-slate-100'
                            : 'border-slate-800 bg-[#111318]/70 text-slate-400'
                        }`}
                      >
                        <div className="font-semibold flex items-center gap-1.5">
                          {discovered ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          )}
                          <span>{clue.label}</span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed">
                          {discovered ? (
                            clue.discoveredText
                          ) : (
                            <span className="inline-flex items-center gap-1 italic text-slate-500">
                              <Eye className="h-3 w-3 shrink-0" />
                              {clue.rumorHint}
                            </span>
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
