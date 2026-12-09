import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {createCampaignState} from '../src/data/campaigns/factory';
import type {CharacterSheet,CompletedSessionRecord} from '../src/types/pf2e';
import {reviewCampaignLevelUp,settleCampaignLevelUp} from '../src/lib/campaigns/campaignLevelUp';
import {createLevelAdvancementDraft,saveLevelAdvancementDraft} from '../src/lib/campaigns/levelAdvancementDraft';
import {milestoneLevel} from '../src/lib/campaigns/milestoneAdvancement';
import {campaignRoadmap,CUSTOM_CAMPAIGN_ID} from '../src/data/campaigns/definitions';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const actor:CharacterSheet={...base,feats:[],specials:[],spellcasters:[],xp:1500,pendingLevelUp:true};
 const custom={...createCampaignState(CUSTOM_CAMPAIGN_ID),activeSessionId:null};
 const snapshot=JSON.stringify(actor);
 assert.equal(reviewCampaignLevelUp({...custom,activeSessionId:'in-progress'},actor).ok,false);
 assert.equal(settleCampaignLevelUp({...custom,activeSessionId:'in-progress'},actor).ok,false);
 assert.equal(reviewCampaignLevelUp(custom,{...actor,xp:999,pendingLevelUp:false}).ok,false);
 const draft=createLevelAdvancementDraft(actor)!;
 assert.equal(settleCampaignLevelUp(custom,actor,undefined,{...draft,actorId:'another-character'}).ok,false);
 assert.equal(settleCampaignLevelUp(custom,actor,undefined,draft).ok,false);
 const review=reviewCampaignLevelUp(custom,actor);
 assert.ok(review.ok&&review.mode==='automatic'&&review.draft);
 const settled=settleCampaignLevelUp(custom,actor,undefined,review.draft);
 assert.ok(settled.ok);
 assert.equal(settled.character.level,3);
 assert.equal(settled.character.xp,500);
 assert.ok(settled.character.feats.some(f=>f.name==='Bravery'));
 assert.equal(settleCampaignLevelUp(custom,settled.character,undefined,review.draft).ok,false);
 const saved=saveLevelAdvancementDraft(actor,review.draft);
 const resumed=reviewCampaignLevelUp(custom,saved);
 assert.ok(resumed.ok&&resumed.mode==='manual');
 assert.deepEqual(resumed.draft,review.draft);
 const finished=settleCampaignLevelUp(custom,saved,undefined,resumed.draft);
 assert.ok(finished.ok);
 assert.equal(finished.character.levelAdvancementDraft,undefined);
 assert.equal(reviewCampaignLevelUp(custom,saveLevelAdvancementDraft(actor,draft)).ok,false);
 assert.equal(JSON.stringify(actor),snapshot);
 const variant={...custom,variantRules:{...custom.variantRules,freeArchetype:true}};
 // Incomplete ordinary choices cannot be submitted as a variant upgrade.
 assert.equal(reviewCampaignLevelUp(variant,{...actor,level:1},undefined,createLevelAdvancementDraft({...actor,level:1})).ok,false);
 const starstone={...createCampaignState(),activeSessionId:null};
 const chapters=campaignRoadmap(starstone).flatMap(a=>a.chapters).sort((a,b)=>a.sessionNumber-b.sessionNumber);
 const milestoneChapter=chapters.find(c=>c.levelRange.min===3)!;
 assert.ok(milestoneChapter);
 const campaign={...starstone,completedSessions:chapters.filter(c=>c.sessionNumber<milestoneChapter.sessionNumber).map(c=>({sessionNumber:c.sessionNumber,sessionId:'completed-'+c.sessionNumber} as CompletedSessionRecord))};
 assert.equal(milestoneLevel(campaign),3);
 const zeroXp={...actor,xp:0,pendingLevelUp:false,currentHp:Math.max(1,actor.maxHp-5)};
 assert.equal(reviewCampaignLevelUp(starstone,actor).ok,false,'XP must not bypass unearned Starstone milestone');
 const milestoneReview=reviewCampaignLevelUp(campaign,zeroXp);
 assert.ok(milestoneReview.ok&&milestoneReview.draft);
 const advanced=settleCampaignLevelUp(campaign,zeroXp,undefined,milestoneReview.draft);
 assert.ok(advanced.ok);
 assert.equal(advanced.character.level,3);
 assert.equal(advanced.character.xp,0);
 assert.equal(advanced.character.maxHp-advanced.character.currentHp,5);
 assert.equal(reviewCampaignLevelUp(campaign,advanced.character).ok,false);
}

