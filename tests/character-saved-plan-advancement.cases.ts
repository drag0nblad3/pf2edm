import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {createCampaignState} from '../src/data/campaigns/factory';
import {CUSTOM_CAMPAIGN_ID} from '../src/data/campaigns/definitions';
import type {CharacterSheet} from '../src/types/pf2e';
import {createLevelAdvancementDraft,saveLevelAdvancementDraft} from '../src/lib/campaigns/levelAdvancementDraft';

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
