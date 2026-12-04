import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
const [out,...files]=process.argv.slice(2);
const reports=files.map(f=>JSON.parse(readFileSync(f,'utf8')));
assert.ok(reports.length>=2);
const base=reports[0],rows=[];
for(const [i,r] of reports.entries()){
 assert.equal(r.revision,base.revision);assert.deepEqual(r.cohortIds,base.cohortIds);
 assert.equal(new Set(r.completeRootIds).size,r.summary.closureShapeCandidates);
 const cohort=new Set(r.cohortIds);assert.ok(r.completeRootIds.every(id=>cohort.has(id)));
 assert.deepEqual([r.summary.runtimeBound,r.summary.executable,r.summary.verified],[0,0,0]);
 const previous=i?reports[i-1].completeRootIds:[],current=new Set(r.completeRootIds),old=new Set(previous);
 const lost=previous.filter(id=>!current.has(id)),added=r.completeRootIds.filter(id=>!old.has(id));
 rows.push({batch:i+2,commit:r.candidateCommit,total:current.size,added:added.length,lost:lost.length,addedIds:added,lostIds:lost});
}
writeFileSync(out,JSON.stringify({revision:base.revision,rows,scope:'independently audited structured candidate transitions only'},null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(rows.map(({addedIds,...r})=>r)));
if(rows.some(r=>r.lost))process.exitCode=1;
