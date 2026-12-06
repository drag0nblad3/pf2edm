import assert from 'node:assert/strict';
import {admitReviewedRetryClause,type ReviewedRetryClauseAuthority} from '../src/lib/rules/integration/reviewedRetryClauseAdmission';
const raw='<p>The target can attempt another Will save at the end of each of its turns, ending the spell on a success.</p>';
const steps=[{primitive:'composition.event-trigger',input:{event:'turn-end',actor:'recipient',occurrence:'each-matching',optional:true,then:[
 {primitive:'check.roll',input:{kind:'save',statistic:'will',checkBinding:'owning-effect-original-save-review',actor:'recipient'}},
 {primitive:'composition.branch',input:{on:'retry-save-degree',when:{degreeAtLeast:'success'},then:[{primitive:'effect.duration',input:{policy:'end-owning-effect'}}]}}
]}}];
const authority:ReviewedRetryClauseAuthority={rowId:'spells:fixture',sourceFingerprint:'a'.repeat(64),clauseKey:'b'.repeat(64),start:0,end:raw.length,raw,
 original:{applicationId:'application',sourceId:'spell-a',recipientId:'target',instance:{id:'cast',rootId:'cast',actorId:'origin',actionId:'cast-spell',mode:'ordinary'},statistic:'will',eventId:'cast:save',changeId:'cast:outcome'},
 spell:{id:'spell-a',rank:1,traits:[],saveType:'will'},originalCasterLevel:1,operationId:'retry',retrySubscriptionId:'retry',expirySubscriptionId:'expire',crossSourceReview:'approved',boundary:'end'};
const clause={start:0,end:raw.length,clauseKey:authority.clauseKey,raw,kind:'paragraph',status:'candidate',family:'periodic-save-until-success',scope:{degree:null,heightened:null,section:null},steps};
const segment={kind:'ordinary',section:null,heightened:null,list:null,clauses:[{index:0,start:0,end:raw.length,clauseKey:authority.clauseKey,sourceLayer:'base',family:clause.family,steps}]};
const row={id:authority.rowId,sourceFingerprint:authority.sourceFingerprint,prose:[clause],compositionReview:{status:'partial-source-review',executable:false,verified:false,layers:[{sourceLayer:'base',segments:[segment]}]}};
export const result=admitReviewedRetryClause(row,authority);
assert.ok(result.ok,JSON.stringify(result));
assert.deepEqual(result.review.decision.binding.trigger,{kind:'turn',boundary:'end',subject:'recipient',occurrence:'each-matching',optional:true});
assert.deepEqual(result.review.expiryDegrees,['success','criticalSuccess']);
assert.equal(result.review.original,authority.original);
assert.equal(admitReviewedRetryClause({...row,sourceFingerprint:'c'.repeat(64)},authority).ok,false);
assert.equal(admitReviewedRetryClause({...row,prose:[clause,clause]},authority).ok,false);
assert.equal(admitReviewedRetryClause({...row,prose:[{...clause,scope:{...clause.scope,degree:'failure'}}]},authority).ok,false);
assert.equal(admitReviewedRetryClause({...row,prose:[{...clause,partial:{}}]},authority).ok,false);
assert.equal(admitReviewedRetryClause({...row,prose:[{...clause,raw:'different'}]},authority).ok,false);
assert.equal(admitReviewedRetryClause({...row,compositionReview:{...row.compositionReview,executable:true}},authority).ok,false);
assert.equal(admitReviewedRetryClause({...row,compositionReview:{...row.compositionReview,layers:[]}},authority).ok,false);
const changed=structuredClone(row);
changed.prose[0].steps[0].input.then[0].input.statistic='reflex';
assert.equal(admitReviewedRetryClause(changed,authority).ok,false);
assert.equal(admitReviewedRetryClause(row,{...authority,crossSourceReview:'unknown' as never}).ok,false);
console.log('Pinned translation retry clause admission fixtures passed');

const wrongTiming=structuredClone(row);
wrongTiming.prose[0].steps[0].input.event='turn-start';
assert.equal(admitReviewedRetryClause(wrongTiming,authority).ok,false);

// Equivalent semantic parser output has an explicit optional check and a
// different family; the existing normalized native retry accepts it.
const semantic=structuredClone(row);
semantic.prose[0].family='semantic-composition';
semantic.compositionReview.layers[0].segments[0].clauses[0].family='semantic-composition';
Object.assign(semantic.prose[0].steps[0].input.then[0].input,{basic:false,optional:true});
assert.equal(admitReviewedRetryClause(semantic,authority).ok,true);
const wrongDegree=structuredClone(row);
const gate=wrongDegree.prose[0].steps[0].input.then[1].input.when;
assert.ok(gate);gate.degreeAtLeast='failure';
assert.equal(admitReviewedRetryClause(wrongDegree,authority).ok,false);
