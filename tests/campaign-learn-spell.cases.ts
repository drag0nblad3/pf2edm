import assert from 'node:assert/strict';
import {resolveLearnSpell} from '../src/lib/rules/exploration/learnSpell';
import {prepareLearnSpell,settleLearnSpell,spellLearningChoices} from '../src/lib/campaigns/learnSpell';
import {getDowntimeBudget} from '../src/lib/campaignDowntime';
import {listCompendiumSpells} from '../src/lib/pf2eRulesCompendium';
import {isDniSpell} from '../src/lib/compendium/contentDni';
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
// OGL spells can be learned unless an ORC spell replaced them.
{const names=spellLearningChoices({...wizard,level:4}).map(s=>s.name);for(const legacy of ['Snowball','Negate Aroma'])assert.ok(names.includes(legacy),legacy);for(const replaced of ['Shocking Grasp','Ray of Frost','Acid Splash'])assert.ok(!names.includes(replaced),replaced);}
// The same spells are missing from every list of new choices, but a sheet that has one still resolves it.
for(const replaced of ['Shocking Grasp','Ray of Frost','Restoration']){assert.ok(!listCompendiumSpells().some(s=>s.n===replaced),replaced);assert.equal(lookupCompendiumSpell(replaced)?.n,replaced);assert.equal(isDniSpell(replaced),false,'no rechoice is forced');}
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
// Spellbook Prodigy grants Magical Shorthand without the level-2/expert
// prerequisite; the existing trained-only elective rejection above remains.
const noviceProdigy={...prodigy,level:1,skills:{...prodigy.skills,arcana:{modifier:7,profRank:2 as const}}};
const noviceCampaign={...campaign,roster:[noviceProdigy]};
const novicePlan=prepareLearnSpell(noviceCampaign,noviceProdigy.id,option.sourceId,()=>10,'2026-12-16')!;
assert.ok(novicePlan);
const noviceLearned=settleLearnSpell(noviceCampaign,novicePlan);
assert.equal(noviceLearned.treasuryGp,99);
assert.match(noviceLearned.downtimeLog![0].summary,/10 min.*criticalSuccess/);
const foreign={...noviceProdigy,className:'Magus'};
const foreignCampaign={...campaign,roster:[foreign]};
const foreignPlan=prepareLearnSpell(foreignCampaign,foreign.id,option.sourceId,()=>10,'2026-12-16')!;
assert.ok(foreignPlan);
assert.equal(settleLearnSpell(foreignCampaign,foreignPlan).treasuryGp,98);


import {dragonArcanaAccess} from '../src/lib/rules/spellcasting/dragonArcana';
import {lookupCompendiumSpell} from '../src/lib/pf2eRulesCompendium';
const disciple=classifyImportedFeat('Dragon Disciple Dedication','Archetype',2);
const arcana=classifyImportedFeat('Dragon Arcana','Archetype',4);
const occultBook={...wizard.spellcasters[0],name:'Witch',tradition:'occult' as const};
const dragonWitch={...wizard,className:'Witch',level:4,skills:{...wizard.skills,occultism:{modifier:10,profRank:2 as const}},feats:[disciple,arcana],spellcasters:[occultBook]};
const resist=lookupCompendiumSpell('Resist Energy')!;
assert.equal(resist.sourceId,'spells:Fr58LDSrbndgld9n');
assert.ok(dragonArcanaAccess(dragonWitch,occultBook,resist));
assert.ok(!dragonArcanaAccess({...dragonWitch,feats:[arcana]},occultBook,resist));
assert.ok(!dragonArcanaAccess({...dragonWitch,level:3},occultBook,resist));
assert.ok(!dragonArcanaAccess({...dragonWitch,feats:[disciple,arcana,arcana]},occultBook,resist));
assert.ok(!dragonArcanaAccess(dragonWitch,{...occultBook,slotsMax:{}},resist));
assert.ok(!dragonArcanaAccess(dragonWitch,occultBook,{...resist,sourceId:'spells:forged'}));
assert.ok(!dragonArcanaAccess(dragonWitch,occultBook,{...resist,r:3}));
assert.ok(spellLearningChoices(dragonWitch).some(s=>s.sourceId===resist.sourceId));
const dragonCampaign={...campaign,roster:[dragonWitch]};
const dragonPlan=prepareLearnSpell(dragonCampaign,dragonWitch.id,resist.sourceId!,()=>20,'2026-12-13')!;
assert.ok(dragonPlan);
const dragonLearned=settleLearnSpell(dragonCampaign,dragonPlan);
assert.equal(dragonLearned.roster[0].spellcasters[0].spells[0].publishedSpellSourceId,resist.sourceId);
assert.deepEqual(dragonLearned.roster[0].spellcasters[0].slotsMax,occultBook.slotsMax);
assert.deepEqual(dragonLearned.roster[0].spellcasters[0].preparedSlots,occultBook.preparedSlots);
assert.equal(dragonLearned.treasuryGp,97);