import {projectLevelFeatStage} from '../src/lib/campaigns/characterAdvancement';
import {nextAdvancementFeatOptions} from '../src/lib/advancementFeatChoices';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const actor:CharacterSheet={...base,feats:[],specials:[],spellcasters:[],xp:1000};
 const campaign=createCampaignState(CUSTOM_CAMPAIGN_ID);
 const review=reviewCampaignLevelUp(campaign,actor);
 assert.ok(review.ok&&review.draft);
 const before=JSON.stringify(actor);
 const partial={...review.draft,featChoices:[]};
 const stage=projectLevelFeatStage(actor,partial);
 assert.ok(stage.ok);
 assert.equal(stage.character.level,3);
 assert.ok(stage.character.feats.some(f=>f.name==='Bravery'));
 const options=nextAdvancementFeatOptions(stage.character,[]);
 assert.ok(options.ok&&!options.complete);
 assert.ok(options.candidates.some(c=>c.feat.sourceId===review.draft!.featChoices[0].sourceId));
 const done=nextAdvancementFeatOptions(stage.character,review.draft.featChoices);
 assert.ok(done.ok&&done.complete);
 assert.equal(nextAdvancementFeatOptions(stage.character,[{slotIndex:0,sourceId:'forged'}]).ok,false);
 assert.equal(projectLevelFeatStage(actor,{...partial,skillChoices:[]}).ok,false);
 assert.equal(settleCampaignLevelUp(campaign,actor,undefined,partial).ok,false);
 assert.equal(JSON.stringify(actor),before);
}

import {persistCampaignLevelDraft,commitCampaignLevelUp} from '../src/lib/campaigns/campaignLevelUp';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const actor:CharacterSheet={...base,feats:[],specials:[],spellcasters:[],xp:1000,pendingLevelUp:true};
 const campaign={...createCampaignState(CUSTOM_CAMPAIGN_ID),roster:[actor],activeSessionId:null};
 const review=reviewCampaignLevelUp(campaign,actor);
 assert.ok(review.ok&&review.draft);
 const saved=persistCampaignLevelDraft(campaign,actor.id,review.draft);
 assert.equal(saved.roster[0].level,2);
 assert.deepEqual(saved.roster[0].levelAdvancementDraft,review.draft);
 const upgraded=commitCampaignLevelUp(saved,actor.id,undefined,review.draft,'2026-12-09T12:00:00Z');
 assert.equal(upgraded.roster[0].level,3);
 assert.equal(upgraded.roster[0].levelAdvancementDraft,undefined);
 assert.equal(upgraded.downtimeLog?.[0]?.activityType,'level_up');
 assert.equal(commitCampaignLevelUp(upgraded,actor.id,undefined,review.draft,'2026-12-09T12:00:00Z'),upgraded);
 assert.equal(persistCampaignLevelDraft({...campaign,activeSessionId:'active'},actor.id,review.draft).roster[0],actor);
}

