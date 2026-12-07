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
