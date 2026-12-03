import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleBySlug,settleAssembly} from './slug-assembly.mjs';
import {stackModifiers} from '../../src/lib/rules/resolution/modifiers.ts';
const c=(id,slug,value,initiallyEnabled=true)=>({id,slug,value,initiallyEnabled});
test('constructor dedup uses slug, magnitude, and initial state, retaining first slot',()=>{
 const input=[c('a','same',2),c('b','other',1),c('c','same',-3),c('d','same',3),c('e','other',0,false)];
 const before=structuredClone(input),r=assembleBySlug(input);
 assert.deepEqual(r.selected.map(x=>x.id),['c','b']);
 assert.deepEqual(r.suppressed.map(x=>[x.id,x.suppressedBy]),[['a','c'],['d','c'],['e','b']]);
 assert.deepEqual(input,before);
 const disabled=assembleBySlug([c('a','same',8,false),c('b','same',1)]);
 assert.equal(disabled.selected[0].id,'b');
 // A larger incoming disabled modifier still wins assembly. No late fallback.
 assert.equal(assembleBySlug([c('a','same',1),c('b','same',4,false)]).selected[0].id,'b');
});
test('native stacking consumes settled candidates without reactivating discarded entries',()=>{
 const a=assembleBySlug([c('a','same',2),c('b','same',4),c('c','different',3),c('d','penalty',-2),c('e','untyped',1)]);
 const s=[{id:'b',type:'circumstance',value:4,applicable:false},{id:'c',type:'circumstance',value:3,applicable:true},{id:'d',type:'circumstance',value:-2,applicable:true},{id:'e',type:'untyped',value:1,applicable:true}];
 const r=settleAssembly(a,s,stackModifiers);
 assert.equal(r.total,2);
 assert.deepEqual(r.slugSuppressed,[{id:'a',slug:'same',suppressedBy:'b'}]);
 assert.equal(r.trace.find(x=>x.modifier.source==='b').applied,false);
 assert.throws(()=>settleAssembly(a,s.slice(1),stackModifiers),/Incomplete/);
 assert.throws(()=>settleAssembly(a,[...s.slice(1),{...s[0],id:'a'}],stackModifiers),/Missing/);
});
test('reject duplicate occurrence identities, dynamic slugs and invalid settlement',()=>{
 for(const input of [[c('a','x',1),c('a','y',2)],[c('a','{item|slug}',1)],[c('a','123',1)],[c('a','constructor',1)],[c('a','x',1.5)],[{id:'a',slug:'x',value:1}]])
  assert.throws(()=>assembleBySlug(input),/Invalid/);
 const a=assembleBySlug([c('a','x',1)]);
 assert.throws(()=>settleAssembly(a,[{id:'a',type:'ability',value:1,applicable:true}],stackModifiers),/Invalid/);
});
