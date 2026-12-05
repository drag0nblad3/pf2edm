import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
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
} from '../src/lib/restTracking';
import { SessionNode } from '../src/types/pf2e';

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
