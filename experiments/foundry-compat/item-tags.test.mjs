import test from 'node:test';
import assert from 'node:assert/strict';
import {compileTagAddition,projectTags} from './item-tags.mjs';
const rule={key:'ItemAlteration',property:'other-tags',mode:'add',itemType:'weapon',value:'reviewed-tag'};
const ctx={types:new Set(['weapon']),tags:new Set(['reviewed-tag']),itemIds:new Map([['{item|id}','w1']])};
const item={id:'w1',ownerId:'pc',type:'weapon',baseTags:['existing']};
const scope={ownerId:'pc',matches:()=>true};
test('tag addition is idempotent, per-item, reversible and preserves source trace',()=>{
 const c={...compileTagAddition(rule,ctx),id:'a'};
 const p=projectTags(item,[c,{...c,id:'b'}],scope);
 assert.deepEqual(p.tags,['existing','reviewed-tag']);
 assert.deepEqual(p.trace.map(t=>t.added),[true,false]);
 assert.deepEqual(projectTags(item,[],scope).tags,['existing']);
 assert.deepEqual(projectTags({...item,type:'armor'},[c],scope).tags,['existing']);
 assert.deepEqual(item.baseTags,['existing']);
});
test('self item references require an explicit instance mapping and never affect another item',()=>{
 const {itemType,...r}=rule;
 const c={...compileTagAddition({...r,itemId:'{item|id}'},ctx),id:'a'};
 assert.equal(c.status,'candidate');
 assert.deepEqual(projectTags({...item,id:'w2'},[c],scope).tags,['existing']);
 assert.deepEqual(projectTags(item,[c],scope).tags,['existing','reviewed-tag']);
 assert.equal(compileTagAddition({...r,itemId:'{item|id}'},{...ctx,itemIds:new Map()}).status,'unsupported');
});
test('reject removal, traits, arbitrary injected paths and ambiguous targets',()=>{
 for(const r of [{...rule,mode:'remove'},{...rule,property:'traits'},{...rule,value:'unknown'},{...rule,itemId:'{item|id}'},{...rule,itemId:'{actor|id}'},{...rule,predicate:null}])
 assert.equal(compileTagAddition(r,ctx).status,'unsupported');
 assert.throws(()=>projectTags({...item,ownerId:'other'},[],scope),/Invalid tag/);
});
