import test from 'node:test';
import assert from 'node:assert/strict';
import {translateProse,proseRequirements,makeClauseInventory} from '../scripts/primitive-prose-translation.mjs';
import {reviewKey,createReviewGroups} from '../scripts/primitive-content-dedup.mjs';
const ctx={resolveRef:ref=>ref==='exact'?{status:'exact-source',targetId:'condition:a'}:ref==='name'?{status:'name-review',targetId:'condition:a'}:{status:'blocked'},getDocument:id=>id==='condition:a'?{type:'condition',id,name:'Frightened'}:null};
test('source identity and actor location are kept separate from exact review grouping',()=>{
 const a={id:'s',name:'Spell',type:'spell',publication:{remaster:true},license:'ORC',system:{description:{value:'<p>Text.</p>'},traits:{value:['fire']},level:{value:1}}};
 const b={...a,id:'actor/item:s',parentId:'actor',sourceIdReference:'uuid',system:{...a.system,location:{value:'entry'}}};
 assert.equal(reviewKey(a),reviewKey(b));
 for(const patch of [{level:{value:2}},{traits:{value:['cold']}},{description:{value:'<p>Different.</p>'}},{rules:[{key:'RollOption'}]},{location:{value:'entry',signature:true}}])assert.notEqual(reviewKey(a),reviewKey({...b,system:{...b.system,...patch}}));
 assert.notEqual(reviewKey(a),reviewKey({...a,publication:{remaster:false}}));
 const groups=createReviewGroups();
 groups.add(b,{rootId:'actor',sourceFingerprint:'b',sourceFile:'b.jsonl'});groups.add(a,{rootId:'s',sourceFingerprint:'a',sourceFile:'a.jsonl'});
 const result=groups.finish();assert.equal(result.summary.repeatedRecords,1);assert.equal(result.groups[0].representative,'s');assert.equal(result.groups[0].aliases.find(x=>x.id===b.id).location.value,'entry');
});
test('whole paragraph lowering preserves degrees, heightening, unknown spans and exact evidence',()=>{
 const html='<p>Make an unusual choice.</p><hr /><p><strong>Critical Success</strong> The target is unaffected.</p><p><strong>Success</strong> The target takes half damage.</p><p><strong>Failure</strong> The target is @UUID[exact]{Frightened 2}.</p><p><strong>Critical Failure</strong> The creature moves 30 feet toward the center.</p><hr /><p><strong>Heightened (+1)</strong> You gain 5 temporary Hit Points for 1 minute.</p><ul><li>Unknown extra effect.</li></ul>';
 const r=translateProse(html,ctx);
 for(const row of r)assert.equal(html.slice(row.start,row.end),row.raw);
 assert.equal(r.find(x=>x.family==='damage-multiplier').scope.degree,'success');
 assert.equal(r.find(x=>x.family==='condition').steps[0].input.value,2);
 assert.equal(r.find(x=>x.family==='movement-outcome').steps[0].input.distanceFt,30);
 assert.equal(r.find(x=>x.family==='temporary-hp').scope.heightened,'Heightened (+1)');
 assert.ok(r.some(x=>x.kind==='unparsed-markup'&&x.status==='unresolved'));
 assert.ok(proseRequirements(r).includes('condition.apply'));
 assert.ok(proseRequirements(r).includes('composition.rank-mode'));
});
test('recognizes recurring explicit instructions across spell and ability prose',()=>{
 const rows=translateProse('<p>The target must attempt a @Check[reflex|dc:20] save.</p><p>The creature takes @Damage[2d6[fire]] damage.</p><p>You regain 2d8 Hit Points.</p><p>The target gains resistance 5 to fire damage.</p><p>You gain a +1 status bonus to AC for 1 minute.</p><p>The target is temporarily immune to this ability for 24 hours.</p><p>You can Stride.</p>',ctx);
 assert.deepEqual(rows.map(r=>r.family),['save-request','inline-damage','literal-healing','iwr','typed-modifier','immunity-window','subordinate-action']);
 assert.ok(rows.every(r=>r.status==='candidate'));
 assert.equal(rows[0].steps[0].input.dc,20);
 assert.equal(rows[4].steps[0].input.value,1);
 assert.equal(rows[5].steps[0].input.duration.value,24);
});
test('ambiguous qualifiers and unsupported references cannot become matches',()=>{
 const rows=translateProse('<p>The target takes 2d6 fire damage unless it is immune.</p><p>You gain a -1 status bonus to AC.</p><p>The target is @UUID[unknown]{Frightened 1}.</p><p>@Localize[PF2E.Unknown]</p><p>The target takes half damage.</p><p>You can <em>Stride</em>.</p><p>After you Strike, the target takes 3 fire damage.</p>',ctx);
 assert.ok(rows.every(r=>r.status==='unresolved'));
 assert.equal(rows[3].kind,'localization-reference');
});
test('clause review backlog counts distinct groups not copied instances',()=>{
 const rows=translateProse('<p>The target takes 2 fire damage.</p><p>Unresolved.</p>',ctx);
 const inv=makeClauseInventory();inv.add({id:'a',reviewKey:'g'},rows,true);inv.add({id:'b',reviewKey:'g'},rows,true);
 const r=inv.finish();assert.equal(r.summary.candidateOccurrences,2);assert.equal(r.summary.uniqueUnresolvedClauses,1);assert.equal(r.rows[0].groups,1);assert.equal(r.rows[0].lowGroups,1);
});

test('explicit compound outcomes and independent sequences lower without discarding qualifiers',()=>{
 const rows=translateProse('<p><strong>Failure</strong> The target takes full damage and is @UUID[exact]{Frightened 2}.</p><hr /><p>The target takes 2 fire damage. You regain 2 Hit Points.</p><p>The target takes 2 fire damage. You regain 2 Hit Points if it is living.</p><p>The target must attempt a @Check[reflex|basic] save.</p>',ctx);
 assert.equal(rows[0].family,'damage-and-condition');
 assert.deepEqual(rows[0].steps.map(x=>x.primitive),['damage.combat-application','condition.apply']);
 assert.equal(rows[2].family,'explicit-sequence');
 assert.equal(rows[3].status,'unresolved');
 assert.equal(rows[4].steps[0].input.basic,true);
});

test('bounded common clauses retain distinct outcome, owner and conditional semantics',()=>{
 const html='<p><strong>Frequency</strong> once per round</p><hr /><p><strong>Failure</strong> The target takes @Damage[1d6[persistent,fire]] damage.</p><p>The target is @UUID[name]{Frightened 2} until the end of your next turn.</p><p>The target takes a –2 status penalty to AC until the start of its next turn.</p><hr /><p>A monster with this ability regains the given number of Hit Points each round at the beginning of its turn.</p><p>The target must attempt a Will save or become @UUID[exact]{Frightened 1}.</p>';
 const rows=translateProse(html,ctx).filter(r=>r.status!=='structural');
 assert.deepEqual(rows.map(r=>r.family),['frequency','persistent-damage','condition-source-candidate','turn-boundary-modifier','periodic-healing','save-or-condition']);
 assert.equal(rows[2].steps[0].input.referenceStatus,'name-review');
 assert.equal(rows[2].steps[0].input.duration.owner,'origin');
 assert.equal(rows[3].steps[0].input.value,-2);
 assert.equal(rows[5].steps[1].input.branches.success.length,0);
 assert.ok(proseRequirements(rows).includes('damage.persistent-recovery'));
 assert.equal(translateProse('<p>The target takes 2d6 persistent fire damage if it moves.</p>',ctx)[0].status,'unresolved');
});
