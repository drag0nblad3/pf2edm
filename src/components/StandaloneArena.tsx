import {detectMagicExplorationRank} from '../lib/rules/exploration/utilitySpellAccess';
import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { CharacterSheet, ExplorationActivity } from '../types/pf2e';
import { STANDALONE_ENCOUNTERS } from '../data/initialCampaign';
import { TacticalCombatBoard } from './TacticalCombatBoard';
import { exploringParty } from '../lib/rules/exploration/standingEffects';
import { DmModeRow, PlayBar, PlayMenuRow } from './PlayBar';

interface StandaloneArenaProps {
  party: CharacterSheet[];
  onExit: () => void;
}

const ARENA_EXPLORATION_ACTIVITIES: ExplorationActivity[] = [
  'Scout',
  'Avoid Notice',
  'Defend',
  'Investigate',
  'Search',
  'Detect Magic',
  'Repeat a Spell',
  'Follow the Expert',
];

const ARENA_SELECT = 'w-full min-w-0 min-h-[44px] px-3 rounded-lg bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]';

export const StandaloneArena: React.FC<StandaloneArenaProps> = ({ party, onExit }) => {
  const [selectedEncId, setSelectedEncId] = useState(STANDALONE_ENCOUNTERS[0].id);
  const [subtier, setSubtier] = useState<'none' | 'weak' | 'elite'>('none');
  const [resetKey, setResetKey] = useState(0);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [activityOverrides, setActivityOverrides] = useState<Record<string, ExplorationActivity>>({});

  const restart = () => {
    setResetKey((k) => k + 1);
    setLastSummary(null);
  };

  const encounter =
    STANDALONE_ENCOUNTERS.find((e) => e.id === selectedEncId) ?? STANDALONE_ENCOUNTERS[0];

  const effectiveParty = useMemo(
    () =>
      exploringParty(party).map((pc) => ({
        ...pc,
        explorationActivity: activityOverrides[pc.id] ?? pc.explorationActivity,
      })),
    [party, activityOverrides]
  );

  return (
    <>
    <PlayBar
      onBack={onExit}
      backLabel="Lodge"
      title={encounter.title}
      subtitle={`Flip-Mat Arena · ${encounter.severity}${subtier === 'none' ? '' : subtier === 'weak' ? ' · Weak' : ' · Elite'}`}
      menuTitle="Arena setup"
      menu={(close) => (<>
        <p className="text-xs text-[#9CA3AF]">Changing anything here starts the bout again.</p>
        <label className="block space-y-1 text-xs text-[#9CA3AF]">
          <span>Encounter</span>
          <select
            value={selectedEncId}
            onChange={(e) => {
              setSelectedEncId(e.target.value);
              restart();
            }}
            className={ARENA_SELECT}
          >
            {STANDALONE_ENCOUNTERS.map((enc) => (
              <option key={enc.id} value={enc.id}>
                {enc.title} ({enc.severity})
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1 text-xs text-[#9CA3AF]">
          <span>Creatures</span>
          <select
            value={subtier}
            onChange={(e) => {
              setSubtier(e.target.value as 'none' | 'weak' | 'elite');
              restart();
            }}
            className={ARENA_SELECT}
          >
            <option value="none">Standard</option>
            <option value="weak">Weak (-1)</option>
            <option value="elite">Elite (+1)</option>
          </select>
        </label>
        {party.length === 4 && (
          <div className="space-y-1.5">
            <p className="text-xs text-[#9CA3AF]">Exploration before the fight</p>
            {effectiveParty.map((pc) => (
              <label key={pc.id} className="flex items-center gap-2 text-sm">
                <span className="w-24 shrink-0 font-semibold text-[#F3F4F6] truncate">{pc.name}</span>
                <select
                  value={pc.explorationActivity}
                  onChange={(e) => {
                    const nextAct = e.target.value as ExplorationActivity;
                    setActivityOverrides((prev) => ({ ...prev, [pc.id]: nextAct }));
                    restart();
                  }}
                  className={ARENA_SELECT}
                >
                  {ARENA_EXPLORATION_ACTIVITIES.map((act) => (
                    <option key={act} value={act} disabled={act==='Detect Magic'&&!detectMagicExplorationRank(pc)}>
                      {act}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <DmModeRow/>
        <PlayMenuRow icon={<RotateCcw className="w-4 h-4" />} label="Start this bout again" onClick={() => { close(); restart(); }} />
      </>)}
    />
    <div className="max-w-[1440px] mx-auto px-1.5 sm:px-4 py-1 pb-1.5 space-y-1.5">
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
            party={effectiveParty}
            worldFlags={[]}
            // An arena bout is its own timeline, so timed effects such as Bless can run.
            encounterStartSeconds={0}
            subtierTemplate={subtier}
            onComplete={(payload) => setLastSummary(payload.summary)}
          />
        </>
      )}
    </div>
    </>
  );
};
