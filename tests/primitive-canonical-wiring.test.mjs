import assert from 'node:assert/strict';
import {probeDeclaration,probeStructured,inspectCanonical,summarize} from '../scripts/primitive-canonical-wiring.mjs';
import {createBindingProbe} from '../scripts/primitive-catalog-wiring.mjs';
const field=(primitive,evidence,input)=>({primitive,evidence,input});
assert.equal(probeDeclaration(field('resource.cost','system.actionType/actions/time',{actionType:'action',cost:2})).stage,'native-shape-bound');
assert.equal(probeDeclaration(field('resource.cost','system.actionType/actions/time',{actionType:null,cost:'1 to 3'})).stage,'native-owner-gap');
assert.equal(probeDeclaration(field('target.reach','system.range',{value:'30 feet'})).stage,'native-shape-bound');
assert.equal(probeDeclaration(field('effect.duration','system.duration',{value:'1 minute',sustained:false})).stage,'native-shape-bound');
assert.equal(probeDeclaration(field('effect.duration','system.duration',{value:'1 round',sustained:false})).stage,'native-owner-gap');
assert.equal(probeDeclaration(field('effect.duration','system.duration',{value:'',sustained:false})).stage,'supporting-evidence');
assert.equal(probeDeclaration(field('damage.combat-application','system.damage.x',{formula:'2d6',type:'fire',applyMod:false,category:null,kinds:['damage'],materials:[]})).stage,'native-shape-bound');
const row={id:'feats:fixture',name:'Fixture',type:'feat',parentId:null,sourceFingerprint:'a'.repeat(64),reviewKey:'key'};
assert.equal(probeStructured(row,{key:'Resistance',id:row.id+'/rule:0',status:'lowered'},{key:'Resistance',type:'fire',value:5}).stage,'native-shape-bound');
assert.equal(probeStructured(row,{key:'Resistance',id:row.id+'/rule:0',status:'lowered'},{key:'Resistance',type:'fire',value:5,predicate:['unknown']}),null);
const cost=field('resource.cost','system.actionType/actions/time',{actionType:'action',cost:2});
const group={key:'key',representative:{id:row.id,sourceFingerprint:row.sourceFingerprint},aliases:[{id:row.id,sourceFingerprint:row.sourceFingerprint},{id:'alias',sourceFingerprint:'b'.repeat(64)}],low:true,definition:{name:row.name,type:row.type,mechanical:true,fields:[cost],layers:[],gaps:[],blockers:[],requirements:['resource.cost']}};
const r=inspectCanonical(group,row,createBindingProbe());
assert.equal(r.stage,'candidate-wiring-available');
assert.equal(r.entries[0].stage,'native-shape-bound');
assert.equal(r.aliases.length,2);
assert.equal(r.productionActivated,false);
assert.throws(()=>inspectCanonical(group,{...row,sourceFingerprint:'c'.repeat(64)},createBindingProbe()),/fingerprint mismatch/);
const s=summarize();s.add(r);assert.equal(s.finish().sources,2);assert.equal(s.finish().groups,1);assert.equal(s.finish().capabilityDemand[0].stage,'implemented');
assert.throws(()=>s.add(r),/Duplicate canonical key/);
console.log('Canonical wiring regressions passed');

import {normalizeDamagePacket,probeNormalizedPacket} from '../scripts/primitive-damage-packet-wiring.mjs';
const ordinary={formula:'2d6+1',type:'fire',applyMod:false,category:null,kinds:['damage'],materials:[]};
const damage=probeNormalizedPacket(ordinary,'spell');
assert.equal(damage.ok,true);assert.deepEqual(damage.fixture,{amount:5,critical:10,immune:0,resisted:4,precisionImmune:null});
const legacy=probeNormalizedPacket({damage:'1d6+2',damageType:'negative',category:null},'melee');
assert.equal(legacy.ok,true);assert.equal(legacy.packet.type,'void');
assert.equal(normalizeDamagePacket({damage:'1d6',damageType:'fire'},'spell').code,'legacy-packet-owner');
assert.equal(probeNormalizedPacket({...ordinary,category:'precision'},'spell').fixture.precisionImmune,0);
assert.equal(probeNormalizedPacket({...ordinary,category:'splash'},'spell').fixture.critical,5);
assert.deepEqual(probeNormalizedPacket({...ordinary,category:'persistent'},'spell').fixture.ticks,[{type:'fire',rawDamage:5}]);
assert.equal(normalizeDamagePacket({...ordinary,applyMod:true},'spell').code,'packet-attribute-binding');
assert.equal(normalizeDamagePacket({...ordinary,materials:['silver']},'spell').code,'packet-material-binding');
assert.equal(normalizeDamagePacket({...ordinary,kinds:['damage','healing']},'spell').code,'packet-role-binding');
assert.equal(normalizeDamagePacket({...ordinary,formula:'101d6'},'spell').code,'packet-formula');
assert.equal(normalizeDamagePacket({...ordinary,formula:'-3'},'spell').code,'packet-formula');
assert.equal(normalizeDamagePacket({...ordinary,type:'choose'},'spell').code,'packet-type');
assert.equal(normalizeDamagePacket({...ordinary,criticalOnly:true},'spell').code,'packet-fields:criticalOnly');
console.log('Native damage packet normalization and kernel fixtures passed');

import {createHash} from 'node:crypto';
import {probeEquipmentMode,equipmentModeSourceWitness} from '../scripts/primitive-canonical-wiring.mjs';
import {equipmentModeAction,equipmentModeProfile,GRASPING_REACH_SOURCE,AGILE_SHIELD_GRIP_SOURCE} from '../src/lib/rules/integration/equipmentModeDefinitions.ts';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
for(const id of [GRASPING_REACH_SOURCE,AGILE_SHIELD_GRIP_SOURCE]){
 const source=equipmentModeSourceWitness(id),profile=equipmentModeProfile(id),rules=source.system.rules;
 const translated={id,name:source.name,type:'feat',parentId:null,sourceFingerprint:digest(source),
  operations:[field('resource.cost','system.actionType/actions/time',{actionType:'action',cost:1}),
   ...rules.map((rule,i)=>({evidence:'system.rules.'+i,input:{fields:rule}}))],
  structuredRuleReview:rules.map((rule,index)=>({id:id+'/rule:'+index,index,key:rule.key,status:'lowered',sourceFingerprint:digest(rule)}))};
 const result=probeEquipmentMode(translated);
 assert.equal(result.stage,'existing-profile-match',JSON.stringify(result));
 assert.deepEqual(result.matchedRuleIds,translated.structuredRuleReview.map(r=>r.id));
 assert.equal(result.evidence.effectId,equipmentModeAction(profile).effects[0].id);
 assert.equal(probeEquipmentMode({...translated,sourceFingerprint:'b'.repeat(64)}).issues[0].code,'equipment-mode-source-mismatch');
 assert.equal(probeEquipmentMode({...translated,operations:translated.operations.slice(0,-1)}).issues[0].code,'equipment-mode-translation-incomplete');
 const forged=structuredClone(translated);forged.operations[1].input.fields.option='forged';
 assert.equal(probeEquipmentMode(forged).issues[0].code,'equipment-mode-occurrence-mismatch');
 assert.equal(probeEquipmentMode(translated,()=>undefined).issues[0].code,'equipment-mode-native-mismatch');
}
assert.equal(probeEquipmentMode(row),null);
console.log('Pinned equipment-mode translated occurrence binding passed');
