import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMechanicalCatalog} from '../scripts/primitive-mechanical-catalog.mjs';
const fp='a'.repeat(64);
const row=(id,key,extra={})=>({id,name:id,type:'spell',parentId:null,reviewKey:key,level:1,sourceFingerprint:fp,requirements:['damage.combat-application'],compositionReview:{layers:[],gaps:[],entryEvidence:{evidence:[]}},...extra});
const linked=(id,key,target,rank=3)=>row(id,key,{parentId:'npc',profileSource:{status:'rank-profile-review-link',targetId:target,sourceFingerprint:fp,fieldEvidence:{sourceFingerprint:fp},differingFields:[],requestedRank:rank,instanceFields:{location:{value:'entry',heightenedLevel:rank}}}});
test('reuse exact group and independently verified canonical rank links without merging changed sources',()=>{
 const c=makeMechanicalCatalog();
 c.add(linked('embedded','emb','canonical'));c.add(row('canonical','canon'));c.add(row('copy','canon',{parentId:'npc2'}));
 c.add({...linked('modified','modified','canonical'),profileSource:{...linked('modified','modified','canonical').profileSource,differingFields:['damage']}});
 c.add({...linked('stale','stale','canonical'),profileSource:{...linked('stale','stale','canonical').profileSource,sourceFingerprint:'b'.repeat(64),fieldEvidence:{sourceFingerprint:'b'.repeat(64)}}});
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
 c.add(row('r','r',{rankSource:rank,compositionReview:{layers:[{sourceLayer:'base',segments:[{kind:'ordinary',heightened:'Heightened (+1)',section:null,list:null,clauses:[clause],unresolved:[],branches:{}}]}],gaps:[]}}),[{status:'source-corroborated',clauseKey:'same',selector:{kind:'interval',value:1},bindings:[{id:'a',baseFormula:'2d6',delta:'1d6'}],ranks:[{rank:1}]}]);
 const d=c.finish().definitions[0].definition;
 assert.equal(d.candidateClauses,0);assert.equal(d.rankCorroboration.length,1);assert.equal(d.rank.corroborated.length,1);
});
