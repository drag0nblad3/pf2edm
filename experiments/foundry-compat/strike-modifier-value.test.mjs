import test from 'node:test';
import assert from 'node:assert/strict';
import {materializeStrikeModifier} from './strike-modifier-value.mjs';
const rule={key:'FlatModifier',selector:'strike-damage',slug:'fearsome-brute',type:'circumstance',value:'2 * @target.conditions.frightened.badge.value',predicate:['target:condition:frightened']};
const adjustment={key:'AdjustModifier',mode:'multiply',selector:'strike-damage',slug:'fearsome-brute',value:1.5,predicate:[{gte:['skill:intimidation:rank',3]}]};
const scope={facts:new Map([['@target.conditions.frightened.badge.value',2]]),domains:new Map([['skill:intimidation:rank',[3]]]),options:new Map(),activeOptions:[],context:{actorId:'pc',targetIds:['enemy'],source:{id:'feat',kind:'feat',name:'Feat'},actionId:'strike',traits:{},options:[],facts:{}}};
test('reviewed formula and adjustment materialize before native typed stacking',()=>{
 const a=materializeStrikeModifier(rule,adjustment,scope);
 assert.equal(a.ok,true);assert.equal(a.rule.value,6);
 assert.deepEqual(a.rule.predicate,rule.predicate);
 assert.equal(Object.hasOwn(a.rule,'slug'),false);assert.equal(rule.slug,'fearsome-brute');
 assert.equal(materializeStrikeModifier(rule,adjustment,{...scope,domains:new Map([['skill:intimidation:rank',[2]]])}).rule.value,4);
});
test('missing facts, wrong slug/selector and unsupported fields fail closed',()=>{
 for(const a of [{...adjustment,slug:'other'},{...adjustment,selector:'ac'},{...adjustment,mode:'add'},{...adjustment,value:'@actor.level'},{...adjustment,force:true}])
   assert.equal(materializeStrikeModifier(rule,a,scope).ok,false);
 assert.equal(materializeStrikeModifier(rule,null,scope).code,'unreviewed-slug');
 assert.equal(materializeStrikeModifier(rule,adjustment,{...scope,domains:new Map()}).ok,false);
 assert.equal(materializeStrikeModifier(rule,adjustment,{...scope,facts:new Map()}).ok,false);
 assert.equal(materializeStrikeModifier(rule,{...adjustment,value:1.25},{...scope,facts:new Map([['@target.conditions.frightened.badge.value',1]])}).code,'noninteger-result');
});
