import test from 'node:test';
import assert from 'node:assert/strict';
import {translatePredicate,translateRule,preflightSnapshot} from '../scripts/foundry-rule-preflight.mjs';
const opts = new Map(['a','b','c','level:1'].map(x=>[x,x]));
const evaluate = (p,o)=> 'all' in p?p.all.every(x=>evaluate(x,o)):'any' in p?p.any.some(x=>evaluate(x,o)):'not' in p?!evaluate(p.not,o):o.includes(p.option);
test('logical predicate shapes agree with pinned Foundry semantics',()=>{
 const cases = [
   [[{and:['a','b']}],(a,b)=>a&&b],
   [[{or:['a','b']}],(a,b)=>a||b],
   [[{nand:['a','b']}],(a,b)=>!(a&&b)],
   [[{nor:['a','b']}],(a,b)=>!(a||b)],
   [[{xor:['a','b','c']}],(a,b,c)=>[a,b,c].filter(Boolean).length===1],
   [[{iff:['a','b','c']}],(a,b,c)=>(a&&b&&c)||(!a&&!b&&!c)],
   [[{if:'a',then:'b'}],(a,b)=>!a||b],
   [[{not:'a'}],a=>!a],
   [[{eq:['x','x']}],()=>true],
   [[{eq:['x','y']}],()=>false],
   [[{eq:['level',1]}],()=>true],
 ];
 for(const [raw,expected] of cases) {
   const r=translatePredicate(raw,opts); assert.equal(r.status,'candidate');
   for(let n=0;n<8;n++){
     const bits=[1,2,4].map(x=>Boolean(n&x));
     const active=['a','b','c'].filter((_,i)=>bits[i]).concat('level:1');
     assert.equal(evaluate(r.predicate,active),expected(...bits),JSON.stringify(raw));
   }
 }
});
test('unknown, dynamic and numeric comparisons fail closed even beneath negation',()=>{
 for(const raw of [[{not:'missing'}],[{nor:['a','missing']}],[{not:{gte:['self:level',11]}}],[{not:'{item|id}'}],[{foo:['a']}],null,[{}],[{eq:['x','{actor|id}']}]]) {
   assert.equal(translatePredicate(raw,opts).status,'unsupported');
 }
});
const record={id:'feats:2kwXTUjYYhoAGySr',name:'Incredible Initiative',type:'feat',file:'feats/general/level-1/incredible-initiative.json',publication:{remaster:true},system:{actionType:{value:'passive'}}};
const rule={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
const context={selectors:new Map([['initiative','initiative']]),options:opts};
test('real Incredible Initiative rule yields a traceable candidate, not a live modifier',()=>{
 const r=translateRule(record,rule,0,context);
 assert.equal(r.status,'candidate');assert.equal(r.modifier.value,2);
 assert.equal(r.modifier.type,'circumstance');assert.equal(r.modifier.source.id,record.id);
 assert.equal(r.id,record.id+'/rule:0');assert.equal(r.modifier.selector,'initiative');
 assert.ok(r.requirements.length);
});
test('no silent field loss, implicit activation or unsafe dynamic values',()=>{
 for(const changes of [{value:'@actor.level'},{force:true},{requiresEquipped:true},{slug:'custom'},{selector:['initiative','all']},{predicate:[{not:'missing'}]}]){
  assert.equal(translateRule(record,{...rule,...changes},0,context).status,'unsupported');
 }
 assert.equal(translateRule({...record,type:'equipment'},rule,0,context).status,'unsupported');
 assert.equal(translateRule({...record,system:{actionType:{value:'action'}}},rule,0,context).status,'unsupported');
 assert.equal(translateRule(record,rule,0).code,'unmapped-selector');
 assert.equal(translateRule(record,{...rule,ignored:true},0,context).status,'disabled');
});
test('preflight distinguishes no-rule content, candidates and unsupported elements',()=>{
 const r=preflightSnapshot({records:[{...record,system:{...record.system,rules:[rule,{key:'GrantItem'}]}},{...record,id:'feats:empty',system:{rules:[]}}]},context);
 assert.deepEqual(r.counts,{candidate:1,unsupported:1,disabled:0});
 assert.equal(r.documents[0].status,'requires-review');
 assert.equal(r.documents[1].status,'no-rule-elements');
});

test('expanded logical expressions have a bounded output size',()=>{
 let expr='a'; for(let i=0;i<6;i++) expr={xor:[expr,'b','c','a','b','c','a','b']};
 assert.equal(translatePredicate([expr],opts).code,'predicate-budget');
});

test('toggleable RollOption requires an explicit execution binding',()=>{
 const active={...record,system:{actionType:{value:'reaction'}}};
 const rule={key:'RollOption',option:'nimble-dodge',toggleable:true};
 assert.equal(translateRule(active,rule,0).status,'unsupported');
 const ctx={scopedOptions:new Map([['nimble-dodge','scope:nimble-dodge']])};
 assert.equal(translateRule(active,rule,0,ctx).option,'scope:nimble-dodge');
 assert.equal(translateRule(active,{...rule,value:true},0,ctx).status,'unsupported');
 assert.equal(translateRule(active,{...rule,toggleable:false},0,ctx).status,'unsupported');
 const modifier={key:'FlatModifier',selector:'ac',type:'circumstance',value:2,predicate:['nimble-dodge']};
 const scope={...ctx,selectors:new Map([['ac','ac']]),options:ctx.scopedOptions};
 assert.equal(translateRule(active,modifier,1,scope).status,'unsupported');
 assert.equal(translateRule(active,modifier,1,{...scope,authorizedSourceIds:new Set([active.id])}).status,'candidate');
});
