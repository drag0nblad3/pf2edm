import test from 'node:test';
import assert from 'node:assert/strict';
import {probeExtensions,createExtensionAudit,numericDomains} from './extension-audit.mjs';
import {profile} from './translator-profile.mjs';
const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
const record=(id,rules)=>({id,type:'feat',parentId:null,system:{level:{value:1},actionType:{value:'passive'},rules}});
const numeric=[{gte:['actor:level',5]}];
test('measure slug and numeric compatibility independently and together',()=>{
 const r={...flat,slug:'test',predicate:numeric},f=record('f',[r]),p=probeExtensions(f,r,0);
 assert.equal(p.before.status,'shape-blocked');
 assert.equal(p.slugOnly.code,'unsupported-comparison');
 assert.equal(p.numericOnly.code,'unhandled-field');
 assert.equal(p.both.status,'mapping-review');
 assert.deepEqual(p.domains,['actor:level']);
 assert.deepEqual(r,{...flat,slug:'test',predicate:numeric});
});
test('do not erase unsupported slugs, fields, predicates or values',()=>{
 for(const rule of [
 {...flat,slug:'{item|slug}',predicate:numeric},
 {...flat,slug:'x',damageType:'fire',predicate:numeric},
 {...flat,slug:'x',value:'@actor.level',predicate:numeric},
 {...flat,slug:'x',predicate:[{not:{gte:['@actor.level',5]}}]},
 {...flat,predicate:[{gte:['actor:level',5]},{unknown:'x'}]}
 ])assert.equal(probeExtensions(record('f',[rule]),rule,0).both.status,'shape-blocked');
 assert.deepEqual([...numericDomains([{if:{lt:['actor:level','target:level']},then:'x'}]).domains.keys()],['actor:level','target:level']);
});
test('census retains original native results and separates overlap',()=>{
 const rules=[flat,{...flat,slug:'x'},{...flat,predicate:numeric},{...flat,slug:'x',predicate:numeric},{...flat,ignored:true}];
 const a=createExtensionAudit();
 const p=profile([{pack:'feats',record:record('feats:a',rules)}],'a'.repeat(40),a.translate);
 const s=a.result();
 assert.equal(s.occurrences,4);assert.equal(s.baselineCandidates,1);
 assert.equal(s.slugRecovered,1);assert.equal(s.numericRecovered,1);
 assert.equal(s.combinedRecovered,3);assert.equal(s.requiresBoth,1);
 assert.equal(s.regressions,0);assert.equal(s.recoveredLowRootDocuments,1);
 assert.equal(p.statuses['mapping-review'],1);
 assert.equal(p.statuses['shape-blocked'],3);
 assert.equal(p.statuses.disabled,1);
});
