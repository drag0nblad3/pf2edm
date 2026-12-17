import React, { useState } from 'react';
import type { SideCampaignBattleMapEntry } from '../../data/sideCampaignBattleMaps';
import {
  SIDE_CAMPAIGN_BANNER_META,
  SIDE_CAMPAIGN_BANNER_SRCS,
  useFrontierBuildingIcon,
  useFrontierEpiloguePlate,
  useFrontierFactionEmblem,
  useFrontierSpecialistPortrait,
  useFrontierThreatPlate,
  useTournamentCoachPortrait,
  useTournamentSponsorEmblem,
  useTournamentTeamEmblem,
  useTournamentTrophyIcon,
  useWorldBeneathCrossPuzzlePlate,
  useWorldBeneathEndingPlate,
  useWorldBeneathFactionEmblem,
  useWorldBeneathNpcPortrait,
  useWorldBeneathRelicIcon,
  type SideCampaignId,
} from '../../data/sideCampaignArtAtlas';
import { useBattleMapImageSrc } from '../../data/sideCampaignExpansionArtAtlas';
import { BlankArtworkFrame } from './BlankArtworkFrame';

interface CampaignHeroBannerProps {
  campaignId: SideCampaignId;
  eyebrow: string;
}

export const CampaignHeroBanner: React.FC<CampaignHeroBannerProps> = ({ campaignId, eyebrow }) => {
  const src = SIDE_CAMPAIGN_BANNER_SRCS[campaignId];
  const meta = SIDE_CAMPAIGN_BANNER_META[campaignId];

  return (
    <div className="relative rounded-xl overflow-hidden border border-[#D4A24C]/30 bg-[#0B0E14] aspect-[21/9] min-h-[168px] max-h-[290px] w-full">
      <img
        src={src}
        alt={meta.title}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/92 via-[#0B0E14]/35 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 md:p-5 flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-0.5 max-w-3xl">
          <p className="text-[11px] font-medium tracking-wider uppercase text-[#E5B85C]">{eyebrow}</p>
          <h2 className="text-lg md:text-xl font-display font-semibold text-[#F3F4F6] drop-shadow">
            {meta.title}
          </h2>
          <p className="text-xs text-[#CBD5E1] leading-relaxed">{meta.subtitle}</p>
        </div>
      </div>
    </div>
  );
};

interface BiomePlateCardProps {
  src?: string;
  slotType: string;
  title: string;
  caption?: string;
}

export const BiomePlateCard: React.FC<BiomePlateCardProps> = ({ src, slotType, title, caption }) => {
  if (!src) {
    return (
      <BlankArtworkFrame
        variant="card"
        slotType={slotType}
        aspectLabel="16:9 · Loading"
        title={title}
        note={caption}
      />
    );
  }

  return (
    <figure className="rounded-lg overflow-hidden border border-[#D4A24C]/25 bg-[#0B0E14]">
      <div className="relative aspect-[16/10] w-full overflow-hidden">
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/40 to-transparent px-3 py-2">
          <p className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-medium">{slotType}</p>
          <p className="text-xs font-semibold text-[#F3F4F6] truncate">{title}</p>
        </div>
      </div>
    </figure>
  );
};

interface TournamentCrestBadgeProps {
  teamIdOrName: string;
  size?: 'sm' | 'md' | 'lg';
}

export const TournamentCrestBadge: React.FC<TournamentCrestBadgeProps> = ({ teamIdOrName, size = 'md' }) => {
  const emblemSrc = useTournamentTeamEmblem(teamIdOrName);
  const dimClass =
    size === 'lg' ? 'w-20 h-20 p-1.5' : size === 'md' ? 'w-12 h-12 p-1' : 'w-7 h-7 p-0.5';

  if (!emblemSrc) {
    return (
      <div
        className={`${dimClass} shrink-0 rounded-lg border border-[#D4A24C]/40 bg-[#D4A24C]/12 flex items-center justify-center text-[#E5B85C] font-display font-bold`}
        aria-label={`${teamIdOrName} crest`}
      >
        <svg viewBox="0 0 32 32" className="w-4/5 h-4/5" fill="none" aria-hidden="true">
          <path
            d="M16 3L26 7V15.5C26 21.8 21.7 26.9 16 29C10.3 26.9 6 21.8 6 15.5V7L16 3Z"
            stroke="#E5B85C"
            strokeWidth="2"
            fill="rgba(229,184,92,0.18)"
          />
          <path d="M16 9L18.2 13.6L23 14.3L19.5 17.6L20.4 22.4L16 20L11.6 22.4L12.5 17.6L9 14.3L13.8 13.6L16 9Z" fill="#E5B85C" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`${dimClass} shrink-0 rounded-lg border border-[#D4A24C]/30 bg-gradient-to-b from-[#1D2433] to-[#0B0E14] flex items-center justify-center overflow-hidden`}
    >
      <img
        src={emblemSrc}
        alt={`${teamIdOrName} heraldic crest`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
      />
    </div>
  );
};

interface FrontierBuildingTileProps {
  familyId: string;
  label: string;
  produces: string;
  tier: number;
  onClick: () => void;
}

export const FrontierBuildingTile: React.FC<FrontierBuildingTileProps> = ({
  familyId,
  label,
  produces,
  tier,
  onClick,
}) => {
  const iconSrc = useFrontierBuildingIcon(familyId);
  const borderClass =
    tier === 0
      ? 'border-white/10 bg-[#0F131B]'
      : tier === 1
        ? 'border-[#D4A24C]/70 bg-[#D4A24C]/10'
        : 'border-[#52C28E]/70 bg-[#52C28E]/10';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-lg border p-2.5 flex items-center gap-2.5 transition-colors hover:border-[#D4A24C] ${borderClass}`}
    >
      <div className="w-12 h-12 shrink-0 rounded-md bg-[#161C27] border border-white/10 p-1 flex items-center justify-center overflow-hidden">
        {iconSrc ? (
          <img
            src={iconSrc}
            alt={label}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-contain transition-opacity ${tier === 0 ? 'opacity-45 grayscale' : 'opacity-100'}`}
          />
        ) : (
          <span className="text-[10px] text-[#64748B]">Plot</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-1">
          <span className="text-xs font-semibold text-[#F3F4F6] truncate">{label}</span>
          <span className={`text-[10px] font-medium shrink-0 ${tier === 2 ? 'text-[#52C28E]' : tier === 1 ? 'text-[#D4A24C]' : 'text-[#64748B]'}`}>
            {tier === 0 ? 'Unbuilt' : `T${tier}`}
          </span>
        </div>
        <p className="text-[10px] text-[#9CA3AF] truncate mt-0.5">{produces}</p>
      </div>
    </button>
  );
};

export const WorldBeneathRelicBadge: React.FC<{ relicId: string; label: string }> = ({ relicId, label }) => {
  const iconSrc = useWorldBeneathRelicIcon(relicId);
  if (!iconSrc) return null;
  return (
    <img
      src={iconSrc}
      alt={label}
      referrerPolicy="no-referrer"
      className="w-5 h-5 object-contain shrink-0 inline-block drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]"
    />
  );
};

interface WorldBeneathEndingCardProps {
  endingId: string;
  title: string;
  litCount: number;
  totalSecrets: number;
  insight: string;
}

export const WorldBeneathEndingCard: React.FC<WorldBeneathEndingCardProps> = ({
  endingId,
  title,
  litCount,
  totalSecrets,
  insight,
}) => {
  const plateSrc = useWorldBeneathEndingPlate(endingId);
  const illuminated = litCount > 0;

  return (
    <div
      className={`rounded-lg border overflow-hidden flex flex-col ${
        illuminated ? 'bg-[#52C28E]/10 border-[#52C28E]/60' : 'bg-[#0F131B] border-white/10'
      }`}
    >
      {plateSrc && (
        <div className="relative aspect-[3/2] w-full overflow-hidden bg-[#0B0E14]">
          <img
            src={plateSrc}
            alt={title}
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover transition-all ${illuminated ? 'opacity-100' : 'opacity-45 grayscale-[40%]'}`}
          />
        </div>
      )}
      <div className="p-2.5 space-y-1 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-[#F3F4F6]">{title}</span>
          <span className="text-[11px] text-[#9CA3AF] tabular-nums">
            {litCount}/{totalSecrets}
          </span>
        </div>
        <p className="text-[11px] text-[#CBD5E1] leading-relaxed">{insight}</p>
      </div>
    </div>
  );
};

export const FrontierSpecialistPortrait: React.FC<{ specialistId: string; name: string }> = ({
  specialistId,
  name,
}) => {
  const src = useFrontierSpecialistPortrait(specialistId);
  if (!src) {
    return <BlankArtworkFrame variant="portrait" slotType="Portrait" title={name} />;
  }
  return (
    <div className="w-16 h-20 shrink-0 rounded-lg border border-[#D4A24C]/30 bg-[#0B0E14] overflow-hidden">
      <img
        src={src}
        alt={`${name} portrait`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
};

export const FrontierFactionCrest: React.FC<{ factionId: string; name: string }> = ({ factionId, name }) => {
  const src = useFrontierFactionEmblem(factionId);
  return (
    <div className="w-11 h-11 shrink-0 rounded-lg border border-[#D4A24C]/25 bg-gradient-to-b from-[#1D2433] to-[#0B0E14] p-1 flex items-center justify-center overflow-hidden">
      {src ? (
        <img
          src={src}
          alt={`${name} crest`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.65)]"
        />
      ) : (
        <span className="text-[10px] font-display font-semibold text-[#D4A24C]">{name.slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
};

export const TournamentSponsorCrest: React.FC<{
  sponsorId: string;
  name: string;
  size?: 'sm' | 'md';
}> = ({ sponsorId, name, size = 'md' }) => {
  const src = useTournamentSponsorEmblem(sponsorId);
  const dimClass = size === 'sm' ? 'w-7 h-7 p-0.5' : 'w-10 h-10 p-1';
  return (
    <div
      className={`${dimClass} shrink-0 rounded-lg border border-[#D4A24C]/30 bg-gradient-to-b from-[#1D2433] to-[#0B0E14] flex items-center justify-center overflow-hidden`}
      title={name}
    >
      {src ? (
        <img
          src={src}
          alt={`${name} sponsor emblem`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.65)]"
        />
      ) : (
        <span className="text-[9px] font-display font-semibold text-[#D4A24C]">{name.slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
};

export const FrontierThreatPortrait: React.FC<{ threatId: string; name: string }> = ({ threatId, name }) => {
  const src = useFrontierThreatPlate(threatId);
  return (
    <div className="w-16 h-12 shrink-0 rounded-md border border-[#EF4444]/35 bg-[#0B0E14] overflow-hidden">
      {src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#64748B]">Threat</div>
      )}
    </div>
  );
};

export const FrontierEpilogueCard: React.FC<{
  epilogueId: string;
  policyLabel: string;
  title: string;
  headline: string;
  legacy: string;
}> = ({ epilogueId, policyLabel, title, headline, legacy }) => {
  const src = useFrontierEpiloguePlate(epilogueId);
  return (
    <article className="rounded-lg border border-white/10 bg-[#0F131B] overflow-hidden flex flex-col">
      {src && (
        <div className="aspect-[4/3] w-full overflow-hidden bg-[#0B0E14]">
          <img
            src={src}
            alt={title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
        </div>
      )}
      <div className="p-3.5 space-y-1.5 flex-1">
        <p className="text-[10px] uppercase tracking-wider text-[#D4A24C] font-medium">{policyLabel}</p>
        <h4 className="text-sm font-display font-semibold text-[#F3F4F6]">{title}</h4>
        <p className="text-xs text-[#CBD5E1] leading-relaxed">{headline}</p>
        <p className="text-[11px] text-[#9CA3AF] leading-snug pt-1 border-t border-white/10">{legacy}</p>
      </div>
    </article>
  );
};

export const TournamentTrophyBadge: React.FC<{
  accoladeId: string;
  title: string;
  earned: boolean;
}> = ({ accoladeId, title, earned }) => {
  const src = useTournamentTrophyIcon(accoladeId);
  return (
    <div
      className={`w-12 h-12 shrink-0 rounded-lg border p-1 flex items-center justify-center overflow-hidden ${
        earned
          ? 'border-[#D4A24C]/60 bg-gradient-to-b from-[#2A2315] to-[#0B0E14]'
          : 'border-white/10 bg-[#0B0E14]'
      }`}
    >
      {src ? (
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-contain transition-all drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
            earned ? 'opacity-100' : 'opacity-40 grayscale'
          }`}
        />
      ) : (
        <span className="text-[9px] text-[#64748B]">Cup</span>
      )}
    </div>
  );
};

export const WorldBeneathFactionCrest: React.FC<{ factionId: string; name: string }> = ({ factionId, name }) => {
  const src = useWorldBeneathFactionEmblem(factionId);
  return (
    <div className="w-11 h-11 shrink-0 rounded-lg border border-[#D4A24C]/25 bg-gradient-to-b from-[#1D2433] to-[#0B0E14] p-1 flex items-center justify-center overflow-hidden">
      {src ? (
        <img
          src={src}
          alt={`${name} emblem`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.65)]"
        />
      ) : (
        <span className="text-[10px] font-display font-semibold text-[#D4A24C]">{name.slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );
};

export const WorldBeneathNpcPortrait: React.FC<{ npcId: string; name: string }> = ({ npcId, name }) => {
  const src = useWorldBeneathNpcPortrait(npcId);
  if (!src) {
    return <BlankArtworkFrame variant="portrait" slotType="Portrait" title={name} />;
  }
  return (
    <div className="w-14 h-14 shrink-0 rounded-lg border border-[#D4A24C]/30 bg-[#0B0E14] overflow-hidden">
      <img
        src={src}
        alt={`${name} portrait`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
};

export const TournamentCoachPortrait: React.FC<{ coachId: string; name: string }> = ({ coachId, name }) => {
  const src = useTournamentCoachPortrait(coachId);
  return (
    <div className="w-14 h-14 shrink-0 rounded-lg border border-[#D4A24C]/35 bg-[#0B0E14] overflow-hidden flex items-center justify-center">
      {src ? (
        <img
          src={src}
          alt={`${name} portrait`}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <span className="text-[10px] font-display font-semibold text-[#D4A24C]">
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
};

export const WorldBeneathCrossPuzzlePlate: React.FC<{
  puzzleId: string;
  title: string;
  solved?: boolean;
}> = ({ puzzleId, title, solved = false }) => {
  const src = useWorldBeneathCrossPuzzlePlate(puzzleId);
  if (!src) return null;
  return (
    <div
      className={`relative aspect-[3/2] w-full sm:w-52 shrink-0 rounded-lg overflow-hidden border bg-[#0B0E14] ${
        solved ? 'border-[#52C28E]/60' : 'border-[#D4A24C]/35'
      }`}
    >
      <img
        src={src}
        alt={`${title} mechanism schematic`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/35 to-transparent px-2.5 py-1.5">
        <p className="text-[10px] font-medium text-[#E5B85C] truncate">{title}</p>
      </div>
    </div>
  );
};

export const TopDownBattleMapCard: React.FC<{
  map: SideCampaignBattleMapEntry;
  compact?: boolean;
}> = ({ map, compact = false }) => {
  const [showGrid, setShowGrid] = useState(true);
  const resolvedSrc = useBattleMapImageSrc(map);
  const cellPx = 20;
  const vbWidth = map.gridCols * cellPx;
  const vbHeight = map.gridRows * cellPx;

  return (
    <div className="rounded-xl border border-[#D4A24C]/30 bg-[#0B0E14]/95 p-3 space-y-2.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.16em] text-[#D4A24C] font-medium">
            Top-Down Playable Battle Map · {map.gridCols}×{map.gridRows} ({map.scaleFeet}-ft Squares)
          </div>
          <div className="text-sm font-display font-semibold text-[#F8FAFC] leading-tight mt-0.5">
            {map.title}
          </div>
          <p className="text-[11px] text-[#94A3B8] mt-0.5">{map.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowGrid((prev) => !prev)}
          className={`shrink-0 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
            showGrid
              ? 'border-[#D4A24C]/60 bg-[#D4A24C]/15 text-[#F5D38E]'
              : 'border-[#334155] bg-[#111622] text-[#94A3B8] hover:text-[#E2E8F0]'
          }`}
        >
          5-ft Grid: {showGrid ? 'On' : 'Off'}
        </button>
      </div>

      <div
        className={`relative mx-auto w-full aspect-[3/4] rounded-lg overflow-hidden border border-[#334155] bg-[#070A10] ${
          compact ? 'max-w-md' : 'max-w-lg'
        }`}
      >
        {resolvedSrc ? (
          <img
            src={resolvedSrc}
            alt={map.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover block"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs text-[#64748B]">
            Loading tactical battle map…
          </div>
        )}
        {showGrid && (
          <svg
            viewBox={`0 0 ${vbWidth} ${vbHeight}`}
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            {Array.from({ length: map.gridCols - 1 }, (_, i) => {
              const x = (i + 1) * cellPx;
              return (
                <line
                  key={`v-${i}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={vbHeight}
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth={0.8}
                />
              );
            })}
            {Array.from({ length: map.gridRows - 1 }, (_, i) => {
              const y = (i + 1) * cellPx;
              return (
                <line
                  key={`h-${i}`}
                  x1={0}
                  y1={y}
                  x2={vbWidth}
                  y2={y}
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth={0.8}
                />
              );
            })}
          </svg>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {map.features.map((feat) => (
          <span
            key={feat}
            className="px-2 py-0.5 rounded bg-[#141A26] border border-[#242D3F] text-[10px] text-[#CBD5E1]"
          >
            {feat}
          </span>
        ))}
      </div>
    </div>
  );
};
