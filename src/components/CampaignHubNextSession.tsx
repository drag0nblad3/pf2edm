import { AlertCircle, ArrowRight, ArrowUpCircle, Play, Sparkles, Users } from 'lucide-react';
import { canSyncCampaignBlueprint } from '../lib/campaigns/sessionLaunch';
import { formatSessionLevelLabel } from '../lib/pf2eRules';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect } from './InspectOverlay';
import { ReadMore } from './ReadMore';
import type { CampaignHubViewContext } from './CampaignHub';

/** The next chapter, who is going, and the one step that gets the party there. */
export function CampaignHubNextSession({ context }: { context: CampaignHubViewContext }) {
  const { campaign, activeParty, activeSession, gate, pendingLevelCount, completedSessionNums, nextRoadmapSession, longPressProps, onStartSession, onContinueToNextSession, onGoToRoster, onSyncBlueprintsToLevel, setLodgeTab, setSelectedSessionId } = context;
  if (!activeSession) {
    return (
      <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/35 p-3.5 space-y-2">
        <h3 className="font-display text-base font-bold text-[#F3F4F6]">No sessions loaded</h3>
        <p className="text-xs text-[#B4BAC6]">This campaign has its own session library. Import a SessionModule JSON to begin.</p>
        <button type="button" onClick={() => setLodgeTab('roadmap')} className="rounded-md bg-[#D4A24C] text-[#11141B] px-3 min-h-[40px] text-xs font-semibold">Open session importer</button>
      </section>
    );
  }

  const number = activeSession.sessionNumber, needed = activeSession.levelRange.min;
  const running = campaign.sessions.find((s) => s.id === campaign.activeSessionId);
  const resuming = running?.id === activeSession.id;
  const completed = completedSessionNums.has(number);
  const next = completed && nextRoadmapSession && nextRoadmapSession.sessionNumber > number ? nextRoadmapSession : null;
  const behind = activeParty.filter((pc) => gate.outOfRangeIds.includes(pc.id) && pc.level < needed);
  const levelFirst = !running && !completed && behind.length > 0 && pendingLevelCount > 0;
  const missing = Math.max(0, 4 - activeParty.length);
  const syncable = running || completed ? 0 : behind.filter((pc) => canSyncCampaignBlueprint(campaign, pc, needed)).length;
  // The level notice already covers heroes who only need to level up.
  const problems = running || completed || levelFirst || missing ? [] : gate.reasons;

  const step = resuming
    ? { label: `Resume Session ${number}`, icon: <Play className="w-5 h-5" />, onClick: () => onStartSession(activeSession.id) }
    : running
    ? { label: `Resume Session ${running.sessionNumber}`, icon: <Play className="w-5 h-5" />, onClick: () => onStartSession(running.id) }
    : next
    ? { label: `Continue to Session ${next.sessionNumber}`, icon: <ArrowRight className="w-5 h-5" />, onClick: () => onContinueToNextSession(next.sessionNumber), disabled: missing > 0 }
    : missing
    ? { label: `Choose your party (${activeParty.length}/4)`, icon: <Users className="w-5 h-5" />, onClick: onGoToRoster }
    : levelFirst
    ? { label: `Level up ${pendingLevelCount} ${pendingLevelCount === 1 ? 'hero' : 'heroes'}`, icon: <ArrowUpCircle className="w-5 h-5" />, onClick: () => setLodgeTab('downtime') }
    : { label: completed ? `Completed Session ${number}` : `Begin Session ${number}`, icon: <Play className="w-5 h-5" />, onClick: () => onStartSession(activeSession.id), disabled: completed || !gate.valid };

  return (
    <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/45 p-3 md:p-4 space-y-3">
      <div>
        <p className="text-[11px] text-[#E5B85C] font-semibold tabular-nums">
          {resuming ? 'In progress' : completed ? 'Completed' : 'Up next'} · Session {number} · {formatSessionLevelLabel(activeSession.levelRange)}
        </p>
        <h2 className="font-display text-lg md:text-xl font-bold leading-snug text-[#F3F4F6]">{activeSession.title}</h2>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {activeParty.map((pc) => {
          const outside = gate.outOfRangeIds.includes(pc.id) && !completed;
          return (
            <button key={pc.id} type="button" onClick={onGoToRoster} {...longPressProps(() => buildCharacterInspect(pc))}
              className={`min-w-0 rounded-lg border px-1 py-1.5 text-center cursor-pointer ${outside ? 'border-amber-400/50 bg-amber-400/10' : 'border-white/10 bg-[#11141B]'}`}>
              {pc.portraitUrl ? (
                <img src={pc.portraitUrl} alt="" referrerPolicy="no-referrer" className="w-9 h-9 mx-auto rounded-full object-cover object-top ring-1 ring-[#D4A24C]/60 bg-[#1A1F2B]" />
              ) : (
                <span className="w-9 h-9 mx-auto rounded-full grid place-items-center text-[11px] font-bold text-[#F3F4F6] ring-1 ring-[#D4A24C]/60" style={{ backgroundColor: pc.portraitColor || '#2A3347' }}>{getCharacterInitials(pc.name)}</span>
              )}
              <span className="block mt-1 truncate text-xs font-semibold text-[#F3F4F6]">{pc.name}</span>
              <span className={`block truncate text-[10px] tabular-nums ${outside ? 'text-amber-300' : 'text-[#9CA3AF]'}`}>L{pc.level} {pc.className}</span>
            </button>
          );
        })}
      </div>

      {levelFirst && <p className="text-xs text-amber-200">Session {number} needs a level {needed} party. {pendingLevelCount === 1 ? 'One hero is' : 'Your heroes are'} ready to level up.</p>}
      {running && !resuming && <p className="text-xs text-amber-200">Finish {running.title} before starting another session.</p>}
      {problems.length > 0 && (
        <div role="alert" className="rounded-lg bg-[#E26A66]/10 border border-[#E26A66]/40 p-2.5 text-xs text-[#F0A09D] flex gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <div className="space-y-1">{problems.map((reason) => <p key={reason}>{reason}</p>)}</div>
        </div>
      )}

      <button type="button" disabled={step.disabled} onClick={step.onClick}
        className="w-full min-h-[48px] px-4 rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed">
        {step.icon}{step.label}
      </button>
      {syncable > 0 && onSyncBlueprintsToLevel && (
        <button type="button" onClick={() => onSyncBlueprintsToLevel(needed)}
          className="w-full min-h-[40px] px-3 rounded-lg border border-[#D4A24C]/50 text-xs font-semibold text-[#E5B85C] inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Sparkles className="w-4 h-4" />Follow Pathbuilder to level {needed} ({syncable} {syncable === 1 ? 'hero' : 'heroes'})
        </button>
      )}

      <ReadMore lines={3} className="text-sm text-[#D1D5DB] leading-relaxed">{activeSession.summary}</ReadMore>
      <p className="text-xs text-[#9CA3AF]">{activeSession.golarionRegion} · {activeSession.ventureCaptain}</p>
      {next && !next.existingSession && <p className="text-xs text-[#8FD9AE]">Next: {next.title} (level {next.levelRange.min})</p>}

      {campaign.sessions.length > 1 && (
        <select aria-label="Look at another chapter" value={activeSession.id} onChange={(e) => setSelectedSessionId(e.target.value)}
          className="w-full min-h-[40px] px-2.5 rounded-md bg-[#11141B] border border-white/10 text-xs text-[#B4BAC6]">
          {campaign.sessions.map((s) => (
            <option key={s.id} value={s.id}>
              Session {s.sessionNumber}: {s.title} ({formatSessionLevelLabel(s.levelRange, true)})
            </option>
          ))}
        </select>
      )}
    </section>
  );
}
