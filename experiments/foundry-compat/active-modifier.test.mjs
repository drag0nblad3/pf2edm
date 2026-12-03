import test from 'node:test';
import assert from 'node:assert/strict';
import {compileActiveModifier} from './active-modifier.mjs';
const rule={key:'FlatModifier',selector:['attack-roll','damage'],type:'status',value:1};
const binding={selector:'attack',selectors:new Map([['attack-roll','attack']])};
test('active modifier requires explicit statistic scope and compiles source value',()=>{
 const c=compileActiveModifier(rule,binding);
 assert.equal(c.status,'candidate');assert.equal(c.value.evaluate(new Map()),1);
 const scaled=compileActiveModifier({...rule,value:'max(1,floor(@item.level/3))'},binding);
 assert.equal(scaled.status,'candidate');assert.equal(scaled.value.evaluate(new Map([['@item.level',6]])),2);
 assert.throws(()=>scaled.value.evaluate(new Map()));
 assert.equal(compileActiveModifier({...rule,slug:'bless'},{...binding,slug:'bless'}).status,'candidate');
});
test('active modifier rejects unbound selectors, predicates, slug and lifetime-changing fields',()=>{
 for(const r of [{...rule,selector:'ac'},{...rule,slug:'unknown'},{...rule,type:'circumstance'},{...rule,predicate:[{not:'unknown'}]},{...rule,selector:['attack-roll','attack-roll']},{...rule,removeAfterRoll:'if-enabled'},{...rule,damageType:'fire'}])assert.notEqual(compileActiveModifier(r,binding).status,'candidate',JSON.stringify(r));
 assert.equal(compileActiveModifier({...rule,ignored:true},binding).status,'disabled');
});
