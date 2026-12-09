import assert from 'node:assert/strict';
import {planHazardAttempt} from '../src/lib/campaigns/hazardAttemptTransaction';
import {newRestClock} from '../src/lib/restTracking';
import {createCampaignState} from '../src/data/campaigns/factory';
import {hazardSearchArea} from '../src/lib/campaigns/hazardSearch';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';

const campaign=createCampaignState();
const session=campaign.sessions.find(s=>Object.values(s.nodes).some(n=>n.type==='exploration'&&hazardSearchArea(n)))!;
const scene=Object.values(session.nodes).find((n):n is ExplorationScene=>n.type==='exploration'&&!!hazardSearchArea(n))!;
const area=hazardSearchArea(scene)!;
const actor={...campaign.roster[0],equipment:["Thieves' Toolkit"],skills:{...campaign.roster[0].skills,thievery:{modifier:9,profRank:2}},currentHp:12,persistentConditions:[]} as CharacterSheet;
const progress={currentNodeId:scene.id,partyIds:[actor.id],partyHp:{[actor.id]:12},partyConditions:{[actor.id]:[]},sessionFlags:[],restClock:newRestClock(),simpleHazardStates:{[area.placementId]:{placementId:area.placementId,sourceId:area.hazard.sourceId,phase:'discovered'}}} as unknown as SavedSessionProgress;
const request={kind:'disable' as const,actor,authority:{accessAndToolkitReady:true,triggerSettlementReady:true},transactionId:'disable-1'};
const never=()=>{throw Error('Unexpected roll');};
assert.equal(planHazardAttempt(session,progress,{...request,authority:{...request.authority,triggerSettlementReady:false}},never),undefined);
const failure=planHazardAttempt(session,progress,request,()=>2)!;
assert.equal(failure.progress.simpleHazardStates?.[area.placementId].phase,'discovered');
assert.equal(failure.progress.restClock?.totalMinutes,.1);
assert.equal(planHazardAttempt(session,JSON.parse(JSON.stringify(failure.progress)),request,never),undefined);
const critical=planHazardAttempt(session,failure.progress,{...request,transactionId:'disable-2'},()=>1)!;
assert.equal(critical.progress.simpleHazardStates?.[area.placementId].phase,'trigger-pending');
assert.equal(critical.progress.restClock?.totalMinutes,.2);
assert.equal(planHazardAttempt(session,critical.progress,{...request,transactionId:'disable-3'},never),undefined);
assert.equal(planHazardAttempt(session,progress,{kind:'entry',actor,transactionId:'entry-1',pressureConfirmed:false,triggerSettlementReady:true},never),undefined);
const entry=planHazardAttempt(session,progress,{kind:'entry',actor,transactionId:'entry-1',pressureConfirmed:true,triggerSettlementReady:true},never)!;
assert.equal(entry.progress.simpleHazardStates?.[area.placementId].phase,'trigger-pending');
assert.equal(entry.progress.restClock?.totalMinutes,0);
assert.equal(progress.simpleHazardStates?.[area.placementId].phase,'discovered');
console.log('Hazard attempt transaction: exact access/trigger authority, elapsed disable, persisted failure and critical reservation, no repeated roll');

// A character crossing the fatigue threshold is affected even when an
// already-fatigued ally owns the party's maximum awake time.
const tiredId='tired-ally';
const mixed={...progress,partyIds:[actor.id,tiredId],partyHp:{[actor.id]:12,[tiredId]:12},partyConditions:{[actor.id]:[],[tiredId]:[{name:'Fatigued' as const}]},restClock:{...newRestClock(),minutesSinceDailyPrep:1000,awakeMinutesByPc:{[actor.id]:959.9,[tiredId]:1000}}};
const crossed=planHazardAttempt(session,mixed,request,()=>2)!;
assert.equal(crossed.progress.restClock?.awakeMinutesByPc?.[actor.id],960);
assert.equal(crossed.progress.partyConditions?.[actor.id].filter(c=>c.name==='Fatigued').length,1);
assert.equal(crossed.progress.partyConditions?.[tiredId].filter(c=>c.name==='Fatigued').length,1);
