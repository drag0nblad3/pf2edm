import React from 'react';
import type { DailyResources } from '../types/pf2e';
import { isLeshyFruit } from '../lib/ancestryDailyFruit';

/** Today's daily items (herbal items, poisons, temporary talismans, snares) with a "use one" control. */
export const ArchetypeItemCounters: React.FC<{
  daily: DailyResources | undefined;
  onUse?: (key: string, label: string) => void;
  compact?: boolean;
}> = ({ daily, onUse, compact = false }) => {
  const items = daily?.archetypeItems ?? [];
  if (!items.length) return null;
  if (compact) {
    return (
      <>
        {items.map((i) => (
          <div key={i.key} className="text-[10px] text-[#9CA3AF]">
            {i.label}: {i.current}/{i.max}
          </div>
        ))}
      </>
    );
  }
  return (
    <>
      {items.map((i) => (
        <div key={i.key} className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#11141B] border border-[#62C38E]/30 text-xs">
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-[#F3F4F6]">
              {i.label} <span className="font-mono text-[#62C38E]">{i.current}/{i.max}</span>
            </div>
            <div className="text-[10px] text-[#9CA3AF]">{i.source}: {i.note}</div>
          </div>
          {onUse && !isLeshyFruit(i.key) && (
            <button
              type="button"
              disabled={i.current <= 0}
              onClick={() => onUse(i.key, i.label)}
              className="px-2.5 py-1.5 min-h-[34px] rounded text-[11px] font-semibold bg-[#62C38E]/20 text-[#62C38E] hover:bg-[#62C38E] hover:text-[#11141B] disabled:opacity-35 cursor-pointer"
            >
              Use one
            </button>
          )}
        </div>
      ))}
    </>
  );
};
