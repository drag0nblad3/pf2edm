import type {CharacterSheet,SessionModule} from '../../types/pf2e';
import type {SavedSessionProgress} from './sessionProgress';
import {loadSessionProgress,saveSessionProgress} from './sessionProgress';
import {replaceCampaignStorage} from './indexedSaveStorage';
import {campaignHazardArea,attemptCampaignHazardDisable} from './hazardSearch';
import {initialSimpleHazardState,restoreSimpleHazardState,reserveSimpleHazardTrigger} from '../rules/exploration/hazardState';
import {advanceMinutes,isFatiguedFromAwakeTime} from '../restTracking';
import {equalJson} from '../rules/core/predicates';
import type {Json} from '../rules/core/contracts';
import type {DieRoller} from '../rules/resolution/checks';
import {awardHazardResolutionXp,hazardPartyLevel} from './hazardRewards';
import {resolveHazardCounteract} from './hazardCounteract';

type DisableAuthority=Parameters<typeof attemptCampaignHazardDisable>[4];
export type HazardAttemptRequest={kind:'counteract';actor:CharacterSheet;optionKey:string;rank:number;transactionId:string;lineOfEffectAndRangeReady:boolean;triggerSettlementReady:boolean}|{kind:'disable';actor:CharacterSheet;authority:DisableAuthority;transactionId:string}|{kind:'entry';actor:CharacterSheet;transactionId:string;/** Native movement owner confirmed pressure on this exact tile and a complete trigger response path. */pressureConfirmed:boolean;latchContactConfirmed?:boolean;triggerSettlementReady:boolean};
const equal=(a:unknown,b:unknown)=>equalJson(JSON.parse(JSON.stringify(a??null)) as Json,JSON.parse(JSON.stringify(b??null)) as Json);
const attemptFlag=(id:string)=>'hazard-attempt:'+encodeURIComponent(id);
/** Native owner must supply actual mechanism access, hand/tool readiness,
 * movement confirmation and all-outcome response authority. Never infer them
 * from a button click, a character name, or a visible search area. */
export function planHazardAttempt(session:SessionModule,progress:SavedSessionProgress,request:HazardAttemptRequest,roll:DieRoller){
 const scene=session.nodes[progress.currentNodeId],id=request.actor.id,tx=request.transactionId;
 if(scene?.type!=='exploration'||!tx||tx.length>256||!progress.restClock||!Object.hasOwn(progress.partyHp,id)||progress.partyHp[id]<=0||
  (progress.partyIds&&!progress.partyIds.includes(id))||progress.sessionFlags.includes(attemptFlag(tx))||
  Object.values(progress.simpleHazardStates??{}).some(s=>s.phase==='trigger-pending')||
  Object.values(progress.squeezeProgress??{}).some(s=>s.stuck))return;
 const area=campaignHazardArea(scene);if(!area)return;
 const raw=progress.simpleHazardStates?.[area.placementId];
 const state=raw===undefined?initialSimpleHazardState(area.hazard):restoreSimpleHazardState(area.hazard,raw);
 if(!state||progress.simpleHazardReceipts?.[area.placementId])return;
 const actor={...request.actor,currentHp:progress.partyHp[id],persistentConditions:progress.partyConditions?.[id]??request.actor.persistentConditions};
 let next,check;
 let clock=progress.restClock,partyCasters=progress.partyCasters;
 if(request.kind==='entry'){
  const latch='triggerKind' in area.hazard&&area.hazard.triggerKind==='touch-latch';
  next=reserveSimpleHazardTrigger(area.hazard,state,id,tx,(latch?request.latchContactConfirmed===true:request.pressureConfirmed)&&request.triggerSettlementReady);
 }else if(request.kind==='counteract'){
  if(!request.lineOfEffectAndRangeReady||!request.triggerSettlementReady||'strike' in area.hazard)return;
  const result=resolveHazardCounteract(scene,progress,actor,request.optionKey,request.rank,roll);
  if(!result)return;
  partyCasters={...partyCasters,[id]:result.spellcasters};
  check=result.check;
  next=result.counteracted?{...state,phase:'disabled' as const}:
   check?.degree==='criticalFailure'?reserveSimpleHazardTrigger(area.hazard,state,id,tx,true):state;
  clock=advanceMinutes(clock,.1,'Dispel Magic');
 }else{
  const result=attemptCampaignHazardDisable(scene,{states:progress.simpleHazardStates??{},flags:progress.sessionFlags},actor,progress.partyConditions??{},request.authority,tx,roll);
  if(!result)return;
  next=result.state;check=result.check;
  clock=advanceMinutes(clock,result.minutes,'Disable a Device');
 }
 if(!next)return;
 const conditions={...progress.partyConditions};
 for(const pcId of Object.keys(progress.partyHp))if(!isFatiguedFromAwakeTime(progress.restClock,pcId)&&isFatiguedFromAwakeTime(clock,pcId)){
  const cur=conditions[pcId]??[];if(!cur.some(c=>c.name==='Fatigued'))conditions[pcId]=[...cur,{name:'Fatigued'}];
 }
 return {check,progress:{...progress,...(partyCasters?{partyCasters}:{}),restClock:clock,partyConditions:conditions,sessionFlags:[...progress.sessionFlags,attemptFlag(tx)],simpleHazardStates:{...progress.simpleHazardStates,[area.placementId]:next}}};
}
/** Commit attempt and elapsed action as one save transaction. A critical
 * failure leaves a durable reservation for the existing native strike
 * settlement; never roll damage before the reservation is acknowledged.
 * Caller must suspend normal autosave and adopt the acknowledged checkpoint. */
export async function commitHazardAttempt(campaignId:string,session:SessionModule,expected:SavedSessionProgress,request:HazardAttemptRequest,roll:DieRoller,party?:readonly CharacterSheet[]){
 let result:{check:NonNullable<ReturnType<typeof planHazardAttempt>>['check'];progress:SavedSessionProgress}|undefined;
 await replaceCampaignStorage(draft=>{
  const current=loadSessionProgress(campaignId,session,draft);
  if(!current||!equal(current,expected))throw Error('Stale hazard attempt checkpoint');
  result=planHazardAttempt(session,current,request,roll);
  if(!result)throw Error('Hazard attempt unavailable');
  if(party){
   const scene=session.nodes[current.currentNodeId],area=scene.type==='exploration'?campaignHazardArea(scene):undefined;
   if(!area||hazardPartyLevel(current,party)===undefined)throw Error('Invalid hazard reward party');
   if(result.progress.simpleHazardStates?.[area.placementId]?.phase==='disabled'){
    const rewarded=awardHazardResolutionXp(result.progress,area.placement,party);
    if(!rewarded)throw Error('Invalid hazard reward');
    result={...result,progress:rewarded};
   }
  }
  saveSessionProgress(campaignId,session,result.progress,draft);
 });
 return result!;
}
