import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {lowerContent,selectContent} from '../scripts/primitive-content-lowering.mjs';
import {makeInventory} from '../scripts/build-primitive-content-database.mjs';
const registry=JSON.parse(fs.readFileSync(new URL('../src/lib/rules/diagnostics/mechanicalConcepts.json',import.meta.url)));
const ref=x=>({status:'blocked',reference:x});
const record=(type,system,extra={})=>({id:'fixture:'+type,name:'Fixture',type,pack:'fixture',system,...extra});
test('save spell becomes shared check, branch, damage and condition primitives',()=>{
 const r=record('spell',{description:{value:'<p>Review me.</p>'},damage:{a:{formula:'2d6',type:'fire'}},defense:{save:{basic:false,statistic:'reflex'}}});
 const variant={actions:2,targetType:'aoeBurst',areaRadiusFt:10,rangeFt:30,saveType:'reflex',damageComponents:[{formula:'2d6',type:'fire'}],saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[{name:'Prone'}]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
 const row=lowerContent(r,{rows:[{rank:1,overlayId:null,variant,blockers:[]},{rank:2,overlayId:'mode',blockers:['complex-area']}]},ref);
 assert.equal(row.status,'review-required');
 const branch=row.profiles[0].steps.find(s=>s.primitive==='composition.branch');
 assert.equal(branch.input.branches.failure[1].primitive,'condition.apply');
 assert.equal(branch.input.branches.success[0].input.multiplier,.5);
 assert.equal(row.profiles[1].status,'blocked');
 assert.ok(row.blockers.includes('spell-compiler:complex-area'));
 const inv=makeInventory(registry);inv.record(row,'root',true);assert.equal(inv.finish().spellRecords,1);
});
test('embedded active and passive abilities retain rule inputs, unknown mechanics and prose hints',()=>{
 const r=record('action',{description:{value:'<p>When a creature enters the area, teleport it. @UUID[unknown]</p>'},actionType:{value:'reaction'},rules:[{key:'FlatModifier',value:2,selector:'ac',predicate:['x']},{key:'Aura',radius:10},{key:'NotMapped',value:3},{key:'TempHP',ignored:true,value:4}]},{parentId:'root'});
 assert.ok(selectContent(r));
 const row=lowerContent(r,null,ref);
 for(const id of ['action.reaction-window','effect.check-modifier','composition.predicate','composition.zone','composition.teleport','composition.unknown-rule'])assert.ok(row.requirements.includes(id),id);
 assert.equal(row.operations.find(o=>o.primitive==='composition.teleport').status,'hypothesis');
 assert.ok(!row.requirements.includes('damage.temporary-hp'));
 assert.ok(row.blockers.includes('unmapped-rule:NotMapped'));
 const inv=makeInventory(registry);inv.record(row,'root',true);inv.record({...row,id:'another'},'root',true);
 const result=inv.finish().primitives.find(x=>x.id==='composition.zone');
 assert.equal(result.records,2);assert.equal(result.roots,1);assert.equal(result.lowRoots,1);
});
test('unknown registry IDs fail; plain equipment is not an ability; all spells are included',()=>{
 const inv=makeInventory(registry);
 assert.throws(()=>inv.record({id:'x',type:'action',requirements:['not.registered']},'r',false),/Unregistered/);
 assert.equal(selectContent(record('equipment',{})),false);
 assert.equal(selectContent(record('spell',{})),true);
 assert.equal(selectContent(record('melee',{}, {parentId:'root'})),true);
});
