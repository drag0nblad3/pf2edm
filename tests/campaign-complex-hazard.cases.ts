import './campaign-breath.cases';
import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import archive from '../src/data/compendium/source-databases/hazards-001.json';
import {STARSTONE_PIT_ROUTINE_BINDINGS} from '../src/data/campaigns/starstone/hazardPlacements';
import {bindPitRoutine,pitfallBaseDamage,activatePitRoutine,advancePitRoutine,attemptPitComponentCheck,markBrokenPitSpout,settlePitExit,pitRoutineStatus} from '../src/lib/rules/exploration/pitHazardRoutine';
import type {HazardCheckActor} from '../src/lib/rules/exploration/hazardChecks';

const campaign=createCampaignState(),placement=campaign.sessions.flatMap(s=>Object.values(s.nodes)).flatMap(n=>n.type==='exploration'?n.hazardPlacements??[]:[]).find(h=>h.id==='hazard-s6-salvage-drowning-pit')!;
const source=(archive.records as Record<string,unknown>)[placement.sourceId];
const binding=STARSTONE_PIT_ROUTINE_BINDINGS[placement.id];
const pit=bindPitRoutine(placement,source,binding)!;
assert.ok(pit);
assert.equal(pitfallBaseDamage(pit),12);
assert.deepEqual(pit.spout,{hardness:8,hp:32,brokenThreshold:16});
assert.deepEqual(pit.door,{ac:19,hardness:15,hp:60});
assert.equal(bindPitRoutine(placement,source,{...binding,routine:'different'}),undefined);
const start=activatePitRoutine(pit,{actorId:'scout',transactionId:'pit-entry',enteredTrapdoor:true,fallSettled:true,outcome:'fell'},()=>10)!;
assert.equal(start.routine.initiative,20);
assert.equal(start.routine.meter,5);
assert.equal(start.door,'closed');
const turn={placementId:placement.id,transactionId:'pit-entry',turnOwnerId:placement.id,round:1};
assert.equal(advancePitRoutine(pit,start,{...turn,turnOwnerId:'scout'}),undefined);
const first=advancePitRoutine(pit,start,turn)!;
assert.equal(first.state.routine.meter,25);assert.equal(first.steps.length,4);
assert.equal(advancePitRoutine(pit,first.state,turn),undefined);
const full=advancePitRoutine(pit,first.state,{...turn,round:2})!;
assert.equal(full.state.routine.meter,30);assert.equal(full.steps.length,1);
assert.deepEqual(full.drowningOccupants,['scout']);assert.equal(pitRoutineStatus(pit,full.state)?.halted,true);
assert.equal(pitRoutineStatus(pit,full.state)?.safe,false);
const scout:HazardCheckActor={id:'scout',currentHp:12,statistic:'perception',rank:4,modifier:12};
const auth={actorId:'scout',transactionId:'pit-entry',accessAndActionReady:true as const,consequencesReady:true as const};
const never=()=>{throw Error('Ineligible pit action rolled');};
assert.equal(attemptPitComponentCheck(pit,start,{kind:'seal',componentId:'spout-1'},{...scout,statistic:'thievery'},auth,never),undefined);
const found=attemptPitComponentCheck(pit,start,{kind:'seek'},scout,auth,()=>12)!;
const sealed=attemptPitComponentCheck(pit,found.state,{kind:'seal',componentId:'spout-1'},{...scout,statistic:'thievery',rank:2},auth,()=>12)!;
assert.deepEqual(sealed.state.routine.inactiveComponents,['spout-1']);
assert.equal(markBrokenPitSpout(pit,sealed.state,'spout-2',17,true),undefined);
const broken=markBrokenPitSpout(pit,sealed.state,'spout-2',16,true)!;
const reduced=advancePitRoutine(pit,broken,turn)!;
assert.equal(reduced.steps.length,2);assert.equal(reduced.state.routine.meter,15);
const open=attemptPitComponentCheck(pit,reduced.state,{kind:'force'},{...scout,statistic:'athletics',rank:0},auth,()=>12)!;
assert.equal(open.state.door,'broken');
assert.deepEqual(open.state.occupants,['scout']);
assert.equal(settlePitExit(pit,reduced.state,'scout',true),undefined);
assert.equal(pitRoutineStatus(pit,settlePitExit(pit,open.state,'scout',true)!)?.safe,true);
assert.equal(start.routine.meter,5);
console.log('Drowning Pit: source-bound initiative, four component turns, flood capacity, independent door/spout checks and exit ownership.');

