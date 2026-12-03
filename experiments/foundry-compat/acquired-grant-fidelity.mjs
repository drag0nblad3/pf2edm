// Verify the exact authored grant mapping against the independently resolved
// archive queue. Source record fidelity is checked separately.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
export function verifyAcquiredGrantReview(review,catalog){
 assert.equal(review.revision,catalog.revision);
 const records=new Map(catalog.records.map(r=>[r.id,r]));
 assert.equal(records.size,catalog.records.length);
 assert.ok(Array.isArray(catalog.edges)&&catalog.edges.length);
 const verified=[],seen=new Set();
 for(const edge of catalog.edges){
   const source=records.get(edge.sourceId),target=records.get(edge.targetId);
   assert.ok(source&&target);
   const id=source.id+'/rule:'+edge.ruleIndex;
   assert.ok(!seen.has(id));seen.add(id);
   const matches=review.rows.filter(r=>r.sourceId===source.id&&r.ruleIndex===edge.ruleIndex);
   assert.equal(matches.length,1);
   const row=matches[0];
   assert.equal(row.targetId,target.id);assert.equal(row.sourceType,source.type);assert.equal(row.targetType,target.type);
   assert.equal(row.sourceLicense,source.publication.license);assert.equal(row.targetLicense,target.publication.license);
   assert.equal(row.sourceLevel,edge.minLevel);assert.equal(row.sourceOtherRuleCount,source.system.rules.length-1);assert.equal(row.targetRuleCount,0);
   assert.equal(row.allObservedGrantEdgesReviewable,true);
   assert.equal(edge.siblingPolicy,row.sourceOtherRuleCount===0?'complete':'grant-only');
   verified.push({sourceId:source.id,targetId:target.id,ruleIndex:edge.ruleIndex});
 }
 return {revision:review.revision,verifiedGrantEdges:verified.length,verified};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [review,catalog]=process.argv.slice(2);
 if(!review||!catalog)throw Error('Expected verified grant review and runtime catalog');
 console.log(JSON.stringify(verifyAcquiredGrantReview(JSON.parse(readFileSync(review,'utf8')),JSON.parse(readFileSync(catalog,'utf8')))));
}
