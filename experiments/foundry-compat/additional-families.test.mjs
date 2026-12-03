import test from 'node:test';
import assert from 'node:assert/strict';
import {probeFamily,createFamilyCensus} from './additional-families.mjs';
import {selectedSkillPath} from './selected-skill.mjs';
test('diagnostic numeric lowering does not discard unsupported fields',()=>{
 const rule={key:'DamageDice',selector:'strike-damage',diceNumber:1,dieSize:'d6',predicate:[{gte:['self:level',5]}]};
 const p=probeFamily(rule);assert.equal(p.initial.code,'predicate:unsupported-comparison');assert.equal(p.result.status,'candidate');
 assert.equal(probeFamily({...rule,override:{upgrade:true}}).result.code,'extra-field');
});
test('census separates root and embedded occurrences and selected skill paths',()=>{
 const c=createFamilyCensus();
 const dice={key:'DamageDice',selector:'strike-damage',diceNumber:1,dieSize:'d6'};
 c.observe({id:'root',type:'feat',system:{level:{value:2},rules:[dice,{key:'ActiveEffectLike',path:selectedSkillPath,mode:'upgrade',value:2}]},items:[{id:'child',parentId:'root',system:{rules:[dice,{key:'ItemAlteration',property:'runes-potency',itemType:'weapon',mode:'upgrade',value:1}]}}]});
 const r=c.result();
 assert.equal(r.DamageDice.occurrences,2);assert.equal(r.DamageDice.candidates,2);assert.equal(r.DamageDice.lowRootDocuments,1);
 assert.equal(r.SelectedSkill.candidates,1);assert.equal(r.ItemAlteration.blockers['unsupported-property'],1);
});

test('only additive other-tags with supported target references enter diagnostic projection',()=>{
 const r={key:'ItemAlteration',property:'other-tags',mode:'add',value:'reviewed-tag',itemType:'weapon'};
 assert.equal(probeFamily(r).result.status,'candidate');
 assert.equal(probeFamily({...r,mode:'remove'}).result.status,'unsupported');
 const {itemType,...self}=r;
 assert.equal(probeFamily({...self,itemId:'{item|id}'}).result.status,'candidate');
 assert.equal(probeFamily({...self,itemId:'{actor|id}'}).result.status,'unsupported');
});
