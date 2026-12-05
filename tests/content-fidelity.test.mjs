import test from 'node:test';
import assert from 'node:assert/strict';
import {auditDataset} from '../scripts/audit-content-fidelity.mjs';
const feat=(id,name='Test')=>({id:'feats:'+id,sourceId:id,pack:'feats',parentId:null,type:'feat',name,file:'feats/test.json',publication:{title:'Test',remaster:true},system:{level:{value:1},category:'class',traits:{value:[],rarity:'common'},publication:{title:'Test',remaster:true},rules:[{key:'FlatModifier',value:0,predicate:['x']}],frequency:{max:1,per:'day'}}});
const compact={n:'Test',l:1,c:'class',t:[],src:'Test',rm:1};
test('unversioned display match is only a candidate and rules remain visible as archive-only',()=>{
 const a=auditDataset('feats.json',{test:compact},[feat('one')],'rev',null);
 assert.equal(a.revisionMatches,false);assert.equal(a.records[0].status,'candidate-only');
 assert.equal(a.records[0].fields['level.value'],'preserved');
 assert.equal(a.records[0].fields.rules,'archive-only');
 assert.equal(a.records[0].fields.frequency,'partial-or-derived');
 assert.equal(a.sourceCoverage[0].status,'candidate-only');
});
test('same-name records do not silently resolve and explicit wrong IDs never fall back',()=>{
 const a=auditDataset('feats.json',{test:compact,wrong:{...compact,sourceId:'feats:missing'}},[feat('one'),feat('two')],'rev','rev');
 assert.equal(a.records[0].status,'ambiguous');assert.equal(a.records[1].status,'unmatched');
 assert.deepEqual(a.records[0].candidates,['feats:one','feats:two']);
});
test('stable identity and field mismatch are independent',()=>{
 const a=auditDataset('feats.json',{test:{...compact,sourceId:'feats:one',l:2}},[feat('one'),feat('unused','Other')],'rev','rev');
 assert.equal(a.records[0].status,'id-linked');assert.equal(a.records[0].fields['level.value'],'different');
 assert.equal(a.sourceCoverage.find(x=>x.id==='feats:unused').status,'not-matched');
});
