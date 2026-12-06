import test from 'node:test';
import assert from 'node:assert/strict';
import {makeStructuredReviewer} from '../scripts/primitive-structured-review.mjs';
test('shared syntax and operation reviewers retain typed predicate and numeric semantics',()=>{
 const archive={manifest:{upstream:'foundryvtt/pf2e',revision:'test',packs:[]},docs:new Map(),collections:new Map(),nameIndex:new Map()};
 const reviewer=makeStructuredReviewer(archive);
 const r={id:'feat:test',system:{rules:[{key:'FlatModifier',selector:'will',type:'status',value:1,predicate:['fear']},{key:'FlatModifier',selector:'will',type:'status',value:1,unknownField:true},{key:'UnknownFamily',x:1},{key:'FlatModifier',ignored:true}]}};
 const rows=reviewer.review(r);
 assert.deepEqual(rows.map(x=>x.status),['lowered','blocked','unsupported','disabled']);
 assert.ok(rows[0].review.operation.requiredOptions.includes('fear'));
 assert.ok(rows[1].review.issues.includes('unhandled-field:unknownField'));
 assert.equal(rows[2].review,null);
 assert.equal(rows[3].review,null);
 const summary=reviewer.finish();
 assert.deepEqual([summary.occurrences,summary.lowered,summary.blocked,summary.unsupported,summary.disabled],[4,1,1,1,1]);
});
