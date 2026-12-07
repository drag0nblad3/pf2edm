// Candidate for the shared effect-component checkpoint contract. All history
// evidence comes from independently replayed native transactions, never the
// serialized component or its own receipt assertions.
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,Json,StateChange,RuleEvent,RandomSource} from '../core/contracts';
import {equalJson,isJson} from '../core/predicates';
import {findReceipt,type RuleSnapshot} from '../core/transactions';
import type {EffectGroup} from '../effects/effectGroups';
import {selectNextElapsedBoundary} from '../effects/elapsedBoundaries';
import {validateEffectComponentState,type EffectComponentBinding,type EffectComponentState,type EffectComponentCensus} from '../effects/effectComponentState';
import type {SaveDegree} from '../effects/afflictions';
import {campaignElapsedEvent} from '../../campaigns/campaignElapsedTime';
import {planReviewedAfflictionBoundary,settleReviewedAfflictionStage,type ReviewedAfflictionApplication,type ReviewedAfflictionStageProfile,type ReviewedAfflictionBoundary} from './reviewedAfflictionStages';
import {commitReviewedAfflictionBoundary,type ReviewedAfflictionClock,type ReviewedAfflictionBoundaryAuthority} from './reviewedAfflictionTransactions';
type Snapshot=RuleSnapshot<Combatant[]>;
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid affliction checkpoint evidence');return v;};
const same=(a:unknown,b:unknown)=>equalJson(json(a),json(b));
const key=(sourceId:string,instanceId:string,originId:string,recipientId:string)=>JSON.stringify([sourceId,instanceId,originId,recipientId]);
const appKey=(a:ReviewedAfflictionApplication)=>key(a.state.definitionId,a.state.instanceId,a.originId,a.recipientId);
const markerTypes=new Set(['affliction.exposure','affliction.stage']);
export interface ReviewedAfflictionExposureEvidence {
 readonly request:ActionRequest;
 readonly before:Snapshot;
 readonly originId:string;
 readonly recipientId:string;
 readonly instanceId:string;
 readonly nowSeconds:number;
 readonly degree:SaveDegree;
 readonly onsetRoll?:number;
 /** Independently replayed parent working state at the exact exposure site. */
 readonly workingState?:Combatant[];
 readonly trigger?:RuleEvent;
}
/** Prepare the private exposure mutation/marker for the actual native action
 * owner. The owner must independently prove exposure eligibility, save and
 * onset RNG, and atomically commit the marker with all other action changes.
 * This helper does not authorize an arbitrary exposure request. */
export function prepareReviewedAfflictionExposure(profile:ReviewedAfflictionStageProfile,e:ReviewedAfflictionExposureEvidence){
 if(e.before.pending||e.request.actorId!==e.originId||!e.request.targetIds.includes(e.recipientId)||
    !e.before.state.some(a=>a.id===e.originId&&!a.defeated)||!e.before.state.some(a=>a.id===e.recipientId&&!a.defeated))
  throw Error('Unbound reviewed affliction exposure');
 if((e.workingState===undefined)!==(e.trigger===undefined)||e.trigger&&e.trigger.transactionId!==e.request.id)throw Error('Incomplete affliction trigger evidence');
 const result=settleReviewedAfflictionStage(profile,e.workingState??e.before.state,{kind:'expose',originId:e.originId,recipientId:e.recipientId,instanceId:e.instanceId,nowSeconds:e.nowSeconds,degree:e.degree,...(e.onsetRoll===undefined?{}:{onsetRoll:e.onsetRoll})});
 const applicationKey=key(profile.sourceId,e.instanceId,e.originId,e.recipientId);
 const change:StateChange={id:JSON.stringify([e.request.id,applicationKey,'exposure']),type:'affliction.exposure',entityId:e.recipientId,
  source:{id:profile.sourceId,kind:'creature',name:profile.sourceId},
  data:{applicationKey,sourceFingerprint:profile.sourceFingerprint,nowSeconds:e.nowSeconds,degree:e.degree,onsetRoll:e.onsetRoll??null,after:json(result.application),...(e.trigger?{trigger:json(e.trigger)}:{})}};
 return {...result,change};
}
export interface ReviewedAfflictionBoundaryEvidence {
 readonly before:Snapshot;
 readonly boundary:ReviewedAfflictionBoundary;
 readonly clock:ReviewedAfflictionClock;
 readonly authorize:ReviewedAfflictionBoundaryAuthority;
 /** Independent replay evidence for the actual natural d20, not read from
  * the saved checkpoint receipt. No die is legal for onset. */
 readonly natural?:number;
}
export interface ReviewedAfflictionHistory {
 readonly profile:ReviewedAfflictionStageProfile;
 readonly exposure:ReviewedAfflictionExposureEvidence;
 readonly boundaries:readonly ReviewedAfflictionBoundaryEvidence[];
}
function requirePrefix(snapshot:Snapshot,before:Snapshot){
 if(before.pending||!Number.isSafeInteger(before.revision)||before.revision<0||before.revision>=snapshot.revision||
    !same(before.receipts,snapshot.receipts.filter(r=>r.revision<=before.revision)))throw Error('Affliction replay prefix differs from native history');
}
function receiptRows(snapshot:Snapshot,applicationKey:string){
 return snapshot.receipts.flatMap(receipt=>receipt.changes.filter(c=>markerTypes.has(c.type)&&c.data.applicationKey===applicationKey).map(change=>({receipt,change})));
}
/** Independently replay every transition, including recovered or resisted
 * instances. Never use a saved before/after field as the next application. */
