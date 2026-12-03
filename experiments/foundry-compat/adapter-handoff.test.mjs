import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHandoff} from './adapter-handoff.mjs';
const revision='a'.repeat(40);
const record={id:'feats:example',name:'Example',type:'feat',file:'feats/example.json',parentId:null,publication:{license:'ORC'},system:{rules:[{key:'FlatModifier',selector:'attack',value:1},{key:'Aura'}]}};
const catalog={schemaVersion:1,upstream:'foundryvtt/pf2e',revision,records:[record,{...record,id:'feats:empty',system:{rules:[]}}]};
const g={catalog:'src/data/compendium/runtime-test.json',adapter:'src/lib/rules/imports/test.ts',test:'experiments/foundry-compat/test.test.ts',capability:'check.modifier',context:'owned source',owners:'A/B',records:{'feats:example':[0]}};
const config={schemaVersion:1,revision,groups:[g]};
const build=(c=config,read=()=>catalog,exists=()=>true)=>buildHandoff(c,read,exists);
test('handoff separates mapped rules, unsupported siblings, and zero-rule targets without promoting content',()=>{
 const r=build();
 assert.equal(r.summary.sources,2);assert.equal(r.summary.mappedOccurrences,1);assert.equal(r.summary.unmappedOccurrences,1);assert.equal(r.summary.zeroRuleSources,1);
 const source=r.sources.find(s=>s.id===record.id);
 assert.equal(source.wholeEntryVerified,false);
 assert.equal(source.rules[0].evidence,'experimental-path-reference');
 assert.equal(source.rules[1].evidence,'unmapped-sibling');
 assert.ok(r.sources.every(s=>s.rules.every(x=>x.activation==='none')));
 assert.match(source.rules[0].ruleHash,/^[a-f0-9]{64}$/);
 assert.deepEqual(build(),r);
});
test('handoff rejects missing adapters, stale revisions, ambiguous sources, unknown indices and duplicate ownership',()=>{
 assert.throws(()=>build(config,()=>catalog,()=>false),/Missing adapter/);
 assert.throws(()=>build(config,()=>({...catalog,revision:'b'.repeat(40)})));
 assert.throws(()=>build(config,()=>({...catalog,records:[record,record]})));
 assert.throws(()=>build({...config,groups:[{...g,records:{'feats:unknown':[0]}}]}),/Unbound source/);
 assert.throws(()=>build({...config,groups:[{...g,records:{'feats:example':[2]}}]}),/Invalid occurrence/);
 assert.throws(()=>build({...config,groups:[g,g]}),/Duplicate pilot owner/);
});
test('cross-catalog repeated source identity is consolidated only with equal source and distinct rule ownership',()=>{
 const other={...g,catalog:'src/data/compendium/runtime-other.json',records:{'feats:example':[1]}};
 const r=build({...config,groups:[g,other]});
 assert.equal(r.summary.sources,2);assert.equal(r.summary.mappedOccurrences,2);assert.equal(r.summary.unmappedOccurrences,0);
 assert.equal(r.sources.find(s=>s.id===record.id).wholeEntryVerified,false);
 assert.throws(()=>build({...config,groups:[g,other]},p=>p===g.catalog?catalog:{...catalog,records:[{...record,name:'Conflicting'}]}),/Conflicting source/);
});
test('rule hashes reflect mechanics not JSON key insertion order',()=>{
 const r=build(),rule=r.sources.find(s=>s.id===record.id).rules[0];
 const reorder={...record,system:{rules:[{value:1,selector:'attack',key:'FlatModifier'},record.system.rules[1]]}};
 assert.equal(build(config,()=>({...catalog,records:[reorder]})).sources[0].rules[0].ruleHash,rule.ruleHash);
 const changed={...reorder,system:{rules:[{value:2,selector:'attack',key:'FlatModifier'},record.system.rules[1]]}};
 assert.notEqual(build(config,()=>({...catalog,records:[changed]})).sources[0].rules[0].ruleHash,rule.ruleHash);
});

test('handoff rejects missing grant targets and cyclic or foreign sibling requirements',()=>{
 const grant={...record,system:{rules:[{key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.Empty'}]}};
 const grantCatalog={...catalog,records:[grant,catalog.records[1]]};
 const edge={occurrence:'feats:example/rule:0',target:'feats:empty',kind:'grant',nativeBinding:'basic:test'};
 assert.throws(()=>build(config,()=>grantCatalog),/Missing exact grant dependency/);
 assert.equal(build({...config,dependencies:[edge]},()=>grantCatalog).summary.dependencies,1);
 assert.throws(()=>build({...config,dependencies:[{...edge,target:'missing'}]},()=>grantCatalog),/Missing grant target/);
 const both={...config,groups:[{...g,records:{'feats:example':[0,1]}}]};
 const sibling={occurrence:'feats:example/rule:0',target:'feats:example/rule:1',kind:'requires-occurrence',nativeBinding:'check.modifier'};
 assert.throws(()=>build({...both,dependencies:[sibling,{...sibling,occurrence:sibling.target,target:sibling.occurrence}]}),/Cyclic sibling dependencies/);
 assert.throws(()=>build({...both,dependencies:[{...sibling,target:'feats:unknown/rule:0'}]}),/Invalid sibling dependency/);
});
