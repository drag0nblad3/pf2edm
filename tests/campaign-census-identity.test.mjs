import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';

// Authored display-label identities (equipment and decorated specials).
test('authored label identities link only an exact pinned record and stay manual',()=>{
 const pc={id:'p',name:'Hero',level:2,feats:[],spellcasters:[],weapons:[],consumables:[],equipment:['Chain Mail','Wayfinder'],
  equipmentSourceIds:{'Chain Mail':'equipment:mail'}};
 const archiveSources=[{id:'equipment:mail',pack:'equipment',parentId:null,name:'Chain Mail',type:'armor',publication:{license:'ORC',title:'PC'}},
  {id:'equipment:way',pack:'equipment',parentId:null,name:'Wayfinder',type:'equipment',publication:{license:'ORC',title:'GM'}}];
 const inputs={sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:2,characters:[pc]}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const report=buildCampaignCensus(inputs);
 const [mail,way]=report.entries;
 assert.equal(mail.sourceId,'equipment:mail');
 assert.equal(mail.status,'manual');
 assert.deepEqual(mail.blockers,['equipment-evidence-not-yet-indexed','equipment-runtime-verification-required']);
 assert.equal(way.sourceId,null);
 assert.equal(way.sourceReview.status,'unique-candidate');
 const withPc=p2=>({...inputs,parties:[{session:1,level:2,characters:[{...pc,...p2}]}]});
 assert.throws(()=>buildCampaignCensus(withPc({equipmentSourceIds:{'Chain Mail':'equipment:way'}})),/mismatch/);
 assert.throws(()=>buildCampaignCensus(withPc({equipmentSourceIds:{'Chain Mail':'equipment:missing'}})),/mismatch/);
 assert.throws(()=>buildCampaignCensus(withPc({equipmentSourceIds:{'Scale Mail':'equipment:mail'}})),/absent label/);
});

test('decorated special labels link an exact pinned record, fold into their progression edge and stay manual',()=>{
 const edge={classId:'classes:rogue',edge:'sneak',id:'class-features:sneak',name:'Sneak Attack',sourceName:'Sneak Attack',level:1};
 const rec=(id,pack,name,license='ORC')=>({id,pack,parentId:null,name,type:'feat',publication:{license,title:'PC'}});
 const archiveSources=[rec(edge.id,'class-features','Sneak Attack'),rec('class-features:thief','class-features','Thief'),
  rec('actions:drain','actions','Drain Bonded Item'),rec('class-features:closed','class-features','Thief','closed')];
 const pc={id:'pc',name:'Rogue',level:1,feats:[],specials:['Sneak Attack (1d6)','Thief Racket (DEX to Damage)','Darkvision'],
  specialSourceIds:{'Sneak Attack (1d6)':edge.id,'Thief Racket (DEX to Damage)':'class-features:thief'}};
 const input=p=>({sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:1,characters:[{...pc,...p}],classFeatures:{pc:[{edge,admission:{status:'implicit-unbound',sourceId:edge.id,blockers:[]}}]}}],
  playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources});
 const census=buildCampaignCensus(input({}));
 assert.equal(census.counts.total,3);
 assert.deepEqual(census.entries.find(e=>e.sourceId===edge.id).authoredLabels,['Sneak Attack (1d6)']);
 const thief=census.entries.find(e=>e.occurrence==='special:1');
 assert.deepEqual([thief.sourceId,thief.name,thief.authoredLabel,thief.status],['class-features:thief','Thief','Thief Racket (DEX to Damage)','manual']);
 assert.deepEqual(census.entries.find(e=>e.occurrence==='special:2').blockers,['missing-exact-source-identity']);
 assert.ok(census.entries.every(e=>e.status!=='automated'));
 assert.throws(()=>buildCampaignCensus(input({specialSourceIds:{'Darkvision':'actions:drain'}})),/mismatch/);
 assert.throws(()=>buildCampaignCensus(input({specialSourceIds:{'Darkvision':'class-features:missing'}})),/mismatch/);
 assert.throws(()=>buildCampaignCensus(input({specialSourceIds:{'Thief Racket (DEX to Damage)':'class-features:closed'}})),/mismatch/);
 assert.throws(()=>buildCampaignCensus(input({specialSourceIds:{'Thieves Racket':'class-features:thief'}})),/absent label/);
 // Whole-word containment: "Thief" must not match inside "Thieftaker".
 assert.throws(()=>buildCampaignCensus(input({specials:['Thieftaker'],specialSourceIds:{'Thieftaker':'class-features:thief'}})),/mismatch/);
});
