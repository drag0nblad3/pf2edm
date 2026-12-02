import React from 'react';
import { Feather } from 'lucide-react';
import { StoryChoiceRecord } from '../types/pf2e';
import { DmOnly } from '../lib/dmMode';
import { choiceFlag } from '../lib/storyChoices';

/**
 * Player-facing list of role-play decisions. The flag key and the GM payoff
 * note for each choice only show in DM Mode, dimmed.
 */
export const ChoiceChronicle: React.FC<{
  records: StoryChoiceRecord[];
  emptyText?: string;
  showSession?: boolean;
}> = ({ records, emptyText = 'No role-play choices recorded yet.', showSession = false }) => {
  if (records.length === 0) {
    return <p className="text-xs text-[#9CA3AF]">{emptyText}</p>;
  }
  return (
    <ul className="space-y-1.5">
      {records.map((r) => (
        <li key={r.id} className="rounded-lg bg-[#11141B] border border-white/10 px-2.5 py-2 space-y-1">
          <div className="flex items-start gap-1.5 text-xs md:text-sm text-[#F3F4F6]">
            <Feather className="w-3.5 h-3.5 text-[#62C38E] shrink-0 mt-0.5" />
            <span>{r.summary}</span>
          </div>
          <div className="text-[11px] text-[#9CA3AF] pl-5">
            {showSession ? `Session ${r.sessionNumber} · ` : ''}
            {r.sceneTitle}
            {r.characterName ? ` · ${r.scope === 'character' ? '' : 'voiced by '}${r.characterName}` : ''}
            {r.traits.length > 0 ? ` · ${r.traits.join(', ')}` : ''}
          </div>
          <DmOnly className="ml-5">
            <span className="font-mono">{choiceFlag(r.choiceId, r.value)}</span>
            {r.dmHook ? ` · ${r.dmHook}` : ''}
          </DmOnly>
        </li>
      ))}
    </ul>
  );
};