import {bardRepertoireRequirements,suggestBardRepertoire,settleBardRepertoire} from '../src/lib/campaigns/repertoireAdvancement';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {bardMuseSpell} from '../src/lib/rules/spellcasting/bardAcquisition';
import {ordinaryFullListCapacity} from '../src/lib/campaigns/preparedSpellAdvancement';
import {listCompendiumSpells} from '../src/lib/pf2eRulesCompendium';
{
 const draft=createRecommendedDraft('Bard',1);
 let actor=buildCharacterSheetFromDraft(draft);
 const pool=actor.spellcasters[0],muse=bardMuseSpell(actor.subclass??'')!;
 assert.ok(muse);
 const candidates=listCompendiumSpells(s=>!!s.sourceId&&s.r===1&&!s.fo&&s.tr.includes('occult')&&(!s.ra||s.ra==='common')&&s.n!==muse).filter(s=>resolveSpellEntry(s.n,1,'occult',1).publishedSpellSourceId===s.sourceId);
 actor={...actor,spellcasters:[{...pool,spells:[...pool.spells.filter(s=>s.rank===0),... [muse,...candidates.slice(0,2).map(s=>s.n)].map(n=>resolveSpellEntry(n,1,'occult',1))],slotsUsed:{1:1}}]};
 for(let level=2;level<=20;level++){
  const req=bardRepertoireRequirements(actor,level);
  assert.ok(req,'Bard '+level);
  const choices=suggestBardRepertoire(req,level);
  assert.ok(choices,'Bard auto '+level);
  const projection={...req.pool,slotsMax:ordinaryFullListCapacity(level)};
  const settled=settleBardRepertoire(req,projection,level,choices);
  assert.ok(settled.ok);
  assert.equal(settled.pool.slotsUsed[1],1);
  assert.equal(settled.pool.spells.filter(s=>s.rank>0).length,Object.values(projection.slotsMax).reduce((a,b)=>a+b,0)+1+Number(level>=19));
  assert.equal(settled.pool.signatureSpells?.length,level>=3?Math.min(9,Math.ceil(level/2)):0);
  assert.equal(settleBardRepertoire(req,projection,level,{...choices,learnedSourceIds:['forged']}).ok,false);
  actor={...actor,level,spellcasters:[settled.pool]};
 }
 assert.equal(bardRepertoireRequirements(actor,21),undefined);
}

import {repertoireRequirements,repertoireGrantSchedule,repertoireSlotCapacity,resolveRepertoireGift,suggestRepertoire,settleRepertoire} from '../src/lib/campaigns/repertoireAdvancement';
import {SORCERER_BLOODLINES} from '../src/lib/rules/spellcasting/sorcererAcquisition';
import {suggestOracleAccess,validateOracleAccess,ownedOracleAccess} from '../src/lib/campaigns/oracleDivineAccess';
import {oracleFreeChoiceLimit} from '../src/lib/oracleClass';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-sorcerer-gift-schedules.mjs','--check']);
execFileSync(process.execPath,['scripts/build-oracle-divine-access.mjs','--check']);
for(const bloodline of SORCERER_BLOODLINES){
 const schedule=repertoireGrantSchedule({className:'Sorcerer',subclass:bloodline.label});
 assert.ok(schedule,bloodline.label);
 assert.equal(Object.keys(schedule.gifts).length,10);
 for(let r=0;r<=2;r++)assert.equal(schedule.gifts[r],bloodline.gifts[r],bloodline.label);
}
assert.equal(oracleFreeChoiceLimit(1,1),3);
assert.equal(oracleFreeChoiceLimit(2,1),4);
assert.equal(oracleFreeChoiceLimit(3,2),3);
for(const [className,subclass,stop] of [['Sorcerer','Imperial (Arcane)',20],['Oracle','Flames',20]] as const){
 let actor=buildCharacterSheetFromDraft({...createRecommendedDraft(className,1),subclassName:subclass});
 const schedule=repertoireGrantSchedule({className,subclass})!;
 const pool=actor.spellcasters[0],gift=resolveRepertoireGift(schedule.gifts[1]!,1,schedule.tradition,1);
 assert.ok(gift);
 const names=Object.values(schedule.gifts);
 const candidates=listCompendiumSpells(s=>!!s.sourceId&&s.r===1&&!s.fo&&s.tr.includes(schedule.tradition)&&(!s.ra||s.ra==='common')&&!names.includes(s.n)).filter(s=>resolveSpellEntry(s.n,1,schedule.tradition,1).publishedSpellSourceId===s.sourceId);
 actor={...actor,spellcasters:[{...pool,castingSource:'class',tradition:schedule.tradition,spells:[...pool.spells.filter(s=>s.rank===0),gift,...candidates.slice(0,className==='Sorcerer'?2:3).map(s=>resolveSpellEntry(s.n,1,schedule.tradition,1))],slotsUsed:{1:1}}]};
 for(let level=2;level<=stop;level++){
  const access=className==='Oracle'&&level===11?suggestOracleAccess(actor):undefined;
  if(className==='Oracle'&&level===11){
   assert.ok(access);
   assert.equal(repertoireRequirements(actor,level),undefined);
   assert.equal(repertoireRequirements(actor,level,{deityId:'forged',spellSourceIds:[]}),undefined);
   assert.ok(validateOracleAccess(actor,access,true));
  }
  const req=repertoireRequirements(actor,level,access);
  assert.ok(req,className+' '+level);
  const choices=suggestRepertoire(req,level);
  assert.ok(choices,className+' choices '+level);
  const settled=settleRepertoire(req,{...req.pool,slotsMax:repertoireSlotCapacity(className,level)},level,choices);
  assert.ok(settled.ok,className+' '+level);
  assert.equal(settled.pool.slotsUsed[1],1);
  const capacity=Object.values(req.capacity).reduce((a,b)=>a+b,0);
  const bonus=className==='Oracle'?Object.keys(schedule.gifts).filter(r=>Number(r)>0&&Number(r)<=Math.ceil(level/2)).length:0;
  const accessGrants=className==='Oracle'&&level>=11?ownedOracleAccess(actor,settled.pool.oracleDivineAccess)?.grants:undefined;
  if(className==='Oracle'&&level>=11)assert.ok(accessGrants);
  const unlocked=(accessGrants??[]).filter(g=>g.rank<=Math.ceil(level/2));
  for(const g of unlocked)assert.ok(settled.pool.spells.some(s=>s.rank===g.rank&&s.publishedSpellSourceId===g.sourceId));
  assert.equal(settled.pool.spells.filter(s=>s.rank>0).length,capacity+bonus+unlocked.length+Number(level>=19));
  assert.equal(settled.pool.signatureSpells?.length,level>=3?Math.min(9,Math.ceil(level/2)):0);
  actor={...actor,level,spellcasters:[settled.pool]};
 }
 assert.equal(repertoireRequirements(actor,stop+1),undefined);
}

