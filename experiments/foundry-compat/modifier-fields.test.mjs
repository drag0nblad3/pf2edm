import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeNeutralDefaults,createFieldAudit,translateWithDefaults} from './modifier-fields.mjs';
import {probeFlat,profile} from './translator-profile.mjs';

const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
const record=(id,rules,type='feat')=>({id,type,parentId:null,system:{level:{value:1},actionType:{value:'passive'},rules}});
test('only exact neutral schema defaults may be normalized',()=>{
 const original={...flat,priority:100,slug:null,force:false,hideIfDisabled:false,critical:null,
  removeAfterRoll:false,battleForm:false,requiresEquipped:null,requiresInvestment:null};
 const copy=structuredClone(original);
 const out=normalizeNeutralDefaults(original);
 assert.deepEqual(out.rule,flat);
 assert.equal(out.removed.length,9);
 assert.deepEqual(original,copy);
 assert.equal(probeFlat(record('feat:x',[original]),original,0,translateWithDefaults).status,'mapping-review');
});
test('meaningful fields and wrong types remain blockers',()=>{
 for(const extra of [
  {priority:101},{slug:'special'},{force:true},{hideIfDisabled:true},
  {critical:false},{removeAfterRoll:true},{battleForm:true},{requiresEquipped:false},
  {requiresInvestment:true},{fromEquipment:false},{tags:['x']},{min:0},{max:1},
  {priority:'100'},{force:0},{spinoff:'other'}
 ]){
  const r={...flat,...extra};
  assert.deepEqual(normalizeNeutralDefaults(r).rule,r);
  assert.equal(probeFlat(record('feat:x',[r]),r,0,translateWithDefaults).status,'shape-blocked');
 }
});
test('diagnostic recovers only candidates and keeps lifecycle checks',()=>{
 const a=createFieldAudit();
 const records=[
  record('feat:a',[{...flat,priority:100},{...flat,priority:100,slug:'meaningful'}]),
  record('equipment:b',[{...flat,force:false}],'equipment'),
  record('feat:c',[{...flat,value:'@actor.level',force:false}]),
  record('feat:d',[flat])
 ].map(record=>({pack:'example',record}));
 const result=profile(records,'a'.repeat(40),a.translate);
 const audit=a.result();
 assert.equal(audit.activeFlatOccurrences,5);
 assert.equal(audit.recovered,2);
 assert.equal(audit.regressed,0);
 assert.equal(audit.previouslyBlocked,4);
 assert.equal(audit.distinctRecoveredLowRoots,2);
 assert.deepEqual(audit.extraFieldCounts,{force:2,priority:2,slug:1});
 assert.deepEqual(result.statuses,{'lifecycle-and-mapping-review':1,'mapping-review':2,'shape-blocked':2});
});
