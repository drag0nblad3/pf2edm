import React, { useMemo, useState } from 'react';
import frontierEndingsRaw from '../../data/campaigns/beyond-the-frontier/frontier-defenses-and-endings.json';
import tournamentChroniclesRaw from '../../data/campaigns/fightin-round-the-world/world-tour-chronicles.json';
import wbDeepFactionsRaw from '../../data/campaigns/the-world-beneath/deep-frontier-factions.plan.json';
import wbFactionsRaw from '../../data/campaigns/the-world-beneath/factions.plan.json';
import wbLostFactionsRaw from '../../data/campaigns/the-world-beneath/lost-domains-factions.plan.json';
import { WORLD_BENEATH_BATTLE_MAPS } from '../../data/sideCampaignBattleMaps';
import { WORLD_BENEATH_BOSS_PORTRAITS } from '../../data/sideCampaignExpansionArtMetadata';
import {
  FrontierEpilogueCard,
  TopDownBattleMapCard,
  TournamentTrophyBadge,
  WorldBeneathFactionCrest,
  WorldBeneathNpcPortrait,
} from './SideCampaignArtFrame';
import { WorldBeneathLeaderBossPortrait } from './SideCampaignExpansionArtFrames';

const WB_STANDING_STEPS = ['Hostile', 'Wary', 'Neutral', 'Friendly', 'Allied'] as const;

interface DarklandsNpcEntry {
  id: string;
  name: string;
  faction: string;
  ancestry: string;
  stratum: 'Nar-Voth' | 'Sekamina' | 'Orv';
  flavor: string;
}

export const FrontierFinaleEpiloguesStrip: React.FC = () => {
  const epilogues = frontierEndingsRaw.finaleEpilogues;
  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
      <div className="border-b border-white/10 pb-3">
        <p className="text-xs font-medium text-[#D4A24C]">Layer 3C · Campaign Culmination Horizons</p>
        <h3 className="text-lg font-display font-semibold text-[#F3F4F6] mt-0.5">
          3 Finale Epilogue Paths — The Ashwater Legacy
        </h3>
        <p className="text-xs text-[#9CA3AF] mt-1">
          How the party settles the Hollow Star fracture defines Fort Wayfarer&apos;s long-term frontier epilogue.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {epilogues.map((ep) => (
          <FrontierEpilogueCard
            key={ep.id}
            epilogueId={ep.id}
            policyLabel={ep.policyLabel}
            title={ep.title}
            headline={ep.headline}
            legacy={ep.longTermLegacy}
          />
        ))}
      </div>
    </section>
  );
};

