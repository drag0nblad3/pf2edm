import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {STARSTONE_AREA_HAZARDS} from '../src/data/campaigns/starstone/areaHazardPlacements';
import {areaApproachChoices,planAreaApproach} from '../src/lib/campaigns/publishedAreaApproach';
import {explorationCheckpointIssue} from '../src/lib/campaigns/explorationAttempts';
import {newRestClock} from '../src/lib/restTracking';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
const campaign=createCampaignState(),template=campaign.roster[0];
for(const authored of STARSTONE_AREA_HAZARDS){
 const session=campaign.sessions.find(s=>s.nodes[authored.sceneId])!,node=session.nodes[authored.sceneId] as ExplorationScene;
 const party=['a','b','c'].map(id=>({...template,id,level:authored.placement.level,ancestry:'Human',heritage:'Versatile Human',currentHp:100,maxHp:100,tempHp:0,companions:[],persistentConditions:[],explorationActivity:'Search',speedFt:25,saves:{fortitude:0,reflex:0,will:0}} as CharacterSheet));
 const p={currentNodeId:node.id,partyIds:party.map(pc=>pc.id),partyHp:{a:100,b:100,c:100},partyConditions:{a:[],b:[],c:[]},partyFocus:{a:0,b:0,c:0},partyCasters:{},sessionFlags:[],simpleHazardStates:{},restClock:newRestClock(),hotspotResults:{},xpLedger:[]} as unknown as SavedSessionProgress;
 assert.ok(node.hazardPlacements?.some(h=>h.id===authored.placement.id));
 assert.equal(areaApproachChoices(node,p,party).length,6);
 const solo=planAreaApproach(session,p,party,{actorId:'a',formation:'scout'},'solo-'+authored.placement.id,{next:()=>0})!;
 assert.ok(solo);assert.ok(solo.partyHp.a<100);assert.equal(solo.partyHp.b,100);assert.equal(solo.partyHp.c,100);
 assert.equal(solo.xpLedger?.length,1);assert.equal(explorationCheckpointIssue(session,solo,party.map(pc=>pc.id)),undefined);
 const together=planAreaApproach(session,p,party,{actorId:'a',formation:'close'},'close-'+authored.placement.id,{next:()=>0})!;
 assert.ok(together);assert.ok(party.every(pc=>together.partyHp[pc.id]<100));
 assert.equal(together.simpleHazardReceipts?.[authored.placement.id].request.targetIds.length,3);
 const restored=JSON.parse(JSON.stringify(together)) as SavedSessionProgress;
 assert.equal(explorationCheckpointIssue(session,restored,party.map(pc=>pc.id)),undefined);
 assert.equal(areaApproachChoices(node,restored,party).length,0);
 assert.equal(planAreaApproach(session,restored,party,{actorId:'a',formation:'close'},'retry',{next:()=>{throw Error('Spent rolled');}}),undefined);
 assert.equal(p.partyHp.a,100);
}
console.log('Published area campaign approaches: actual scene placement, scout/close formation, paid movement, native settlement, XP and reload.');
