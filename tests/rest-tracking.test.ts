import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  familiarAbilityCountFor,
  dailyPrepOptionsFor,
  FATIGUE_THRESHOLD_MINUTES,
  advanceMinutes,
  battleMedicineActive,
  recordForensicMedicine,
  canTakeDailyRestNow,
  canTakeShortRestNow,
  isFatiguedFromAwakeTime,
  logTreatWounds,
  nightlyRestHp,
  hillockHealingBonus,
  hillockTreatWoundsBonus,
  newRestClock,
  resolveNodeRestRules,
  takeDailyRest,
  treatWoundsCooldown,
  takeShortRest,
  treatWoundsImmunityMinutes,
  wardMedicCapacity,
  canTreatWoundsTargets,
} from '../src/lib/restTracking';
import { SessionNode, type CharacterSheet } from '../src/types/pf2e';

test('rest rules default safely by scene type and respect explicit overrides', () => {
  const chaseRules = resolveNodeRestRules({ type: 'chase' } as SessionNode);
  assert.equal(chaseRules.availability, 'none');
  assert.equal(canTakeShortRestNow(0, chaseRules).allowed, false);
  assert.equal(canTakeDailyRestNow(advanceMinutes(newRestClock(), 120), chaseRules).allowed, false);

  const hubRules = resolveNodeRestRules({ type: 'hub' } as SessionNode);
  assert.equal(hubRules.availability, 'short_only');
  assert.equal(canTakeShortRestNow(0, hubRules).allowed, true);
  assert.equal(canTakeDailyRestNow(advanceMinutes(newRestClock(), 120), hubRules).allowed, false);

  const infiltrationRules = resolveNodeRestRules({ type: 'infiltration' } as SessionNode);
  assert.equal(infiltrationRules.availability, 'short_only');
  assert.equal(infiltrationRules.maxShortRests, 1);
  assert.equal(canTakeShortRestNow(0, infiltrationRules).allowed, true);
  assert.equal(canTakeShortRestNow(1, infiltrationRules).allowed, false);

  const timedRules = resolveNodeRestRules({
    type: 'exploration',
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Tide is rising.',
  } as SessionNode);
  assert.equal(canTakeShortRestNow(0, timedRules).allowed, true);
  assert.equal(canTakeShortRestNow(1, timedRules).allowed, true);
  assert.equal(canTakeShortRestNow(2, timedRules).allowed, false);

  const safeBriefingRules = resolveNodeRestRules({
    type: 'conversation',
    restAvailability: 'full',
  } as SessionNode);
  assert.equal(canTakeDailyRestNow(newRestClock(), safeBriefingRules).allowed, false);
  assert.equal(canTakeDailyRestNow(advanceMinutes(newRestClock(), 60), safeBriefingRules).allowed, true);

  const campRules = resolveNodeRestRules({
    type: 'exploration',
    restAvailability: 'full',
    recommendLongRest: true,
  } as SessionNode);
  assert.equal(campRules.recommendLongRest, true);
  assert.equal(canTakeDailyRestNow(newRestClock(), campRules).allowed, true);
});

test('time progression tracks 1-hour Treat Wounds immunity and 16-hour Fatigue', () => {
  let clock = newRestClock();
  clock = logTreatWounds(clock, 'pc-1', 'Treated wounds on Valeros');
  assert.equal(treatWoundsCooldown(clock, 'pc-1'), 60);

  clock = advanceMinutes(clock, 30, 'Exploration');
  assert.equal(treatWoundsCooldown(clock, 'pc-1'), 30);
  assert.equal(isFatiguedFromAwakeTime(clock), false);

  clock = advanceMinutes(clock, 30, 'More travel');
  assert.equal(treatWoundsCooldown(clock, 'pc-1'), 0);

  clock = advanceMinutes(clock, FATIGUE_THRESHOLD_MINUTES - 60, 'Long march');
  assert.equal(isFatiguedFromAwakeTime(clock), true);

  clock = takeDailyRest(clock, 'Overnight camp rest');
  assert.equal(isFatiguedFromAwakeTime(clock), false);
  assert.equal(clock.day, 2);
});

