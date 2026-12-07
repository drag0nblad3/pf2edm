import assert from 'node:assert/strict';
import {canonicalWork,referenceWork,gameplayWork,fixtureWork,makeQueueSummary} from '../scripts/primitive-wiring-remaining.mjs';
assert.deepEqual(canonicalWork({stage:'nonmechanical',entries:[]}),[]);
assert.deepEqual(canonicalWork({stage:'blocked',entries:[]}),[{status:'blocked',reasons:['no-native-entry-evidence']}]);
const rows=canonicalWork({stage:'candidate-wiring-available',entries:[
 {id:'a',stage:'native-shape-bound',lane:'rule',issues:[{code:'instance-authority'}]},
 {id:'b',stage:'native-owner-gap',lane:'rule',issues:[{code:'unsupported'},{code:'unsupported'}]}]});
assert.equal(rows[0].status,'review-required');assert.equal(rows[1].status,'blocked');assert.deepEqual(rows[1].reasons,['rule:unsupported']);
assert.equal(referenceWork({stage:'supporting'}),undefined);
assert.equal(referenceWork({stage:'canonical-identity-bound',owner:{stage:'semantic-review',code:'inline-reference-intent'}}).status,'semantic-review');
assert.equal(referenceWork({stage:'canonical-identity-bound',owner:{stage:'existing-native-grant'}}),undefined);
assert.equal(referenceWork({stage:'unresolved-identity'}).status,'blocked');
assert.equal(gameplayWork({stage:'gateway-executed'}),undefined);
assert.equal(gameplayWork({stage:'outside-priority-scope'}).status,'not-attempted');
assert.equal(fixtureWork('live-lifecycle-executed',['live-lifecycle-executed'],[]).status,'review-required');
assert.equal(fixtureWork('compiled-unbound',[],['incomplete-degree-table']).status,'blocked');
const sum=makeQueueSummary();sum.observe('canonical-definition','candidate-wiring-available');
for(const row of rows)sum.add({...row,lane:'canonical-definition',locator:{key:'one',entry:row.entry}});
sum.observe('spell-gameplay','gateway-executed');
const result=sum.finish();
assert.equal(result.lanes['canonical-definition'].observed,1);
assert.equal(result.lanes['canonical-definition'].queue,2);
assert.equal(result.lanes['spell-gameplay'].observed,1);
assert.equal(result.lanes['spell-gameplay'].queue,0);
assert.equal(result.batches.find(b=>b.reason==='rule:unsupported').count,1);
assert.throws(()=>sum.add({lane:'not-observed'}),/Unknown observed lane/);
console.log('Consolidated wiring queue preserves lane units, review status, and exact evidence locators');
