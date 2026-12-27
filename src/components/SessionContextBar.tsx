import { Award, Backpack, Clock, Compass, Heart, Moon, RotateCcw, ShoppingBag } from 'lucide-react';
import { FATIGUE_THRESHOLD_MINUTES, FATIGUE_WARNING_MINUTES } from '../lib/restTracking';
import { formatSessionLevelLabel } from '../lib/pf2eRules';
import { DmModeRow, PlayBar, PlayMenuRow, PLAY_BAR_KEY } from './PlayBar';
import { SessionIlluminationView } from './SessionIlluminationView';
import { SessionPlannerView } from './SessionPlannerView';
import { SessionOilsView } from './SessionOilsView';
import { SessionTimePanel } from './SessionTimePanel';
import type { SessionRunnerViewContext } from './SessionRunner';

/** Where the party is and how the day stands. Gold and rest stay one tap away; the rest is in the menu. */
export function SessionContextBar({context}: {context:SessionRunnerViewContext}) {
  const { session, onExitToLodge, restClock, setShowRecoveryBar, confirmRestart, setConfirmRestart, goldPurseGp, setShowOutfitter, setShowXpDrawer, totalEarnedXp, handleRestartSession, currentNode, subtierTemplate, currentRestRules, canAccessOutfitter, openOutfitter, canChangeGearHere, setGearPcId, activePc, party } = context;
  const restScene = currentNode.type !== 'combat' && currentNode.type !== 'debrief';
  const canRest = restScene && currentRestRules.availability !== 'none';
  const restNow = canRest && currentRestRules.recommendLongRest;
  const awake = restClock.minutesSinceDailyPrep;
  const tired = awake >= FATIGUE_THRESHOLD_MINUTES ? 'Fatigued' : awake >= FATIGUE_WARNING_MINUTES ? 'Getting tired' : null;
  const xp = `${totalEarnedXp}/${session.advancementXp ?? 500} XP`;
  const toggleRest = () => { setShowRecoveryBar((v) => !v); setShowOutfitter(false); };
  return (
    <PlayBar
      onBack={onExitToLodge}
      backLabel="Pause to Lodge"
      title={currentNode.title}
      subtitle={<>
        S{session.sessionNumber} · Day {restClock.day}
        {tired && <strong className="text-amber-300"> · {tired}</strong>}
      </>}
      menuTitle="Expedition"
      menu={(close) => (<>
        <div>
          <p className="font-display text-base font-bold leading-snug">Session {session.sessionNumber}: {session.title}</p>
          <p className="text-xs text-[#9CA3AF]">
            {formatSessionLevelLabel(session.levelRange, true)}
            {subtierTemplate !== 'none' && <span className="text-[#E5B85C] capitalize"> · {subtierTemplate}</span>}
          </p>
        </div>
        <PlayMenuRow icon={<Award className="w-4 h-4 text-[#E5B85C]" />} label="Experience" detail={xp} onClick={() => { close(); setShowXpDrawer(true); }} />
        {restScene && (
          <PlayMenuRow
            icon={canRest ? <Heart className="w-4 h-4 text-[#62C38E]" /> : <Clock className="w-4 h-4 text-[#E5B85C]" />}
            label={canRest ? 'Rest and recover' : 'No rest here'}
            note={currentRestRules.reason}
            disabled={!canRest}
            onClick={() => { close(); toggleRest(); }}
          />
        )}
        {canChangeGearHere && (
          <PlayMenuRow
            icon={<Backpack className="w-4 h-4 text-[#E5B85C]" />}
            label="Gear and lasting effects"
            note="Change what a hero holds, wears and keeps running"
            onClick={() => { close(); setGearPcId((activePc ?? party[0]).id); }}
          />
        )}
        <SessionTimePanel context={context}/>
        <SessionIlluminationView context={context}/><SessionPlannerView context={context}/>
        <SessionOilsView context={context}/>
        <DmModeRow/>
        {confirmRestart ? (
          <div className="grid grid-cols-2 gap-2">
            <p className="col-span-2 text-xs text-[#E26A66]">Restarting clears everything done in this session.</p>
            <button type="button" onClick={() => { close(); handleRestartSession(); }} className="min-h-[44px] rounded-lg border border-[#E26A66]/50 bg-[#E26A66]/20 text-sm font-semibold text-[#E26A66] cursor-pointer">Restart session</button>
            <button type="button" onClick={() => setConfirmRestart(false)} className="min-h-[44px] rounded-lg bg-white/10 text-sm cursor-pointer">Keep playing</button>
          </div>
        ) : (
          <PlayMenuRow icon={<RotateCcw className="w-4 h-4" />} label="Restart this session" onClick={() => setConfirmRestart(true)} tone="text-[#B4BAC6]" />
        )}
        <PlayMenuRow icon={<Compass className="w-4 h-4" />} label="Pause to Lodge" detail="Progress is saved" onClick={onExitToLodge} tone="text-[#B4BAC6]" />
      </>)}
    >
      <button type="button" onClick={() => setShowXpDrawer((v) => !v)} title="XP earned so far" className={`${PLAY_BAR_KEY} max-md:hidden text-[#E5B85C] font-mono tabular-nums hover:bg-white/10`}>
        <Award className="w-4 h-4" />{xp}
      </button>
      {canAccessOutfitter && (
        <button type="button" onClick={openOutfitter} title="Buy potions, bombs, scrolls, and talismans for your squad" className={`${PLAY_BAR_KEY} text-[#E5B85C] bg-[#D4A24C]/15 hover:bg-[#D4A24C]/25`}>
          <ShoppingBag className="w-4 h-4 max-md:hidden" />
          <span className="font-mono tabular-nums">{goldPurseGp} gp</span>
        </button>
      )}
      {canRest && (
        <button type="button" onClick={toggleRest} aria-label="Rest and recover" title={currentRestRules.reason}
          className={`${PLAY_BAR_KEY} ${restNow ? 'bg-[#7C8CF0]/25 text-[#C7D2FE]' : tired ? 'bg-[#D4A24C]/20 text-[#E5B85C]' : 'text-[#62C38E] hover:bg-white/10'}`}>
          {restNow ? <Moon className="w-4 h-4" /> : <Heart className="w-4 h-4" />}
          <span className={restNow || tired ? '' : 'hidden md:inline'}>Rest</span>
        </button>
      )}
    </PlayBar>
  );
}
