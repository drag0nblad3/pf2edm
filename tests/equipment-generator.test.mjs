import assert from 'node:assert/strict';
import test from 'node:test';
import {convertEquipment} from '../scripts/build-pf2e-equipment.mjs';
test('equipment importer retains published mechanical fields without interpreting predicates',()=>{
 const system={publication:{license:'ORC',remaster:true,title:'Fixture'},price:{value:{gp:2,sp:5},per:10},level:{value:1},traits:{value:['consumable'],rarity:'common',otherTags:['fixture']},description:{value:'<p>Activate @UUID[Item.example]{Example}.</p>',gm:'GM reference'},bulk:{value:0.1,heldOrStowed:0.1},usage:{value:'held-in-one-hand'},quantity:10,stackGroup:'arrows',rules:[{key:'FlatModifier',predicate:['test'],value:1}],activation:{actions:2},uses:{value:1,max:2},someNewField:{unknown:42}};
 const row=convertEquipment({_id:'fixture',type:'consumable',name:'Fixture',system});
 assert.equal(row.priceGp,2.5);
 assert.equal(row.pricePer,10);
 assert.equal(row.d,'Activate Example.');
 assert.deepEqual(row.sourceData.mechanics.rules,system.rules);
 assert.deepEqual(row.sourceData.mechanics.someNewField,system.someNewField);
 assert.deepEqual(row.sourceData.description,system.description);
 assert.deepEqual(row.sourceData.bulk,system.bulk);
 assert.equal(row.manual,true);
 assert.equal(convertEquipment({_id:'fixture',type:'consumable',name:'Fixture',system:{...system,publication:{license:'OGL'}}}),null);
});
