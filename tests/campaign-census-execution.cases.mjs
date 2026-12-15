import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';

test('whole enemy consumes only its exact final ability execution evidence',()=>{
 const a={name:'Howl',type:'manual',actions:2,description:'Pinned howl.'};
 const enemies=[{id:'one',name:'Wolf',abilities:[a]},{id:'two',name:'Wolf',abilities:[a]},{id:'three',name:'Wolf',abilities:[{...a,description:'Variant'}]},{id:'four',name:'Wolf',abilities:[a],compendiumId:'npc:wolf'}];
 const sessions=[{sessionNumber:1,nodes:{fight:{type:'combat',encounter:{id:'fight',enemies}}}}];
 const requirement={domain:'ability',occurrence:'ability:0',name:a.name,status:'manual',detail:{...a}};
 const enemyAudit={roots:[{id:'root',requirements:[requirement]}],placements:enemies.map(e=>({placement:JSON.stringify([1,'fight',e.id]),rootId:'root'})),findings:[]};
 const enemyTurns=enemies.map(e=>({session:1,nodeId:'fight',enemyId:e.id,statblock:[],ai:[],persistence:[]}));
 const enemyAbilities=enemies.filter(e=>e.id!=='two').map(e=>({session:1,nodeId:'fight',enemyId:e.id,index:0,issues:[]}));
 const input={sessions,parties:[],playerReport:{rows:[]},enemyAudit,revision:'rev',enemyTurns,enemyAbilities,
  integrability:{rows:[{root:'npc:wolf',ability:'Howl',status:'needs-ruling',codes:[]}]}};
 const report=buildCampaignCensus(input);
 const get=id=>report.entries.find(e=>e.kind==='enemy'&&e.ownerId===id);
 assert.equal(get('one').status,'automated');
 for(const id of ['two','three','four'])assert.notEqual(get(id).status,'automated',id);
 assert.equal(report.entries.find(e=>e.kind==='ability'&&e.ownerId==='four').status,'partial');
 const decided=buildCampaignCensus({...input,integrability:{rows:[{...input.integrability.rows[0],decision:'integrable'}]}});
 assert.equal(decided.entries.find(e=>e.kind==='ability'&&e.ownerId==='four').status,'automated');
 const scoped=buildCampaignCensus({...input,enemyAudit:{...enemyAudit,roots:[{id:'root',requirements:[{...requirement,status:'scoped-native-evidence'}]}]}});
 assert.notEqual(scoped.entries.find(e=>e.kind==='enemy'&&e.ownerId==='two').status,'automated');
});

test('spell evidence combines all owned cast options and excludes foreign caster/source matches',()=>{
 const spell={name:'Mode Spell',rank:1,publishedSpellSourceId:'spells:mode'};
 const pc={id:'p',name:'Hero',level:2,feats:[],spellcasters:[{spells:[spell]}]};
 const modes=[{rank:1,cost:1,issues:[]},{rank:1,cost:2,issues:['probe:unsupported-mode']}];
 const rows=[{name:spell.name,sourceId:spell.publishedSpellSourceId,casterIndex:0,issues:[],route:'direct-save',testedModes:[modes[0]]},
  {name:spell.name,sourceId:spell.publishedSpellSourceId,casterIndex:0,issues:['probe:unsupported-mode'],testedModes:[modes[1]]},
  {name:spell.name,sourceId:'spells:other',casterIndex:0,issues:['foreign-source']},
  {name:spell.name,sourceId:spell.publishedSpellSourceId,casterIndex:1,issues:['foreign-caster']}];
 const inputs={sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:2,characters:[pc],spellProbes:{p:rows}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const entry=buildCampaignCensus(inputs).entries.find(e=>e.kind==='spell');
 assert.notEqual(entry.status,'automated');
 assert.ok(entry.blockers.includes('probe:unsupported-mode'));
 assert.ok(!entry.blockers.includes('foreign-source')&&!entry.blockers.includes('foreign-caster'));
 assert.deepEqual(entry.spellModes,modes);
 const pass=buildCampaignCensus({...inputs,parties:[{...inputs.parties[0],spellProbes:{p:[rows[0],...rows.slice(2)]}}]}).entries.find(e=>e.kind==='spell');
 assert.equal(pass.status,'automated');
});

test('noncombat census counts authored checks once and distinguishes scoped evidence from full lifecycle',()=>{
 const sessions=[{sessionNumber:1,nodes:{a:{type:'exploration',hotspots:[{id:'look',label:'Look',skill:'perception',dc:15},{id:'flavor',label:'Flavor'}],optionalPuzzle:{id:'p',title:'Puzzle',bypassSkill:'society'}},b:{type:'conversation',turns:{first:{options:[{id:'talk',label:'Talk',skill:'diplomacy'}]},second:{options:[{id:'talk',label:'Talk',isSecret:true}]}}}},alternateRoutes:[{fromNodeId:'a',targetNodeId:'b',label:'Shortcut'}]}];
 const input={sessions,parties:[],playerReport:{rows:[]},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const p={session:1,level:1,nodeId:'a',kind:'exploration-check',occurrence:'look',name:'Look',status:'scoped-pass',issues:[]};
 const report=buildCampaignCensus({...input,sceneProbes:[p,{...p,level:2,status:'blocked',issues:['bind:no-eligible-actor']}]});
 assert.deepEqual(report.counts,{total:6,automated:0,partial:1,manual:5});
 assert.equal(report.byKind['dialogue-check'].total,2);
 assert.ok(report.entries.find(e=>e.kind==='exploration-check').blockers.includes('bind:no-eligible-actor'));
 assert.ok(report.entries.find(e=>e.kind==='exploration-check').sceneScopeVerified);
 assert.equal(buildCampaignCensus({...input,sceneProbes:[{...p,name:'Wrong'}]}).counts.partial,0);
 assert.throws(()=>buildCampaignCensus({...input,sceneProbes:[p,p]}),/Duplicate scene probe/);
});

test('direct puzzle mechanisms and special exploration approaches remain separate from bypasses',()=>{
 const sessions=[{sessionNumber:1,nodes:{a:{type:'exploration',hotspots:[{id:'s',label:'Squeeze',squeeze:{}},{id:'u',label:'Utility',utilitySpell:{}}],optionalPuzzle:{id:'p',title:'Puzzle',bypassSkill:'society'}}}}];
 const input={sessions,parties:[],playerReport:{rows:[]},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const probe=(kind,occurrence,name)=>({session:1,level:1,nodeId:'a',kind,occurrence,name,status:'scoped-pass',issues:[]});
 const report=buildCampaignCensus({...input,sceneProbes:[probe('puzzle-mechanism','p','Puzzle'),probe('exploration-check','s','Squeeze'),probe('exploration-check','u','Utility')]});
 assert.deepEqual(report.counts,{total:4,automated:0,partial:3,manual:1});
 assert.equal(report.entries.find(e=>e.kind==='puzzle-bypass').status,'manual');
});
