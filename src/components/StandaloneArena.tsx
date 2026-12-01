import React, { useState } from 'react';
import { RotateCcw, Swords } from 'lucide-react';
import { CharacterSheet } from '../types/pf2e';
import { STANDALONE_ENCOUNTERS } from '../data/initialCampaign';
import { TacticalCombatBoard } from './TacticalCombatBoard';

interface StandaloneArenaProps {
  party: CharacterSheet[];
}

export const StandaloneArena: React.FC<StandaloneArenaProps> = ({ party }) => {
  const [selectedEncId, setSelectedEncId] = useState(STANDALONE_ENCOUNTERS[0].id);
  const [subtier, setSubtier] = useState<'none' | 'weak' | 'elite'>('none');
  const [resetKey, setResetKey] = useState(0);
  const [lastSummary, setLastSummary] = useState<string | null>(null);

  const encounter =
    STANDALONE_ENCOUNTERS.find((e) => e.id === selectedEncId) ?? STANDALONE_ENCOUNTERS[0];

  return (
    <div className="max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar pb-0.5 border-b border-white/10">
        <div className="flex items-center gap-1.5 shrink-0">
          <Swords className="w-4 h-4 text-[#D4A24C] shrink-0" />
          <h1 className="font-display text-sm sm:text-base font-bold text-[#F3F4F6] whitespace-nowrap">
            Flip-Mat Arena
          </h1>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select
            value={selectedEncId}
            onChange={(e) => {
              setSelectedEncId(e.target.value);
              setResetKey((k) => k + 1);
              setLastSummary(null);
            }}
            className="px-2 py-1 h-7 rounded bg-[#1A1F2B] border border-white/15 text-[11px] text-[#F3F4F6]"
          >
            {STANDALONE_ENCOUNTERS.map((enc) => (
              <option key={enc.id} value={enc.id}>
                {enc.title} ({enc.severity})
              </option>
            ))}
          </select>

          <select
            value={subtier}
            onChange={(e) => {
              setSubtier(e.target.value as 'none' | 'weak' | 'elite');
              setResetKey((k) => k + 1);
            }}
            className="px-2 py-1 h-7 rounded bg-[#1A1F2B] border border-white/15 text-[11px] text-[#E5B85C]"
          >
            <option value="none">Standard</option>
            <option value="weak">Weak (-1)</option>
            <option value="elite">Elite (+1)</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setResetKey((k) => k + 1);
              setLastSummary(null);
            }}
            className="inline-flex items-center gap-1 px-2 h-7 rounded bg-white/5 hover:bg-white/10 text-[11px] text-[#F3F4F6] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {party.length !== 4 ? (
        <div className="rounded-xl bg-[#1A1F2B] border border-[#E26A66]/45 p-5 text-sm text-[#E26A66]">
          Deploy exactly 4 Pathfinder agents in the Roster before entering the Flip-Mat Arena ({party.length}/4 deployed).
        </div>
      ) : (
        <>
          {lastSummary && (
            <div className="rounded-lg bg-[#62C38E]/15 border border-[#62C38E]/40 px-3 py-1.5 text-xs text-[#62C38E]">
              {lastSummary}
            </div>
          )}
          <TacticalCombatBoard
            key={`${encounter.id}-${subtier}-${resetKey}`}
            encounter={encounter}
            party={party}
            worldFlags={[]}
            subtierTemplate={subtier}
            onComplete={(payload) => setLastSummary(payload.summary)}
          />
        </>
      )}
    </div>
  );
};
