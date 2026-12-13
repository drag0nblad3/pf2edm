import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize,render} from '../scripts/playability-dashboard.mjs';
const census={revision:'abcdef0123456789',archiveRevision:'archive',playerEvidenceRevision:'player',counts:{total:5,automated:2,partial:1,manual:2},entries:[
 {kind:'spell',status:'automated',session:1,level:1,className:'Wizard',rank:0,spellTradition:'arcane'},
 {kind:'enemy',status:'automated',session:1,creatureLevel:-1},
 {kind:'ability',status:'partial',session:1,creatureLevel:-1},
 {kind:'feat',status:'manual',session:1,level:1,className:'Wizard',suitability:{status:'DNI'}},
 {kind:'item',status:'manual',session:1,level:1,className:'Wizard'}
]};
const player={archiveRevision:'archive',sourceCommit:'player',scope:'fixture',rows:[
 {kind:'spell',category:'ranked',level:1,groups:['arcane','primal'],status:'engine'},
 {kind:'feat',category:'class',level:1,groups:['wizard'],status:'unverified'},
 {kind:'archive',category:'class-features',archiveSource:{id:'excluded'},status:'manual'}
]};
const dni={archiveRevision:'archive',entries:[{id:'excluded',status:'DNI'}]};
test('snapshot separates DNI, actual dispositions, dimensions and overlapping groups',()=>{
 const s=summarize(census,player,dni,'2026-12-10');
 assert.deepEqual(s.campaign.total,{total:5,automated:2,partial:1,manual:1,dni:1});
 assert.equal(s.campaign.byCreatureLevel['-1'].automated,1);
 assert.equal(s.campaign.byClass.Wizard.total,3);
 assert.equal(s.campaign.bySpellRank['0'].automated,1);
 assert.equal(s.campaign.bySpellTradition.arcane.automated,1);
 assert.equal(s.catalog.total.total,2);
 assert.equal(s.catalog.bySpellTradition.primal.engine,1);
 assert.equal(s.catalog.archiveByKind['class-features'].dni,1);
 assert.match(render([s]),/50\.0%/);
 assert.throws(()=>summarize(census,{...player,sourceCommit:'wrong'},dni,'2026-12-10'),/revision mismatch/);
});
test('unknown dimensions remain explicit and HTML escapes labels',()=>{
 const c={...census,entries:census.entries.map(r=>r.kind==='spell'?{...r,className:'<script>alert(1)</script>',spellTradition:null}:r)};
 const s=summarize(c,player,dni,'2026-12-10');
 assert.equal(s.campaign.bySpellTradition.Unknown.total,1);
 assert.match(render([s]),/&lt;script&gt;/);
 assert.doesNotMatch(render([s]),/<script>/);
});

test('campaign discovery appears separately from automation and historical snapshots remain readable',()=>{
 const totals={nonAutomated:2,integrated:1,codeLinked:0,catalogued:0,undiscovered:1,candidateOnly:0,missingIdentity:1,conflictingIdentity:0};
 const c={...census,implementation:{note:'Scoped discovery only',total:totals,byKind:{item:totals},bySession:{1:totals},worklist:[{firstSession:1,name:'<item>',occurrences:1,integrated:1,codeLinked:0,catalogued:0,undiscovered:0,sourceId:'equipment:a'}]}};
 const s=summarize(c,player,dni,'2026-12-12');assert.equal(s.campaign.total.automated,2);assert.equal(s.campaignImplementation.total.integrated,1);
 const html=render([s]);assert.match(html,/Campaign implementation discovery/);assert.match(html,/&lt;item&gt;/);
 assert.doesNotMatch(render([summarize(census,player,dni,'2026-12-12')]),/Campaign implementation discovery/);
});
