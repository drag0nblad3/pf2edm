import React from 'react';

export type BlankArtworkVariant =
  | 'banner'
  | 'map-plate'
  | 'arena-blueprint'
  | 'card'
  | 'portrait'
  | 'emblem';

interface BlankArtworkFrameProps {
  title: string;
  slotType: string;
  aspectLabel?: string;
  note?: string;
  variant?: BlankArtworkVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<BlankArtworkVariant, string> = {
  banner: 'min-h-[132px] w-full px-6 py-5',
  'map-plate': 'min-h-[168px] w-full px-6 py-5',
  'arena-blueprint': 'min-h-[152px] w-full px-5 py-4',
  card: 'min-h-[104px] w-full px-4 py-3',
  portrait: 'h-24 w-20 shrink-0 p-2',
  emblem: 'h-16 w-16 shrink-0 p-1.5',
};

/**
 * Clean architectural wireframe placeholder for unillustrated side-campaign slots.
 * Uses hairline borders, corner drafting ticks, and typographic hierarchy with no image dependencies.
 */
export const BlankArtworkFrame: React.FC<BlankArtworkFrameProps> = ({
  title,
  slotType,
  aspectLabel,
  note,
  variant = 'card',
  className = '',
}) => {
  const isCompact = variant === 'portrait' || variant === 'emblem';

  return (
    <div
      role="img"
      aria-label={`${title} (${slotType})`}
      className={`relative rounded-lg border border-dashed border-white/20 bg-[#121620] flex flex-col items-center justify-center text-center select-none ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {/* Subtle architectural corner marks */}
      <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#D4A24C]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 border-t border-r border-[#D4A24C]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-[#D4A24C]/45" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 border-b border-r border-[#D4A24C]/45" />

      <span className="text-[11px] font-medium text-[#9CA3AF] leading-tight">
        {isCompact ? slotType : aspectLabel ? `${slotType} · ${aspectLabel}` : slotType}
      </span>
      <span
        className={`font-display font-semibold text-[#F3F4F6] text-balance leading-snug ${
          isCompact
            ? 'text-[10px] mt-1 line-clamp-2'
            : variant === 'banner' || variant === 'map-plate'
              ? 'text-base md:text-lg mt-1.5'
              : 'text-sm mt-1'
        }`}
      >
        {title}
      </span>
      {!isCompact && note && (
        <span className="text-xs text-[#9CA3AF] mt-1 max-w-md leading-relaxed">
          {note}
        </span>
      )}
    </div>
  );
};
