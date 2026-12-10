import assert from 'node:assert/strict';
import { earnIncomeDailyGp, runEarnIncomeCheck, trainedIncomeSkills } from '../src/lib/campaigns/earnIncome';
import type { CharacterSheet } from '../src/types/pf2e';

// Player Core Table 4-2, including the high-level rows and the special
// "20 (critical success)" row.
assert.equal(earnIncomeDailyGp(10, 4, 'success'), 5);
assert.equal(earnIncomeDailyGp(16, 8, 'success'), 40);
assert.equal(earnIncomeDailyGp(20, 2, 'failure'), 8);
assert.equal(earnIncomeDailyGp(19, 6, 'criticalSuccess'), 150);
assert.equal(earnIncomeDailyGp(20, 8, 'criticalSuccess'), 300);
assert.equal(earnIncomeDailyGp(3, 2, 'criticalFailure'), 0);
// Earn Income requires training.
assert.equal(earnIncomeDailyGp(1, 0, 'success'), 0);
assert.equal(earnIncomeDailyGp(1, 0, 'failure'), 0);

// Pin the d20 to a natural 11 so a natural 1 (one degree worse) can't make
// the fixed-modifier assertions below fail 5% of the time.
const realRandom = Math.random;
Math.random = () => 0.5;
const pc = { id: 'pc', name: 'Valeros', level: 9, skills: { crafting: { modifier: 100, profRank: 4 } } } as unknown as CharacterSheet;
const high = runEarnIncomeCheck(pc, 'crafting', 9, 2, 1);
assert.equal(high.dc, 26, 'a level 9 task uses the level 9 DC instead of being clamped to 7');
assert.equal(high.degree, 'criticalSuccess');
assert.equal(high.dailyGp, 5, 'crit at task 9 pays the expert level 10 rate');
assert.equal(high.totalGp, 10);
const assured={...pc,feats:[{name:'Assurance (Crafting)'}],persistentConditions:[{name:'Frightened',value:2}]} as unknown as CharacterSheet;
assert.equal(runEarnIncomeCheck(assured,'crafting',9,1,1).modifier,98);
const fixed=runEarnIncomeCheck(assured,'crafting',9,1,1,true);
assert.equal(fixed.total,23);
assert.equal(fixed.naturalRoll,0);
assert.throws(()=>runEarnIncomeCheck(pc,'crafting',9,1,1,true));
const capped = runEarnIncomeCheck(pc, 'crafting', 15, 1, 1);
assert.equal(capped.dc, 26, 'task level cannot exceed the character level');
const bard = { id: 'b', name: 'Lem', level: 3, skills: { crafting: { modifier: 1, profRank: 0 }, performance: { modifier: 9, profRank: 4 }, athletics: { modifier: 12, profRank: 6 } },
  lores: [{ name: 'Theater Lore', modifier: 7, profRank: 2 }, { name: 'Sailing Lore', modifier: 1, profRank: 0 }] } as unknown as CharacterSheet;
// Only trained Crafting, Performance and Lore can Earn Income.
assert.deepEqual(trainedIncomeSkills(bard).map((s) => s.key), ['performance', 'lore:0']);
const lore = runEarnIncomeCheck(bard, 'lore:0', 2, 1, 1);
assert.equal(lore.modifier, 7);
assert.match(lore.record.summary, /Theater Lore/);
assert.equal(runEarnIncomeCheck(bard, 'lore:1', 2, 1, 1).dailyGp, 0, 'untrained Lore earns nothing');
console.log('Earn Income table and training requirement passed');

import { vaultResaleGp } from '../src/lib/campaigns/earnIncome';
// Items sell for half price with no 1 gp floor.
assert.equal(vaultResaleGp({ gpValue: 0.5 }), 0.25);
assert.equal(vaultResaleGp({ gpValue: 3 }), 1.5);
assert.equal(vaultResaleGp({ gpValue: 0.03 }), 0.01);
console.log('Half-price resale passed');
Math.random = realRandom;

import {resolveEarnIncomeTask} from '../src/lib/rules/exploration/earnIncome';
const job={taskLevel:5,proficiency:4 as const,modifier:8,dc:20,requestedDays:8,availableDays:3};
let dieCalls=0;
const success=resolveEarnIncomeTask(job,()=>{dieCalls++;return 12;});
assert.equal(success.daysSpent,3);assert.equal(success.totalGp,3);assert.equal(dieCalls,1);
const fired=resolveEarnIncomeTask(job,()=>1);
assert.equal(fired.degree,'criticalFailure');assert.equal(fired.daysSpent,1);assert.equal(fired.jobEnded,true);assert.equal(fired.totalGp,0);
assert.equal(resolveEarnIncomeTask({...job,fixedTotal:20},()=>{throw Error('Unexpected roll');}).totalGp,3);
assert.equal(resolveEarnIncomeTask({...job,proficiency:0},()=>{throw Error('Untrained roll');}).daysSpent,0);
assert.throws(()=>resolveEarnIncomeTask({...job,requestedDays:0},()=>20));

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {incomeSkillData} from '../src/lib/campaigns/earnIncome';
const clever={...bard,id:'clever-income',level:5,attributes:{int:2,cha:1},
 skills:{...bard.skills,crafting:{modifier:2,profRank:0},performance:{modifier:1,profRank:0}},
 lores:[{name:'Sailing Lore',modifier:2,profRank:0}],feats:[classifyImportedFeat('Clever Improviser','Ancestry',5)]} as unknown as CharacterSheet;
