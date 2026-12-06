import test from 'node:test';
import assert from 'node:assert/strict';
import {makeContentBacklog} from '../scripts/primitive-batch-backlog.mjs';
const step={primitive:'vitality.healing',input:{recipient:'recipient',formula:'2d6'}};
const row=(id,reviewKey,steps)=>({id,reviewKey,name:id,type:'spell',level:1,compositionReview:{layers:[{sourceLayer:'base',segments:[{kind:'ordinary',section:null,heightened:null,list:null,clauses:[{steps}],branches:{},unresolved:[]}]}],gaps:[]}});
test('batch backlog counts records separately from reusable review groups and never grants execution authority',()=>{
 const b=makeContentBacklog();
 b.add(row('a','shared',[step]));b.add(row('b','shared',[step]));
 b.add(row('c','unsupported',[{primitive:'unknown',input:{}}]));
 const out=b.finish();
 assert.equal(out.lowRecords,3);assert.equal(out.lowGroups,2);
 assert.equal(out.lowGroupsWithNativeLeafShape,1);
 assert.equal(out.batches.find(b=>b.key==='compile:unknown/missing-contract').groupCount,1);
 assert.equal(out.groups[0].members.length,2);
});
