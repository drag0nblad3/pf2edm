import {readReviewedVenomProfiles} from '../scripts/primitive-reviewed-venom.mjs';
import {planAfflictionStageOperations,rollAfflictionStageDamage,afflictionBoundaryRequiresSave,enhancedAfflictionRecovery} from '../src/lib/rules/integration/afflictionComposition.ts';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readReviewedAfflictionProfiles,materializeReviewedAffliction} from '../scripts/primitive-reviewed-affliction-stages.mjs';
import {settleReviewedAfflictionStage,validateReviewedAfflictionStageProfile,planReviewedAfflictionBoundary,settleReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionStages.ts';
const profiles=readReviewedAfflictionProfiles();
assert.equal(profiles.length,8);
const actor=(id,conditions=[])=>({id,name:id,level:5,side:'pc',currentHp:40,maxHp:40,tempHp:0,conditions,defeated:false});
const otherGrant={name:'Enfeebled',value:3,sourceId:'other',applicationId:'other-application'};
const initial=[actor('origin'),actor('target',[otherGrant]),actor('other')];
for(const p of profiles.filter(p=>!p.rolledOnset&&!p.definition.onsetSeconds)){
 const baseline=JSON.stringify(initial);
 assert.equal(p.save.dc,23);assert.deepEqual(p.definition.stages.map(s=>s.intervalSeconds),[86400,86400,86400]);
 const expose=degree=>settleReviewedAfflictionStage(p,initial,{kind:'expose',originId:'origin',recipientId:'target',instanceId:'test',nowSeconds:100,degree});
 assert.equal(expose('success').application,null);
 let r=expose('failure');assert.equal(r.application.state.stage,1);assert.deepEqual(r.combatants[1].conditions,[otherGrant]);
 const advance=(previous,time,degree)=>settleReviewedAfflictionStage(p,previous.combatants,{kind:'advance',application:previous.application,nowSeconds:time,degree});
 const values=result=>result.combatants[1].conditions.filter(c=>c.sourceId==='origin').map(c=>c.value);
 assert.deepEqual(values(advance(r,86499)),[]);
 r=advance(r,86500,'failure');assert.equal(r.application.state.stage,2);assert.deepEqual(values(r),[1]);
 const appId=r.combatants[1].conditions.find(c=>c.sourceId==='origin').applicationId;
 r=advance(r,172900,'failure');assert.equal(r.application.state.stage,3);assert.deepEqual(values(r),[2]);
 assert.equal(r.combatants[1].conditions.find(c=>c.sourceId==='origin').applicationId,appId);
 r=advance(r,259300,'success');assert.equal(r.application.state.stage,2);assert.deepEqual(values(r),[1]);
 r=advance(r,345700,'criticalSuccess');assert.equal(r.application,null);assert.deepEqual(r.combatants[1].conditions,[otherGrant]);
 assert.equal(r.combatants[2],initial[2]);assert.equal(JSON.stringify(initial),baseline);
 const critical=expose('criticalFailure');assert.equal(critical.application.state.stage,2);assert.deepEqual(values(critical),[1]);
 assert.throws(()=>validateReviewedAfflictionStageProfile({...p,definition:{...p.definition,stages:p.definition.stages.slice(1)}}),/Unsupported/);
 assert.throws(()=>validateReviewedAfflictionStageProfile({...p,grants:[[],[{...p.grants[1][0],name:'Sickened'}],p.grants[2]]}),/Invalid/);
}
const approval=JSON.parse(readFileSync(new URL('../scripts/primitive-affliction-stage-approvals.json',import.meta.url),'utf8'))[0];
const source=readFileSync(new URL('../data/pf2e-source/'+approval.archiveFile,import.meta.url),'utf8').trim().split('\n').map(JSON.parse).flatMap(r=>r.items??[]).find(x=>x.id===approval.sources[0].id);
assert.throws(()=>materializeReviewedAffliction({...source,name:'altered'},approval,approval.sources[0]),/Stale/);
assert.throws(()=>materializeReviewedAffliction(source,{...approval,save:{statistic:'fortitude',dc:99}},approval.sources[0]),/exactly match/);
assert.throws(()=>materializeReviewedAffliction(source,{...approval,stages:approval.stages.slice(1)},approval.sources[0]),/exactly match/);
console.log('Three reviewed source occurrences execute existing disease stages and stage-owned condition grants, including downgrade, recovery and unrelated source preservation');

assert.equal(profiles.filter(p=>p.rolledOnset).length,2);
for(const virulent of profiles.filter(p=>p.rolledOnset)){
assert.equal(virulent.save.dc,18);assert.equal(virulent.definition.virulent,true);
assert.deepEqual(virulent.rolledOnset,{dieSides:4,unitSeconds:86400});
const expose=(degree,onsetRoll)=>settleReviewedAfflictionStage(virulent,initial,{kind:'expose',originId:'origin',recipientId:'target',instanceId:'virulent-test',nowSeconds:100,degree,...(onsetRoll===undefined?{}:{onsetRoll})});
const advance=(r,time,degree)=>settleReviewedAfflictionStage(virulent,r.combatants,{kind:'advance',application:r.application,nowSeconds:time,...(degree===undefined?{}:{degree})});
const values=r=>r.combatants[1].conditions.filter(c=>c.sourceId==='origin').map(c=>c.value);
assert.equal(expose('success').application,null);
assert.throws(()=>expose('success',1),/onset roll/);
for(const roll of [undefined,0,5,1.5])assert.throws(()=>expose('failure',roll),/onset roll/);
for(const roll of [1,2,3,4]){
 const pending=expose('criticalFailure',roll),due=100+roll*86400;
 assert.equal(pending.application.state.stage,2);assert.equal(pending.application.state.onsetPending,true);
 assert.equal(pending.application.onsetRoll,roll);assert.equal(pending.application.state.nextSaveAt,due);
 assert.deepEqual(values(pending),[]);assert.deepEqual(values(advance(pending,due-1)),[]);
 assert.throws(()=>advance(pending,due,'success'),/timing/);
 assert.throws(()=>advance({...pending,application:{...pending.application,onsetRoll:5}},due),/onset roll/);
 assert.throws(()=>advance({...pending,application:{...pending.application,state:{...pending.application.state,nextSaveAt:due+1}}},due),/timing/);
 let active=advance(pending,due);
 assert.equal(active.application.state.onsetPending,false);assert.deepEqual(values(active),[2]);
 assert.equal(active.application.state.nextSaveAt,due+86400);
 assert.throws(()=>advance(active,due+1,'success'),/timing/);
 active=advance(active,due+86400,'success');assert.deepEqual(values(active),[2]);assert.equal(active.application.state.consecutiveSuccesses,1);
 active=advance(active,due+2*86400,'success');assert.deepEqual(values(active),[1]);assert.equal(active.application.state.consecutiveSuccesses,0);
 active=advance(active,due+3*86400,'criticalSuccess');assert.equal(active.application,null);assert.deepEqual(active.combatants[1].conditions,[otherGrant]);
}
let active=advance(expose('failure',1),86500);
active=advance(active,172900,'success');assert.equal(active.application.state.consecutiveSuccesses,1);
active=advance(active,259300,'failure');assert.equal(active.application.state.consecutiveSuccesses,0);assert.deepEqual(values(active),[2]);
active=advance(active,345700,'success');assert.deepEqual(values(active),[2]);
assert.throws(()=>validateReviewedAfflictionStageProfile({...virulent,definition:{...virulent.definition,onsetSeconds:86400}}),/Unsupported/);
}
const newApproval=JSON.parse(readFileSync(new URL('../scripts/primitive-affliction-stage-approvals.json',import.meta.url),'utf8'))[1];
const newSource=readFileSync(new URL('../data/pf2e-source/'+newApproval.archiveFile,import.meta.url),'utf8').trim().split('\n').map(JSON.parse).flatMap(r=>r.items??[]).find(x=>x.id===newApproval.sources[0].id);
assert.throws(()=>materializeReviewedAffliction(newSource,{...newApproval,virulent:undefined},newApproval.sources[0]),/Stale/);
assert.throws(()=>materializeReviewedAffliction(newSource,{...newApproval,onset:{...newApproval.onset,dieSides:6}},newApproval.sources[0]),/exactly match/);
console.log('Reviewed rolled onset and virulent progression reuse native stage lifecycle across every legal roll, with clock/authority rejection and unrelated grant preservation');

const fixed=profiles.filter(p=>p.definition.onsetSeconds!==undefined);
assert.deepEqual(fixed.map(p=>p.save.dc).sort((a,b)=>a-b),[17,27]);
for(const p of fixed){
 assert.equal(p.definition.onsetSeconds,86400);
 const expose=degree=>settleReviewedAfflictionStage(p,initial,{kind:'expose',originId:'origin',recipientId:'target',instanceId:'fixed',nowSeconds:100,degree});
 const advance=(r,nowSeconds,degree)=>settleReviewedAfflictionStage(p,r.combatants,{kind:'advance',application:r.application,nowSeconds,...(degree===undefined?{}:{degree})});
 const values=r=>r.combatants[1].conditions.filter(c=>c.sourceId==='origin').map(c=>c.value);
 assert.equal(expose('criticalSuccess').application,null);
 const pending=expose('failure');assert.equal(pending.application.state.nextSaveAt,86500);
 assert.equal(pending.application.onsetRoll,undefined);
 assert.deepEqual(values(advance(pending,86499)),[]);
 let active=advance(pending,86500);assert.deepEqual(values(active),[1]);
 active=advance(active,172900,'failure');assert.deepEqual(values(active),[2]);
 active=advance(active,259300,'criticalSuccess');assert.equal(active.application,null);assert.deepEqual(active.combatants[1].conditions,[otherGrant]);
}
console.log('Eight exact source profiles cover ordinary, fixed-onset and rolled-onset virulent diseases across archive packs; exact DC variants remain distinct');

for(const p of profiles){
 const onsetRoll=p.rolledOnset?1:undefined;
 let r=settleReviewedAfflictionStage(p,initial,{kind:'expose',originId:'origin',recipientId:'target',instanceId:'boundary',nowSeconds:100,degree:'failure',...(onsetRoll===undefined?{}:{onsetRoll})});
 const due=r.application.state.nextSaveAt;
 assert.equal(r.application.sourceFingerprint,p.sourceFingerprint);
 assert.equal(planReviewedAfflictionBoundary(p,r.application,due-1),null);
 const late=due+10*86400;
 const boundary=planReviewedAfflictionBoundary(p,r.application,late);
 assert.equal(boundary.dueAt,due);
 assert.equal(boundary.id,planReviewedAfflictionBoundary(p,r.application,due).id);
 assert.equal(boundary.kind,r.application.state.onsetPending?'onset':'save');
 if(boundary.kind==='save')assert.deepEqual([boundary.statistic,boundary.dc],['fortitude',p.save.dc]);
 assert.throws(()=>planReviewedAfflictionBoundary({...p,sourceFingerprint:'f'.repeat(64)},r.application,late),/Mismatched/);
 assert.throws(()=>settleReviewedAfflictionBoundary(p,r.combatants,r.application,{boundaryId:boundary.id,nowSeconds:due-1}),/premature/);
 const degree=boundary.kind==='save'?'failure':undefined;
 assert.throws(()=>settleReviewedAfflictionBoundary(p,r.combatants,r.application,{boundaryId:boundary.id,nowSeconds:late,...(degree===undefined?{degree:'failure'}:{})}),/outcome/);
 const input=JSON.stringify(r);
 const next=settleReviewedAfflictionBoundary(p,r.combatants,r.application,{boundaryId:boundary.id,nowSeconds:late,...(degree===undefined?{}:{degree})});
 assert.equal(JSON.stringify(r),input);
 assert.ok(next.application);
 assert.ok(next.application.state.nextSaveAt>due);
 assert.ok(next.application.state.nextSaveAt<late);
 assert.throws(()=>settleReviewedAfflictionBoundary(p,next.combatants,next.application,{boundaryId:boundary.id,nowSeconds:late,degree:'failure'}),/Stale/);
 const nextBoundary=planReviewedAfflictionBoundary(p,next.application,late);
 assert.notEqual(nextBoundary.id,boundary.id);
 assert.equal(nextBoundary.kind,'save');
 assert.equal(nextBoundary.dc,p.save.dc);
}
console.log('All reviewed afflictions expose distinct onset and save boundaries with exact source identity and stale receipt rejection, including overdue clock jumps');

import {commitReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionTransactions.ts';
const clockAt=seconds=>({campaign:{activeSessionId:'session',completedSessions:[]},active:{sessionId:'session',clock:{totalMinutes:seconds/60}},previousSeconds:0});
const allow=()=>({ordinaryRollAuthorized:true,originTraits:[]});
const noRoll={next:()=>{throw Error('Unexpected draw');}};
for(const p of profiles){
 // Native six-second campaign ticks, not a wall clock or raw due-time input.
 const onsetRoll=p.rolledOnset?1:undefined;
 const setup=settleReviewedAfflictionStage(p,initial.map(a=>({...a,saves:{fortitude:0,reflex:0,will:0},weapons:[]})),{kind:'expose',originId:'origin',recipientId:'target',instanceId:'transaction',nowSeconds:0,degree:'failure',...(onsetRoll===undefined?{}:{onsetRoll})});
 let value={snapshot:{revision:0,state:setup.combatants,receipts:[]},application:setup.application};
 let due=value.application.state.nextSaveAt;
 let b=planReviewedAfflictionBoundary(p,value.application,due);
 const input=JSON.stringify(value);
 assert.equal(commitReviewedAfflictionBoundary(value,0,p,b,clockAt(due-6),allow,noRoll).status,'rejected');
 assert.equal(commitReviewedAfflictionBoundary(value,1,p,b,clockAt(due),allow,noRoll).status,'rejected');
 assert.equal(commitReviewedAfflictionBoundary(value,0,p,b,clockAt(due),()=>undefined,noRoll).status,'rejected');
 assert.equal(commitReviewedAfflictionBoundary(value,0,p,b,{...clockAt(due),previousSeconds:due+6},allow,noRoll).status,'rejected');
 assert.equal(JSON.stringify(value),input);
 if(b.kind==='onset'){
  const applied=commitReviewedAfflictionBoundary(value,0,p,b,clockAt(due),allow,noRoll);
  assert.equal(applied.status,'completed',JSON.stringify(applied));assert.equal(applied.value.snapshot.receipts[0].events.length,0);
  assert.equal(commitReviewedAfflictionBoundary(applied.value,0,p,b,clockAt(due),allow,noRoll).status,'replayed');
  value=applied.value;due=value.application.state.nextSaveAt;b=planReviewedAfflictionBoundary(p,value.application,due);
 }
 assert.equal(b.kind,'save');
 let draws=0;
 const rng={next:()=>{draws++;return 0.99;}};
 // Use a high native modifier so all reviewed DC variants recover from stage one.
 value={...value,snapshot:{...value.snapshot,state:value.snapshot.state.map(a=>a.id==='target'?{...a,saves:{...a.saves,fortitude:50}}:a)}};
 const rev=value.snapshot.revision;
 const saved=commitReviewedAfflictionBoundary(value,rev,p,b,clockAt(due),allow,rng);
 assert.equal(saved.status,'completed',JSON.stringify(saved));assert.equal(draws,1);
 assert.equal(saved.value.application,null);
 const receipt=saved.value.snapshot.receipts.at(-1);
 assert.equal(receipt.events[0].data.degree,'criticalSuccess');
 assert.equal(receipt.events[0].data.dc,p.save.dc);
 assert.equal(receipt.events[0].data.natural,20);
 assert.equal(receipt.changes[0].data.after,null);
 assert.equal(receipt.changes[0].data.dueAt,due);
 assert.equal(saved.value.snapshot.revision,rev+1);
 assert.deepEqual(saved.value.snapshot.state[1].conditions,[otherGrant]);
 const replay=commitReviewedAfflictionBoundary(saved.value,rev,p,b,clockAt(due),()=>{throw Error('Replay authority');},noRoll);
 assert.equal(replay.status,'replayed');assert.equal(replay.value,saved.value);
 // Even an old whole application with the new snapshot must fail closed.
 const stale={...saved.value,application:value.application};
 assert.equal(commitReviewedAfflictionBoundary(stale,rev,p,b,clockAt(due),allow,noRoll).status,'rejected');
}
console.log('All eight reviewed afflictions settle campaign-clock onset/save transactions with native Fortitude, receipts and recovery replay');

import {commitResolution} from '../src/lib/rules/core/transactions.ts';
import {prepareReviewedAfflictionExposure,projectReviewedAfflictionCheckpoint,validateReviewedAfflictionCheckpoint,nextReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionCheckpoint.ts';
for(const p of profiles){
 const before={revision:0,receipts:[],state:initial.map(a=>({...a,saves:{fortitude:50,reflex:0,will:0},weapons:[]}))};
 const exposure={before,request:{id:'exposure',actionId:'fixture-native-exposure',actorId:'origin',targetIds:['target']},originId:'origin',recipientId:'target',instanceId:'checkpoint',nowSeconds:0,degree:'failure',...(p.rolledOnset?{onsetRoll:1}:{})};
 const exposed=prepareReviewedAfflictionExposure(p,exposure);
 let snapshot=commitResolution(before,exposed.combatants,exposure.request,{changes:[exposed.change],events:[],trace:[]},'completed').snapshot;
 let application=exposed.application;
 const history={profile:p,exposure,boundaries:[]};
 let projection=projectReviewedAfflictionCheckpoint(snapshot,[history]);
 assert.equal(projection.components.length,1);
 assert.equal(projection.groups.length,1);
 assert.deepEqual(projection.components[0].value,application);
 assert.deepEqual(validateReviewedAfflictionCheckpoint(snapshot,projection.groups,projection.components,[history]).active,projection.active);
 assert.throws(()=>validateReviewedAfflictionCheckpoint(snapshot,projection.groups,[],[history]),/Incomplete/);
 assert.throws(()=>validateReviewedAfflictionCheckpoint(snapshot,[],projection.components,[history]),/parent inventory/);
 assert.throws(()=>validateReviewedAfflictionCheckpoint(snapshot,projection.groups,[{...projection.components[0],value:{...application,state:{...application.state,nextSaveAt:1}}}],[history]),/differs/);
 assert.throws(()=>projectReviewedAfflictionCheckpoint(snapshot,[]),/census/);
 assert.throws(()=>projectReviewedAfflictionCheckpoint(snapshot,[history,history]),/Duplicate/);
 const due=application.state.nextSaveAt;
 assert.equal(nextReviewedAfflictionBoundary(projection.active,clockAt(due-6)),null);
 assert.equal(nextReviewedAfflictionBoundary(projection.active,clockAt(due)).boundary.dueAt,due);
 assert.throws(()=>nextReviewedAfflictionBoundary([...projection.active,...projection.active],clockAt(due)),/Duplicate/);
 while(application){
  const b=planReviewedAfflictionBoundary(p,application,application.state.nextSaveAt);
  const clock=clockAt(b.dueAt);
  const evidence={before:snapshot,boundary:b,clock,authorize:allow,...(b.kind==='save'?{natural:20}:{})};
  const result=commitReviewedAfflictionBoundary({snapshot,application},snapshot.revision,p,b,clock,allow,b.kind==='save'?{next:()=>0.99}:noRoll);
  assert.equal(result.status,'completed',JSON.stringify(result));
  snapshot=result.value.snapshot;application=result.value.application;
  history.boundaries.push(evidence);
  projection=projectReviewedAfflictionCheckpoint(snapshot,[history]);
  assert.equal(projection.active.length,Number(!!application));
  assert.deepEqual(validateReviewedAfflictionCheckpoint(snapshot,projection.groups,projection.components,[history]).active,projection.active);
  assert.throws(()=>projectReviewedAfflictionCheckpoint(snapshot,[{...history,boundaries:history.boundaries.slice(0,-1)}]),/inconsistent/);
  const tampered=structuredClone(snapshot);
  tampered.receipts.at(-1).changes[0].data.after={forged:true};
  assert.throws(()=>projectReviewedAfflictionCheckpoint(tampered,[history]),/differs/);
  if(b.kind==='save')assert.throws(()=>projectReviewedAfflictionCheckpoint(snapshot,[{...history,boundaries:history.boundaries.map((e,i)=>i===history.boundaries.length-1?{...e,natural:19}:e)}]),/differs/);
 }
 assert.deepEqual(projection.groups,[]);assert.deepEqual(projection.components,[]);
 assert.throws(()=>projectReviewedAfflictionCheckpoint(snapshot,[]),/census/);
}
console.log('All reviewed affliction profiles reconstruct generic checkpoint components from independent exposure and boundary replay, including recovery and tamper rejection');


const venoms=readReviewedVenomProfiles();
assert.equal(venoms.length,7);
assert.equal(venoms.reduce((n,p)=>n+p.weaponBindings.length,0),11);
for(const p of venoms){
 const review=p.review,command={kind:'expose',instanceId:'venom:'+p.sourceId,ownerId:'origin',recipientId:'target',nowSeconds:0};
 assert.equal(planAfflictionStageOperations(review,command,[],'success').next,null);
 const exposure=planAfflictionStageOperations(review,command,[],'failure');
 assert.equal(exposure.next.lifecycle.stage,1);assert.equal(exposure.next.lifecycle.nextSaveAt,6);
 assert.ok(rollAfflictionStageDamage(exposure.operations,()=>1)[0].amount>=1);
 const group=(plan)=>plan.stageGroupId?[{id:plan.stageGroupId,ownerId:'origin',sourceId:p.sourceId,duration:{kind:'until-removed'},members:plan.operations.filter(o=>o.kind==='condition').map(o=>({kind:'condition',entityId:'target',occurrenceId:o.effectId}))}]:[];
 const firstGroup=group(exposure);
 const repeated=planAfflictionStageOperations(review,{kind:'repeat-poison',nowSeconds:2,occurrence:exposure.next},firstGroup,'failure');
 assert.equal(repeated.next.lifecycle.startedAt,0);assert.equal(repeated.next.lifecycle.nextSaveAt,6);
 assert.equal(repeated.next.lifecycle.stage,Math.min(2,review.definition.stages.length));
 assert.ok(rollAfflictionStageDamage(repeated.operations,()=>1)[0].amount>=1);
 let current=repeated,groups=group(repeated);
 if(firstGroup.length)assert.equal(repeated.removeGroup.groupId,firstGroup[0].id);
 for(let now=6;now<review.definition.maximumSeconds;now+=6){
  current=planAfflictionStageOperations(review,{kind:'advance',nowSeconds:now,occurrence:current.next},groups,'failure');
  groups=group(current);
 }
 const end={kind:'advance',nowSeconds:review.definition.maximumSeconds,occurrence:current.next};
 assert.equal(afflictionBoundaryRequiresSave(review,end,groups),false);
 const expiry=planAfflictionStageOperations(review,end,groups);
 assert.equal(expiry.next,null);assert.equal(expiry.reason,'expired');assert.deepEqual(expiry.operations,[]);
 assert.throws(()=>planAfflictionStageOperations({...review,operations:review.operations.slice(1)},command,[],'failure'),/Incomplete/);
}
console.log('Seven exact venom profiles and eleven Strike links exercise shared finite poison lifecycle, stage damage dice, repeated exposure and no-save expiration; production activation remains gated');

// Shared source-owned ancestry recovery, including native reviewed disease stages.
const recoveryRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const recoveryRoot=(name,source,level)=>({id:source,name,category:'Ancestry',level,slot:'Ancestry Feat '+level,publishedFeatSourceId:source,sourceLink:{documentId:source,revision:recoveryRevision}});
for(const [name,source,ancestry,level,kind] of [
 ['Cleansing Subroutine','feats:EEJKztPOpy5utha9','Android',1,'poison'],
 ['Wash Out','feats:lwzspz4dktZLgqlY','Poppet',1,'poison'],
 ['Inoculation Subroutine','feats:rp3mjgFXBVZYCleU','Android',5,'disease'],
]){
 const root=recoveryRoot(name,source,level);
 const owner={ancestry,heritage:'Other',level,feats:[root]};
 assert.equal(enhancedAfflictionRecovery(owner,kind),'enhanced-'+kind);
 assert.equal(enhancedAfflictionRecovery(owner,kind==='poison'?'disease':'poison'),undefined);
 assert.equal(enhancedAfflictionRecovery({...owner,ancestry:'Human'},kind),undefined);
 assert.equal(enhancedAfflictionRecovery({...owner,level:level-1},kind),undefined);
 assert.equal(enhancedAfflictionRecovery({...owner,feats:[{...root,sourceLink:{...root.sourceLink,revision:'stale'}}]},kind),undefined);
}
const inoculation=recoveryRoot('Inoculation Subroutine','feats:rp3mjgFXBVZYCleU',5);
for(const p of profiles.filter(p=>!p.rolledOnset&&!p.definition.onsetSeconds)){
 const run=(overrides={})=>{
  const roster=initial.map(a=>a.id==='target'?{...a,sourceCharacterId:'android',playerAncestry:'Android',playerHeritage:'Other',feats:[inoculation],...overrides}:a);
  const exposed=settleReviewedAfflictionStage(p,roster,{kind:'expose',originId:'origin',recipientId:'target',instanceId:'ancestry-recovery',nowSeconds:0,degree:'criticalFailure'});
  assert.equal(exposed.application.state.stage,2);
  return settleReviewedAfflictionStage(p,exposed.combatants,{kind:'advance',application:exposed.application,nowSeconds:86400,degree:'success'});
 };
 assert.equal(run().application,null);
 for(const invalid of [{level:4},{playerAncestry:'Human'},{sourceCharacterId:undefined},{masterCombatantId:'master'},{feats:[]}])
  assert.equal(run(invalid).application.state.stage,1);
}
console.log('Shared ancestry ongoing recovery applies to the affected owner and native reviewed disease stages');
