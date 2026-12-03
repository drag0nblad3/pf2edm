import test from 'node:test';
import assert from 'node:assert/strict';
import {compileDerived,resolveDerived,flankThresholdAllows} from './derived-state.mjs';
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

test('typed boolean overrides are reversible and never coerced to integers',()=>{
 const p='system.attributes.hp.negativeHealing';
 const b=new Map([[p,{slot:'healing',kind:'boolean',phases:['applyAEs'],modes:['override']}]]);
 const r={key:'ActiveEffectLike',path:p,mode:'override',value:true};
 const c={...compileDerived(r,b),id:'healing'};
 const ctx={phase:'applyAEs',factsFor:()=>new Map(),matches:()=>true};
 const base=new Map([['healing',false]]);
 assert.equal(resolveDerived(base,[c],ctx).values.get('healing'),true);
 assert.equal(resolveDerived(base,[],ctx).values.get('healing'),false);
 assert.equal(compileDerived({...r,value:1},b).status,'unsupported');
 assert.equal(compileDerived({...r,mode:'add'},b).status,'unsupported');
 assert.throws(()=>resolveDerived(new Map([['healing',0]]),[c],ctx),/Slot type/);
});
test('rank changes convert Foundry 0–4 to native 0/2/4/6/8 exactly once',()=>{
 const p='system.skills.nature.rank';
 const b=new Map([[p,{slot:'nature',kind:'rank',phases:['applyAEs'],modes:['upgrade','downgrade','override','add']}]]);
 const r={key:'ActiveEffectLike',path:p,mode:'upgrade',value:3};
 const c={...compileDerived(r,b),id:'rank'};
 const ctx={phase:'applyAEs',factsFor:()=>new Map(),matches:()=>true};
 const base=new Map([['nature',2]]);
 assert.equal(resolveDerived(base,[c],ctx).values.get('nature'),6);
 assert.equal(resolveDerived(new Map([['nature',8]]),[c],ctx).values.get('nature'),8);
 assert.equal(compileDerived({...r,value:6},b).status,'unsupported');
 assert.equal(compileDerived({...r,mode:'add'},b).status,'unsupported');
 const dynamic={...compileDerived({...r,value:'@item.rank'},b),id:'d'};
 assert.throws(()=>resolveDerived(base,[dynamic],{...ctx,factsFor:()=>new Map([['@item.rank',5]])}),/Invalid Foundry rank/);
 assert.throws(()=>resolveDerived(base,[c,{...c,id:'i',kind:'integer'}],ctx),/Conflicting slot kinds/);
});

test('off-guard threshold is boolean or level; zero is not false',()=>{
 const p='system.attributes.flanking.offGuardable';
 const b=new Map([[p,{slot:'threshold',kind:'flank-threshold',phases:['applyAEs'],modes:['override']}]]);
 const r={key:'ActiveEffectLike',path:p,mode:'override',value:'@actor.level'};
 const c={...compileDerived(r,b),id:'a'};
 const ctx={phase:'applyAEs',factsFor:()=>new Map([['@actor.level',5]]),matches:()=>true};
 const base=new Map([['threshold',true]]);
 const v=resolveDerived(base,[c],ctx).values.get('threshold');
 assert.equal(v,5);assert.equal(flankThresholdAllows(v,5),false);assert.equal(flankThresholdAllows(v,6),true);
 assert.equal(flankThresholdAllows(0,1),true);
 assert.equal(flankThresholdAllows(false,20),false);
 assert.equal(flankThresholdAllows(true,0),true);
 assert.throws(()=>flankThresholdAllows(5,undefined),/Unknown/);
 const no={...compileDerived({...r,value:false},b),id:'no'};
 assert.equal(resolveDerived(base,[no],ctx).values.get('threshold'),false);
 assert.equal(resolveDerived(base,[],ctx).values.get('threshold'),true);
});
