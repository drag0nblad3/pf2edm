import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';

test('census preserves exact owners, placements, ranks, conditional hazards and conservative evidence',()=>{
 const enemy={id:'wolf1',name:'Wolf',compendiumId:'npc:wolf',abilities:[{name:'Howl',type:'manual'}],weapons:[{name:'Jaws'}]};
 const encounter={id:'fight',enemies:[enemy,{...enemy,id:'wolf2'}],terrainTiles:[{terrain:'hazard',x:1,y:2}],terrainModifications:[{flag:'flood',tiles:[{terrain:'hazard',hazardKind:'environmental',x:2,y:2}]}]};
 const sessions=[{sessionNumber:1,nodes:{fight:{type:'combat',encounter}}}];
 const characters=[{id:'pc1',name:'Hero',level:2,feats:[{name:'Feat',publishedFeatSourceId:'feats:good'},{name:'Feat',publishedFeatSourceId:'feats:wrong'}],specials:['Feat','Feature'],spellcasters:[{spells:[{name:'Spell',rank:1,publishedSpellSourceId:'spells:good'}]}],equipment:['Potion (×2)','Kit'],consumables:[{name:'Potion',equipmentSourceId:'equipment:potion'}]}];
 const playerReport={sourceCommit:'rev',archiveRevision:'archive',rows:[{name:'Feat',kind:'feat',archiveSource:{id:'feats:good'},status:'engine',review:{test:'tests/feat.ts'}},{name:'Different',kind:'feat',archiveSource:{id:'feats:wrong'},status:'engine'},{name:'Spell',kind:'spell',archiveSource:{id:'spells:good'},status:'partial'}]};
 const root={id:'root',requirements:[{domain:'ai',status:'review'}]};
 const enemyAudit={roots:[root],placements:encounter.enemies.map(e=>({placement:JSON.stringify([1,'fight',e.id]),rootId:'root'})),findings:[]};
 const inputs={sessions,parties:[{session:1,level:2,characters}],playerReport,enemyAudit,revision:'rev'};
 const report=buildCampaignCensus(inputs);
 assert.equal(report.counts.automated,0);
 assert.equal(report.counts.partial,2);
 assert.equal(report.byKind.feat.total,2);
 assert.equal(report.byKind.feature.total,1);
 assert.equal(report.byKind.item.total,2);
 assert.equal(report.byKind.enemy.total,2);
 assert.equal(report.byKind.ability.total,4);
 assert.equal(report.byKind.hazard.total,2);
 assert.equal(report.entries.find(e=>e.sourceId==='feats:wrong').status,'manual');
 assert.equal(report.entries.find(e=>e.flag==='flood').kind,'hazard');
 assert.equal(report.counts.total,report.counts.partial+report.counts.manual);
 const diagnosed=buildCampaignCensus({...inputs,parties:[{...inputs.parties[0],admission:{pc1:[
  {status:'admitted',sourceId:'feats:good',blockers:[]},
  {status:'blocked',sourceId:'feats:wrong',blockers:[{key:'GrantItem',code:'unsupported-element'}]}
 ]}}]});
 assert.deepEqual(diagnosed.registryAdmission,{admitted:1,blocked:1});
 assert.ok(diagnosed.entries.find(e=>e.sourceId==='feats:wrong').blockers.includes('registry:GrantItem:unsupported-element'));
 assert.equal(diagnosed.entries.find(e=>e.sourceId==='feats:good').status,'partial');
 assert.equal(diagnosed.counts.total,report.counts.total);
 assert.deepEqual(buildCampaignCensus(inputs),report);
 assert.throws(()=>buildCampaignCensus({...inputs,enemyAudit:{...enemyAudit,placements:[]}}),/missing placement/);
});

test('implicit progression edges use source identity, deduplicate exact labels and expose per-source blockers',()=>{
 const edge={classId:'classes:rogue',edge:'deny',id:'class-features:deny',name:'Deny Advantage',sourceName:'Deny Advantage',level:3};
 const other={...edge,edge:'other',id:'class-features:other',name:'Other Feature',sourceName:'Other Feature'};
 const sessions=[{sessionNumber:1,nodes:{}}];
 const pc={id:'pc',name:'Rogue',level:3,feats:[],specials:['Deny Advantage','Unmatched (1d6)']};
 const input={sessions,parties:[{session:1,level:3,characters:[pc],classFeatures:{pc:[
  {edge,admission:{status:'admitted',sourceId:edge.id,blockers:[]}},
  {edge:other,admission:{status:'implicit-unbound',sourceId:other.id,blockers:[{key:'source',code:'implicit-class-feature-native-binding-required'}]}}
 ]}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const census=buildCampaignCensus(input);
 assert.equal(census.counts.total,3);
 assert.deepEqual(census.implicitClassFeatures,{total:2,automated:0,partial:1,manual:1});
 assert.equal(census.entries.find(e=>e.sourceId===edge.id).authoredLabels[0],'Deny Advantage');
 assert.equal(census.registryBlockedSources[0].sourceId,other.id);
 assert.equal(census.entries.filter(e=>e.name==='Deny Advantage').length,1);
});
