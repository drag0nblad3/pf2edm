import {test} from 'node:test';
import assert from 'node:assert/strict';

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
