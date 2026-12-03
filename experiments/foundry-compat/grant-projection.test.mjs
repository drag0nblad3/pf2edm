import test from 'node:test';
import assert from 'node:assert/strict';
import {projectGrants,diffGrants} from './grant-projection.mjs';
const edge=(id,targetId)=>({id,targetId});
const defs=new Map([['a',{type:'feat',grants:[edge('g','b')]}],['b',{type:'feat',grants:[edge('h','c')]}],['c',{type:'action',grants:[]}]]);
const auth=(from,id,to)=>[JSON.stringify([from,id]),{sourceDefinitionId:from,targetId:to,policy:'independent-instance-cascade'}];
const reviewedEdges=new Map([auth('a','g','b'),auth('b','h','c')]);
const root=(id,definitionId)=>({id,definitionId,ownerId:'pc',acquired:true});
const run=(roots,extra={})=>projectGrants({ownerId:'pc',roots,definitions:defs,reviewedEdges,...extra});
test('nested grants preserve independently acquired and duplicate target instances',()=>{
 const roots=[root('a1','a'),root('b1','b'),root('a2','a')];
 const before=run(roots),after=run(roots.slice(1));
 assert.equal(before.instances.length,8);
 assert.equal(before.instances.filter(x=>x.definitionId==='b').length,3);
 const diff=diffGrants(before,after);
 assert.deepEqual(diff.remove.map(x=>x.definitionId),['c','b']);
 assert.deepEqual(diff.add,[]);
 assert.ok(after.instances.some(x=>x.id==='b1'));
 assert.deepEqual(diffGrants(after,run(roots.slice(1))),{add:[],remove:[]});
});
test('only authorized edges and acquisition evidence are projected',()=>{
 assert.throws(()=>run([root('a1','a')],{reviewedEdges:new Map()}),/Unreviewed grant policy/);
 assert.throws(()=>run([{...root('a1','a'),acquired:false}]),/Unverified/);
 assert.throws(()=>run([{...root('a1','a'),ownerId:'enemy'}]),/Unverified/);
 assert.throws(()=>run([root('a1','a')],{maxDepth:1}),/budget/);
 assert.throws(()=>run([root('a1','a')],{maxInstances:2}),/budget/);
 const d=new Map(defs);d.set('c',{type:'action',grants:[edge('i','a')]});
 assert.throws(()=>run([root('a1','a')],{definitions:d,reviewedEdges:new Map([...reviewedEdges,auth('c','i','a')])}),/cycle/);
});
test('cross owner and changed occurrence identities fail closed',()=>{
 const a=run([root('a1','a')]);
 assert.throws(()=>diffGrants(a,{ownerId:a.ownerId,instances:a.instances.map(x=>({...x,ownerId:'other'}))}),/Cross-owner/);
 assert.throws(()=>diffGrants(a,{ownerId:a.ownerId,instances:a.instances.map(x=>({...x,definitionId:'other'}))}),/identity changed/);
});

test('empty owner scopes remain isolated and instance IDs stay bounded',()=>{
 const empty=run([]);
 assert.throws(()=>diffGrants(empty,{...empty,ownerId:'other'}),/Cross-owner/);
 const a=run([root('a1','a')]);
 assert.ok(a.instances.filter(x=>x.parentId!==null).every(x=>x.id.length===70));
});
