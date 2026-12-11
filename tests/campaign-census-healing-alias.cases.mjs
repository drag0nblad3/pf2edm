import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';

test('census recognizes mechanically matching healing dose aliases without promoting partial activation',()=>{
 const sourceId='equipment:healing-test';
 const item={id:'dose',name:'Minor Healing Potion',category:'potion',healFormula:'1d8',quantity:2,usedThisSession:0,equipmentSourceId:sourceId};
 const pc={id:'p',name:'Hero',level:2,feats:[],spellcasters:[],equipment:[item.name],weapons:[],consumables:[item]};
 const source={id:sourceId,pack:'equipment',type:'consumable',name:'Healing Potion (Minor)',parentId:null,publication:{license:'ORC'},system:{category:'potion',damage:{kind:'healing',formula:'1d8'},uses:{max:1}}};
 const inputs={sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:2,characters:[pc],defenseProbes:{p:{consumables:[{itemId:'dose',sourceId,route:'native-healing-consumable',activationVerified:true,issues:['bind:published-consumable-activation-not-bound']}]}}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources:[source]};
 const report=buildCampaignCensus(inputs);
 assert.equal(report.entries.length,1);
 assert.equal(report.entries[0].status,'partial');
 assert.equal(report.entries[0].activationVerified,true);
 assert.ok(!report.entries[0].blockers.includes('bind:consumable-source-not-exact'));
 const bound=buildCampaignCensus({...inputs,parties:[{...inputs.parties[0],defenseProbes:{p:{consumables:[{...inputs.parties[0].defenseProbes.p.consumables[0],issues:[]}]}}}]});
 assert.equal(bound.entries[0].status,'automated');
 assert.deepEqual(bound.entries[0].blockers,[]);
 const unverified=buildCampaignCensus({...inputs,parties:[{...inputs.parties[0],defenseProbes:{p:{consumables:[{...inputs.parties[0].defenseProbes.p.consumables[0],issues:[],activationVerified:false}]}}}]});
 assert.equal(unverified.entries[0].status,'manual');
 const wrong=buildCampaignCensus({...inputs,parties:[{...inputs.parties[0],characters:[{...pc,consumables:[{...item,healFormula:'1d10'}]}]}]});
 assert.equal(wrong.entries[0].status,'manual');
 assert.ok(wrong.entries[0].blockers.includes('bind:consumable-source-not-exact'));
});

test('item spell activation evidence credits only the exact worn label',()=>{
 const sourceId='equipment:wayfinder-test';
 const pc={id:'p',name:'Hero',level:2,feats:[],spellcasters:[],equipment:['Wayfinder'],equipmentSourceIds:{Wayfinder:sourceId},weapons:[],consumables:[]};
 const source={id:sourceId,pack:'equipment',type:'equipment',name:'Wayfinder',parentId:null,publication:{license:'ORC'},system:{rules:[],description:{value:'Activate—Light'}}};
 const base={sessions:[{sessionNumber:1,nodes:{}}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',archiveSources:[source]};
 const run=activations=>buildCampaignCensus({...base,parties:[{session:1,level:2,characters:[pc],defenseProbes:{p:{activations}}}]}).entries.find(e=>e.name==='Wayfinder');
 const ok=run([{sourceId,name:'Wayfinder',verified:true,issues:[]}]);
 assert.equal(ok.status,'automated');assert.equal(ok.equipmentRoute,'item-spell-activation');
 assert.equal(run([{sourceId,name:'Wayfinder',verified:false,issues:['probe:x']}]).status,'manual');
 assert.equal(run([{sourceId,name:'Other',verified:true,issues:[]}]).status,'manual');
 assert.equal(run([{sourceId,name:'Wayfinder',verified:true,issues:[]},{sourceId,name:'Wayfinder',verified:true,issues:[]}]).status,'manual');
});
