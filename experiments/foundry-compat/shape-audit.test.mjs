import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classify, predicateShape, audit } from './shape-audit.mjs';

const modifier = {key:'FlatModifier', selector:'ac', type:'circumstance', value:2};
test('literal modifiers preserve values, metadata, selectors and predicates', () => {
  const rule = {...modifier, selector:['ac','saving-throw'], value:-2, label:'Test', slug:'test', predicate:[{or:['a',{not:'b'}]}]};
  const before = structuredClone(rule);
  assert.deepEqual(classify(rule), {status:'candidate',modifier:{selectors:['ac','saving-throw'],type:'circumstance',value:-2,predicate:[{or:['a',{not:'b'}]}],label:'Test',slug:'test'}});
  assert.deepEqual(rule,before);
  assert.equal(classify({...modifier,value:0}).modifier.value,0);
  const {type,...untyped}=modifier;
  assert.equal(classify(untyped).modifier.type,'untyped');
});
test('unsupported data is never silently dropped or treated as unconditional', () => {
  for (const rule of [
    {...modifier,value:'@actor.level'}, {...modifier,value:{brackets:[]}},
    {...modifier,predicate:[{not:{gt:['x',1]}}]}, {...modifier,predicate:null},
    {...modifier,predicate:[{nor:[]}]}, {...modifier,predicate:[{unknown:'x'}]},
    {...modifier,predicate:['{item|flags.pf2e.rulesSelections.x}']},
    {...modifier,selector:['ac','ac']}, {...modifier,selector:'{item|id}-attack'},
    {...modifier,hideIfDisabled:true}, {...modifier,type:'ability'},
    {key:'RollOption',option:'x',toggleable:true}
  ]) assert.equal(classify(rule).status,'blocked');
  assert.equal(classify(null).status,'malformed');
  assert.equal(predicateShape([{and:['a',{nand:['b','c']}]}]),true);
});
test('document coverage retains unsupported siblings, empty actions and embedded items', () => {
  const snapshot={upstream:'foundryvtt/pf2e',revision:'a'.repeat(40),records:[
    {id:'feats:a',type:'feat',system:{actionType:{value:'passive'},rules:[modifier]},items:[
      {id:'feats:a/item:b',type:'effect',system:{rules:[modifier,{key:'GrantItem'}]}}
    ]},
    {id:'actions:c',type:'action',system:{actionType:{value:'reaction'},rules:[]}},
    {id:'actions:d',system:{rules:123}}
  ]};
  const report=audit(snapshot);
  assert.deepEqual(report.counts,{documents:4,rules:4,candidates:2,blocked:1,malformed:1,noRules:1,allCandidateDocuments:1,partialCandidateDocuments:1,blockedDocuments:1});
  assert.equal(report.sourceRevisionVerified,false);
  assert.equal(report.documents.find(x=>x.id==='actions:c').activationReview,true);
  assert.equal(report.documents.find(x=>x.id==='feats:a/item:b').status,'partial-candidate');
  assert.throws(()=>audit({...snapshot,records:[...snapshot.records,snapshot.records[0]]}),/duplicate/);
  assert.throws(()=>audit({...snapshot,revision:'main'}),/pinned/);
});
test('real committed narrow snapshot: candidates are not full automation', () => {
  const snapshot=JSON.parse(readFileSync(new URL('../../src/data/compendium/runtime-feat-rules.json',import.meta.url),'utf8'));
  const report=audit(snapshot);
  for(const name of ['Incredible Initiative','Fleet']) assert.equal(report.documents.find(x=>x.name===name)?.status,'all-candidate');
  for(const name of ['Nimble Dodge','Double Slice']) {
    const row=report.documents.find(x=>x.name===name);
    assert.equal(row?.status,'partial-candidate');
    assert.equal(row?.activationReview,true);
  }
  assert.equal(report.documents.find(x=>x.name==='Shield Block')?.status,'no-rules');
});
