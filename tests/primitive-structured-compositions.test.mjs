import test from 'node:test';
import assert from 'node:assert/strict';
import {structuredComposition} from '../scripts/primitive-structured-compositions.mjs';
const shape={status:'syntax-only'};
test('aura geometry without an effect list is useful partial source evidence',()=>{
 const r=structuredComposition({key:'Aura',radius:30,slug:'fear',traits:['mental','fear']},shape);
 assert.equal(r.coverage,'partial-source-declaration');
 assert.equal(r.steps[0].input.radiusFt,30);
 assert.ok(r.bindings.includes('effect-source-or-prose-binding'));
 assert.equal(structuredComposition({key:'Aura',radius:31},shape),null);
});
test('aura recipient predicates and save remain separate from owner predicate',()=>{
 const raw={key:'Aura',radius:20,predicate:['active'],effects:[{uuid:'Compendium.pf2e.effects.Item.Example',predicate:['target:trait:drow'],affects:'allies',events:['enter'],save:{type:'will',dc:20},removeOnExit:true,includesSelf:false}]};
 const r=structuredComposition(raw,shape,[{path:['effects',0,'uuid'],targetId:'effect:e',status:'exact-source'}]);
 assert.equal(r.family,'aura-effect-policies');
 const e=r.steps[1].input.effectPolicies[0];
 assert.deepEqual(e.requiredOptions,['target:trait:drow']);assert.equal(e.save.statistic,'will');assert.equal(e.includesSelf,false);
 assert.ok(r.requirements.includes('check.degree'));
});
test('owning item mutation retains exact identity and safe unresolved path',()=>{
 const r=structuredComposition({key:'ItemAlteration',itemId:'{item|id}',property:'traits',mode:'add',value:'{actor|flags.system.eidolon.tradition}'},shape);
 assert.equal(r.steps[0].input.selector.kind,'exact-owning-item');
 assert.deepEqual(r.steps[0].input.valueSource.path,['flags','system','eidolon','tradition']);
 assert.equal(structuredComposition({key:'ItemAlteration',itemId:'{item|id}',property:'traits',mode:'add',value:'{actor|__proto__.x}'},shape),null);
});
test('strike definitions and item-predicate modifications do not assume runtime authority',()=>{
 const r=structuredComposition({key:'Strike',slug:'claw',attackModifier:16,traits:['agile','unarmed'],damage:{base:{damageType:'slashing',dice:2,die:'d6',modifier:7}}},shape);
 assert.equal(r.steps[0].input.attackModifierBinding,'source-total-not-additive');
 assert.equal(r.steps[0].input.damage.dice,2);
 const a=structuredComposition({key:'AdjustStrike',definition:[{not:'item:category:unarmed'}],mode:'add',property:'property-runes',value:'flaming'},shape);
 assert.equal(a.steps[0].input.selector.kind,'strike-item-definition');
 assert.ok(a.bindings.includes('property-mode-and-value-domain'));
});
test('totm toggle is a source mode, not an unconditional roll option',()=>{
 const r=structuredComposition({key:'RollOption',option:'target:condition:off-guard',toggleable:'totm'},shape);
 assert.equal(r.steps[0].input.toggleMode,'theater-of-the-mind');
 assert.ok(r.bindings.includes('table-mode-authority'));
});
