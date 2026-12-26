import { ReadMore } from './ReadMore';
import {StoryText} from './StoryText';
import React, { useState,useRef } from 'react';
import { ArrowRight, Check, Coffee, Feather, MessageSquare, Undo2 } from 'lucide-react';
import {
  CharacterNote,
  CharacterSheet,
  DowntimeResponse,
  DowntimeScene,
  DowntimeVignette,
  StoryChoiceRecord,
  StoryChoiceSpec,
} from '../types/pf2e';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { DM_DIM_CLASS, DmOnly, DmTag, useDmMode } from '../lib/dmMode';
import { describeFlagGate, isChoiceDecided, meetsFlagGate } from '../lib/storyChoices';

/** Per-character progress through a downtime scene, saved with session progress. */
export type DowntimeProgress = Record<
  string,
  { vignetteId: string; responseId?: string; ownWords?: string; savedWords?: boolean }
>;

interface DowntimeSceneViewProps {
  scene: DowntimeScene;
  sessionNumber: number;
  party: CharacterSheet[];
  sessionFlags: string[];
  storyChoices: StoryChoiceRecord[];
  progress: DowntimeProgress;
  onProgressChange: (next: DowntimeProgress) => void;
  onRecordChoice: (spec: StoryChoiceSpec, actor: CharacterSheet, source: string) => void;
  onSetFlag: (flag: string) => void;
  onAddNote: (note: CharacterNote) => void;
  resolveNpcPortrait: (npcId?: string, speakerName?: string) => string | null;
  onContinue: () => void;
  continueLabel: string;
}

const Avatar: React.FC<{ src?: string | null; name: string; color?: string; className: string }> = ({
  src,
  name,
  color,
  className,
}) =>
  src ? (
    <img src={src} alt={name} referrerPolicy="no-referrer" className={`${className} object-cover object-top bg-[#1A1F2B]`} />
  ) : (
    <div
      className={`${className} flex items-center justify-center font-display font-bold text-[10px] text-[#F3F4F6]`}
      style={{ backgroundColor: color || '#2A3347' }}
    >
      {getCharacterInitials(name)}
    </div>
  );

/**
 * Downtime scene: each character spends a quiet hour with one NPC. The NPC asks
 * something personal, the player picks how their character answers (a recorded
 * role-play choice), and can add a line in their own words to the character's
 * journal.
 */
