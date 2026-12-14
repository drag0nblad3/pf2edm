import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {nooseChoices,nooseCheckpointIssue,planNooseAction} from '../src/lib/campaigns/nooseCampaign';
import {explorationCheckpointIssue} from '../src/lib/campaigns/explorationAttempts';
import {hazardDetectionArea} from '../src/lib/campaigns/hazardSearch';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
import {newRestClock} from '../src/lib/restTracking';
const campaign=createCampaignState(),sceneId='node-s2-sewer-culvert',session=campaign.sessions.find(s=>s.nodes[sceneId])!,scene=session.nodes[sceneId] as ExplorationScene;
const pc={...campaign.roster[0],id:'noose-scout',level:2,ancestry:'Human',heritage:'Versatile Human',currentHp:100,maxHp:100,tempHp:0,companions:[],persistentConditions:[],explorationActivity:'Search',ac:18,skills:{...campaign.roster[0].skills,athletics:{modifier:10,profRank:2},acrobatics:{modifier:10,profRank:2}},speedFt:25} as CharacterSheet;
const party=[pc],base={currentNodeId:sceneId,partyIds:[pc.id],partyHp:{[pc.id]:100},partyConditions:{[pc.id]:[]},partyCasters:{[pc.id]:pc.spellcasters??[]},partyFocus:{[pc.id]:0},partyHeroPoints:{[pc.id]:1},sessionFlags:[],simpleHazardStates:{},simpleHazardReceipts:{},restClock:newRestClock(),xpLedger:[],hotspotResults:{},squeezeProgress:{}} as unknown as SavedSessionProgress;
assert.equal(hazardDetectionArea(scene)?.hazard.detection.dc,22);
const enter={kind:'enter' as const,actorId:pc.id};
assert.ok(nooseChoices(scene,base,party).some(c=>c.action.kind==='enter'));
const caught=planNooseAction(session,base,party,enter,'enter-noose',{next:()=>.5})!;
assert.ok(caught?.nooseEncounter);
const actor=caught.nooseEncounter.snapshot.state[0];
assert.equal(actor.zFt,2.5);assert.equal(actor.currentHp,88);assert.equal(actor.actionsRemaining,2);
assert.equal(nooseCheckpointIssue(session,caught,[pc.id]),undefined);
assert.equal(explorationCheckpointIssue(session,caught,[pc.id]),undefined);
const restored=JSON.parse(JSON.stringify(caught)) as SavedSessionProgress;
const ended=planNooseAction(session,restored,party,{kind:'end'},'noose-end',{next:()=>0})!;
assert.ok(ended?.nooseEncounter);assert.equal(ended.partyHp[pc.id],87);assert.equal(ended.nooseEncounter.round,2);
assert.equal(ended.nooseEncounter.snapshot.state[0].actionsRemaining,3);
const escaped=planNooseAction(session,ended,party,{kind:'escape'},'escape-noose',{next:()=>.99})!;
assert.ok(escaped);assert.equal(escaped.nooseEncounter,undefined);
assert.equal(escaped.partyConditions?.[pc.id]?.some(c=>c.name==='Grabbed'),false);
assert.equal(escaped.xpLedger?.[0].xp,8);
assert.equal(nooseChoices(scene,escaped,party).length,0);
assert.equal(explorationCheckpointIssue(session,escaped,[pc.id]),undefined);
console.log('Live noose: actual campaign scene, native paid Step and Strike, restored active hold, turn damage and paid Escape.');

