import './primitive-affliction-treatment.cases.mjs';
import assert from 'node:assert/strict';
import {readReviewedAfflictionProfiles} from '../scripts/primitive-reviewed-affliction-stages.mjs';
import {planReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionStages.ts';
import {commitReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionTransactions.ts';
import {commitResolution} from '../src/lib/rules/core/transactions.ts';
import {prepareReviewedAfflictionExposure,projectReviewedAfflictionCheckpoint,reviewedAfflictionCensus} from '../src/lib/rules/integration/reviewedAfflictionCheckpoint.ts';
const profiles=readReviewedAfflictionProfiles();
const actor=(id,conditions=[])=>({id,name:id,level:5,side:'pc',currentHp:40,maxHp:40,tempHp:0,conditions,defeated:false});
const initial=[actor('origin'),actor('target',[{name:'Enfeebled',value:3,sourceId:'other',applicationId:'other-application'}]),actor('other')];
const clockAt=seconds=>({campaign:{activeSessionId:'session',completedSessions:[]},active:{sessionId:'session',clock:{totalMinutes:seconds/60}},previousSeconds:0});
const allow=()=>({ordinaryRollAuthorized:true,originTraits:[]});
const noRoll={next:()=>{throw Error('Unexpected draw');}};
import {decodeEncounterCheckpoint,loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint.ts';
import {validateEffectCheckpointInventory} from '../src/lib/rules/effects/effectComponentState.ts';
for(const p of profiles){
 const before={revision:0,receipts:[],state:initial.map(a=>({...a,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,saves:{fortitude:50,reflex:0,will:0},weapons:[]}))};
 const exposure={before,request:{id:'codec-exposure',actionId:'fixture-native-exposure',actorId:'origin',targetIds:['target']},originId:'origin',recipientId:'target',instanceId:'codec',nowSeconds:0,degree:'failure',...(p.rolledOnset?{onsetRoll:1}:{})};
 const exposed=prepareReviewedAfflictionExposure(p,exposure);
 let snapshot=commitResolution(before,exposed.combatants,exposure.request,{changes:[exposed.change],events:[],trace:[]},'completed').snapshot;
 let application=exposed.application;
 const history={profile:p,exposure,boundaries:[]};
 const census=reviewedAfflictionCensus([history]),authority={components:[],censuses:[census]};
 const args=[...Array(12).fill(undefined),authority];
 const checkpoint=()=>({version:1,identity:'affliction-codec',snapshot,ownerId:'origin',round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active',effectComponents:projectReviewedAfflictionCheckpoint(snapshot,[history]).components});
 const storage={value:null,getItem(){return this.value;},setItem(_k,v){this.value=v;},removeItem(){this.value=null;}};
 const roundTrip=()=>{
  const cp=checkpoint();
  saveEncounterCheckpoint(storage,'key',cp,...args);
  const loaded=loadEncounterCheckpoint(storage,'key',cp.identity,...args);
  assert.equal(loaded.status,'loaded',JSON.stringify(loaded));assert.deepEqual(loaded.value,JSON.parse(JSON.stringify(cp)));
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(cp),cp.identity,...Array(12).fill(undefined),{components:[]}),/Missing historical/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(cp),cp.identity),/authoritative component/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(cp),cp.identity,...Array(12).fill(undefined),{components:[],censuses:[reviewedAfflictionCensus([])]}),/census/);
  assert.throws(()=>validateEffectCheckpointInventory(snapshot,[],cp.effectComponents,{components:[],censuses:[census,census]}),/duplicate/);
  if(cp.effectComponents.length){
   const forged=structuredClone(cp);forged.effectComponents[0].value.state.stage=99;
   assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(forged),cp.identity,...args),/differs/);
  }
 };
 roundTrip();
 while(application){
  const b=planReviewedAfflictionBoundary(p,application,application.state.nextSaveAt),clock=clockAt(b.dueAt);
  history.boundaries.push({before:snapshot,boundary:b,clock,authorize:allow,...(b.kind==='save'?{natural:20}:{})});
  const result=commitReviewedAfflictionBoundary({snapshot,application},snapshot.revision,p,b,clock,allow,b.kind==='save'?{next:()=>0.99}:noRoll);
  assert.equal(result.status,'completed',JSON.stringify(result));
  snapshot=result.value.snapshot;application=result.value.application;
  roundTrip();
 }
 assert.deepEqual(checkpoint().effectComponents,[]);
 const pending={...snapshot,pending:{changes:[{type:'affliction.exposure'}]}};
 assert.throws(()=>validateEffectCheckpointInventory(pending,[],undefined),/Pending composed/);
}
console.log('Native encounter save/load admits independent historical affliction censuses and rejects missing, forged and pending components across all eight profiles');