export const DowntimeSceneView: React.FC<DowntimeSceneViewProps> = ({
  scene,
  sessionNumber,
  party,
  sessionFlags,
  storyChoices,
  progress,
  onProgressChange,
  onRecordChoice,
  onSetFlag,
  onAddNote,
  resolveNpcPortrait,
  onContinue,
  continueLabel,
}) => {
  const { dmMode } = useDmMode();
  const [activePcId, setActivePcId] = useState<string>(
    () => party.find((pc) => !progress[pc.id]?.responseId)?.id ?? party[0]?.id ?? ''
  );
  const activePc = party.find((p) => p.id === activePcId) ?? party[0];
  const entry = activePc ? progress[activePc.id] : undefined;
  const vignette = entry ? scene.vignettes.find((v) => v.id === entry.vignetteId) : undefined;
  const response = vignette && entry?.responseId ? vignette.responses.find((r) => r.id === entry.responseId) : undefined;

  const takenBy = (v: DowntimeVignette): CharacterSheet | undefined =>
    party.find((pc) => pc.id !== activePc?.id && progress[pc.id]?.vignetteId === v.id);

  const doneCount = party.filter((pc) => progress[pc.id]?.responseId).length;

  const update = (pcId: string, patch: Partial<DowntimeProgress[string]> | null) => {
    const next = { ...progress };
    if (patch === null) delete next[pcId];
    else next[pcId] = { ...(next[pcId] ?? { vignetteId: '' }), ...patch };
    onProgressChange(next);
  };

  const responded=useRef(new Set<string>());
  const respond = (v: DowntimeVignette, r: DowntimeResponse) => {
    if(!activePc||entry?.responseId||entry?.vignetteId!==v.id||responded.current.has(activePc.id)||takenBy(v)||!meetsFlagGate(v,sessionFlags)||!meetsFlagGate(r,sessionFlags)||!v.responses.some(x=>x.id===r.id)||r.choice&&isChoiceDecided(r.choice,storyChoices,activePc.id))return;
    responded.current.add(activePc.id);
    if (r.choice) onRecordChoice(r.choice, activePc, v.npcName);
    if (r.setsFlag) onSetFlag(r.setsFlag);
    // Stay on this character so the player can add a line in their own words.
    update(activePc.id, { responseId: r.id });
  };

  const saveOwnWords = () => {
    if (!activePc || !vignette || !entry?.ownWords?.trim()) return;
    onAddNote({
      id: `note-downtime-${scene.id}-${vignette.id}-${activePc.id}`,
      characterId: activePc.id,
      characterName: activePc.name,
      sessionNumber,
      kind: 'downtime',
      prompt: `${vignette.npcName}: ${vignette.prompt}`,
      text: entry.ownWords.trim(),
      source: vignette.npcName,
      createdAt: new Date().toISOString(),
    });
    update(activePc.id, { savedWords: true });
    const nextPc = party.find((pc) => pc.id !== activePc.id && !progress[pc.id]?.responseId);
    if (nextPc) setActivePcId(nextPc.id);
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl overflow-hidden bg-[#1A1F2B] border border-white/10">
        {scene.backdropUrl && (
          <div className="h-11 md:h-28 relative">
            <img src={scene.backdropUrl} alt={scene.title} referrerPolicy="no-referrer" className="w-full h-full object-cover opacity-70" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1A1F2B] via-[#1A1F2B]/55 to-transparent" />
          </div>
        )}
        <div className="px-3 py-2 md:p-4 space-y-1 md:space-y-2">
          <div className="text-[11px] font-semibold text-[#E5B85C] flex items-center gap-1.5">
            <Coffee className="w-3.5 h-3.5" /> Downtime · {scene.location}
          </div>
          <h2 className="max-md:hidden font-display text-xl font-bold text-[#F3F4F6]">{scene.title}</h2>
          <ReadMore lines={4} className="text-sm text-[#D1D5DB] leading-relaxed whitespace-pre-line"><StoryText text={scene.narration}/></ReadMore>
        </div>
      </div>

      {/* Character picker */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {party.map((pc) => {
          const done = Boolean(progress[pc.id]?.responseId);
          const active = pc.id === activePc?.id;
          return (
            <button
              key={pc.id}
              type="button"
              onClick={() => setActivePcId(pc.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border ${
                active ? 'bg-[#D4A24C] text-[#11141B] border-[#D4A24C]' : 'bg-[#11141B] text-[#F3F4F6] border-white/10'
              }`}
            >
              <Avatar src={pc.portraitUrl} name={pc.name} color={pc.portraitColor} className="w-5 h-5 rounded-full shrink-0" />
              <span>{pc.name}</span>
              {done && <Check className={`w-3.5 h-3.5 ${active ? 'text-[#11141B]' : 'text-[#62C38E]'}`} />}
            </button>
          );
        })}
      </div>

      {activePc && !vignette && (
        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-2.5">
          <p className="text-xs md:text-sm text-[#D1D5DB]">
            Who does <strong className="text-[#E5B85C]">{activePc.name}</strong> spend the evening with?
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {scene.vignettes.map((v) => {
              const open = meetsFlagGate(v, sessionFlags);
              const taken = takenBy(v);
              if (!open) {
                if (!dmMode) return null;
                return (
                  <div key={v.id} className={`${DM_DIM_CLASS} p-2.5 text-xs text-[#DDD6FE] space-y-0.5`}>
                    <div className="flex items-center gap-1.5 font-semibold">
                      <DmTag label="Locked" />
                      {v.npcName} · {v.title}
                    </div>
                    <div className="opacity-80">{describeFlagGate(v)}</div>
                  </div>
                );
              }
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={Boolean(taken)}
                  onClick={() => update(activePc.id, { vignetteId: v.id, responseId: undefined, ownWords: '', savedWords: false })}
                  className="text-left rounded-lg bg-[#11141B] hover:bg-white/5 disabled:opacity-45 disabled:cursor-not-allowed border border-white/10 p-2.5 flex items-start gap-2.5 cursor-pointer"
                >
                  <Avatar
                    src={resolveNpcPortrait(v.npcId, v.npcName)}
                    name={v.npcName}
                    color="#3B4A66"
                    className="w-10 h-10 rounded-full ring-1 ring-[#D4A24C]/60 shrink-0"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-[#F3F4F6]">{v.title}</div>
                    <div className="text-[11px] text-[#E5B85C]">
                      {v.npcName} · {v.location}
                    </div>
                    {taken && <div className="text-[11px] text-[#9CA3AF]">Already with {taken.name}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activePc && vignette && (
        <div className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="text-[11px] uppercase tracking-wider text-[#E5B85C]">
              {vignette.title} · {vignette.location}
            </div>
            {!response && (
              <button
                type="button"
                onClick={() => update(activePc.id, null)}
                className="inline-flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#F3F4F6] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" /> Pick someone else
              </button>
            )}
          </div>
          <p className="text-xs md:text-sm text-[#B4BAC6] italic leading-relaxed whitespace-pre-line">{vignette.setup}</p>
          <div className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 flex items-start gap-2.5">
            <Avatar
              src={resolveNpcPortrait(vignette.npcId, vignette.npcName)}
              name={vignette.npcName}
              color="#3B4A66"
              className="w-10 h-10 rounded-full ring-1 ring-[#D4A24C]/65 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-semibold text-[#E5B85C]">
                {vignette.npcName} <span className="text-[#9CA3AF] font-normal">· {vignette.npcRole}</span>
              </div>
              <p className="text-xs md:text-sm text-[#F3F4F6] leading-relaxed"><StoryText text={vignette.prompt}/></p>
            </div>
          </div>

          {!response ? (
            <div className="space-y-1.5">
              {vignette.responses.map((r) => {
                const open = meetsFlagGate(r, sessionFlags);
                if (!open) {
                  if (!dmMode) return null;
                  return (
                    <div key={r.id} className={`${DM_DIM_CLASS} px-3 py-2 text-xs text-[#DDD6FE] flex items-start gap-1.5`}>
                      <DmTag label="Locked" className="mt-[1px]" />
                      <div>
                        <div className="font-semibold">{r.label}</div>
                        <div className="opacity-80">{describeFlagGate(r)}</div>
                      </div>
                    </div>
                  );
                }
                const decided = r.choice ? isChoiceDecided(r.choice, storyChoices, activePc.id) : false;
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={decided}
                    onClick={() => respond(vignette, r)}
                    className="w-full text-left px-3 py-2 min-h-[38px] rounded-lg border bg-[#11141B] hover:bg-white/5 disabled:opacity-45 border-white/10 text-[#F3F4F6] text-xs sm:text-sm font-semibold flex items-center gap-1.5 flex-wrap cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#D4A24C] shrink-0" />
                    {r.tone && <span className="text-[11px] font-medium text-[#E5B85C]">{r.tone} ·</span>}
                    <span>{r.label}</span>
                    {r.choice && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded bg-[#62C38E]/15 text-[#8FD9AE] text-[10px] font-bold uppercase tracking-wider">
                        <Feather className="w-2.5 h-2.5" /> Choice
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-start justify-end">
                <div className="rounded-lg bg-[#D4A24C]/12 border border-[#D4A24C]/30 px-3 py-2 text-xs md:text-sm text-[#F3F4F6] max-w-[85%]">
                  <div className="text-[10px] uppercase tracking-wider text-[#E5B85C] font-semibold mb-0.5">{activePc.name}</div>
                  {response.label}
                </div>
              </div>
              <div className="rounded-lg bg-[#11141B] border border-white/10 p-2.5 text-xs md:text-sm text-[#F3F4F6] leading-relaxed">
                <span className="text-[11px] font-semibold text-[#E5B85C] mr-1">{vignette.npcName}:</span>
                <StoryText text={response.reply}/>
              </div>
              {response.choice?.dmHook && (
                <DmOnly>
                  <span className="font-mono">choice:{response.choice.id}:{response.choice.value}</span> · {response.choice.dmHook}
                </DmOnly>
              )}
              <div className="space-y-1.5">
                <label className="block text-[11px] uppercase tracking-wider text-[#9CA3AF]">
                  In {activePc.name}'s own words (optional, saved to their journal)
                </label>
                <textarea
                  rows={2}
                  value={entry?.ownWords ?? ''}
                  disabled={entry?.savedWords}
                  onChange={(e) => update(activePc.id, { ownWords: e.target.value })}
                  placeholder={`What else does ${activePc.name} say, or keep to themselves?`}
                  className="w-full px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6] disabled:opacity-70"
                />
                <div className="flex justify-end">
                  {entry?.savedWords ? (
                    <span className="inline-flex items-center gap-1 text-xs text-[#62C38E]">
                      <Check className="w-3.5 h-3.5" /> Saved to {activePc.name}'s journal
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!entry?.ownWords?.trim()}
                      onClick={saveOwnWords}
                      className="px-3 py-1.5 min-h-[34px] rounded-md bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-[#E5B85C] cursor-pointer"
                    >
                      Save to journal
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl bg-[#1F2636] border border-[#D4A24C]/45 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <p className="text-xs text-[#D1D5DB]">
          {doneCount < party.length
            ? `${doneCount} of ${party.length} characters have spent their evening. You can move on whenever you like.`
            : 'Everyone has had their evening.'}
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] text-[#11141B] text-sm font-semibold shrink-0 cursor-pointer"
        >
          <span>{continueLabel}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
