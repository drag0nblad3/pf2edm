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

test('native damage degree edge and independent fanout are review work, not missing engines',()=>{
 const b=makeContentBacklog();
 b.add(row('basic','basic',[{primitive:'check.roll',input:{kind:'save',statistic:'reflex',actor:'recipient',basic:true}},{primitive:'damage.combat-application',input:{recipient:'recipient',formula:'2d6',type:'fire',multiplierBinding:'basic-save-degree'}}]));
 b.add(row('multi','multi',[{primitive:'check.roll',input:{kind:'save',statistic:'will',actor:'each-recipient',basic:false}}]));
 b.add(row('persistent','persistent',[{primitive:'damage.persistent-apply',input:{recipient:'recipient',formula:'1d6',type:'fire'}}]));
 const r=b.finish();assert.equal(r.lowGroupsWithNativeLeafShape,2);
 assert.ok(r.batches.some(b=>b.key==='review:finite-degree-authority'));
 assert.ok(r.batches.some(b=>b.key==='review:independent-target-fanout-authority'));
 assert.ok(r.batches.some(b=>b.key==='reuse-adapter:damage.persistent'));
});

test('passive and Strike declarations retain separate evidence without becoming prose actions',()=>{
 const b=makeContentBacklog();
 const passive={...row('passive','passive',[]),type:'feat',compositionReview:{layers:[],gaps:[]},operations:[{evidence:'system.actionType/actions/time',input:{actionType:'passive'}}],structuredRuleReview:[{key:'FlatModifier',status:'blocked'}]};
 b.add(passive);b.add({...passive,id:'passive-copy'});b.add({...passive,id:'strike',reviewKey:'strike',type:'melee',operations:[],structuredRuleReview:[]});
 const r=b.finish(),byLane=Object.fromEntries(r.roleEvidence.map(e=>[e.lane,e]));
 assert.equal(byLane['declared-passive'].records,2);
 assert.equal(byLane['declared-passive'].groupCount,1);
 assert.equal(byLane['structured-rule-evidence'].groupsWithAtLeastOneRecordWithoutProse,1);
 assert.equal(byLane['strike-declaration'].groupCount,1);
 assert.equal(r.lowGroupsWithCandidates,0);
 assert.equal(r.lowGroupsWithNativeLeafShape,0);
});

import {canonicalBacklogRow} from '../scripts/primitive-batch-backlog.mjs';
test('canonical work queue excludes nonmechanical sources and does not demand action prose for a structured passive',()=>{
 const group={key:'group',low:true,representative:{id:'feat',sourceFingerprint:'a'},aliases:[{id:'feat'},{id:'copy'}],definition:{type:'feat',name:'Fixture',mechanical:true,fields:[],structured:[{key:'FlatModifier',status:'lowered'}],layers:[],gaps:[],blockers:[],profileChecks:{materialized:0,blocked:[]}}};
 assert.equal(canonicalBacklogRow({...group,definition:{...group.definition,mechanical:false}}),null);
 const b=makeContentBacklog();b.add(canonicalBacklogRow(group));
 const out=b.finish();assert.equal(out.lowRecords,1);assert.equal(out.lowGroups,1);assert.equal(out.groups[0].members.length,2);
 assert.ok(!out.batches.some(b=>b.key==='source:no-candidate-prose'));
});

test('canonical unresolved prose has one task reason rather than two evidence labels',()=>{
 const b=makeContentBacklog();
 b.add({...row('a','a',[step]),canonicalDefinition:true,compositionReview:{layers:[{sourceLayer:'base',segments:[{kind:'ordinary',clauses:[],branches:{},unresolved:[{clauseKey:'u'}]}]}],gaps:['unresolved-source-span']}});
 const out=b.finish();assert.ok(out.batches.some(b=>b.key==='source:unresolved-prose'));assert.ok(!out.batches.some(b=>b.key==='review:unresolved-source-span'));
});
