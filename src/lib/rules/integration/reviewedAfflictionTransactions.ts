// Existing campaign clock and native transaction bridge for reviewed stages.
// The enclosing owner must publish the returned application and snapshot together.
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,RandomSource,RuleEvent,RuleSource} from '../core/contracts';
import {equalJson,isJson} from '../core/predicates';
import {commitResolution,findReceipt,type RuleSnapshot} from '../core/transactions';
import {campaignElapsedEvent} from '../../campaigns/campaignElapsedTime';
import {resolveRolledEffectSave,resolveEffectSave} from '../combat/statistics';
import {checkedDie,dieRollerFromRandom} from '../resolution/checks';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {resolveAfflictionTreatment,afflictionTreatmentModifiers,afflictionTreatmentDegree,type TreatmentWork} from '../effects/afflictionTreatment';
import {planReviewedAfflictionBoundary,settleReviewedAfflictionBoundary,validateReviewedAfflictionStageProfile,type ReviewedAfflictionApplication,type ReviewedAfflictionBoundary,type ReviewedAfflictionStageProfile} from './reviewedAfflictionStages';

export interface ReviewedAfflictionEncounter {
 readonly snapshot:RuleSnapshot<Combatant[]>;
 readonly application:ReviewedAfflictionApplication|null;
}
/** The real scheduler supplies live campaign/session data; this is not a UI
 * clock parameter. A save owner must verify the exact due-time state,
 * source/recipient eligibility and normal-roll policy (including reactions,
 * fortune and source context). An overdue save may not use guessed history. */
export interface ReviewedAfflictionClock {
 readonly campaign:Parameters<typeof campaignElapsedEvent>[0];
 readonly active:Parameters<typeof campaignElapsedEvent>[1];
 readonly previousSeconds:number;
}
export type ReviewedAfflictionBoundaryAuthority=(profile:ReviewedAfflictionStageProfile,application:ReviewedAfflictionApplication,boundary:ReviewedAfflictionBoundary,snapshot:RuleSnapshot<Combatant[]>)=>
 {readonly originTraits:readonly string[];readonly ordinaryRollAuthorized:true;
  /** Independent treatment work and practitioner state supplied by the native
   * activity owner, never reconstructed from a saved treatment receipt. */
  readonly treatment?:{readonly work:TreatmentWork;readonly practitioner:Combatant}}|undefined;
type Result={status:'completed'|'replayed';value:ReviewedAfflictionEncounter}|{status:'rejected';value:ReviewedAfflictionEncounter;reason:string};
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid affliction receipt evidence');return v;};
const actionId='boundary:reviewed-affliction';
const key=(a:ReviewedAfflictionApplication)=>JSON.stringify([a.state.definitionId,a.state.instanceId,a.originId,a.recipientId]);
const sourceOf=(p:ReviewedAfflictionStageProfile):RuleSource=>({id:p.sourceId,kind:'creature',name:p.sourceId});
const requestFor=(p:ReviewedAfflictionStageProfile,b:ReviewedAfflictionBoundary):ActionRequest=>({
 id:b.id,actorId:b.recipientId,actionId,targetIds:[b.recipientId],
 choices:{sourceId:p.sourceId,sourceFingerprint:p.sourceFingerprint,boundary:json(b)}
});
/** The existing receipt history binds a continuing instance to its last
 * committed transition. Initial exposure still requires independent owner
 * authority. Saved receipts must undergo native replay validation at load. */
function assertCurrent(value:ReviewedAfflictionEncounter,applicationKey:string){
 const changes=value.snapshot.receipts.flatMap(r=>r.changes.filter(c=>(c.type==='affliction.stage'||c.type==='affliction.exposure')&&c.data.applicationKey===applicationKey));
 const last=changes.at(-1);
 if(last&&!equalJson(last.data.after,json(value.application)))throw Error('Affliction application differs from last committed transition');
}
/** Single boundary transaction, no action debit. Replay returns the current
 * envelope without a roll, even after recovery. No implicit catch-up loop:
 * the native clock owner must settle the earliest outstanding boundary first. */
