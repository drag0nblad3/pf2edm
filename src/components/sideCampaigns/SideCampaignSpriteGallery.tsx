import React, { useMemo, useState } from 'react';
import {
  SIDE_CAMPAIGN_SPRITE_SHEETS,
  getSideCampaignSheetsForCampaign,
  getSideCampaignSprites,
  useSideCampaignSprite,
  type SideCampaignSpriteCampaignId,
  type SideCampaignSpriteCell,
} from '../../data/sideCampaignSpriteAtlas';

interface SideCampaignSpriteGalleryProps {
  campaignId: SideCampaignSpriteCampaignId;
  accentClass?: string;
  heading?: string;
  subtitle?: string;
  defaultCollapsed?: boolean;
}

const StandeeTile: React.FC<{ cell: SideCampaignSpriteCell }> = ({ cell }) => {
  const src = useSideCampaignSprite(cell.id);
  return (
    <div className="rounded-lg border border-white/10 bg-[#0B0E14] p-2 flex flex-col items-center text-center gap-1.5">
      <div className="w-full h-24 rounded bg-[#141A26] border border-white/5 flex items-center justify-center overflow-hidden p-1">
        {src ? (
          <img
            src={src}
            alt={cell.name}
            referrerPolicy="no-referrer"
            className="max-h-full max-w-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
          />
        ) : (
          <span className="text-[10px] text-[#64748B]">Slicing…</span>
        )}
      </div>
      <div className="w-full">
        <p className="text-[11px] font-semibold text-[#F3F4F6] leading-tight truncate" title={cell.name}>
          {cell.name}
        </p>
        <p className="text-[10px] text-[#9CA3AF] truncate" title={cell.role}>
          {cell.role}
        </p>
      </div>
    </div>
  );
};

export const SideCampaignSpriteGallery: React.FC<SideCampaignSpriteGalleryProps> = ({
  campaignId,
  accentClass = 'text-[#D4A24C]',
  heading = 'Tactical Standee Sprite Sheets',
  subtitle = 'Sliced transparent combat tokens automatically wired into live tactical encounters.',
  defaultCollapsed = false,
}) => {
  const [expanded, setExpanded] = useState(!defaultCollapsed);
  const [viewMode, setViewMode] = useState<'standees' | 'sheets'>('standees');

  const sprites = useMemo(() => getSideCampaignSprites(campaignId), [campaignId]);
  const sheets = useMemo(() => getSideCampaignSheetsForCampaign(campaignId), [campaignId]);

  return (
    <section className="rounded-xl border border-white/10 bg-[#151A24] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={`text-xs font-medium ${accentClass}`}>
            Live Combat Token Atlas · {sprites.length} Standees ({sheets.length} Sheets)
          </p>
          <h3 className="text-sm font-display font-semibold text-[#F3F4F6]">{heading}</h3>
          <p className="text-[11px] text-[#9CA3AF]">{subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {expanded && (
            <>
              <button
                type="button"
                onClick={() => setViewMode('standees')}
                className={`px-2.5 py-1 rounded border whitespace-nowrap shrink-0 ${
                  viewMode === 'standees'
                    ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-medium'
                    : 'border-white/10 bg-[#0F131B] text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Sliced Tokens ({sprites.length})
              </button>
              <button
                type="button"
                onClick={() => setViewMode('sheets')}
                className={`px-2.5 py-1 rounded border whitespace-nowrap shrink-0 ${
                  viewMode === 'sheets'
                    ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-medium'
                    : 'border-white/10 bg-[#0F131B] text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                Raw Sheets ({sheets.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="px-2.5 py-1 rounded border border-white/15 bg-[#0F131B] text-[#CBD5E1] hover:text-white whitespace-nowrap shrink-0"
          >
            {expanded ? 'Hide Atlas' : 'Inspect Standees'}
          </button>
        </div>
      </div>

      {expanded &&
        (viewMode === 'standees' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {sprites.map((cell) => (
              <StandeeTile key={cell.id} cell={cell} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sheets.map((meta) => {
              const sheet = SIDE_CAMPAIGN_SPRITE_SHEETS[meta.id];
              return (
                <div key={meta.id} className="rounded-lg border border-white/10 bg-[#0F131B] p-3 space-y-2">
                  <div>
                    <p className="text-xs font-semibold text-[#F3F4F6]">{sheet.label}</p>
                    <p className="text-[11px] text-[#9CA3AF]">{sheet.subtitle}</p>
                  </div>
                  <div className="rounded-md overflow-hidden bg-white p-1.5 border border-white/10">
                    <img
                      src={sheet.src}
                      alt={sheet.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-auto object-contain block"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ))}
    </section>
  );
};
