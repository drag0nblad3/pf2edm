import React, { useMemo, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import type { CompanionProfile } from '../types/pf2e';
import {
  COMPANION_SHEET_METADATA,
  COMPANION_SHEET_ORDER,
  COMPANION_SPRITE_LIST,
  COMPANION_SPRITES,
  companionSpriteUri,
  parseCompanionSpriteUri,
  resolveCompanionSpriteId,
  useCompanionSprite,
  type CompanionSheetId,
  type CompanionSpriteCell,
  type CompanionSpriteId,
} from '../data/companionSpriteAtlas';

function defaultSheetForCompanion(comp: CompanionProfile): CompanionSheetId {
  const currentId = parseCompanionSpriteUri(comp.portraitUrl);
  if (currentId) return COMPANION_SPRITES[currentId].sheetId;
  if (comp.constructPrototype) return 'inventor_constructs';
  if (comp.kind === 'eidolon') return 'summoner_eidolons';
  if (comp.kind === 'familiar') return 'familiars_specific';
  if (comp.size === 'Large' || comp.isMount) return 'companions_large_mounts';
  return 'companions_small_medium';
}

const SpriteCellButton: React.FC<{
  cell: CompanionSpriteCell;
  selected: boolean;
  isAutoMatch: boolean;
  onPick: (id: CompanionSpriteId) => void;
}> = ({ cell, selected, isAutoMatch, onPick }) => {
  const src = useCompanionSprite(cell.id as CompanionSpriteId);
  return (
    <button
      type="button"
      onClick={() => onPick(cell.id as CompanionSpriteId)}
      title={`${cell.label} (${cell.size})`}
      className={`group relative flex flex-col items-center justify-between gap-1 rounded-md border p-1.5 text-center transition cursor-pointer ${
        selected
          ? 'border-[#D4A24C] bg-[#D4A24C]/15 ring-1 ring-[#D4A24C]/60'
          : 'border-white/10 bg-[#141824] hover:border-white/25 hover:bg-[#1A2030]'
      }`}
    >
      <div className="relative w-14 h-14 flex items-center justify-center overflow-hidden rounded bg-[#0E1118]/80">
        {src ? (
          <img
            src={src}
            alt={cell.label}
            draggable={false}
            className="w-full h-full object-contain p-0.5"
          />
        ) : (
          <span className="text-[10px] text-[#6B7280]">...</span>
        )}
        {isAutoMatch && (
          <span className="absolute top-0.5 right-0.5 rounded bg-[#D4A24C]/90 px-1 text-[8px] font-bold uppercase text-[#11141B]">
            Auto
          </span>
        )}
      </div>
      <span className="w-full truncate text-[10px] leading-tight text-[#D1D5DB] group-hover:text-[#F3F4F6]">
        {cell.label}
      </span>
    </button>
  );
};

export interface CompanionSpritePickerProps {
  companion: CompanionProfile;
  onSelect: (portraitUrl: string) => void;
  onAutoMatch?: () => void;
  onClose: () => void;
}

export const CompanionSpritePicker: React.FC<CompanionSpritePickerProps> = ({
  companion,
  onSelect,
  onAutoMatch,
  onClose,
}) => {
  const [activeSheet, setActiveSheet] = useState<CompanionSheetId>(() => defaultSheetForCompanion(companion));
  const selectedId = parseCompanionSpriteUri(companion.portraitUrl);
  const autoMatchId = useMemo(() => resolveCompanionSpriteId(companion), [companion]);
  const cells = useMemo(
    () => COMPANION_SPRITE_LIST.filter((cell) => cell.sheetId === activeSheet),
    [activeSheet]
  );

  return (
    <div className="mt-2 rounded-lg border border-[#D4A24C]/35 bg-[#0D1017] p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[#E5B85C]">
          Companion Sprite Gallery · {COMPANION_SHEET_METADATA[activeSheet].label}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if(onAutoMatch)onAutoMatch();else onSelect(companionSpriteUri(autoMatchId));
              setActiveSheet(COMPANION_SPRITES[autoMatchId].sheetId);
            }}
            className="inline-flex items-center gap-1 rounded bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px] text-[#D1D5DB] cursor-pointer"
            title="Reset to automatic sprite match for this companion"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Auto-Match</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
            title="Close sprite picker"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {COMPANION_SHEET_ORDER.map((sheetId) => {
          const meta = COMPANION_SHEET_METADATA[sheetId];
          const active = sheetId === activeSheet;
          return (
            <button
              key={sheetId}
              type="button"
              onClick={() => setActiveSheet(sheetId)}
              className={`px-2 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                active
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'bg-[#171C28] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#1F2636]'
              }`}
            >
              {meta.shortLabel}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {cells.map((cell) => (
          <SpriteCellButton
            key={cell.id}
            cell={cell}
            selected={selectedId === cell.id}
            isAutoMatch={autoMatchId === cell.id}
            onPick={(id) => onSelect(companionSpriteUri(id))}
          />
        ))}
      </div>
    </div>
  );
};
