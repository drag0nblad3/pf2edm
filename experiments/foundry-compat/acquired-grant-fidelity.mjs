// Verify the exact authored grant mapping against the independently resolved
// archive queue. Source record fidelity is checked separately.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function verifyAcquiredGrantReview(review,catalog){
 assert.equal(review.revision,catalog.revision);
 const source=catalog.records.find(r=>r.id==='feats:r72qcTupGzyRDiGe'),target=catalog.records.find(r=>r.id==='feats:qFt6zyWVX1njJf1l');
 assert.ok(source&&target);
 const matches=review.rows.filter(r=>r.sourceId===source.id&&r.ruleIndex===0);
 assert.equal(matches.length,1);
 const row=matches[0];
 assert.equal(row.targetId,target.id);assert.equal(row.sourceType,'feat');assert.equal(row.targetType,'feat');
 assert.equal(row.sourceLicense,'ORC');assert.equal(row.targetLicense,'ORC');
 assert.equal(row.sourceLevel,2);assert.equal(row.sourceOtherRuleCount,0);assert.equal(row.targetRuleCount,0);
 assert.equal(row.allObservedGrantEdgesReviewable,true);
 return {revision:review.revision,verifiedGrantEdges:1,sourceId:source.id,targetId:target.id};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [review,catalog]=process.argv.slice(2);
 if(!review||!catalog)throw Error('Expected verified grant review and runtime catalog');
 console.log(JSON.stringify(verifyAcquiredGrantReview(JSON.parse(readFileSync(review,'utf8')),JSON.parse(readFileSync(catalog,'utf8')))));
}
