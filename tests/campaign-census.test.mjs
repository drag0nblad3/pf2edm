import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';

test('census preserves exact owners, placements, ranks, conditional hazards and conservative evidence',()=>{
 const enemy={id:'wolf1',name:'Wolf',compendiumId:'npc:wolf',abilities:[{name:'Howl',type:'manual'}],weapons:[{name:'Jaws'}]};
 const encounter={id:'fight',enemies:[enemy,{...enemy,id:'wolf2'}],terrainTiles:[{terrain:'hazard',x:1,y:2}],terrainModifications:[{flag:'flood',tiles:[{terrain:'hazard',hazardKind:'environmental',x:2,y:2}]}]};
 const sessions=[{sessionNumber:1,nodes:{fight:{type:'combat',encounter}}}];
 const characters=[{id:'pc1',name:'Hero',level:2,feats:[{name:'Feat',id:'feats:good'},{name:'Feat',publishedFeatSourceId:'feats:wrong'}],specials:['Feat','Feature'],spellcasters:[{spells:[{name:'Spell',rank:1,publishedSpellSourceId:'spells:good'}]}],equipment:['Potion (×2)','Kit'],consumables:[{name:'Potion',equipmentSourceId:'equipment:potion'}]}];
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
 // Without the published description the encoding cannot be shown complete.
 const unseen=diagnosed.entries.find(e=>e.sourceId==='feats:good');
 assert.equal(unseen.status,'partial');
 assert.deepEqual(unseen.blockers,['text-coverage:source-unavailable']);
 const feat=(description,rules)=>({id:'feats:good',pack:'feats',name:'Feat',parentId:null,publication:{license:'ORC'},system:{description:{value:description},rules}});
 const bonus=[{key:'FlatModifier',selector:'will',type:'circumstance',value:1,predicate:['fear']}];
 const covered=buildCampaignCensus({...inputs,archiveSources:[feat('<p>Stay calm.</p><p>You gain a +1 circumstance bonus to Will saves against fear.</p>',bonus)],parties:diagnosed.parties??[{...inputs.parties[0],admission:{pc1:[{status:'admitted',sourceId:'feats:good',blockers:[]},{status:'blocked',sourceId:'feats:wrong',blockers:[{key:'GrantItem',code:'unsupported-element'}]}]}}]});
 const good=covered.entries.find(e=>e.sourceId==='feats:good');
 assert.equal(good.status,'automated');
 assert.deepEqual(good.blockers,[]);
 assert.equal(covered.counts.automated,1);
 const gap=buildCampaignCensus({...inputs,archiveSources:[feat('<p>You gain a +1 circumstance bonus to Will saves against fear. When you become frightened, reduce its value by 1.</p>',bonus)],parties:[{...inputs.parties[0],admission:{pc1:[{status:'admitted',sourceId:'feats:good',blockers:[]}]}}]}).entries.find(e=>e.sourceId==='feats:good');
 assert.equal(gap.status,'partial');
 assert.deepEqual(gap.blockers,['text-coverage:uncovered']);
 assert.deepEqual(gap.textGaps,['When you become frightened, reduce its value by 1.']);
 assert.equal(diagnosed.counts.total,report.counts.total);
 assert.deepEqual(buildCampaignCensus(inputs),report);
 assert.throws(()=>buildCampaignCensus({...inputs,enemyAudit:{...enemyAudit,placements:[]}}),/missing placement/);
});