test('roadmapSessionBuilder gives Act Finales a pre-climax Long Rest camp and multi-foe Extreme (160 XP) climax', () => {
  const builderSource = readFileSync(new URL('../src/lib/roadmapSessionBuilder.ts', import.meta.url), 'utf8');
  assert.match(builderSource, /const isActFinale = Boolean\(/);
  assert.match(builderSource, /nextNodeId: isActFinale \? `node-s\$\{num\}-camp` : `node-s\$\{num\}-climax`/);
  assert.match(builderSource, /recommendLongRest: true/);
  assert.match(builderSource, /severity: isActFinale \? 'Extreme' : 'Severe'/);
  assert.match(builderSource, /xpReward: isActFinale \? 160 : 120/);
  assert.match(builderSource, /level: Math\.min\(22, isActFinale \? lvl \+ 2 : lvl \+ 1\)/);
  assert.match(builderSource, /id: `s\$\{num\}-boss-guard-1`/);
  assert.match(builderSource, /id: `s\$\{num\}-boss-guard-2`/);
});

test('Forensic Medicine immunity expires per patient and medic without refreshing carry-over',()=>{
 const party=[{id:'investigator',className:'Investigator',subclass:'Forensic Medicine'},{id:'normal',className:'Cleric',subclass:'Warpriest'}];
 const previous={},next={patient:['investigator','normal']};
 const clock=recordForensicMedicine(advanceMinutes(newRestClock(),10),previous,next,party,0);
 assert.equal(battleMedicineActive(advanceMinutes(clock,59),'patient','investigator'),true);
 assert.equal(battleMedicineActive(advanceMinutes(clock,60),'patient','investigator'),false);
 assert.equal(battleMedicineActive(advanceMinutes(clock,120),'patient','normal'),true);
 const carryOver=recordForensicMedicine(advanceMinutes(clock,65),next,next,party,65);
 assert.equal(battleMedicineActive(carryOver,'patient','investigator'),false);
 const reused=recordForensicMedicine(advanceMinutes(clock,80),next,next,party,75);
 assert.equal(battleMedicineActive(reused,'patient','investigator'),true);
 assert.equal(battleMedicineActive(advanceMinutes(reused,60),'patient','investigator'),false);
});

test('Hillock recovery adds level only for the correct heritage and successful snack treatment',()=>{
 const pc={ancestry:'Halfling',heritage:'Hillock Halfling',level:3,attributes:{str:0,dex:0,con:2,int:0,wis:0,cha:0}};
 assert.equal(nightlyRestHp(pc),9);
 assert.equal(nightlyRestHp({...pc,level:1,attributes:{...pc.attributes,con:-1}}),2);
 assert.equal(nightlyRestHp({...pc,ancestry:'Human'}),6);
 assert.equal(nightlyRestHp({...pc,heritage:'Gutsy Halfling'}),6);
 assert.equal(hillockHealingBonus({...pc,level:NaN}),0);
 for(const d of ['success','criticalSuccess']){
  assert.equal(hillockTreatWoundsBonus(pc,d,true),3);
  assert.equal(hillockTreatWoundsBonus(pc,d,false),0);
  assert.equal(hillockTreatWoundsBonus({...pc,ancestry:'Human'},d,true),0);
 }
 for(const d of ['failure','criticalFailure'])assert.equal(hillockTreatWoundsBonus(pc,d,true),0);
});
test('Continual Recovery records immunity from activity start and does not shorten another medic’s prior immunity',()=>{
  const medic=(rank:number,names:string[])=>({skills:{medicine:{profRank:rank}},feats:names.map(name=>({name}))}) as unknown as Parameters<typeof treatWoundsImmunityMinutes>[0];
  const ordinary=medic(4,[]), continual=medic(4,['Continual Recovery']);
  assert.equal(treatWoundsImmunityMinutes(ordinary),60);
  assert.equal(treatWoundsImmunityMinutes(continual),10);
  assert.equal(treatWoundsImmunityMinutes(medic(2,['Continual Recovery'])),60);
  const start=newRestClock(), end=takeShortRest(start,'treatment');
  const first=logTreatWounds(end,'ordinary','treated',start.totalMinutes,60);
  assert.equal(treatWoundsCooldown(first,'ordinary'),50);
  assert.equal(canTreatWoundsTargets(first,continual,['ordinary']),false);
  const second=logTreatWounds(first,'continual','treated',start.totalMinutes,10);
  assert.equal(treatWoundsCooldown(second,'continual'),0);
  assert.equal(treatWoundsCooldown(second,'ordinary'),50);
  assert.equal(treatWoundsCooldown(JSON.parse(JSON.stringify(second)),'ordinary'),50);
  assert.equal(treatWoundsCooldown({...second,treatWoundsUntil:undefined},'ordinary'),50);
  assert.equal(treatWoundsCooldown(takeDailyRest(second,'rest'),'ordinary'),0);
});
test('Ward Medic capacity is rank-gated and rejects duplicate or immune patients before spending time',()=>{
  const medic=(rank:number,ward:boolean)=>({skills:{medicine:{profRank:rank}},feats:ward?[{name:'Ward Medic'}]:[]}) as unknown as Parameters<typeof wardMedicCapacity>[0];
  assert.deepEqual([0,2,4,6,8].map(rank=>wardMedicCapacity(medic(rank,true))),[0,1,2,4,8]);
  assert.equal(wardMedicCapacity(medic(8,false)),1);
  const clock=newRestClock(), expert=medic(4,true);
  assert.equal(canTreatWoundsTargets(clock,expert,['a','b']),true);
  assert.equal(canTreatWoundsTargets(clock,expert,['a','a']),false);
  assert.equal(canTreatWoundsTargets(clock,expert,['a','b','c']),false);
  assert.equal(canTreatWoundsTargets(clock,expert,[]),false);
  assert.equal(canTreatWoundsTargets(logTreatWounds(clock,'b','treated'),expert,['a','b']),false);
  const end=takeShortRest(clock,'ward');
  const result=['a','b'].reduce((c,id)=>logTreatWounds(c,id,'ward',clock.totalMinutes,60),end);
  assert.equal(result.totalMinutes,10);
  assert.equal(result.shortRestsToday,1);
  assert.equal(treatWoundsCooldown(result,'a'),50);
  assert.equal(treatWoundsCooldown(result,'b'),50);
});

import {assuranceResult,canUseRiskySurgery,godlessHealingBonus,treatWoundsDegree} from '../src/lib/rules/exploration/medicineFeats';
test('Assurance is skill-specific, uses proficiency only and no natural die adjustment',()=>{
 const owner={feats:[{name:'Assurance',extra:'Medicine'}]};
 assert.equal(assuranceResult(owner,'medicine',3,4),17);
 assert.equal(assuranceResult(owner,'medicine',3,0),undefined);
 assert.equal(assuranceResult(owner,'athletics',3,4),undefined);
 assert.equal(assuranceResult({feats:[{name:'Assurance'}]},'medicine',3,4),undefined);
 assert.equal(assuranceResult({feats:[{name:'Assurance (Medicine)'}]},'medicine',3,2),15);
 assert.deepEqual(treatWoundsDegree('assurance',99,15,undefined,15),{total:15,degree:'success'});
 assert.deepEqual(treatWoundsDegree('assurance',-99,20,undefined,15),{total:15,degree:'failure'});
 assert.throws(()=>treatWoundsDegree('assurance',0,15),/Missing Assurance/);
});
test('Risky Surgery upgrades only success and requires an explicit owned feat and safe adapter HP',()=>{
 const owner={feats:[{name:'Risky Surgery'}]};
 assert.equal(canUseRiskySurgery(owner,2,9),true);
 assert.equal(canUseRiskySurgery(owner,2,8),false);
 assert.equal(canUseRiskySurgery(owner,0,20),false);
 assert.equal(canUseRiskySurgery({feats:[]},4,20),false);
 assert.deepEqual(treatWoundsDegree('risky-surgery',5,15,8),{total:15,degree:'criticalSuccess'});
 assert.deepEqual(treatWoundsDegree('risky-surgery',5,15,7),{total:14,degree:'failure'});
 assert.deepEqual(treatWoundsDegree('risky-surgery',12,15,1),{total:15,degree:'failure'});
 assert.deepEqual(treatWoundsDegree('normal',5,15,10),{total:15,degree:'success'});
});
test('Godless Healing adds five on successful treatment only, owned by the patient',()=>{
 const owner={feats:[{name:'Godless Healing'}]};
 assert.equal(godlessHealingBonus(owner,'success'),5);
 assert.equal(godlessHealingBonus(owner,'criticalSuccess'),5);
 assert.equal(godlessHealingBonus(owner,'failure'),0);
 assert.equal(godlessHealingBonus(owner,'criticalFailure'),0);
 assert.equal(godlessHealingBonus({feats:[]},'success'),0);
});

test('Assurance works for a Medicine check at any eligible DC, even when the fixed result cannot succeed',()=>{
 const owner={feats:[{name:'Assurance (Medicine)'}]};
 const fixed=assuranceResult(owner,'medicine',3,4);
 assert.equal(fixed,17);
 assert.equal(treatWoundsDegree('assurance',-20,15,undefined,fixed).degree,'success');
 assert.equal(treatWoundsDegree('assurance',20,20,undefined,fixed).degree,'failure');
 assert.equal(treatWoundsDegree('assurance',20,30,undefined,fixed).degree,'criticalFailure');
});

import {battleMedicineImmune,recordBattleMedicineImmunity} from '../src/lib/rules/exploration/medicineFeats';
import {battleMedicineEncounterRounds,settleBattleMedicineClock} from '../src/lib/restTracking';
test('Godless Healing one-hour immunity belongs to the patient and is medic-specific',()=>{
 const patient={id:'patient',feats:[{name:'Godless Healing'}]},normal={id:'normal',feats:[]};
 const medic=recordBattleMedicineImmunity({},patient,4);
 assert.deepEqual(medic.battleMedicineUsedOn,[]);
 assert.equal(medic.battleMedicineUntilRound.patient,604);
 assert.equal(battleMedicineImmune(medic,'patient',603),true);
 assert.equal(battleMedicineImmune(medic,'patient',604),false);
 assert.equal(battleMedicineImmune({},'patient',603),false);
 assert.deepEqual(recordBattleMedicineImmunity(medic,patient,5),medic);
 assert.equal(recordBattleMedicineImmunity(medic,patient,604).battleMedicineUntilRound.patient,1204);
 const both=recordBattleMedicineImmunity(medic,normal,4);
 assert.equal(battleMedicineImmune(both,'normal',900),true);
 assert.deepEqual(recordBattleMedicineImmunity({battleMedicineUsedOn:['patient']},patient,4).battleMedicineUsedOn,['patient']);
});
test('Forensic Medicine records the same precise one-hour immunity as patient feats',()=>{
 const patient={id:'patient',feats:[]};
 const investigator={className:'Investigator',playerSubclass:'Forensic Medicine'};
 const first=recordBattleMedicineImmunity(investigator,patient,7);
 assert.deepEqual(first.battleMedicineUsedOn,[]);
 assert.equal(first.battleMedicineUntilRound.patient,607);
 assert.equal(battleMedicineImmune(first,'patient',606),true);
 assert.equal(battleMedicineImmune(first,'patient',607),false);
 assert.deepEqual(recordBattleMedicineImmunity({...investigator,...first},patient,8),first);
 assert.equal(recordBattleMedicineImmunity({...investigator,...first},patient,607).battleMedicineUntilRound.patient,1207);
 assert.deepEqual(recordBattleMedicineImmunity({className:'Rogue',playerSubclass:'Forensic Medicine'},patient,7).battleMedicineUsedOn,['patient']);
 const start=advanceMinutes(newRestClock(),20);
 const clock=settleBattleMedicineClock(advanceMinutes(start,10),start.totalMinutes,{patient:{investigator:first.battleMedicineUntilRound.patient}});
 assert.deepEqual(battleMedicineEncounterRounds(clock,'patient'),{investigator:507});
 assert.deepEqual(battleMedicineEncounterRounds(advanceMinutes(clock,51),'patient'),{});
});
test('Timed Battle Medicine immunity survives save and encounters without restarting',()=>{
 const start=advanceMinutes(newRestClock(),20);
 const end=advanceMinutes(start,10);
 const clock=settleBattleMedicineClock(end,start.totalMinutes,{patient:{medic:604,other:601}});
 const loaded=JSON.parse(JSON.stringify(clock)) as typeof clock;
 assert.deepEqual(battleMedicineEncounterRounds(loaded,'patient'),{medic:504,other:501});
 const nextEnd=advanceMinutes(loaded,10);
 const next=settleBattleMedicineClock(nextEnd,loaded.totalMinutes,{patient:battleMedicineEncounterRounds(loaded,'patient')});
 assert.deepEqual(next.battleMedicineUntilTick,clock.battleMedicineUntilTick);
 assert.deepEqual(battleMedicineEncounterRounds(advanceMinutes(next,40),'patient'),{medic:4});
 assert.deepEqual(battleMedicineEncounterRounds(advanceMinutes(next,41),'patient'),{});
 assert.deepEqual(battleMedicineEncounterRounds(takeDailyRest(next,'rest'),'patient'),{});
});

import {resolveSkillAssurance} from '../src/lib/rules/exploration/medicineFeats';
test('combat Assurance uses only chosen proficiency; fixed check has no natural roll or reroll field',()=>{
 const actor={level:3,skillRanks:{athletics:4,acrobatics:2},feats:[{name:'Assurance (Athletics)'}]};
 assert.deepEqual(resolveSkillAssurance(actor,'athletics',17),{total:17,degree:'success'});
 assert.deepEqual(resolveSkillAssurance(actor,'athletics',27),{total:17,degree:'criticalFailure'});
 assert.deepEqual(resolveSkillAssurance(actor,'athletics',7),{total:17,degree:'criticalSuccess'});
 assert.equal(resolveSkillAssurance(actor,'acrobatics',15),undefined);
 assert.equal(resolveSkillAssurance({...actor,skillRanks:{athletics:0}},'athletics',15),undefined);
 assert.equal(resolveSkillAssurance(actor,'athletics',NaN),undefined);
});

test('movement Assurance fixed totals respect selected skill and rank',()=>{
 const climber={level:3,skillRanks:{athletics:2,acrobatics:4},feats:[{name:'Assurance (Athletics)'},{name:'Assurance (Acrobatics)'}]};
 assert.deepEqual(resolveSkillAssurance(climber,'athletics',15),{total:15,degree:'success'});
 assert.deepEqual(resolveSkillAssurance(climber,'acrobatics',18),{total:17,degree:'failure'});
 assert.equal(resolveSkillAssurance({...climber,feats:[{name:'Assurance (Athletics)'}]},'acrobatics',18),undefined);
});

import {canUseNaturalMedicine,medicineHealingBonus,shortBattleMedicineImmunity} from '../src/lib/rules/exploration/medicineFeats';
test('Natural Medicine substitutes trained Nature only for single-target Treat Wounds',()=>{
 const natural={skills:{nature:{profRank:4},medicine:{profRank:0}},feats:[{name:'Natural Medicine'},{name:'Assurance (Nature)'}]} as unknown as Parameters<typeof canTreatWoundsTargets>[1];
 const clock=newRestClock();
 assert.equal(canTreatWoundsTargets(clock,natural,['a'],'nature'),true);
 assert.equal(canTreatWoundsTargets(clock,natural,['a'],'medicine'),false);
 assert.equal(canTreatWoundsTargets(clock,natural,['a','b'],'nature'),false);
 assert.equal(canTreatWoundsTargets(logTreatWounds(clock,'a','treated'),natural,['a'],'nature'),false);
 assert.equal(canUseNaturalMedicine(natural,0),false);
 assert.equal(canUseNaturalMedicine({feats:[]},4),false);
 const fixed=assuranceResult(natural,'nature',3,4);
 assert.deepEqual(treatWoundsDegree('nature-assurance',99,15,undefined,fixed),{total:17,degree:'success'});
 assert.equal(treatWoundsDegree('nature',5,15,10).degree,'success');
});
import {runMedicRecoveryCases} from './medic-recovery.cases';
runMedicRecoveryCases();
test('Robust Health grants patient-level circumstance healing and shared one-hour immunity',()=>{
 const robust={id:'robust',level:3,feats:[{name:'Robust Health'}]};
 assert.equal(medicineHealingBonus(robust,'success'),3);
 const pinned={...robust,feats:[{name:'Robust Health',category:'General' as const,level:3,publishedFeatSourceId:'feats:yTLGclKtWVFZLKIz'}]};
 assert.equal(medicineHealingBonus(pinned,'success'),3);
 const unrelated={...pinned,feats:[{...pinned.feats[0],publishedFeatSourceId:'feats:other'}]};
 assert.equal(medicineHealingBonus(unrelated,'success'),0);
 assert.equal(shortBattleMedicineImmunity(unrelated),false);
 assert.equal(medicineHealingBonus(robust,'criticalSuccess',5),5);
 assert.equal(medicineHealingBonus(robust,'failure'),0);
 assert.equal(medicineHealingBonus({...robust,level:2},'success'),0);
 assert.equal(medicineHealingBonus({...robust,level:10},'success'),10);
 assert.equal(medicineHealingBonus({...robust,feats:[...robust.feats,{name:'Godless Healing'}]},'success'),8);
 assert.equal(shortBattleMedicineImmunity(robust),true);
 const recorded=recordBattleMedicineImmunity({},robust,3);
 assert.equal(recorded.battleMedicineUntilRound.robust,603);
 assert.equal(battleMedicineImmune(recorded,robust.id,603),false);
});

import './rest-quick-repair.cases';

import {settleNightlyVitality,settleTreatmentVitality,restClearsWounded} from '../src/lib/rules/integration/sessionVitality';
const patientVital={maxHp:20,level:2};
const lastingVital=[{name:'Drained' as const,value:2,sourceId:'a'},{name:'Doomed' as const,value:1},{name:'Wounded' as const,value:1}];
assert.equal(settleTreatmentVitality(patientVital,10,lastingVital,20,0,true).hp,16);
assert.equal(restClearsWounded(patientVital,16,lastingVital,10),true);
assert.equal(settleNightlyVitality(patientVital,10,lastingVital,20).hp,18);
assert.deepEqual(settleNightlyVitality(patientVital,10,lastingVital,20).conditions,[{name:'Drained',value:1,sourceId:'a'}]);

import {gameTimeTicks,encounterMinutes,formatDuration} from '../src/lib/restTracking';
test('six-second encounter clock composes with exploration, rest and medicine expiry',()=>{
 let clock=advanceMinutes(newRestClock(),encounterMinutes(3));
 assert.equal(clock.totalMinutes,.3);assert.equal(formatDuration(clock.totalMinutes),'18 sec');
 for(let i=0;i<7;i++)clock=advanceMinutes(clock,encounterMinutes(1));
 assert.equal(clock.totalMinutes,1);assert.equal(gameTimeTicks(clock.totalMinutes),10);
 const start=advanceMinutes(clock,encounterMinutes(7));
 const end=advanceMinutes(start,encounterMinutes(3));
 const settled=settleBattleMedicineClock(end,start.totalMinutes,{patient:{medic:601}});
 assert.deepEqual(battleMedicineEncounterRounds(settled,'patient'),{medic:598});
 assert.deepEqual(battleMedicineEncounterRounds(advanceMinutes(settled,59.7),'patient'),{});
 const recovery=takeShortRest(end,'rest');
 const treated=logTreatWounds(recovery,'patient','treated',end.totalMinutes,60);
 assert.equal(treatWoundsCooldown(treated,'patient'),50);
 assert.equal(treatWoundsCooldown(advanceMinutes(treated,50),'patient'),0);
 assert.equal(takeDailyRest(treated,'daily').minutesSinceDailyPrep,0);
 assert.throws(()=>encounterMinutes(0));assert.throws(()=>advanceMinutes(clock,-1));
 assert.throws(()=>advanceMinutes(clock,.01));
 const restored=JSON.parse(JSON.stringify(advanceMinutes(newRestClock(),encounterMinutes(13))));
 assert.equal(gameTimeTicks(restored.totalMinutes),13);
});


import {sceneTravel,mapTravelMinutes,hotspotMinutes,dialogueMinutes,initialSessionClock,utilityCastMinutes,remainingLeadMinutes} from '../src/lib/campaigns/explorationTime';
import {withStarstoneTiming} from '../src/data/campaigns/starstone/timing';
test('scene travel respects edge overrides, same-room transitions and repeat visits',()=>{
 const from={id:'node-cairnlands-approach',type:'exploration',location:'Siege Tower Seven, The Cairnlands'} as SessionNode;
 const to={id:'node-tower-cellar-conv',type:'conversation',location:'Upper Antechamber Stair, Siege Tower Seven'} as SessionNode;
 const timed=withStarstoneTiming({[from.id]:{...from,hotspots:[]} as SessionNode,[to.id]:{...to,turns:{}} as SessionNode});
 assert.equal(sceneTravel(timed[from.id],timed[to.id],false).minutes,2);
 assert.equal(sceneTravel(timed[from.id],timed[to.id],true).minutes,2);
 assert.equal(sceneTravel(from,{...to,travelFromMinutes:{[from.id]:0}},true).minutes,0);
 assert.equal(sceneTravel(from,{...to,location:from.location},true).minutes,0.1);
 assert.equal(sceneTravel(from,from,true).minutes,0);
 const arrival={id:'arrival',type:'exploration',location:'Coast',travelMinutes:240} as SessionNode;
 assert.equal(initialSessionClock({nodes:{arrival},startNodeId:'arrival'}).totalMinutes,240);
});
test('exploration activity and map walking time use six-second increments',()=>{
 const cfg={widthFt:250,heightFt:100};
 assert.equal(mapTravelMinutes({x:0,y:0},{x:100,y:0},cfg,25),2);
 assert.equal(mapTravelMinutes({x:0,y:0},{x:100,y:0},cfg,20),2.5);
 assert.equal(mapTravelMinutes({x:0,y:0},{x:0,y:0},cfg,20),0);
 assert.equal(hotspotMinutes({label:'Search the chamber'} as any),10);
 assert.equal(hotspotMinutes({skill:'arcana'} as any),.1);
 assert.equal(hotspotMinutes({timeMinutes:3} as any),3);
 assert.equal(dialogueMinutes({skill:'diplomacy'}),1);
 assert.equal(utilityCastMinutes({actions:2}),.1);
 assert.equal(utilityCastMinutes({actions:2},10),10);
});
test('lead reservation is a minimum total, not duplicate time',()=>{
 const window={hubId:'hub',leadId:'lead',startedAtMinutes:10,minimumMinutes:60};
 assert.equal(remainingLeadMinutes(window,35),35);
 assert.equal(remainingLeadMinutes(window,70),0);
 assert.equal(remainingLeadMinutes(window,95),0);
});

import './recovery-action-access.cases';

import './rest-skill-timing.cases';

// Fast Recovery is distinct from Dream May: Drained, not Doomed, improves.
import {classifyImportedFeat as recoveryFeat} from '../src/lib/pf2eCompendium';
test('Fast Recovery doubles nightly HP and reduces Drained without extra Doomed reduction',()=>{
 const pc={ancestry:'Human',heritage:'Versatile Human',level:3,maxHp:40,attributes:{str:0,dex:0,con:2,int:0,wis:0,cha:0},feats:[{...recoveryFeat('Fast Recovery','General',3),publishedFeatSourceId:'feats:N8Xz5fuW6o7GW124'}]};
 assert.equal(nightlyRestHp(pc),12);
 const conditions=[{name:'Drained' as const,value:2},{name:'Doomed' as const,value:2}];
 const result=settleNightlyVitality(pc,10,conditions,nightlyRestHp(pc));
 assert.equal(result.hp,22);
 assert.equal(result.maxHp,40);
 assert.deepEqual(result.conditions,[{name:'Doomed',value:1}]);
 assert.equal(nightlyRestHp({...pc,feats:[]}),6);
 assert.equal(nightlyRestHp({...pc,feats:pc.feats.map(f=>({...f,publishedFeatSourceId:'feats:wrong'}))}),6);
});

test('owned specialized familiar feats change the daily selectable ability budget',()=>{
 const feat=(name:string,level:number,source:string)=>({...recoveryFeat(name,'Class',level),publishedFeatSourceId:source});
 const undead=feat('Undead Familiar',1,'feats:IrR9DjX72s5RVCBs');
 const enhancedUndead=feat('Enhanced Undead Familiar',2,'feats:4aPFOrmMivmwyLUj');
 const glyph=feat('Glyph Familiar',1,'feats:jabzOhd6ltoiQLpz');
 const enhancedGlyph=feat('Enhanced Glyph Familiar',2,'feats:5NqVe7QureZyf6Yq');
 const pc={className:'Necromancer',level:2,feats:[undead],specials:[],companions:[]} as unknown as CharacterSheet;
 assert.equal(dailyPrepOptionsFor(pc).familiarAbilityCount,1);
 assert.ok(dailyPrepOptionsFor(pc).reminders.some(r=>r.includes('add the familiar')));
 assert.equal(familiarAbilityCountFor({...pc,feats:[undead,enhancedUndead]}),3);
 assert.equal(familiarAbilityCountFor({...pc,level:1,feats:[undead,enhancedUndead]}),1);
 assert.equal(familiarAbilityCountFor({...pc,feats:[enhancedUndead]}),2);
 assert.equal(familiarAbilityCountFor({...pc,feats:[undead,{...enhancedUndead,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]}),1);
 const rune={...pc,className:'Runesmith',feats:[glyph]};
 assert.equal(dailyPrepOptionsFor(rune).familiarAbilityCount,1);
 assert.equal(familiarAbilityCountFor({...rune,feats:[glyph,enhancedGlyph]}),2);
 assert.equal(familiarAbilityCountFor({...pc,className:'Fighter',feats:[undead,enhancedUndead]}),2);
 assert.equal(familiarAbilityCountFor({...pc,feats:[{...undead,id:'legacy-undead',publishedFeatSourceId:undefined,sourceLink:undefined}]}),1);
});

import {treatWoundsHealDice,MAGIC_HANDS_ID} from '../src/lib/rules/exploration/medicineFeats';
test('Magic Hands upgrades Medicine Treat Wounds dice to d10s and adds level status bonus',()=>{
 const cleric={level:6,feats:[{name:'Magic Hands',publishedFeatSourceId:MAGIC_HANDS_ID}]};
 assert.deepEqual(treatWoundsHealDice(cleric,'success','medicine'),{formula:'2d10',statusBonus:6});
 assert.deepEqual(treatWoundsHealDice(cleric,'criticalSuccess','medicine'),{formula:'4d10',statusBonus:6});
 assert.deepEqual(treatWoundsHealDice(cleric,'failure','medicine'),{formula:'',statusBonus:0});
 assert.deepEqual(treatWoundsHealDice(cleric,'success','nature'),{formula:'2d8',statusBonus:0});
 assert.deepEqual(treatWoundsHealDice({...cleric,level:5},'success','medicine'),{formula:'2d8',statusBonus:0});
 assert.deepEqual(treatWoundsHealDice({level:6,feats:[]},'success','medicine'),{formula:'2d8',statusBonus:0});
});
import './restorative-device.cases';
