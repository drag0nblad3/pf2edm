import React from 'react';

interface SideCampaignPlaceholderProps {
  title: string;
  subtitle?: string;
  aspect?: 'banner' | 'card' | 'portrait';
  slotLabel?: string;
}

const ASPECT_CLASSES: Record<NonNullable<SideCampaignPlaceholderProps['aspect']>, string> = {
  banner: 'min-h-[120px] md:min-h-[144px] w-full',
  card: 'min-h-[96px] w-full',
  portrait: 'h-20 w-20 shrink-0',
};

export const SideCampaignPlaceholder: React.FC<SideCampaignPlaceholderProps> = ({
  title,
  subtitle,
  aspect = 'banner',
  slotLabel = 'Artwork Placeholder',
}) => {
  const isPortrait = aspect === 'portrait';

  return (
    <div
      role="img"
      aria-label={`${title} (${slotLabel})`}
      className={`${ASPECT_CLASSES[aspect]} rounded-lg border border-dashed border-white/15 bg-[#141923] flex flex-col items-center justify-center text-center ${
        isPortrait ? 'p-2' : 'px-5 py-4'
      }`}
    >
      <span className="text-[11px] font-medium text-[#9CA3AF] tracking-wide">
        {isPortrait ? 'Portrait' : slotLabel}
      </span>
      <span
        className={`font-display font-bold text-[#E5B85C] leading-snug text-balance ${
          isPortrait ? 'text-[11px] mt-0.5 line-clamp-2' : aspect === 'banner' ? 'text-lg md:text-xl mt-1' : 'text-sm mt-1'
        }`}
      >
        {title}
      </span>
      {!isPortrait && subtitle && (
        <span className="text-xs text-[#9CA3AF] mt-1 max-w-xl leading-relaxed">
          {subtitle}
        </span>
      )}
    </div>
  );
};