test('archive identity leads and grouped blockers never promote a campaign occurrence',()=>{
 const source=(id,name,pack,type,extra={})=>({id,name,pack,type,parentId:null,publication:{title:'Player Core',license:'ORC'},system:{},...extra});
 const sources=[
  source('spells:one','Arc','spells','spell',{system:{level:{value:1},traits:{value:['cantrip'],traditions:['arcane']}}}),
  source('spells:wrong','Arc','spells','spell',{system:{level:{value:1},traits:{value:['cantrip'],traditions:['divine']}}}),
  source('equipment:kit1','Kit','equipment','equipment'),
  source('equipment:kit2','Kit','equipment','equipment'),
  source('equipment:blade','Blade','equipment','weapon'),
  source('equipment:bad','Blade','equipment','weapon',{publication:{title:'Closed',license:'closed'}}),
 ];
 const pc={id:'p',name:'Hero',level:2,feats:[{name:'Feat',publishedFeatSourceId:'feats:blocked'}],
  spellcasters:[{spells:[{name:'Arc',rank:0,isCantrip:true,tradition:'arcane'},{name:'Arc',rank:0,isCantrip:true,tradition:'primal'}]}],
  equipment:['Kit','Blade'],weapons:[{name:'Blade',damageDie:6}]};
 const admission={p:[{sourceId:'feats:blocked',status:'blocked',blockers:[{key:'ChoiceSet',code:'unsupported-element'},{key:'GrantItem',code:'unsupported-element'}]}]};
 const sessions=[1,2].map(sessionNumber=>({sessionNumber,nodes:{}}));
 const inputs={sessions,parties:sessions.map(s=>({session:s.sessionNumber,level:2,characters:[pc],admission})),
  playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources:sources};
 const report=buildCampaignCensus(inputs);
 assert.equal(report.counts.automated,0);
 assert.equal(report.counts.partial,0);
 assert.deepEqual(report.sourceReviewByKind.spell,{exact:0,'unique-candidate':2,ambiguous:0,unmatched:2,'not-searched':0});
 assert.deepEqual(report.sourceReviewByKind.item,{exact:0,'unique-candidate':2,ambiguous:2,unmatched:0,'not-searched':0});
 assert.equal(report.entries.find(e=>e.sourceReview?.status==='unique-candidate').sourceId,null);
 assert.deepEqual(report.registryRootWorklist[0].sessions,[1,2]);
 assert.equal(report.registryRootWorklist[0].occurrences,2);
 assert.ok(report.registryRootWorklist[0].blockers.every(b=>b.occurrences===2&&b.soleOccurrences===0));
 assert.equal(report.sourceReviewWorklist.find(e=>e.kind==='item'&&e.name==='Kit').occurrences,2);
 assert.equal(report.counts.manual,buildCampaignCensus({...inputs,archiveSources:[]}).counts.manual);
});

test('linked shield uses existing census occurrence and stays manual',()=>{
 const pc={id:'p',name:'Hero',level:2,feats:[],spellcasters:[],equipment:['Steel Shield'],weapons:[],consumables:[],
  shield:{name:'Steel Shield',equipmentSourceId:'equipment:shield',acBonus:2,hardness:5,maxHp:20,currentHp:20}};
 const inputs={sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:2,characters:[pc]}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const report=buildCampaignCensus(inputs);
 assert.equal(report.counts.total,1);
 assert.equal(report.entries[0].occurrence,'label:0');
 assert.equal(report.entries[0].sourceId,'equipment:shield');
 assert.equal(report.entries[0].status,'manual');
 assert.equal(report.sourceReviewByKind.item.exact,1);
 const unlabeled=buildCampaignCensus({...inputs,parties:[{session:1,level:2,characters:[{...pc,equipment:[]}]}]});
 assert.equal(unlabeled.entries[0].occurrence,'shield');
 assert.equal(unlabeled.entries[0].sourceId,'equipment:shield');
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
 assert.equal(census.registryRootWorklist[0].sourceId,other.id);
 assert.equal(census.entries.filter(e=>e.name==='Deny Advantage').length,1);
});

