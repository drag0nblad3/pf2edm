import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,flat,grant,revision} from './foundry-capability-inventory.test.mjs';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
import {buildDerivedHandoff} from '../scripts/foundry-derived-handoff.mjs';
import {buildItemHandoff} from '../scripts/foundry-item-handoff.mjs';
import {buildGrantHandoff} from '../scripts/foundry-grant-handoff.mjs';
test('D rank and HP slots preserve source phase and unconverted rank operand',()=>{
 const r=compileArchive(fixture([
  {key:'ActiveEffectLike',path:'system.proficiencies.attacks.martial.rank',mode:'upgrade',value:2,phase:'beforeDerived'},
  {key:'ActiveEffectLike',path:'system.proficiencies.defenses.light.rank',mode:'override',value:1},
  {key:'ActiveEffectLike',path:'system.attributes.hp.recoveryMultiplier',mode:'remove',value:1},
  {key:'ActiveEffectLike',path:'system.attributes.hp.recoveryMultiplier',mode:'add',value:1,phase:'beforeDerived'}
 ]));
 const e=r.derivedReview[0],doc=r.documents.find(d=>d.id===e.id),row=r.occurrences[0];
 assert.equal(e.candidates.length,3);assert.equal(e.issues[0].code,'unsupported-derived-phase-or-priority');
 assert.deepEqual(e.candidates.map(c=>c.slots[0]),['rank:attack:martial','rank:defense:light','hp:recovery-multiplier']);
 const binding={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,phase:'beforeDerived',priority:40,order:0,options:new Map()};
 const out=buildDerivedHandoff(doc,row,e,binding);
 assert.equal(out.status,'native-derived-shape-review');assert.equal(out.binding.value,2);
 assert.equal(buildDerivedHandoff(doc,row,e,{...binding,phase:'applyAEs'}).code,'explicit-reviewed-phase-order-required');
 assert.equal(r.summary.executable,0);
});
test('D item operands preserve explicit die steps and reject unsupported selection',()=>{
 const rules=[
  {key:'ItemAlteration',property:'damage-dice-faces',itemType:'weapon',mode:'upgrade',value:null},
  {key:'ItemAlteration',property:'damage-dice-faces',itemType:'weapon',mode:'override',value:8},
  {key:'ItemAlteration',property:'range-increment',itemType:'weapon',mode:'multiply',value:2},
  {key:'ItemAlteration',property:'strength',itemType:'armor',mode:'remove',value:1},
  {key:'ItemAlteration',property:'damage-dice-faces',itemType:'weapon',mode:'upgrade',value:8},
  {key:'ItemAlteration',property:'strength',itemType:'armor',mode:'add',value:0},
  {key:'ItemAlteration',property:'range-increment',itemType:'weapon',mode:'add',value:5,itemId:'unknown'}
 ];
 const r=compileArchive(fixture(rules)),e=r.itemReview[0],doc=r.documents.find(d=>d.id===e.id),row=r.occurrences[0];
 assert.equal(e.candidates.length,4);assert.equal(e.issues.length,3);
 const b={sourceFingerprint:doc.sourceFingerprint,rawFingerprint:row.rawFingerprint,sourceProperty:'damage-dice-faces',nativeProperty:'damage-dice-faces',target:{ownerId:'owner',itemId:'weapon-1',type:'weapon'},priority:40,order:0,options:new Map()};
 const out=buildItemHandoff(doc,row,e,b);assert.equal(out.status,'native-item-shape-review');assert.equal(out.value,null);
 assert.equal(r.summary.verified,0);
});

test('conditional acquisition draft requires exact predicate mappings and reevaluating grant lifecycle',()=>{
 const rules=[
  {...grant,reevaluateOnUpdate:true,predicate:['eligible'],allowDuplicate:false},
  {key:'ChoiceSet',flag:'option',allowNoSelection:true,predicate:['eligible'],choices:[{value:'one',label:'One',predicate:['available']},{value:'two',label:'Two'}]}
 ];
 const a=fixture(rules);
 a.documentFingerprints=new Map([['feats:owner','a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),entry=r.grantReview[0],doc=r.documents.find(d=>d.id===entry.id);
 assert.equal(entry.status,'grant-shape-review',JSON.stringify(entry.issues));
 assert.deepEqual(entry.edges[0].predicateSource,['eligible']);
 assert.deepEqual(entry.choices[0].alternatives[0].predicateSource,['available']);
 assert.equal(entry.choices[0].allowNoSelection,true);
 const b={sourceFingerprint:doc.sourceFingerprint,edgePolicies:new Map(entry.edges.map(e=>[e.occurrenceId,{rawFingerprint:e.rawFingerprint,lifecycle:'derived-cascade-no-duplicates',minLevel:1}]))};
 assert.equal(buildGrantHandoff(doc,entry,b).code,'explicit-acquisition-predicate-mapping-required');
 assert.equal(buildGrantHandoff(doc,entry,{...b,options:new Map([['eligible','native:eligible']])}).code,'unmapped-option');
 const out=buildGrantHandoff(doc,entry,{...b,options:new Map([['eligible','native:eligible'],['available','native:available']])});
 assert.equal(out.status,'native-grant-shape-review');
 assert.deepEqual(out.draft.edges[0].predicate,{all:[{option:'native:eligible'}]});
 assert.deepEqual(out.draft.choices[0].alternatives[0].predicate,{all:[{option:'native:available'}]});
 assert.equal(Object.hasOwn(out.draft.edges[0],'predicateSource'),false);
 assert.equal(out.inventoryComplete,false);assert.equal(r.summary.executable,0);
 for(const raw of [{...rules[0],reevaluateOnUpdate:false},{...rules[0],predicate:[]},{...rules[0],allowDuplicate:true},{...rules[0],inMemoryOnly:true}]){
  const bad=fixture([raw]);bad.documentFingerprints=a.documentFingerprints;
  assert.equal(compileArchive(bad).grantReview[0].status,'blocked');
 }
});
