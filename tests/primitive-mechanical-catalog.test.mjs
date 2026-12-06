import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMechanicalCatalog} from '../scripts/primitive-mechanical-catalog.mjs';
const fp='a'.repeat(64);
const row=(id,key,extra={})=>({id,name:id,type:'spell',parentId:null,reviewKey:key,level:1,sourceFingerprint:fp,profileFingerprint:'c'.repeat(64),requirements:['damage.combat-application'],operations:[{evidence:'system.damage.a',primitive:'damage.combat-application',status:'review-required'}],compositionReview:{layers:[],gaps:[],entryEvidence:{evidence:[]}},...extra});
const linked=(id,key,target,rank=3)=>row(id,key,{parentId:'npc',profileSource:{status:'rank-profile-review-link',targetId:target,sourceFingerprint:'c'.repeat(64),documentFingerprint:fp,fieldEvidence:{sourceFingerprint:'c'.repeat(64)},differingFields:[],requestedRank:rank,instanceFields:{location:{value:'entry',heightenedLevel:rank}}}});
test('reuse exact group and independently verified canonical rank links without merging changed sources',()=>{
 const c=makeMechanicalCatalog();
 c.add(linked('embedded','emb','canonical'));c.add(row('canonical','canon'));c.add(row('copy','canon',{parentId:'npc2'}));
 c.add({...linked('modified','modified','canonical'),profileSource:{...linked('modified','modified','canonical').profileSource,differingFields:['damage']}});
 c.add({...linked('stale','stale','canonical'),profileSource:{...linked('stale','stale','canonical').profileSource,documentFingerprint:'b'.repeat(64)}});
 const {summary,definitions}=c.finish();
 assert.equal(summary.records,5);assert.equal(summary.uniqueDefinitions,3);assert.equal(summary.canonicalSpellAliases,1);assert.equal(summary.exactAliasRecords,1);
 const d=definitions.find(d=>d.key==='canon');assert.equal(d.representative.id,'canonical');
 assert.equal(d.aliases.find(a=>a.id==='embedded').canonical.rank,3);
 assert.equal(summary.capabilityDemand[0].definitions,3);
});
test('structured evidence is not duplicated as declarations; rank materializations remain checks and descriptive spans are not work',()=>{
 const c=makeMechanicalCatalog();
 const base=row('spell','key',{operations:[{evidence:'system.rules.0',primitive:'x',status:'review-required'},{evidence:'system.defense.save',primitive:'check.roll',status:'review-required'},{evidence:'description.inline-helper',primitive:'check.roll',status:'review-required'}],structuredRuleReview:[{id:'spell/rule:0',key:'FlatModifier',status:'lowered'},{id:'spell/rule:1',status:'disabled'}],profiles:[{rank:1,status:'structured-candidate'},{rank:2,status:'structured-candidate'}],rankSource:{rawHeightening:{type:'interval',interval:1,damage:{a:'1d6'}},rawOverlays:null,layers:[{kind:'interval-heightening',key:'1'}]},compositionReview:{layers:[],gaps:[],entryEvidence:{evidence:[{lane:'prose',status:'descriptive'},{lane:'rank-profile',status:'structured-candidate'}]}}});
 c.add(base,[{status:'source-corroborated',clauseKey:'scale',selector:{kind:'interval',value:1},bindings:[{id:'a',baseFormula:'2d6',delta:'1d6'}],ranks:[{rank:1},{rank:2}]}]);
 const {summary,definitions:[{definition:d}]}=c.finish();assert.equal(d.fields.length,1);assert.equal(d.structured.length,1);assert.equal(d.profileChecks.total,2);
 assert.equal(d.rank.corroborated.length,1);assert.deepEqual(d.rank.corroborated[0].verifiedRanks,[1,2]);assert.equal(summary.descriptiveOrStructural,1);assert.equal(summary.proseFreeStructuredDefinitions,1);
 assert.equal(d.executable,false);
});

test('corroborated rank clause is supporting evidence, not another mechanical operation',()=>{
 const c=makeMechanicalCatalog();
 const rank={rawHeightening:{type:'interval',interval:1,damage:{a:'1d6'}},rawOverlays:null,layers:[]};
 const clause={clauseKey:'same',start:0,end:10,steps:[{primitive:'composition.rank-mode',input:{}}]};
 c.add(row('r','r',{rankSource:rank,compositionReview:{layers:[{sourceLayer:'base',segments:[{kind:'ordinary',heightened:'Heightened (+1)',section:null,list:null,clauses:[clause],unresolved:[],branches:{}}]}],gaps:[]}}),[{status:'source-corroborated',clauseKey:'same',start:0,end:10,selector:{kind:'interval',value:1},bindings:[{id:'a',baseFormula:'2d6',delta:'1d6'}],ranks:[{rank:1}]}]);
 const d=c.finish().definitions[0].definition;
 assert.equal(d.candidateClauses,0);assert.equal(d.rankCorroboration.length,1);assert.equal(d.rank.corroborated.length,1);
});