test('placed enemy Strikes follow static native capability when supplied',()=>{
 const enemy={id:'e1',name:'Thug',compendiumId:'npc:thug',abilities:[],weapons:[{name:'Club'},{name:'Barbed Net'}]};
 const encounter={id:'fight',enemies:[enemy],terrainTiles:[]};
 const sessions=[{sessionNumber:1,nodes:{fight:{type:'combat',encounter}}}];
 const enemyAudit={roots:[{id:'root',requirements:[]}],placements:[{placement:JSON.stringify([1,'fight','e1']),rootId:'root'}],findings:[]};
 const inputs={sessions,parties:[],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit,revision:'rev'};
 const legacy=buildCampaignCensus(inputs);
 assert.ok(legacy.entries.filter(e=>e.occurrence.startsWith('strike:')).every(e=>e.status==='manual'&&e.blockers.includes('strike-campaign-route-verification-required')));
 const enemyStrikes=[{session:1,nodeId:'fight',enemyId:'e1',index:0,issues:[]},{session:1,nodeId:'fight',enemyId:'e1',index:1,issues:['On-hit effect not migrated']}];
 const census=buildCampaignCensus({...inputs,enemyStrikes});
 const club=census.entries.find(e=>e.occurrence==='strike:0'),net=census.entries.find(e=>e.occurrence==='strike:1');
 assert.equal(club.status,'automated');
 assert.deepEqual(club.blockers,[]);
 assert.equal(net.status,'manual');
 assert.deepEqual(net.blockers,['strike:on-hit-effect-not-migrated']);
 assert.throws(()=>buildCampaignCensus({...inputs,enemyStrikes:enemyStrikes.slice(0,1)}),/Missing strike capability/);
});

test('whole enemies are greenlit by execution, not review flags',()=>{
 const enemy={id:'e1',name:'Thug',compendiumId:'npc:thug',abilities:[],weapons:[{id:'club',name:'Club'}]};
 const other={...enemy,id:'e2',name:'Brute'};
 const encounter={id:'fight',enemies:[enemy,other],terrainTiles:[]};
 const sessions=[{sessionNumber:1,nodes:{fight:{type:'combat',encounter}}}];
 const requirements=[{domain:'statblock',occurrence:'base',status:'review'},{domain:'ai',occurrence:'ai',status:'review'},{domain:'persistence',occurrence:'save',status:'review'},
  {domain:'strike',occurrence:'strike:0',name:'Club',status:'review',detail:{id:'club'}},{domain:'source-note',occurrence:'note:0',name:'Special abilities are reference-only; manual adjudication required.',status:'review'}];
 const enemyAudit={roots:[{id:'root',requirements}],placements:encounter.enemies.map(e=>({placement:JSON.stringify([1,'fight',e.id]),rootId:'root'})),findings:[]};
 const enemyStrikes=encounter.enemies.map(e=>({session:1,nodeId:'fight',enemyId:e.id,index:0,issues:[]}));
 const enemyTurns=[{session:1,nodeId:'fight',enemyId:'e1',statblock:[],ai:[],persistence:[]},{session:1,nodeId:'fight',enemyId:'e2',statblock:['Statblock ac differs from archive'],ai:['AI decision ability has no native route'],persistence:[]}];
 const inputs={sessions,parties:[],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit,revision:'rev',enemyStrikes};
 const census=buildCampaignCensus({...inputs,enemyTurns});
 const thug=census.entries.find(e=>e.kind==='enemy'&&e.ownerId==='e1'),brute=census.entries.find(e=>e.kind==='enemy'&&e.ownerId==='e2');
 assert.equal(thug.status,'automated');
 assert.deepEqual(thug.blockers,[]);
 assert.equal(brute.status,'manual');
 assert.deepEqual([...brute.blockers].sort(),['enemy-greenlight:ai:ai-decision-ability-has-no-native-route','enemy-greenlight:statblock:statblock-ac-differs-from-archive','whole-enemy-verification-required']);
 // Without execution evidence the review flags still block.
 assert.equal(buildCampaignCensus(inputs).entries.find(e=>e.kind==='enemy'&&e.ownerId==='e1').status,'manual');
 assert.throws(()=>buildCampaignCensus({...inputs,enemyTurns:enemyTurns.slice(0,1)}),/Missing enemy turn greenlight/);
});

