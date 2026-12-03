import test from 'node:test';
import assert from 'node:assert/strict';
import {compileRollTwice} from './roll-twice.mjs';
const rule={key:'RollTwice',selector:'attack-roll',keep:'higher'};
const selectors=new Map([['attack-roll','attack']]);
test('RollTwice only binds reviewed selectors and keeps the explicit die policy',()=>{
 const result=compileRollTwice(rule,{selectors});
 assert.equal(result.status,'candidate');assert.equal(result.selector,'attack');assert.equal(result.keep,'higher');
 assert.equal(compileRollTwice({...rule,keep:'lower'},{selectors}).keep,'lower');
 assert.equal(compileRollTwice(rule).code,'unbound-selector');
 assert.equal(compileRollTwice({...rule,selector:['attack-roll']},{selectors}).code,'unsupported-selector-keep');
 assert.equal(compileRollTwice({...rule,keep:'middle'},{selectors}).code,'unsupported-selector-keep');
 assert.equal(compileRollTwice({...rule,removeAfterRoll:true},{selectors}).code,'extra-field');
 assert.equal(compileRollTwice({...rule,ignored:true},{selectors}).status,'disabled');
 assert.notEqual(compileRollTwice({...rule,predicate:[{not:'unknown'}]},{selectors}).status,'candidate');
});
