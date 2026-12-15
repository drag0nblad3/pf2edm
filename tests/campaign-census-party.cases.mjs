import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';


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

test('a class feature is credited through the class progression path that granted the probed reaction',()=>{
 const pc={id:'p',name:'Hero',level:2,feats:[{id:'fighter-shield-block',publishedFeatSourceId:'class-features:block',name:'Shield Block',category:'Feature'}],weapons:[],spellcasters:[]};
 const archiveSources=[{id:'class-features:block',name:'Shield Block',type:'feat',pack:'class-features',system:{rules:[{key:'GrantItem',uuid:'Compendium.pf2e.feats-srd.Item.Shield Block'}]}}];
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const reaction={sourceId:'feats:block',grantPath:['classes:fighter','class-features:block','feats:block'],route:'reaction:shield-block',issues:[]};
 const run=(reactions,sources=archiveSources)=>buildCampaignCensus({...base,archiveSources:sources,parties:[{session:1,level:2,characters:[pc],defenseProbes:{p:{reactions}}}]}).entries.find(e=>e.sourceId==='class-features:block');
 assert.equal(run([reaction]).status,'automated');
 assert.equal(run([{...reaction,grantPath:undefined}]).status,'manual');
 assert.equal(run([{...reaction,issues:['bind:failed']}]).status,'manual');
 // Rules other than the grant itself still block.
 assert.notEqual(run([reaction],[{...archiveSources[0],system:{rules:[{key:'GrantItem'},{key:'FlatModifier'}]}}]).status,'automated');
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

test('armor is automated only when the probe verified AC, Speed and check penalties; exact owner and source required',()=>{
 const pc={id:'p',name:'Hero',level:2,feats:[],equipment:['Chain Mail'],equipmentSourceIds:{'Chain Mail':'equipment:mail'}};
 const source={id:'equipment:mail',name:'Chain Mail',type:'armor',pack:'equipment',publication:{license:'ORC'},system:{rules:[]}};
 const probe={sourceId:source.id,name:source.name,itemId:'inv-mail',acVerified:true,issues:[]};
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources:[source]};
 const run=(defenseProbes)=>buildCampaignCensus({...base,parties:[{session:1,level:2,characters:[pc],defenseProbes}]}).entries[0];
 const row=run({p:{armor:[probe]}});
 assert.equal(row.status,'automated');assert.equal(row.equipmentRoute,'armor-ac');
 assert.equal(row.armorAcVerified,true);
 const pending=run({p:{armor:[{...probe,issues:['bind:armor-speed-skill-and-traits-verification-required']}]}});
 assert.equal(pending.status,'partial');
 assert.ok(pending.blockers.includes('bind:armor-speed-skill-and-traits-verification-required'));
 for(const defense of [{other:{armor:[probe]}},{p:{armor:[probe,probe]}},{p:{armor:[{...probe,sourceId:'equipment:other'}]}},{p:{armor:[{...probe,acVerified:false,issues:['probe:armor-removal:baseline unknown']}]}}])
  assert.equal(run(defense).status,'manual');
});

test('movement-only reaction proof remains partial; missing scopes cannot greenlight a source',()=>{
 const pc={id:'p',name:'Hero',level:2,feats:[{id:'feats:reactive',name:'Reactive Strike'}]};
 const archiveSources=[{id:'feats:reactive',name:'Reactive Strike',pack:'feats',type:'feat',system:{rules:[]}}];
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const probe={sourceId:'feats:reactive',route:'reaction:reactive-strike',verified:true,issues:['bind:reactive-strike-manipulate-and-ranged-triggers-unverified']};
 const run=actions=>buildCampaignCensus({...base,parties:[{session:1,level:2,characters:[pc],defenseProbes:{p:{actions}}}]}).entries[0];
 assert.equal(run([probe]).status,'partial');
 assert.equal(run([probe]).actionScopeVerified,true);
 assert.equal(run([{...probe,verified:false}]).status,'manual');
 assert.equal(run([probe,probe]).status,'manual');
 assert.equal(run([{...probe,sourceId:'feats:other'}]).status,'manual');
});

test('native consumable activation records scope but cannot certify a published scroll or bomb',()=>{
 const item={id:'scroll',name:'Scroll',equipmentSourceId:'equipment:scroll',quantity:1};
 const pc={id:'p',name:'Hero',level:2,feats:[],consumables:[item]};
 const archiveSources=[{id:item.equipmentSourceId,name:item.name,pack:'equipment',type:'consumable',system:{rules:[]}}];
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources};
 const probe={itemId:item.id,sourceId:item.equipmentSourceId,route:'native-authored-damage-item',activationVerified:true,issues:['bind:published-consumable-activation-not-bound']};
 const run=defenseProbes=>buildCampaignCensus({...base,parties:[{session:1,level:2,characters:[pc],defenseProbes}]}).entries[0];
 const row=run({p:{consumables:[probe]}});
 assert.equal(row.status,'partial');assert.equal(row.activationVerified,true);
 assert.ok(row.blockers.includes('bind:published-consumable-activation-not-fully-verified'));
 for(const defense of [{p:{consumables:[probe,probe]}},{other:{consumables:[probe]}},{p:{consumables:[{...probe,sourceId:'equipment:other'}]}},{p:{consumables:[{...probe,activationVerified:false,issues:['bind:no-native-route:consumable-healing']}]}}])
  assert.equal(run(defense).status,'manual');
});