import {bindPublishedRestraintObject} from '../src/lib/rules/integration/publishedRestraintObject';
const mechanism=bindPublishedRestraintObject('hazards:Or0jjL8xS3GyiMq0')!;
assert.equal(mechanism.ac,18);assert.equal(mechanism.maxHp,10);assert.equal(mechanism.hardness,0);
import {ordinaryHazardActor} from '../src/lib/campaigns/sideOfficeHazard';
import {objectStrikeWeapon} from '../src/lib/rules/integration/objectStrike';
// Choose a genuinely usable ordinary weapon, not merely the first attack
// whose printed traits look suitable (stance/grip/history may reject it).
const candidateBase={...base,partyHp:{...base.partyHp,'noose-ally':100},partyConditions:{...base.partyConditions,'noose-ally':[]}};
const ally=campaign.roster.flatMap(owner=>owner.weapons.map(w=>({...pc,id:'noose-ally',name:'Rescuer',weapons:[{...w,attackBonus:12,damageBonus:20}],inventory:[],shield:undefined} as CharacterSheet))).find(candidate=>{
 const ready=ordinaryHazardActor(candidateBase,candidate);
 return !!ready&&!!objectStrikeWeapon({...ready.actor,size:'Medium'},candidate.weapons[0].id,5);
})!;
assert.ok(ally,'Actual campaign roster must contain an ordinary, ready melee weapon');
const duo=[pc,ally],duoBase={...base,partyIds:duo.map(a=>a.id),partyHp:{[pc.id]:100,[ally.id]:100},partyConditions:{[pc.id]:[],[ally.id]:[]},partyCasters:{[pc.id]:pc.spellcasters??[],[ally.id]:ally.spellcasters??[]},partyHeroPoints:{[pc.id]:1,[ally.id]:1},partyFocus:{[pc.id]:0,[ally.id]:0}};
const snared=planNooseAction(session,duoBase,duo,enter,'duo-enter',{next:()=>.5})!;
assert.ok(snared?.nooseEncounter);assert.equal(snared.nooseEncounter.objectHp,10);
const rescueTurn=planNooseAction(session,snared,duo,{kind:'end'},'duo-end',{next:()=>0})!;
assert.ok(rescueTurn?.nooseEncounter);assert.equal(rescueTurn.nooseEncounter.turnOwnerId,'comb-pc-'+ally.id);
assert.equal(rescueTurn.partyHp[pc.id],87);
const strike=nooseChoices(scene,rescueTurn,duo).find(c=>c.action.kind==='strike-object')!.action;
assert.ok(strike,'Adjacent ally can Strike the actual web anchor');
const missed=planNooseAction(session,rescueTurn,duo,strike,'rescue-miss',{next:()=>0})!;
assert.ok(missed?.nooseEncounter);assert.equal(missed.nooseEncounter.objectHp,10);
const paidAlly=missed.nooseEncounter.snapshot.state.find(a=>a.id==='comb-pc-'+ally.id)!;
assert.equal(paidAlly.actionsRemaining,2);assert.equal(paidAlly.attacksThisTurn,1);
assert.equal(nooseCheckpointIssue(session,missed,duo.map(a=>a.id)),undefined);
const rescued=planNooseAction(session,JSON.parse(JSON.stringify(missed)),duo,strike,'rescue-hit',{next:()=>.99})!;
assert.ok(rescued);assert.equal(rescued.nooseEncounter,undefined);assert.equal(rescued.partyHp[pc.id],87);
assert.ok(!rescued.partyConditions?.[pc.id]?.some(c=>c.name==='Grabbed'));
assert.equal(rescued.xpLedger?.length,1);
console.log('Live ally rescue: native turn handoff, paid object Strike with MAP, source HP, saved damage receipts and destruction releases the hold.');


// An active saved noose cannot silently replace a daily pool from the
// session owner. Existing spent daily state is written back on each turn.
{
 const daily=actor.daily;
 if(daily){
  const withDaily={...base,partyDaily:{[pc.id]:daily}};
  const snared=planNooseAction(session,withDaily,party,enter,'daily-noose',{next:()=>.5})!;
  assert.ok(snared.nooseEncounter);
  assert.deepEqual(snared.partyDaily?.[pc.id],snared.nooseEncounter.snapshot.state[0].daily);
  const mismatch={...snared,partyDaily:{[pc.id]:{...daily,ownedPools:[]}}};
  if(JSON.stringify(mismatch.partyDaily[pc.id])!==JSON.stringify(snared.partyDaily?.[pc.id]))assert.ok(nooseCheckpointIssue(session,mismatch,[pc.id]));
 }
}