{
 const draft=createRecommendedDraft('Oracle',1);
 const actor=buildCharacterSheetFromDraft(draft);
 const schedule=repertoireGrantSchedule(actor)!;
 assert.ok(schedule);
 assert.equal(draft.selectedRank1Spells.length,3);
 assert.equal(actor.spellcasters[0].spells.filter(s=>s.rank===1).length,4);
 assert.equal(actor.spellcasters[0].slotsMax[1],3);
 assert.equal(createRecommendedDraft('Oracle',2).selectedRank1Spells.length,4);
 assert.equal(createRecommendedDraft('Oracle',3).selectedRank2Spells.length,3);
}

import {psychicAcquisitionSchedule,psychicPsiNames,psychicFocusCapacity} from '../src/lib/rules/spellcasting/psychicAcquisition';
import {PSYCHIC_MINDS} from '../src/data/characterBuilder/classes';
import {ownsPsiCantrip} from '../src/lib/rules/spellcasting/psychicCantrips';
execFileSync(process.execPath,['scripts/build-psychic-mind-schedules.mjs','--check']);
for(const [subclass,mind] of Object.entries(PSYCHIC_MINDS)){
 const schedule=psychicAcquisitionSchedule(subclass);
 assert.ok(schedule,subclass);
 assert.equal(Object.keys(schedule.gifts).length,9);
 assert.deepEqual([schedule.gifts[1],schedule.gifts[2]], [...mind.ranked]);
 assert.deepEqual(psychicPsiNames(subclass,1),[...mind.psi]);
 assert.equal(psychicPsiNames(subclass,6).length,4);
 assert.equal(psychicPsiNames(subclass,10).length,5);
}
{
 const subclass='The Silent Whisper',className='Psychic';
 let actor=buildCharacterSheetFromDraft({...createRecommendedDraft(className,1),subclassName:subclass});
 const schedule=repertoireGrantSchedule(actor)!;
 const pool=actor.spellcasters[0],gift=resolveRepertoireGift(schedule.gifts[1]!,1,'occult',1);
 assert.ok(gift);
 const ordinary=listCompendiumSpells(s=>!!s.sourceId&&s.r===1&&!s.fo&&s.tr.includes('occult')&&(!s.ra||s.ra==='common')&&!Object.values(schedule.gifts).includes(s.n)).find(s=>resolveSpellEntry(s.n,1,'occult',1).publishedSpellSourceId===s.sourceId)!;
 actor={...actor,focusPointsCurrent:1,spellcasters:[{...pool,spells:[...pool.spells.filter(s=>s.rank===0||s.isCantrip),gift,resolveSpellEntry(ordinary.n,1,'occult',1)],slotsUsed:{1:1}}]};
 for(let level=2;level<=20;level++){
  const req=repertoireRequirements(actor,level);
  assert.ok(req,'Psychic '+level);
  const choices=suggestRepertoire(req,level);
  assert.ok(choices,'Psychic choices '+level);
  const settled=settleRepertoire(req,{...req.pool,slotsMax:req.capacity},level,choices);
  assert.ok(settled.ok,'Psychic '+level);
  assert.equal(settled.pool.slotsUsed[1],1);
  assert.equal(settled.pool.spells.filter(s=>s.rank>0&&!s.isCantrip).length,Object.values(req.capacity).reduce((a,b)=>a+b,0)+Math.min(9,Math.ceil(level/2))+Number(level>=19));
  for(const entry of req.psiGranted){
   assert.ok(entry.manualOnly);
   assert.ok(ownsPsiCantrip({...actor,level},settled.pool,entry));
   assert.equal(ownsPsiCantrip(actor,settled.pool,entry),false);
  }
  actor={...actor,level,focusPointsMax:psychicFocusCapacity(level),spellcasters:[settled.pool]};
 }
 assert.equal(repertoireRequirements(actor,21),undefined);
 assert.equal(psychicFocusCapacity(4),2);
 assert.equal(psychicFocusCapacity(5),3);
}