test('ordinary Strike evidence remains partial when additional weapon modes are unverified',()=>{
 const weapon={id:'held',name:'Rapier',damageDie:6,equipmentSourceId:'equipment:rapier'};
 const pc={id:'p',name:'Hero',level:2,weapons:[weapon]};
 const source={id:weapon.equipmentSourceId,name:weapon.name,type:'weapon',pack:'equipment',system:{rules:[]}};
 const probe={weaponId:weapon.id,sourceId:source.id,strikeVerified:true,issues:['bind:additional-weapon-mode-verification-required']};
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const run=(probes,archiveSources=[source])=>buildCampaignCensus({...base,archiveSources,parties:[{session:1,level:2,characters:[pc],weaponProbes:{p:probes}}]}).entries[0];
 assert.equal(run([probe]).status,'partial');
 assert.equal(run([probe]).strikeVerified,true);
 assert.deepEqual(run([probe]).blockers,probe.issues);
 assert.equal(run([{...probe,strikeVerified:false}]).status,'manual');
 assert.equal(run([probe,probe]).status,'manual');
 assert.equal(run([probe],[]).status,'manual');
 assert.equal(run([probe],[{...source,name:'Different weapon'}]).status,'manual');
 assert.equal(run([{...probe,issues:[]}]).status,'automated');
 assert.equal(run([{...probe,issues:[]}],[{...source,system:{rules:[{key:'GrantItem'}]}}]).status,'partial');
});

test('standalone inventory and owned companion choices are inventoried without borrowing whole automation',()=>{
 const pc={id:'p',name:'Hero',level:2,equipment:['Rope'],weapons:[],feats:[],companions:[{id:'fam',name:'Owl',kind:'familiar',subtype:'Owl',dailyAbilities:['Tough','Flier']},{id:'horse',name:'Horse',kind:'animal_companion',stabled:true}]};
 const item={id:'extra',name:'Rope',equipmentSourceId:'equipment:rope',quantity:1,carryState:'stowed'};
 const inputs={sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:2,characters:[pc],standaloneInventory:{p:[item]},companionProjections:{p:[{id:'comb-comp-fam',masterCombatantId:'comb-pc-p',kind:'familiar'}]}}],playerReport:{rows:[]},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev'};
 const report=buildCampaignCensus(inputs);
 assert.equal(report.byKind.item.total,2);
 assert.equal(report.byKind.companion.total,2);
 assert.equal(report.byKind.companion.partial,1);
 assert.equal(report.byKind['familiar-ability'].manual,2);
 assert.equal(report.entries.find(e=>e.inventoryItemId==='extra').sourceId,'equipment:rope');
 assert.equal(report.entries.find(e=>e.companionId==='horse').projection,'stabled');
 assert.equal(report.counts.automated,0);
});
