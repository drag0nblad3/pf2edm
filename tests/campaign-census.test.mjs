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
 const spell=(id,name,sourceId,status)=>({id,kind:'spell',ownerId:'pc',session:1,name,sourceId,status,blockers:[]});
 const old=report('base',[spell('slot:0','Fear','spells:fear','automated'),spell('slot:1','Heal','spells:heal','manual')]);
 const changed=censusDelta(old,report('head',[spell('slot:0','Heal','spells:heal','manual'),spell('slot:1','Bless','spells:bless','manual')]));
 assert.equal(changed.turnedOff,0);assert.equal(changed.removedOwned,1);assert.equal(changed.addedOwned,1);
 assert.match(changed.markdown,/Player loadout changes/);
 const reordered=censusDelta(old,report('head',[spell('slot:0','Heal','spells:heal','manual'),spell('slot:1','Fear','spells:fear','automated')]));
 assert.equal(reordered.turnedOff,0);assert.equal(reordered.removedOwned,0);
 const regression=censusDelta(old,report('head',[spell('slot:0','Heal','spells:heal','manual'),spell('slot:1','Fear','spells:fear','manual')]));
 assert.equal(regression.turnedOff,1);
 const removed=censusDelta(base,report('head',[entry('a','manual')]));
 assert.equal(removed.turnedOff,0);assert.equal(removed.removedPlacement,1);
 assert.match(removed.markdown,/Campaign placement changes/);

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

import './campaign-census-execution.cases.mjs';

import './campaign-census-party.cases.mjs';

import './campaign-census-healing-alias.cases.mjs';

import './campaign-census-no-mechanics.cases.mjs';

import {campaignProbeCoverage,inventoryCampaignScenes} from '../scripts/campaign-census-probe-coverage.mjs';
test('opening diagnostics distinguish attempted probes, identity and DNI without promoting anything',()=>{
 const base={session:0,kind:'feat',name:'Same label',status:'manual',blockers:[]};
 const r=campaignProbeCoverage([{...base,id:'a',sourceId:'feats:a',actionProbe:['probe:failed']},{...base,id:'b',blockers:['missing-exact-source-identity']},{...base,id:'c',suitability:{status:'DNI'}}]);
 assert.deepEqual(r.bySessionAndKind[0].feat,{'probe-with-blockers':1,'identity-required':1,'replacement-required':1});
 assert.equal(r.worklist.length,2);
 const scenes=inventoryCampaignScenes([{sessionNumber:0,nodes:{intro:{type:'exploration',hazardPlacements:[{id:'h',name:'Trap',sourceId:'hazards:x',resolution:'manual'}],hotspots:[{id:'check',label:'Look',skill:'perception',dc:15}]}},alternateRoutes:[{fromNodeId:'intro',targetNodeId:'exit',requiresFlag:'skip'}]}]);
 assert.deepEqual(scenes.summary[0],{scene:1,'published-hazard':1,'exploration-check':1,'alternate-route':1});
 assert.ok(scenes.entries.every(e=>e.status==='not-execution-probed'));
});

import {campaignImplementationCrosswalk} from '../scripts/campaign-implementation-crosswalk.mjs';
test('implementation crosswalk separates exact scoped bindings, candidates, DNI and actual automation',()=>{
 const rows=[
  {id:'a',kind:'feat',name:'A',sourceId:'feats:a',session:1,status:'manual',blockers:['probe:missing']},
  {id:'b',kind:'feat',name:'A',sourceId:'feats:a',session:2,status:'partial',blockers:['text-coverage:uncovered']},
  {id:'c',kind:'feat',name:'Wrong',sourceId:'feats:a',session:1,status:'manual',blockers:['missing']},
  {id:'d',kind:'ability',name:'Breath',sourceId:null,foundryAction:{id:'npc:x/y'},session:1,status:'manual',blockers:['missing']},
  {id:'e',kind:'enemy',name:'X',sourceId:'npc:x',session:1,status:'manual',blockers:['missing']},
  {id:'f',kind:'item',name:'B',sourceId:'equipment:b',session:1,status:'automated',blockers:[]},
  {id:'g',kind:'feat',name:'DNI',sourceId:'feats:dni',session:1,status:'manual',blockers:['integrability:DNI']},
  {id:'h',kind:'spell',name:'C',sourceId:null,sourceReview:{status:'unique-candidate',candidates:[{id:'spells:c'}]},session:1,status:'manual',blockers:['missing']}
 ];
 const report={rows:[{name:'A',archiveSource:{id:'feats:a'}}],implementation:{bindings:[
  {sourceId:'feats:a',route:'check',stage:'integrated'},{sourceId:'feats:a',route:'check',stage:'catalogued'},
  {sourceId:'npc:x/item:y',route:'save',stage:'catalogued'},{sourceId:'npc:x',route:'catalog:mode:embedded:w',stage:'catalogued'},
  {sourceId:'spells:c',route:'spell',stage:'catalogued'}]}};
 const original=JSON.stringify(rows),cross=campaignImplementationCrosswalk(rows,report,{entries:[]});
 assert.equal(JSON.stringify(rows),original);assert.equal(cross.total.nonAutomated,6);assert.equal(cross.total.integrated,2);assert.equal(cross.total.undiscovered,4);assert.equal(cross.total.candidateOnly,2);assert.equal(cross.total.conflictingIdentity,1);assert.equal(cross.total.dni,1);assert.equal(cross.total.automatedWithoutBinding,1);
 assert.equal(cross.entries[0].routes.length,1);assert.equal(cross.entries[3].candidate.sourceId,'npc:x/item:y');assert.equal(cross.entries[4].stage,'undiscovered');
 assert.equal(cross.worklist.find(r=>r.sourceId==='feats:a').occurrences,2);
 assert.deepEqual(campaignImplementationCrosswalk(rows,report,{entries:[]}),cross);
 assert.equal(campaignImplementationCrosswalk(rows,{rows:[]}),undefined);
});