test('enemy abilities link to the action item of their pinned Foundry creature',async()=>{
 const {foundryAction}=await import('../scripts/campaign-census.mjs');
 const root={id:'pack:dog',items:[{type:'action',sourceId:'a1',name:'Pack Attack',system:{rules:[{key:'FlatModifier'}],description:{value:'<p>extra damage</p>'}}},
  {type:'action',sourceId:'a2',name:'Grab',system:{description:{value:'<p>@UUID[Compendium.pf2e.conditionitems.Item.Grabbed]</p>'}}},
  {type:'action',sourceId:'a3',name:'Reactive Strike',system:{description:{value:'<p>prose</p>'}}}]};
 assert.deepEqual(foundryAction(root,'Pack Attack'),{id:'pack:dog/a1',name:'Pack Attack',readable:'rules'});
 assert.equal(foundryAction(root,'Grab').readable,'inline-links');
 assert.equal(foundryAction(root,'Reactive Strike (Special)').readable,'prose');
 assert.equal(foundryAction(root,'Howl'),undefined);
});

test('census delta lists turned-on occurrences and flags any automated occurrence turned off',async()=>{
 const {censusDelta}=await import('../scripts/campaign-census-delta.mjs');
 const entry=(id,status,blockers=[])=>({id,kind:'ability',name:'Jaws',session:1,status,blockers});
 const report=(revision,entries)=>({revision,entries,counts:{total:entries.length,automated:entries.filter(e=>e.status==='automated').length,partial:0,manual:entries.filter(e=>e.status==='manual').length},byKind:{}});
 const base=report('base',[entry('a','manual',['x']),entry('b','automated')]);
 const on=censusDelta(base,report('head',[entry('a','automated'),entry('b','automated')]));
 assert.equal(on.turnedOn,1);assert.equal(on.turnedOff,0);
 assert.match(on.markdown,/Turned on \(1\)/);
 const off=censusDelta(base,report('head',[entry('a','manual',['x']),entry('b','manual',['strike:range'])]));
 assert.equal(off.turnedOff,1);
 assert.match(off.markdown,/Turned off \(1\).*\n\n- ability: Jaws \(session 1\) → manual: strike:range/);
});

