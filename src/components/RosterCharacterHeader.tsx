import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ImagePlus, Link2, RefreshCw, Pencil, Trash2, Wand2 } from 'lucide-react';
import type { CharacterSheet } from '../types/pf2e';
import { resolveRequestedTokenAsset } from '../data/tokenAssets';
import { compressUploadedPortraitFile, getCharacterInitials, useTransparentTokenSrc } from '../lib/portraitRenderer';
import { sliceCharacterFromBlueprint } from '../lib/pathbuilderParser';
import { previewIconicLevelPlan } from '../lib/campaignEngine';
import { getIconicPlan, ICONIC_LEVEL_CAP } from '../lib/iconicLevelPlans';
import type { useRosterPathbuilder } from './useRosterPathbuilder';
import { PcSpriteStudioPicker } from './PcSpriteStudioPicker';

const FullBodyStandeePreview: React.FC<{ src?: string; name: string; color: string }> = ({
  src,
  name,
  color,
}) => {
  const transparentSrc = useTransparentTokenSrc(src);
  if (!transparentSrc) {
    return (
      <div
        className="w-14 h-[72px] md:w-16 md:h-20 rounded-lg border border-white/10 flex items-center justify-center font-display font-bold text-base text-[#F3F4F6] shrink-0"
        style={{ backgroundColor: color || '#1F2636' }}
      >
        {getCharacterInitials(name)}
      </div>
    );
  }
  return (
    <div className="w-14 h-[72px] md:w-16 md:h-20 rounded-lg border border-[#D4A24C]/40 bg-[#11141B] flex items-end justify-center p-1 overflow-hidden shrink-0">
      <img
        src={transparentSrc}
        alt={`${name} combat token`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-bottom drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
      />
    </div>
  );
};


export function useRosterPortraitStudio(selected: CharacterSheet | undefined, onUpdateCharacter: (char: CharacterSheet) => void) {
  // Portrait Studio State (Offline Token Request + Local Upload + Direct URL Import)
  const [portraitNote, setPortraitNote] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [showPortraitUrlBox, setShowPortraitUrlBox] = useState(false);
  const [showSpriteStudio, setShowSpriteStudio] = useState(false);
  const [portraitUrlDraft, setPortraitUrlDraft] = useState('');

  const [showPortraitStudio, setShowPortraitStudio] = useState(false);
  const handleRequestTokenArt = () => {
    if (!selected) return;
    const pending = selected.tokenArtRequest && !resolveRequestedTokenAsset(selected.tokenArtRequest.id);
    if (pending) {
      onUpdateCharacter({ ...selected, tokenArtRequest: undefined });
      setPortraitNote({ tone: 'ok', text: 'Token request cancelled. Existing art retained.' });
      return;
    }
    onUpdateCharacter({
      ...selected,
      tokenArtRequest: { id: crypto.randomUUID(), requestedAt: new Date().toISOString() },
    });
    setPortraitNote({ tone: 'ok', text: 'Token requested. Export your party or session handoff for external generation; existing art stays until the new asset is available.' });
  };

  const handleUploadPortraitFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selected) return;
    setPortraitNote(null);
    try {
      const compressed = await compressUploadedPortraitFile(file);
      onUpdateCharacter({ ...selected, portraitUrl: compressed, tokenArtRequest: undefined });
      setPortraitNote({ tone: 'ok', text: `Imported custom portrait for ${selected.name}.` });
    } catch (err) {
      setPortraitNote({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Unable to import portrait image.',
      });
    }
  };

  const handleApplyPortraitUrl = () => {
    if (!selected) return;
    const clean = portraitUrlDraft.trim();
    if (!clean) return;
    if (!/^https?:\/\/|^data:image\//i.test(clean)) {
      setPortraitNote({ tone: 'err', text: 'Enter a valid https:// image URL or upload a local image file.' });
      return;
    }
    onUpdateCharacter({ ...selected, portraitUrl: clean, tokenArtRequest: undefined });
    setPortraitUrlDraft('');
    setShowPortraitUrlBox(false);
    setPortraitNote({ tone: 'ok', text: `Linked portrait URL for ${selected.name}.` });
  };

  return {
    portraitNote, setPortraitNote, showPortraitUrlBox, setShowPortraitUrlBox,
    showSpriteStudio, setShowSpriteStudio,
    portraitUrlDraft, setPortraitUrlDraft, showPortraitStudio, setShowPortraitStudio,
    handleRequestTokenArt, handleUploadPortraitFile, handleApplyPortraitUrl,
  };
}

