import test from 'node:test';
import assert from 'node:assert/strict';
import {compileOutcomeCandidates} from '../src/lib/rules/core/primitiveOutcomeCandidates.mjs';
import {makeOutcomeCensus} from '../scripts/primitive-outcome-census.mjs';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {reviewComposition} from '../scripts/primitive-composition-review.mjs';
const ctx={resolveRef:()=>({status:'exact-source',targetId:'conditions:frightened'}),getDocument:()=>({id:'conditions:frightened',type:'condition',name:'Frightened'})};
const ids=new Set(['check.roll','check.dc','check.degree','composition.branch','condition.apply','composition.instance-state','effect.duration','composition.source-reference','damage.combat-application','composition.value-binding']);
const check='<p>The target must attempt a Will save.</p>';
const branches='<p><strong>Critical Success</strong> The target is unaffected.</p><p><strong>Success</strong> The target takes half damage.</p><p><strong>Failure</strong> The target takes full damage.</p><p><strong>Critical Failure</strong> The target takes double damage.</p>';
function row(html,operations=[]){
 const r={id:'fixture',type:'spell',parentId:null,level:1,sourceFingerprint:'a'.repeat(64),operations,prose:translateProse(html,ctx)};
 r.compositionReview=reviewComposition(r,r.prose,ids);return r;
}
const save={primitive:'check.roll',input:{statistic:'will',basic:false},evidence:'system.defense.save',status:'review-required'};
test('cross-clause explicit owner and structured source owner compile without approval',()=>{
 const [a]=compileOutcomeCandidates(row(check+branches));
 assert.equal(a.status,'compiled-unbound',JSON.stringify(a));assert.equal(a.owner.kind,'explicit-adjacent');assert.equal(a.full,true);
 assert.equal(a.plan.operations.filter(o=>o.type==='check.save').length,1);assert.equal(a.plan.operations.filter(o=>o.type==='damage.scale-owning').length,3);assert.equal(a.executable,false);
 const [b]=compileOutcomeCandidates(row(branches,[save]));
 assert.equal(b.status,'compiled-unbound',JSON.stringify(b));assert.equal(b.owner.kind,'structured-source-save');assert.equal(b.full,true);
 const c=makeOutcomeCensus();c.add(row(branches,[save]));assert.equal(c.finish().compiledFullBlocks,1);
});
test('partial explicit degrees remain unfilled; wrong source, conflicts, boundaries and unknown spans reject',()=>{
 const partial='<p><strong>Failure</strong> The target is @UUID[fixture]{Frightened 1}.</p>';
 const [a]=compileOutcomeCandidates(row(partial,[save]));
 assert.equal(a.status,'compiled-unbound');assert.equal(a.full,false);assert.deepEqual(a.missingDegrees,['criticalFailure','success','criticalSuccess']);assert.equal(a.plan.outcomeMarkers.length,0);
 assert.equal(compileOutcomeCandidates(row(check+'<hr/>'+branches))[0].status,'unlinked');
 assert.equal(compileOutcomeCandidates(row(check+branches,[{...save,input:{...save.input,statistic:'fortitude'}}]))[0].reason,'structured-prose-save-conflict');
 assert.equal(compileOutcomeCandidates(row(partial))[0].status,'unlinked');
 assert.equal(compileOutcomeCandidates(row('<p><strong>Failure</strong> Uninterpreted rule here.</p>',[save]))[0].reason,'unresolved-outcome-span');
 const embedded=row(partial,[save]);embedded.parentId='actor';const [embeddedCandidate]=compileOutcomeCandidates(embedded);assert.equal(embeddedCandidate.status,'compiled-unbound');assert.equal(embeddedCandidate.owner.sourceScope,'embedded');
});

test('structured save can own a separated block, but never a competing prose check; unresolved degrees are not empty',()=>{
 const separated=row('<hr/>'+branches,[save]);
 const [a]=compileOutcomeCandidates(separated);assert.equal(a.status,'compiled-unbound');assert.equal(a.separatorBefore,true);assert.equal(a.owner.kind,'structured-source-save');
 assert.equal(compileOutcomeCandidates(row(check+'<hr/>'+branches,[save]))[0].status,'unlinked');
 const partial=row('<p><strong>Failure</strong> The target is @UUID[fixture]{Frightened 1}.</p><p><strong>Critical Failure</strong> Unknown rule here.</p>',[save]);
 const [b]=compileOutcomeCandidates(partial);assert.equal(b.status,'compiled-unbound');assert.equal(b.full,false);assert.deepEqual(b.unresolvedDegrees,['criticalFailure']);assert.deepEqual(b.missingDegrees,['success','criticalSuccess']);assert.equal(b.clauseCount,1);
 assert.equal(b.plan.outcomeMarkers.length,0);
});
