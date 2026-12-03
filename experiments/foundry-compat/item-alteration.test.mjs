import test from 'node:test';
import assert from 'node:assert/strict';
import {compileItemAlteration,projectItemAlterations} from './item-alteration.mjs';
const bindings=new Map([['check-penalty',{slot:'check',types:['armor'],modes:['add','override']}],['dex-cap',{slot:'dex',types:['armor'],modes:['add','override']}]]);
const rule={key:'ItemAlteration',itemType:'armor',property:'check-penalty',mode:'add',value:2,predicate:['item:equipped']};
const options=new Map([['item:equipped','equipped']]);
const item={id:'armor1',ownerId:'pc',type:'armor',base:new Map([['check',-1],['dex',2]])};
const ctx={ownerId:'pc',matches:(_p,_id,itemId)=>itemId==='armor1',factsFor:()=>new Map()};
test('per-item predicate, sign clamp and fresh base restoration',()=>{
 const c={...compileItemAlteration(rule,{bindings,options}),id:'feat1:rule0'};
 assert.equal(c.status,'candidate');
 assert.equal(projectItemAlterations(item,[c],ctx).values.get('check'),0);
 assert.equal(projectItemAlterations({...item,id:'armor2'},[c],ctx).values.get('check'),-1);
 assert.equal(projectItemAlterations(item,[],ctx).values.get('check'),-1);
 assert.equal(item.base.get('check'),-1);
 assert.throws(()=>projectItemAlterations({...item,ownerId:'other'},[c],ctx),/Invalid item/);
});
test('runes, arbitrary item IDs, nonmatching property types and unknown facts stay blocked',()=>{
 for(const r of [{...rule,property:'runes-potency'},{...rule,itemId:'armor1'},{...rule,itemType:'shield'},{...rule,predicate:[{not:'unknown'}]}])
 assert.equal(compileItemAlteration(r,{bindings,options}).status,'unsupported');
 const c={...compileItemAlteration({...rule,value:'@actor.level'},{bindings,options}),id:'a'};
 assert.throws(()=>projectItemAlterations(item,[c],ctx),/Missing/);
 assert.throws(()=>projectItemAlterations(item,[c,c],ctx),/Unverified/);
});
