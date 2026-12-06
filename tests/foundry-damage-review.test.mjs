import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './foundry-capability-inventory.test.mjs';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
import {buildProgressionRootHandoff} from '../scripts/foundry-progression-review.mjs';
import {buildGrantHandoff} from '../scripts/foundry-grant-handoff.mjs';
import {inspectLegacyBracketValues} from '../scripts/foundry-contextual-number.mjs';
import {buildDamageAlterationDraft} from '../scripts/foundry-damage-review.mjs';
test('damage critical policies and inherited dice are not collapsed',()=>{
 const rules=[undefined,null,true,false].map(critical=>({key:'DamageDice',selector:'strike-damage',diceNumber:1,...(critical===undefined?{}:{critical})}));
 const r=compileArchive(fixture(rules));
 assert.ok(r.occurrences.every(x=>x.reviewOperation.status==='lowered-review'));
 const ops=r.occurrences.map(x=>x.reviewOperation.operation.damage);
 assert.deepEqual(ops.map(x=>x.criticalPolicy),['normal-and-critical-doubled','normal-and-critical-doubled','critical-only-undoubled','normal-and-critical-undoubled']);
 assert.ok(ops.every(x=>x.inheritedDieSize&&x.inheritedDamageType));
 assert.equal(r.summary.executable,0);
});
test('base overrides remain separate from additive dice and reject conflicting fields',()=>{
 const raw={key:'DamageDice',selector:'strike-damage',override:{upgrade:true}};
 const r=compileArchive(fixture([raw,{...raw,override:{diceNumber:'@actor.level',damageType:'fire'}},{...raw,override:{upgrade:true,downgrade:true}},{...raw,override:{upgrade:true,dieSize:'d8'}},{...raw,override:{unknown:true}},{key:'DamageDice',selector:'damage',diceNumber:1,tags:['special']},{key:'DamageDice',selector:'damage',diceNumber:1,category:'wrong'}]));
 assert.equal(r.occurrences[0].reviewOperation.operation.damage.diceNumber,0);
 assert.equal(r.occurrences[0].reviewOperation.operation.damage.baseDiceOverrideReviewRequired,true);
 assert.equal(r.occurrences[1].reviewOperation.status,'lowered-review');
 assert.ok(r.occurrences.slice(2).every(x=>x.reviewOperation.status==='blocked'));
});
test('term-local alteration requires reviewed selector, exact term and priority',()=>{
 const raw={key:'DamageAlteration',selectors:['strike-damage'],property:'dice-number',mode:'add',value:'@actor.level',predicate:['active'],priority:20};
 const r=compileArchive(fixture([raw,{...raw,property:'dice-faces',mode:'upgrade',value:null},{...raw,property:'damage-type',mode:'override',value:'cold'},{...raw,property:'damage-type',mode:'override',value:'bleed'},{...raw,property:'tags',value:'test'}]));
 assert.deepEqual(r.occurrences.map(x=>x.reviewOperation.status),['lowered-review','lowered-review','lowered-review','blocked','blocked']);
 const row=r.occurrences[0],d=r.documents.find(x=>x.id===row.sourceId);
 const binding={sourceFingerprint:d.sourceFingerprint,rawFingerprint:row.rawFingerprint,priority:20,termId:'exact-term',selectorMap:new Map([['strike-damage','damage:weapon']]),nativeSelectors:['damage:weapon'],options:new Map([['active','native:active']]),contextualFacts:new Map([['@actor.level','self:level']])};
 const out=buildDamageAlterationDraft(d,row,binding);
 assert.equal(out.status,'native-damage-alteration-shape-review');assert.deepEqual(out.contribution.value,{fact:'self:level'});assert.equal(Object.hasOwn(out,'stamp'),false);
 assert.equal(buildDamageAlterationDraft(d,row,{...binding,termId:null}).code,'explicit-damage-term-selector-and-order-required');
 assert.equal(buildDamageAlterationDraft(d,row,{...binding,priority:21}).code,'explicit-damage-term-selector-and-order-required');
 assert.equal(buildDamageAlterationDraft(d,row,{...binding,nativeSelectors:['damage:weapon','damage:spell']}).code,'explicit-damage-term-selector-and-order-required');
 assert.equal(buildDamageAlterationDraft(d,row,{...binding,options:new Map()}).code,'unmapped-option');
 assert.equal(buildDamageAlterationDraft(d,row,{...binding,contextualFacts:new Map()}).code,'unmapped-contextual-reference');
});

