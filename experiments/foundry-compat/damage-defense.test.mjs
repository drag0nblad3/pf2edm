import test from 'node:test';
import assert from 'node:assert/strict';
import {compileDamageDefense,materializeDamageDefense} from './damage-defense.mjs';
const bindings={types:new Set(['cold','fire','bludgeoning'])};
const scope={id:'reviewed:source/rule:0',ownerId:'hero',facts:new Map([['@actor.level',9]]),applicable:true};
test('IWR binds only reviewed simple damage domains and materializes fresh values',()=>{
 const compiled=compileDamageDefense({key:'Resistance',type:['cold','fire'],value:'max(1,floor(@actor.level/2))'},bindings);
 assert.equal(compiled.status,'candidate');
 const r=materializeDamageDefense(compiled,scope);
 assert.deepEqual(r.map(({kind,type,value})=>({kind,type,value})),[{kind:'resistance',type:'cold',value:4},{kind:'resistance',type:'fire',value:4}]);
 assert.equal(new Set(r.map(e=>e.id)).size,2);
 assert.deepEqual(materializeDamageDefense(compiled,{...scope,applicable:false}),[]);
 assert.throws(()=>materializeDamageDefense(compiled,{...scope,facts:new Map()}));
 const immune=compileDamageDefense({key:'Immunity',type:'fire'},bindings);
 assert.deepEqual(materializeDamageDefense(immune,scope).map(({kind,type})=>({kind,type})),[{kind:'immunity',type:'fire'}]);
 const weak=compileDamageDefense({key:'Weakness',type:'bludgeoning',value:0},bindings);
 assert.deepEqual(materializeDamageDefense(weak,scope),[]);
});
test('IWR refuses condition immunity, removals, custom definitions, exceptions and unbound predicates',()=>{
 for(const rule of [
 {key:'Immunity',type:'unconscious'},
 {key:'Immunity',type:'fire',value:1},
 {key:'Resistance',type:'all-damage',value:1},
 {key:'Resistance',type:['fire','fire'],value:1},
 {key:'Weakness',type:'{item|choice}',value:1},
 {key:'Resistance',type:'fire',mode:'remove',value:1},
 {key:'Resistance',type:'fire',override:true,value:1},
 {key:'Resistance',type:'fire',doubleVs:['cold'],value:1},
 {key:'Immunity',type:'fire',exceptions:['magical']},
 {key:'Weakness',type:'fire',definition:['fire'],value:1},
 {key:'Weakness',type:'fire',predicate:[{not:'unbound'}],value:1}
 ])assert.notEqual(compileDamageDefense(rule,bindings).status,'candidate',JSON.stringify(rule));
 assert.equal(compileDamageDefense({key:'Weakness',type:'fire',value:1,ignored:true},bindings).status,'disabled');
});