export function deriveReviewedAfflictionApplication(snapshot:Snapshot,history:ReviewedAfflictionHistory):ReviewedAfflictionApplication|null{
 const {profile,exposure,boundaries}=history;
 requirePrefix(snapshot,exposure.before);
 const prepared=prepareReviewedAfflictionExposure(profile,exposure);
 const applicationKey=String(prepared.change.data.applicationKey);
 const rows=receiptRows(snapshot,applicationKey),activation=findReceipt(snapshot,exposure.request);
 if(!activation||activation.status!=='completed'||activation.revision!==exposure.before.revision+1||
    rows.length!==boundaries.length+1||rows[0].receipt.request.id!==activation.request.id||
    !same(rows[0].change,prepared.change)||exposure.trigger&&!activation.events.some(e=>same(e,exposure.trigger)))throw Error('Missing or inconsistent affliction exposure receipt');
 let application=prepared.application,previousRevision=activation.revision,previousObserved=exposure.nowSeconds;
 for(const [index,e] of boundaries.entries()){
  if(!application||e.before.revision<previousRevision)throw Error('Invalid affliction boundary sequence');
  requirePrefix(snapshot,e.before);
  const event=campaignElapsedEvent(e.clock.campaign,e.clock.active,e.clock.previousSeconds);
  if(!event||event.nowSeconds<previousObserved)throw Error('Reversed affliction replay clock');
  if(e.boundary.kind==='onset'?e.natural!==undefined:!Number.isSafeInteger(e.natural)||e.natural!<1||e.natural!>20)
   throw Error('Invalid independent affliction roll evidence');
  let draws=0;
  const replay=commitReviewedAfflictionBoundary({snapshot:e.before,application},e.before.revision,profile,e.boundary,e.clock,e.authorize,
   {next:()=>{if(e.natural===undefined||draws++)throw Error('Unexpected affliction replay draw');return (e.natural-0.5)/20;}});
  const row=rows[index+1];
  if(replay.status!=='completed'||draws!==Number(e.boundary.kind==='save')||row.receipt.revision!==e.before.revision+1||
     !same(replay.value.snapshot.receipts.at(-1),row.receipt))throw Error('Affliction boundary replay differs from native receipt');
  application=replay.value.application;previousRevision=row.receipt.revision;previousObserved=event.nowSeconds;
 }
 return application;
}
const groupFor=(a:ReviewedAfflictionApplication):EffectGroup=>{
 const id=JSON.stringify(['affliction',appKey(a)]);
 return {id,ownerId:a.originId,sourceId:a.state.definitionId,duration:{kind:'until-removed'},
  members:[{kind:'other',entityId:a.recipientId,occurrenceId:appKey(a)}]};
};
export interface ReviewedAfflictionCheckpointProjection {
 readonly groups:readonly EffectGroup[];
 readonly components:readonly EffectComponentState[];
 readonly bindings:readonly EffectComponentBinding<Combatant[]>[];
 readonly active:readonly {profile:ReviewedAfflictionStageProfile;application:ReviewedAfflictionApplication}[];
}
/** Project parents and components from a complete, independently supplied
 * history census. Even an empty active inventory checks historical markers.
 * The production checkpoint owner must publish these parents alongside other
 * native groups and validate all ordinary actor/receipt state independently. */
