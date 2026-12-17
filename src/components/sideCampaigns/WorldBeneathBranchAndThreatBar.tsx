import React, { useMemo, useState } from 'react';
import auditRaw from '../../data/campaigns/the-world-beneath/twenty-two-region-audit.plan.json';
import exclusivityRaw from '../../data/campaigns/the-world-beneath/choice-exclusivity.plan.json';
import { computeExclusiveBranchLocks } from '../../data/campaigns/the-world-beneath/encounterThreatAndExclusivity.mjs';

interface WorldBeneathBranchAndThreatBarProps {
  selectedRegionId: string;
  partyLevel: number;
  onChangePartyLevel: (level: number) => void;
  scouted: boolean;
  onToggleScouted: () => void;
  branchChoices: Record<string, string>;
  onSelectBranchOption: (groupId: string, optionId: string) => void;
  onApplyPreset: (presetKey: string) => void;
  activePresetKey: string | null;
}

const PRESET_ENTRIES = Object.entries(exclusivityRaw.presets) as Array<
  [string, { label: string; choices: Record<string, string> }]
>;

export const WorldBeneathBranchAndThreatBar: React.FC<WorldBeneathBranchAndThreatBarProps> = ({
  selectedRegionId,
  partyLevel,
  onChangePartyLevel,
  scouted,
  onToggleScouted,
  branchChoices,
  onSelectBranchOption,
  onApplyPreset,
  activePresetKey,
}) => {
  const [showAllBranches, setShowAllBranches] = useState(false);

  const lockState = useMemo(
    () => computeExclusiveBranchLocks(exclusivityRaw, branchChoices),
    [branchChoices]
  );

  const visibleGroups = useMemo(() => {
    if (showAllBranches) return exclusivityRaw.exclusiveGroups;
    const onFloor = exclusivityRaw.exclusiveGroups.filter(
      (g) => g.regionId === selectedRegionId || g.id === 'heart-structural-ending'
    );
    return onFloor.length > 0 ? onFloor : exclusivityRaw.exclusiveGroups.slice(0, 3);
  }, [showAllBranches, selectedRegionId]);

  const activePresetBudget =
    activePresetKey && activePresetKey in auditRaw.presetBudgets
      ? auditRaw.presetBudgets[activePresetKey as keyof typeof auditRaw.presetBudgets]
      : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Dynamic Encounter Difficulty Forecaster Controls */}
      <div className="xl:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F3F4F6]">
              Pre-Combat Threat Forecaster (Fixed PF2e Levels)
            </p>
            <p className="text-[11px] text-[#9CA3AF]">
              Slide party level to preview dynamic danger &amp; live XP ahead of time when visible.
            </p>
          </div>
          <span className="px-2 py-0.5 rounded border border-[#D4A24C]/40 bg-[#D4A24C]/10 text-xs font-semibold text-[#E5B85C] tabular-nums shrink-0">
            Party Lv {partyLevel}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-[11px] text-[#9CA3AF] tabular-nums">Lv 1</span>
          <input
            type="range"
            min={1}
            max={20}
            value={partyLevel}
            onChange={(e) => onChangePartyLevel(Number(e.target.value))}
            aria-label="Preview party level for dynamic combat difficulty"
            className="flex-1 accent-[#D4A24C] cursor-pointer"
          />
          <span className="text-[11px] text-[#9CA3AF] tabular-nums">Lv 20</span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={onToggleScouted}
            className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
              scouted
                ? 'bg-[#52C28E]/20 border-[#52C28E] text-[#F3F4F6]'
                : 'bg-[#151A24] border-white/10 text-[#CBD5E1] hover:border-[#D4A24C]/60'
            }`}
          >
            {scouted ? 'Wayfinder Recon: Active (Exact Intel)' : 'Unscouted (Telegraphed & Estimates Only)'}
          </button>
          <span className="text-[10px] text-[#9CA3AF] tabular-nums">
            {auditRaw.intelBreakdown.telegraphed} telegraphed · {auditRaw.intelBreakdown.scoutable} scoutable ·{' '}
            {auditRaw.intelBreakdown.hiddenAmbush} ambushes
          </span>
        </div>
      </div>

      {/* Mutually Exclusive Choice Lockouts */}
      <div className="xl:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#F3F4F6]">
              Mutually Exclusive Campaign Branches ({exclusivityRaw.exclusiveGroups.length} Decision Locks)
            </p>
            <p className="text-[11px] text-[#9CA3AF] tabular-nums">
              Raw catalog {auditRaw.totals.rawCatalogEffectiveXp.toLocaleString()} XP ·{' '}
              <span className="text-[#F59E0B] font-medium">
                {lockState.lockedOutIds.size} sites blocked
                {activePresetBudget ? ` (-${activePresetBudget.lockedTotalXp.toLocaleString()} XP)` : ''}
              </span>{' '}
              · Single-run ceiling:{' '}
              <span className="text-[#52C28E] font-semibold">
                {activePresetBudget
                  ? `${activePresetBudget.availableTotalXp.toLocaleString()} XP`
                  : `${auditRaw.totals.singleRunXpRange[0].toLocaleString()}–${auditRaw.totals.singleRunXpRange[1].toLocaleString()} XP`}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllBranches((v) => !v)}
            className="px-2 py-1 rounded border border-white/10 bg-[#151A24] text-[11px] text-[#CBD5E1] hover:text-[#F3F4F6] hover:border-[#D4A24C]/50 transition-colors"
          >
            {showAllBranches ? 'Show Floor & Finale' : `Inspect All ${exclusivityRaw.exclusiveGroups.length} Locks`}
          </button>
        </div>

        {/* One-Click Playthrough Presets */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_ENTRIES.map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => onApplyPreset(key)}
              className={`px-2 py-1 rounded border text-[11px] transition-colors ${
                activePresetKey === key
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]'
                  : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Interactive Exclusive Decision Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
          {visibleGroups.map((group) => {
            const selectedOpt = branchChoices[group.id] ?? group.options[0].id;
            const breakdown = lockState.groupBreakdowns.find((b) => b.groupId === group.id);
            return (
              <div
                key={group.id}
                className="rounded border border-white/10 bg-[#151A24] p-2 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[11px] font-semibold text-[#F3F4F6] truncate">{group.title}</p>
                  <span className="text-[10px] text-[#F59E0B] tabular-nums shrink-0">
                    Blocks {breakdown?.blockedIds.length ?? 0}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {group.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectBranchOption(group.id, opt.id)}
                      className={`px-1.5 py-0.5 rounded border text-[10px] transition-colors ${
                        selectedOpt === opt.id
                          ? 'bg-[#52C28E]/20 border-[#52C28E] text-[#F3F4F6]'
                          : 'bg-[#0F131B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface WorldBeneathXpCurvePanelProps {
  selectedLevels: readonly number[];
  partyLevel: number;
}

export const WorldBeneathXpCurvePanel: React.FC<WorldBeneathXpCurvePanelProps> = ({
  selectedLevels,
  partyLevel,
}) => {
  const levelEntries = useMemo(() => {
    const combatMap = auditRaw.effectiveCombatXpByLevel as Record<string, number>;
    const staticMap = auditRaw.staticRewardXpByLevel as Record<string, number>;
    const hazardMap = auditRaw.hazardXpByLevel as Record<string, number>;
    const lockedMap = auditRaw.lockedOutXpByLevel as Record<string, number>;
    return Array.from({ length: 20 }, (_, i) => {
      const lvl = i + 1;
      const combat = (combatMap[String(lvl)] ?? 0) + (hazardMap[String(lvl)] ?? 0);
      const staticXp = staticMap[String(lvl)] ?? 0;
      const lockedXp = lockedMap[String(lvl)] ?? 0;
      return {
        lvl,
        combat,
        staticXp,
        lockedXp,
        available: combat + staticXp,
        fullHeight: combat + staticXp + lockedXp,
      };
    });
  }, []);

  const maxLevelXp = useMemo(
    () => Math.max(2100, ...levelEntries.map((e) => e.fullHeight)),
    [levelEntries]
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start border-t border-white/10 pt-4">
      <div className="xl:col-span-8 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-[#F3F4F6]">
            Single-Playthrough Level 1–20 XP (Excluding Locked-Out Rival Branches)
          </p>
          <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#52C28E]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#52C28E]" />
              Static ({auditRaw.totals.nominalAccomplishmentXp.toLocaleString()})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#38BDF8]">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#38BDF8]" />
              Combat ({(auditRaw.totals.effectiveCombatXp + auditRaw.totals.effectiveHazardXp).toLocaleString()})
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#F59E0B]">
              <span className="w-2.5 h-2.5 rounded-sm border border-[#F59E0B] bg-[#F59E0B]/20" />
              Locked Out (-{auditRaw.totals.lockedOutXpDefaultRun.toLocaleString()})
            </span>
          </div>
        </div>
        <svg
          viewBox="0 0 720 164"
          className="w-full h-auto block"
          role="img"
          aria-label="Level 1 to 20 single-playthrough static XP, combat XP, and locked-out branch XP"
        >
          {(() => {
            const targetY = Math.round(132 - (1000 / maxLevelXp) * 106);
            return (
              <>
                <line
                  x1="20"
                  y1={targetY}
                  x2="708"
                  y2={targetY}
                  stroke="#D4A24C"
                  strokeDasharray="4 4"
                  strokeOpacity="0.55"
                />
                <text x="706" y={targetY - 4} textAnchor="end" fill="#D4A24C" fontSize="9">
                  1,000 XP / level
                </text>
              </>
            );
          })()}
          {levelEntries.map((entry, idx) => {
            const x = 24 + idx * 34;
            const combatH = Math.max(3, Math.round((entry.combat / maxLevelXp) * 106));
            const staticH = Math.max(3, Math.round((entry.staticXp / maxLevelXp) * 106));
            const lockedH = entry.lockedXp > 0 ? Math.max(3, Math.round((entry.lockedXp / maxLevelXp) * 106)) : 0;
            const combatY = 132 - combatH;
            const staticY = combatY - staticH;
            const lockedY = staticY - lockedH;
            const inSelected = entry.lvl >= selectedLevels[0] && entry.lvl <= selectedLevels[1];
            const isPartyLvl = entry.lvl === partyLevel;
            return (
              <g key={entry.lvl}>
                <rect
                  x={x}
                  y={combatY}
                  width="24"
                  height={combatH}
                  rx="2"
                  fill={inSelected ? '#E5B85C' : '#38BDF8'}
                  fillOpacity={inSelected ? 0.92 : 0.65}
                />
                <rect
                  x={x}
                  y={staticY}
                  width="24"
                  height={staticH}
                  rx="2"
                  fill={inSelected ? '#A78BFA' : '#52C28E'}
                  fillOpacity={inSelected ? 0.95 : 0.78}
                />
                {lockedH > 0 && (
                  <rect
                    x={x}
                    y={lockedY}
                    width="24"
                    height={lockedH}
                    rx="2"
                    fill="#F59E0B"
                    fillOpacity="0.18"
                    stroke="#F59E0B"
                    strokeOpacity="0.6"
                    strokeDasharray="2 2"
                  />
                )}
                <text x={x + 12} y={Math.min(staticY, lockedY) - 4} textAnchor="middle" fill="#CBD5E1" fontSize="8">
                  {(entry.available / 1000).toFixed(1)}k
                </text>
                <text
                  x={x + 12}
                  y="148"
                  textAnchor="middle"
                  fill={isPartyLvl ? '#F3F4F6' : inSelected ? '#E5B85C' : '#9CA3AF'}
                  fontSize="9.5"
                  fontWeight={isPartyLvl || inSelected ? '700' : '400'}
                >
                  L{entry.lvl}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="xl:col-span-4 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-2.5">
        <p className="text-xs font-semibold text-[#F3F4F6]">
          Branch-Exclusive Route Proof (No Double-Counting)
        </p>
        <div className="space-y-2">
          {auditRaw.routes.map((route) => {
            const capped = route.endLevel >= 20;
            return (
              <div
                key={route.label}
                className="flex items-center justify-between gap-2 rounded border border-white/10 bg-[#151A24] px-3 py-2 text-xs tabular-nums"
              >
                <div className="min-w-0">
                  <p className="font-medium text-[#F3F4F6] truncate">{route.label}</p>
                  <p className="text-[10px] text-[#9CA3AF]">
                    {route.staticXpEarned.toLocaleString()} static · {route.combatXpEarned.toLocaleString()} combat ·{' '}
                    <span className="text-[#F59E0B]">-{route.lockedOutXp.toLocaleString()} locked</span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className={`font-semibold ${capped ? 'text-[#52C28E]' : 'text-[#F59E0B]'}`}>
                    Lv {route.endLevel} ({route.finalXp.toLocaleString()})
                  </p>
                  <p className={`text-[10px] ${capped ? 'text-[#D4A24C]' : 'text-[#F59E0B]'}`}>
                    {capped
                      ? `+${route.headroomAboveLv20.toLocaleString()} headroom`
                      : `${Math.abs(route.headroomAboveLv20).toLocaleString()} short`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

