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

test('DNI ability exclusion needs no replacement and cannot block an otherwise complete enemy',()=>{
 const a={name:'Howl',type:'manual',actions:2,description:'Pinned howl.'};
 const enemy={id:'wolf',name:'Wolf',abilities:[a],compendiumId:'npc:wolf'};
 const sessions=[{sessionNumber:1,nodes:{fight:{type:'combat',encounter:{id:'fight',enemies:[enemy]}}}}];
 const requirement={domain:'ability',occurrence:'ability:0',name:a.name,status:'manual',detail:{...a}};
 const rule={domain:'archive-rule',occurrence:'archive:item:howl:rule:0',name:'Unknown',status:'review',detail:{itemId:'npc:wolf/item:howl'}};
 const input={sessions,parties:[],playerReport:{rows:[]},enemyAudit:{roots:[{id:'root',requirements:[requirement,rule]}],placements:[{placement:JSON.stringify([1,'fight','wolf']),rootId:'root'}],findings:[]},revision:'rev',enemyTurns:[{session:1,nodeId:'fight',enemyId:'wolf',statblock:[],ai:[],persistence:[]}],contentDni:{entries:[{id:'npc:wolf#howl',root:'npc:wolf',ability:'Howl',status:'DNI',reason:'Test'}]}};
 const census=buildCampaignCensus(input);
 assert.equal(census.entries.find(e=>e.kind==='enemy').status,'automated');
 assert.deepEqual(census.entries.find(e=>e.kind==='enemy').excludedDniAbilities,[{name:'Howl',id:'npc:wolf#howl'}]);
 assert.equal(census.dniOccurrences.length,1);
 assert.notEqual(census.dniOccurrences[0].status,'automated');
 assert.equal(census.probeCoverage.bySessionAndKind[1].ability['dni-excluded'],1);
 const ordinary=buildCampaignCensus({...input,contentDni:{entries:[]}});
 assert.notEqual(ordinary.entries.find(e=>e.kind==='enemy').status,'automated');
});

test('decorated Mitflit innate spell DNI follows exact owner and requires no replacement',()=>{
 const a={name:'Speak with Animals (Arthropods Only, At Will)',type:'manual',actions:'free',description:'Published spell reference.'};
 const root='pathfinder-monster-core:kkAllKGsVCZVGFpf';
 const enemy={id:'mitflit',name:'Mitflit',abilities:[a],compendiumId:root};
 const sessions=[{sessionNumber:2,nodes:{fight:{type:'combat',encounter:{id:'fight',enemies:[enemy]}}}}];
 const input={sessions,parties:[],playerReport:{rows:[]},enemyAudit:{roots:[{id:'root',requirements:[{domain:'spell',occurrence:'ability:0',name:a.name,status:'manual',detail:{...a}}]}],placements:[{placement:JSON.stringify([2,'fight','mitflit']),rootId:'root'}],findings:[]},revision:'rev',enemyTurns:[{session:2,nodeId:'fight',enemyId:'mitflit',statblock:[],ai:[],persistence:[]}],contentDni:{entries:[{id:'spells:BBvV7qoXGdw09q1C',status:'DNI',reason:'Test'}]}};
 const census=buildCampaignCensus(input);
 assert.equal(census.dniOccurrences[0].sourceId,'spells:BBvV7qoXGdw09q1C');
 assert.equal(census.entries.find(e=>e.kind==='enemy').status,'automated');
});

test('whole-enemy archive inventory and innate casting require exact disposition and executed stock',()=>{
 const root='npc:fixture', item=id=>root+'/item:'+id, cast={prepared:{value:'innate'},slots:{},rules:[]};
 const ability={name:'Ward',type:'spell',actions:2,description:'Pinned ward.'};
 const enemy={id:'caster',name:'Caster',abilities:[ability],compendiumId:root};
 const requirements=[
  {domain:'spell',occurrence:'ability:0',name:ability.name,status:'manual',detail:{...ability,sourceOccurrence:{location:'casting'}}},
  {domain:'archive-casting',occurrence:'archive:item:casting',name:'Innate',status:'review',detail:{itemId:item('casting'),system:cast}},
  {domain:'archive-inventory',occurrence:'archive:item:dose',name:'Dose',status:'review',detail:{itemId:item('dose'),type:'consumable',quantity:1}},
  {domain:'archive-inventory',occurrence:'archive:item:whistle',name:'Whistle',status:'review',detail:{itemId:item('whistle'),type:'equipment',quantity:1}},
 ];
 const archive=new Map([[root,{id:root,items:[{id:item('ward'),name:'Ward',type:'spell',system:{location:{value:'casting'}}}]}]]);
 const turn={session:1,nodeId:'fight',enemyId:enemy.id,statblock:[],ai:[],persistence:[],publishedEvidence:[{domain:'consumable-stock',itemId:'dose',quantity:1}]};
 const input={sessions:[{sessionNumber:1,nodes:{fight:{type:'combat',encounter:{id:'fight',enemies:[enemy]}}}}],parties:[],playerReport:{rows:[]},enemyAudit:{roots:[{id:'root',requirements}],placements:[{placement:JSON.stringify([1,'fight',enemy.id]),rootId:'root'}],findings:[]},revision:'rev',enemyArchive:archive,enemyTurns:[turn],enemyAbilities:[{session:1,nodeId:'fight',enemyId:enemy.id,index:0,issues:[]}],contentDni:{entries:[{id:root+'#whistle',name:'Whistle',status:'DNI',reason:'campaign-irrelevant'}]}};
 const row=(data)=>buildCampaignCensus(data).entries.find(e=>e.kind==='enemy');
 assert.equal(row(input).status,'automated');
 assert.deepEqual(row(input).excludedDniInventory,[{name:'Whistle',id:root+'#whistle'}]);
 assert.notEqual(row({...input,enemyAbilities:[]}).status,'automated');
 assert.notEqual(row({...input,enemyTurns:[{...turn,publishedEvidence:[{domain:'consumable-stock',itemId:'dose',quantity:2}]}]}).status,'automated');
 assert.notEqual(row({...input,contentDni:{entries:[{id:'npc:other#whistle',name:'Whistle',status:'DNI',reason:'campaign-irrelevant'}]}}).status,'automated');
 const pooled=requirements.map(r=>r.domain==='archive-casting'?{...r,detail:{...r.detail,system:{...cast,slots:{slot1:{max:1}}}}}:r);
 assert.notEqual(row({...input,enemyAudit:{...input.enemyAudit,roots:[{id:'root',requirements:pooled}]}}).status,'automated');
});
