import React, { useEffect, useState } from 'react';
import { BookOpen, Edit3 } from 'lucide-react';
import type { CharacterNote, CharacterSheet, StoryChoiceRecord } from '../types/pf2e';
import { CharacterJournal } from './CharacterJournal';

interface RosterBioPanelProps {
  selected: CharacterSheet;
  onUpdateCharacter: (char: CharacterSheet) => void;
  characterNotes: CharacterNote[];
  choiceLog: StoryChoiceRecord[];
}

export const RosterBioPanel: React.FC<RosterBioPanelProps> = ({
  selected,
  onUpdateCharacter,
  characterNotes,
  choiceLog,
}) => {
  const [editingBio, setEditingBio] = useState(false);
  const [bioDesc, setBioDesc] = useState('');
  const [bioBg, setBioBg] = useState('');
  const [bioHooks, setBioHooks] = useState('');

  useEffect(() => {
    setEditingBio(false);
  }, [selected.id]);

  const startEditBio = () => {
    setBioDesc(selected.physicalDescription);
    setBioBg(selected.backgroundSummary);
    setBioHooks(selected.personalHooks);
    setEditingBio(true);
  };

  const saveBio = () => {
    onUpdateCharacter({
      ...selected,
      physicalDescription: bioDesc.trim(),
      backgroundSummary: bioBg.trim(),
      personalHooks: bioHooks.trim(),
    });
    setEditingBio(false);
  };

  return (
    <div className="space-y-3">
      {!editingBio ? (
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-wider text-[#9CA3AF] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#D4A24C]" />
              <span>Character Identity (Used in Story Callbacks &amp; Session Handoffs)</span>
            </span>
            <button
              type="button"
              onClick={startEditBio}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-md bg-white/5 hover:bg-white/10 text-xs text-[#E5B85C]"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit Story Bio</span>
            </button>
          </div>
          <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-2.5 text-xs md:text-sm">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Physical Description</div>
              <p className="text-[#F3F4F6] mt-0.5">
                {selected.physicalDescription || 'No physical description added yet.'}
              </p>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Short Background</div>
              <p className="text-[#F3F4F6] mt-0.5">
                {selected.backgroundSummary || 'No background summary added yet.'}
              </p>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF]">Personal Hooks</div>
              <p className="text-[#E5B85C] mt-0.5">
                {selected.personalHooks || 'No personal story hooks listed.'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <label className="block text-xs text-[#B4BAC6] mb-1">Physical Description</label>
            <textarea
              rows={2}
              value={bioDesc}
              onChange={(e) => setBioDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#B4BAC6] mb-1">Short Background</label>
            <textarea
              rows={3}
              value={bioBg}
              onChange={(e) => setBioBg(e.target.value)}
              className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
            />
          </div>
          <div>
            <label className="block text-xs text-[#B4BAC6] mb-1">Personal Hooks</label>
            <input
              type="text"
              value={bioHooks}
              onChange={(e) => setBioHooks(e.target.value)}
              className="w-full px-3 py-2 min-h-[42px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveBio}
              className="px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold"
            >
              Save Character Identity
            </button>
            <button
              type="button"
              onClick={() => setEditingBio(false)}
              className="px-3 py-2 min-h-[40px] rounded-md bg-white/5 text-xs text-[#B4BAC6]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      <CharacterJournal
        characterName={selected.name}
        notes={characterNotes.filter((n) => n.characterId === selected.id)}
        choices={choiceLog.filter((c) => c.characterId === selected.id)}
      />
    </div>
  );
};
