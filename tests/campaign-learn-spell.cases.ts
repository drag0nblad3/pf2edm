import assert from 'node:assert/strict';
import {resolveLearnSpell} from '../src/lib/rules/exploration/learnSpell';
import {prepareLearnSpell,settleLearnSpell,spellLearningChoices} from '../src/lib/campaigns/learnSpell';
import {getDowntimeBudget} from '../src/lib/campaignDowntime';
import type {CampaignState,CharacterSheet} from '../src/types/pf2e';
assert.equal(resolveLearnSpell(1,8,()=>10).costCopper,200);
assert.equal(resolveLearnSpell(1,8,()=>20).costCopper,100);
assert.equal(resolveLearnSpell(2,8,()=>5).costCopper,0);
assert.equal(resolveLearnSpell(2,8,()=>1).costCopper,300);
const wizard={id:'wizard',name:'Wizard',className:'Wizard',level:3,currentHp:20,attributes:{int:4},skills:{arcana:{modifier:9,profRank:2}},
 feats:[],spellcasters:[{name:'Wizard',castingSource:'class',castingType:'prepared',preparationAccess:'known',tradition:'arcane',slotsMax:{1:3,2:2},slotsUsed:{},spells:[],preparedSlots:{1:[],2:[]}}]} as unknown as CharacterSheet;
const campaign={id:'learning',activePartyIds:['wizard'],activeSessionId:null,roster:[wizard],sessions:[{sessionNumber:1,downtimeDays:4}],completedSessions:[{sessionNumber:1,gameTime:{elapsedSeconds:60,downtimeDays:0}}],treasuryGp:100,downtimeLog:[]} as unknown as CampaignState;
const option=spellLearningChoices(wizard).find(s=>s.rank===1)!;
assert.ok(option);
const plan=prepareLearnSpell(campaign,wizard.id,option.sourceId,()=>20,'2026-12-09')!;
assert.ok(plan);
const learned=settleLearnSpell(campaign,plan);
assert.equal(learned.roster[0].spellcasters[0].spells[0].publishedSpellSourceId,option.sourceId);
assert.deepEqual(learned.roster[0].spellcasters[0].preparedSlots,wizard.spellcasters[0].preparedSlots);
assert.equal(learned.treasuryGp,99);
assert.equal(getDowntimeBudget(learned,learned.roster[0]).remaining,3);
assert.equal(settleLearnSpell(learned,plan),learned);
const failedPlan=prepareLearnSpell(campaign,wizard.id,option.sourceId,()=>1,'2026-12-09')!;
const failed=settleLearnSpell(campaign,failedPlan);
assert.equal(failed.roster[0].failedSpellLearning?.[option.sourceId],3);
assert.equal(failed.treasuryGp,99);
assert.equal(prepareLearnSpell(failed,wizard.id,option.sourceId,()=>20,'2026-12-09'),undefined);
assert.ok(spellLearningChoices({...failed.roster[0],level:4}).some(s=>s.sourceId===option.sourceId));
assert.equal(spellLearningChoices({...wizard,className:'Sorcerer'}).length,0);
assert.equal(prepareLearnSpell({...campaign,treasuryGp:0},wizard.id,option.sourceId,()=>{throw Error('unfunded attempt');},'2026-12-09'),undefined);

import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
for(const pc of createStarterRoster(1).filter(p=>p.id==='iconic-ezren'||p.id==='iconic-feiya')){
 const option=spellLearningChoices(pc).find(s=>s.rank===1)!;
 assert.ok(option,pc.name+' must be able to learn from the main prepared book');
 const c={...campaign,roster:[pc],activePartyIds:[pc.id]};
 const plan=prepareLearnSpell(c,pc.id,option.sourceId,()=>20,'2026-12-10')!;
 assert.ok(plan);
 const next=settleLearnSpell(c,plan);
 assert.ok(next.roster[0].spellcasters[0].spells.some(s=>s.publishedSpellSourceId===option.sourceId));
 assert.equal(spellLearningChoices({...pc,spellcasters:[...pc.spellcasters,...pc.spellcasters]}).length,0);
}

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const shorthand=classifyImportedFeat('Magical Shorthand','Skill',2);
assert.equal(shorthand.publishedFeatSourceId,'feats:v7Bt6hjmzYnLFLeG');
const expert={...wizard,level:2,skills:{...wizard.skills,arcana:{modifier:8,profRank:4 as const}},feats:[shorthand]};
const expertCampaign={...campaign,roster:[expert]};
const ordinarySuccess=prepareLearnSpell(expertCampaign,expert.id,option.sourceId,()=>10,'2026-12-11')!;
assert.ok(ordinarySuccess);
const upgraded=settleLearnSpell(expertCampaign,ordinarySuccess);
assert.equal(upgraded.treasuryGp,99);
assert.match(upgraded.downtimeLog![0].summary,/10 min.*criticalSuccess/);
assert.equal(upgraded.roster[0].spellcasters[0].spells[0].publishedSpellSourceId,option.sourceId);
assert.equal(getDowntimeBudget(upgraded,upgraded.roster[0]).remaining,3);
const trainedOnly={...expert,skills:{...expert.skills,arcana:{modifier:8,profRank:2 as const}}};
const trainedCampaign={...campaign,roster:[trainedOnly]};
const trainedPlan=prepareLearnSpell(trainedCampaign,trainedOnly.id,option.sourceId,()=>10,'2026-12-11')!;
assert.equal(settleLearnSpell(trainedCampaign,trainedPlan).treasuryGp,98);
const noFeatCampaign={...expertCampaign,roster:[{...expert,feats:[]}]};
const noFeatPlan=prepareLearnSpell(noFeatCampaign,expert.id,option.sourceId,()=>10,'2026-12-11')!;
assert.equal(settleLearnSpell(noFeatCampaign,noFeatPlan).treasuryGp,98);

