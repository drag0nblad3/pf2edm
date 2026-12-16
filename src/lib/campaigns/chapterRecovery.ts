import type {CampaignState,CharacterSheet,CompletedSessionRecord,ConditionInstance} from '../../types/pf2e';
import {gameTimeTicks,newRestClock,isFatiguedFromAwakeTime,type RestClock} from '../restTracking';
import {initialSessionClock} from './explorationTime';

export interface ChapterRecoveryState {
 clock:RestClock;
 battleMedicineImmunity:Record<string,string[]>;
 /** Most recent completed Recovery activity's end day per character, retained on the chronicle. */
 downtimeRecoveryByPc?:Record<string,number>;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const minutes=(v:unknown):v is number=>{if(typeof v!=='number')return false;try{gameTimeTicks(v);return true;}catch{return false;}};
const mapOf=(v:unknown,test:(v:unknown)=>boolean)=>object(v)&&Object.values(v).every(test);
export function restClockValid(v:unknown):v is RestClock{
 if(!object(v)||!integer(v.day)||v.day<1||!minutes(v.totalMinutes)||!minutes(v.minutesSinceDailyPrep)||!integer(v.shortRestsToday)||!mapOf(v.treatWoundsAt,minutes)||!Array.isArray(v.log))return false;
 if(v.awakeMinutesByPc!==undefined&&(!mapOf(v.awakeMinutesByPc,minutes)||Math.max(0,...Object.values(v.awakeMinutesByPc as Record<string,number>))!==v.minutesSinceDailyPrep))return false;
 const now=v.totalMinutes;
 if(Object.values(v.treatWoundsAt as Record<string,number>).some(at=>at>now))return false;
 if(v.treatWoundsUntil!==undefined&&!mapOf(v.treatWoundsUntil,minutes))return false;
 if(v.unusualTreatmentUntil!==undefined&&!mapOf(v.unusualTreatmentUntil,minutes))return false;
 if(v.forensicMedicineUntil!==undefined&&!mapOf(v.forensicMedicineUntil,minutes))return false;
 if(v.battleMedicineUntilTick!==undefined&&!mapOf(v.battleMedicineUntilTick,m=>mapOf(m,integer)))return false;
 return v.log.every(l=>object(l)&&minutes(l.at)&&l.at<=now&&integer(l.day)&&l.day>=1&&typeof l.text==='string'&&['short','daily','treat','note'].includes(String(l.kind)));
}
export function chapterRecoveryValid(value:unknown):value is ChapterRecoveryState{
 return object(value)&&restClockValid(value.clock)&&mapOf(value.battleMedicineImmunity,v=>Array.isArray(v)&&v.every(id=>typeof id==='string')&&new Set(v).size===v.length)&&(value.downtimeRecoveryByPc===undefined||mapOf(value.downtimeRecoveryByPc,v=>integer(v)&&v>0));
}
export function captureChapterRecovery(clock:RestClock,immunity:Record<string,string[]>):ChapterRecoveryState{
 const value={clock,battleMedicineImmunity:immunity};
 if(!chapterRecoveryValid(value))throw Error('Invalid chapter recovery clock');
 return value;
}
/** Update the durable receipt only after a successful recovery transaction. */
export function recordChapterDowntimeRecovery(records:CompletedSessionRecord[],sessionNumber:number,pcId:string,endDay:number):CompletedSessionRecord[]{
 if(!pcId||!integer(endDay)||endDay<1||records.filter(r=>r.sessionNumber===sessionNumber).length!==1)return records;
 return records.map(r=>r.sessionNumber===sessionNumber&&chapterRecoveryValid(r.recoveryState)&&r.gameTime&&endDay<=r.gameTime.downtimeDays?{...r,recoveryState:{...r.recoveryState,downtimeRecoveryByPc:{...r.recoveryState.downtimeRecoveryByPc,[pcId]:Math.max(r.recoveryState.downtimeRecoveryByPc?.[pcId]??0,endDay)}}}:r);
}
function latestRecord(campaign:Pick<CampaignState,'completedSessions'>):CompletedSessionRecord|undefined{
 return campaign.completedSessions.at(-1);
}
/** Carry recovery authority without adding previous chapter time to the local
 * clock. Rebase remaining cooldowns at local zero, then charge opening travel.
 * Explicit downtime elapsed days expire immunities, but do not imply daily
 * preparation or hours spent awake: those are separate resource transactions. */
export function chapterEntryRecovery(campaign:Pick<CampaignState,'completedSessions'>,session:Pick<CampaignState['sessions'][number],'nodes'|'startNodeId'>,party:readonly Pick<CharacterSheet,'id'>[]):ChapterRecoveryState{
 const prior=latestRecord(campaign),snapshot=prior?.recoveryState;
 if(!snapshot)return {clock:initialSessionClock(session),battleMedicineImmunity:{}};
 if(!chapterRecoveryValid(snapshot)||!prior?.gameTime||!integer(prior.gameTime.downtimeDays)||gameTimeTicks(snapshot.clock.totalMinutes)*6!==prior.gameTime.elapsedSeconds)throw Error('Invalid committed chapter recovery state');
 if(Object.values(snapshot.downtimeRecoveryByPc??{}).some(day=>day>prior.gameTime!.downtimeDays))throw Error('Invalid committed downtime recovery receipt');
 const old=snapshot.clock,elapsed=prior.gameTime.downtimeDays*14400;
 const now=gameTimeTicks(old.totalMinutes)+elapsed;
 if(!Number.isSafeInteger(now))throw Error('Invalid chapter recovery elapsed time');
 const ids=new Set(party.map(pc=>pc.id));
 const remaining=(m:number)=>Math.max(0,gameTimeTicks(m)-now)/10;
 const treatWoundsUntil:Record<string,number>={},treatWoundsAt:Record<string,number>={};
 for(const [id,at] of Object.entries(old.treatWoundsAt)){
  if(!ids.has(id))continue;
  const left=remaining(old.treatWoundsUntil?.[id]??at+60);
  if(left>0){treatWoundsAt[id]=0;treatWoundsUntil[id]=left;}
 }
 const unusualTreatmentUntil=Object.fromEntries(Object.entries(old.unusualTreatmentUntil??{}).filter(([id,expiry])=>ids.has(id)&&remaining(expiry)>0).map(([id,expiry])=>[id,remaining(expiry)]));
 const forensicMedicineUntil:Record<string,number>={},battleMedicineImmunity:Record<string,string[]>={};
 for(const [patient,medics] of Object.entries(snapshot.battleMedicineImmunity)){
  if(!ids.has(patient))continue;
  const active=medics.filter(medic=>{
   if(!ids.has(medic)||elapsed>=14400)return false;
   const key=JSON.stringify([patient,medic]),expiry=old.forensicMedicineUntil?.[key];
   if(expiry===undefined)return true;
   const left=remaining(expiry);
   if(left<=0)return false;
   forensicMedicineUntil[key]=left;return true;
  });
  if(active.length)battleMedicineImmunity[patient]=active;
 }
 const battleMedicineUntilTick=Object.fromEntries(Object.entries(old.battleMedicineUntilTick??{}).filter(([patient])=>ids.has(patient)).map(([patient,medics])=>[patient,Object.fromEntries(Object.entries(medics).filter(([medic,tick])=>ids.has(medic)&&tick>now).map(([medic,tick])=>[medic,tick-now]))]));
 const awakeMinutesByPc=Object.fromEntries(party.map(pc=>[pc.id,snapshot.downtimeRecoveryByPc?.[pc.id]?0:old.awakeMinutesByPc?.[pc.id]??old.minutesSinceDailyPrep]));
 const maxAwake=Math.max(0,...Object.values(awakeMinutesByPc));
 const clock:RestClock={...newRestClock(),day:old.day,minutesSinceDailyPrep:maxAwake,awakeMinutesByPc,shortRestsToday:old.shortRestsToday,treatWoundsAt,treatWoundsUntil,unusualTreatmentUntil,forensicMedicineUntil,battleMedicineUntilTick};
 const opened=initialSessionClock(session,clock);
 return {clock:opened,battleMedicineImmunity};
}
export function chapterEntryConditions(party:readonly CharacterSheet[],clock:RestClock):Record<string,ConditionInstance[]>{
 return Object.fromEntries(party.map(pc=>{
  const conditions=pc.persistentConditions??[];
  return [pc.id,isFatiguedFromAwakeTime(clock,pc.id)&&!conditions.some(c=>c.name==='Fatigued')?[...conditions,{name:'Fatigued' as const}]:conditions];
 }));
}