interface RosterCharacterHeaderProps {
  selected: CharacterSheet;
  targetPartyLevel: number;
  onUpdateCharacter: (char: CharacterSheet) => void;
  onDeleteCharacter: (id: string) => void;
  /** Absent when this character can't be reopened in the builder. */
  onEdit?: () => void;
  /** On an expedition now: no editing or deleting until it ends. */
  away: boolean;
  pathbuilder: ReturnType<typeof useRosterPathbuilder>;
  portrait: ReturnType<typeof useRosterPortraitStudio>;
  deployed: boolean;
  /** Absent when the party is already full. */
  onToggleDeployed?: () => void;
  showIconicPlanFor: string | null;
  setShowIconicPlanFor: React.Dispatch<React.SetStateAction<string | null>>;
}

export function RosterCharacterHeader({
  selected, targetPartyLevel, onUpdateCharacter, onDeleteCharacter, onEdit, away, deployed, onToggleDeployed,
  pathbuilder, portrait, showIconicPlanFor, setShowIconicPlanFor,
}: RosterCharacterHeaderProps) {
  const { setUpdateFighterGroup, setShowUpdateMerge, setUpdatePbId, setUpdateDoctrine, setPendingMerge, setUpdateError } = pathbuilder;
  const { portraitNote, setPortraitNote, showPortraitUrlBox, setShowPortraitUrlBox, showSpriteStudio, setShowSpriteStudio, portraitUrlDraft, setPortraitUrlDraft,
    showPortraitStudio, setShowPortraitStudio, handleRequestTokenArt, handleUploadPortraitFile, handleApplyPortraitUrl } = portrait;
  const [deletingId, setDeletingId] = useState<string>();
  /** Phones keep editing, updating and art behind one button. */
  const [managing, setManaging] = useState(false);
  const managed = managing ? '' : ' max-md:hidden';
  const action = 'inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium whitespace-nowrap disabled:opacity-40';
  return (
    <div className="flex flex-col gap-2 md:pb-3 md:border-b border-white/10">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <FullBodyStandeePreview
            src={selected.portraitUrl}
            name={selected.name}
            color={selected.portraitColor}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-lg md:text-xl font-bold text-[#F3F4F6]">{selected.name}</h2>
              <span className="text-xs text-[#E5B85C] font-medium tabular-nums">
                Level {selected.level}{selected.xp > 0 ? ` · ${selected.xp} XP` : ''}
              </span>
              {getIconicPlan(selected) && (
                <button type="button" className="text-[11px] font-medium text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded px-1.5 py-0.5"
                  aria-expanded={showIconicPlanFor === selected.id}
                  onClick={() => setShowIconicPlanFor(showIconicPlanFor === selected.id ? null : selected.id)}>
                  {showIconicPlanFor === selected.id ? 'Hide' : 'View'} Level {ICONIC_LEVEL_CAP} Plan
                </button>
              )}
              {selected.pathbuilderBlueprint && selected.pathbuilderBlueprint.sourceLevel > 1 && (
                <span className="text-[11px] font-medium text-[#62C38E] bg-[#62C38E]/10 border border-[#62C38E]/30 rounded px-1.5 py-0.5 tabular-nums">
                  PB Lvl {selected.pathbuilderBlueprint.sourceLevel} Plan
                </span>
              )}
            </div>
            <p className="text-xs text-[#B4BAC6] mt-0.5">
              {selected.ancestry} ({selected.heritage}) · {selected.className}
              {selected.subclass ? ` — ${selected.subclass}` : ''} · {selected.background} · {selected.faction}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-1.5 md:hidden">
          <button type="button" disabled={!onToggleDeployed || away} onClick={onToggleDeployed}
            className={`min-h-[40px] rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-60 ${deployed ? 'border-[#62C38E]/40 bg-[#62C38E]/15 text-[#62C38E]' : 'border-[#D4A24C]/50 bg-[#D4A24C]/15 text-[#E5B85C]'}`}>
            {deployed ? 'In the party ✓' : onToggleDeployed ? 'Add to the party' : 'Party is full'}
          </button>
          <button type="button" aria-expanded={managing} onClick={() => setManaging((v) => !v)}
            className="min-h-[40px] rounded-md border border-white/15 bg-white/5 text-xs font-semibold text-[#D1D5DB] cursor-pointer">
            {managing ? 'Close' : 'Edit, update or art'}
          </button>
        </div>
        <div className={`flex flex-wrap items-center gap-1.5 shrink-0${managed}`}>
          {selected.pathbuilderBlueprint && selected.pathbuilderBlueprint.sourceLevel > 1 && (
            <>
              <select
                aria-label="Active blueprint level"
                value={selected.level}
                onChange={(e) => {
                  const nextLvl = Number(e.target.value);
                  if (!Number.isNaN(nextLvl) && nextLvl !== selected.level) {
                    onUpdateCharacter(sliceCharacterFromBlueprint(selected, nextLvl));
                  }
                }}
                className="px-2 py-1.5 min-h-[34px] rounded-md bg-[#11141B] border border-[#62C38E]/40 text-xs font-medium text-[#F3F4F6] tabular-nums cursor-pointer"
              >
                {Array.from(
                  { length: selected.pathbuilderBlueprint.sourceLevel },
                  (_, idx) => idx + 1
                ).map((lvl) => (
                  <option key={lvl} value={lvl}>
                    Play at Lvl {lvl}
                  </option>
                ))}
              </select>
              {selected.level !== targetPartyLevel &&
                targetPartyLevel <= selected.pathbuilderBlueprint.sourceLevel && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateCharacter(sliceCharacterFromBlueprint(selected, targetPartyLevel))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#62C38E]/20 hover:bg-[#62C38E] hover:text-[#11141B] border border-[#62C38E]/45 text-xs font-semibold text-[#62C38E] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <span>Sync to Lvl {targetPartyLevel}</span>
                  </button>
                )}
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setUpdateFighterGroup('');
              setShowUpdateMerge((v) => !v);
              setUpdatePbId(selected.pathbuilderId ?? '');
              setUpdateDoctrine(selected.pathbuilderBlueprint?.clericDoctrine ?? '');
              setPendingMerge(null);
              setUpdateError(null);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-[#E5B85C] whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>Update Pathbuilder</span>
          </button>
          {onEdit && (
            <button type="button" onClick={onEdit} disabled={away} className={`${action} text-[#F3F4F6]`}>
              <Pencil className="w-3.5 h-3.5 shrink-0" /> Edit
            </button>
          )}
          <button type="button" onClick={() => setDeletingId(selected.id)} disabled={away} className={`${action} text-[#E26A66]`}>
            <Trash2 className="w-3.5 h-3.5 shrink-0" /> Delete
          </button>
        </div>
      </div>

      {away && <p className={`text-xs text-[#B4BAC6]${managed}`}>{selected.name} is on an expedition. Finish it to edit or delete this character.</p>}
      {deletingId === selected.id && !away && (
        <div role="alertdialog" aria-label={`Delete ${selected.name}`} className="flex flex-wrap items-center gap-2 rounded-md border border-[#E26A66]/50 p-3 text-sm text-[#F3F4F6]">
          <p className="w-full">Delete {selected.name}, with all their gear and progress? This can't be undone.</p>
          <button type="button" onClick={() => { setDeletingId(undefined); onDeleteCharacter(selected.id); }} className={`${action} text-[#E26A66]`}>Delete {selected.name}</button>
          <button type="button" onClick={() => setDeletingId(undefined)} className={`${action} text-[#F3F4F6]`}>Keep</button>
        </div>
      )}

      {getIconicPlan(selected) && showIconicPlanFor === selected.id && (
        <section className="rounded-lg border border-[#62C38E]/30 bg-[#11141B] p-3 space-y-2">
          <h3 className="text-sm font-semibold text-[#F3F4F6]">Default advancement plan</h3>
          <p className="text-xs text-[#9CA3AF]">Future levels use your current choices and equipment. Only eligible compendium choices are added; unresolved slots and mechanics may need manual adjudication.</p>
          {selected.level >= ICONIC_LEVEL_CAP ? <p className="text-xs text-[#62C38E]">Level cap reached.</p> :
            <div className="max-h-[360px] overflow-y-auto space-y-2">
              {previewIconicLevelPlan(selected).map(step => (
                <div key={step.toLevel} className="border-t border-white/10 pt-2 text-xs">
                  <div className="font-semibold text-[#E5B85C]">Level {step.toLevel} · HP {step.newMaxHp} · AC {step.newAc}</div>
                  <div className="text-[#D1D5DB] leading-relaxed">{step.highlights.length ? step.highlights.join(' · ') : step.proficiencyNote}</div>
                </div>
              ))}
            </div>}
        </section>
      )}
      {selected.equipmentResetNote && (
        <div className="rounded-lg bg-[#D4A24C]/10 border border-[#D4A24C]/35 px-3 py-2 flex items-start justify-between gap-2 text-xs text-[#E5B85C]">
          <span className="leading-relaxed">{selected.equipmentResetNote}</span>
          <button
            type="button"
            onClick={() => onUpdateCharacter({ ...selected, equipmentResetNote: undefined })}
            className="text-[11px] font-semibold text-[#F3F4F6] hover:text-[#E5B85C] shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Collapsible Portrait & Full-Body Token Studio */}
      <div className={`space-y-1.5${managed}`}>
        <button
          type="button"
          onClick={() => setShowPortraitStudio((v) => !v)}
          className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-semibold text-[#9CA3AF] hover:text-[#E5B85C]"
        >
          {showPortraitStudio ? <ChevronDown className="w-3.5 h-3.5 text-[#D4A24C]" /> : <ChevronRight className="w-3.5 h-3.5 text-[#D4A24C]" />}
          <span>Token and portrait art</span>
        </button>

        {showPortraitStudio && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowSpriteStudio((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] border border-[#D4A24C]/50 text-xs font-semibold text-[#E5B85C] whitespace-nowrap transition-colors cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 shrink-0" />
                <span>{showSpriteStudio ? 'Hide Sprite Studio' : 'Ancestry Sprite Studio'}</span>
              </button>
              <button
                type="button"
                onClick={handleRequestTokenArt}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs font-medium text-[#E5B85C] disabled:opacity-50 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 shrink-0" />
                <span>{selected.tokenArtRequest && !resolveRequestedTokenAsset(selected.tokenArtRequest.id) ? 'Cancel Pending Token Request' : 'Request New Token Art'}</span>
              </button>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs font-medium text-[#F3F4F6] whitespace-nowrap cursor-pointer transition-colors">
                <ImagePlus className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                <span>Import Token / Portrait</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadPortraitFile}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowPortraitUrlBox((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] hover:bg-white/10 border border-white/15 text-xs font-medium text-[#B4BAC6] whitespace-nowrap cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0" />
                <span>Paste Image URL</span>
              </button>
            </div>

            {showSpriteStudio && (
              <PcSpriteStudioPicker
                character={selected}
                onApply={(portraitUrl, pcSprite) => {
                  onUpdateCharacter({ ...selected, portraitUrl, pcSprite, tokenArtRequest: undefined });
                  setPortraitNote({ tone: 'ok', text: `Applied ${pcSprite.ancestry} ${pcSprite.gender} sprite token for ${selected.name}.` });
                }}
                onClose={() => setShowSpriteStudio(false)}
              />
            )}

            {showPortraitUrlBox && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={portraitUrlDraft}
                  onChange={(e) => setPortraitUrlDraft(e.target.value)}
                  placeholder="https://example.com/character-token.png"
                  className="flex-1 px-3 py-1.5 min-h-[36px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] focus:outline-none focus:border-[#D4A24C]"
                />
                <button
                  type="button"
                  onClick={handleApplyPortraitUrl}
                  className="px-3.5 py-1.5 min-h-[36px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-xs font-semibold whitespace-nowrap"
                >
                  Use Image URL
                </button>
              </div>
            )}

            {portraitNote && (
              <div
                className={`text-xs rounded-md px-3 py-1.5 border ${
                  portraitNote.tone === 'ok'
                    ? 'text-[#62C38E] bg-[#62C38E]/10 border-[#62C38E]/30'
                    : 'text-[#E26A66] bg-[#E26A66]/10 border-[#E26A66]/30'
                }`}
              >
                {portraitNote.text}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