import {heightenSpell} from '../src/lib/rules/spellcasting/preparation';
{
 const unresolved={...resolveSpellEntry('Force Barrage',2,'occult',3),manualOnly:true};
 assert.equal(heightenSpell(unresolved,1).manualOnly,true);
 assert.equal(heightenSpell(unresolved,3).manualOnly,true);
}

{
 const sending=resolveRepertoireGift('Sending',6,'occult',11);
 assert.ok(sending,'Silent Whisper explicitly grants heightened Sending');
 assert.equal(sending.rank,6);
 assert.equal(resolveRepertoireGift('Sending',4,'occult',7),undefined);
}

import {buildCastOptions,expendSlot} from '../src/lib/rules/spellcasting/castOptions';

{
 const actor=buildCharacterSheetFromDraft(createRecommendedDraft('Bard',1));
 const pool={...actor.spellcasters[0],slotsMax:{1:3,10:1},slotsUsed:{1:0,10:0},spells:[resolveSpellEntry('Soothe',1,'occult',19),resolveSpellEntry('Fabricated Truth',10,'occult',19)],signatureSpells:['Soothe','Fabricated Truth']};
 const cast=buildCastOptions({...actor,level:19,spellcasters:[pool]});
 const lower=cast.find(c=>c.spell.name==='Soothe')!;
 const capstone=cast.find(c=>c.spell.name==='Fabricated Truth')!;
 assert.deepEqual(lower.ranks.map(r=>r.rank),[1]);
 assert.deepEqual(capstone.ranks.map(r=>r.rank),[10]);
 assert.equal(expendSlot([pool],lower,10)[0],pool);
 assert.equal(expendSlot([pool],capstone,10)[0].slotsUsed[10],1);
}

import {pinnedBoundedSlotCapacity,getStandardSlotsForRankAtLevel,getClassProgressionProfile} from '../src/lib/pf2eClassProgression';
for(const cls of ['Magus','Summoner']){
 const profile=getClassProgressionProfile(cls);
 const expected=[{1:1},{1:2},{1:2,2:1},{1:2,2:2}];
 for(let level=1;level<=20;level++){
  const top=Math.min(9,Math.ceil(level/2));
  const slots=level<=4?expected[level-1]:{[top-1]:2,[top]:2};
  assert.deepEqual(pinnedBoundedSlotCapacity(level),slots);
  for(let rank=1;rank<=10;rank++)assert.equal(getStandardSlotsForRankAtLevel(level,rank,profile),pinnedBoundedSlotCapacity(level)[rank]??0);
  const actor=buildCharacterSheetFromDraft(createRecommendedDraft(cls,level));
  const pool=actor.spellcasters.find(s=>s.castingSource==='class');
  assert.ok(pool);
  assert.deepEqual(pool.slotsMax,slots);
 }
}