test('legacy bracket values are diagnosed without assumed resolution or default',()=>{
 const raw={key:'FlatModifier',selector:'initiative',type:'status',value:{brackets:[{end:4,value:1},{start:4,end:8,value:2},{start:10,value:'@actor.level'}]}};
 const r=compileArchive(fixture([raw])),o=r.occurrences[0].reviewOperation;
 assert.equal(o.status,'blocked');assert.ok(o.issues.includes('legacy-bracket-resolution-unverified'));
 const b=o.operation.legacyBrackets[0];assert.equal(b.fieldHint,'actor|level');assert.equal(b.sourceField,null);assert.equal(b.nativeBindingAllowed,false);
 assert.equal(b.openStart,true);assert.equal(b.openEnd,true);
 assert.ok(b.issues.includes('overlapping-bracket-ranges'));assert.ok(b.issues.includes('internal-bracket-gap'));
 assert.deepEqual(b.rows[2].expression.requiredReferences,['@actor.level']);
 const bad=inspectLegacyBracketValues({value:{field:'actor|__proto__.value',brackets:[{start:5,end:1,value:1},{value:'eval(1)'}]}});
 assert.ok(bad[0].issues.includes('unsupported-bracket-field'));assert.ok(bad[0].issues.includes('invalid-bracket-bounds'));assert.ok(bad[0].issues.includes('unsupported-bracket-operand'));
});
test('structured progression root packet preserves actual source path without certifying root',()=>{
 const a=fixture([]),{meta,record}=a.rules[0],old=meta.id;
 a.docs.delete(old);Object.assign(meta,{id:'classes:owner',pack:'classes',type:'class'});Object.assign(record,meta);a.docs.set(meta.id,meta);
 Object.assign(record.system,{hp:8,perception:1,savingThrows:{fortitude:1,reflex:1,will:1},
  attacks:{unarmed:1,simple:1,martial:1,advanced:0},defenses:{unarmored:1,light:1,medium:0,heavy:0},
  items:{feature:{uuid:'Compendium.pf2e.feats-srd.Item.target',level:3,name:'Target'}}});
 a.documentFingerprints=new Map([[meta.id,'a'.repeat(64)],['feats:target','b'.repeat(64)]]);
 const r=compileArchive(a),d=r.documents.find(x=>x.id===meta.id),e=r.grantReview.find(x=>x.id===d.id),p=r.progressionReview[0];
 const binding={sourceFingerprint:d.sourceFingerprint,edgePolicies:new Map()};
 assert.equal(buildGrantHandoff(d,e,binding).status,'blocked');
 const out=buildProgressionRootHandoff(d,e,p,binding);
 assert.equal(out.status,'native-progression-root-shape-review',JSON.stringify(out));
 assert.equal(out.structuredEdges[0].occurrenceId,d.id+'/progression:feature');
 assert.deepEqual(out.structuredEdges[0].sourcePath,['system','items','feature']);
 assert.equal(out.structuredEdges[0].minLevel,3);
 assert.equal(out.inventoryComplete,false);assert.equal(Object.hasOwn(out,'reviewId'),false);
 assert.equal(r.grantReview.find(x=>x.id==='feats:target').status,'grant-shape-review');
 const bad=structuredClone(p);bad.progression[0].raw.level=4;
 assert.equal(buildProgressionRootHandoff(d,e,bad,binding).code,'invalid-progression-root-entry');
 assert.equal(buildProgressionRootHandoff(d,e,{...p,progression:[]},binding).code,'stale-or-blocked-progression-root');
 const duplicate={...p,progression:[p.progression[0],{...p.progression[0],referenceId:d.id+'/progression:other',sourcePath:['system','items','other'],target:{...p.progression[0].target,referenceId:d.id+'/progression:other'}}]};
 assert.equal(buildProgressionRootHandoff({...d,dependencyIds:[...d.dependencyIds,d.id+'/progression:other']},e,duplicate,binding).code,'possible-duplicate-progression-target');
 assert.equal(r.summary.executable,0);
});
