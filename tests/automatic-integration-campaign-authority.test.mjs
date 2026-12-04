import assert from 'node:assert/strict';
import {createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {buildReviewedPilotCharacter} from '../src/lib/rules/integration/reviewedPilotCharacter';
import {recordGeneralCreation,validCampaignGeneralAcquisitions,campaignInitiativeAuthority} from '../src/lib/rules/integration/campaignGeneralAcquisitions';
import {initializeEncounterWithExploration} from '../src/lib/combatEngine';
import {applyClassSpellRules} from '../src/lib/spellcasting';
const id='feats:2kwXTUjYYhoAGySr';
const draft={...createRecommendedDraft('Fighter',3),selectedFeats:[],reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:id}]};
const built=buildReviewedPilotCharacter(draft);assert.equal(built.ok,true);
const sheet=applyClassSpellRules(built.sheet);
const base={id:'camp-pilot',roster:[sheet]};
assert.deepEqual(campaignInitiativeAuthority(base,[sheet]),[]);
const journal=recordGeneralCreation(base,sheet,built.approvals);assert.equal(journal.length,1);
const campaign={...base,reviewedGeneralAcquisitions:journal};
assert.equal(validCampaignGeneralAcquisitions(campaign).length,1);
const loaded=JSON.parse(JSON.stringify(campaign));
const party=loaded.roster;
const authority=campaignInitiativeAuthority(loaded,party);assert.equal(authority.length,1);
assert.equal(authority[0].characterId,sheet.id);
const encounter={id:'campaign-pilot',title:'Pilot',subtitle:'Fixture',description:'Fixture',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
const rng=Math.random;try{
 Math.random=()=>0.45;
 const compiled=initializeEncounterWithExploration(party,encounter,[],'none',authority);
 const native=initializeEncounterWithExploration(party,encounter,[]);
 assert.equal(compiled.initiativeSettlements[0].selection.provider,'reviewed-compiled');
 assert.equal(compiled.combatants[0].initiative,native.combatants[0].initiative);
}finally{Math.random=rng;}
const reject=(c,p=c.roster)=>assert.deepEqual(campaignInitiativeAuthority(c,p),[]);
reject({...loaded,id:'other-campaign'});
reject({...loaded,reviewedGeneralAcquisitions:[...journal,...journal]});
reject({...loaded,reviewedGeneralAcquisitions:[null]});
reject({...loaded,reviewedGeneralAcquisitions:[{...journal[0],approvals:[{...journal[0].approvals[0],fingerprint:'0'.repeat(64)}]}]});
for(const altered of [{...sheet,id:'other'},{...sheet,source:'pathbuilder'},{...sheet,level:2},{...sheet,className:'Wizard'},{...sheet,heritage:'Skilled Human'},{...sheet,generalFeatSourceChoices:[]},{...sheet,feats:sheet.feats.filter(f=>f.sourceLink?.documentId!==id)},{...sheet,feats:[...sheet.feats,{...sheet.feats.find(f=>f.sourceLink?.documentId===id)}]}]){
 reject({...loaded,roster:[altered]});assert.deepEqual(validCampaignGeneralAcquisitions({...loaded,roster:[altered]}),[]);
 reject(loaded,[altered]);
}
reject({...loaded,roster:[]},[]);
reject({...loaded,roster:[sheet,sheet]});
reject(loaded,[sheet,sheet]);
reject({...loaded,roster:[sheet,null]});
reject(loaded,[sheet,null]);
for(const malformed of [
 {...sheet,feats:[...sheet.feats,null]},
 {...sheet,feats:[...sheet.feats,{}]},
 {...sheet,generalFeatSourceChoices:[null]},
 {...sheet,generalFeatSourceChoices:[{}]},
]){
 reject({...loaded,roster:[malformed]});
 reject(loaded,[malformed]);
}
// A separate name-only character may use its native modifier, but it
// never inherits a reviewed acquisition merely by sharing a display name.
const second=buildReviewedPilotCharacter({...draft,reviewedGeneralChoices:[],selectedFeats:['Incredible Initiative']});
assert.equal(second.ok,true);
const other=second.sheet;assert.notEqual(other.id,sheet.id);
const two={...loaded,roster:[sheet,other]};
assert.deepEqual(campaignInitiativeAuthority(two,two.roster).map(a=>a.characterId),[sheet.id]);
try{
 Math.random=()=>0.45;
 const mixed=initializeEncounterWithExploration(two.roster,encounter,[],'none',campaignInitiativeAuthority(two,two.roster));
 assert.equal(mixed.initiativeSettlements.find(s=>s.characterId===sheet.id).selection.provider,'reviewed-compiled');
 assert.equal(mixed.initiativeSettlements.find(s=>s.characterId===other.id).selection.provider,'native');
}finally{Math.random=rng;}
const removed={...loaded,roster:[]};
const pruned={...removed,reviewedGeneralAcquisitions:validCampaignGeneralAcquisitions(removed)};
reject({...pruned,roster:[sheet]}); // removing and readding the old hint cannot resurrect authority
assert.deepEqual(recordGeneralCreation(base,sheet,[]),[]);
assert.deepEqual(recordGeneralCreation(base,sheet,[{...built.approvals[0],ownerId:'other'}]),[]);
assert.equal(campaignInitiativeAuthority({...loaded,roster:[{...sheet,currentHp:1}]},[{...sheet,currentHp:1}]).length,1);
console.log('Campaign journal: actual reviewed creation, independent save/load authority, native compiled settlement, rejection and removal lifecycle passed.');

const fleetId='feats:Ux73dmoF8KnavyUD';
const combined=buildReviewedPilotCharacter({...draft,ancestryName:'Human',heritageName:'Versatile Human',reviewedGeneralChoices:[{slotLabel:'Versatile Human',documentId:fleetId},...draft.reviewedGeneralChoices]});
assert.ok(combined.ok);assert.ok(combined.fleetShadow?.ok);assert.equal(combined.approvals.length,2);
const combinedBase={id:'combined',roster:[combined.sheet]};
const combinedJournal=recordGeneralCreation(combinedBase,combined.sheet,combined.approvals);
assert.equal(combinedJournal.length,1);assert.equal(combinedJournal[0].approvals.length,2);
const combinedLoaded=JSON.parse(JSON.stringify({...combinedBase,reviewedGeneralAcquisitions:combinedJournal}));
const combinedAuth=campaignInitiativeAuthority(combinedLoaded,combinedLoaded.roster);
assert.equal(combinedAuth.length,1);assert.equal(combinedAuth[0].approvals.length,2);
const combinedRoll=initializeEncounterWithExploration(combinedLoaded.roster,encounter,[],'none',combinedAuth);
assert.equal(combinedRoll.initiativeSettlements[0].selection.provider,'reviewed-compiled');
assert.equal(combinedRoll.combatants[0].speedFt,combined.sheet.speedFt);
const badFleet={...combined.sheet,feats:combined.sheet.feats.map(f=>f.sourceLink?.documentId===fleetId?{...f,actions:'reaction'}:f)};
reject({...combinedLoaded,roster:[badFleet]});
reject({...combinedLoaded,reviewedGeneralAcquisitions:[{...combinedJournal[0],approvals:combined.approvals.filter(a=>a.documentId!==fleetId)}]});
const fleetOnly=buildReviewedPilotCharacter({...draft,reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:fleetId}]});assert.ok(fleetOnly.ok);
const fleetBase={id:'fleet-only',roster:[fleetOnly.sheet]};
const fleetJournal=recordGeneralCreation(fleetBase,fleetOnly.sheet,fleetOnly.approvals);
assert.equal(fleetJournal.length,1);assert.equal(validCampaignGeneralAcquisitions({...fleetBase,reviewedGeneralAcquisitions:fleetJournal}).length,1);
assert.deepEqual(campaignInitiativeAuthority({...fleetBase,reviewedGeneralAcquisitions:fleetJournal},fleetBase.roster),[]);
console.log('Expanded exact registry: mixed Fleet/Initiative and Fleet-only campaign authority, native Speed and invalid metadata rejection passed.');
