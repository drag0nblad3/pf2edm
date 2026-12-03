import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSourceReferenceIndex, resolveSourceReference, auditGrantReferences} from '../scripts/foundry-source-references.mjs';

const make = (pack,sourceId,type='feat',rules=[],extra={}) => ({
  id:pack+':'+sourceId,pack,sourceId,parentId:null,type,system:{rules},...extra
});
const map = {feats:'pf2e.feats-srd',equipment:'pf2e.equipment-srd',monsters:'pf2e.monster-core'};
const uuid = 'Compendium.pf2e.feats-srd.Item.target';
function fixture(rules=[]) {
  const monster = make('monsters','actor','npc');
  monster.items = [{id:monster.id+'/item:target',pack:monster.pack,sourceId:'target',
    parentId:monster.id,type:'action',system:{rules:[]}}];
  return {packs:Object.keys(map),records:[
    make('feats','grant','feat',rules),make('feats','target'),
    make('equipment','target','equipment',[],{sourceIdReference:uuid}),monster
  ]};
}
test('exact collection and document identity, including scoped embedded IDs',()=>{
  const index=buildSourceReferenceIndex(fixture(),map);
  assert.equal(resolveSourceReference(index,uuid).id,'feats:target');
  assert.equal(resolveSourceReference(index,'Compendium.pf2e.equipment-srd.Item.target').id,'equipment:target');
  assert.equal(resolveSourceReference(index,'Compendium.pf2e.monster-core.Actor.actor.Item.target').id,
    'monsters:actor/item:target');
  assert.equal(resolveSourceReference(index,'Compendium.pf2e.monster-core.Actor.actor').type,'npc');
  assert.equal(resolveSourceReference(index,'Compendium.pf2e.monster-core.Item.target').code,'target-not-in-snapshot');
});
test('no collection, name, alias, world, legacy or dynamic reference guessing',()=>{
  const index=buildSourceReferenceIndex(fixture(),{feats:map.feats});
  assert.equal(resolveSourceReference(index,'Compendium.pf2e.equipment-srd.Item.target').code,'unmapped-collection');
  for(const x of ['target','Compendium.pf2e.feats-srd.target','Actor.actor.Item.target','Item.target'])
    assert.equal(resolveSourceReference(index,x).code,'unsupported-reference-format');
  assert.equal(resolveSourceReference(index,'{item|flags.pf2e.choice}').code,'dynamic-reference');
  assert.equal(resolveSourceReference(index,undefined).code,'invalid-reference');
  assert.equal(resolveSourceReference(index,'Compendium.pf2e.feats-srd.Item.absent').code,'target-not-in-snapshot');
});
test('invalid collection and record identities fail instead of silently overwriting',()=>{
  const snapshot=fixture();
  assert.throws(()=>buildSourceReferenceIndex(snapshot,{unknown:'pf2e.unknown'}),/collection mapping/);
  assert.throws(()=>buildSourceReferenceIndex(snapshot,{feats:map.feats,equipment:map.feats}),/collection mapping/);
  assert.throws(()=>buildSourceReferenceIndex({...snapshot,records:[...snapshot.records,snapshot.records[0]]},map),/duplicate source/);
  const invalid=fixture(); invalid.records[3].items[0].parentId='wrong';
  assert.throws(()=>buildSourceReferenceIndex(invalid,map),/embedded identity/);
});
test('grant audit separates resolution, disabled, dynamic and missing target; never claims automation',()=>{
  const grant=(uuid,extra={})=>({key:'GrantItem',uuid,...extra});
  const snapshot=fixture([grant(uuid,{predicate:['unknown'],allowDuplicate:false}),
    grant(uuid,{ignored:true}),grant('{item|choice}'),grant('Compendium.pf2e.feats-srd.Item.missing'),
    grant('Compendium.pf2e.monster-core.Actor.actor'),grant(uuid,{ignored:'yes'}),{key:'FlatModifier'}]);
  const result=auditGrantReferences(snapshot,map);
  assert.deepEqual(result.counts,{resolvedSource:1,unresolved:4,disabled:1});
  assert.equal(result.occurrences[0].id,'feats:grant/rule:0');
  assert.equal(result.occurrences[0].targetId,'feats:target');
  assert.equal(result.occurrences[0].status,'resolved-source');
  assert.equal(result.reasons['grant-target-is-actor'],1);
  assert.equal(result.reasons['invalid-ignored-flag'],1);
  assert.equal(result.reasons['dynamic-reference'],1);
  assert.equal(result.reasons['target-not-in-snapshot'],1);
});

test('pinned source-name UUIDs are exact, collection-scoped and ambiguity-safe',()=>{
 const snapshot=fixture();
 snapshot.records[1].name='Exact Feat (Level 1)';
 snapshot.records[2].name='Exact Feat (Level 1)';
 const name='Compendium.pf2e.feats-srd.Item.Exact Feat (Level 1)';
 const index=buildSourceReferenceIndex(snapshot,map,{allowSourceNames:true});
 assert.equal(resolveSourceReference(index,name).id,'feats:target');
 assert.equal(resolveSourceReference(index,'Compendium.pf2e.equipment-srd.Item.Exact Feat (Level 1)').id,'equipment:target');
 assert.equal(resolveSourceReference(index,name.toLowerCase()).status,'unresolved');
 assert.equal(resolveSourceReference(index,'Compendium.pf2e.feats-srd.Item.Exact Feat').status,'unresolved');
 assert.equal(resolveSourceReference(buildSourceReferenceIndex(snapshot,map),name).status,'unresolved');
 assert.equal(resolveSourceReference(index,'Compendium.pf2e.monster-core.Actor.actor.Item.target').id,'monsters:actor/item:target');
 const duplicate=make('feats','other','feat',[],{name:'Exact Feat (Level 1)'});
 assert.equal(resolveSourceReference(buildSourceReferenceIndex({...snapshot,records:[...snapshot.records,duplicate]},map,{allowSourceNames:true}),name).code,'ambiguous-source-name');
 assert.equal(resolveSourceReference(index,'Compendium.pf2e.feats-srd.Item.{item|name}').code,'dynamic-reference');
});