{
 let actor=buildCharacterSheetFromDraft(createRecommendedDraft('Summoner',1));
 const initial=actor.spellcasters[0];
 actor={...actor,spellcasters:[{...initial,slotsUsed:{1:1}}]};
 for(let level=2;level<=20;level++){
  const req=repertoireRequirements(actor,level);
  assert.ok(req,'Summoner admission '+level);
  const choices=suggestRepertoire(req,level);
  assert.ok(choices,'Summoner choices '+level);
  const result=settleRepertoire(req,{...req.pool,slotsMax:req.capacity},level,choices);
  assert.ok(result.ok,'Summoner settlement '+level);
  const ranked=result.pool.spells.filter(s=>s.rank>0&&!s.isCantrip);
  assert.equal(ranked.length,Math.min(5,level+1));
  assert.equal(Object.values(result.pool.slotsUsed).reduce((a,b)=>a+b,0),1);
  assert.equal(result.pool.signatureSpells?.length,level>=3?ranked.length:0);
  if(req.forgetCount)assert.equal(settleRepertoire(req,{...req.pool,slotsMax:req.capacity},level,{...choices,forgottenSourceIds:[]}).ok,false);
  actor={...actor,level,spellcasters:[result.pool]};
 }
}

import {advancementFeatSlots,applyOwnedDedicationSkillFloors} from '../src/lib/advancementFeatChoices';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const actor={...base,feats:[],specials:[],spellcasters:[],xp:1000,pendingLevelUp:true,skills:{...base.skills,acrobatics:{profRank:2 as const,modifier:base.attributes.dex+3},society:{profRank:2 as const,modifier:base.attributes.int+3},thievery:{profRank:2 as const,modifier:base.attributes.dex+3}}};
 const custom={...createCampaignState(CUSTOM_CAMPAIGN_ID),activeSessionId:null};
 const variant={...custom,variantRules:{...custom.variantRules,freeArchetype:true}};
 const ordinary=reviewCampaignLevelUp(custom,actor);
 assert.ok(ordinary.ok&&ordinary.draft);
 assert.equal(reviewCampaignLevelUp(variant,actor,undefined,ordinary.draft).ok,false);
 const auto=reviewCampaignLevelUp(variant,actor);
 assert.ok(auto.ok&&auto.draft);
 assert.equal(auto.draft.featChoices.length,advancementFeatSlots('Fighter',2,true)!.length);
 assert.equal(reviewCampaignLevelUp(custom,actor,undefined,auto.draft).ok,false);
 const result=settleCampaignLevelUp(variant,actor,undefined,auto.draft);
 assert.ok(result.ok);
 const bonus=result.character.feats.filter(f=>f.isFreeArchetype);
 assert.equal(bonus.length,1);
 assert.equal(bonus[0].category,'Archetype');
 assert.equal(bonus[0].slot,'Free Archetype 2');
 const fixed=applyOwnedDedicationSkillFloors(result.character);
 assert.equal(fixed,result.character,'dedication rank projection is idempotent');
 assert.equal(settleCampaignLevelUp(variant,result.character,undefined,auto.draft).ok,false);
}

import {advanceCustomSessionCharacter} from '../src/lib/campaigns/sessionLaunch';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const actor:CharacterSheet={...base,feats:[],specials:[],spellcasters:[],xp:0,pendingLevelUp:false};
 const custom=createCampaignState(CUSTOM_CAMPAIGN_ID);
 const snapshot=JSON.stringify(actor);
 const next=advanceCustomSessionCharacter(custom,actor,3);
 assert.equal(next.level,3);
 assert.ok(next.feats.some(f=>f.name==='Bravery'));
 assert.ok(next.feats.some(f=>f.level===3&&f.category!=='Feature'),'automatic alignment settles elective entitlement');
 assert.equal(JSON.stringify(actor),snapshot);
 assert.equal(advanceCustomSessionCharacter(createCampaignState(),actor,3),actor);
 assert.equal(advanceCustomSessionCharacter(custom,actor,1),actor);
 assert.equal(advanceCustomSessionCharacter(custom,actor,21),actor);
 const draft=createLevelAdvancementDraft(actor)!;
 const saved=saveLevelAdvancementDraft(actor,draft);
 assert.equal(advanceCustomSessionCharacter(custom,saved,3),saved);
 const unsupported={...actor,className:'Unknown class'};
 assert.equal(advanceCustomSessionCharacter(custom,unsupported,3),unsupported);
}

