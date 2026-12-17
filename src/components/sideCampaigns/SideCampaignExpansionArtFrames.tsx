import React from 'react';
import {
  useTournamentDrillIcon,
  useTournamentOutfitterIcon,
  useTournamentPressIcon,
  useTournamentStoryActPlate,
  useWorldBeneathLeaderOrBossPortrait,
} from '../../data/sideCampaignExpansionArtAtlas';

export const WorldBeneathLeaderBossPortrait: React.FC<{
  entityId: string;
  name: string;
  size?: 'sm' | 'md';
}> = ({ entityId, name, size = 'md' }) => {
  const src = useWorldBeneathLeaderOrBossPortrait(entityId);
  const dimClass = size === 'sm' ? 'w-11 h-11' : 'w-14 h-14';
  if (!src) return null;
  return (
    <div
      className={`${dimClass} shrink-0 rounded-lg border border-[#D4A24C]/35 bg-[#0B0E14] overflow-hidden`}
    >
      <img
        src={src}
        alt={`${name} portrait`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
};

export const TournamentStoryActPlate: React.FC<{
  actNumber: number;
  chapterTitle: string;
}> = ({ actNumber, chapterTitle }) => {
  const src = useTournamentStoryActPlate(actNumber);
  if (!src) return null;
  return (
    <div className="relative aspect-[3/2] w-full sm:w-56 shrink-0 rounded-lg overflow-hidden border border-[#D4A24C]/35 bg-[#0B0E14]">
      <img
        src={src}
        alt={chapterTitle}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-center"
      />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/35 to-transparent px-2.5 py-1.5">
        <p className="text-[10px] font-medium text-[#E5B85C] truncate">Act {actNumber} · Gilded Ledger</p>
      </div>
    </div>
  );
};

export const TournamentDrillIcon: React.FC<{ drillId: string; title: string }> = ({ drillId, title }) => {
  const src = useTournamentDrillIcon(drillId);
  return (
    <div className="w-11 h-11 shrink-0 rounded-lg border border-[#52C28E]/30 bg-[#0B0E14] overflow-hidden flex items-center justify-center">
      {src ? (
        <img
          src={src}
          alt={title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <span className="text-[9px] font-display font-semibold text-[#52C28E]">DR</span>
      )}
    </div>
  );
};

export const TournamentPressIcon: React.FC<{ stanceId: string; label: string }> = ({ stanceId, label }) => {
  const src = useTournamentPressIcon(stanceId);
  return (
    <div className="w-10 h-10 shrink-0 rounded-md border border-[#D4A24C]/30 bg-[#0B0E14] overflow-hidden flex items-center justify-center">
      {src ? (
        <img
          src={src}
          alt={label}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
      ) : (
        <span className="text-[9px] font-display font-semibold text-[#D4A24C]">PR</span>
      )}
    </div>
  );
};

export const TournamentOutfitterItemIcon: React.FC<{ itemId: string; name: string }> = ({
  itemId,
  name,
}) => {
  const src = useTournamentOutfitterIcon(itemId);
  return (
    <div className="w-12 h-12 shrink-0 rounded-lg border border-[#D4A24C]/25 bg-gradient-to-b from-[#1D2433] to-[#0B0E14] p-1 flex items-center justify-center overflow-hidden">
      {src ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain drop-shadow-[0_2px_5px_rgba(0,0,0,0.65)]"
        />
      ) : (
        <span className="text-[9px] font-display font-semibold text-[#D4A24C]">
          {name.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
};
