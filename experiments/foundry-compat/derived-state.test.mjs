import test from 'node:test';
import assert from 'node:assert/strict';
import {compileDerived,resolveDerived} from './derived-state.mjs';
const path='system.attributes.test.value';
const bindings=new Map([[path,{slot:'test',phases:['applyAEs'],modes:['multiply','add','subtract','upgrade','downgrade','override']}]]);
const rule=(mode,value,extra={})=>({key:'ActiveEffectLike',path,mode,value,...extra});
test('derived contributions recompute from base with default priority and stable ties',()=>{
 const cs=[rule('upgrade',10),rule('add',3),rule('multiply',2),rule('subtract',1)].map((r,i)=>({...compileDerived(r,bindings),id:String(i)}));
 const base=new Map([['test',4]]),ctx={phase:'applyAEs',factsFor:()=>new Map(),matches:()=>true};
 const r=resolveDerived(base,cs,ctx);
 assert.equal(r.values.get('test'),10);
 assert.deepEqual(r.trace.map(t=>t.id),['2','1','3','0']);
 assert.equal(base.get('test'),4);
 assert.equal(resolveDerived(base,cs.slice(1),ctx).values.get('test'),10);
 assert.equal(resolveDerived(base,[],ctx).values.get('test'),4);
});
test('paths, phases and modes are not authorized by syntax alone',()=>{
 for(const r of [rule('add',2,{path:'system.other.value'}),rule('add',2,{path:'system.__proto__.value'}),rule('add',2,{phase:'beforeRoll'}),rule('add',2,{phase:null}),rule('add',2,{priority:null}),rule('remove',2),rule('override',{}, {merge:true}),rule('add',2,{testDomains:['all']}),rule('add',2,{predicate:[{not:'unknown'}]})])
   assert.equal(compileDerived(r,bindings).status,'unsupported');
 assert.equal(compileDerived(rule('add',2,{ignored:true}),bindings).status,'disabled');
});
test('context facts, predicate and contribution identity fail closed',()=>{
 const c={...compileDerived(rule('add','@actor.level',{predicate:['active']}),bindings,new Map([['active','active']])),id:'a'};
 const base=new Map([['test',4]]),ctx={phase:'applyAEs',factsFor:()=>new Map([['@actor.level',3]]),matches:()=>true};
 assert.equal(resolveDerived(base,[c],ctx).values.get('test'),7);
 assert.equal(resolveDerived(base,[c],{...ctx,matches:()=>false}).values.get('test'),4);
 assert.throws(()=>resolveDerived(base,[c],{...ctx,factsFor:()=>new Map()}),/Missing/);
 assert.throws(()=>resolveDerived(base,[c,c],ctx),/Unverified/);
 assert.throws(()=>resolveDerived(base,[c],{...ctx,matches:()=>undefined}),/Unknown/);
});

test('different source instances resolve distinct facts rather than sharing item data',()=>{
 const c=compileDerived(rule('add','@item.level'),bindings);
 const base=new Map([['test',4]]);
 const r=resolveDerived(base,[{...c,id:'a'},{...c,id:'b'}],{phase:'applyAEs',matches:()=>true,
 factsFor:id=>new Map([['@item.level',id==='a'?2:5]])});
 assert.equal(r.values.get('test'),11);
});
