import assert from 'node:assert/strict';
import {resolveAfflictionTreatment,afflictionTreatmentModifiers,afflictionTreatmentDegree} from '../src/lib/rules/effects/afflictionTreatment.ts';
import {exposeAffliction,advanceAffliction} from '../src/lib/rules/effects/afflictions.ts';
import {readReviewedAfflictionProfiles} from '../scripts/primitive-reviewed-affliction-stages.mjs';
import {prepareReviewedAfflictionExposure,deriveReviewedAfflictionApplication} from '../src/lib/rules/integration/reviewedAfflictionCheckpoint.ts';
import {planReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionStages.ts';
import {commitReviewedAfflictionBoundary} from '../src/lib/rules/integration/reviewedAfflictionTransactions.ts';
import {commitResolution} from '../src/lib/rules/core/transactions.ts';
const medic={id:'medic',sourceCharacterId:'medic-sheet',name:'Medic',side:'pc',level:5,currentHp:40,maxHp:40,conditions:[],skills:{medicine:12},skillRanks:{medicine:4},feats:[],weapons:[],defeated:false};
const toolkit={ownerId:medic.sourceCharacterId,itemId:'kit',sourceId:'equipment:s1vB3HdXjMigYAnY',bonus:0};
const work={practitionerId:medic.id,startedAt:0,completedAt:0,natural:8,toolkit,activityAuthorized:true};
const poison={id:'poison-fixture',kind:'poison',stages:[{intervalSeconds:6,effectIds:[]},{intervalSeconds:6,effectIds:[]}]};
const target={definition:poison,state:exposeAffliction(poison,'poison-one',0,'failure').state,recipientId:'patient',originId:'enemy',dc:20};
const attempt=resolveAfflictionTreatment(target,medic,work);
assert.equal(attempt.value,2);
assert.equal(resolveAfflictionTreatment(target,medic,{...work,natural:18}).value,4);
assert.equal(resolveAfflictionTreatment(target,medic,{...work,natural:1}).value,-2);
assert.equal(resolveAfflictionTreatment(target,medic,{...work,natural:5}).value,0);
assert.equal(resolveAfflictionTreatment(target,medic,work,[attempt]),undefined);
assert.equal(resolveAfflictionTreatment(target,medic,{...work,toolkit:{...toolkit,itemId:''}}),undefined);
assert.equal(afflictionTreatmentModifiers(target,attempt)[0].value,2);
const next=advanceAffliction(poison,target.state,6,'failure').state;
assert.throws(()=>afflictionTreatmentModifiers({...target,state:next},attempt),/Invalid affliction treatment/);
const p=readReviewedAfflictionProfiles().find(p=>!p.rolledOnset&&!p.definition.onsetSeconds&&p.definition.stages[0].intervalSeconds>28800);
assert.ok(p,'Reviewed disease with sufficient interval');
const patient={...medic,id:'patient',saves:{fortitude:p.save.dc-12,reflex:0,will:0}};
const before={revision:0,receipts:[],state:[medic,patient]};
const exposure={before,request:{id:'treatment-exposure',actionId:'fixture-native-exposure',actorId:medic.id,targetIds:[patient.id]},originId:medic.id,recipientId:patient.id,instanceId:'disease-treatment',nowSeconds:0,degree:'failure'};
const exposed=prepareReviewedAfflictionExposure(p,exposure);
const snapshot=commitResolution(before,exposed.combatants,exposure.request,{changes:[exposed.change],events:[],trace:[]},'completed').snapshot;
const application=exposed.application,b=planReviewedAfflictionBoundary(p,application,application.state.nextSaveAt);
const clock={campaign:{activeSessionId:'session',completedSessions:[]},active:{sessionId:'session',clock:{totalMinutes:b.dueAt/60}},previousSeconds:0};
const practitioner={...medic,skills:{medicine:p.save.dc}};
const authorize=()=>({ordinaryRollAuthorized:true,originTraits:[],treatment:{practitioner,work:{...work,completedAt:28800,natural:10}}});
const result=commitReviewedAfflictionBoundary({snapshot,application},snapshot.revision,p,b,clock,authorize,{next:()=>.49});
assert.equal(result.status,'completed',JSON.stringify(result));
const receipt=result.value.snapshot.receipts.at(-1);
assert.equal(receipt.events[0].data.treatment.value,4);
assert.equal(receipt.events[0].data.degree,'success');
assert.equal(result.value.application,null);
const history={profile:p,exposure,boundaries:[{before:snapshot,boundary:b,clock,authorize,natural:10}]};
assert.equal(deriveReviewedAfflictionApplication(result.value.snapshot,history),null);
assert.equal(commitReviewedAfflictionBoundary({snapshot,application},snapshot.revision,p,b,clock,()=>({ordinaryRollAuthorized:true,originTraits:[],treatment:{practitioner,work:{...work,completedAt:60}}}),{next:()=>{throw Error('Invalid activity must not roll');}}).status,'rejected');

// The treating character or the patient can own Robust Recovery; the benefit
// belongs to the exact next save, not to exposure or unrelated afflictions.
const robustFeat={id:'feats:3ZerjLH8ls3JT6cD',publishedFeatSourceId:'feats:3ZerjLH8ls3JT6cD',name:'Robust Recovery',level:2};
const robustMedic={...medic,feats:[robustFeat]};
const robustPatient={...medic,id:'patient',feats:[robustFeat]};
for(const enhanced of [resolveAfflictionTreatment(target,robustMedic,work),resolveAfflictionTreatment(target,medic,work,[],robustPatient)]){
 assert.equal(enhanced.value,4);
 assert.equal(afflictionTreatmentModifiers(target,enhanced)[0].value,4);
 assert.equal(afflictionTreatmentDegree(target,enhanced,'success'),'criticalSuccess');
 assert.equal(afflictionTreatmentDegree(target,enhanced,'failure'),'failure');
 assert.throws(()=>afflictionTreatmentDegree({...target,state:next},enhanced,'success'));
}
assert.equal(resolveAfflictionTreatment(target,robustMedic,{...work,natural:5}).value,0);
assert.equal(afflictionTreatmentDegree(target,attempt,'success'),'success');
assert.equal(resolveAfflictionTreatment(target,medic,work,[],{...robustPatient,id:'unrelated'}).value,2);
const robustAuthority=()=>({ordinaryRollAuthorized:true,originTraits:[],treatment:{practitioner:{...practitioner,feats:[robustFeat]},work:{...work,completedAt:28800,natural:10}}});
const robustResult=commitReviewedAfflictionBoundary({snapshot,application},snapshot.revision,p,b,clock,robustAuthority,{next:()=>.49});
assert.equal(robustResult.status,'completed');
assert.equal(robustResult.value.snapshot.receipts.at(-1).events[0].data.degree,'criticalSuccess');


// Rolled Treat Poison uses the existing Guidance candidate; the eight-hour
// Treat Disease action does not assume a one-round spell remains armed.
{
 const armed={...medic,conditions:[{name:'Guidance'},{name:'Guidance Armed'}]};
 assert.equal(resolveAfflictionTreatment(target,armed,work).total,attempt.total+1);
 assert.equal(resolveAfflictionTreatment(target,{...armed,conditions:[{name:'Guidance'}]},work).total,attempt.total);
 const disease={definition:p.definition,state:application.state,recipientId:patient.id,originId:medic.id,dc:p.save.dc};
 const longWork={...work,completedAt:28800,natural:10};
 const ordinary=resolveAfflictionTreatment(disease,practitioner,longWork);
 assert.ok(ordinary);
 assert.equal(resolveAfflictionTreatment(disease,{...practitioner,conditions:armed.conditions},longWork).total,ordinary.total);
}

// An independently authorized Performance follow-up changes only a critical
// failure into a failure, preventing the penalty on the exact next save.
{
 const feat={id:'feats:nxq9hFyIPR2jRi6G',publishedFeatSourceId:'feats:nxq9hFyIPR2jRi6G',name:"Performer's Treatment",category:'Skill',level:2};
 const performer={...medic,skills:{medicine:12,performance:12},skillRanks:{medicine:4,performance:4},feats:[feat]};
 const subject={...patient,perception:6};
 const badWork={...work,natural:1};
 const saved=resolveAfflictionTreatment(target,performer,{...badWork,performerNatural:10},[],subject);
 assert.equal(saved?.degree,'failure');
 assert.equal(saved?.value,0);
 assert.equal(saved?.performerNatural,10);
 assert.deepEqual(afflictionTreatmentModifiers(target,saved),[]);
 assert.equal(resolveAfflictionTreatment(target,performer,{...badWork,performerNatural:1},[],subject)?.value,-2);
 assert.equal(resolveAfflictionTreatment(target,performer,badWork,[],subject)?.value,-2);
 assert.equal(resolveAfflictionTreatment(target,medic,{...badWork,performerNatural:20},[],subject),undefined);
 assert.equal(resolveAfflictionTreatment(target,performer,{...work,performerNatural:20},[],subject),undefined);
 assert.equal(resolveAfflictionTreatment(target,performer,{...badWork,performerNatural:21},[],subject),undefined);
 assert.equal(resolveAfflictionTreatment(target,performer,{...badWork,performerNatural:20},[],{...subject,id:'unrelated'}),undefined);
 assert.equal(resolveAfflictionTreatment(target,performer,{...badWork,performerNatural:20},[saved],subject),undefined);
 const disease={definition:p.definition,state:application.state,recipientId:subject.id,originId:medic.id,dc:p.save.dc};
 const poorMedic={...performer,skills:{...performer.skills,medicine:p.save.dc-12}};
 const diseaseWork={...badWork,completedAt:28800,performerNatural:20};
 assert.equal(resolveAfflictionTreatment(disease,poorMedic,diseaseWork,[],subject)?.value,0);
}