export function projectReviewedAfflictionCheckpoint(snapshot:Snapshot,histories:readonly ReviewedAfflictionHistory[]):ReviewedAfflictionCheckpointProjection{
 if(snapshot.pending)throw Error('Pending afflictions require working component authority');
 const keys=new Set<string>(),groups:EffectGroup[]=[],components:EffectComponentState[]=[],bindings:EffectComponentBinding<Combatant[]>[]=[],active:{profile:ReviewedAfflictionStageProfile;application:ReviewedAfflictionApplication}[]=[];
 for(const history of histories){
  const {profile,exposure}=history,k=key(profile.sourceId,exposure.instanceId,exposure.originId,exposure.recipientId);
  if(keys.has(k))throw Error('Duplicate affliction history');keys.add(k);
  const application=deriveReviewedAfflictionApplication(snapshot,history);
  if(!application)continue;
  const group=groupFor(application);
  const binding:EffectComponentBinding<Combatant[]>={groupId:group.id,ownerId:group.ownerId,sourceId:group.sourceId,componentId:'affliction.lifecycle',kind:'affliction-stage',
   derive:current=>{const derived=deriveReviewedAfflictionApplication(current,history);if(!derived)throw Error('Affliction parent no longer active');return json(derived);}};
  groups.push(group);bindings.push(binding);
  components.push({groupId:binding.groupId,ownerId:binding.ownerId,sourceId:binding.sourceId,componentId:binding.componentId,kind:binding.kind,value:json(application)});
  active.push({profile,application});
 }
 if(snapshot.receipts.some(r=>r.changes.some(c=>markerTypes.has(c.type)&&(typeof c.data.applicationKey!=='string'||!keys.has(c.data.applicationKey)))))
  throw Error('Incomplete affliction history census');
 return {groups,components,bindings,active};
}
export function validateReviewedAfflictionCheckpoint(snapshot:Snapshot,savedGroups:readonly EffectGroup[],savedComponents:readonly EffectComponentState[],histories:readonly ReviewedAfflictionHistory[]){
 const expected=projectReviewedAfflictionCheckpoint(snapshot,histories);
 if(!same(savedGroups,expected.groups))throw Error('Saved affliction parent inventory differs from authoritative state');
 validateEffectComponentState(snapshot,savedGroups,savedComponents,{components:expected.bindings});
 return expected;
}
/** Choose the next global due boundary from reconstructed active state. Stable
 * ID order breaks same-time ties; the native scheduler still owns all other
 * elapsed effects and must commit a boundary before planning the next. */
export function nextReviewedAfflictionBoundary(active:ReviewedAfflictionCheckpointProjection['active'],clock:ReviewedAfflictionClock){
 const event=campaignElapsedEvent(clock.campaign,clock.active,clock.previousSeconds);
 if(!event)throw Error('Missing or reversed campaign clock');
 if(new Set(active.map(e=>appKey(e.application))).size!==active.length)throw Error('Duplicate active affliction application');
 const due=active.flatMap(e=>{const boundary=planReviewedAfflictionBoundary(e.profile,e.application,event.nowSeconds);return boundary?[{...e,boundary}]:[];});
 return due.sort((a,b)=>a.boundary.dueAt-b.boundary.dueAt||(a.boundary.id<b.boundary.id?-1:a.boundary.id>b.boundary.id?1:0))[0]??null;
}

/** The codec invokes this on the decoded snapshot, not a previously projected
 * or saved inventory. A complete independent history is required even after recovery. */
export function reviewedAfflictionCensus(histories:readonly ReviewedAfflictionHistory[]):EffectComponentCensus<Combatant[]>{
 return {kind:'affliction-stage',derive:snapshot=>projectReviewedAfflictionCheckpoint(snapshot,histories)};
}

/** The campaign owner supplies the complete native group and independently
 * replayed affliction census. Never advance past another due effect, even
 * when an affliction save would otherwise be legal. Publish the returned
 * native snapshot and component census atomically, then plan again. */
export function commitNextReviewedAfflictionBoundary(snapshot:Snapshot,expectedRevision:number,histories:readonly ReviewedAfflictionHistory[],
 otherGroups:readonly EffectGroup[],clock:ReviewedAfflictionClock,authorize:ReviewedAfflictionBoundaryAuthority,random:RandomSource){
 const reject=(reason:string)=>({status:'rejected' as const,snapshot,reason});
 try{
  if(snapshot.revision!==expectedRevision||snapshot.pending)return reject('Stale or pending elapsed transaction');
  const event=campaignElapsedEvent(clock.campaign,clock.active,clock.previousSeconds);
  if(!event)return reject('Missing or reversed campaign clock');
  const projection=projectReviewedAfflictionCheckpoint(snapshot,histories);
  const due=nextReviewedAfflictionBoundary(projection.active,clock);
  const selected=selectNextElapsedBoundary([...otherGroups,...projection.groups],due?[{id:due.boundary.id,dueAt:due.boundary.dueAt}]:[],event.nowSeconds,clock.previousSeconds);
  if(!selected)return {status:'idle' as const,snapshot};
  if(selected.kind==='expiration')return {status:'expiration-required' as const,snapshot,boundary:selected};
  if(!due||selected.id!==due.boundary.id)return reject('Missing selected component boundary');
  const result=commitReviewedAfflictionBoundary({snapshot,application:due.application},expectedRevision,due.profile,due.boundary,clock,authorize,random);
  if(result.status!=='completed')return reject(result.status==='rejected'?result.reason:'Unexpected boundary replay');
  // The native receipt provides the outcome, not independent replay authority.
  // A live owner retains the original authorized clock/roll evidence separately.
  return {status:'completed' as const,snapshot:result.value.snapshot,application:result.value.application,boundary:due.boundary,profile:due.profile};
 }catch(e){return reject(e instanceof Error?e.message:String(e));}
}