assert.deepEqual(trainedIncomeSkills(clever).map(s=>[s.key,s.modifier,s.profRank]),[['crafting',6,0],['lore:0',6,0],['performance',5,0]]);
assert.equal(incomeSkillData(clever,'lore:1'),undefined);
assert.equal(incomeSkillData({...clever,feats:[]},'crafting')?.eligible,false);
assert.equal(incomeSkillData({...clever,feats:[classifyImportedFeat('Untrained Improvisation','General',3)]},'crafting')?.eligible,false);
const permitted={...job,proficiency:0 as const,modifier:6,untrainedActionPermission:true as const};
assert.equal(resolveEarnIncomeTask(permitted,()=>14).totalGp,2.7);
assert.equal(resolveEarnIncomeTask(permitted,()=>15).dailyGp,.9);
assert.equal(resolveEarnIncomeTask(permitted,()=>20).dailyGp,1.5);
assert.equal(resolveEarnIncomeTask({...permitted,dc:16},()=>20).dailyGp,1.5);
assert.equal(resolveEarnIncomeTask(permitted,()=>10).dailyGp,.2);
assert.equal(resolveEarnIncomeTask(permitted,()=>1).daysSpent,1);
assert.throws(()=>resolveEarnIncomeTask({...permitted,fixedTotal:20},()=>20));
Math.random=()=>.65;
try{
 const result=runEarnIncomeCheck(clever,'crafting',1,2,1);
 assert.equal(result.modifier,6);
 assert.ok(result.totalGp>0);
 assert.equal(result.record.daysSpent,2);
 assert.equal(clever.skills.crafting.profRank,0);
 assert.equal(runEarnIncomeCheck({...clever,feats:[]},'crafting',1,2,1).record.daysSpent,0);
}finally{Math.random=realRandom;}

// The owned Lore skill feat modifies the normal campaign income settlement.
const professional={...bard,level:5,lores:[{name:'Theater Lore',modifier:8,profRank:4}],feats:[classifyImportedFeat('Experienced Professional','Skill',1)]} as CharacterSheet;
assert.equal(professional.feats[0].publishedFeatSourceId,'feats:sMm0UfYxEPpq2Yzd');
Math.random=()=>0;
try{
 const protectedJob=runEarnIncomeCheck(professional,'lore:0',5,3,1);
 assert.equal(protectedJob.degree,'failure');
 assert.equal(protectedJob.dailyGp,.2);
 assert.equal(protectedJob.record.daysSpent,3);
 assert.equal(protectedJob.totalGp,.6);
 assert.equal(runEarnIncomeCheck({...professional,feats:[]},'lore:0',5,3,1).degree,'criticalFailure');
 Math.random=()=>.5;
 const failedJob=runEarnIncomeCheck(professional,'lore:0',5,3,1);
 assert.equal(failedJob.degree,'failure');
 assert.equal(failedJob.dailyGp,.4);
 assert.equal(failedJob.totalGp,1.2);
 assert.equal(runEarnIncomeCheck({...professional,lores:[{...professional.lores[0],profRank:2}]},'lore:0',5,3,1).dailyGp,.2);
 assert.equal(runEarnIncomeCheck({...professional,feats:[]},'lore:0',5,3,1).dailyGp,.2);
 assert.equal(runEarnIncomeCheck({...professional,skills:{...professional.skills,performance:{modifier:8,profRank:4}}},'performance',5,3,1).dailyGp,.2);
}finally{Math.random=realRandom;}

// Bargain Hunter adds a real Lodge income choice, with actual training and
// exact owned source. The existing payout, time and Assurance paths apply.
const merchant={...bard,level:3,skills:{...bard.skills,diplomacy:{modifier:9,profRank:4 as const}},feats:[classifyImportedFeat('Bargain Hunter','Skill',1),classifyImportedFeat('Assurance (Diplomacy)','Skill',1)]} as CharacterSheet;
assert.equal(merchant.feats[0].publishedFeatSourceId,'feats:5nc5ridFBfYpn2Om');
assert.ok(trainedIncomeSkills(merchant).some(s=>s.key==='diplomacy'));
assert.equal(incomeSkillData({...merchant,feats:[]},'diplomacy'),undefined);
assert.equal(incomeSkillData({...merchant,skills:{...merchant.skills,diplomacy:{modifier:1,profRank:0}}},'diplomacy'),undefined);
Math.random=()=>.5;
try{
 const result=runEarnIncomeCheck(merchant,'diplomacy',2,2,1);
 assert.equal(result.degree,'success');assert.equal(result.totalGp,.6);assert.equal(result.record.daysSpent,2);
 assert.match(result.record.summary,/Diplomacy/);
 assert.equal(runEarnIncomeCheck(merchant,'diplomacy',2,1,1,true).total,17);
 assert.equal(runEarnIncomeCheck({...merchant,feats:[]},'diplomacy',2,2,1).record.daysSpent,0);
}finally{Math.random=realRandom;}
