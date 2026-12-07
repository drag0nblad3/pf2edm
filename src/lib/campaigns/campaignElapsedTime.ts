import type {CampaignState,CompletedSessionRecord} from '../../types/pf2e';
import {gameTimeTicks,type RestClock} from '../restTracking';
import type {DurationEvent} from '../rules/effects/durations';

const secondsPerDay=86_400;
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export type SessionGameTime=NonNullable<CompletedSessionRecord['gameTime']>;
function validTime(value:unknown):value is SessionGameTime{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return nonnegative(v.elapsedSeconds)&&nonnegative(v.downtimeDays)&&nonnegative(v.elapsedSeconds+v.downtimeDays*secondsPerDay);
}
/** The session rest clock is the existing game-time authority. Real-world
 * trial timing and wall time never participate. Unsupported clock data is
 * absent rather than guessed. */
export function completeSessionGameTime(clock:Pick<RestClock,'totalMinutes'>):SessionGameTime|undefined{
 if(typeof clock.totalMinutes!=='number')return;
 let elapsedSeconds:number;
 try{elapsedSeconds=gameTimeTicks(clock.totalMinutes)*6;}catch{return;}
 if(!nonnegative(elapsedSeconds))return;
 return {elapsedSeconds,downtimeDays:0};
}
/** Downtime activities for different agents run in parallel. Only the
 * furthest committed per-character progress advances the shared clock. The
 * completed record, not the bounded UI activity log, retains that maximum. */
export function recordDowntimeGameTime(records:CompletedSessionRecord[],sessionNumber:number,usedDays:number):CompletedSessionRecord[]{
 if(!nonnegative(usedDays)||records.filter(r=>r.sessionNumber===sessionNumber).length!==1)return records;
 return records.map(r=>r.sessionNumber===sessionNumber&&validTime(r.gameTime)&&usedDays>r.gameTime.downtimeDays&&nonnegative(r.gameTime.elapsedSeconds+usedDays*secondsPerDay)
  ? {...r,gameTime:{...r.gameTime,downtimeDays:usedDays}}:r);
}
/** Exact recorded game time for this save slot. Missing or duplicate legacy
 * history cannot authorize an elapsed-duration mechanic. */
export function campaignElapsedSeconds(campaign:Pick<CampaignState,'completedSessions'|'activeSessionId'>,active?:{sessionId:string;clock:Pick<RestClock,'totalMinutes'>}):number|undefined{
 let total=0;
 const ids=new Set<string>();
 for(const r of campaign.completedSessions){
  if(!r.sessionId||ids.has(r.sessionId)||!validTime(r.gameTime))return;
  ids.add(r.sessionId);
  total+=r.gameTime.elapsedSeconds+r.gameTime.downtimeDays*secondsPerDay;
  if(!nonnegative(total))return;
 }
 if(active){
  if(!active.sessionId||campaign.activeSessionId!==active.sessionId||ids.has(active.sessionId))return;
  const time=completeSessionGameTime(active.clock);
  if(!time)return;
  total+=time.elapsedSeconds;
 }
 return nonnegative(total)?total:undefined;
}
/** Consumers may dispatch this only at their committed native boundary. No
 * event is fabricated for absent authority or a reversed session clock. */
export function campaignElapsedEvent(campaign:Pick<CampaignState,'completedSessions'|'activeSessionId'>,active:{sessionId:string;clock:Pick<RestClock,'totalMinutes'>}|undefined,previousSeconds:number):Extract<DurationEvent,{kind:'time'}>|undefined{
 // A completed-session-only ledger is authoritative during downtime, not
 // while an active session exists but its clock is missing.
 if(!active&&campaign.activeSessionId)return;
 const nowSeconds=campaignElapsedSeconds(campaign,active);
 if(!nonnegative(previousSeconds)||nowSeconds===undefined||nowSeconds<previousSeconds)return;
 return {kind:'time',nowSeconds};
}
