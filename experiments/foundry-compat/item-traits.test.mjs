import test from 'node:test';
import assert from 'node:assert/strict';
import {compilePlainTrait,projectPlainTraits} from './item-traits.mjs';
const rule={key:'ItemAlteration',property:'traits',mode:'add',itemType:'weapon',value:'agile'};
const scope={types:new Set(['weapon']),allowedTraits:new Set(['agile','finesse','modular','thrown-20','deadly-d8','reach']),options:new Map(),itemIds:new Map([['{item|id}','weapon1']])};
const item={id:'weapon1',ownerId:'pc',type:'weapon',baseTraits:['finesse','deadly-d8']};
const context={ownerId:'pc',matches:()=>true};
test('plain trait additions and removals preserve independent base and annotated traits',()=>{
 const a={...compilePlainTrait(rule,scope),id:'a'},b={...compilePlainTrait({...rule,value:'finesse',mode:'remove'},scope),id:'b'};
 assert.equal(a.status,'candidate');assert.equal(b.status,'candidate');
 assert.deepEqual(projectPlainTraits(item,[a,b],context).traits,['deadly-d8','agile']);
 assert.deepEqual(projectPlainTraits(item,[],context).traits,item.baseTraits);
 const noOp={...compilePlainTrait({...rule,mode:'remove'},scope),id:'missing'};
 assert.deepEqual(projectPlainTraits(item,[noOp],context).traits,item.baseTraits);
 assert.equal(projectPlainTraits(item,[noOp],context).trace[0].changed,false);
});
test('configured, parameterized and unknown traits are not admitted by a generic allowlist',()=>{
 for(const value of ['modular','thrown-20','deadly-d8','reach','unknown',{trait:'reach',annotation:10}])
   assert.equal(compilePlainTrait({...rule,value},scope).status,'unsupported');
 assert.equal(compilePlainTrait({...rule,predicate:[{not:'unmapped'}]},scope).status,'unsupported');
 assert.throws(()=>projectPlainTraits({...item,ownerId:'other'},[],context),/Invalid trait/);
});
test('explicit instance targeting cannot affect a sibling item',()=>{
 const {itemType,...r}=rule;
 const c={...compilePlainTrait({...r,itemId:'{item|id}'},scope),id:'a'};
 assert.deepEqual(projectPlainTraits({...item,id:'weapon2'},[c],context).traits,item.baseTraits);
 assert.deepEqual(projectPlainTraits(item,[c],context).traits,['finesse','deadly-d8','agile']);
});
