import test from 'node:test';
import assert from 'node:assert/strict';
import {closureGapPriority} from '../scripts/closure-gap-priority.mjs';
const row=(id,blockers)=>({id,closure:{blockers},status:blockers.length?'blocked-composition':'complete-operation-shape-candidate',readiness:{runtimeBound:false,executable:false,verified:false}});
test('partitions complete, prose, unclassified and technical opportunities without duplicate roots',()=>{
 const records=[row('a',[]),row('b',['no-compatible-operation','X']),row('c',['X','Y']),row('d',['Y']),row('e',['no-structured-rule-evidence','X']),row('f',['no-compatible-operation']),row('g',['X','Y','Z'])];
 const a=closureGapPriority(records);
 assert.deepEqual([a.total,a.complete,a.blocked,a.technicalReviewRoots,a.missingStructuredEvidence.roots,a.unclassified.roots],[7,1,6,4,1,1]);
 assert.deepEqual(a.ranked.map(x=>[x.capability,x.affectedRoots,x.soleObservedGapRoots]),[['X',3,1],['Y',3,1],['Z',1,0]]);
 assert.deepEqual(a.bestPairs,[{blockers:['X','Y'],exactTwoGapRoots:1,combinedObservedOpportunity:3,ids:['b','c','d']}]);
 assert.deepEqual(a,closureGapPriority([...records].reverse()));
});
test('rejects duplicate roots, duplicate blockers, readiness inflation and inconsistent statuses',()=>{
 for(const bad of [[row('a',[]),row('a',['X'])],[row('a',['X','X'])],[{...row('a',[]),readiness:{runtimeBound:true,executable:false,verified:false}}],[{...row('a',['X']),status:'complete-operation-shape-candidate'}]])assert.throws(()=>closureGapPriority(bad));
});
