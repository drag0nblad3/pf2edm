import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {preserveDocument, inventory, buildRuleSources} from '../scripts/build-pf2e-rule-sources.mjs';
const item = (id, system = {}) => ({_id:id,name:id,type:'feat',system:{publication:{license:'ORC'},...system}});
test('raw mechanics, dynamic expressions and predicate structure survive without interpretation',()=>{
  const system = {rules:[{key:'FlatModifier',selector:['saving-throw'],value:'@actor.level',
    predicate:['item:trait:fear',{or:['self:condition:frightened',{gte:['self:level',0]}]}],ignored:false}],
    heightening:{type:'fixed',levels:{3:{area:{value:20},damage:{}}}},
    overlays:{variant:{system:{time:{value:'1'}}}},traits:{value:['fear']},zero:0,nullable:null};
  const d = item('a',system), issues=[];
  const r = preserveDocument(d,'feats','feats/a.json',issues);
  assert.deepEqual(r.system,d.system);
  const result = inventory([r],issues);
  assert.equal(result.keyCounts.FlatModifier,1);
  assert.equal(result.predicateShapes['operator:or'],1);
  assert.equal(result.predicateShapes['operator:gte'],1);
  assert.deepEqual(result.unresolved,[{id:'feats:a',index:0,key:'FlatModifier',status:'untranslated'}]);
  assert.deepEqual(issues,[]);
});
test('NPC embedded identity, attributes and open-license inheritance are preserved',()=>{
  const issues=[];
  const d = {_id:'npc',type:'npc',system:{details:{publication:{license:'ORC'}},
    abilities:{int:{mod:-4}},attributes:{resistances:[{type:'physical',exceptions:['silver']}]},
    rules:[{key:'RollOption',option:'npc'}]},items:[
    {_id:'melee',type:'melee',system:{rules:[{key:'DamageDice',diceNumber:1}],range:{max:30}}},
    item('restricted',{publication:{license:'proprietary'}})]};
  const r = preserveDocument(d,'pathfinder-monster-core','npc.json',issues);
  assert.equal(r.system.abilities.int.mod,-4);
  assert.deepEqual(r.system.attributes,d.system.attributes);
  assert.equal(r.items.length,1);
  assert.equal(r.items[0].id,'pathfinder-monster-core:npc/item:melee');
  assert.equal(r.items[0].license,'ORC');
  assert.equal(inventory([r]).keyCounts.DamageDice,1);
  assert.equal(issues[0].code,'license-not-open-or-missing');
});
test('unknown and malformed rules cannot silently count as supported',()=>{
  const issues=[];
  const r = preserveDocument(item('x',{rules:[{key:'FutureKey'},null,{predicate:['x']}] }),'feats','x.json',issues);
  const result = inventory([r],issues);
  assert.deepEqual(result.unresolved.map(x=>x.status),['untranslated','malformed','malformed']);
  assert.equal(result.diagnostics.length,2);
  assert.throws(()=>inventory([r,r]),/Duplicate source document/);
});
test('offline output is deterministic and refuses missing or invalid packs',()=>{
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'rules-source-test-'));
  try {
    fs.mkdirSync(path.join(root,'feats'));
    for(const id of ['z','a']) fs.writeFileSync(path.join(root,'feats',id+'.json'),JSON.stringify(item(id,{rules:[{key:'RollOption'}]})));
    const a = buildRuleSources(root,['feats']);
    assert.equal(JSON.stringify(a),JSON.stringify(buildRuleSources(root,['feats'])));
    assert.deepEqual(a.records.map(x=>x.id),['feats:a','feats:z']);
    assert.equal(a.inventory.keyCounts.RollOption,2);
    assert.throws(()=>buildRuleSources(root,['spells']));
    assert.throws(()=>buildRuleSources(root,['../other']));
  } finally {fs.rmSync(root,{recursive:true,force:true});}
});