import {readReviewedAfflictionExposureBindings} from '../scripts/primitive-reviewed-affliction-stages.mjs';
import {prepareReviewedStrikeExposure} from '../src/lib/rules/integration/reviewedAfflictionExposure.ts';
const links=readReviewedAfflictionExposureBindings();
assert.equal(links.bindings.length,6);assert.equal(links.blocked.length,2);
assert.deepEqual(links.blocked.map(b=>b.reason).sort(),['area-cling-and-exposure-order-unbound','attach-co-rider-order-unbound']);
for(const binding of links.bindings){
 const p=profiles.find(p=>p.sourceId===binding.sourceId);
 const before={revision:0,receipts:[],state:initial.map(a=>({...a,saves:{fortitude:0,reflex:0,will:0},weapons:a.id==='origin'?[{id:'runtime-weapon'}]:[]}))};
 const request={id:'strike-exposure',actionId:'basic:strike',actorId:'origin',targetIds:['target']};
 const instance={id:request.id,rootId:request.id,mode:'ordinary',actorId:request.actorId,actionId:request.actionId};
 const attackEvent={id:'hit',type:'check.after',transactionId:request.id,actorId:'origin',actionId:request.actionId,instance,targetIds:['target'],data:{kind:'attack',weaponId:'runtime-weapon',degree:'success'}};
 const workingState=before.state.map(a=>a.id==='target'?{...a,currentHp:35}:a);
 const input={before,workingState,request,instance,attackEvent,recipientId:'target',runtimeWeaponId:'runtime-weapon',clock:clockAt(0),consumed:new Set()};
 const auth=(b,i)=>b.weaponId===binding.weaponId&&i.runtimeWeaponId==='runtime-weapon'?allow():undefined;
 assert.equal(prepareReviewedStrikeExposure(p,binding,{...input,attackEvent:{...attackEvent,data:{...attackEvent.data,degree:'failure'}}},auth,noRoll),null);
 assert.throws(()=>prepareReviewedStrikeExposure(p,binding,input,()=>undefined,noRoll),/authority/);
 assert.throws(()=>prepareReviewedStrikeExposure(p,{...binding,sourceFingerprint:'f'.repeat(64)},input,auth,noRoll),/Unbound/);
 const immune={...input,workingState:workingState.map(a=>a.id==='target'?{...a,immunities:['disease']}:a)};
 assert.equal(prepareReviewedStrikeExposure(p,binding,immune,auth,noRoll),null);
 let rolls=0;
 const result=prepareReviewedStrikeExposure(p,binding,input,auth,{next:()=>{rolls++;return 0;}});
 assert.equal(rolls,p.rolledOnset?2:1);
 assert.equal(result.event.data.degree,'criticalFailure');
 assert.equal(result.event.data.dc,p.save.dc);assert.equal(result.combatants[1].currentHp,35);
 assert.equal(result.application.state.stage,2);
 assert.equal(prepareReviewedStrikeExposure(p,binding,{...input,consumed:new Set([result.key])},auth,noRoll),null);
 const snapshot=commitResolution(before,result.combatants,request,{changes:[result.change],events:[attackEvent,result.event],trace:[]},'completed').snapshot;
 const history={profile:p,exposure:result.evidence,boundaries:[]};
 assert.equal(projectReviewedAfflictionCheckpoint(snapshot,[history]).active.length,1);
 const wrong=structuredClone(snapshot);wrong.receipts[0].events[0].data.degree='failure';
 assert.throws(()=>projectReviewedAfflictionCheckpoint(wrong,[history]),/inconsistent/);
 const high={...input,workingState:workingState.map(a=>a.id==='target'?{...a,saves:{...a.saves,fortitude:50}}:a)};
 rolls=0;const resisted=prepareReviewedStrikeExposure(p,binding,high,auth,{next:()=>{rolls++;return 0.99;}});
 assert.equal(rolls,1);assert.equal(resisted.application,null);
}
console.log('Six exact published Strike exposure links bind native post-hit selection and private save/onset settlement; two compound triggers remain explicit');

