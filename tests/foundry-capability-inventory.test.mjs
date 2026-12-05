import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCapabilityInventory} from '../scripts/foundry-capability-inventory.mjs';
import {compileArchive,compilerDelta} from '../scripts/foundry-unified-compiler.mjs';
export const revision='a'.repeat(40);
export const flat={key:'FlatModifier',selector:'initiative',type:'circumstance',value:2};
export const grant={key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.target'};
export const fixture=(rules=[flat,grant],targetName='Target')=>{
 const meta=(id,name)=>({id:'feats:'+id,sourceId:id,name,pack:'feats',type:'feat',parentId:null,priorityLevel:1,level:1,publication:{remaster:true},file:id+'.json'});
 const owner=meta('owner','Owner'),target=meta('target',targetName);
 const record={...owner,system:{actionType:{value:'passive'},rules}};
 const archive={manifest:{revision,totals:{ruleElements:rules.length}},docs:new Map([[owner.id,owner],[target.id,target]]),collections:new Map([['pf2e.feats-srd','feats']]),nameIndex:new Map([[JSON.stringify(['feats',targetName]),[target]]]),rules:[{meta:owner,record}],spellSources:[],spellEffectSources:[]};
 return archive;
};

test('compiler census preserves unknown nested fields and disabled combinations',()=>{
 const r=compileArchive(fixture([{...flat,label:'Label',hideIfDisabled:true,unknown:[{x:1},{x:'two'}]},{key:'Unknown',ignored:true}]));
 const i=r.capabilityInventory;
 assert.equal(i.occurrences,2);
 const f=i.families[0];
 assert.equal(f.mappingStatus,'partial-review');
 assert.equal(f.fields.find(p=>p.path[0]==='label').disposition,'mechanical-review');
 assert.equal(f.fields.find(p=>p.path[0]==='hideIfDisabled').disposition,'presentation-review');
 const nested=f.fields.find(p=>JSON.stringify(p.path)==='["unknown",null,"x"]');
 assert.deepEqual(nested.types,['number','string']);assert.equal(nested.occurrences,1);assert.equal(nested.disposition,'unmapped');
 assert.equal(i.families[1].disabled,1);assert.equal(i.families[1].mappingStatus,'unmapped');
 assert.deepEqual(compilerDelta(r,r).capabilityInventory,i);
 assert.equal(r.summary.runtimeBound,0);
});
test('root blockers deduplicate embedded siblings and distinguish single observed blockers',()=>{
 const doc=(id,parentId,blockers)=>({id,parentId,low:true,occurrenceIds:[],blockers});
 const docs=[doc('root',null,['one']),doc('child','root',['one','two']),doc('other',null,['one'])];
 const r=buildCapabilityInventory(docs,[]);
 assert.equal(r.blockedRoots,2);
 assert.deepEqual(r.rootBlockers[0],{reason:'one',roots:2,lowRoots:2,singleObservedBlockerRoots:1,singleObservedBlockerLowRoots:1});
 assert.equal(r.rootBlockers[1].singleObservedBlockerRoots,0);
 assert.throws(()=>buildCapabilityInventory([doc('a','b',[]),doc('b','a',[])],[]),/Cyclic/);
 assert.deepEqual(r,buildCapabilityInventory([...docs].reverse(),[]));
});

test('combat family review IR preserves alternatives and blocks unsafe combinations',()=>{
 const rules=[
  {key:'AdjustModifier',selectors:['attack','skill-check'],slug:'penalty',mode:'add',value:1},
  {key:'AdjustModifier',selector:'attack',slug:'penalty',mode:'override',suppress:true},
  {key:'AdjustDegreeOfSuccess',selector:'saving-throw',affects:'target',adjustment:{all:'one-degree-better',failure:'to-success'}},
  {key:'RollTwice',selector:['saving-throw'],keep:'higher',removeAfterRoll:false},
  {key:'SubstituteRoll',selector:'check',value:15,effectType:'fortune',required:true}
 ];
 const r=compileArchive(fixture(rules));
 for(const row of r.occurrences){
  assert.equal(row.reviewOperation.status,'lowered-review',JSON.stringify(row.reviewOperation));
  assert.deepEqual(row.stages,{translation:'blocked',runtimeBound:false,executable:false,verified:false});
 }
 assert.deepEqual(r.occurrences[2].reviewOperation.operation.fields.adjustment,rules[2].adjustment);
 const blocked=compileArchive(fixture([
  {...rules[0],selector:'attack'}, {...rules[0],maxApplications:1},
  {...rules[2],adjustment:{typo:'to-success'}},{...rules[3],removeAfterRoll:true},
  {...rules[4],value:21},{...rules[4],removeAfterRoll:['test']},
  {...rules[0],predicate:[{not:{unknown:'option'}}]}
 ]));
 assert.ok(blocked.occurrences.every(row=>row.reviewOperation.status==='blocked'));
});