export const TournamentTrophyCase: React.FC = () => {
  const accolades = tournamentChroniclesRaw.hallOfFameAccolades;
  const [earnedIds, setEarnedIds] = useState<string[]>([
    'accolade-smokeside-darlings',
    'accolade-iron-breaker',
    'accolade-kurgess-laurel',
    'accolade-master-scout',
    'accolade-sponsor-trusted',
  ]);

  const toggleEarned = (id: string) => {
    setEarnedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">Layer 6 · Grand Irorium Hall of Fame</p>
          <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
            12 Championship Trophies, Belts &amp; Circuit Accolades
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Click any medallion to toggle unlocked status in your squad&apos;s touring trophy cabinet.
          </p>
        </div>
        <p className="text-xs text-[#CBD5E1] tabular-nums">
          {earnedIds.length}/{accolades.length} accolades illuminated
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {accolades.map((acc) => {
          const earned = earnedIds.includes(acc.id);
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => toggleEarned(acc.id)}
              className={`text-left rounded-lg border p-3 flex items-start gap-3 transition-colors ${
                earned
                  ? 'bg-[#D4A24C]/10 border-[#D4A24C]/70 hover:border-[#E5B85C]'
                  : 'bg-[#0F131B] border-white/10 hover:border-white/25'
              }`}
            >
              <TournamentTrophyBadge accoladeId={acc.id} title={acc.title} earned={earned} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F3F4F6] truncate">{acc.title}</span>
                  <span className={`text-[10px] shrink-0 ${earned ? 'text-[#52C28E]' : 'text-[#64748B]'}`}>
                    {earned ? 'Earned' : 'Locked'}
                  </span>
                </div>
                <p className="text-[11px] text-[#9CA3AF] leading-snug">{acc.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

export const WorldBeneathFactionsAndContacts: React.FC = () => {
  const factions = wbFactionsRaw.factions;
  const [standing, setStanding] = useState<Record<string, number>>(() =>
    Object.fromEntries(factions.map((f, idx) => [f.id, idx === 0 ? 3 : idx === 7 ? 1 : 2]))
  );
  const [stratumFilter, setStratumFilter] = useState<'All' | 'Nar-Voth' | 'Sekamina' | 'Orv'>('All');
  const [wbMapIdx, setWbMapIdx] = useState<number>(2);

  const allNpcs = useMemo<DarklandsNpcEntry[]>(() => {
    const narVoth = wbFactionsRaw.npcs.map((n) => ({
      id: n.id,
      name: n.name,
      faction: n.faction,
      ancestry: n.ancestry,
      stratum: 'Nar-Voth' as const,
      flavor: n.flavor,
    }));
    const sekamina = wbDeepFactionsRaw.npcDrafts.map((n) => ({
      id: n.id,
      name: n.name,
      faction: n.faction,
      ancestry: n.ancestry,
      stratum: 'Sekamina' as const,
      flavor: n.flavor,
    }));
    const orv = wbLostFactionsRaw.npcDrafts.map((n) => ({
      id: n.id,
      name: n.name,
      faction: n.faction,
      ancestry: n.ancestry,
      stratum: 'Orv' as const,
      flavor: n.flavor,
    }));
    return [...narVoth, ...sekamina, ...orv];
  }, []);

  const visibleNpcs = useMemo(
    () => (stratumFilter === 'All' ? allNpcs : allNpcs.filter((n) => n.stratum === stratumFilter)),
    [allNpcs, stratumFilter]
  );

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="border-b border-white/10 pb-3">
          <p className="text-xs font-medium text-[#D4A24C]">Layer 5A · Subterranean Politics</p>
          <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
            8 Darklands Factions &amp; Standing Ledger
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Track alliances from Gateworks down to the Heart of the World across all eight subterranean powers.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {factions.map((fac) => {
            const idx = standing[fac.id] ?? 2;
            const leaderPortraitId =
              fac.id === 'sepulchral-court'
                ? 'regent-istrava'
                : fac.id === 'unbound'
                  ? 'the-aperture'
                  : undefined;
            return (
              <div key={fac.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-2">
                <div className="flex items-start gap-3">
                  <WorldBeneathFactionCrest factionId={fac.id} name={fac.name} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-[#F3F4F6] truncate">{fac.name}</span>
                      <span className="text-[11px] text-[#D4A24C] shrink-0">
                        {fac.darklandsStratum} · {WB_STANDING_STEPS[idx]}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">Leader: {fac.leader}</p>
                    <p className="text-xs text-[#9CA3AF] leading-snug">{fac.goal}</p>
                  </div>
                  {leaderPortraitId && (
                    <WorldBeneathLeaderBossPortrait
                      entityId={leaderPortraitId}
                      name={fac.leader}
                      size="sm"
                    />
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1 pt-0.5">
                  {WB_STANDING_STEPS.map((step, sIdx) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() => setStanding((prev) => ({ ...prev, [fac.id]: sIdx }))}
                      className={`py-1 rounded text-[10px] border transition-colors ${
                        sIdx === idx
                          ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                          : 'border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {step}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 5B · Delve Directory</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              21 Named Darklands Contacts &amp; Haven Wardens
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Filter key NPCs across Nar-Voth, Sekamina, and Orv whose favors unlock shortcuts and buried truths.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Nar-Voth', 'Sekamina', 'Orv'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStratumFilter(st)}
                className={`px-2.5 py-1 rounded border text-xs transition-colors ${
                  stratumFilter === st
                    ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                    : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[380px] overflow-y-auto pr-1">
          {visibleNpcs.map((npc) => (
            <div key={npc.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 flex gap-3">
              <WorldBeneathNpcPortrait npcId={npc.id} name={npc.name} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-[#F3F4F6] truncate">{npc.name}</p>
                  <span className="text-[10px] text-[#D4A24C] shrink-0">{npc.stratum}</span>
                </div>
                <p className="text-[11px] text-[#CBD5E1] truncate">{npc.ancestry}</p>
                <p className="text-[11px] text-[#9CA3AF] leading-snug line-clamp-2">{npc.flavor}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="border-b border-white/10 pb-3">
          <p className="text-xs font-medium text-[#D4A24C]">Layer 5C · Apex Encounters</p>
          <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
            10 Signature Darklands Megadungeon Bosses
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Named apex adversaries spanning Nar-Voth, Sekamina, and Orv through the Level 20 Prime Warden of the Seals.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {Object.values(WORLD_BENEATH_BOSS_PORTRAITS).map((boss) => (
            <div key={boss.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-2.5 flex items-center gap-2.5">
              <WorldBeneathLeaderBossPortrait entityId={boss.id} name={boss.label} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F3F4F6] leading-tight line-clamp-2">{boss.label}</p>
                <p className="text-[10px] text-[#D4A24C] mt-0.5 tabular-nums">
                  {boss.stratum} · Lv {boss.intendedLevel}
                </p>
                <p className="text-[10px] text-[#9CA3AF] truncate">{boss.floorLabel}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 5C · Flagship Stratum Battle Maps</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              {WORLD_BENEATH_BATTLE_MAPS.length} Playable Top-Down Darklands Encounter Maps (Nar-Voth · Sekamina · Orv)
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Switch between strata and toggle the 5-ft square overlay to inspect bridge chokepoints, cover pillars, and cavern hazards.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {WORLD_BENEATH_BATTLE_MAPS.map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setWbMapIdx(idx)}
                className={`px-2.5 py-1 rounded border text-xs transition-colors ${
                  wbMapIdx === idx
                    ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                    : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                {m.shortLabel}
              </button>
            ))}
          </div>
        </div>
        <TopDownBattleMapCard map={WORLD_BENEATH_BATTLE_MAPS[wbMapIdx]} />
      </section>
    </div>
  );
};
