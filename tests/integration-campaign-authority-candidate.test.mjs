// Independent multi-owner campaign journal lifecycle against exact PR #145.
import assert from 'node:assert/strict';
import {createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {buildReviewedPilotCharacter} from '../src/lib/rules/integration/reviewedPilotCharacter';
import {recordGeneralCreation,validCampaignGeneralAcquisitions,campaignInitiativeAuthority} from '../src/lib/rules/integration/campaignGeneralAcquisitions';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
const ini='feats:2kwXTUjYYhoAGySr',shield='feats:jM72TjJ965jocBV8';
const clone=x=>JSON.parse(JSON.stringify(x));
const draft={...createRecommendedDraft('Wizard',3),ancestryName:'Human',heritageName:'Versatile Human',selectedFeats:[],freeArchetypeFeats:[]};
const make=(name,picks)=>{const r=buildReviewedPilotCharacter({...draft,name,reviewedGeneralChoices:picks});assert.ok(r.ok,JSON.stringify(r));return r};
const a=make('D both',[{slotLabel:'Versatile Human',documentId:shield},{slotLabel:'General Feat 3',documentId:ini}]);
const b=make('D initiative',[{slotLabel:'General Feat 3',documentId:ini}]);
const c=make('D shield',[{slotLabel:'General Feat 3',documentId:shield}]);
const d=make('D unreviewed',[]);
const party=[a.sheet,b.sheet,c.sheet,d.sheet];
assert.equal(new Set(party.map(p=>p.id)).size,4);
let campaign={id:'d-campaign',roster:party};
for(const created of [a,b,c,d])campaign={...campaign,reviewedGeneralAcquisitions:recordGeneralCreation(campaign,created.sheet,created.approvals)};
assert.equal(campaign.reviewedGeneralAcquisitions.length,3);
assert.equal(campaign.reviewedGeneralAcquisitions.find(r=>r.characterId===a.sheet.id).approvals.length,2);
const loaded=clone(campaign),[ra,rb,rc]=loaded.reviewedGeneralAcquisitions;
const ids=auth=>auth.map(x=>x.characterId).sort();
const expected=[a.sheet.id,b.sheet.id].sort();
assert.deepEqual(ids(campaignInitiativeAuthority(loaded,loaded.roster)),expected);
let accepted=0,rejected=0,settlements=0;
const check=(camp,party,want)=>{assert.deepEqual(ids(campaignInitiativeAuthority(camp,party)),[...want].sort());};
for(const p of [[],[a.sheet],[b.sheet],[c.sheet],[d.sheet],[a.sheet,b.sheet],[b.sheet,c.sheet],[...party].reverse()]){
 check(loaded,p,p.filter(x=>expected.includes(x.id)).map(x=>x.id));accepted++;
}
// Duplicate one owner must not authorize that owner or erase unrelated valid records.
check({...loaded,reviewedGeneralAcquisitions:[ra,rb,rc,clone(ra)]},party,[b.sheet.id]);rejected++;
for(const field of ['ownerId','documentId','revision','fingerprint','selectionKey','acquisitionId']){
 const bad={...ra,approvals:ra.approvals.map((x,i)=>i===0?{...x,[field]:'invalid'}:x)};
 const corrupted={...loaded,reviewedGeneralAcquisitions:[bad,rb,rc]};
 check(corrupted,party,[b.sheet.id]);rejected++;
 assert.deepEqual(validCampaignGeneralAcquisitions(corrupted).map(r=>r.characterId).sort(),[b.sheet.id,c.sheet.id].sort());
}
// A separately authorized Shield Block is deliberately not an initiative authority.
assert.deepEqual(campaignInitiativeAuthority(loaded,[c.sheet]),[]);
for(const changed of [
 {...a.sheet,level:2},
 {...a.sheet,heritage:'Skilled Human'},
 {...a.sheet,source:'pathbuilder'},
 {...a.sheet,generalFeatSourceChoices:a.sheet.generalFeatSourceChoices.slice(1)},
 {...a.sheet,feats:a.sheet.feats.filter(f=>f.sourceLink?.documentId!==shield)},
 {...a.sheet,feats:a.sheet.feats.map(f=>f.sourceLink?.documentId===shield?{...f,slot:'General Feat 3'}:f)}
]){
 const altered=party.map(p=>p.id===changed.id?changed:p);
 check(loaded,altered,[b.sheet.id]);rejected++;
 check({...loaded,roster:altered},party,[b.sheet.id]);rejected++;
}
const removed={...loaded,roster:loaded.roster.filter(p=>p.id!==a.sheet.id)};
const pruned={...removed,reviewedGeneralAcquisitions:validCampaignGeneralAcquisitions(removed)};
check({...pruned,roster:party},party,[b.sheet.id]);rejected++;
check({...loaded,id:'d-other'},party,[]);rejected++;
const encounter={id:'d-campaign-authority',title:'Pilot',subtitle:'Fixture',description:'Independent review',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1},{x:3,y:1},{x:4,y:1}],ambientLight:'bright',enemies:[]};
const old=Math.random;try{
 Math.random=()=>0.45;
 for(const activity of ['Scout','Avoid Notice'])for(const camp of [loaded,{...loaded,reviewedGeneralAcquisitions:[ra,rb,rc,clone(ra)]},pruned]){
  const p=clone(party).map(x=>({...x,explorationActivity:activity}));
  const auth=campaignInitiativeAuthority(camp,p),native=initializeEncounterWithExploration(p,encounter,[]);
  const result=initializeEncounterWithExploration(p,encounter,[],'none',auth);
  assert.deepEqual(result.combatants.map(x=>[x.id,x.initiative]),native.combatants.map(x=>[x.id,x.initiative]));
  for(const row of result.initiativeSettlements){
   assert.equal(row.selection.provider,auth.some(x=>x.characterId===row.characterId)?'reviewed-compiled':'native');
   settlements++;
  }
 }
}finally{Math.random=old}
console.log(JSON.stringify({scope:'candidate journal multi-owner isolation and explicit native encounter settlement; not browser, cryptographic integrity or production merge',accepted,rejected,settlements}));
