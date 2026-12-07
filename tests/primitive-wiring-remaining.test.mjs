import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {canonicalWork,referenceWork,semanticReferenceIndex,auditSemanticQueueDelta,gameplayWork,fixtureWork,makeQueueSummary} from '../scripts/primitive-wiring-remaining.mjs';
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

assert.deepEqual(rows[0].reasons,[]);
assert.deepEqual(rows[0].requirements,['rule:instance-authority']);
assert.equal(result.authorityRequirements[0].reason,'rule:instance-authority');
assert.ok(!result.batches.some(b=>b.reason==='rule:instance-authority'));
const ranked=makeQueueSummary();
ranked.observe('canonical-definition','blocked');
ranked.observe('canonical-definition','blocked');
ranked.observe('acquisition-root','handoff-blocked');
for(const entry of ['a','b','c'])ranked.add({lane:'canonical-definition',locator:{key:'one',entry,low:true},status:'blocked',reasons:['same-family']});
ranked.add({lane:'canonical-definition',locator:{key:'two',low:false},status:'blocked',reasons:['same-family']});
ranked.add({lane:'acquisition-root',locator:{id:'grant'},...fixtureWork('handoff-blocked',[],['stale-or-blocked-grant-document'],['actual-choice','independent-complete-source-review'])});
const rankedResult=ranked.finish(),batch=rankedResult.batches.find(b=>b.reason==='same-family');
assert.equal(batch.count,4);assert.equal(batch.distinctSubjects,2);assert.equal(batch.lowPrioritySubjects,1);
assert.equal(batch.examples.length,2);
assert.equal(rankedResult.batches[0].reason,'same-family');
assert.ok(!rankedResult.batches.some(b=>b.reason==='actual-choice'));
assert.ok(rankedResult.authorityRequirements.some(b=>b.reason==='actual-choice'));
console.log('Backlog prioritizes distinct low-level subjects and separates authority requirements from actual blockers');

const source={sourceFingerprint:'a'.repeat(64),low:true};
const edge={kind:'inline-uuid',stage:'canonical-identity-bound',owner:{stage:'semantic-review',code:'inline-reference-intent'},sourceId:'s',sourceDefinition:'s-key',path:['system','description','value',10],reference:'Compendium.X',targetId:'t',targetFingerprint:'b'.repeat(64),targetDefinition:'t-key'};
const id=createHash('sha256').update(JSON.stringify([edge.sourceId,source.sourceFingerprint,edge.path,edge.reference,edge.targetId,edge.targetFingerprint])).digest('hex');
const baseDecision={...edge,id,sourceFingerprint:source.sourceFingerprint,contextHash:'c'.repeat(64),family:'condition.apply',rationale:'Reviewed complete context',disposition:'descriptive-reference'};
for(const disposition of ['descriptive-reference','corroborating-rule-reference','mechanical-dependency','mechanical-constraint','unresolved-intent']){
 const decision={...baseDecision,disposition},index=semanticReferenceIndex([decision]);
 for(const wrong of [{...edge,targetFingerprint:'d'.repeat(64)},{...edge,path:['system','description','value',11]},{...edge,targetDefinition:'different'},{...edge,kind:'structured-rule'},{...edge,stage:'unresolved-identity'}])assert.equal(index.match(wrong,source),undefined);
 assert.equal(index.match(edge,{...source,sourceFingerprint:'d'.repeat(64)}),undefined);
 assert.equal(index.finish().unmatched,1);
 const match=index.match(edge,source);assert.equal(match,decision);
 const work=referenceWork(edge,match);
 if(disposition==='descriptive-reference'||disposition==='corroborating-rule-reference')assert.equal(work,undefined);
 else if(disposition==='unresolved-intent')assert.equal(work.status,'semantic-review');
 else{assert.equal(work.status,'review-required');assert.deepEqual(work.requirements,['scoped-native-owner-and-execution-proof']);}
 assert.equal(index.finish().matched,1);assert.equal(index.finish().productionActivated,0);
 assert.throws(()=>index.match(edge,source),/Duplicate current/);
}
assert.throws(()=>semanticReferenceIndex([baseDecision,baseDecision]),/duplicate/);
assert.throws(()=>semanticReferenceIndex([{...baseDecision,id:'f'.repeat(64)}]),/Invalid/);
assert.throws(()=>semanticReferenceIndex([{...baseDecision,disposition:'approved-execution'}]),/Invalid/);
assert.equal(referenceWork({...edge,stage:'unresolved-identity'},baseDecision).status,'blocked');
assert.equal(canonicalWork({stage:'blocked',entries:[]})[0].status,'blocked');
console.log('Validated exact semantic occurrence join removes only supporting reference demands, preserves mechanics and fails closed on stale or forged evidence');

const reviewed={reviewed:12,matched:10,unmatched:2,dispositions:{'descriptive-reference':2,'corroborating-rule-reference':3,'mechanical-dependency':2,'mechanical-constraint':1,'unresolved-intent':2}};
assert.deepEqual(auditSemanticQueueDelta(reviewed,20,15,{queue:15,statuses:{'semantic-review':7}}),{referenceQueueBefore:20,referenceQueueAfter:15,referenceOccurrencesRemoved:5,semanticQueueBefore:15,semanticQueueAfter:7,mechanicalOccurrencesReclassified:3,matchedUnresolvedIntent:2});
assert.throws(()=>auditSemanticQueueDelta(reviewed,20,15,{queue:14,statuses:{'semantic-review':7}}),/accounting mismatch/);
assert.throws(()=>auditSemanticQueueDelta(reviewed,20,15,{queue:15,statuses:{'semantic-review':8}}),/accounting mismatch/);
assert.throws(()=>auditSemanticQueueDelta({...reviewed,matched:11},20,15,{queue:15,statuses:{'semantic-review':7}}),/accounting mismatch/);
console.log('Semantic queue delta reconciles exactly, never counting mechanical reclassification as removed work');