test('one basic save packet is consolidated from structured data and exact materialized profile',()=>{
 const save={evidence:'system.defense.save',primitive:'check.roll',input:{basic:true,statistic:'reflex'},status:'review-required'};
 const packet={evidence:'system.damage.a',primitive:'damage.combat-application',input:{formula:'2d6',type:'fire',applyMod:false,category:null,kinds:['damage'],materials:[]},status:'review-required'};
 const steps=[{primitive:'check.roll',input:{kind:'save',actor:'each-recipient',statistic:'reflex',basic:true,dcBinding:'requires-review'}},{primitive:'damage.combat-application',input:{recipient:'each-recipient',formula:'2d6',type:'fire',multiplierBinding:'basic-save-degree'}}];
 const profile={rank:1,overlayId:null,status:'structured-candidate',steps:[{primitive:'composition.target-eligibility',input:{targetType:'aoeBurst'}},{primitive:'check.roll',input:{kind:'save',statistic:'reflex'}},{primitive:'composition.branch',input:{on:'defender-degree',branches:Object.fromEntries(Object.entries({criticalFailure:2,failure:1,success:.5,criticalSuccess:0}).map(([d,multiplier])=>[d,[{primitive:'damage.combat-application',input:{components:[{formula:'2d6',type:'fire'}],multiplier}}]]))}}]};
 const base=row('s','s',{operations:[save,packet],profiles:[profile],compositionReview:{gaps:[],layers:[{sourceLayer:'base',segments:[{kind:'ordinary',section:null,heightened:null,list:null,clauses:[{clauseKey:'proof',steps}],unresolved:[],branches:{}}]}]}});
 const result=r=>{const c=makeMechanicalCatalog();c.add(r);return c.finish().definitions[0].definition;};
 const d=result(base);assert.equal(d.fields.length,0);assert.deepEqual(d.basicPacket.steps,steps);assert.equal(d.basicPacket.provenance.corroboratingProse.length,1);assert.equal(d.candidateClauses,0);
 const changed=structuredClone(base);changed.compositionReview.layers[0].segments[0].clauses[0].steps[1].input.formula='3d6';
 assert.equal(result(changed).candidateClauses,1);
 const extra=structuredClone(base);extra.profiles[0].steps[2].input.branches.failure.push({primitive:'condition.apply',input:{name:'Prone'}});
 assert.equal(result(extra).basicPacket,undefined);assert.equal(result(extra).fields.length,2);
});

test('canonical links compare raw document fingerprint rather than composite effect/profile fingerprint',()=>{
 const c=makeMechanicalCatalog();const a=linked('alias','alias','root');
 c.add(a);c.add(row('root','root'));const {summary,definitions}=c.finish();
 assert.equal(summary.canonicalSpellAliases,1);
 assert.equal(definitions[0].aliases.find(x=>x.id==='alias').canonical.documentFingerprint,fp);
 assert.equal(definitions[0].aliases.find(x=>x.id==='alias').canonical.profileFingerprint,'c'.repeat(64));
});

test('capability demand counts each definition once and uses existing registry stages',()=>{
 const c=makeMechanicalCatalog([{id:'damage.combat-application',stage:'integrated'},{id:'composition.prose-review',stage:'defined'}]);
 c.add(row('a','group',{requirements:['damage.combat-application','damage.combat-application','composition.prose-review']}));
 c.add(row('b','group'));
 const {summary}=c.finish();assert.deepEqual(summary.capabilityDemand,[{id:'damage.combat-application',stage:'integrated',definitions:1,lowDefinitions:1}]);assert.deepEqual(summary.capabilityStages,{integrated:1});
});

test('stale profile hashes fail closed and all source aliases remain exactly once',()=>{
 const c=makeMechanicalCatalog();
 c.add(linked('stale','stale','root'));c.add(row('root','root',{profileFingerprint:'d'.repeat(64)}));
 const {summary,definitions}=c.finish();
 assert.equal(summary.rejectedCanonicalLinks,1);assert.equal(summary.uniqueDefinitions,2);
 assert.equal(summary.canonicalSpellAliases,0);assert.equal(definitions.find(d=>d.key==='stale').aliases[0].canonical,undefined);
 assert.equal(definitions.find(d=>d.key==='stale').aliases[0].unresolvedCanonical.reason,'missing-or-stale-canonical-source');
 assert.deepEqual(definitions.flatMap(d=>d.aliases.map(a=>a.id)).sort(),['root','stale']);
});
test('rank corroboration never consumes another equal clause at a different span',()=>{
 const c=makeMechanicalCatalog();
 const clause={clauseKey:'same',start:0,end:10,steps:[{primitive:'composition.rank-mode',input:{}}]};
 c.add(row('r','r',{rankSource:{rawHeightening:{},rawOverlays:null,layers:[]},compositionReview:{layers:[{sourceLayer:'base',segments:[{kind:'ordinary',heightened:'Heightened (+1)',section:null,list:null,clauses:[clause,{...clause,start:11,end:21}],unresolved:[],branches:{}}]}],gaps:[]}}),[{status:'source-corroborated',clauseKey:'same',start:0,end:10,selector:{kind:'interval',value:1},bindings:[],ranks:[{rank:1}]}]);
 const d=c.finish().definitions[0].definition;
 assert.equal(d.rankCorroboration.length,1);assert.equal(d.layers[0].segments[0].clauses[0].start,11);
});