import {dragonArcanaChoices,dragonArcanaPreparation} from '../src/lib/rules/spellcasting/dragonArcana';
import {editPreparedSlot} from '../src/lib/rules/integration/curriculumResources';
import {buildCastOptions,expendSlot} from '../src/lib/rules/spellcasting/castOptions';
const fullPool={...occultBook,preparationAccess:'tradition' as const,preparedCantrips:[],preparedSlots:{1:[{spellName:null,expended:false}],2:[{spellName:null,expended:false},{spellName:null,expended:true}]}};
assert.ok(dragonArcanaPreparation(dragonWitch,fullPool,resist.n,2));
assert.ok(!dragonArcanaPreparation(dragonWitch,occultBook,resist.n,2));
assert.ok(!dragonArcanaPreparation(dragonWitch,fullPool,resist.n,1));
assert.ok(!dragonArcanaPreparation({...dragonWitch,feats:[]},fullPool,resist.n,2));
assert.ok(!dragonArcanaChoices(dragonWitch,fullPool,1).some(s=>s.sourceId===resist.sourceId));
const prepared=editPreparedSlot(fullPool,2,0,resist.n,dragonWitch);
assert.equal(prepared.preparedSlots?.[2][0].spellName,resist.n);
assert.equal(editPreparedSlot(prepared,2,1,resist.n,dragonWitch),prepared);
const cast=buildCastOptions({...dragonWitch,spellcasters:[prepared]}).find(o=>o.kind==='prepared'&&o.spell.publishedSpellSourceId===resist.sourceId);
assert.ok(cast?.usable);
assert.equal(expendSlot([prepared],cast,2)[0].preparedSlots?.[2][0].expended,true);
assert.deepEqual(prepared.slotsMax,fullPool.slotsMax);

import {filterDragonArcanaDraftChoices} from '../src/lib/rules/spellcasting/dragonArcana';
import {buildNecromancerDirge} from '../src/lib/reducedPreparedCasting';
import {buildAnimistPrepared} from '../src/lib/animistApparitions';
import {createRecommendedDraft} from '../src/lib/characterBuilderDefaults';
const primalPool={...occultBook,tradition:'primal' as const};
const sure=lookupCompendiumSpell('Sure Strike')!;
assert.equal(sure.sourceId,'spells:Gb7SeieEvd0pL2Eh');
assert.ok(!sure.tr.includes('primal'));
assert.ok(dragonArcanaChoices(dragonWitch,primalPool,1,true).some(s=>s.sourceId===sure.sourceId));
assert.deepEqual(filterDragonArcanaDraftChoices(['Sure Strike'],1,dragonWitch,primalPool),['Sure Strike']);
assert.deepEqual(filterDragonArcanaDraftChoices(['Sure Strike'],1,{...dragonWitch,feats:[disciple]},primalPool),[]);
assert.deepEqual(filterDragonArcanaDraftChoices(['Sure Strike'],0,dragonWitch,primalPool),[]);
const draft={...createRecommendedDraft('Animist',4),selectedCantrips:[],selectedRank1Spells:['Sure Strike'],selectedRank2Spells:['Resist Energy'],selectedRank3Spells:[]};
const divine=buildAnimistPrepared(draft,4,3,2,[disciple,arcana]);
assert.ok(divine.spells.some(s=>s.publishedSpellSourceId===sure.sourceId));
assert.ok(!buildAnimistPrepared(draft,4,3,2,[]).spells.some(s=>s.publishedSpellSourceId===sure.sourceId));
assert.deepEqual(divine.slotsMax,buildAnimistPrepared(draft,4,3,2,[]).slotsMax);
// Necromancer shares ordinary learning limits and keeps its separate Harm grant.
const dirge=buildNecromancerDirge(draft,4,3,2,5,[disciple,arcana]);
assert.ok(dirge.spells.some(s=>s.publishedSpellSourceId===resist.sourceId));
assert.ok(dirge.spells.some(s=>s.name==='Harm'));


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
