import React, { useMemo, useState } from 'react';
import rivalsSpec from '../data/campaigns/fightin-round-the-world/rivals.json';
import formatsSpec from '../data/campaigns/fightin-round-the-world/format-rules.json';
import mediaData from '../data/campaigns/fightin-round-the-world/rival-arcs-and-media.json';
import exhibitionData from '../data/campaigns/fightin-round-the-world/exhibition-contracts-mid-late.json';

interface TournamentPressAndExhibitionsProps {
  mode: 'press-formats' | 'exhibitions';
  selectedRegionId: string;
  preparedFormats: string[];
  pressHeadlines: string[];
  onPressStance: (stanceId: string, targetRivalId: string) => void;
  onStudyFormat: (formatId: string) => void;
}

export const TournamentPressAndExhibitions: React.FC<TournamentPressAndExhibitionsProps> = ({
  mode,
  selectedRegionId,
  preparedFormats,
  pressHeadlines,
  onPressStance,
  onStudyFormat,
}) => {
  const [pressCalloutTarget, setPressCalloutTarget] = useState<string>(rivalsSpec[0].id);
  const [selectedFormatId, setSelectedFormatId] = useState<string>(formatsSpec.formats[0].id);
  const [exhibitionLevelFilter, setExhibitionLevelFilter] = useState<number | 'all'>('all');

  const selectedPress = useMemo(
    () => mediaData.regionalPressConferences.find((c) => c.regionId === selectedRegionId)
      ?? mediaData.regionalPressConferences[0],
    [selectedRegionId],
  );

  const selectedFormatBriefing = useMemo(
    () => mediaData.formatCornerBriefings.find((b) => b.formatId === selectedFormatId)
      ?? mediaData.formatCornerBriefings[0],
    [selectedFormatId],
  );

  const filteredContracts = useMemo(() => {
    if (exhibitionLevelFilter === 'all') return exhibitionData.contracts;
    return exhibitionData.contracts.filter((c) => c.level === exhibitionLevelFilter);
  }, [exhibitionLevelFilter]);

  if (mode === 'press-formats') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
          <div>
            <div className="text-xs text-[#9CA3AF]">{selectedPress.broadsheet} · {selectedPress.venue}</div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] mt-0.5">Post-Bout Press Conference</h3>
          </div>
          <p className="text-sm text-[#D1D5DB] leading-relaxed">{selectedPress.prompt}</p>

          <label className="flex items-center gap-2 text-xs text-[#9CA3AF]">
            <span>Callout Target</span>
            <select
              value={pressCalloutTarget}
              onChange={(e) => setPressCalloutTarget(e.target.value)}
              className="px-2.5 py-1.5 rounded bg-[#11141B] border border-white/15 text-[#F3F4F6]"
            >
              {rivalsSpec.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {mediaData.pressStances.map((stance) => (
              <button
                key={stance.id}
                type="button"
                onClick={() => onPressStance(stance.id, pressCalloutTarget)}
                className="text-left rounded-lg bg-[#11141B] hover:bg-[#161C28] border border-white/10 hover:border-[#D4A24C]/60 p-3 space-y-1 cursor-pointer"
              >
                <div className="text-xs font-semibold text-[#E5B85C]">{stance.label}</div>
                <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                  Hype +{stance.crowdHypeDelta} · Goodwill {stance.sponsorGoodwillDelta >= 0 ? `+${stance.sponsorGoodwillDelta}` : stance.sponsorGoodwillDelta}
                </div>
              </button>
            ))}
          </div>

          {pressHeadlines.length > 0 && (
            <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs">
              <div className="font-semibold text-[#F3F4F6]">Printed Headlines</div>
              {pressHeadlines.map((line) => (
                <div key={line} className="text-[#D1D5DB]">· {line}</div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#F3F4F6]">Format Corner Briefings (12)</h3>
            <span className="text-xs text-[#9CA3AF] tabular-nums">{preparedFormats.length}/12 studied</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {formatsSpec.formats.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSelectedFormatId(f.id);
                  onStudyFormat(f.id);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                  selectedFormatId === f.id
                    ? 'bg-[#D4A24C] text-[#11141B] font-semibold'
                    : 'bg-[#11141B] text-[#D1D5DB] hover:bg-white/10'
                }`}
              >
                {f.id}
              </button>
            ))}
          </div>
          <div className="rounded-lg bg-[#11141B] border border-white/10 p-4 space-y-2 text-xs">
            <div className="font-semibold text-[#E5B85C]">Key Focus</div>
            <p className="text-[#D1D5DB] leading-relaxed">{selectedFormatBriefing.focus}</p>
            <div className="font-semibold text-[#F3F4F6] pt-1">Pitfall to Avoid</div>
            <p className="text-[#9CA3AF] leading-relaxed">{selectedFormatBriefing.pitfall}</p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-[#F3F4F6]">Mid & Late Exhibition Contracts (Levels 5–20)</h3>
          <p className="text-xs text-[#9CA3AF]">
            32 contracts · Exact 80 XP moderate PF2e budgets · Exact 15% optional copper caps
          </p>
        </div>
        <select
          aria-label="Filter contracts by level"
          value={exhibitionLevelFilter}
          onChange={(e) => setExhibitionLevelFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          className="px-3 py-1.5 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] tabular-nums"
        >
          <option value="all">All Levels (32)</option>
          {Array.from({ length: 16 }, (_, i) => i + 5).map((lvl) => (
            <option key={lvl} value={lvl}>Level {lvl}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 text-xs">
        {filteredContracts.map((c) => (
          <div key={c.id} className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-1.5">
            <div className="text-[#9CA3AF] tabular-nums">
              Level {c.level} · {c.format} · Cap {(c.maxPayoutCp / 100).toFixed(2)} gp
            </div>
            <div className="font-display text-sm font-bold text-[#F3F4F6]">{c.title}</div>
            <div className="text-[#9CA3AF]">{c.venue} · Sponsor: {c.sponsorId}</div>
          </div>
        ))}
      </div>
    </section>
  );
};
