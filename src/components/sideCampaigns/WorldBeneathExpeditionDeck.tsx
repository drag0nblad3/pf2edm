import React, { useMemo, useState } from 'react';
import delveRaw from '../../data/campaigns/the-world-beneath/delve-logistics-ripples-deduction.plan.json';
import topologyRaw from '../../data/campaigns/the-world-beneath/topology.plan.json';
import { WorldBeneathFactionsAndContacts } from './SideCampaignShowcasePanels';
import { WorldBeneathPuzzleSchematics } from './WorldBeneathPuzzleSchematics';

interface WorldBeneathExpeditionDeckProps {
  routePath: string[];
  netLightCost: number;
  netRationCost: number;
  discoveredClues: string[];
  synthesizedSecrets: ReadonlySet<string>;
  onToggleClue: (clueId: string) => void;
}

function humanize(id: string): string {
  return id
    .replace(/^relic-/, '')
    .replace(/^.*\.puzzle\./, '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const WorldBeneathExpeditionDeck: React.FC<WorldBeneathExpeditionDeckProps> = ({
  routePath,
  netLightCost,
  netRationCost,
  discoveredClues,
  synthesizedSecrets,
  onToggleClue,
}) => {
  const [packLight, setPackLight] = useState<number>(10);
  const [packRations, setPackRations] = useState<number>(10);
  const [openSurfaceExits, setOpenSurfaceExits] = useState<string[]>(['expedition-gate']);

  const logisticsByRegion = useMemo(
    () => new Map(delveRaw.regionLogistics.map((l) => [l.regionId, l])),
    []
  );
  const regionNameById = useMemo(
    () => new Map(topologyRaw.regions.map((r) => [r.id, r.name])),
    []
  );
  const discoveredSet = useMemo(() => new Set(discoveredClues), [discoveredClues]);

  const corkboardClues = useMemo(() => {
    const clueToSecrets = new Map<string, string[]>();
    for (const s of delveRaw.secretSynthesis) {
      const ids = [...s.relicIds, ...s.npcFavorIds, ...s.eventIds];
      for (const cid of ids) {
        const arr = clueToSecrets.get(cid) ?? [];
        arr.push(s.secretId);
        clueToSecrets.set(cid, arr);
      }
    }
    const entries = Array.from(clueToSecrets.entries()).sort((a, b) => b[1].length - a[1].length);
    const picked: Array<{ id: string; secretIds: string[] }> = [];
    const seen = new Set<string>();
    for (const [id, secretIds] of entries) {
      if (secretIds.length > 1 && picked.length < 12) {
        picked.push({ id, secretIds });
        seen.add(id);
      }
    }
    for (const s of delveRaw.secretSynthesis) {
      const rep = s.relicIds[0] ?? s.npcFavorIds[0] ?? s.eventIds[0];
      if (rep && !seen.has(rep) && picked.length < 12) {
        picked.push({ id: rep, secretIds: clueToSecrets.get(rep) ?? [s.secretId] });
        seen.add(rep);
      }
    }
    return picked;
  }, []);

  const lightRemaining = Math.max(0, packLight - netLightCost);
  const rationsRemaining = Math.max(0, packRations - netRationCost);
  const waystationsOnRoute = routePath.filter((rid) => logisticsByRegion.get(rid)?.hasWaystation);

  const toggleExit = (id: string) => {
    if (id === 'expedition-gate') return;
    setOpenSurfaceExits((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-8">
      {/* Layer 3: Live Lantern, Ration & Surface-Exit Gauge */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 3 · Delve Survival &amp; Emergency Ascent</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              Live Lantern Oil, Ration Fuel &amp; {topologyRaw.surfaceAccess.length} Surface Access Shafts
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Tune carried supplies against your current tether burn and toggle all {topologyRaw.surfaceAccess.length} emergency surface exits.
            </p>
          </div>
          <p className="text-xs text-[#CBD5E1] tabular-nums">
            {waystationsOnRoute.length} safe waystation(s) along route · {openSurfaceExits.length}/{topologyRaw.surfaceAccess.length} surface shafts open
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-6 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1] font-medium">Lantern Oil &amp; Torches</span>
                <div className="flex items-center gap-2 tabular-nums">
                  <button
                    type="button"
                    onClick={() => setPackLight((v) => Math.max(2, v - 1))}
                    className="px-1.5 py-0.5 rounded border border-white/15 text-[#CBD5E1]"
                  >
                    -
                  </button>
                  <span className="text-[#E5B85C] font-semibold">
                    {lightRemaining} left (pack {packLight} - burn {netLightCost})
                  </span>
                  <button
                    type="button"
                    onClick={() => setPackLight((v) => Math.min(16, v + 1))}
                    className="px-1.5 py-0.5 rounded border border-white/15 text-[#CBD5E1]"
                  >
                    +
                  </button>
                </div>
              </div>
              <svg viewBox="0 0 200 10" className="w-full h-2.5 rounded overflow-hidden block" aria-label="Lantern oil gauge">
                <rect x="0" y="0" width="200" height="10" rx="3" fill="rgba(255,255,255,0.1)" />
                <rect
                  x="0"
                  y="0"
                  width={Math.min(200, Math.round((lightRemaining / Math.max(1, packLight)) * 200))}
                  height="10"
                  rx="3"
                  fill={lightRemaining <= 1 ? '#EF4444' : '#E5B85C'}
                />
                <rect
                  x={Math.min(200, Math.round((lightRemaining / Math.max(1, packLight)) * 200))}
                  y="0"
                  width={Math.min(200, Math.round((netLightCost / Math.max(1, packLight)) * 200))}
                  height="10"
                  fill="rgba(229,184,92,0.28)"
                />
              </svg>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1] font-medium">Expedition Rations</span>
                <div className="flex items-center gap-2 tabular-nums">
                  <button
                    type="button"
                    onClick={() => setPackRations((v) => Math.max(2, v - 1))}
                    className="px-1.5 py-0.5 rounded border border-white/15 text-[#CBD5E1]"
                  >
                    -
                  </button>
                  <span className="text-[#52C28E] font-semibold">
                    {rationsRemaining} left (pack {packRations} - burn {netRationCost})
                  </span>
                  <button
                    type="button"
                    onClick={() => setPackRations((v) => Math.min(16, v + 1))}
                    className="px-1.5 py-0.5 rounded border border-white/15 text-[#CBD5E1]"
                  >
                    +
                  </button>
                </div>
              </div>
              <svg viewBox="0 0 200 10" className="w-full h-2.5 rounded overflow-hidden block" aria-label="Expedition rations gauge">
                <rect x="0" y="0" width="200" height="10" rx="3" fill="rgba(255,255,255,0.1)" />
                <rect
                  x="0"
                  y="0"
                  width={Math.min(200, Math.round((rationsRemaining / Math.max(1, packRations)) * 200))}
                  height="10"
                  rx="3"
                  fill={rationsRemaining <= 1 ? '#EF4444' : '#52C28E'}
                />
                <rect
                  x={Math.min(200, Math.round((rationsRemaining / Math.max(1, packRations)) * 200))}
                  y="0"
                  width={Math.min(200, Math.round((netRationCost / Math.max(1, packRations)) * 200))}
                  height="10"
                  fill="rgba(82,194,142,0.28)"
                />
              </svg>
            </div>

            <div className="border-t border-white/10 pt-3 space-y-1.5 text-xs">
              <p className="font-medium text-[#9CA3AF]">Waystation Camp Stops Along Tether</p>
              <div className="flex flex-wrap gap-1.5">
                {routePath.map((rid) => {
                  const log = logisticsByRegion.get(rid);
                  return (
                    <span
                      key={rid}
                      className={`px-2 py-1 rounded border text-[11px] ${
                        log?.hasWaystation
                          ? 'bg-[#52C28E]/15 border-[#52C28E]/60 text-[#F3F4F6]'
                          : 'bg-[#151A24] border-white/10 text-[#9CA3AF]'
                      }`}
                    >
                      {regionNameById.get(rid) ?? rid} {log?.hasWaystation ? '· Safe Camp' : `· ${log?.campWatchRisk ?? 'wild'}`}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-2.5">
            <p className="text-xs font-medium text-[#9CA3AF]">
              {topologyRaw.surfaceAccess.length} Emergency Surface Ascent Shafts
            </p>
            <div className="space-y-2">
              {topologyRaw.surfaceAccess.map((sa) => {
                const open = openSurfaceExits.includes(sa.id);
                return (
                  <button
                    key={sa.id}
                    type="button"
                    onClick={() => toggleExit(sa.id)}
                    className={`w-full flex items-center justify-between gap-3 text-left px-3 py-2 rounded border text-xs transition-colors ${
                      open
                        ? 'bg-[#D4A24C]/14 border-[#D4A24C] text-[#F3F4F6]'
                        : 'bg-[#151A24] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
                    }`}
                  >
                    <div>
                      <span className="font-semibold text-[#F3F4F6]">{humanize(sa.id)}</span>
                      <span className="text-[#9CA3AF] ml-2">
                        ({regionNameById.get(sa.region) ?? sa.region}) · {sa.unlock}
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] font-medium">{open ? 'Open' : 'Sealed'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Layer 4: True SVG Thread-Linked Deduction Corkboard */}
      <section className="rounded-xl border border-white/10 bg-[#151A24] p-5 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs font-medium text-[#D4A24C]">Layer 4 · Visual Evidence Graph</p>
            <h2 className="text-xl font-display font-semibold text-[#F3F4F6] mt-0.5">
              SVG Thread-Linked Wayfinder Deduction Corkboard
            </h2>
            <p className="text-sm text-[#9CA3AF] mt-1">
              Click any clue pin on the left to watch brass threads light up shared secrets in the middle and illuminate Heart endings on the right.
            </p>
          </div>
          <p className="text-xs text-[#CBD5E1] tabular-nums">
            Shared cross-secret pins highlighted first · {synthesizedSecrets.size}/8 secrets live
          </p>
        </div>

        <div className="rounded-lg border border-white/10 bg-[#0F131B] p-3">
          <svg viewBox="0 0 980 420" className="w-full h-auto block" role="img" aria-label="SVG thread-linked deduction corkboard">
            <text x="115" y="20" textAnchor="middle" fill="#9CA3AF" fontSize="10.5" fontWeight="600" letterSpacing="0.06em">
              KEY CLUES &amp; RELICS (CLICK TO PIN)
            </text>
            <text x="490" y="20" textAnchor="middle" fill="#D4A24C" fontSize="10.5" fontWeight="600" letterSpacing="0.06em">
              8 SYNTHESIZED SECRETS
            </text>
            <text x="860" y="20" textAnchor="middle" fill="#52C28E" fontSize="10.5" fontWeight="600" letterSpacing="0.06em">
              5 HEART ENDINGS
            </text>

            {corkboardClues.map((clue, cIdx) => {
              const cy = 44 + cIdx * 31;
              const pinned = discoveredSet.has(clue.id);
              return clue.secretIds.map((sid) => {
                const sIdx = delveRaw.secretSynthesis.findIndex((s) => s.secretId === sid);
                if (sIdx < 0) return null;
                const sy = 54 + sIdx * 45;
                return (
                  <path
                    key={`${clue.id}-${sid}`}
                    d={`M 218 ${cy} C 310 ${cy}, 310 ${sy}, 396 ${sy}`}
                    fill="none"
                    stroke={pinned ? '#E5B85C' : '#475569'}
                    strokeWidth={pinned ? 2 : 1}
                    strokeOpacity={pinned ? 0.9 : 0.28}
                  />
                );
              });
            })}

            {delveRaw.endingInsights.map((ending, eIdx) => {
              const ey = 72 + eIdx * 74;
              return ending.illuminatedBySecrets.map((sid) => {
                const sIdx = delveRaw.secretSynthesis.findIndex((s) => s.secretId === sid);
                if (sIdx < 0) return null;
                const sy = 54 + sIdx * 45;
                const lit = synthesizedSecrets.has(sid);
                return (
                  <path
                    key={`${sid}-${ending.endingId}`}
                    d={`M 584 ${sy} C 675 ${sy}, 675 ${ey}, 764 ${ey}`}
                    fill="none"
                    stroke={lit ? '#52C28E' : '#475569'}
                    strokeWidth={lit ? 2.2 : 1}
                    strokeOpacity={lit ? 0.95 : 0.25}
                  />
                );
              });
            })}

            {corkboardClues.map((clue, cIdx) => {
              const y = 44 + cIdx * 31;
              const pinned = discoveredSet.has(clue.id);
              return (
                <g key={clue.id} className="cursor-pointer" onClick={() => onToggleClue(clue.id)}>
                  <rect
                    x="14"
                    y={y - 12}
                    width="204"
                    height="24"
                    rx="5"
                    fill={pinned ? 'rgba(229,184,92,0.18)' : '#151A24'}
                    stroke={pinned ? '#E5B85C' : 'rgba(255,255,255,0.16)'}
                  />
                  <text x="24" y={y + 3.5} fill="#F3F4F6" fontSize="10">
                    {humanize(clue.id)}
                  </text>
                  {clue.secretIds.length > 1 && (
                    <text x="210" y={y + 3.5} textAnchor="end" fill="#D4A24C" fontSize="9">
                      ×{clue.secretIds.length}
                    </text>
                  )}
                </g>
              );
            })}

            {delveRaw.secretSynthesis.map((s, sIdx) => {
              const y = 54 + sIdx * 45;
              const unlocked = synthesizedSecrets.has(s.secretId);
              return (
                <g key={s.secretId}>
                  <rect
                    x="396"
                    y={y - 15}
                    width="188"
                    height="30"
                    rx="6"
                    fill={unlocked ? 'rgba(212,162,76,0.22)' : '#151A24'}
                    stroke={unlocked ? '#E5B85C' : 'rgba(255,255,255,0.16)'}
                    strokeWidth={unlocked ? 1.8 : 1}
                  />
                  <text x="490" y={y + 4} textAnchor="middle" fill="#F3F4F6" fontSize="10.5" fontWeight="600">
                    {humanize(s.secretId)}
                  </text>
                </g>
              );
            })}

            {delveRaw.endingInsights.map((e, eIdx) => {
              const y = 72 + eIdx * 74;
              const litCount = e.illuminatedBySecrets.filter((sid) => synthesizedSecrets.has(sid)).length;
              return (
                <g key={e.endingId}>
                  <rect
                    x="764"
                    y={y - 20}
                    width="196"
                    height="40"
                    rx="6"
                    fill={litCount > 0 ? 'rgba(82,194,142,0.18)' : '#151A24'}
                    stroke={litCount > 0 ? '#52C28E' : 'rgba(255,255,255,0.16)'}
                    strokeWidth={litCount > 0 ? 1.8 : 1}
                  />
                  <text x="862" y={y - 2} textAnchor="middle" fill="#F3F4F6" fontSize="11" fontWeight="600">
                    {humanize(e.endingId)}
                  </text>
                  <text x="862" y={y + 13} textAnchor="middle" fill={litCount > 0 ? '#52C28E' : '#9CA3AF'} fontSize="9.5">
                    {litCount}/{e.illuminatedBySecrets.length} truths lit
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      <WorldBeneathFactionsAndContacts />
      <WorldBeneathPuzzleSchematics />
    </div>
  );
};
