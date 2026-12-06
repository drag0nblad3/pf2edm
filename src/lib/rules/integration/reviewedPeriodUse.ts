import {recordUse,type UseRecord} from '../resolution/resources';
import type {RestClock} from '../../restTracking';
import type {CampaignState} from '../../../types/pf2e';
import {campaignElapsedSeconds,completeSessionGameTime} from '../../campaigns/campaignElapsedTime';
import {encounterRoundSeconds} from './encounterTime';

export type ReviewedPeriod={limit:number;seconds:number};
export interface PeriodicUseBinding {timelineId:string;ownerId:string;sourceId:string;instanceId:string;resourceId:string}
const id=(v:unknown):v is string=>typeof v==='string'&&v.trim().length>0;
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function sessionClockSeconds(clock:Pick<RestClock,'totalMinutes'>):number{
 const time=completeSessionGameTime(clock);
 if(!time)throw Error('Unknown session clock');
 return time.elapsedSeconds;
}
export type ReviewedPeriodClock={kind:'session';clock:Pick<RestClock,'totalMinutes'>}|{kind:'encounter';startSeconds:number;round:number}|{kind:'campaign';campaign:Pick<CampaignState,'completedSessions'|'activeSessionId'>;active?:{sessionId:string;clock:Pick<RestClock,'totalMinutes'>}};
export function bindPeriodClock(clock:ReviewedPeriodClock):number{
 if(clock.kind==='session')return sessionClockSeconds(clock.clock);
 if(clock.kind==='campaign'){
  const now=campaignElapsedSeconds(clock.campaign,clock.active);
  if(now===undefined)throw Error('Unknown campaign clock');
  return now;
 }
 if(clock.kind!=='encounter')throw Error('Unsupported period clock');
 const now=encounterRoundSeconds(clock.startSeconds,clock.round);
 if(now===undefined)throw Error('Unknown encounter clock');
 return now;
}
/** Exact native rolling-period frequency; no implicit mapping of once per
 * day to daily preparations or of rounds to elapsed time. Input history
 * is owned and persisted by the enclosing transaction, never by this helper. */
export function planReviewedPeriodUse(history:readonly UseRecord[],binding:PeriodicUseBinding,period:ReviewedPeriod,clock:ReviewedPeriodClock){
 if(![binding.timelineId,binding.ownerId,binding.sourceId,binding.instanceId,binding.resourceId].every(id)||
  !count(period.limit)||period.limit<1||!count(period.seconds)||period.seconds<1)throw Error('Invalid reviewed period binding');
 const now=bindPeriodClock(clock),key=JSON.stringify([binding.timelineId,binding.ownerId,binding.sourceId,binding.instanceId,binding.resourceId]);
 if(history.some(r=>!id(r.key)||!count(r.timeSeconds)||r.timeSeconds>now))throw Error('Invalid or future frequency record');
 if(history.some(r=>r.key===key&&r.scopeId!==undefined))throw Error('Frequency record has conflicting scope policy');
 return recordUse(history,key,{kind:'period',limit:period.limit,seconds:period.seconds},now);
}
