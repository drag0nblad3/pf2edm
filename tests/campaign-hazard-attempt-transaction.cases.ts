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

import {settleReservedHazardStrike,type HazardSettlementState} from '../src/lib/rules/exploration/hazardSettlement';
import {projectHazardCheckpoint} from '../src/lib/campaigns/hazardCheckpoint';
import type {RuleSnapshot} from '../src/lib/rules/core/transactions';
import type {Combatant} from '../src/types/pf2e';
// Use the actual bound campaign spear. A max die roll guarantees a critical
// Strike against this fixture's AC and exceeds the single remaining HP.
for(const maxHp of [100,2]){
 const victim={id:actor.id,name:actor.name,side:'pc',level:2,currentHp:1,maxHp,tempHp:0,conditions:[],actionsRemaining:3,reactionAvailable:true,initiative:15,defeated:false} as unknown as Combatant;
 const pending=entry.progress.simpleHazardStates![area.placementId];
 const before:RuleSnapshot<HazardSettlementState>={revision:0,receipts:[],state:{hazard:pending,combatants:[victim]}};
 const strike=settleReservedHazardStrike(before,area.hazard,0,()=>({targetId:victim.id,effectiveAc:10,turnOwnerId:victim.id,ordinarySettlementAuthorized:true}),{next:()=>.99})!;
 assert.ok(strike);
 assert.equal(strike.receipt.events.find(e=>e.type==='damage.after')?.data.hpLost,1);
 const parent={...entry.progress,partyHp:{[actor.id]:1}};
 const result=projectHazardCheckpoint(parent,area.hazard,before,strike)!;
 assert.ok(result,'Ordinary zero-HP hazard result must be representable');
 assert.equal(result.progress.partyHp[actor.id],0);
 assert.equal(result.progress.simpleHazardStates![area.placementId].phase,'spent');
 const conditions=result.progress.partyConditions![actor.id];
 if(maxHp===100){
  assert.equal(conditions.find(c=>c.name==='Dying')?.value,2);
  assert.ok(conditions.some(c=>c.name==='Unconscious'));
 }else assert.deepEqual(conditions,[{name:'Dead'}]);
 assert.equal(projectHazardCheckpoint(result.progress,area.hazard,before,strike)?.status,'replayed');
 assert.equal(parent.partyHp[actor.id],1);
}
console.log('Campaign hazard critical strike: exact HP loss, ordinary dying and massive death, spent receipt replay.');

import {emergencyOptions,planEmergencyRound} from '../src/lib/campaigns/emergencyRecovery';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import type {SpellcasterProfile} from '../src/types/pf2e';
const patient={...campaign.roster[1],currentHp:0};
const medic={...actor,persistentConditions:[],currentHp:12};
const stabilize=resolveSpellEntry('Stabilize',0,'divine',medic.level);
const caster={tradition:'divine',castingType:'prepared',spells:[stabilize],preparedCantrips:['Stabilize'],slotsMax:{},slotsUsed:{}} as SpellcasterProfile;
const emergency={party:[medic,patient],hp:{[medic.id]:12,[patient.id]:0},conditions:{[medic.id]:[],[patient.id]:[{name:'Dying' as const,value:2},{name:'Wounded' as const,value:1}]},heroPoints:{[medic.id]:1,[patient.id]:1},used:{},casters:{[medic.id]:[caster]}};
const cast=emergencyOptions(emergency).find(o=>o.action.kind==='stabilize')!;
assert.ok(cast,'Prepared Stabilize is available for a dying ally');
const stable=planEmergencyRound(emergency,[cast.action],[],never)!;
assert.equal(stable.hp[patient.id],0);
assert.equal(stable.conditions[patient.id].some(c=>c.name==='Dying'),false);
assert.equal(stable.conditions[patient.id].find(c=>c.name==='Wounded')?.value,2);
assert.deepEqual(stable.used,{});
const unprepared={...emergency,casters:{[medic.id]:[{...caster,preparedCantrips:[]}]}};
assert.equal(emergencyOptions(unprepared).some(o=>o.action.kind==='stabilize'),false);
assert.equal(planEmergencyRound(unprepared,[cast.action],[],never),undefined);
console.log('Emergency Stabilize: current preparation, no roll or slot cost, ordinary wounded transition.');

