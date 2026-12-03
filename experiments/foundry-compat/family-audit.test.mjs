import test from 'node:test';
import assert from 'node:assert/strict';
import {auditFamilies} from './family-audit.mjs';
const record=(id,rules=[])=>({id:'feats:'+id,sourceId:id,pack:'feats',parentId:null,type:'feat',name:id,system:{rules}});
const grant=(id,extra={})=>({key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.'+id,...extra});
const ae=(extra={})=>({key:'ActiveEffectLike',path:'system.attributes.hp.max',mode:'add',value:2,...extra});
const run=records=>auditFamilies(records,['feats'],{feats:'pf2e.feats-srd'},'a'.repeat(40));
test('derived candidates are separate from source reference closure',()=>{
 const r=run([record('a',[ae(),ae({value:'@actor.level'}),ae({path:'system.{item|slug}.value'}),grant('b')]),record('b',[grant('c',{predicate:['active']})]),record('c')]);
 assert.equal(r.derived.occurrences,3);
 assert.equal(r.derived.candidates,2);
 assert.equal(r.derived.rootDocuments,1);
 assert.deepEqual(r.derived.factReferences,{'@actor.level':1});
 assert.equal(r.grants.occurrences,2);
 assert.equal(r.grants.resolution.resolvedSource,2);
 assert.deepEqual(r.grants.statuses,{'complex-grant':1,'simple-reference':1});
 assert.equal(r.grants.maxAcyclicSimpleDepth,1);
});
test('cycle and reaching-cycle paths are not reported as acyclic',()=>{
 const r=run([record('a',[grant('b')]),record('b',[grant('a')]),record('c',[grant('a')]),record('d',[grant('e')]),record('e',[grant('f')]),record('f')]);
 assert.equal(r.grants.cycleOrReachesCycleSources,3);
 assert.equal(r.grants.maxAcyclicSimpleDepth,2);
 assert.equal(r.grants.simpleGraphSources,5);
});
test('missing, dynamic and ignored targets cannot become simple grants',()=>{
 const r=run([record('a',[grant('missing'),grant('{item|id}'),grant('a',{ignored:true})])]);
 assert.equal(r.grants.simpleGraphSources,0);
 assert.equal(r.grants.resolution.unresolved,2);
 assert.equal(r.grants.resolution.disabled,1);
});
