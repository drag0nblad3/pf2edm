import test from 'node:test';
import assert from 'node:assert/strict';
import {grantReview} from './grant-review.mjs';
const r=(id,rules=[],extra={})=>({id:'feats:'+id,sourceId:id,pack:'feats',parentId:null,type:'feat',name:id,publication:{license:'ORC'},system:{level:{value:1},rules},...extra});
const g=(target,extra={})=>({key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.'+target,...extra});
const run=records=>grantReview(records,['feats'],{feats:'pf2e.feats-srd'},'a'.repeat(40));
test('review queue requires licensed standalone feat/action endpoints and simple fields',()=>{
 const report=run([r('a',[g('b'),g('c'),g('d'),g('e',{predicate:['active']})]),r('b'),r('c',[],{type:'condition'}),r('d',[],{publication:{license:'unknown'}}),r('e')]);
 assert.equal(report.totals.reviewQueueEdges,1);
 assert.equal(report.totals.lowReviewQueueSources,1);
 assert.equal(report.totals.allObservedGrantEdgesReviewableSources,0);
 assert.equal(report.rows[0].targetId,'feats:b');
 assert.deepEqual(report.statuses,{'complex-fields':1,'review-queue':1,'unsupported-endpoint-kind':1,'unverified-license':1});
});
test('propagate unresolved downstream grant requirements without claiming complete mechanics',()=>{
 const report=run([r('a',[g('b')]),r('b',[g('missing')]),r('c',[g('d')]),r('d',[{key:'FlatModifier'}])]);
 assert.equal(report.totals.reviewQueueEdges,2);
 assert.equal(report.totals.allObservedGrantEdgesReviewableSources,1);
 assert.equal(report.rows.find(x=>x.sourceId==='feats:a').allObservedGrantEdgesReviewable,false);
 assert.equal(report.rows.find(x=>x.sourceId==='feats:c').targetRuleCount,1);
});
