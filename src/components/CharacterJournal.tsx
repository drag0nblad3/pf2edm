import React from 'react';
import { BookMarked, Coffee, Feather, MessageCircleQuestion } from 'lucide-react';
import { CharacterNote, StoryChoiceRecord } from '../types/pf2e';
import { summarizeTraits } from '../lib/storyChoices';
import { DmOnly } from '../lib/dmMode';

const KIND_META: Record<CharacterNote['kind'], { label: string; icon: React.ReactNode }> = {
  reflection: { label: 'Reflection', icon: <MessageCircleQuestion className="w-3.5 h-3.5 text-[#8FD9AE]" /> },
  downtime: { label: 'Downtime', icon: <Coffee className="w-3.5 h-3.5 text-[#E5B85C]" /> },
  choice: { label: 'Choice', icon: <Feather className="w-3.5 h-3.5 text-[#62C38E]" /> },
};

/**
 * What the campaign has learned about one character through play: reflection
 * answers, downtime conversations, and the role-play choices they voiced.
 */
export const CharacterJournal: React.FC<{
  characterName: string;
  notes: CharacterNote[];
  choices: StoryChoiceRecord[];
}> = ({ characterName, notes, choices }) => {
  const traits = summarizeTraits(choices);
  const sorted = [...notes].sort((a, b) => a.sessionNumber - b.sessionNumber || a.createdAt.localeCompare(b.createdAt));
  const personal = choices.filter((c) => c.scope === 'character');

  return (
    <div className="space-y-2.5 pt-2 border-t border-white/10">
      <span className="text-xs uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
        <BookMarked className="w-3.5 h-3.5 text-[#D4A24C]" />
        <span>Character Journal (Learned in Play)</span>
      </span>

      {traits.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {traits.map((t) => (
            <span
              key={t.trait}
              className="px-2 py-0.5 rounded-full bg-[#62C38E]/12 border border-[#62C38E]/30 text-[11px] text-[#8FD9AE] tabular-nums"
            >
              {t.trait}
              {t.count > 1 ? ` ×${t.count}` : ''}
            </span>
          ))}
        </div>
      )}

      {sorted.length === 0 && personal.length === 0 ? (
        <p className="text-xs text-[#9CA3AF]">
          Nothing yet. {characterName}'s reflection answers, downtime conversations and personal choices will collect here
          after each session.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {sorted.map((n) => (
            <li key={n.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 space-y-1 text-xs md:text-sm">
              <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                {KIND_META[n.kind].icon}
                <span className="uppercase tracking-wider font-semibold">{KIND_META[n.kind].label}</span>
                <span>
                  · Session {n.sessionNumber}
                  {n.source ? ` · ${n.source}` : ''}
                </span>
              </div>
              {n.prompt && <p className="text-[11px] text-[#9CA3AF] italic">{n.prompt}</p>}
              <p className="text-[#F3F4F6] leading-relaxed">{n.text}</p>
            </li>
          ))}
          {personal
            .filter((c) => !sorted.some((n) => n.id === `note-${c.id}`))
            .map((c) => (
              <li key={c.id} className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 space-y-1 text-xs md:text-sm">
                <div className="flex items-center gap-1.5 text-[11px] text-[#9CA3AF]">
                  {KIND_META.choice.icon}
                  <span className="uppercase tracking-wider font-semibold">Choice</span>
                  <span>· Session {c.sessionNumber} · {c.sceneTitle}</span>
                </div>
                <p className="text-[#F3F4F6]">{c.summary}</p>
                {c.dmHook && <DmOnly>{c.dmHook}</DmOnly>}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
};
