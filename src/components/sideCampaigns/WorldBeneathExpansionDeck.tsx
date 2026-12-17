import React, { useMemo, useState } from 'react';
import auditRaw from '../../data/campaigns/the-world-beneath/twenty-two-region-audit.plan.json';
import crossPuzzlesRaw from '../../data/campaigns/the-world-beneath/cross-floor-puzzles.plan.json';
import exclusivityRaw from '../../data/campaigns/the-world-beneath/choice-exclusivity.plan.json';
import nvFloors from '../../data/campaigns/the-world-beneath/expansion-nar-voth-floors.plan.json';
import nvDensify from '../../data/campaigns/the-world-beneath/expansion-nar-voth-densify.plan.json';
import skFloors from '../../data/campaigns/the-world-beneath/expansion-sekamina-floors.plan.json';
import skDensify from '../../data/campaigns/the-world-beneath/expansion-sekamina-densify.plan.json';
import orvFloors from '../../data/campaigns/the-world-beneath/expansion-orv-floors.plan.json';
import orvDensify from '../../data/campaigns/the-world-beneath/expansion-orv-densify.plan.json';
import {
  computeExclusiveBranchLocks,
  rateEncounterForPartyLevel,
} from '../../data/campaigns/the-world-beneath/encounterThreatAndExclusivity.mjs';
import {
  WorldBeneathBranchAndThreatBar,
  WorldBeneathXpCurvePanel,
} from './WorldBeneathBranchAndThreatBar';
import { WORLD_BENEATH_BOSS_PORTRAITS } from '../../data/sideCampaignExpansionArtMetadata';
import { WorldBeneathLeaderBossPortrait } from './SideCampaignExpansionArtFrames';

import type { WorldBeneathLaunchRequest } from './WorldBeneathPlayableBar';

interface WorldBeneathExpansionDeckProps {
  selectedRegionId: string;
  onSelectRegion: (regionId: string) => void;
  liveScouted?: boolean;
  clearedEncounterIds?: readonly string[];
  onLaunchEncounter?: (request: WorldBeneathLaunchRequest) => void;
}

interface KeyedPoi {
  id: string;
  region: string;
  name: string;
  kind: string;
  hook: string;
}

interface KeyedEncounter {
  id: string;
  region: string;
  locationId: string;
  name: string;
  intendedLevel: number;
  nominalThreat: string;
  nominalXp: number;
}

interface KeyedStaticReward {
  id: string;
  region: string;
  name: string;
  category?: string;
  intendedLevel: number;
  xp: number;
}

const EXPANSION_PACKS = [nvFloors, nvDensify, skFloors, skDensify, orvFloors, orvDensify] as const;

const KIND_LABELS: Record<string, string> = {
  all: 'All POIs',
  contraption: 'Cross-Floor Mechanisms',
  vault: 'Hidden Vaults',
  lair: 'Boss & Guard Lairs',
  shrine: 'Shrines',
  secret: 'Secret Routes',
  outpost: 'Outposts',
  junction: 'Junctions',
};

const REWARD_CATEGORY_STYLES: Record<string, string> = {
  quest: 'text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/10',
  puzzle: 'text-[#A78BFA] border-[#A78BFA]/40 bg-[#A78BFA]/10',
  discovery: 'text-[#52C28E] border-[#52C28E]/40 bg-[#52C28E]/10',
  milestone: 'text-[#E5B85C] border-[#E5B85C]/40 bg-[#E5B85C]/10',
};

const THREAT_BADGE_STYLES: Record<string, string> = {
  Outleveled: 'text-[#9CA3AF] border-white/15 bg-white/5',
  Trivial: 'text-[#52C28E] border-[#52C28E]/40 bg-[#52C28E]/10',
  Low: 'text-[#52C28E] border-[#52C28E]/40 bg-[#52C28E]/10',
  Moderate: 'text-[#38BDF8] border-[#38BDF8]/40 bg-[#38BDF8]/10',
  Severe: 'text-[#F59E0B] border-[#F59E0B]/40 bg-[#F59E0B]/10',
  Extreme: 'text-[#FB923C] border-[#FB923C]/50 bg-[#FB923C]/15',
  Overwhelming: 'text-[#F87171] border-[#F87171]/60 bg-[#F87171]/15',
  Unknown: 'text-[#CBD5E1] border-[#A78BFA]/40 bg-[#A78BFA]/10',
};

