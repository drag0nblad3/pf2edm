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

test('ranks actual campaign review work by earliest session and exposure',()=>{
 const later={...creature,id:'pack:later',name:'Later'};
 const report=auditSessionEnemies([session(3,[placement('l',{compendiumId:later.id})]),session(1,[placement('a'),placement('b')])],[creature,later]);
 assert.deepEqual(report.worklist.map(x=>[x.name,x.firstSession,x.placements]),[['Wolf',1,2],['Later',3,1]]);
 assert.ok(report.worklist.every(x=>x.unresolved===x.requirements.length));
 assert.equal(report.counts.verifiedCompleteRoots,0);
});
test('checks repeated placement names and exact evidence and records mechanical variations',()=>{
 const first=placement('a'), second=placement('b',{abilities:[{name:'Different',type:'manual',actions:2,publishedSaveSourceId:'foreign'}]});
 const report=auditSessionEnemies([session(1,[first,second])],[creature],[{id:'foreign',parentId:'other',name:'Different'}]);
 assert.ok(report.findings.some(f=>f.issue==='Repeated placement ability occurrence name differs from source'));
 assert.ok(report.findings.some(f=>f.issue==='Invalid reviewed save source'));
 assert.equal(report.worklist[0].variations,1);
 assert.equal(report.roots[0].requirements.find(q=>q.domain==='placement-variation').detail.actual.actions,2);
});
test('ignores incidental ability IDs and property order but preserves changed action costs',()=>{
 const first=placement('a',{abilities:[{id:'a1',name:'Pack Attack',type:'passive',actions:'free',traits:['attack']}]});
 const same=placement('b',{abilities:[{traits:['attack'],actions:'free',type:'passive',name:'Pack Attack',id:'b1'}]});
 const changed=placement('c',{abilities:[{...first.abilities[0],actions:1}]});
 const report=auditSessionEnemies([session(1,[first,same,changed])],[creature]);
 assert.equal(report.findings.length,0);
 assert.equal(report.worklist[0].variations,1);
 assert.equal(report.roots[0].requirements.find(q=>q.domain==='placement-variation').name,'Pack Attack');
});

test('joins exact pinned archive roots and exposes compact blind spots',()=>{
 const archived={id:creature.id,name:creature.name,type:'npc',parentId:null,file:'pack/wolf.json',system:{attributes:{speed:{otherSpeeds:[{type:'fly',value:50}]},resistances:[{type:'physical',value:5,exceptions:['silver']}]}},items:[
  {id:creature.id+'/item:jaw',name:'Jaws',type:'melee',system:{}},
  {id:creature.id+'/item:missing',name:'Thrown tool',type:'melee',system:{traits:{value:['thrown-20']}}},
  {id:creature.id+'/item:slots',name:'Innate',type:'spellcastingEntry',system:{rules:[]}},
  {id:creature.id+'/item:rule',name:'Ward',type:'action',system:{rules:[{key:'Immunity',type:'magic'}]}},
  {id:creature.id+'/item:bottle',name:'Bottle',type:'consumable',system:{quantity:1,slug:'alcohol'}}
 ]};
 const r=auditSessionEnemies([session(1,[placement('a')])],[creature],[],[archived]);
 assert.deepEqual(r.archiveCoverage,{publishedRoots:1,matchedRoots:1,archiveRequirements:6});
 assert.equal(r.roots[0].archiveFile,archived.file);
 for(const domain of ['archive-movement','archive-defense','missing-strike','archive-casting','archive-rule','archive-inventory'])assert.ok(r.priorities.some(p=>p.domain===domain),domain);
 assert.equal(r.roots[0].requirements.filter(q=>q.domain==='missing-strike').length,1);
 assert.equal(r.counts.verifiedCompleteRoots,0);
 assert.ok(auditSessionEnemies([session(1,[placement('a')])],[creature],[],[]).findings.some(f=>f.issue==='Missing pinned archived enemy root'));
 assert.throws(()=>auditSessionEnemies([],[],[],[archived,archived]),/duplicate/);
});

test('prioritizes actual creature level across the complete campaign, including tutorial and later reused roots',()=>{
 const late={...creature,id:'pack:late',name:'Late low-level enemy'};
 const report=auditSessionEnemies([
  session(1,[placement('early',{level:3})]),
  session(0,[placement('training',{level:0,compendiumId:undefined})]),
  session(26,[placement('late',{level:-1,compendiumId:late.id}),placement('weak',{level:2})]),
 ],[creature,late]);
 assert.deepEqual(report.sessionNumbers,[0,1,26]);
 assert.deepEqual(report.byLevel.map(x=>[x.level,x.placements,x.uniqueRoots]),[[-1,1,1],[0,1,1],[2,1,1],[3,1,1]]);
 assert.deepEqual(report.worklist.map(x=>[x.name,x.minLevel,x.levels]),[['Late low-level enemy',-1,[-1]],['training',0,[0]],['Wolf',2,[2,3]]]);
 assert.equal(report.counts.placements,report.byLevel.reduce((n,x)=>n+x.placements,0));
});