import {planPitAction,pitCheckpointIssue,pitTurnChoices,pitEntryChoices} from '../src/lib/campaigns/pitCampaign';
import {newRestClock} from '../src/lib/restTracking';
import type {SavedSessionProgress} from '../src/lib/campaigns/sessionProgress';
import type {CharacterSheet} from '../src/types/pf2e';
const pitSession=campaign.sessions.find(s=>s.nodes['node-s6-reef-cave-entry'])!;
const scoutPc={...campaign.roster[0],id:'pit-scout',level:6,maxHp:100,currentHp:100,tempHp:0,speedFt:25,companions:[],ancestry:'Human',heritage:'Versatile Human',explorationActivity:'Search',skills:{...campaign.roster[0].skills,athletics:{modifier:20,profRank:4}},perception:20,persistentConditions:[]} as CharacterSheet;
const helperPc={...scoutPc,id:'pit-helper',perception:30};
const pitParty=[scoutPc,helperPc];
const base={currentNodeId:'node-s6-reef-cave-entry',partyIds:pitParty.map(p=>p.id),partyHp:{[scoutPc.id]:100,[helperPc.id]:100},partyConditions:{[scoutPc.id]:[],[helperPc.id]:[]},sessionFlags:[],restClock:newRestClock(),simpleHazardStates:{}} as unknown as SavedSessionProgress;
let active=planPitAction(pitSession,base,pitParty,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-live',grabEdge:false},()=>10)!;
assert.ok(active?.pitEncounter);assert.equal(active.partyHp[scoutPc.id],88);
assert.equal(pitCheckpointIssue(pitSession,active,pitParty.map(p=>p.id)),undefined);
assert.equal(active.pitEncounter!.order[active.pitEncounter!.cursor].id,helperPc.id);
assert.equal(planPitAction(pitSession,active,pitParty,{kind:'enter',actorId:scoutPc.id,transactionId:'repeat',grabEdge:false},never),undefined);
active=planPitAction(pitSession,active,pitParty,{kind:'force'},()=>20)!;
assert.equal(active.pitEncounter!.state.door,'opened');
assert.equal(active.pitEncounter!.actions,2);
active=planPitAction(pitSession,active,pitParty,{kind:'end'},never)!;
assert.equal(active.pitEncounter!.order[active.pitEncounter!.cursor].id,scoutPc.id);
if(pitTurnChoices(active,pitParty).some(c=>c.action.kind==='stand'))active=planPitAction(pitSession,active,pitParty,{kind:'stand'},never)!;
active=planPitAction(pitSession,active,pitParty,{kind:'climb'},()=>20)!;
assert.equal(active.pitEncounter!.heightFt,15);
active=planPitAction(pitSession,active,pitParty,{kind:'climb'},()=>20)!;
assert.equal(active.pitEncounter!.resolved,true);
assert.equal(active.xpLedger?.length,1);
assert.equal(base.partyHp[scoutPc.id],100);
assert.equal(pitCheckpointIssue(pitSession,active,pitParty.map(p=>p.id)),undefined);
console.log('Live pit campaign: paid fall, initiative turns, ally opens door, scout climbs out, single XP settlement.');

import {resolveObjectDamage} from '../src/lib/rules/resolution/objectDurability';
import {settlePitObjectDamage} from '../src/lib/rules/exploration/pitHazardRoutine';
const metal={hp:32,maxHp:32,hardness:8,brokenThreshold:16};
assert.deepEqual(resolveObjectDamage(metal,7).object,metal);
const hitSpout=(s:typeof start,amount:number)=>settlePitObjectDamage(pit,s,{transactionId:'pit-entry',componentId:'spout-1',amount,strikeSettlementAuthorized:true})!;
const damaged=hitSpout(start,16);
assert.equal(damaged.damage.hpLost,8);
assert.equal(damaged.state.componentHp?.['spout-1'],24);
assert.deepEqual(damaged.state.routine.inactiveComponents,[]);
const stopped=hitSpout(damaged.state,16);
assert.equal(stopped.state.componentHp?.['spout-1'],16);
assert.deepEqual(stopped.state.routine.inactiveComponents,['spout-1']);
assert.equal(advancePitRoutine(pit,stopped.state,turn)?.state.routine.meter,20);
const hitDoor=(s:typeof start,amount:number)=>settlePitObjectDamage(pit,s,{transactionId:'pit-entry',componentId:'door',amount,strikeSettlementAuthorized:true})!;
const cracked=hitDoor(start,45);
assert.equal(cracked.state.componentHp?.door,30);
assert.equal(cracked.state.door,'closed');
const destroyed=hitDoor(cracked.state,45);
assert.equal(destroyed.state.door,'broken');
assert.deepEqual(destroyed.state.occupants,['scout']);
assert.equal(settlePitObjectDamage(pit,start,{transactionId:'different',componentId:'door',amount:100,strikeSettlementAuthorized:true}),undefined);
console.log('Shared object durability: accumulated hardness, broken spout and destroyed door consequences.');

import {resolveObjectStrike} from '../src/lib/rules/integration/objectStrike';
import {ordinaryHazardActor} from '../src/lib/campaigns/sideOfficeHazard';
import type {WeaponAttack} from '../src/types/pf2e';
const hammer:WeaponAttack={id:'pit-test-hammer',name:'Warhammer',group:'hammer',attackBonus:20,damageDice:2,damageDie:8,damageBonus:5,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[],handsRequired:1};
const equippedHelper={...helperPc,weapons:[hammer],shield:undefined,inventory:[{id:'pit-hammer-item',name:'Warhammer',category:'weapon' as const,quantity:1,carryState:'held' as const,hands:1 as const,linkedWeaponId:hammer.id}]};
const attackParty=[scoutPc,equippedHelper];
const attackStart=planPitAction(pitSession,base,attackParty,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-object-live',grabEdge:false},()=>10)!;
const strikeDoor={kind:'strike-object',componentId:'door',weaponId:hammer.id} as const;
assert.ok(pitTurnChoices(attackStart,attackParty).some(c=>c.action.kind==='strike-object'&&c.action.componentId==='door'));
const native=ordinaryHazardActor(attackStart,equippedHelper)!.actor;
const object={id:'door',sourceId:placement.sourceId,ac:19,distanceFt:5,lineOfEffect:true,...pit.objectImmunities};
const crit=resolveObjectStrike(native,hammer.id,object,s=>s)!;
assert.equal(crit.check.degree,'criticalSuccess');assert.equal(crit.amount,21);
assert.equal(crit.actor.actionsRemaining,2);assert.equal(crit.actor.attacksThisTurn,1);
assert.equal(resolveObjectStrike(native,'missing',object,never),undefined);
assert.equal(resolveObjectStrike(native,hammer.id,{...object,lineOfEffect:false},never),undefined);
const hitLive=planPitAction(pitSession,attackStart,attackParty,strikeDoor,s=>s)!;
assert.equal(hitLive.pitEncounter!.state.componentHp?.door,54);
assert.equal(hitLive.pitEncounter!.actions,2);assert.equal(hitLive.pitEncounter!.attacksThisTurn,1);
const missLive=planPitAction(pitSession,hitLive,attackParty,strikeDoor,()=>1)!;
assert.equal(missLive.pitEncounter!.state.componentHp?.door,54);assert.equal(missLive.pitEncounter!.attacksThisTurn,2);
assert.equal(pitCheckpointIssue(pitSession,missLive,attackParty.map(p=>p.id)),undefined);
console.log('Object Strike: held weapon, native check/MAP/debit, critical immunity, hardness, live campaign checkpoint.');

import {advanceInitiativeCursor,orderInitiativeSlots,isNextOwnedRound} from '../src/lib/rules/combat/initiativeOrder';
import {componentActionBudget,increaseBoundedMeter} from '../src/lib/rules/resolution/resources';
const environmentalOrder=orderInitiativeSlots([{id:'machine',initiative:20},{id:'agent',initiative:30},{id:'ally',initiative:10}])!;
assert.deepEqual(environmentalOrder.map(e=>e.id),['agent','machine','ally']);
assert.deepEqual(advanceInitiativeCursor(environmentalOrder,{cursor:0,round:1}),{cursor:1,round:1,roundEnded:false,ownerId:'machine'});
assert.deepEqual(advanceInitiativeCursor(environmentalOrder,{cursor:2,round:1}),{cursor:0,round:2,roundEnded:true,ownerId:'agent'});
assert.equal(isNextOwnedRound('machine',1,{turnOwnerId:'agent',round:2}),false);
assert.equal(isNextOwnedRound('machine',1,{turnOwnerId:'machine',round:2}),true);
assert.equal(componentActionBudget([{id:'pump-a',actions:2},{id:'pump-b',actions:1}],['pump-b'])?.pool.regular,2);
assert.deepEqual(increaseBoundedMeter({current:28,maximum:30},5),{pool:{current:30,maximum:30},applied:2,full:true});
console.log('Shared environmental initiative, component action budgets and capped resource recovery.');


// Force Open's attack trait is part of the same pit turn attack counter
// as ordinary object Strikes, including a failed attempt against the door.
{
 const entered=planPitAction(pitSession,base,pitParty,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-map-live',grabEdge:false},()=>10)!;
 const failed=planPitAction(pitSession,entered,pitParty,{kind:'force'},()=>1)!;
 assert.equal(failed.pitEncounter!.state.door,'closed');
 assert.equal(failed.pitEncounter!.jammedDoor,true);
 assert.equal(failed.pitEncounter!.attacksThisTurn,1);
 const retry=planPitAction(pitSession,failed,pitParty,{kind:'force'},()=>6)!;
 assert.equal(retry.pitEncounter!.state.door,'closed');
 assert.equal(retry.pitEncounter!.attacksThisTurn,2);
 assert.equal(retry.pitEncounter!.actions,1);
 assert.equal(pitCheckpointIssue(pitSession,retry,pitParty.map(p=>p.id)),undefined);
 const ended=planPitAction(pitSession,retry,pitParty,{kind:'end'},never)!;
 assert.equal(ended.pitEncounter!.attacksThisTurn,0);
}


// The ongoing suffocation statistic is still available when the scout
// cannot act. That projection must not authorize another entry or Strike.
import {ongoingPitSaveActor,ordinaryHazardActor as pitEntryActor} from '../src/lib/campaigns/sideOfficeHazard';
import {resolveEffectSave as pitSaveStatistic} from '../src/lib/rules/combat/statistics';
{
 const entered=planPitAction(pitSession,base,pitParty,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-save-live',grabEdge:false},()=>10)!;
 const impaired={...entered,partyConditions:{...entered.partyConditions,[scoutPc.id]:[{name:'Unconscious' as const,sourceId:'hazard-s6-salvage-drowning-pit:breath'},{name:'Frightened' as const,value:1}]}};
 assert.equal(pitEntryActor(impaired,scoutPc),undefined);
 const actor=ongoingPitSaveActor(impaired,scoutPc)!;
 assert.ok(actor);
 assert.equal(actor.actionsRemaining,0);
 assert.equal(actor.reactionAvailable,false);
 const normal=ongoingPitSaveActor(entered,scoutPc)!;
 assert.equal(pitSaveStatistic(actor,'fortitude').total,pitSaveStatistic(normal,'fortitude').total-1);
 assert.equal(ongoingPitSaveActor(impaired,helperPc),undefined);
 assert.equal(ongoingPitSaveActor({...impaired,partyHp:{...impaired.partyHp,[scoutPc.id]:0},partyConditions:{...impaired.partyConditions,[scoutPc.id]:[{name:'Dead' as const}]}},scoutPc),undefined);
}


// Potion of Water Breathing uses the existing validated timed dose and
// session clock. Expiration while submerged begins one ordinary breath;
// it does not refill air on each hazard turn.
{
 const dose={name:'Consumable Effect' as const,sourceId:'equipment:WQhnfj1LbrEzvh8z',applicationId:'activation:preventive-dose',value:1,expiresAtSeconds:3600};
 const withDose=(expiresAtSeconds:number)=>({...base,partyConditions:{...base.partyConditions,[scoutPc.id]:[{...dose,expiresAtSeconds}]}});
 const enter=(progress:SavedSessionProgress)=>planPitAction(pitSession,progress,pitParty,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-water-breathing',grabEdge:false},()=>10)!;
 const long=enter(withDose(3600)),short=enter(withDose(6));
 assert.ok(long?.pitEncounter&&short?.pitEncounter);
 assert.equal(long.pitEncounter.breath,undefined);
 assert.equal(short.pitEncounter.breath,undefined);
 const round=(progress:SavedSessionProgress)=>{
  let current=progress;
  for(let step=0;step<3&&current.pitEncounter!.round===1;step++)current=planPitAction(pitSession,current,pitParty,{kind:'end'},never)!;
  assert.equal(current.pitEncounter!.round,2);
  return current;
 };
 const sustained=round(long),expired=round(short);
 assert.equal(sustained.pitEncounter!.breath,undefined);
 assert.ok(expired.pitEncounter!.breath);
 assert.equal(expired.pitEncounter!.breath!.lastTurn,0);
 assert.equal(expired.partyConditions?.[scoutPc.id]?.some(c=>c.sourceId===dose.sourceId),false);
 const forged={...base,partyConditions:{...base.partyConditions,[scoutPc.id]:[{...dose,sourceId:'equipment:unknown'}]}};
 assert.equal(enter(forged),undefined);
 assert.equal(pitCheckpointIssue(pitSession,expired,pitParty.map(p=>p.id)),undefined);
 assert.equal(base.partyConditions?.[scoutPc.id]?.length,0);
}

// Existing Natural Swimmer acquisition is honored by the live pit's paid
// vertical Swim action, with no Athletics roll and no extra action cost.
{
 const swimmer={...scoutPc,className:'Druid',feats:[{id:'feats:epBOnfEDOd4V9mQ0',publishedFeatSourceId:'feats:epBOnfEDOd4V9mQ0',name:'Natural Swimmer',category:'Class' as const,level:4,actions:'passive' as const,summary:'Swim Speed',ruleStatus:'automated' as const}]};
 const swimmers=[swimmer,helperPc];
 let wet=planPitAction(pitSession,base,swimmers,{kind:'enter',actorId:swimmer.id,transactionId:'pit-owned-swim',grabEdge:false},()=>10)!;
 wet=planPitAction(pitSession,wet,swimmers,{kind:'force'},()=>20)!;
 wet=planPitAction(pitSession,wet,swimmers,{kind:'end'},never)!;
 if(pitTurnChoices(wet,swimmers).some(c=>c.action.kind==='stand'))wet=planPitAction(pitSession,wet,swimmers,{kind:'stand'},never)!;
 // Advance actual initiative until the native hazard has flooded the shaft.
 wet=planPitAction(pitSession,wet,swimmers,{kind:'end'},never)!;
 assert.ok(wet.pitEncounter!.state.routine.meter>0);
 wet=planPitAction(pitSession,wet,swimmers,{kind:'end'},never)!;
 assert.equal(wet.pitEncounter!.order[wet.pitEncounter!.cursor].id,swimmer.id);
 const swim=pitTurnChoices(wet,swimmers).find(c=>c.action.kind==='swim');
 assert.ok(swim?.label.includes('15 ft, no check'),swim?.label);
 const before=wet.pitEncounter!.actions;
 const moved=planPitAction(pitSession,wet,swimmers,swim!.action,never)!;
 assert.equal(moved.pitEncounter!.actions,before-1);
 assert.equal(moved.pitEncounter!.heightFt,Math.min(15,wet.pitEncounter!.state.routine.meter));
 assert.equal(pitCheckpointIssue(pitSession,moved,swimmers.map(p=>p.id)),undefined);
 assert.ok(pitTurnChoices(wet,[{...swimmer,feats:[]},helperPc]).some(c=>c.action.kind==='swim'&&c.label==='Swim (DC 10)'));
}

// The actual campaign pit keeps independent companions off initiative and
// preserves their vitality through flooding, rescue actions and extraction.
import {createAnimalCompanion,createFamiliar} from '../src/lib/pf2eCompanions';
import {companionVitality} from '../src/lib/campaigns/companionVitality';
import {characterAquaticPhysiology} from '../src/lib/rules/combat/aquaticPhysiology';
import type {CompanionProfile,ExplorationScene} from '../src/types/pf2e';
{
 const wolf={...createAnimalCompanion('Wolf',6),id:'pit-wolf',currentHp:2};
 const familiar={...createFamiliar(6,helperPc.ac,'Pip'),id:'pit-familiar',currentHp:1};
 const owners=[{...scoutPc,companions:[wolf]},{...helperPc,companions:[familiar]}];
 const p={...base,partyCompanionHp:companionVitality(owners)};
 const saved=structuredClone(p.partyCompanionHp);
 const scene=pitSession.nodes[p.currentNodeId] as ExplorationScene;
 assert.equal(pitEntryChoices(scene,p,owners).length,2);
 let live=planPitAction(pitSession,p,owners,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-companion-entry',grabEdge:false},()=>10)!;
 assert.ok(live?.pitEncounter);
 assert.equal(live.pitEncounter.order.length,3);
 assert.ok(live.pitEncounter.order.every(x=>x.id===placement.id||owners.some(pc=>pc.id===x.id)));
 assert.deepEqual(live.partyCompanionHp,saved);
 live=planPitAction(pitSession,live,owners,{kind:'force'},()=>20)!;
 live=planPitAction(pitSession,live,owners,{kind:'end'},never)!;
 if(pitTurnChoices(live,owners).some(c=>c.action.kind==='stand'))live=planPitAction(pitSession,live,owners,{kind:'stand'},never)!;
 live=planPitAction(pitSession,live,owners,{kind:'climb'},()=>20)!;
 live=planPitAction(pitSession,live,owners,{kind:'climb'},()=>20)!;
 assert.equal(live.pitEncounter?.resolved,true);
 assert.deepEqual(live.partyCompanionHp,saved);
 assert.equal(pitCheckpointIssue(pitSession,live,owners.map(pc=>pc.id)),undefined);
 const linked=[owners[0],{...owners[1],companions:[{...wolf,kind:'eidolon',id:'pit-linked'} as CompanionProfile]}];
 assert.equal(pitEntryChoices(scene,p,linked).length,0);
 assert.equal(planPitAction(pitSession,p,linked,{kind:'enter',actorId:scoutPc.id,transactionId:'pit-linked-entry',grabEdge:false},never),undefined);
}
{
 // Use a published ancestry/heritage combination, not a synthetic Swim
 // Speed or name-based exemption. The human control still holds breath.
 const aquatic={...scoutPc,ancestry:'Elf',heritage:'Aquatic Elf'};
 assert.equal(characterAquaticPhysiology(aquatic),'amphibious');
 const enter=(pc:CharacterSheet,tx:string)=>planPitAction(pitSession,base,[pc,helperPc],{kind:'enter',actorId:pc.id,transactionId:tx,grabEdge:false},()=>10)!;
 const air=enter(scoutPc,'pit-air-physiology'),water=enter(aquatic,'pit-water-physiology');
 assert.ok(air.pitEncounter?.breath);
 assert.ok(water.pitEncounter);
 assert.equal(water.pitEncounter.breath,undefined);
 assert.equal(water.partyHp[aquatic.id],air.partyHp[scoutPc.id]);
 assert.deepEqual(water.pitEncounter.state.occupants,[aquatic.id]);
}
