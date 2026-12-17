import React, { useMemo, useState } from 'react';
import dossiersRaw from '../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import exhibitionsRaw from '../../data/campaigns/fightin-round-the-world/exhibition-contracts.json';
import seasonRaw from '../../data/campaigns/fightin-round-the-world/season-bracket-drama-twists.json';
import { resolveTournamentBattleMap } from '../../data/sideCampaignBattleMaps';
import { TopDownBattleMapCard, TournamentCrestBadge, TournamentSponsorCrest } from './SideCampaignArtFrame';
import { isArenaTwistActiveOnRound, toggleTournamentSponsor } from './sideCampaignSystems';
import { RivalSquadItem } from './TournamentRivalRadar';

interface TournamentPrepDeskProps {
  selectedStopId: string;
  selectedStopTitle: string;
  selectedRival: RivalSquadItem;
}

type CalloutStage = 'firstMeeting' | 'rematch' | 'heatedGrudge' | 'legendaryRival';

const PLAYER_SQUAD_SLOTS = [
  { role: 'Frontline Anchor', focus: 'Hold choke points & shield flanks' },
  { role: 'Mobile Skirmisher', focus: 'Contest relics, flags & high ground' },
  { role: 'Battlefield Controller', focus: 'Zone denial & terrain timing' },
  { role: 'Support & Recovery', focus: 'Cleanse conditions & stabilize tempo' },
] as const;

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TournamentPrepDesk: React.FC<TournamentPrepDeskProps> = ({
  selectedStopId,
  selectedStopTitle,
  selectedRival,
}) => {
  const [round, setRound] = useState<number>(1);
  const [arenaView, setArenaView] = useState<'battlemap' | 'schematic'>('battlemap');
  const [signedSponsors, setSignedSponsors] = useState<string[]>(['ironmark-armories', 'peoples-champion-fund']);
  const [showFalseLeads, setShowFalseLeads] = useState<boolean>(false);
  const [calloutStage, setCalloutStage] = useState<CalloutStage>('firstMeeting');
  const arenaBattleMap = resolveTournamentBattleMap(selectedStopId);

  const twist = useMemo(
    () => seasonRaw.venueArenaTwists.find((t) => t.regionId === selectedStopId) ?? seasonRaw.venueArenaTwists[0],
    [selectedStopId]
  );
  const atmosphere = useMemo(
    () => dossiersRaw.venueAtmospheres.find((v) => v.regionId === selectedStopId) ?? dossiersRaw.venueAtmospheres[0],
    [selectedStopId]
  );
  const rivalDossier = useMemo(
    () => dossiersRaw.rivalDossiers.find((d) => d.rivalId === selectedRival.id) ?? dossiersRaw.rivalDossiers[0],
    [selectedRival.id]
  );
  const stopExhibitions = useMemo(
    () => exhibitionsRaw.contracts.filter((c) => c.regionId === selectedStopId).slice(0, 2),
    [selectedStopId]
  );

  const twistActive = isArenaTwistActiveOnRound(round, twist.cadenceRounds);

  const signedContracts = useMemo(
    () => dossiersRaw.sponsorContracts.filter((s) => signedSponsors.includes(s.sponsorId)),
    [signedSponsors]
  );
  const maxClauseGp = useMemo(() => {
    const totalCp = signedContracts.reduce(
      (sum, s) => sum + s.clauses.reduce((cSum, cl) => cSum + cl.maxRewardCp, 0),
      0
    );
    return (totalCp / 100).toFixed(1);
  }, [signedContracts]);

  const handleToggleSponsor = (sponsorId: string) => {
    setSignedSponsors((prev) => toggleTournamentSponsor(prev, sponsorId, dossiersRaw.sponsorContracts));
  };

  return (
    <div className="space-y-8">
      {/* Layer 4: Interactive Round-by-Round Arena Twist Scrubber */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 4 · Pre-Bout Arena Cadence Blueprint</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              Round-by-Round Arena Twist Scrubber — {selectedStopTitle}
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Scrub rounds 1–4 to preview when <span className="text-[#F3F4F6]">{twist.twistName}</span> shifts terrain,
              cover, or sightlines (cadence: every {twist.cadenceRounds} rounds).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setArenaView((v) => (v === 'battlemap' ? 'schematic' : 'battlemap'))}
              className="px-2.5 py-1.5 rounded border border-[#D4A24C]/70 bg-[#D4A24C]/15 text-xs text-[#F3F4F6] hover:border-[#E5B85C]"
            >
              {arenaView === 'battlemap' ? 'Top-Down Map' : 'Twist Schematic'}
            </button>
            {[1, 2, 3, 4].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRound(r)}
                className={`px-3 py-1.5 rounded border text-xs font-medium tabular-nums transition-colors ${
                  round === r
                    ? 'bg-[#D4A24C]/22 border-[#D4A24C] text-[#F3F4F6]'
                    : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Round {r}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Interactive Top-Down Battle Map or SVG Stadium Cutaway Grid */}
          {arenaView === 'battlemap' ? (
            <div className="xl:col-span-7">
              <TopDownBattleMapCard map={arenaBattleMap} compact />
            </div>
          ) : (
            <div className="xl:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-3">
            <svg viewBox="0 0 640 300" className="w-full h-auto block" role="img" aria-label={`Arena twist schematic for ${selectedStopTitle} round ${round}`}>
              {/* Stadium Outer Bowl */}
              <rect x="20" y="20" width="600" height="260" rx="28" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.16)" />
              {/* Start Gates */}
              <rect x="34" y="106" width="54" height="88" rx="6" fill="rgba(229,184,92,0.14)" stroke="#E5B85C" />
              <text x="61" y="153" textAnchor="middle" fill="#F3F4F6" fontSize="10" fontWeight="600">YOUR GATE</text>
              <rect x="552" y="106" width="54" height="88" rx="6" fill="rgba(96,165,250,0.14)" stroke="#60A5FA" />
              <text x="579" y="153" textAnchor="middle" fill="#F3F4F6" fontSize="10" fontWeight="600">RIVAL GATE</text>

              {/* Dynamic Terrain / Hazard Lanes (Shift on Twist Active Rounds) */}
              <rect
                x="132"
                y="46"
                width="376"
                height="48"
                rx="6"
                fill={twistActive ? 'rgba(239,68,68,0.18)' : 'rgba(82,194,142,0.08)'}
                stroke={twistActive ? '#EF4444' : '#52C28E'}
                strokeDasharray={twistActive ? '5 3' : undefined}
              />
              <text x="320" y="74" textAnchor="middle" fill="#F3F4F6" fontSize="10.5">
                {twistActive ? `NORTH LANE · ${twist.twistName.toUpperCase()} ACTIVE` : 'NORTH ELEVATED GALLERY · CLEAR FOOTING'}
              </text>

              <rect
                x="132"
                y="206"
                width="376"
                height="48"
                rx="6"
                fill={twistActive ? 'rgba(239,68,68,0.18)' : 'rgba(82,194,142,0.08)'}
                stroke={twistActive ? '#EF4444' : '#52C28E'}
                strokeDasharray={twistActive ? '5 3' : undefined}
              />
              <text x="320" y="234" textAnchor="middle" fill="#F3F4F6" fontSize="10.5">
                {twistActive ? `SOUTH LANE · ${twist.twistName.toUpperCase()} ACTIVE` : 'SOUTH FLANK · OPEN SIGHTLINES'}
              </text>

              {/* Central Objective Ring & Rotating Bridges */}
              <circle
                cx="320"
                cy="150"
                r="46"
                fill={twistActive ? 'rgba(229,184,92,0.18)' : 'rgba(148,163,184,0.1)'}
                stroke={twistActive ? '#E5B85C' : '#94A3B8'}
                strokeWidth="1.8"
              />
              <text x="320" y="147" textAnchor="middle" fill="#F3F4F6" fontSize="11" fontWeight="600">
                CENTER RING
              </text>
              <text x="320" y="162" textAnchor="middle" fill="#CBD5E1" fontSize="9.5">
                {twistActive ? 'Safe / Contested Core' : 'Standard Ring'}
              </text>

              {/* Round status bar */}
              <text x="320" y="294" textAnchor="middle" fill={twistActive ? '#FCA5A5' : '#9CA3AF'} fontSize="10">
                ROUND {round} OF 4 · {twistActive ? 'ARENA TWIST TRIGGERED THIS ROUND' : 'STANDARD ARENA FOOTING'}
              </text>
            </svg>
          </div>
          )}

          <aside className="xl:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3 text-xs">
            <p className="text-[#D4A24C] font-semibold">Crowd Chant: &ldquo;{atmosphere.crowdChant}&rdquo;</p>
            <p className="text-[#CBD5E1] leading-relaxed">
              <span className="font-semibold text-[#F3F4F6]">PF2e Terrain Rule:</span> {twist.pf2eTerrainRule}
            </p>
            <p className="text-[#52C28E] leading-relaxed">
              <span className="font-semibold">Coach Cue:</span> {twist.tacticalCue}
            </p>
            <div className="border-t border-white/10 pt-2.5 space-y-1.5 text-[#9CA3AF]">
              <p>
                <span className="text-[#F3F4F6] font-medium">Venue Detail:</span> {atmosphere.arenaDetail}
              </p>
              <p>
                <span className="text-[#F3F4F6] font-medium">Referee Protocol:</span> {atmosphere.refereeRule}
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* Layer 5: Sponsor Contract Desk & 4v4 Pre-Bout Matchup Prep */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-6 rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <p className="text-xs font-medium text-[#D4A24C]">Layer 5A · Sponsorship &amp; Purse Ledger</p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
                6 Circuit Sponsors &amp; Exclusivity Clauses
              </h3>
            </div>
            <span className="text-xs text-[#52C28E] tabular-nums font-medium">
              {signedSponsors.length} active · up to {maxClauseGp} gp clauses
            </span>
          </div>

          <div className="space-y-2.5">
            {dossiersRaw.sponsorContracts.map((s) => {
              const active = signedSponsors.includes(s.sponsorId);
              const conflicts = s.incompatibleWith.length > 0;
              return (
                <div
                  key={s.sponsorId}
                  className={`rounded-lg border p-3 flex items-start gap-3 transition-colors ${
                    active ? 'bg-[#D4A24C]/12 border-[#D4A24C]' : 'bg-[#0F131B] border-white/10'
                  }`}
                >
                  <TournamentSponsorCrest sponsorId={s.sponsorId} name={titleize(s.sponsorId)} size="md" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F3F4F6] truncate">{titleize(s.sponsorId)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleSponsor(s.sponsorId)}
                        className={`px-2.5 py-1 rounded border text-[11px] shrink-0 ${
                          active
                            ? 'bg-[#D4A24C]/25 border-[#D4A24C] text-[#F3F4F6]'
                            : 'border-white/15 text-[#9CA3AF] hover:text-[#F3F4F6]'
                        }`}
                      >
                        {active ? 'Signed' : 'Sign Contract'}
                      </button>
                    </div>
                    <p className="text-xs text-[#CBD5E1]">{s.perkSummary}</p>
                    <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                      Min Hype {s.minCrowdHype} · {s.clauses.map((c) => `${c.title} (${(c.maxRewardCp / 100).toFixed(1)} gp)`).join(' · ')}
                      {conflicts ? ` · Exclusive vs ${s.incompatibleWith.map(titleize).join(', ')}` : ''}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {stopExhibitions.length > 0 && (
            <div className="border-t border-white/10 pt-3 space-y-1.5">
              <p className="text-xs font-medium text-[#9CA3AF]">Venue Exhibition Slots ({selectedStopTitle})</p>
              {stopExhibitions.map((ex) => (
                <div key={ex.id} className="rounded border border-white/10 bg-[#0F131B] px-3 py-2 text-xs">
                  <p className="font-medium text-[#F3F4F6]">
                    {ex.title} <span className="text-[#D4A24C] tabular-nums">({(ex.maxPayoutCp / 100).toFixed(2)} gp cap)</span>
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] mt-0.5">{ex.summary}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Layer 5B: 4v4 Pre-Bout Matchup Prep & Rival Press Wire */}
        <section className="xl:col-span-6 rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <p className="text-xs font-medium text-[#D4A24C]">Layer 5B · 4v4 Pre-Bout Matchup Prep</p>
              <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
                Your Squad vs. {selectedRival.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowFalseLeads((v) => !v)}
              className="px-2.5 py-1 rounded border border-white/15 bg-[#0F131B] text-xs text-[#CBD5E1] hover:border-[#D4A24C]"
            >
              {showFalseLeads ? 'Showing False Leads' : 'Inspect False Leads'}
            </button>
          </div>

          {/* 4v4 Pairing Rows */}
          <div className="space-y-2">
            {PLAYER_SQUAD_SLOTS.map((slot, idx) => {
              const foe = selectedRival.members[idx];
              return (
                <div
                  key={slot.role}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-white/10 bg-[#0F131B] p-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-[#E5B85C]">{slot.role}</p>
                    <p className="text-[11px] text-[#9CA3AF]">{slot.focus}</p>
                  </div>
                  {foe && (
                    <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-white/10 pt-1.5 sm:pt-0 sm:pl-2.5">
                      <p className="font-semibold text-[#60A5FA]">{foe.name}</p>
                      <p className="text-[11px] text-[#CBD5E1]">
                        {foe.classTheme} · {foe.role}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Scouted Facts vs False Leads */}
          <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2 text-xs">
            <p className="font-semibold text-[#F3F4F6]">
              {showFalseLeads ? 'Unverified Paddock Rumors (False Leads)' : 'Verified Scouting Dossier'}
            </p>
            <ul className="space-y-1.5 text-[#CBD5E1]">
              {showFalseLeads
                ? rivalDossier.falseLeads.map((fl) => <li key={fl.id}>• {fl.text}</li>)
                : rivalDossier.scoutableFacts.map((f) => <li key={f.id}>• {f.summary}</li>)}
            </ul>
            <p className="text-[#52C28E] pt-1">
              <span className="font-semibold">Recommended Counterplay:</span> {rivalDossier.counterplayNote}
            </p>
          </div>

          {/* Press Callout Preview */}
          <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#D4A24C]">Pre-Bout Press Callout</span>
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['firstMeeting', '1st'],
                    ['rematch', 'Rematch'],
                    ['heatedGrudge', 'Grudge'],
                    ['legendaryRival', 'Legend'],
                  ] as const
                ).map(([stage, label]) => (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => setCalloutStage(stage)}
                    className={`px-2 py-0.5 rounded border text-[10px] ${
                      calloutStage === stage
                        ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                        : 'border-white/10 text-[#9CA3AF]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[#F3F4F6] italic leading-relaxed">{rivalDossier.pressCallouts[calloutStage]}</p>
          </div>

          <div className="rounded-lg border border-[#D4A24C]/40 bg-gradient-to-r from-[#1A202D] via-[#0F131B] to-[#1A202D] p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <TournamentCrestBadge teamIdOrName="Your Squad" size="md" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-[#D4A24C] font-semibold">
                    Broadcast Lower-Third · {selectedStopTitle}
                  </p>
                  <p className="text-sm font-display font-semibold text-[#F3F4F6] truncate">
                    Your Squad vs. {selectedRival.name}
                  </p>
                  <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {signedSponsors.length} Active Sponsor{signedSponsors.length === 1 ? '' : 's'} · Up to {maxClauseGp} gp Purse Clauses
                  </p>
                </div>
              </div>
              <TournamentCrestBadge teamIdOrName={selectedRival.id} size="md" />
            </div>
            {signedContracts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <span className="text-[10px] uppercase tracking-wider text-[#9CA3AF]">Presented By</span>
                {signedContracts.map((s) => (
                  <div
                    key={s.sponsorId}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-[#0F131B] pr-2 p-0.5"
                  >
                    <TournamentSponsorCrest sponsorId={s.sponsorId} name={titleize(s.sponsorId)} size="sm" />
                    <span className="text-[11px] text-[#CBD5E1]">{titleize(s.sponsorId)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
