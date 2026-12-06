import test from 'node:test';
import assert from 'node:assert/strict';
import {itemComposition} from '../scripts/primitive-structured-item-compositions.mjs';
const shape={status:'syntax-only'};
test('choice-selected item rune upgrades retain item selection and native property binding',()=>{
 const r=itemComposition({key:'ItemAlteration',itemId:'{item|flags.system.rulesSelections.item}',mode:'upgrade',property:'runes-potency',value:2,predicate:['chosen']},shape);
 assert.equal(r.steps[0].input.selector.kind,'item-id-from-source-path');
 assert.deepEqual(r.steps[0].input.selector.source.path,['flags','system','rulesSelections','item']);
 assert.equal(r.steps[0].input.value.value,2);
 assert.ok(r.requirements.includes('equipment.rune-transfer'));
 assert.equal(itemComposition({key:'ItemAlteration',itemId:'{actor|__proto__.id}',mode:'upgrade',property:'runes-potency',value:2},shape),null);
});
test('grant-owned description alteration is presentation, never a second effect',()=>{
 const r=itemComposition({key:'ItemAlteration',itemId:'{item|flags.system.itemGrants.dragonBreath.id}',mode:'override',property:'description',value:[{text:'PF2E.Example.{item|flags.system.rulesSelections.mode}',predicate:['active']}]},shape);
 assert.equal(r.coverage,'presentation-source-declaration');
 assert.equal(r.steps[0].primitive,'composition.prose-review');
 assert.deepEqual(r.steps[0].input.value.paragraphs[0].requiredOptions,['active']);
 assert.equal(itemComposition({key:'ItemAlteration',itemType:'spell',mode:'add',property:'description',value:[{text:'hello',unknown:true}]},shape),null);
});
test('persistent recovery and item-tag declarations use typed native concepts',()=>{
 const r=itemComposition({key:'ItemAlteration',itemType:'condition',mode:'subtract',property:'pd-recovery-dc',value:2,predicate:['item:damage:type:bleed']},shape);
 assert.ok(r.requirements.includes('damage.persistent-recovery'));
 const t=itemComposition({key:'ItemAlteration',itemId:'{item|id}',mode:'add',property:'other-tags',value:'chosen-ikon:{item|flags.system.rulesSelections.ikon}'},shape);
 assert.equal(t.steps[0].input.value.kind,'unresolved-source-template');
 assert.equal(itemComposition({key:'ItemAlteration',itemType:'weapon',mode:'add',property:'arbitrary.path',value:2},shape),null);
});
