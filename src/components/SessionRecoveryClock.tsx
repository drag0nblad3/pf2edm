import {Clock} from 'lucide-react';
import {FATIGUE_WARNING_MINUTES,isFatiguedFromAwakeTime} from '../lib/restTracking';
import {roughDuration} from '../lib/campaigns/shownTime';
import type {SessionRunnerViewContext} from './SessionRunner';

export function SessionRecoveryClock({context}:{context:SessionRunnerViewContext}){
 const {restClock,currentRestRules,shortRestCheck}=context;
 return (<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9DB4FF]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Day {restClock.day} · {roughDuration(restClock.minutesSinceDailyPrep)} since daily preparations
                  {restClock.shortRestsToday > 0 && ` · ${restClock.shortRestsToday} short rest${restClock.shortRestsToday === 1 ? '' : 's'} today`}
                </span>
                {currentRestRules.maxShortRests !== null && currentRestRules.availability !== 'none' && (
                  <span className="text-[#E5B85C] font-semibold">
                    Window here: {shortRestCheck.remaining ?? 0}/{currentRestRules.maxShortRests} short rests ({(shortRestCheck.remaining ?? 0) * 10} min left)
                  </span>
                )}
                {restClock.minutesSinceDailyPrep >= FATIGUE_WARNING_MINUTES && (
                  <span className="text-[#F87171] font-semibold">
                    {isFatiguedFromAwakeTime(restClock)
                      ? 'Fatigued (16h+ awake — needs 8-hour rest)'
                      : 'Approaching 16-hour Fatigue — plan an overnight rest'}
                  </span>
                )}
              </div>);
}
