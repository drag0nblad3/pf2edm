import assert from 'node:assert/strict';
import {emptyState,planBatch,freshness,validateFullCase,requiredDimensions,type Assessment,type Candidate} from '../scripts/player-verification-policy';
const day='2026-12-05',shared='a';
const a:Candidate={id:'a',fingerprint:{source:'src',direct:'direct'},priority:1};
const b:Candidate={id:'b',fingerprint:{source:'src2',direct:'direct2'},priority:2};
const assessment:Assessment={...a.fingerprint,shared,day,outcome:'scoped-pass-needs-case',checks:[]};
const state={...emptyState(),inventory:{a:a.fingerprint,b:b.fingerprint},items:{a:assessment}};
assert.equal(freshness(assessment,a.fingerprint,shared,day),'fresh');
assert.equal(freshness(assessment,a.fingerprint,'b',day),'stale');
assert.equal(freshness(assessment,a.fingerprint,shared,'2027-01-04'),'stale');
assert.equal(freshness(assessment,{...a.fingerprint,source:'changed'},shared,day),'changed');
assert.deepEqual(planBatch([a,b],state,shared,day,'push',1).chosen,[]);
assert.equal(planBatch([a,b],state,'b',day,'schedule',2).chosen.length,2);
const updated={...b,fingerprint:{...b.fingerprint,source:'new'}};
assert.equal(planBatch([a,updated],state,shared,day,'push',1).chosen[0].id,'b');
const queued=planBatch([a,updated],state,shared,day,'push',1);
assert.deepEqual(queued.pending,['b']);
assert.equal(planBatch([a,updated],{...state,inventory:{a:a.fingerprint,b:updated.fingerprint},pending:queued.pending},shared,day,'push',1).chosen[0].id,'b');
assert.equal(planBatch([a,b],emptyState(),shared,day,'push',1).chosen[0].id,'a');
assert.equal(planBatch([a,b],{...state,inventory:{a:a.fingerprint}},shared,day,'push',1).chosen[0].id,'b');
const full={id:'a',sourceDigest:'a'.repeat(64),archiveSourceId:'feats:a',archiveDigest:'b'.repeat(64),coverage:'whole' as const,test:'tests/player-verification/a.test.ts',dependencies:['src/lib/playerRules.ts'],review:'source reviewed',dimensions:Object.fromEntries(requiredDimensions.map(d=>[d,'case assertion or reason not applicable']))};
validateFullCase(full);
assert.throws(()=>validateFullCase({...full,dimensions:{}}));
assert.throws(()=>validateFullCase({...full,test:'tests/general.test.ts'}));
console.log('Incremental player verification policy invariants passed');


import {declaredConceptStamp} from '../scripts/player-verification-policy';
const conceptIndex=new Map<string,{stage:string;implementationDigest:string}>([
 ['check.degree',{stage:'integrated',implementationDigest:'file-a'}],
 ['action.sustain',{stage:'defined',implementationDigest:'missing'}]
]);
const makeStamp=(ids:string[])=>JSON.stringify(declaredConceptStamp(ids,id=>conceptIndex.get(id)));
const initial=makeStamp(['check.degree','missing.concept','check.degree']);
assert.equal(initial,makeStamp(['missing.concept','check.degree']));
conceptIndex.set('action.sustain',{stage:'integrated',implementationDigest:'file-b'});
assert.equal(initial,makeStamp(['check.degree','missing.concept']),'Unrelated concept must not directly invalidate source');
conceptIndex.set('check.degree',{stage:'integrated',implementationDigest:'file-c'});
const changedConcept=makeStamp(['check.degree','missing.concept']);
assert.notEqual(initial,changedConcept,'Declared implementation change must invalidate source');
const directCandidate={...a,fingerprint:{source:a.fingerprint.source,direct:changedConcept}};
const priorConceptState={...state,inventory:{a:{source:a.fingerprint.source,direct:initial},b:b.fingerprint},items:{a:{...assessment,direct:initial}}};
assert.equal(planBatch([directCandidate,b],priorConceptState,shared,day,'push',1).chosen[0].id,'a');
conceptIndex.set('missing.concept',{stage:'defined',implementationDigest:'missing'});
assert.notEqual(changedConcept,makeStamp(['check.degree','missing.concept']),'Newly defined concept must invalidate previous unknown dependency');


import {dedicatedCaseDisposition} from '../scripts/player-verification-policy';
const sourceStamp={id:full.archiveSourceId,digest:full.archiveDigest};
assert.equal(dedicatedCaseDisposition(full,full.sourceDigest,sourceStamp),'reviewed-case-pass');
assert.equal(dedicatedCaseDisposition({...full,coverage:'scoped'},full.sourceDigest,sourceStamp),'dedicated-scoped-pass-needs-case');
assert.equal(dedicatedCaseDisposition(full,full.sourceDigest),'source-review-required');
assert.equal(dedicatedCaseDisposition(full,full.sourceDigest,{...sourceStamp,id:'feats:other'}),'source-review-required');
assert.equal(dedicatedCaseDisposition(full,full.sourceDigest,{...sourceStamp,digest:'c'.repeat(64)}),'source-review-required');
assert.equal(dedicatedCaseDisposition(full,'d'.repeat(64),sourceStamp),'source-review-required');
assert.throws(()=>validateFullCase({...full,archiveDigest:''}));
assert.throws(()=>validateFullCase({...full,coverage:'unknown'} as unknown as typeof full));
