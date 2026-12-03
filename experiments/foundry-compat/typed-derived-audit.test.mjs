import test from 'node:test';
import assert from 'node:assert/strict';
import {probeTypedDerived} from './typed-derived-audit.mjs';
const r=(path,value,extra={})=>({key:'ActiveEffectLike',path,value,mode:'override',...extra});
test('boolean paths use strict typed overrides, never generic coercion',()=>{
 const p=probeTypedDerived(r('system.attributes.hp.negativeHealing',true));
 assert.equal(p.baseline.status,'unsupported');assert.equal(p.combined.status,'candidate');assert.equal(p.kind,'boolean');
 assert.equal(probeTypedDerived(r('system.attributes.hp.negativeHealing',1)).combined.status,'unsupported');
 assert.equal(probeTypedDerived(r('flags.system.unknown',true)).combined.status,'unsupported');
});
test('rank paths require explicit rank bounds and use diagnostic numeric predicate validation',()=>{
 const p=probeTypedDerived(r('system.skills.nature.rank',2,{mode:'upgrade',predicate:[{gte:['self:level',5]}]}));
 assert.equal(p.typed.code,'predicate:unsupported-comparison');assert.equal(p.combined.status,'candidate');assert.equal(p.kind,'rank');
 assert.equal(probeTypedDerived(r('system.skills.nature.rank',8)).combined.status,'unsupported');
 assert.equal(probeTypedDerived(r('system.skills.nature.rank',2,{predicate:[{gte:['{item|rank}',5]}]})).combined.status,'unsupported');
});
