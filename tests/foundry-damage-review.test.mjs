import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './foundry-capability-inventory.test.mjs';
import {compileArchive} from '../scripts/foundry-unified-compiler.mjs';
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
