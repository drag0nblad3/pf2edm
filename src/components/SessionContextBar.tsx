import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Clock,
  Coins,
  Feather,
  Compass,
  Copy,
  Heart,
  MessageSquare,
  Moon,
  Package,
  RotateCcw,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  FATIGUE_WARNING_MINUTES,
  RestClock,
  advanceMinutes,
  battleMedicineActive,
  recordForensicMedicine,
  canTakeDailyRestNow,
  canTakeShortRestNow,
  formatClock,
  formatDuration,
  isFatiguedFromAwakeTime,
  logTreatWounds,
  newRestClock,
  nightlyRestHp,
  hillockHealingBonus,
  resolveNodeRestRules,
  takeDailyRest,
  takeShortRest,
  treatWoundsCooldown,
  wardMedicCapacity,
  treatWoundsImmunityMinutes,
} from '../lib/restTracking';
import {
  applySubtierTemplate,
  templateForCreature,
  chooseMedicineTier,
  creatureXp,
  degreeLabel,
  evaluateDegreeOfSuccess,
  formatMod,
  formatSessionLevelLabel,
  getBestPcForSkill,
  getLevelDC,
  rollD20,
  rollFormula,
  rollSecretCheck,
  formatSecretRollText,
} from '../lib/pf2eRules';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionContextBar({context}: {context:SessionRunnerViewContext}) {
  const { session, onExitToLodge, longPressProps, restClock, setShowRecoveryBar, confirmRestart, setConfirmRestart, xpLedger, goldPurseGp, setShowOutfitter, setShowXpDrawer, totalEarnedXp, handleRestartSession, currentNode, subtierTemplate, currentRestRules, canAccessOutfitter } = context;
  return (<>
      {/* Slim Single-Row Session Context Bar */}
      <div className="flex items-center justify-between gap-2 text-xs text-[#9CA3AF] pb-1 border-b border-white/10 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-display font-bold text-[#F3F4F6] whitespace-nowrap">
            S{session.sessionNumber}: <span className="hidden sm:inline">{session.title}</span>
            <span className="sm:hidden">{session.title.split(' ').slice(0, 2).join(' ')}</span>
          </span>
          <span className="hidden md:inline whitespace-nowrap">
            · {formatSessionLevelLabel(session.levelRange, true)}
          </span>
          {subtierTemplate !== 'none' && (
            <span className="text-[#E5B85C] capitalize whitespace-nowrap">· {subtierTemplate}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            {...longPressProps(() => ({
              title: 'Expedition XP Progress',
              subtitle: 'PF2e Remastered Advancement',
              badge: `${totalEarnedXp} / ${session.advancementXp ?? 500} XP`,
              accent: 'gold',
              stats: [
                { label: 'Earned', value: `${totalEarnedXp} XP` },
                { label: 'Target', value: `${session.advancementXp ?? 500} XP` },
                { label: 'Entries', value: `${xpLedger.length}` },
              ],
              sections: [
                {
                  heading: 'Earned Milestones',
                  body:
                    xpLedger.length > 0
                      ? xpLedger.map((e) => `• +${e.xp} XP — ${e.label}`).join('\n')
                      : 'Complete briefings, encounters, investigations, and discoveries to earn XP.',
                },
              ],
            }))}
            onClick={() => setShowXpDrawer((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-[#D4A24C]/35 text-[#E5B85C] font-mono tabular-nums text-[11px] whitespace-nowrap cursor-pointer"
            title="View PF2e Remastered XP breakdown earned so far"
          >
            <Award className="w-3 h-3 shrink-0" />
            <span>{totalEarnedXp}/{session.advancementXp ?? 500}</span>
          </button>
          {canAccessOutfitter && (
            <button
              type="button"
              {...longPressProps(() => ({
                title: 'Quartermaster & Outfitter',
                subtitle: 'Absalom Expedition Supplies',
                badge: `${goldPurseGp} gp`,
                accent: 'gold',
                sections: [
                  {
                    heading: 'Supply Stipend',
                    body: `Your squad currently holds ${goldPurseGp} gp for rotating supplies and equipment. Combat-ready supplies appear inside combat; other equipment goes to the vault.`,
                  },
                ],
              }))}
              onClick={() => {
                setShowOutfitter((v) => !v);
                setShowRecoveryBar(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-[#D4A24C]/15 hover:bg-[#D4A24C]/25 border border-[#D4A24C]/45 text-[#E5B85C] font-semibold text-[11px] whitespace-nowrap cursor-pointer"
              title="Buy potions, bombs, scrolls, and talismans for your squad"
            >
              <ShoppingBag className="w-3 h-3 shrink-0" />
              <span className="font-mono tabular-nums">
                <span className="hidden sm:inline">Outfitter </span>
                {goldPurseGp} gp
              </span>
            </button>
          )}
          {currentNode.type !== 'combat' && currentNode.type !== 'debrief' && (
            currentRestRules.availability === 'none' ? (
              <span
                className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-white/10 text-[#9CA3AF] text-[11px] whitespace-nowrap"
                title={currentRestRules.reason}
              >
                <Clock className="w-3 h-3 shrink-0 text-[#E5B85C]" />
                <span className="hidden sm:inline">Day {restClock.day} · No Rest</span>
                <span className="sm:hidden">No Rest</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowRecoveryBar((v) => !v);
                  setShowOutfitter(false);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded border text-[11px] whitespace-nowrap cursor-pointer ${
                  currentRestRules.recommendLongRest
                    ? 'bg-[#7C8CF0]/20 border-[#7C8CF0]/60 text-[#C7D2FE] font-semibold'
                    : restClock.minutesSinceDailyPrep >= FATIGUE_WARNING_MINUTES
                    ? 'bg-[#D4A24C]/20 border-[#D4A24C]/50 text-[#E5B85C]'
                    : 'bg-[#1A1F2B] border-white/15 text-[#62C38E]'
                }`}
                title={currentRestRules.reason}
              >
                {currentRestRules.recommendLongRest ? (
                  <Moon className="w-3 h-3 shrink-0" />
                ) : (
                  <Heart className="w-3 h-3 shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {currentRestRules.recommendLongRest
                    ? `Camp Rest · Day ${restClock.day}`
                    : `Rest · Day ${restClock.day}`}
                </span>
                <span className="sm:hidden">Rest</span>
              </button>
            )
          )}
          {confirmRestart ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleRestartSession}
                className="px-2 py-1 min-h-[28px] rounded bg-[#E26A66]/20 border border-[#E26A66]/50 text-[#E26A66] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className="px-2 py-1 min-h-[28px] rounded bg-white/5 text-[#9CA3AF] text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className="inline-flex items-center gap-1 px-2 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[#9CA3AF] text-[11px] whitespace-nowrap cursor-pointer"
              title="Reset this session back to the beginning"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">Restart</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExitToLodge}
            className="px-2 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[#B4BAC6] text-[11px] whitespace-nowrap cursor-pointer"
          >
            <span className="hidden sm:inline">Pause to Lodge</span>
            <span className="sm:hidden">Lodge</span>
          </button>
        </div>
      </div>
  </>);
}
