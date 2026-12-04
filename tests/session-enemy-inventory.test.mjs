import test from 'node:test';
import assert from 'node:assert/strict';
import {auditSessionEnemies} from '../scripts/session-enemy-inventory.mjs';
const creature={id:'pack:wolf',name:'Wolf',size:'med',abilities:[{name:'Pack Attack'}],spells:[],strikes:[{id:'jaw',name:'Jaws',attackEffects:['Knockdown']}],notes:['Manual review']};
const placement=(id,more={})=>({id,name:id,level:1,compendiumId:creature.id,weapons:creature.strikes,abilities:[{name:'Pack Attack',type:'passive',actions:'free'}],...more});
const session=(number,enemies)=>({sessionNumber:number,nodes:{talk:{type:'dialogue'},fight:{type:'combat',encounter:{id:'enc',title:'Fight',enemies}}}});
test('deduplicates exact published roots, retains custom identity and conditional placements',()=>{
 const a=placement('a'),b=placement('b',{conditionalFlag:'reinforce',spawnOnlyIfFlag:true}),c=placement('c',{compendiumId:undefined});
 const r=auditSessionEnemies([session(1,[a,b,c]),session(2,[a])],[creature]);
 assert.deepEqual(r.counts,{sessions:2,encounters:2,placements:4,publishedPlacements:3,authoredPlacements:1,publishedRoots:1,authoredRoots:1,verifiedCompleteRoots:0});
 assert.equal(r.placements.find(p=>p.id==='b').conditionalFlag,'reinforce');
 assert.equal(r.priorities.find(p=>p.domain==='strike-rider').uniqueRoots,2);
 assert.equal(r.priorities.find(p=>p.domain==='strike-rider').placements,4);
 assert.equal(r.findings.length,0);
});
test('manual and scoped evidence are not completeness credit',()=>{
 const c={...creature,abilities:[{name:'Ward'},{name:'Attack'}]};
 const e=placement('a',{abilities:[{name:'Ward',type:'passive',actions:'free',publishedSaveSourceId:'ward'},{name:'Attack',type:'manual',actions:2}]});
 const r=auditSessionEnemies([session(1,[e])],[c],[{id:'ward',parentId:c.id,name:'Ward'}]);
 assert.equal(r.statuses['scoped-native-evidence'],1);
 assert.equal(r.statuses.manual,1);
 assert.equal(r.counts.verifiedCompleteRoots,0);
});
test('rejects duplicate identities and reports missing and foreign evidence',()=>{
 assert.throws(()=>auditSessionEnemies([session(1,[placement('a'),placement('a')])],[creature]),/Duplicate/);
 assert.throws(()=>auditSessionEnemies([], [creature,creature]),/Duplicate/);
 assert.ok(auditSessionEnemies([session(1,[placement('a')])],[]).findings.some(f=>f.issue==='Missing compendium source'));
 const e=placement('a',{abilities:[{name:'Pack Attack',type:'passive',publishedSaveSourceId:'foreign'}]});
 assert.ok(auditSessionEnemies([session(1,[e])],[creature],[{id:'foreign',parentId:'other',name:'Pack Attack'}]).findings.some(f=>f.issue==='Invalid reviewed save source'));
});
test('retains source rules, conditional defense, alternate movement and spell resources',()=>{
 const c={...creature,size:'lg',alternateSpeeds:[{type:'swim',value:30}],rawRules:{system:{attributes:{resistances:[{type:'physical',value:5,exceptions:['silver']}]}},items:[{id:'entry',name:'Innate',type:'spellcastingEntry',system:{rules:[{key:'RollOption'}]}}]}};
 const r=auditSessionEnemies([session(1,[placement('a')])],[c]);
 for(const domain of ['geometry','movement','defense','casting-resource','declarative-rule'])assert.ok(r.priorities.some(p=>p.domain===domain));
 assert.deepEqual(r.roots[0].requirements.find(q=>q.domain==='defense').detail.exceptions,['silver']);
});
