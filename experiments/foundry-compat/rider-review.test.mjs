import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewRiderSource} from './rider-review.mjs';
const raw={key:'DamageDice',selector:'strike-damage',diceNumber:1,dieSize:'d6',predicate:['target:condition:off-guard']};
const r={id:'feats:test',name:'Test',file:'feats/test.json',parentId:null,type:'feat',publication:{license:'ORC'},system:{level:{value:4},actionType:{value:'passive'},rules:[raw]}};
test('review queue requires actual native domains and verified standalone passive source',()=>{
 assert.equal(reviewRiderSource(r).id,r.id);
 assert.equal(reviewRiderSource(r,new Set([r.id])),null);
 for(const record of [{...r,parentId:'actor'},{...r,publication:{license:'unknown'}},{...r,system:{...r.system,level:{value:8}}},{...r,system:{...r.system,actionType:{value:'reaction'}}},{...r,system:{...r.system,rules:[raw,{key:'GrantItem'}]}}])
  assert.equal(reviewRiderSource(record),null);
 for(const rule of [{...raw,predicate:[{not:'unmapped'}]},{...raw,diceNumber:'@item.level'},{...raw,critical:false},{...raw,category:'splash'},{...raw,selector:'spell-damage'}])
  assert.equal(reviewRiderSource({...r,system:{...r.system,rules:[rule]}}),null);
});