const prodigy={...wizard,feats:[classifyImportedFeat('Spellbook Prodigy','Class',1)]};
const prodigyCampaign={...campaign,roster:[prodigy]};
const prodigyPlan=prepareLearnSpell(prodigyCampaign,prodigy.id,option.sourceId,()=>1,'2026-12-12')!;
const protectedFailure=settleLearnSpell(prodigyCampaign,prodigyPlan);
assert.equal(protectedFailure.treasuryGp,100);
assert.match(protectedFailure.downtimeLog![0].summary,/\(failure\)/);


// Magical Shorthand retries use the learner's own committed game days.
const clockedCampaign={...expertCampaign,sessions:[{...campaign.sessions[0],downtimeDays:14}],completedSessions:[{...campaign.completedSessions[0],sessionId:'learning-session',gameTime:{elapsedSeconds:60,downtimeDays:0}}]};
const shorthandFailedPlan=prepareLearnSpell(clockedCampaign,expert.id,option.sourceId,()=>1,'2026-12-13')!;
const shorthandFailed=settleLearnSpell(clockedCampaign,shorthandFailedPlan);
assert.equal(shorthandFailed.roster[0].failedSpellLearningAtSeconds?.[option.sourceId],86460);
assert.equal(spellLearningChoices(shorthandFailed.roster[0],shorthandFailed).some(s=>s.sourceId===option.sourceId),false);
const waitDays=(days:number,personalDays=days)=>({...shorthandFailed,completedSessions:shorthandFailed.completedSessions.map(r=>({...r,gameTime:{elapsedSeconds:60,downtimeDays:days}})),roster:shorthandFailed.roster.map(p=>({...p,downtimeUsage:{sessionNumber:1,days:personalDays}}))});
const sixDays=waitDays(7);
assert.equal(prepareLearnSpell(sixDays,expert.id,option.sourceId,()=>{throw Error('too early');},'2026-12-13'),undefined);
const parallel=waitDays(8,1);
assert.equal(spellLearningChoices(parallel.roster[0],parallel).some(s=>s.sourceId===option.sourceId),false);
const week=waitDays(8);
assert.ok(spellLearningChoices(week.roster[0],week).some(s=>s.sourceId===option.sourceId));
assert.equal(spellLearningChoices(week.roster[0]).some(s=>s.sourceId===option.sourceId),false);
assert.equal(spellLearningChoices({...week.roster[0],feats:[]},week).some(s=>s.sourceId===option.sourceId),false);
assert.equal(spellLearningChoices(week.roster[0],{...week,completedSessions:week.completedSessions.map(r=>({...r,gameTime:undefined}))}).some(s=>s.sourceId===option.sourceId),false);
const retry=prepareLearnSpell(week,expert.id,option.sourceId,()=>20,'2026-12-13')!;
assert.ok(retry);
const retryLearned=settleLearnSpell(week,retry);
assert.ok(retryLearned.roster[0].spellcasters[0].spells.some(s=>s.publishedSpellSourceId===option.sourceId));
assert.equal(retryLearned.roster[0].failedSpellLearningAtSeconds?.[option.sourceId],undefined);
assert.equal(settleLearnSpell(retryLearned,retry),retryLearned);


// Magical Shorthand discount uses Earn Income at the learner's level, not the
// spell DC or normal critical-success half-price rule.
import {planDowntimeProject} from '../src/lib/campaigns/downtimeProjects';
const discountPlan=planDowntimeProject(clockedCampaign,expert.id,'Learn a Spell',2,JSON.stringify([option.sourceId,'shorthand']),()=>20,'2026-12-13')!;
assert.ok(discountPlan);
const discounted=discountPlan(clockedCampaign);
assert.equal(discounted.treasuryGp,99);
assert.equal(getDowntimeBudget(discounted,discounted.roster[0]).used,2);
assert.ok(discounted.roster[0].spellcasters[0].spells.some(s=>s.publishedSpellSourceId===option.sourceId));
assert.equal(discountPlan(discounted),discounted);
const broke={...clockedCampaign,treasuryGp:0};
const freePlan=prepareLearnSpell(broke,expert.id,option.sourceId,()=>20,'2026-12-13',10)!;
assert.ok(freePlan);
const free=settleLearnSpell(broke,freePlan);
assert.equal(free.treasuryGp,0);
assert.equal(getDowntimeBudget(free,free.roster[0]).used,4);
assert.ok(free.roster[0].spellcasters[0].spells.some(s=>s.publishedSpellSourceId===option.sourceId));
const poorPlan=prepareLearnSpell(broke,expert.id,option.sourceId,()=>1,'2026-12-13',10)!;
const poor=settleLearnSpell(broke,poorPlan);
assert.equal(getDowntimeBudget(poor,poor.roster[0]).used,1);
assert.equal(poor.treasuryGp,0);
assert.equal(poor.roster[0].spellcasters[0].spells.length,0);
assert.equal(prepareLearnSpell(broke,expert.id,option.sourceId,()=>{throw Error('unaffordable');},'2026-12-13',1),undefined);
assert.equal(prepareLearnSpell({...clockedCampaign,roster:[{...expert,feats:[]}]},expert.id,option.sourceId,()=>{throw Error('unowned');},'2026-12-13',2),undefined);
assert.equal(prepareLearnSpell(clockedCampaign,expert.id,option.sourceId,()=>{throw Error('over budget');},'2026-12-13',15),undefined);