test('text coverage holds partially encoded published sources at partial',async()=>{
 const {textCoverage}=await import('../scripts/owned-text-coverage.mjs');
 const {readSourcePacks}=await import('../scripts/audit-content-fidelity.mjs');
 const {readFileSync}=await import('node:fs');
 const dir=new URL('../data/pf2e-source/',import.meta.url).pathname;
 const rows=readSourcePacks(dir,JSON.parse(readFileSync(dir+'manifest.json','utf8')),['feats','class-features','ancestry-features']);
 const get=id=>rows.find(r=>r.id===id);
 // Fully encoded: Healing Hands (die size), Deny Advantage (off-guard), Surprise Attack.
 for(const id of ['feats:zYhcEX4JnrZ08HfV','class-features:PNpmVmD21zViDtGC','class-features:w6rMqmGzhUahdnA7'])
  assert.equal(textCoverage(get(id)).status,'covered',id);
 // Bravery encodes the fear degree but not the Frightened reduction; Clever
 // Improviser grants a feat but not untrained skill actions.
 assert.deepEqual(textCoverage(get('class-features:GJKJafDGuX4BeAeN')).uncovered,['In addition, anytime you gain the Frightened condition, reduce its value by 1.']);
 assert.equal(textCoverage(get('feats:KcbSxOPYC5CUqbZQ')).status,'uncovered');
 // Clause-level: one sentence carrying two mechanics; ally bonuses; the
 // conditional critical-failure step is not the encoded success step.
 for(const id of ['feats:X7s1EtZBb6m4w9u1','feats:aGpH394T1xr2ey88','feats:h11M3QrIHKLj2ezy'])assert.equal(textCoverage(get(id)).status,'uncovered',id);
 assert.deepEqual(textCoverage(get('feats:X7s1EtZBb6m4w9u1')).uncovered,['You only take half the normal damage from falling']);
 assert.equal(textCoverage(get('ancestry-features:gZvgt5n5OYO3av2V')).status,'covered');
 // HP and recovery are separately bound native vitality domains.
 const tough=get('feats:AmP0qu7c5dlBSath');
 assert.equal(textCoverage(tough).status,'covered');
 const vitality=(description,rules=tough.system.rules)=>textCoverage({...tough,system:{...tough.system,rules,description:{value:description}}});
 assert.deepEqual(vitality(tough.system.description.value,tough.system.rules.slice(0,1)).uncovered,['You reduce the DC of recovery checks by 1.']);
 assert.deepEqual(vitality(tough.system.description.value,tough.system.rules.slice(1)).uncovered,['Increase your maximum Hit Points by your level.']);
 assert.equal(vitality('<p>Increase your maximum Hit Points by your level plus 2.</p>').status,'uncovered');
 assert.equal(vitality('<p>You reduce the DC of recovery checks by 2.</p>').status,'uncovered');
 assert.equal(vitality('<p>Increase your maximum Hit Points by your level and you gain resistance 5 to fire.</p>').status,'uncovered');
 assert.equal(vitality('<p>You reduce the DC of recovery checks by 1.</p>',[ {...tough.system.rules[1],predicate:['unknown']} ]).status,'uncovered');
 assert.equal(textCoverage({system:{rules:[]}}).status,'source-unavailable');
});

