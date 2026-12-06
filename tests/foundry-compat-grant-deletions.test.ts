import assert from 'node:assert/strict';
import type { StampedRuntimeSource } from '../src/lib/rules/core/reviewedRollProjection';
import { planReviewedGrantDeletions,type NativeGrantLink,type NativeGrantDeletionSnapshot,type ReviewedGrantDeletionPolicy,type GrantDeletionPolicy } from '../src/lib/rules/core/reviewedGrantDeletions';
const owner='owner',revision='fixture-revision',fingerprint='a'.repeat(64),rawFingerprint='b'.repeat(64);
const stamp=(id:string):StampedRuntimeSource=>({acquisition:{ownerId:owner,instanceId:id,documentId:'feats:'+id,kind:id==='root'?'intrinsic':'grant',activation:'active'},revision,fingerprint});
const sources=['root','child','leaf','unrelated'].map(stamp);
const link=(a:string,b:string,index=0):NativeGrantLink=>({granterInstanceId:a,granteeInstanceId:b,occurrenceId:'feats:'+a+'/rule:'+index,rawFingerprint});
const a=link('root','child'),b=link('child','leaf');
const snapshot:NativeGrantDeletionSnapshot={ownerId:owner,complete:true,sources,links:[a,b]};
const review=(l:NativeGrantLink,granter:GrantDeletionPolicy,grantee:GrantDeletionPolicy):ReviewedGrantDeletionPolicy=>({
 ...l,ownerId:owner,revision,granterDocumentId:'feats:'+l.granterInstanceId,granterFingerprint:fingerprint,
 granteeDocumentId:'feats:'+l.granteeInstanceId,granteeFingerprint:fingerprint,reviewId:'fixture',onDeleteActions:{granter,grantee}
});
const ids=(result:ReturnType<typeof planReviewedGrantDeletions>)=>result.remove.map(s=>s.acquisition.instanceId);
const forward=[review(a,'cascade','detach'),review(b,'cascade','detach')];
const unchanged=JSON.stringify(snapshot);
const all=planReviewedGrantDeletions(snapshot,forward,['root']);
assert.deepEqual(all.issues,[]);assert.deepEqual(ids(all),['child','leaf','root']);assert.deepEqual(all.detach,[]);
const child=planReviewedGrantDeletions(snapshot,forward,['child']);
assert.deepEqual(ids(child),['child','leaf']);assert.deepEqual(child.detach,[{link:a,survivorInstanceId:'root'}]);
const backward=planReviewedGrantDeletions(snapshot,[review(a,'detach','cascade'),review(b,'detach','cascade')],['leaf']);
assert.deepEqual(ids(backward),['child','leaf','root']);assert.deepEqual(backward.detach,[]);
const keepChild=planReviewedGrantDeletions(snapshot,[review(a,'detach','detach'),forward[1]],['root']);
assert.deepEqual(ids(keepChild),['root']);assert.deepEqual(keepChild.detach,[{link:a,survivorInstanceId:'child'}]);
const restrictParent=[review(a,'restrict','detach'),forward[1]];
const blocked=planReviewedGrantDeletions(snapshot,restrictParent,['root']);
assert.equal(blocked.issues[0].code,'grant-deletion-restricted');assert.deepEqual(blocked.remove,[]);assert.deepEqual(blocked.detach,[]);
assert.deepEqual(ids(planReviewedGrantDeletions(snapshot,restrictParent,['root','child'])),['child','leaf','root']);
const restrictChild=[review(a,'cascade','restrict'),forward[1]];
assert.equal(planReviewedGrantDeletions(snapshot,restrictChild,['child']).issues[0].code,'grant-deletion-restricted');
// A restrict edge reached through a cascade aborts the WHOLE transaction.
const interrupted=planReviewedGrantDeletions(snapshot,[forward[0],review(b,'restrict','detach')],['root','unrelated']);
assert.equal(interrupted.issues[0].code,'grant-deletion-restricted');assert.deepEqual(interrupted.remove,[]);assert.deepEqual(interrupted.detach,[]);
assert.deepEqual(planReviewedGrantDeletions({...snapshot,sources:[...sources].reverse(),links:[b,a]},[...forward].reverse(),['root']),all);
assert.ok(planReviewedGrantDeletions(snapshot,[forward[0]],['root']).issues.length);
assert.ok(planReviewedGrantDeletions(snapshot,[{...forward[0],granteeFingerprint:'c'.repeat(64)},forward[1]],['root']).issues.length);
assert.ok(planReviewedGrantDeletions({...snapshot,sources:sources.map(s=>({...s,acquisition:{...s.acquisition,ownerId:'other'}}))},forward,['root']).issues.length);
assert.ok(planReviewedGrantDeletions(snapshot,forward,['missing']).issues.length);
const cycle=link('leaf','root');
assert.equal(planReviewedGrantDeletions({...snapshot,links:[a,b,cycle]},[...forward,review(cycle,'cascade','detach')],['root']).issues[0].code,'grant-deletion-cycle');
const extra=link('unrelated','child');
assert.equal(planReviewedGrantDeletions({...snapshot,links:[a,b,extra]},[...forward,review(extra,'cascade','detach')],['root']).issues[0].code,'ambiguous-grant-deletion-link');
assert.equal(JSON.stringify(snapshot),unchanged);
console.log('Explicit grant deletions: cascade, detach, restrict, atomic interruption and native ownership');