import {commitNextReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionCheckpoint.ts';
import {selectNextElapsedBoundary} from '../src/lib/rules/effects/elapsedBoundaries.ts';
import {advanceEffectGroups} from '../src/lib/rules/effects/effectGroups.ts';
const durationGroup=(id,due)=>({id,ownerId:'target',sourceId:'test-duration',duration:{kind:'elapsed',expiresAtSeconds:due},members:[]});
assert.equal(selectNextElapsedBoundary([],[],0,0),null);
assert.equal(selectNextElapsedBoundary([],[{id:'z',dueAt:6},{id:'a',dueAt:6}],6,0).id,'a');
assert.throws(()=>selectNextElapsedBoundary([],[{id:'a',dueAt:6},{id:'a',dueAt:12}],12,0),/duplicate/);
assert.throws(()=>selectNextElapsedBoundary([durationGroup('expired',6)],[],12,12),/cursor passed/);
{
 const p=profiles.find(p=>!p.rolledOnset&&!p.definition.onsetSeconds);
 let snapshot={revision:0,receipts:[],state:initial.map(a=>({...a,saves:{fortitude:50,reflex:0,will:0},weapons:[]}))};
 const histories=[];
 for(const instanceId of ['second','first']){
  const before=snapshot,request={id:'expose:'+instanceId,actionId:'fixture-native-exposure',actorId:'origin',targetIds:['target']};
  const exposure={before,request,originId:'origin',recipientId:'target',instanceId,nowSeconds:0,degree:'failure'};
  const exposed=prepareReviewedAfflictionExposure(p,exposure);
  snapshot=commitResolution(snapshot,exposed.combatants,request,{changes:[exposed.change],events:[],trace:[]},'completed').snapshot;
  histories.push({profile:p,exposure,boundaries:[]});
 }
 const clock={campaign:{activeSessionId:null,completedSessions:[{sessionId:'finished',gameTime:{elapsedSeconds:0,downtimeDays:3}}]},active:undefined,previousSeconds:0};
 let groups=[durationGroup('early',6),durationGroup('same-time',86400),durationGroup('same-time-two',86400),durationGroup('later',172800)];
 let r=commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,clock,allow,noRoll);
 assert.equal(r.status,'expiration-required');assert.equal(r.boundary.dueAt,6);assert.equal(r.snapshot,snapshot);
 groups=advanceEffectGroups(groups,r.boundary.event).active;
 r=commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,{...clock,previousSeconds:6},allow,noRoll);
 assert.equal(r.status,'expiration-required');assert.equal(r.boundary.dueAt,86400);assert.equal(r.boundary.cleanup.length,2);
 groups=advanceEffectGroups(groups,r.boundary.event).active;
 const dueClock={...clock,previousSeconds:86400};
 assert.equal(commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,{...dueClock,campaign:{...clock.campaign,activeSessionId:'missing'}},allow,noRoll).status,'rejected');
 assert.equal(commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision+1,histories,groups,dueClock,allow,noRoll).status,'rejected');
 assert.equal(commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories.slice(1),groups,dueClock,allow,noRoll).status,'rejected');
 assert.equal(commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,dueClock,()=>undefined,noRoll).status,'rejected');
 for(let i=0;i<2;i++){
  const before=snapshot;
  r=commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,dueClock,allow,{next:()=>0.99});
  assert.equal(r.status,'completed',JSON.stringify(r));assert.equal(r.boundary.dueAt,86400);
  assert.equal(r.application,null);
  const id=JSON.parse(r.boundary.id)[3];
  histories.find(h=>h.exposure.instanceId===id).boundaries.push({before,boundary:r.boundary,clock:dueClock,authorize:allow,natural:20});
  snapshot=r.snapshot;
 }
 assert.equal(projectReviewedAfflictionCheckpoint(snapshot,histories).active.length,0);
 r=commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,dueClock,allow,noRoll);
 assert.equal(r.status,'expiration-required');assert.equal(r.boundary.dueAt,172800);
 groups=advanceEffectGroups(groups,r.boundary.event).active;
 assert.equal(commitNextReviewedAfflictionBoundary(snapshot,snapshot.revision,histories,groups,{...clock,previousSeconds:172800},allow,noRoll).status,'idle');
}
console.log('Campaign downtime and simultaneous elapsed effects share one chronological boundary selection; no rolls until earlier expiry is settled');