test('spell occurrences follow native execution probes when supplied',()=>{
 const pc={id:'pc',name:'Caster',level:5,feats:[],spellcasters:[{spells:[{name:'Fear',rank:1,publishedSpellSourceId:'spells:fear'},{name:'Heal',rank:1,publishedSpellSourceId:'spells:heal'},{name:'Odd',rank:1,publishedSpellSourceId:'spells:odd'}]}]};
 const spellProbes={pc:[{name:'Fear',route:'direct-save',issues:[]},{name:'Heal',issues:['bind:no-native-route:healing']}]};
 const census=buildCampaignCensus({sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:5,characters:[pc],spellProbes}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'});
 const get=n=>census.entries.find(e=>e.name===n);
 assert.equal(get('Fear').status,'automated');assert.equal(get('Fear').spellRoute,'direct-save');
 assert.equal(get('Heal').status,'manual');assert.deepEqual(get('Heal').blockers,['bind:no-native-route:healing']);
 assert.deepEqual(get('Odd').blockers,['bind:not-castable']);
});

test('worklist ranks blockers by direct unlocks and marks claims',async()=>{
 const {buildWorklist,classifyBlocker}=await import('../scripts/worklist.mjs');
 assert.equal(classifyBlocker('bind:no-native-route:healing').slug,'spell-route-healing');
 assert.equal(classifyBlocker('registry:ChoiceSet:unsupported-element').slug,'handler-choiceset-unsupported-element');
 assert.equal(classifyBlocker('manual-ability').type,'enemy ability route');
 const e=(id,name,blockers,status='manual')=>({id,kind:'spell',name,session:1,sourceId:'spells:'+name,status,blockers});
 const census={revision:'rev',counts:{total:4,automated:1,partial:0,manual:3},entries:[
  e('1','Heal',['bind:no-native-route:healing']),e('2','Heal',['bind:no-native-route:healing']),
  e('3','Bless',['bind:no-native-route:condition-effect','integrability:needs-ruling']),e('4','Fear',[],'automated')]};
 const w=buildWorklist(census,{claims:[{ref:'#9',text:'[worker] spell-route-healing'}]});
 assert.deepEqual(w.items.map(i=>i.slug),['spell-route-healing','integrability-needs-ruling','spell-route-condition-effect']);
 assert.equal(w.items[0].soleOccurrences,2);assert.equal(w.items[0].claimedBy,'#9');
 assert.equal(w.items[1].claimedBy,null);
});

test('foundry shape follows linked effect items and inline roll macros',async()=>{
 const {effectIndex,foundryShape}=await import('../scripts/foundry-shape.mjs');
 const {readSourcePacks}=await import('../scripts/audit-content-fidelity.mjs');
 const {readFileSync}=await import('node:fs');
 const dir=new URL('../data/pf2e-source/',import.meta.url).pathname;
 const manifest=JSON.parse(readFileSync(dir+'manifest.json','utf8'));
 const index=effectIndex(dir,manifest);
 const feats=readSourcePacks(dir,manifest,['feats']);
 const get=n=>feats.find(r=>r.name===n);
 const ghost=foundryShape(get('Ghost Wrangler'),index);
 assert.equal(ghost.ownRules,0);
 assert.ok(ghost.linkedEffects.some(e=>e.name==='Effect: Ghost Wrangler'&&e.ruleKeys.length>0));
 assert.ok(foundryShape(get('Polished Distraction'),index).inline.includes('Check'));
});

test('party weapon probes require the exact owner, instance, archive source and successful execution',()=>{
 const weapon={id:'held',name:'Sword',damageDie:8,equipmentSourceId:'equipment:sword'};
 const pc={id:'p',name:'Hero',level:2,weapons:[weapon,{...weapon,id:'spare'}],equipment:['Sword'],feats:[],spellcasters:[],consumables:[{id:'potion',name:'Potion',equipmentSourceId:'equipment:potion'}]};
 const archiveSources=[{id:'equipment:sword',name:'Sword',pack:'equipment',type:'weapon',parentId:null,system:{rules:[]}},{id:'equipment:potion',name:'Potion',pack:'equipment',type:'consumable',parentId:null,system:{rules:[]}}];
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const run=(weaponProbes,overrides={})=>buildCampaignCensus({...base,...overrides,parties:[{session:1,level:2,characters:[pc],weaponProbes}]}).entries;
 const successful={weaponId:'held',sourceId:'equipment:sword',issues:[]};
 const rows=run({p:[successful,{weaponId:'spare',sourceId:'equipment:sword',issues:['probe:weapon-strike:not held']},{weaponId:'potion',sourceId:'equipment:potion',issues:[]}]});
 assert.equal(rows.find(e=>e.occurrence==='structured:0').status,'automated');
 assert.equal(rows.find(e=>e.occurrence==='structured:0').equipmentRoute,'weapon-strike');
 assert.deepEqual(rows.find(e=>e.occurrence==='structured:1').blockers,['probe:weapon-strike:not held']);
 assert.equal(rows.find(e=>e.occurrence==='structured:2').status,'manual');
 for(const probes of [undefined,{other:[successful]},{p:[{...successful,sourceId:'equipment:wrong'}]},{p:[successful,successful]}]){
  assert.ok(run(probes).every(e=>e.status==='manual'));
 }
 assert.ok(run({p:[successful]},{archiveSources:[]}).every(e=>e.status==='manual'));
 assert.ok(run({p:[successful]},{archiveSources:[{...archiveSources[0],system:{rules:[{key:'GrantItem'}]}}]}).every(e=>e.status==='manual'));
 assert.ok(run({p:[successful]},{archiveSources:[{...archiveSources[0],name:'Different Sword'}]}).every(e=>e.status==='manual'));
});

test('defense probes bind exact acquired reactions and shields without name-only promotion',()=>{
 const feat={name:'Shield Block',id:'feats:block'};
 const pc={id:'p',name:'Hero',level:2,feats:[feat,{...feat,id:'feats:other'}],equipment:['Steel Shield'],weapons:[],spellcasters:[],
  shield:{name:'Steel Shield',equipmentSourceId:'equipment:shield',acBonus:2,hardness:5,maxHp:20,currentHp:20}};
 const archiveSources=[{id:'feats:block',name:'Shield Block',type:'feat',pack:'feats',system:{rules:[]}},
  {id:'feats:other',name:'Shield Block',type:'feat',pack:'feats',system:{rules:[]}},
  {id:'equipment:shield',name:'Steel Shield',type:'shield',pack:'equipment',system:{rules:[]}}];
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const reaction={sourceId:'feats:block',route:'reaction:shield-block',issues:[]};
 const shield={sourceId:'equipment:shield',issues:[]};
 const run=(defenseProbes,overrides={},character=pc)=>buildCampaignCensus({...base,...overrides,parties:[{session:1,level:2,characters:[character],defenseProbes}]}).entries;
 const rows=run({p:{reactions:[reaction],shield}});
 assert.equal(rows.find(e=>e.sourceId==='feats:block').status,'automated');
 assert.equal(rows.find(e=>e.sourceId==='feats:block').actionRoute,'reaction:shield-block');
 assert.equal(rows.find(e=>e.sourceId==='feats:other').status,'manual');
 assert.equal(rows.find(e=>e.kind==='item').status,'automated');
 assert.equal(rows.find(e=>e.kind==='item').equipmentRoute,'shield-defense');
 assert.equal(run({p:{reactions:[reaction],shield}}, {}, {...pc,equipment:[]}).find(e=>e.kind==='item').occurrence,'shield');
 assert.ok(run({other:{reactions:[reaction],shield}}).every(e=>e.status==='manual'));
 assert.ok(run({p:{reactions:[reaction,reaction],shield:{...shield,sourceId:'equipment:other'}}}).every(e=>e.status==='manual'));
 assert.ok(run({p:{reactions:[{...reaction,issues:['reaction-debit-failed']}],shield:{...shield,issues:['hardness-failed']}}}).every(e=>e.status==='manual'));
 assert.ok(run({p:{reactions:[reaction],shield}},{archiveSources:[]}).every(e=>e.status==='manual'));
 const additional=run({p:{reactions:[reaction],shield}},{archiveSources:archiveSources.map(s=>({...s,system:{rules:[{key:'GrantItem'}]}}))});
 assert.ok(additional.every(e=>e.status==='manual'));
});

test('owned sequential activity evidence is isolated by source and cannot bypass extra rules',()=>{
 const pc={id:'p',name:'Hero',level:2,feats:[{id:'feats:charge',name:'Sudden Charge'},{id:'feats:other',name:'Sudden Charge'}]};
 const archiveSources=pc.feats.map(f=>({...f,pack:'feats',type:'feat',system:{rules:[]}}));
 const action={sourceId:'feats:charge',route:'activity:sudden-charge',issues:[]};
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const run=(actions,overrides={})=>buildCampaignCensus({...base,...overrides,parties:[{session:1,level:2,characters:[pc],defenseProbes:{p:{actions}}}]}).entries;
 const rows=run([action]);
 assert.equal(rows.find(e=>e.sourceId==='feats:charge').status,'automated');
 assert.equal(rows.find(e=>e.sourceId==='feats:other').status,'manual');
 assert.equal(rows.find(e=>e.sourceId==='feats:charge').actionRoute,'activity:sudden-charge');
 assert.ok(run([{...action,issues:['probe:sudden-charge-flourish-reuse']}]).every(e=>e.status==='manual'));
 assert.ok(run([action,action]).every(e=>e.status==='manual'));
 assert.ok(run([action],{archiveSources:archiveSources.map(s=>({...s,system:{rules:[{key:'GrantItem'}]}}))}).every(e=>e.status==='manual'));
});