const heal=resolveSpellEntry('Heal',1,'divine',medic.level);
const ranked={...caster,spells:[heal],preparedCantrips:[],slotsMax:{1:1},slotsUsed:{1:0},preparedSlots:{1:[{spellName:'Heal',expended:false}]}};
const healState={...emergency,casters:{[medic.id]:[ranked]}};
const aid=emergencyOptions(healState).find(o=>o.action.kind==='heal')!;
assert.ok(aid,'Prepared Heal must be available');
const healed=planEmergencyRound(healState,[aid.action],[],sides=>{assert.equal(sides,8);return 4;})!;
assert.equal(healed.hp[patient.id],Math.min(patient.maxHp,12));
assert.equal(healed.conditions[patient.id].find(c=>c.name==='Wounded')?.value,2);
assert.equal(healed.conditions[patient.id].some(c=>c.name==='Dying'||c.name==='Unconscious'),false);
assert.equal(healed.casters?.[medic.id][0].preparedSlots?.[1][0].expended,true);
assert.equal(ranked.preparedSlots[1][0].expended,false);
const spent={...healState,casters:healed.casters};
assert.equal(planEmergencyRound(spent,[aid.action],[],never),undefined);
const impaired={...healState,conditions:{...healState.conditions,[medic.id]:[{name:'Stupefied' as const,value:1}]}};
const disrupted=planEmergencyRound(impaired,[aid.action],[],()=>1)!;
assert.equal(disrupted.hp[patient.id],0);
assert.equal(disrupted.casters?.[medic.id][0].preparedSlots?.[1][0].expended,true);
assert.ok(disrupted.messages.some(m=>m.includes('disrupted')));
const spontaneous={...ranked,castingType:'spontaneous' as const,preparedSlots:undefined};
const spontaneousState={...healState,casters:{[medic.id]:[spontaneous]}};
const spontaneousAid=emergencyOptions(spontaneousState).find(o=>o.action.kind==='heal')!;
assert.ok(spontaneousAid);
const spontaneousResult=planEmergencyRound(spontaneousState,[spontaneousAid.action],[],()=>4)!;
assert.equal(spontaneousResult.casters?.[medic.id][0].slotsUsed[1],1);
console.log('Emergency Heal: prepared and spontaneous debit, spent replay rejection, disruption pays slot.');

import {awardHazardResolutionXp,hazardPartyLevel,hazardResolutionXp} from '../src/lib/campaigns/hazardRewards';
import {pendingHazardStrike} from '../src/lib/campaigns/hazardInteraction';
const levelTwo={...actor,level:2};
const defeatedTrap={...entry.progress,simpleHazardStates:{[area.placementId]:{placementId:area.placementId,sourceId:area.hazard.sourceId,phase:'disabled' as const}}};
assert.equal(hazardResolutionXp(area.placement,2),8);
assert.equal(hazardPartyLevel(defeatedTrap,[levelTwo]),2);
const reward=awardHazardResolutionXp(defeatedTrap,area.placement,[levelTwo])!;
assert.equal(reward.xpLedger?.[0].xp,8);
assert.equal(awardHazardResolutionXp(reward,area.placement,[levelTwo]),reward);
assert.equal(awardHazardResolutionXp(entry.progress,area.placement,[levelTwo]),undefined);
assert.equal(awardHazardResolutionXp(defeatedTrap,area.placement,[]),undefined);
assert.equal(awardHazardResolutionXp({...defeatedTrap,simpleHazardStates:{[area.placementId]:{placementId:area.placementId,sourceId:area.hazard.sourceId,targetId:actor.id,transactionId:'entry-1',phase:'spent' as const}}},area.placement,[levelTwo]),undefined);
const projector=()=>({actor:{id:actor.id,side:'pc',level:2,maxHp:actor.maxHp,currentHp:12,conditions:[]} as unknown as Combatant,authority:{targetId:actor.id,turnOwnerId:actor.id,effectiveAc:18,ordinarySettlementAuthorized:true as const}});
assert.ok(pendingHazardStrike(session,entry.progress,[levelTwo],projector));
assert.equal(pendingHazardStrike(session,entry.progress,[levelTwo],()=>undefined),undefined);
assert.equal(pendingHazardStrike(session,entry.progress,[levelTwo],()=>({...projector(),actor:{...projector().actor,currentHp:1}})),undefined);
assert.equal(pendingHazardStrike(session,reward,[levelTwo],projector),undefined);
console.log('Hazard coordinator: exact pending target, native projection gate, source-owned XP, no duplicate awards.');