import {canSyncCampaignBlueprint,syncCampaignBlueprintToLevel} from '../src/lib/campaigns/sessionLaunch';
import {parsePathbuilderJson} from '../src/lib/pathbuilderParser';
{
 const raw={name:'Blueprint sync fixture',class:'Fighter',ancestry:'Human',level:3,keyability:'str',
  proficiencies:{fortitude:4,reflex:2,will:4,perception:4},abilities:{str:18,dex:14,con:14,int:10,wis:12,cha:10},
  attributes:{ancestryhp:8,classhp:10},feats:[],specials:[],weapons:[],armor:[],equipment:[]};
 const base=parsePathbuilderJson({build:raw},undefined,undefined,{targetLevel:1,autoSyncLevel:true,auditEquipmentWealth:false});
 assert.equal(base.level,1);
 const actor={...base,xp:345,currentHp:base.maxHp-2,tempHp:3};
 const custom={...createCampaignState(CUSTOM_CAMPAIGN_ID),activeSessionId:null};
 const before=JSON.stringify(actor);
 assert.equal(canSyncCampaignBlueprint(custom,actor,3),true);
 const next=syncCampaignBlueprintToLevel(custom,actor,3);
 assert.equal(next.level,3);
 assert.equal(next.xp,345);
 assert.equal(next.maxHp-next.currentHp,2);
 assert.equal(next.tempHp,3);
 assert.equal(JSON.stringify(actor),before);
 assert.equal(syncCampaignBlueprintToLevel(custom,next,1),next);
 assert.equal(syncCampaignBlueprintToLevel(custom,actor,4),actor);
 assert.equal(syncCampaignBlueprintToLevel(custom,actor,2.5),actor);
 assert.equal(syncCampaignBlueprintToLevel({...custom,activeSessionId:'active'},actor,3),actor);
 assert.equal(syncCampaignBlueprintToLevel(createCampaignState(),actor,3),actor);
 const draft=createLevelAdvancementDraft(actor)!;
 const saved=saveLevelAdvancementDraft(actor,draft);
 assert.equal(syncCampaignBlueprintToLevel(custom,saved,3),saved);
}

import {savedPlanVariantIssue,settleSavedPlanLevel} from '../src/lib/campaigns/campaignLevelUp';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
{
 const base=createStarterRoster(1).find(c=>c.className==='Fighter')!;
 assert.ok(base);
 const actor={...base,skills:{...base.skills,acrobatics:{profRank:2 as const,modifier:base.attributes.dex+3},society:{profRank:2 as const,modifier:base.attributes.int+3},thievery:{profRank:2 as const,modifier:base.attributes.dex+3}}};
 const ordinary=settleSavedPlanLevel(actor,false);
 assert.ok(ordinary.ok);
 assert.equal(ordinary.character.feats.filter(f=>f.isFreeArchetype).length,0);
 const variant=settleSavedPlanLevel(actor,true);
 assert.ok(variant.ok);
 const bonus=variant.character.feats.filter(f=>f.isFreeArchetype&&f.level===2);
 assert.equal(bonus.length,1);
 assert.equal(bonus[0].slot,'Free Archetype 2');
 assert.equal(savedPlanVariantIssue(actor,variant.character,true),undefined);
 assert.ok(savedPlanVariantIssue(actor,variant.character,false));
 assert.ok(savedPlanVariantIssue(actor,ordinary.character,true));
 assert.ok(savedPlanVariantIssue(actor,{...variant.character,feats:[...variant.character.feats,{...bonus[0],id:'duplicate'}]},true));
 assert.ok(savedPlanVariantIssue(actor,{...variant.character,feats:variant.character.feats.map(f=>f.id===bonus[0].id?{...f,publishedFeatSourceId:'forged'}:f)},true));
 assert.ok(variant.character.levelHistory?.find(r=>r.level===2)?.featsGained?.some(f=>f.isFreeArchetype));
 const campaign={...createCampaignState(CUSTOM_CAMPAIGN_ID),variantRules:{freeArchetype:true},activeSessionId:null};
 const aligned=advanceCustomSessionCharacter(campaign,actor,2);
 assert.equal(aligned.level,2);
 assert.equal(aligned.feats.filter(f=>f.isFreeArchetype).length,1);
}
