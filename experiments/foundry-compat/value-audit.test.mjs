import test from 'node:test';
import assert from 'node:assert/strict';
import {probeValue,createValueAudit} from './value-audit.mjs';
import {profile} from './translator-profile.mjs';
const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
const record=(id,rules)=>({id,type:'feat',parentId:null,system:{level:{value:1},actionType:{value:'passive'},rules}});
test('dynamic values compose with prior diagnostic adapters without mutation',()=>{
 const r={...flat,slug:'example',value:'floor(@actor.level / 2)',predicate:[{gte:['actor:level',5]}]};
 const before=structuredClone(r),p=probeValue(record('f',[r]),r,0);
 assert.equal(p.base.code,'dynamic-value');assert.equal(p.valueShape.status,'mapping-review');
 assert.equal(p.compiled.evaluate(new Map([['@actor.level',7]])),3);
 assert.deepEqual(r,before);
});
test('value grammar never bypasses unrelated damage or lifecycle restrictions',()=>{
 for(const r of [{...flat,value:'@actor.level',damageType:'fire'},{...flat,value:'random(@actor.level)'},{...flat,value:{brackets:[]}},{...flat,value:'@actor.level',predicate:[{not:'{item|name}'}]}])
  assert.equal(probeValue(record('f',[r]),r,0).valueShape.status,'shape-blocked');
});
test('census preserves actual native results and reports damage field combinations',()=>{
 const rules=[flat,{...flat,value:'@actor.level'},{...flat,value:'@actor.level',damageType:'fire',critical:true},{...flat,value:'1d6 + @actor.level'},{...flat,ignored:true}];
 const a=createValueAudit();
 const p=profile([{pack:'feats',record:record('feats:a',rules)}],'a'.repeat(40),a.translate),r=a.result();
 assert.equal(r.occurrences,4);assert.equal(r.baselineCandidates,1);
 assert.equal(r.nonliteralValues,3);assert.equal(r.compiledValues,2);assert.equal(r.recovered,1);
 assert.equal(r.recoveredLowRootDocuments,1);assert.equal(r.regressions,0);
 assert.deepEqual(r.damageFieldPatterns,{'damageType+critical':1});
 assert.deepEqual(r.factReferences,{'@actor.level':2});
 assert.equal(p.statuses['mapping-review'],1);assert.equal(p.statuses['shape-blocked'],3);
});