export function commitReviewedAfflictionBoundary(value:ReviewedAfflictionEncounter,expectedRevision:number,
 profile:ReviewedAfflictionStageProfile,boundary:ReviewedAfflictionBoundary,clock:ReviewedAfflictionClock,
 authorize:ReviewedAfflictionBoundaryAuthority,random:RandomSource):Result{
 const reject=(reason:string):Result=>({status:'rejected',value,reason});
 try{
  validateReviewedAfflictionStageProfile(profile);
  if(value.snapshot.pending)return reject('Another transaction is pending');
  const request=requestFor(profile,boundary);
  const replay=findReceipt(value.snapshot,request);
  if(replay){
   const change=replay.changes.find(c=>c.type==='affliction.stage');
   if(replay.status!=='completed'||!change||typeof change.data.applicationKey!=='string')return reject('Invalid affliction receipt');
   assertCurrent(value,change.data.applicationKey);
   return {status:'replayed',value};
  }
  if(value.snapshot.revision!==expectedRevision)return reject('Stale encounter revision');
  const app=value.application;
  if(!app)return reject('Missing current affliction application');
  const applicationKey=key(app);
  assertCurrent(value,applicationKey);
  const event=campaignElapsedEvent(clock.campaign,clock.active,clock.previousSeconds);
  if(!event)return reject('Missing or reversed campaign clock');
  const due=planReviewedAfflictionBoundary(profile,app,event.nowSeconds);
  if(!due||!equalJson(json(due),json(boundary)))return reject('Stale or premature affliction boundary');
  const recipient=value.snapshot.state.find(a=>a.id===app.recipientId);
  if(!recipient||recipient.defeated||new Set(value.snapshot.state.map(a=>a.id)).size!==value.snapshot.state.length||
     explicitEffectTraitImmunities(recipient,['disease']).length)return reject('Unsupported affliction recipient');
  const authority=authorize(profile,app,due,value.snapshot);
  if(!authority||authority.ordinaryRollAuthorized!==true||!Array.isArray(authority.originTraits))return reject('Missing affliction boundary authority');
  if(due.kind==='onset'&&authority.treatment)return reject('Treatment requires an ongoing save boundary');
  const events:RuleEvent[]=[];
  let degree:import('../effects/afflictions').SaveDegree|undefined;
  if(due.kind==='save'){
   if(!Number.isSafeInteger(recipient.saves?.fortitude))return reject('Missing native Fortitude statistic');
   const traits=['disease',...(profile.definition.virulent?['virulent']:[])];
   const treatmentTarget={definition:profile.definition,state:app.state,recipientId:app.recipientId,originId:app.originId,dc:due.dc};
   const treatment=authority.treatment?resolveAfflictionTreatment(treatmentTarget,authority.treatment.practitioner,authority.treatment.work,[],recipient):undefined;
   if(authority.treatment&&!treatment)return reject('Invalid independently authorized treatment');
   // Work must finish before the exact due save, and after the previous
   // stage boundary (including onset), not during an earlier stage.
   const prior=value.snapshot.receipts.flatMap(r=>r.changes.filter(c=>c.type==='affliction.stage'&&c.data.applicationKey===applicationKey)).at(-1);
   if(treatment&&prior&&typeof prior.data.dueAt==='number'&&treatment.startedAt<prior.data.dueAt)return reject('Treatment predates the current stage');
   const modifiers=afflictionTreatmentModifiers(treatmentTarget,treatment);
   const stage=profile.definition.stages[app.state.stage-1];
   const affliction={kind:'stage' as const,intervalSeconds:stage.intervalSeconds*(stage.intervalDie??1)};
   const preflight=resolveEffectSave(recipient,'fortitude',traits,modifiers,authority.originTraits,undefined,{nowSeconds:due.dueAt},affliction);
   if(preflight.issues.length||!Number.isSafeInteger(preflight.total))return reject('Unresolved native Fortitude contributions');
   const natural=checkedDie(dieRollerFromRandom(random),20);
   const check=resolveRolledEffectSave(recipient,'fortitude',natural,due.dc,traits,modifiers,authority.originTraits,{effectClock:{nowSeconds:due.dueAt},affliction});
   if(!Number.isSafeInteger(check.rollTotal)||check.issues.length)return reject('Unresolved native Fortitude save');
   degree=afflictionTreatmentDegree(treatmentTarget,treatment,check.degree);
   events.push({id:request.id+':save',transactionId:request.id,type:'check.degree',actorId:recipient.id,actionId,targetIds:[recipient.id],
    data:{subjectId:recipient.id,statistic:'fortitude',natural,total:check.rollTotal,dc:due.dc,degree,dueAt:due.dueAt,sourceId:profile.sourceId,...(treatment?{treatment:json(treatment)}:{})}});
  }
  const next=settleReviewedAfflictionBoundary(profile,value.snapshot.state,app,{boundaryId:due.id,nowSeconds:due.dueAt,...(degree!==undefined?{degree}:{})});
  const result=commitResolution(value.snapshot,next.combatants,request,{events,trace:[],changes:[{
   id:request.id+':stage',type:'affliction.stage',entityId:recipient.id,source:sourceOf(profile),
   data:{applicationKey,before:json(app),after:json(next.application),dueAt:due.dueAt,observedAt:event.nowSeconds,reason:next.reason}
  }]},'completed');
  return {status:'completed',value:{snapshot:result.snapshot,application:next.application}};
 }catch(e){return reject(e instanceof Error?e.message:String(e));}
}
