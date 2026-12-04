import test from 'node:test';
import assert from 'node:assert/strict';
import {indexProbes,compareProbeLedgers} from '../scripts/progression-probe-ledger.mjs';
const p={id:'["classes:x",3,"rank:fortitude"]',kind:'rank',sourceIds:['classes:x','feature:y'],expected:4,actual:2,status:'review'};
const report=probes=>({schemaVersion:1,probeSchemaVersion:1,revision:'a'.repeat(40),commit:'b'.repeat(40),scope:'controlled',summary:{hpChecks:0,rankChecks:probes.length,projectionChecks:0,skippedSubclassSaveChecks:0},probes});
test('same exact probe improves without certification',()=>{
 const x=compareProbeLedgers('class',report([p]),report([{...p,actual:4,status:'match'}]));
 assert.deepEqual(x.summary,{probes:1,changed:1,newReview:0,matchedAfterReview:1});assert.match(x.limitation,/no legal-build/);
});
test('rejects identity substitution at identical aggregate counts, duplicate rows, changed oracle and lying status',()=>{
 for(const changed of [{...p,id:'["classes:x",4,"rank:fortitude"]'},{...p,expected:6},{...p,status:'match'},{...p,sourceIds:['classes:x','feature:z']}])assert.throws(()=>compareProbeLedgers('class',report([p]),report([changed])));
 assert.throws(()=>indexProbes('class',report([p,p])),/Duplicate/);
 assert.throws(()=>indexProbes('class',{...report([p]),summary:{...report([p]).summary,rankChecks:2}}),/census/);
});
test('explicit skips and projection failures cannot be represented as matches',()=>{
 const s={...p,kind:'rank-skipped',status:'skipped',expected:null,actual:null,reason:'conditional'};
 const r={...report([s]),summary:{hpChecks:0,rankChecks:0,projectionChecks:0,skippedSubclassSaveChecks:1}};
 assert.equal(indexProbes('class',r).size,1);
 assert.throws(()=>indexProbes('class',{...r,probes:[{...s,reason:''}]}),/reason/);
 const projection={...p,kind:'projection',status:'review'};
 assert.throws(()=>indexProbes('class',{...r,summary:{hpChecks:0,rankChecks:0,projectionChecks:1,skippedSubclassSaveChecks:0},probes:[projection]}),/Projection mismatch/);
});

test('changed transfer inputs remain comparable without certifying changed statistics',()=>{
 const a={...p,kind:'projection',expected:6,actual:6,status:'match'};
 const r=probe=>({...report([probe]),summary:{hpChecks:0,rankChecks:0,projectionChecks:1,skippedSubclassSaveChecks:0}});
 const b={...a,expected:8,actual:8};
 const comparison=compareProbeLedgers('class',r(a),r(b));
 assert.deepEqual(comparison.projectionInputChanges,[a.id]);
 assert.equal(comparison.summary.changed,1);assert.equal(comparison.summary.matchedAfterReview,0);
 assert.throws(()=>compareProbeLedgers('class',r(a),r({...b,actual:6,status:'review'})),/Projection mismatch/);
 assert.throws(()=>compareProbeLedgers('class',r(a),r({...b,sourceIds:['classes:x','feature:z']})),/oracle changed/);
});
