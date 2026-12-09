import assert from 'node:assert/strict';
import {chapterEntryRecovery,captureChapterRecovery,restClockValid,chapterEntryConditions} from '../src/lib/campaigns/chapterRecovery';
import {newRestClock,advanceMinutes,logTreatWounds,takeDailyRest,treatWoundsCooldown,battleMedicineEncounterRounds,battleMedicineActive} from '../src/lib/restTracking';
import {campaignElapsedSeconds,completeSessionGameTime} from '../src/lib/campaigns/campaignElapsedTime';
import type {CampaignState,CompletedSessionRecord,SessionModule} from '../src/types/pf2e';
export function checkChapterRecovery(campaign:CampaignState){
 const party=campaign.roster.slice(0,2),[patient,medic]=party.map(pc=>pc.id),key=JSON.stringify([patient,medic]);
 const session={nodes:{start:{type:'exploration',travelMinutes:10,title:'Opening journey'}},startNodeId:'start'} as unknown as SessionModule;
 const old={...logTreatWounds(advanceMinutes(newRestClock(),950),patient,'Treatment',940,60),day:3,shortRestsToday:2,forensicMedicineUntil:{[key]:980},battleMedicineUntilTick:{[patient]:{[medic]:9800}}};
 const record={sessionId:'prior',sessionNumber:1,gameTime:completeSessionGameTime(old),recoveryState:captureChapterRecovery(old,{[patient]:[medic]})} as CompletedSessionRecord;
 const prior={...campaign,completedSessions:[record],activeSessionId:'next'};
 const entry=chapterEntryRecovery(JSON.parse(JSON.stringify(prior)),session,party);
 assert.equal(entry.clock.totalMinutes,10);
 assert.equal(entry.clock.minutesSinceDailyPrep,960);
 assert.equal(entry.clock.day,3);
 assert.equal(entry.clock.shortRestsToday,2);
 assert.equal(treatWoundsCooldown(entry.clock,patient),40);
 assert.equal(battleMedicineActive(entry.clock,patient,medic),true);
 assert.equal(battleMedicineEncounterRounds(entry.clock,patient)[medic],201);
 assert.deepEqual(entry.battleMedicineImmunity,{[patient]:[medic]});
 assert.ok(chapterEntryConditions(party,entry.clock)[patient].some(c=>c.name==='Fatigued'));
 assert.equal(campaignElapsedSeconds(prior,{sessionId:'next',clock:entry.clock}),960*60);
 const rested=takeDailyRest(entry.clock,'Rest');
 assert.equal(rested.day,4);assert.equal(rested.minutesSinceDailyPrep,0);
 assert.equal(treatWoundsCooldown(rested,patient),0);
 const next=chapterEntryRecovery({...prior,completedSessions:[{...record,gameTime:{...record.gameTime!,downtimeDays:1}}]},session,party);
 assert.deepEqual(next.battleMedicineImmunity,{});
 assert.equal(treatWoundsCooldown(next.clock,patient),0);
 assert.deepEqual(battleMedicineEncounterRounds(next.clock,patient),{});
 assert.equal(next.clock.minutesSinceDailyPrep,960); // downtime is not a daily-preparation receipt
 assert.equal(restClockValid({...entry.clock,totalMinutes:-1}),false);
 assert.throws(()=>chapterEntryRecovery({...prior,completedSessions:[{...record,recoveryState:{...record.recoveryState!,clock:{...old,day:0}}}]},session,party),/Invalid committed/);
}
