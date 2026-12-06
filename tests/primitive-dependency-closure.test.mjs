import test from 'node:test';
import assert from 'node:assert/strict';
import {dependencyClosure} from '../scripts/primitive-dependency-closure.mjs';
const edge=(sourceId,targetId,extra={})=>({sourceId,targetId,reference:targetId,kind:'inline-uuid',status:'exact-source',...extra});
test('exact closure includes transitive primitive needs, cycles and unresolved blockers, not name candidates',()=>{
 const records=new Map([['a',['a-rule']],['b',['b-rule']],['c',['c-rule']],['d',['d-rule']],['x',['x-rule']]]);
 const r=dependencyClosure([edge('a','b'),edge('b','c'),edge('c','b'),edge('c','d',{status:'name-review'}),edge('b','outside'),edge('c','missing',{status:'blocked',targetId:undefined}),edge('a','x',{kind:'source-origin'}),edge('a','d',{disabled:true})],records);
 const a=r.rows.find(x=>x.id==='a');
 assert.deepEqual(a.additionalRequirements,['b-rule','c-rule']);
 assert.deepEqual(a.closureBlockers,['blocked','cycle-review','name-review','outside-selected']);
 assert.deepEqual(r.cycles[0].members,['b','c']);
 assert.equal(r.summary.provenanceEdges,1);assert.equal(r.summary.disabledEdges,1);
 assert.equal(r.summary.recordsWithTransitiveNeeds,3);
});
test('self loops and long acyclic chains are deterministic and finite',()=>{
 const records=new Map(Array.from({length:3000},(_,i)=>['id'+i,[i===2999?'last':'common']]));
 const edges=Array.from({length:2999},(_,i)=>edge('id'+i,'id'+(i+1)));
 edges.push(edge('id2999','id2999'));
 const r=dependencyClosure(edges,records);
 assert.equal(r.cycles.length,1);
 assert.deepEqual(r.rows.find(x=>x.id==='id0').additionalRequirements,['last']);
 assert.deepEqual(r.rows.find(x=>x.id==='id0').closureBlockers,['cycle-review']);
});

test('only pinned reviewed name identities contribute closure requirements',()=>{
 const records=new Map([['a',['a']],['b',['b']],['c',['c']]]);
 const r=dependencyClosure([edge('a','b',{status:'name-review',identity:{disposition:'upstream-compiled-name'}}),edge('b','c',{status:'name-review',identity:{disposition:'unique-name-candidate'}})],records);
 assert.deepEqual(r.rows.find(x=>x.id==='a').additionalRequirements,['b']);
 assert.deepEqual(r.rows.find(x=>x.id==='a').directPinned,['b']);
 assert.deepEqual(r.rows.find(x=>x.id==='a').closureBlockers,['name-review']);
 assert.equal(r.summary.pinnedNameEdges,1);assert.equal(r.summary.nameReviewEdges,1);
});