export const WorldBeneathExpansionDeck: React.FC<WorldBeneathExpansionDeckProps> = ({
  selectedRegionId,
  onSelectRegion,
  liveScouted = false,
  clearedEncounterIds = [],
  onLaunchEncounter,
}) => {
  const [poiFilter, setPoiFilter] = useState<string>('all');
  const [rosterTab, setRosterTab] = useState<'combat' | 'static'>('combat');
  const [partyLevel, setPartyLevel] = useState<number>(6);
  const [scouted, setScouted] = useState<boolean>(false);
  const effectiveScouted = scouted || liveScouted;
  const clearedSet = useMemo(() => new Set(clearedEncounterIds), [clearedEncounterIds]);
  const [activePresetKey, setActivePresetKey] = useState<string | null>('diplomatic-restoration');
  const [branchChoices, setBranchChoices] = useState<Record<string, string>>(
    () => ({ ...exclusivityRaw.presets['diplomatic-restoration'].choices })
  );

  const lockState = useMemo(
    () => computeExclusiveBranchLocks(exclusivityRaw, branchChoices),
    [branchChoices]
  );

  const handleApplyPreset = (presetKey: string) => {
    const preset = exclusivityRaw.presets[presetKey as keyof typeof exclusivityRaw.presets];
    if (!preset) return;
    setActivePresetKey(presetKey);
    setBranchChoices({ ...preset.choices });
  };

  const handleSelectBranchOption = (groupId: string, optionId: string) => {
    setActivePresetKey(null);
    setBranchChoices((prev) => ({ ...prev, [groupId]: optionId }));
  };

  const allPois = useMemo<KeyedPoi[]>(
    () => EXPANSION_PACKS.flatMap((p) => p.locations as KeyedPoi[]),
    []
  );
  const allEncounters = useMemo<KeyedEncounter[]>(
    () => EXPANSION_PACKS.flatMap((p) => p.encounters as KeyedEncounter[]),
    []
  );
  const allStaticRewards = useMemo<KeyedStaticReward[]>(
    () => EXPANSION_PACKS.flatMap((p) => p.accomplishments as KeyedStaticReward[]),
    []
  );

  const regionStats = useMemo(
    () => auditRaw.regions.find((r) => r.id === selectedRegionId) ?? auditRaw.regions[0],
    [selectedRegionId]
  );

  const regionPois = useMemo(
    () => allPois.filter((p) => p.region === selectedRegionId),
    [allPois, selectedRegionId]
  );

  const filteredPois = useMemo(
    () => (poiFilter === 'all' ? regionPois : regionPois.filter((p) => p.kind === poiFilter)),
    [regionPois, poiFilter]
  );

  const regionEncounters = useMemo(
    () => allEncounters.filter((e) => e.region === selectedRegionId),
    [allEncounters, selectedRegionId]
  );

  const regionRewards = useMemo(
    () => allStaticRewards.filter((a) => a.region === selectedRegionId),
    [allStaticRewards, selectedRegionId]
  );

  const linkedCrossPuzzles = useMemo(
    () =>
      crossPuzzlesRaw.puzzles.filter((pz) =>
        pz.nodes.some((n) => n.regionId === selectedRegionId)
      ),
    [selectedRegionId]
  );

  const combatMult = auditRaw.xpModel.combatXpMultiplier;
  const maxEncXp = auditRaw.xpModel.maxEncounterXp;

  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <p className="text-xs font-medium text-[#D4A24C]">
            22-Floor Megadungeon · Discovery-First XP &amp; Branch-Exclusive Budget
          </p>
          <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
            {regionStats.name} — Keyed POIs, Live Combat Ratings &amp; Exclusive XP Curve
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Mutually exclusive choices permanently lock out rival branch XP, while fixed-level fights show dynamic PF2e difficulty previews ahead of time when visible or scouted.
          </p>
        </div>
        <div className="text-xs text-[#CBD5E1] tabular-nums text-right space-y-0.5">
          <div>
            <span className="text-[#E5B85C] font-semibold">{auditRaw.totals.locations} POIs</span> ·{' '}
            <span className="text-[#52C28E] font-semibold">{auditRaw.totals.accomplishments} Static Rewards</span> ·{' '}
            <span className="text-[#38BDF8] font-semibold">{auditRaw.totals.encounters} Fights</span> ·{' '}
            <span className="text-[#F59E0B] font-semibold">{auditRaw.totals.exclusiveDecisionGroups} Locks</span>
          </div>
          <div className="text-[11px] text-[#9CA3AF]">
            Single-Run Share:{' '}
            <span className="text-[#52C28E] font-semibold">{auditRaw.xpShare.staticPct}% Quests/Puzzles/Discoveries</span> ·{' '}
            <span className="text-[#38BDF8] font-semibold">{auditRaw.xpShare.combatPct}% Combat</span> ·{' '}
            {auditRaw.xpShare.hazardPct}% Hazards
          </div>
        </div>
      </div>

      {/* Dynamic Difficulty Forecaster & Mutually Exclusive Branch Locks */}
      <WorldBeneathBranchAndThreatBar
        selectedRegionId={selectedRegionId}
        partyLevel={partyLevel}
        onChangePartyLevel={setPartyLevel}
        scouted={scouted}
        onToggleScouted={() => setScouted((v) => !v)}
        branchChoices={branchChoices}
        onSelectBranchOption={handleSelectBranchOption}
        onApplyPreset={handleApplyPreset}
        activePresetKey={activePresetKey}
      />

      {/* Selected Floor Breakdown & Dynamic Threat / Static Reward Roster */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#F3F4F6]">
                {regionStats.name} ({regionStats.stratum} · Lv {regionStats.levels[0]}–{regionStats.levels[1]})
              </p>
              <p className="text-xs text-[#9CA3AF] tabular-nums">
                {regionStats.locations} POIs ·{' '}
                <span className="text-[#52C28E]">
                  {regionStats.accomplishments} static ({regionStats.staticRewardXp.toLocaleString()} XP)
                </span>{' '}
                ·{' '}
                <span className="text-[#38BDF8]">
                  {regionStats.encounters} fights ({regionStats.telegraphedFights} visible, {regionStats.hiddenAmbushes} ambush)
                </span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(['all', 'contraption', 'vault', 'lair', 'shrine', 'secret'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setPoiFilter(kind)}
                  className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                    poiFilter === kind
                      ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                      : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                  }`}
                >
                  {KIND_LABELS[kind]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
            {filteredPois.map((poi) => (
              <div key={poi.id} className="rounded border border-white/10 bg-[#151A24] p-2.5 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-[#F3F4F6]">{poi.name}</p>
                  <span className="text-[10px] text-[#D4A24C] uppercase tracking-wider shrink-0">
                    {poi.kind}
                  </span>
                </div>
                <p className="text-[11px] text-[#9CA3AF] leading-relaxed">{poi.hook}</p>
              </div>
            ))}
            {filteredPois.length === 0 && (
              <p className="text-xs text-[#9CA3AF] col-span-2 py-3">
                No {KIND_LABELS[poiFilter].toLowerCase()} in this chamber expansion filter; switch back to All POIs.
              </p>
            )}
          </div>

          {linkedCrossPuzzles.length > 0 && (
            <div className="border-t border-white/10 pt-2.5 space-y-1.5">
              <p className="text-[11px] font-medium text-[#A78BFA]">
                Cross-Floor Puzzle Networks Linked to {regionStats.name}
              </p>
              <div className="flex flex-wrap gap-2">
                {linkedCrossPuzzles.map((pz) => (
                  <div key={pz.id} className="rounded border border-[#A78BFA]/40 bg-[#A78BFA]/10 px-2.5 py-1.5 text-[11px]">
                    <span className="font-semibold text-[#F3F4F6]">{pz.name}</span>
                    <span className="text-[#CBD5E1] ml-1.5 tabular-nums">
                      ({pz.nodes.length} floors · +{pz.rewardXp} static XP)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Selected Floor Live Dynamic Combat Ratings vs Static Rewards */}
        <div className="xl:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setRosterTab('combat')}
                className={`px-2.5 py-1 rounded border text-xs font-medium transition-colors ${
                  rosterTab === 'combat'
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#F3F4F6]'
                    : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Live Fights @ Lv {partyLevel} ({regionEncounters.length})
              </button>
              <button
                type="button"
                onClick={() => setRosterTab('static')}
                className={`px-2.5 py-1 rounded border text-xs font-medium transition-colors ${
                  rosterTab === 'static'
                    ? 'bg-[#52C28E]/20 border-[#52C28E] text-[#F3F4F6]'
                    : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Quests &amp; Discoveries ({regionRewards.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPartyLevel(regionStats.levels[0])}
              className="text-[11px] text-[#D4A24C] hover:underline tabular-nums"
            >
              Match Floor (Lv {regionStats.levels[0]})
            </button>
          </div>

          {rosterTab === 'combat' ? (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {regionEncounters.map((enc) => {
                const blocked = lockState.lockedOutIds.has(enc.id);
                const cleared = clearedSet.has(enc.id);
                const rating = rateEncounterForPartyLevel(enc, partyLevel, {
                  scouted: effectiveScouted,
                  combatXpMultiplier: combatMult,
                  maxEncounterXp: maxEncXp,
                });
                const badgeKey = rating.precision === 'unknown' ? 'Unknown' : rating.threatTier;
                const badgeCls = THREAT_BADGE_STYLES[badgeKey] ?? THREAT_BADGE_STYLES.Moderate;
                const hasBossPortrait = Boolean(WORLD_BENEATH_BOSS_PORTRAITS[enc.id]);
                return (
                  <div
                    key={enc.id}
                    className={`rounded border px-2.5 py-2 text-xs ${
                      blocked
                        ? 'border-white/5 bg-[#11151E] opacity-55'
                        : cleared
                          ? 'border-[#52C28E]/40 bg-[#151A24]'
                          : 'border-white/10 bg-[#151A24]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {hasBossPortrait && (
                        <WorldBeneathLeaderBossPortrait
                          entityId={enc.id}
                          name={enc.name}
                          size="sm"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`font-medium truncate ${blocked ? 'line-through text-[#9CA3AF]' : 'text-[#F3F4F6]'}`}>
                            {enc.name}
                          </p>
                          <span className="shrink-0 text-[11px] font-semibold text-[#38BDF8] tabular-nums">
                            {blocked
                              ? 'Blocked'
                              : cleared
                                ? 'Cleared'
                                : rating.precision === 'unknown'
                                  ? '? XP'
                                  : `${rating.rewardXp} XP`}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${badgeCls}`}>
                              {rating.displayLabel}
                            </span>
                            {blocked && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]">
                                Locked Out
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[#9CA3AF] tabular-nums">
                              Fixed Lv {enc.intendedLevel}
                            </span>
                            {!blocked && onLaunchEncounter && (
                              <button
                                type="button"
                                onClick={() =>
                                  onLaunchEncounter({
                                    encounterId: enc.id,
                                    encounterName: enc.name,
                                    regionId: enc.region,
                                    intendedLevel: enc.intendedLevel,
                                    rewardXp: rating.rewardXp || enc.nominalXp,
                                  })
                                }
                                className="px-2 py-0.5 rounded border border-[#A78BFA]/60 bg-[#A78BFA]/15 text-[10px] font-medium text-[#E9D5FF] hover:bg-[#A78BFA]/30 whitespace-nowrap shrink-0"
                              >
                                {cleared ? 'Rematch' : 'Engage'}
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-[10px] text-[#9CA3AF] leading-snug">
                          {blocked ? 'Bypassed or foreclosed by active campaign branch choice.' : rating.advisory}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {regionRewards.map((acc) => {
                const blocked = lockState.lockedOutIds.has(acc.id);
                const cat = acc.category ?? 'discovery';
                const badgeCls = REWARD_CATEGORY_STYLES[cat] ?? REWARD_CATEGORY_STYLES.discovery;
                return (
                  <div
                    key={acc.id}
                    className={`flex items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-xs ${
                      blocked
                        ? 'border-white/5 bg-[#11151E] opacity-55'
                        : 'border-white/10 bg-[#151A24]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className={`font-medium truncate ${blocked ? 'line-through text-[#9CA3AF]' : 'text-[#F3F4F6]'}`}>
                        {acc.name}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border uppercase tracking-wider ${badgeCls}`}>
                          {cat}
                        </span>
                        {blocked ? (
                          <span className="text-[10px] text-[#F59E0B]">Locked by rival choice</span>
                        ) : (
                          <span className="text-[10px] text-[#9CA3AF] tabular-nums">Band Lv {acc.intendedLevel}</span>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold text-[#52C28E] tabular-nums">
                      {blocked ? 'Blocked' : `+${acc.xp} XP`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-white/10 pt-2.5 flex flex-wrap gap-1.5">
            {['slag-quarries', 'sunken-belfry', 'caligni-warrens', 'lodestone-chasm', 'alghollthu-trench', 'crown-of-seals'].map(
              (newId) => {
                const info = auditRaw.regions.find((r) => r.id === newId);
                if (!info) return null;
                return (
                  <button
                    key={newId}
                    type="button"
                    onClick={() => onSelectRegion(newId)}
                    className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                      selectedRegionId === newId
                        ? 'bg-[#E5B85C]/20 border-[#E5B85C] text-[#F3F4F6]'
                        : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    {info.name}
                  </button>
                );
              }
            )}
          </div>
        </div>
      </div>

      {/* Level 1-20 Branch-Exclusive Stacked XP Chart & Route Proof */}
      <WorldBeneathXpCurvePanel selectedLevels={regionStats.levels} partyLevel={partyLevel} />
    </section>
  );
};
