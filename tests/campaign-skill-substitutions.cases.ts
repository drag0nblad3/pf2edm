import assert from 'node:assert/strict';
import type {ExplorationHotspot,DialogueOption} from '../src/types/pf2e';
import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {resolveExplorationCheck,resolveExplorationAttempt,resolveDialogueCheck,resolveDialogueAttempt} from '../src/lib/campaignExploration';
import {ownedToolkit} from '../src/lib/equipmentToolkits';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {authoredSkillChoices} from '../src/lib/rules/exploration/authoredSkillActions';

const base=createStarterRoster(1).find(p=>p.id==='iconic-merisiel')!;
const speaker={...base,level:2,skills:{...base.skills,deception:{profRank:4 as const,modifier:11},diplomacy:{profRank:4 as const,modifier:7}},feats:[classifyImportedFeat('Half-Truths','Skill',2)]};
const request:DialogueOption={id:'request',label:'Request passage',skill:'diplomacy',checkAction:'request',dc:20,outcomes:{success:'Allowed',failure:'Refused'}};
assert.equal(resolveDialogueCheck(request,[speaker],'auto')?.label,'Deception · Request');
assert.equal(resolveDialogueAttempt(request,[speaker],'auto',()=>10)?.succeeded,true);
assert.equal(resolveDialogueCheck(request,[{...speaker,feats:[]}],'auto')?.label,'Diplomacy · Request');
assert.equal(resolveDialogueCheck(request,[{...speaker,skills:{...speaker.skills,diplomacy:{profRank:2,modifier:7}}}],'auto')?.label,'Diplomacy · Request');
assert.equal(resolveDialogueCheck({...request,checkAction:'make-impression'},[speaker],'auto')?.label,'Diplomacy · Make an Impression');

const lock:ExplorationHotspot={id:'lock',label:'Lock',description:'Open the door',skill:'thievery',checkAction:'pick-a-lock',dc:22,outcomes:{success:'Open',failure:'Locked'}};
const mechanic={...base,level:7,skills:{...base.skills,crafting:{profRank:6 as const,modifier:15},thievery:{profRank:0 as const,modifier:2}},feats:[classifyImportedFeat('Expert Disassembly','Skill',7)]};
const kit=ownedToolkit([mechanic],'thievery')!;
assert.ok(kit);
assert.equal(resolveExplorationCheck(lock,[mechanic],'auto')?.label,'Crafting · Pick a Lock');
assert.equal(resolveExplorationCheck({...lock,checkAction:'disable-a-device'},[mechanic],'auto')?.label,'Crafting · Disable a Device');
assert.equal(resolveExplorationAttempt(lock,resolveExplorationCheck(lock,[mechanic],'auto'),()=>10)?.succeeded,true);
assert.equal(resolveExplorationCheck(lock,[{...mechanic,skills:{...mechanic.skills,crafting:{profRank:4,modifier:15}}}],'auto'),undefined);
const dropped={...mechanic,inventory:ensureCharacterInventory(mechanic).map(i=>i.id===kit.itemId?{...i,carryState:'dropped' as const}:i)};
assert.equal(resolveExplorationCheck(lock,[dropped],'auto'),undefined);

const writing:ExplorationHotspot={id:'writing',label:'Decipher the letter',description:'Read the cipher',skill:'society',checkAction:'decipher-writing',dc:25,outcomes:{success:'Read',failure:'Unclear',criticalFailure:'Misread'}};
const reader={...base,level:4,skills:{...base.skills,society:{profRank:2 as const,modifier:4},occultism:{profRank:4 as const,modifier:10},religion:{profRank:2 as const,modifier:5}},feats:[classifyImportedFeat('Text Decoder','Skill',4)]};
assert.deepEqual(authoredSkillChoices(writing,reader,undefined),['society','occultism','religion']);
assert.equal(resolveExplorationCheck(writing,[reader],'auto')?.label,'Occultism · Decipher Writing');
assert.equal(resolveExplorationAttempt(writing,resolveExplorationCheck(writing,[reader],'auto'),()=>1)?.narrative,'Unclear');
assert.equal(resolveExplorationAttempt(writing,resolveExplorationCheck(writing,[{...reader,feats:[]}],'auto'),()=>1)?.narrative,'Misread');
assert.deepEqual(authoredSkillChoices({...writing,skill:'occultism'},reader,undefined),['occultism','religion']);

const acrobat={...base,level:1,skills:{...base.skills,acrobatics:{profRank:2 as const,modifier:7},performance:{profRank:2 as const,modifier:3}},feats:[classifyImportedFeat('Acrobatic Performer','Skill',1)]};
const show:ExplorationHotspot={id:'show',label:'Perform',description:'Impress the crowd',checkAction:'perform',skill:'performance',dc:18,outcomes:{success:'Applause',failure:'Silence'}};
assert.equal(resolveExplorationCheck(show,[acrobat],'auto')?.label,'Acrobatics · Perform');
assert.equal(resolveExplorationCheck(show,[acrobat],'auto')?.modifier,8);
assert.equal(resolveExplorationAttempt(show,resolveExplorationCheck(show,[acrobat],'auto'),()=>10)?.succeeded,true);
const untrainedPerformance={...acrobat,skills:{...acrobat.skills,performance:{profRank:0 as const,modifier:1}}};
assert.equal(resolveExplorationCheck(show,[untrainedPerformance],'auto')?.modifier,7);
assert.equal(resolveExplorationCheck({...show,skill:'acrobatics',checkAction:undefined},[acrobat],'auto')?.modifier,7);
const shameless={...speaker,level:7,skills:{...speaker.skills,diplomacy:{profRank:6 as const,modifier:12}},feats:[classifyImportedFeat('Shameless Request','Skill',7)]};
const riskyRequest={...request,dc:30,outcomes:{success:'Allowed',failure:'Refused',criticalFailure:'Angered'}};
assert.equal(resolveDialogueAttempt(riskyRequest,[shameless],'auto',()=>1)?.narrative,'Refused');
assert.equal(resolveDialogueAttempt(riskyRequest,[{...shameless,feats:[]}],'auto',()=>1)?.narrative,'Angered');

import {hotspotMinutes} from '../src/lib/campaigns/explorationTime';
import {nodes as harborNodes} from '../src/data/campaigns/starstone/sessionFiveNodes01';
const courtier={...base,lores:[],level:2,skills:{...base.skills,society:{profRank:2 as const,modifier:10},diplomacy:{profRank:2 as const,modifier:6},deception:{profRank:4 as const,modifier:5}},feats:[classifyImportedFeat('Courtly Graces','Skill',1),classifyImportedFeat('Quick Disguise','Skill',2)]};
const noble:DialogueOption={id:'noble',label:'Greet the baroness',skill:'diplomacy',checkAction:'make-impression-noble',dc:15,outcomes:{success:'Welcomed',failure:'Refused'}};
assert.equal(resolveDialogueCheck(noble,[courtier],'auto')?.actionSkill,'society');
assert.equal(resolveDialogueAttempt(noble,[courtier],'auto',()=>10)?.succeeded,true);
const diplomat={...courtier,skills:{...courtier.skills,diplomacy:{profRank:2 as const,modifier:12}}};
assert.equal(resolveDialogueCheck(noble,[diplomat],'auto')?.modifier,13);
assert.equal(resolveDialogueCheck({...noble,checkAction:'make-impression'},[diplomat],'auto')?.modifier,12);
assert.equal(resolveDialogueCheck(noble,[{...diplomat,feats:[]}],'auto')?.modifier,12);
const nobleDisguise:ExplorationHotspot={id:'noble-disguise',label:'Pass as a noble',description:'Use simple provided attire',skill:'deception',checkAction:'impersonate-noble-simple',isSecret:true,dc:15,outcomes:{success:'Believed',failure:'Exposed'}};
assert.equal(resolveExplorationCheck(nobleDisguise,[courtier],'auto')?.actionSkill,'society');
assert.equal(resolveExplorationCheck({...nobleDisguise,isSecret:false},[courtier],'auto'),undefined);
assert.equal(hotspotMinutes(nobleDisguise,courtier,'society'),.1);
const harbor=harborNodes['node-s5-sea-arrival'];assert.ok(harbor.type==='exploration');
const disguise=harbor.hotspots.find(h=>h.id==='hs-s5-entry-disguise')!;
assert.equal(disguise.checkAction,'impersonate-simple');assert.equal(disguise.isSecret,true);
assert.equal(resolveExplorationCheck(disguise,[courtier],'auto')?.actionSkill,'deception');
assert.equal(hotspotMinutes(disguise,courtier,'deception'),.1);
assert.equal(hotspotMinutes(disguise,{...courtier,feats:[]},'deception'),1);
assert.equal(hotspotMinutes(disguise,courtier,undefined),1); // explicit alternate Lore does not inherit Deception timing
assert.equal(hotspotMinutes(disguise,{...courtier,skills:{...courtier.skills,deception:{profRank:2 as const,modifier:5}}},'deception'),1);
const theorist={...base,level:15,skills:{...base.skills,arcana:{profRank:8 as const,modifier:25},religion:{profRank:0 as const,modifier:1}},feats:[classifyImportedFeat('Unified Theory','Skill',15)]};
const divine:ExplorationHotspot={id:'divine',label:'Identify ward',description:'Identify a divine magical effect',skill:'religion',checkAction:'identify-magic',dc:30,isSecret:true,outcomes:{success:'Known',failure:'Unknown'}};
assert.equal(resolveExplorationCheck(divine,[theorist],'auto')?.actionSkill,'arcana');
assert.equal(resolveExplorationAttempt(divine,resolveExplorationCheck(divine,[theorist],'auto'),()=>10)?.succeeded,true);
assert.equal(resolveExplorationCheck(divine,[{...theorist,feats:[]}],'auto'),undefined);
assert.equal(resolveExplorationCheck(divine,[{...theorist,skills:{...theorist.skills,arcana:{profRank:6 as const,modifier:25}}}],'auto'),undefined);

import {resolveDialogueNarration,resolveExplorationAssurance} from '../src/lib/campaignExploration';
import {nodes as lodgeNodes} from '../src/data/campaigns/starstone/sessionOneNodes02';
import {nodes as teahouseNodes} from '../src/data/campaigns/starstone/sessionOneNodes03';
import {nodes as openingNodes} from '../src/data/campaigns/starstone/sessionOneNodes01';
import {nodes as secondNodes} from '../src/data/campaigns/starstone/sessionTwoNodes01';
import {nodes as thirdNodes} from '../src/data/campaigns/starstone/sessionThreeNodes01';
const observer={...base,perception:8,skills:{...base.skills,society:{modifier:25,profRank:2 as const},deception:{modifier:25,profRank:2 as const}},persistentConditions:[]};
const other={...observer,id:'other',perception:10};
const observations=Object.values({...lodgeNodes,...teahouseNodes,...secondNodes}).flatMap(n=>n.type==='conversation'?Object.values(n.turns).flatMap(t=>t.options):[]).filter(o=>o.checkAction==='sense-motive');
assert.equal(observations.length,3);
for(const option of observations){
 assert.equal(option.skill,undefined);assert.equal(option.isSecret,true);
 const chosen=resolveDialogueCheck(option,[observer,other],'auto')!;
 assert.equal(chosen.actor.id,other.id);assert.equal(chosen.modifier,10);
 assert.equal(chosen.label,'Perception · Sense Motive');
 const result=resolveDialogueNarration(option,observer,[observer],observer.id,()=>10)!;
 assert.equal(result.secret,true);assert.equal(result.succeeded,true);
 assert.match(result.gmDetail!,/Perception · Sense Motive/);
 assert.equal(resolveDialogueCheck({...option,isSecret:false},[observer],'auto'),undefined);
 assert.equal(resolveDialogueCheck({...option,skill:'deception'},[observer],'auto'),undefined);
 assert.equal(resolveExplorationAssurance({id:option.id,label:option.label,description:option.label,checkAction:'sense-motive',isSecret:true,dc:15,outcomes:option.outcomes},[observer],'auto'),undefined);
}

const requests=Object.values({...openingNodes,...secondNodes,...thirdNodes}).flatMap(n=>n.type==='exploration'?n.hotspots.filter(h=>h.checkAction==='request'):[]);
for(const id of ['hs-faction-banners','hs-s2-bramble-pack']){
 const supply=requests.find(h=>h.id===id)!;assert.ok(supply);
 assert.equal(resolveExplorationCheck(supply,[speaker],'auto')?.actionSkill,'deception');
 assert.equal(resolveExplorationCheck(supply,[{...speaker,feats:[]}],'auto')?.actionSkill,'diplomacy');
}
const warrant=Object.values(thirdNodes).flatMap(n=>n.type==='conversation'?Object.values(n.turns).flatMap(t=>t.options):[]).find(o=>o.id==='opt-s3-valsin-diplomacy')!;
assert.equal(warrant.checkAction,'request');
assert.equal(resolveDialogueCheck(warrant,[speaker],'auto')?.actionSkill,'deception');

const identifierFeat=classifyImportedFeat('Quick Identification','Skill',1);
assert.equal(identifierFeat.publishedFeatSourceId,'feats:IlOQuCQIhjJpig3S');
const firstLevelIdentifier={...base,level:1,lores:[],skills:{...base.skills,arcana:{profRank:2 as const,modifier:8},religion:{profRank:2 as const,modifier:8}},feats:[identifierFeat]};
const magicScenes=Object.values({...openingNodes,...secondNodes,...thirdNodes}).flatMap(n=>n.type==='exploration'?n.hotspots:[]);
for(const id of ['hs-wayfinder-resonance','hs-s2-wayfinder-drizzle','hs-s3-harbor-shrine']){
 const hotspot=magicScenes.find(h=>h.id===id)!;assert.ok(hotspot);
 assert.equal(hotspot.checkAction,'identify-magic');assert.equal(hotspot.isSecret,true);
 const check=resolveExplorationCheck(hotspot,[firstLevelIdentifier],'auto')!;
 assert.equal(check.actionSkill,hotspot.skill);
 assert.equal(hotspotMinutes(hotspot,check.actor,check.actionSkill),1);
 assert.equal(hotspotMinutes(hotspot,{...firstLevelIdentifier,feats:[]},check.actionSkill),10);
 assert.equal(resolveExplorationAttempt(hotspot,check,()=>15)?.succeeded,true);
}

import {inlineDialogueActor,resolveInlineDialogue} from '../src/lib/campaigns/inlineDialogue';
const earlyMapOptions=Object.values({...openingNodes,...lodgeNodes}).flatMap(n=>
 n.type==='exploration'||n.type==='hub'?(n.mapConfig?.markers??[]).flatMap(m=>m.inlineDialogue?.options??[]):[]);
const brambleRequest=earlyMapOptions.find(o=>o.id==='bramble-supplies')!;
assert.equal(brambleRequest.checkAction,'request');
assert.equal(resolveInlineDialogue(brambleRequest,[speaker],'auto',()=>15)?.actionSkill,'deception');
assert.equal(resolveInlineDialogue(brambleRequest,[{...speaker,feats:[]}],'auto',()=>15)?.actionSkill,'diplomacy');
const cacheLatch=earlyMapOptions.find(o=>o.id==='cache-disarm-trip')!;
assert.equal(cacheLatch.checkAction,'disable-a-device');
assert.ok(kit);
const trainedLocksmith={...base,skills:{...base.skills,thievery:{profRank:2 as const,modifier:8}}};
assert.ok(inlineDialogueActor(cacheLatch,[trainedLocksmith],'auto'));
const missingKit={...trainedLocksmith,inventory:ensureCharacterInventory(trainedLocksmith).map(i=>i.id===kit.itemId?{...i,carryState:'dropped' as const}:i)};
assert.equal(inlineDialogueActor(cacheLatch,[missingKit],'auto'),undefined);
assert.equal(inlineDialogueActor(cacheLatch,[{...trainedLocksmith,skills:{...trainedLocksmith.skills,thievery:{profRank:0 as const,modifier:2}}}],'auto'),undefined);
assert.equal(resolveInlineDialogue(cacheLatch,[trainedLocksmith],'auto',()=>15)?.succeeded,true);
const cacheCipher=earlyMapOptions.find(o=>o.id==='cache-decode-cipher')!;
assert.equal(cacheCipher.checkAction,'decipher-writing');assert.equal(cacheCipher.isSecret,true);
const cipherReader={...base,skills:{...base.skills,society:{profRank:2 as const,modifier:8}}};
assert.equal(resolveInlineDialogue(cacheCipher,[cipherReader],'auto',()=>15)?.secret,true);
assert.equal(inlineDialogueActor(cacheCipher,[{...cipherReader,skills:{...cipherReader.skills,society:{profRank:0 as const,modifier:8}}}],'auto'),undefined);

{
 // Reverse Engineer is a level-two Inventor feat; it substitutes the
 // Crafting statistic, not an extra modifier or a permanent Thievery rank.
 const feat={...classifyImportedFeat('Reverse Engineer','Class',2),publishedFeatSourceId:'feats:Na1qfHd6AFAXoN1A'};
 const inventor={...mechanic,className:'Inventor',level:2,skills:{...mechanic.skills,crafting:{profRank:2 as const,modifier:8},thievery:{profRank:0 as const,modifier:2}},feats:[feat]};
 const picked=resolveExplorationCheck(lock,[inventor],'auto');
 assert.equal(picked?.label,'Crafting · Pick a Lock');
 assert.equal(picked?.modifier,8);
 const device={...lock,checkAction:'disable-a-device' as const};
 const disabled=resolveExplorationCheck(device,[inventor],'auto');
 assert.equal(disabled?.label,'Crafting · Disable a Device');
 assert.equal(resolveExplorationAttempt({...device,dc:18},resolveExplorationCheck({...device,dc:18},[inventor],'auto'),()=>10)?.succeeded,true);
 assert.equal(resolveExplorationCheck(lock,[{...inventor,className:'Rogue'}],'auto'),undefined);
 assert.equal(resolveExplorationCheck(lock,[{...inventor,level:1}],'auto'),undefined);
 assert.equal(resolveExplorationCheck(lock,[{...inventor,feats:[{...feat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]}],'auto'),undefined);
 assert.equal(resolveExplorationCheck(lock,[{...inventor,skills:{...inventor.skills,crafting:{profRank:0,modifier:2}}}],'auto'),undefined);
 const tools=ownedToolkit([inventor],'thievery');assert.ok(tools);
 const noTools={...inventor,inventory:ensureCharacterInventory(inventor).map(i=>i.id===tools.itemId?{...i,carryState:'dropped' as const}:i)};
 assert.equal(resolveExplorationCheck(lock,[noTools],'auto'),undefined);
 assert.equal(resolveExplorationCheck({...lock,checkAction:undefined},[inventor],'auto')?.label,'thievery');
}

import {socialClassFeatModifiers,senseMotiveClassFeatModifiers} from '../src/lib/rules/exploration/classFeatSocialChecks';
import {challengePerceptionModifier} from '../src/lib/campaigns/challengeChecks';
const necro={...base,className:'Necromancer',level:1,feats:[{...classifyImportedFeat('Death Speaker','Class',1),publishedFeatSourceId:'feats:Olqa9St9mtKsRKN6'}]};
const undeadRequest={...request,targetTraits:['Undead'],checkAction:'request' as const};
assert.equal(socialClassFeatModifiers(necro,undeadRequest,'diplomacy')[0]?.value,1);
assert.equal(resolveDialogueCheck(undeadRequest,[necro],'auto')?.modifier,(resolveDialogueCheck({...undeadRequest,targetTraits:['humanoid']},[necro],'auto')?.modifier??NaN)+1);
assert.deepEqual(socialClassFeatModifiers(necro,{...undeadRequest,checkAction:'coerce'},'diplomacy'),[]);
assert.deepEqual(socialClassFeatModifiers(necro,undeadRequest,'deception'),[]);
assert.deepEqual(socialClassFeatModifiers({...necro,className:'Wizard'},undeadRequest,'diplomacy'),[]);
const detective={...base,className:'Investigator',level:4,subclass:'Empiricism',feats:[{...classifyImportedFeat('Lie Detector','Class',4),publishedFeatSourceId:'feats:I10dkdvL6kAnqZWA'}]};
const motive:DialogueOption={id:'motive-lie-detector',label:'Sense Motive',checkAction:'sense-motive',dc:20,isSecret:true,outcomes:{success:'Understood'}};
assert.equal(resolveDialogueCheck(motive,[detective],'auto')?.modifier,challengePerceptionModifier(detective)+1);
assert.deepEqual(senseMotiveClassFeatModifiers(detective,'seek'),[]);
assert.deepEqual(senseMotiveClassFeatModifiers({...detective,level:3},'sense-motive'),[]);
assert.deepEqual(senseMotiveClassFeatModifiers({...detective,feats:[]},'sense-motive'),[]);
const lord={...base,className:'Champion',level:4,feats:[{...classifyImportedFeat('Sacral Lord','Class',4),publishedFeatSourceId:'feats:wbS8f7R7KqHkwOzM'}]};
const territorial={...request,checkAction:'make-impression' as const,targetTraits:['fey'],claimedTerritoryOwnerIds:[lord.id]};
assert.equal(socialClassFeatModifiers(lord,territorial,'diplomacy')[0]?.value,1);
assert.deepEqual(socialClassFeatModifiers(lord,{...territorial,claimedTerritoryOwnerIds:['someone-else']},'diplomacy'),[]);
assert.deepEqual(socialClassFeatModifiers(lord,{...territorial,targetTraits:['human']},'diplomacy'),[]);
assert.deepEqual(socialClassFeatModifiers(lord,{...territorial,checkAction:'request'},'diplomacy'),[]);
assert.equal(resolveDialogueCheck(territorial,[lord],'auto')?.modifier,(resolveDialogueCheck({...territorial,claimedTerritoryOwnerIds:[]},[lord],'auto')?.modifier??NaN)+1);

import './creature-context-class-feats.cases';

// Exact Aurochs-Headed ownership applies only to the appropriate authored action/target.
const aurochs={...speaker,level:3,feats:[{...classifyImportedFeat('Aurochs-Headed','Skill',3),publishedFeatSourceId:'feats:nTHhkHfAItjrO9d9'}]};
const orcImpression:DialogueOption={...request,checkAction:'make-impression',targetTraits:['orc']};
assert.equal(resolveDialogueCheck(orcImpression,[aurochs],'auto')?.modifier,8);
assert.equal(resolveDialogueCheck({...orcImpression,targetTraits:['human']},[aurochs],'auto')?.modifier,7);
assert.equal(resolveDialogueCheck(orcImpression,[{...aurochs,feats:[]}],'auto')?.modifier,7);
assert.equal(resolveDialogueCheck({...orcImpression,checkAction:'request'},[aurochs],'auto')?.modifier,7);

import {lowHpSkillModifiers,lowLevelSkillSources,contextualLowLevelSkillModifiers} from '../src/lib/rules/exploration/lowLevelSkillFeats';
import {followExpertStealth} from '../src/lib/rules/combat/encounterExplorationSetup';
import {naturalMedicineIngredientDelta} from '../src/lib/rules/exploration/medicineFeats';
import {sessionSkillModifiers} from '../src/lib/campaigns/challengeChecks';
const skillSource=(name:string,source:string,level:number,category:'Skill'|'General'|'Archetype'='Skill')=>({...classifyImportedFeat(name,category,level),publishedFeatSourceId:source});
const woundedRaven={...base,level:3,currentHp:4,maxHp:20,lores:[{name:'Zevgavizeb Lore',modifier:5,profRank:2 as const}],feats:[skillSource("Ravening's Desperation",lowLevelSkillSources.ravening,1)]};
assert.equal(lowHpSkillModifiers(woundedRaven,'survival')[0]?.value,2);
assert.equal(sessionSkillModifiers(woundedRaven,'stealth').find(m=>m.source===lowLevelSkillSources.ravening)?.value,2);
assert.equal(lowHpSkillModifiers({...woundedRaven,currentHp:5},'stealth')[0]?.value,1);
assert.deepEqual(lowHpSkillModifiers({...woundedRaven,currentHp:10},'stealth'),[]);
assert.deepEqual(lowHpSkillModifiers(woundedRaven,'athletics'),[]);
const herbal={...base,level:2,feats:[skillSource('Natural Medicine','feats:WC4xLBGmBsdOdHWu',1),skillSource('Herbalist Dedication',lowLevelSkillSources.herbalist,2,'Archetype'),skillSource('Fresh Ingredients',lowLevelSkillSources.fresh,2)]};
assert.equal(naturalMedicineIngredientDelta(herbal,2,'nature',false,[]),2);
assert.equal(naturalMedicineIngredientDelta(herbal,2,'nature',true,[],true),4);
assert.equal(naturalMedicineIngredientDelta(herbal,2,'nature-assurance',true,[],true),0);
const keen={...base,level:3,feats:[skillSource('Keen Follower',lowLevelSkillSources.keenFollower,3,'General')]};
const lead={...base,skills:{...base.skills,stealth:{profRank:4 as const,modifier:10}}};
assert.equal(followExpertStealth(keen,lead,1).totalCirc,3);
assert.equal(followExpertStealth({...keen,feats:[]},lead,1).totalCirc,2);
const guard={...base,level:3,feats:[skillSource('Zephyr Guard Dedication',lowLevelSkillSources.zephyrGuard,2,'Archetype'),skillSource('Know the Beat',lowLevelSkillSources.knowBeat,3)]};
const gather:DialogueOption={...request,checkAction:'gather-information'};
assert.equal(resolveDialogueCheck(gather,[guard],'auto')?.modifier,(resolveDialogueCheck(gather,[{...guard,feats:[]}],'auto')?.modifier??NaN)+1);
const curseReader={...base,level:2,skills:{...base.skills,occultism:{profRank:2 as const,modifier:8}},feats:[skillSource('Curse Maelstrom Dedication',lowLevelSkillSources.curseMaelstrom,2,'Archetype'),skillSource('Familiar Oddities',lowLevelSkillSources.familiarOddities,2)]};
const cursedItem:ExplorationHotspot={id:'curse-id',label:'Identify curse',description:'Identify cursed item',checkAction:'identify-magic-item',skill:'occultism',targetTraits:['curse'],dc:20,outcomes:{success:'Identified'}};
assert.equal(contextualLowLevelSkillModifiers(curseReader,cursedItem,'occultism')[0]?.value,2);
assert.equal(resolveExplorationCheck(cursedItem,[curseReader],'auto')?.modifier,(resolveExplorationCheck({...cursedItem,targetTraits:[]},[curseReader],'auto')?.modifier??NaN)+2);
assert.deepEqual(contextualLowLevelSkillModifiers(curseReader,{...cursedItem,targetTraits:[]},'occultism'),[]);

import {escapeMapPenalty,nimbleCrawlRank} from '../src/lib/rules/exploration/lowLevelSkillFeats';
import {effectiveConditions} from '../src/lib/rules/effects/conditions';
import {projectCombatConditions} from '../src/lib/rules/integration/combatConditionProjection';
const slippery={level:2,side:'pc' as const,skillRanks:{athletics:2 as const,acrobatics:4 as const},feats:[skillSource('Slippery Prey',lowLevelSkillSources.slipperyPrey,2)]};
assert.equal(escapeMapPenalty(slippery,'athletics',1,-5),-4);
assert.equal(escapeMapPenalty(slippery,'acrobatics',2,-10),-8);
assert.equal(escapeMapPenalty({...slippery,level:7,skillRanks:{athletics:6}},'athletics',2,-10),-6);
assert.equal(escapeMapPenalty({...slippery,level:15,skillRanks:{athletics:8}},'athletics',2,-10),0);
assert.equal(escapeMapPenalty({...slippery,feats:[]},'athletics',2,-10),-10);
const nimble={level:15,side:'pc' as const,skillRanks:{acrobatics:8 as const},feats:[skillSource('Nimble Crawl',lowLevelSkillSources.nimbleCrawl,2)],conditions:[{name:'Prone' as const}]};
assert.equal(nimbleCrawlRank(nimble),8);
assert.equal(effectiveConditions(projectCombatConditions(nimble)).has('prone'),true);
assert.equal(effectiveConditions(projectCombatConditions(nimble)).has('off-guard'),false);
assert.equal(effectiveConditions(projectCombatConditions({...nimble,conditions:[...nimble.conditions,{name:'Grabbed' as const}]})).has('off-guard'),true);
assert.equal(effectiveConditions(projectCombatConditions({...nimble,feats:[]})).has('off-guard'),true);

import {quietAlliesGroupModifier,tacticalAcumenLore,unnaturalWildernessInitiative} from '../src/lib/rules/exploration/lowLevelSkillFeats';
import {initializeCombatants,initializeEncounterWithExploration} from '../src/lib/combatEngine';
import {getRecallSkillOptions} from '../src/lib/rules/combat/recallKnowledge';
import {applyPostSpawnExploration} from '../src/lib/rules/combat/encounterEnemies';
const quietLeader={level:3,side:'pc' as const,skillRanks:{stealth:4 as const},feats:[skillSource('Quiet Allies',lowLevelSkillSources.quietAllies,2)]};
const ordinaryFollower={level:3,side:'pc' as const,feats:[]};
const keenFollower={...ordinaryFollower,feats:[skillSource('Keen Follower',lowLevelSkillSources.keenFollower,3,'General')]};
const group=[{owner:quietLeader,modifier:10},{owner:ordinaryFollower,modifier:3},{owner:keenFollower,modifier:7}];
assert.equal(quietAlliesGroupModifier(quietLeader,group),7);
assert.equal(quietAlliesGroupModifier(quietLeader,group.slice(0,2)),3);
assert.equal(quietAlliesGroupModifier({...quietLeader,feats:[]},group),undefined);
assert.equal(quietAlliesGroupModifier(quietLeader,group.slice(0,1)),undefined);
const quietScene={id:'quiet-allies-fixture',title:'Fixture',subtitle:'Fixture',description:'Fixture',severity:'Low' as const,xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright' as const,terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],enemies:[]};
const quietSheet={...base,id:'quiet-leader',level:3,explorationActivity:'Avoid Notice' as const,feats:quietLeader.feats,skills:{...base.skills,stealth:{profRank:4 as const,modifier:10}}};
const followerSheet={...base,id:'quiet-follower',level:3,explorationActivity:'Follow the Expert' as const,feats:keenFollower.feats,skills:{...base.skills,stealth:{profRank:0 as const,modifier:1}}};
const quietActors=initializeCombatants([quietSheet,followerSheet],quietScene,[]).filter(c=>!c.masterCombatantId).map(c=>({...c,conditions:[],initiative:1}));
const quietEnemy={...quietActors[0],id:'quiet-foe',side:'enemy' as const,traits:['humanoid'],perception:0,conditions:[]};
const quietEntries=quietActors.map(c=>({combatantId:c.id,pcName:c.name,stealthTotal:1}));
let groupRolls=0;
const quietResult=applyPostSpawnExploration([...quietActors,quietEnemy],[quietSheet,followerSheet],quietScene,quietEntries,[],{next:()=>{groupRolls++;return 0.99;}});
assert.equal(groupRolls,1);
for(const c of quietResult.filter(c=>c.side==='pc')){
 assert.equal(c.initiative,1);
 assert.ok(c.conditions.some(k=>k.name==='Undetected'&&k.vsId===quietEnemy.id));
}
const tactician={...quietActors[0],feats:[skillSource('Tactical Acumen',lowLevelSkillSources.tacticalAcumen,2)],lores:[{name:'Warfare Lore',modifier:10,profRank:4 as const}]};
const troop={...quietEnemy,traits:['humanoid','troop'],recallLoreSubjects:undefined};
assert.equal(tacticalAcumenLore(tactician,tactician.lores[0],troop.traits),true);
assert.equal(getRecallSkillOptions(tactician,troop).find(o=>o.id==='lore:Warfare Lore')?.dcAdjustment,-2);
assert.equal(getRecallSkillOptions({...tactician,feats:[]},troop).some(o=>o.id==='lore:Warfare Lore'),false);
assert.equal(getRecallSkillOptions(tactician,{...troop,traits:['humanoid']}).some(o=>o.id==='lore:Warfare Lore'),false);
assert.equal(getRecallSkillOptions({...tactician,lores:[{...tactician.lores[0],profRank:2}]},troop).some(o=>o.id==='lore:Warfare Lore'),false);
const boardGames=skillSource('As On the Board, So On the Battlefield','feats:UhIQ1lgwwtoeHFmf',7);
const gameLore={name:'Games Lore',modifier:19,profRank:6 as const};
const gamer={...tactician,level:7,lores:[gameLore],feats:[...tactician.feats!,boardGames]};
assert.equal(getRecallSkillOptions(gamer,troop).find(o=>o.id==='lore:Games Lore')?.dcAdjustment,-2);
assert.equal(getRecallSkillOptions({...gamer,feats:tactician.feats},troop).some(o=>o.id==='lore:Games Lore'),false);
assert.equal(getRecallSkillOptions({...gamer,lores:[{...gameLore,profRank:4}]},troop).some(o=>o.id==='lore:Games Lore'),false);
const strategy:ExplorationHotspot={id:'strategy',label:'Strategy',description:'Read a military plan',skill:'society',dc:30,alternateLore:{names:['Warfare'],dc:16},outcomes:{success:'Understood',failure:'Unclear'}};
const gameSheet={...base,level:7,lores:[gameLore],feats:[boardGames]};
assert.equal(resolveExplorationCheck(strategy,[gameSheet],'auto')?.label,'Games Lore');
assert.equal(resolveExplorationCheck(strategy,[{...gameSheet,feats:[]}],'auto')?.label,'society');
const impression:DialogueOption={...request,checkAction:'make-impression',socialContext:{militaryProfessional:true}};
assert.equal(resolveDialogueCheck(impression,[gameSheet],'auto')?.label,'Games Lore');
assert.notEqual(resolveDialogueCheck({...impression,socialContext:undefined},[gameSheet],'auto')?.label,'Games Lore');



 // Explicit authored context is carried through the real dialogue/exploration check routes.
 const faithful={...base,level:2,skills:{...base.skills,religion:{profRank:4 as const,modifier:10},diplomacy:{profRank:2 as const,modifier:5},intimidation:{profRank:2 as const,modifier:5}},feats:[skillSource('Exhort the Faithful',lowLevelSkillSources.exhortFaithful,2)]};
 const faithfulRequest:DialogueOption={...request,sameFaithActorIds:[faithful.id]};
 assert.equal(resolveDialogueCheck(faithfulRequest,[faithful],'auto')?.label,'Religion · Request');
 assert.equal(resolveDialogueCheck(faithfulRequest,[faithful],'auto')?.modifier,12);
 assert.equal(resolveDialogueCheck({...faithfulRequest,sameFaithActorIds:[]},[faithful],'auto')?.modifier,5);
 assert.equal(resolveDialogueCheck(faithfulRequest,[{...faithful,feats:[]}],'auto')?.modifier,5);
 assert.equal(resolveDialogueCheck({...faithfulRequest,checkAction:'coerce',skill:'intimidation'},[faithful],'auto')?.modifier,12);
 const stagePerformer={...base,level:3,skills:{...base.skills,performance:{profRank:4 as const,modifier:8}},feats:[{...skillSource('Virtuosic Performer',lowLevelSkillSources.virtuosicPerformer,1),extra:'Singing'}]};
 const concert:ExplorationHotspot={...show,performanceSpecialty:'singing'};
 assert.equal(resolveExplorationCheck(concert,[stagePerformer],'auto')?.modifier,9);
 assert.equal(resolveExplorationCheck({...concert,performanceSpecialty:'dance'},[stagePerformer],'auto')?.modifier,8);
 assert.equal(resolveExplorationCheck(concert,[{...stagePerformer,level:7,skills:{...stagePerformer.skills,performance:{profRank:6,modifier:13}}}],'auto')?.modifier,15);
 const strongCoercer={...base,level:3,attributes:{...base.attributes,str:3},skills:{...base.skills,intimidation:{profRank:4 as const,modifier:9}},feats:[skillSource('Intimidating Prowess',lowLevelSkillSources.intimidatingProwess,2)]};
 const menace:DialogueOption={...request,checkAction:'coerce',skill:'intimidation',physicallyMenacingActorIds:[strongCoercer.id]};
 assert.equal(resolveDialogueCheck(menace,[strongCoercer],'auto')?.modifier,10);
 assert.equal(resolveDialogueCheck({...menace,physicallyMenacingActorIds:[]},[strongCoercer],'auto')?.modifier,9);
 assert.equal(resolveDialogueCheck(menace,[{...strongCoercer,level:10,attributes:{...strongCoercer.attributes,str:5},skills:{...strongCoercer.skills,intimidation:{profRank:6,modifier:14}}}],'auto')?.modifier,16);
 const crimeScene:ExplorationHotspot={...show,skill:'society',checkAction:undefined,crimeInvestigation:true};
 assert.equal(resolveExplorationCheck(crimeScene,[guard],'auto')?.modifier,(resolveExplorationCheck({...crimeScene,crimeInvestigation:undefined},[guard],'auto')?.modifier??NaN)+1);
 assert.equal(resolveDialogueCheck({...gather,crimeInvestigation:true},[guard],'auto')?.modifier,resolveDialogueCheck(gather,[guard],'auto')?.modifier);

import {projectKnowTheBeatLore,builderAdditionalLores} from '../src/lib/rules/exploration/skillTrainingFeats';
const chosenBeat={...guard.feats[1],extra:'Legal Lore',slot:'skill-3' as NonNullable<typeof guard.feats[1]['slot']>};
const beatFeats=[guard.feats[0],chosenBeat];
assert.deepEqual(builderAdditionalLores(beatFeats,[],3,2),[{name:'Legal Lore',profRank:2,modifier:7}]);
assert.deepEqual(projectKnowTheBeatLore([],beatFeats,7,2),[{name:'Legal Lore',profRank:2,modifier:11}]);
assert.deepEqual(projectKnowTheBeatLore([], [chosenBeat],3,2),[]);
assert.deepEqual(projectKnowTheBeatLore([], [guard.feats[0],{...chosenBeat,extra:'Dragon Lore'}],3,2),[]);
assert.deepEqual(projectKnowTheBeatLore([], [guard.feats[0],{...chosenBeat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}],3,2),[]);
const existingLegal=[{name:'Legal Lore',profRank:4 as const,modifier:9}];
assert.deepEqual(projectKnowTheBeatLore(existingLegal,beatFeats,3,2),existingLegal);
assert.deepEqual(projectKnowTheBeatLore([{name:'Legal Lore',profRank:0,modifier:2}],beatFeats,3,2),[{name:'Legal Lore',profRank:2,modifier:7}]);
assert.equal(contextualLowLevelSkillModifiers(curseReader,{...cursedItem,checkAction:'identify-magic-oddity'},'occultism')[0]?.value,2);
assert.deepEqual(contextualLowLevelSkillModifiers(curseReader,{...cursedItem,checkAction:'identify-magic-oddity',targetTraits:[]},'occultism'),[]);
assert.equal(resolveExplorationCheck({...concert,checkAction:undefined},[stagePerformer],'auto')?.modifier,9);
assert.equal(resolveExplorationCheck({...concert,checkAction:undefined,performanceSpecialty:undefined},[stagePerformer],'auto')?.modifier,8);

const nativeGuard={...guard,feats:[guard.feats[0],{...guard.feats[1],category:'Archetype' as const}]};
assert.equal(resolveDialogueCheck(gather,[nativeGuard],'auto')?.modifier,resolveDialogueCheck(gather,[guard],'auto')?.modifier);
assert.deepEqual(projectKnowTheBeatLore([], [guard.feats[0],{...chosenBeat,category:'Archetype'}],3,2),[{name:'Legal Lore',profRank:2,modifier:7}]);
const nativeHerbal={...herbal,feats:herbal.feats.map(f=>f.publishedFeatSourceId===lowLevelSkillSources.fresh?{...f,category:'Archetype' as const}:f)};
assert.equal(naturalMedicineIngredientDelta(nativeHerbal,2,'nature',false,[]),2);
const nativeCurse={...curseReader,feats:curseReader.feats.map(f=>f.publishedFeatSourceId===lowLevelSkillSources.familiarOddities?{...f,category:'Archetype' as const}:f)};
assert.equal(contextualLowLevelSkillModifiers(nativeCurse,cursedItem,'occultism')[0]?.value,2);

// Named Lore gear is already implemented in the worn Lore owner; authored
// alternate Lore and owned Lore substitutions must use that same stack.
import {lookupEquipment as lookupLoreGear} from '../src/lib/equipmentCompendium';
{
 const level=5,int=2,rank=2 as const,modifier=level+int+rank;
 for(const [id,subject,value] of [
  ['equipment:SoafdwQVWhs26qsk','Warfare',1],['equipment:q6Wdgi5fE1zovsYh','Warfare',1],
  ['equipment:KpXVjLp5JroHDz4v','Sailing',1],['equipment:Hrz5Uv7wG4UZCR4F','Sailing',2]
 ] as const){
  const source=lookupLoreGear(id);
  assert.ok(source?.type==='equipment',id);
  const plain={...base,level,attributes:{...base.attributes,int},feats:[],equipment:[source.n],equipmentSourceIds:{[source.n]:id},inventory:undefined,
   lores:[{name:subject+' Lore',profRank:rank,modifier}],persistentConditions:[]};
  const inventory=ensureCharacterInventory(plain);
  assert.ok(inventory.some(i=>i.equipmentSourceId===id),id);
  const actor={...plain,inventory:inventory.map(i=>i.equipmentSourceId===id?{...i,carryState:'worn' as const,invested:true,containerId:undefined}:i)};
  const h:ExplorationHotspot={id:'named-lore-item',label:'Use local knowledge',description:'Authored Lore alternative',alternateLore:{names:[subject],dc:20},outcomes:{success:'Found'}};
  assert.equal(resolveExplorationCheck(h,[actor],'auto')?.modifier,modifier+value,id);
  assert.equal(resolveExplorationCheck(h,[{...actor,inventory:actor.inventory.map(i=>({...i,invested:false}))}],'auto')?.modifier,modifier,id);
  assert.equal(resolveExplorationCheck(h,[{...actor,inventory:actor.inventory.map(i=>({...i,carryState:'stowed' as const}))}],'auto')?.modifier,modifier,id);
  assert.equal(resolveExplorationCheck(h,[{...actor,lores:[{...actor.lores[0],modifier:modifier+3}]}],'auto')?.modifier,modifier+3,id);
 }
}

// Authored secret Perception checks use the same source-scoped owners as
// native combat checks. No target traits are inferred from a scene title.
{
 const sense:ExplorationHotspot={id:'sense-forebear',label:'Read the creature',description:'Determine intent',checkAction:'sense-motive',isSecret:true,dc:20,targetTraits:['fey'],outcomes:{success:'Read',failure:'Unclear'}};
 const feat={...classifyImportedFeat('Entreat with Forebears','Class',2),publishedFeatSourceId:'feats:EaIczkGVI5DUo3c9'};
 const plain={...base,className:'Sorcerer' as const,subclass:'Fey Bloodline',level:2,perception:9,feats:[],persistentConditions:[]};
 const actor={...plain,feats:[feat]};
 assert.equal(resolveExplorationCheck(sense,[actor],'auto')?.modifier,10);
 assert.equal(resolveDialogueCheck({...sense},[actor],'auto')?.modifier,10);
 assert.equal(resolveDialogueAttempt({...sense},[actor],'auto',()=>10)?.succeeded,true);
 assert.equal(resolveDialogueAttempt({...sense},[plain],'auto',()=>10)?.succeeded,false);
 assert.equal(resolveExplorationCheck({...sense,targetTraits:['humanoid']},[actor],'auto')?.modifier,9);
 assert.equal(resolveExplorationCheck({...sense,targetTraits:undefined},[actor],'auto')?.modifier,9);
 assert.equal(resolveExplorationCheck({...sense,checkAction:'detect-shapechanged-disguise'},[actor],'auto')?.modifier,10);
 assert.equal(challengePerceptionModifier(actor),9);
 assert.equal(resolveExplorationCheck(sense,[{...actor,subclass:'Angelical Bloodline'}],'auto')?.modifier,9);
 const devilFeat={...classifyImportedFeat("Devil's Advocate",'Ancestry',1),slot:'ancestry-1' as const,sourceLink:undefined,publishedFeatSourceId:'feats:8nF3r3NHW2uSRgwb'};
 const human={...plain,ancestry:'Human',heritage:'Versatile Human',feats:[devilFeat]};
 assert.equal(resolveExplorationCheck({...sense,targetTraits:['devil']},[human],'auto')?.modifier,11);
 assert.equal(resolveExplorationCheck({...sense,targetTraits:['fiend']},[human],'auto')?.modifier,9);
 assert.equal(challengePerceptionModifier(human),9);
}

// Terrain initiative uses an explicitly selected natural region and one d20.
{
 const spotter={...skillSource('Wilderness Spotter',lowLevelSkillSources.wildernessSpotter,2),extra:'Forest'};
 const actor={...base,level:4,feats:[spotter],explorationActivity:'Scout' as const,perception:4,skills:{...base.skills,survival:{profRank:4 as const,modifier:12}},persistentConditions:[]};
 const scene={...quietScene,naturalRegion:'forest' as const};
 const chosen=initializeCombatants([actor],scene,[]).find(c=>c.sourceCharacterId===actor.id)!;
 assert.equal(chosen.initiativeStatistic,'survival');
 assert.equal(initializeCombatants([actor],quietScene,[]).find(c=>c.sourceCharacterId===actor.id)?.initiativeStatistic,'perception');
 assert.equal(initializeCombatants([actor],{...scene,naturalRegion:'swamp'},[]).find(c=>c.sourceCharacterId===actor.id)?.initiativeStatistic,'perception');
 assert.equal(initializeCombatants([{...actor,feats:[]}],scene,[]).find(c=>c.sourceCharacterId===actor.id)?.initiativeStatistic,'perception');
 assert.equal(initializeCombatants([{...actor,explorationActivity:'Avoid Notice'}],scene,[]).find(c=>c.sourceCharacterId===actor.id)?.initiativeStatistic,'stealth');
 const weird={...actor,feats:[skillSource("That's Not Natural!",lowLevelSkillSources.thatsNotNatural,4)]};
 const enemy:import('../src/types/pf2e').EnemyStatblock={id:'wilderness-undead',name:'Undead foe',level:1,traits:['undead'],maxHp:20,ac:15,speedFt:25,perception:5,saves:{fortitude:5,reflex:5,will:5},skills:{stealth:5},weapons:[],abilities:[],recallKnowledgeDC:15,recallKnowledgeSkills:['religion'],tactics:'brute',spawnX:5,spawnY:5,tokenColor:'#666',conditionalFlag:'remove-foe'};
 const live={...scene,enemies:[enemy]};
 const run=(sheet:typeof base,flags:string[]=[])=>initializeEncounterWithExploration([sheet],live,flags,'none',[],{next:()=>.5}).initiativeObservations[0];
 const searching={...weird,explorationActivity:'Search' as const};
 const normal={...searching,feats:[]};
 assert.equal(run(searching).total,run(normal).total+1);
 assert.equal(run(searching,['remove-foe']).total,run(normal,['remove-foe']).total);
 assert.equal(run(weird).total,run({...weird,feats:[]}).total); // Scout and feat are circumstance, not additive

 assert.equal(unnaturalWildernessInitiative(weird,'forest',[['undead']])[0]?.value,1);
 assert.deepEqual(unnaturalWildernessInitiative(weird,'forest',[['humanoid']]),[]);
 assert.deepEqual(unnaturalWildernessInitiative(weird,undefined,[['undead']]),[]);
 assert.equal(unnaturalWildernessInitiative({...weird,level:7,skills:{...weird.skills,survival:{profRank:6,modifier:16}}},'forest',[['fey']])[0]?.value,2);
}

import {resolveCombatPerceptionDC as ordinaryWildernessDC,resolveStealthPerceptionDC} from '../src/lib/rules/combat/statistics';
{
 const feat=skillSource("That's Not Natural!",lowLevelSkillSources.thatsNotNatural,4);
 const observer={...quietActors[0],level:4,feats:[feat],naturalRegion:'forest' as const,skillRanks:{...quietActors[0].skillRanks,survival:4 as const},conditions:[]};
 const undead={...quietEnemy,traits:['undead']};
 const baseDC=ordinaryWildernessDC(observer,undead.id).dc;
 assert.equal(resolveStealthPerceptionDC(observer,undead).dc,baseDC+1);
 assert.equal(resolveStealthPerceptionDC({...observer,level:7,skillRanks:{...observer.skillRanks,survival:6}},undead).dc,baseDC+1);
 assert.equal(resolveStealthPerceptionDC(observer,{...undead,traits:['humanoid']}).dc,baseDC);
 assert.equal(resolveStealthPerceptionDC({...observer,naturalRegion:undefined},undead).dc,baseDC);
 assert.equal(resolveStealthPerceptionDC({...observer,feats:[]},undead).dc,baseDC);
}

{
 const scholar={...base,level:7,skills:{...base.skills,society:{profRank:6 as const,modifier:20},arcana:{profRank:2 as const,modifier:6}},
  feats:[classifyImportedFeat('Archaeologist Dedication','Archetype',2),classifyImportedFeat('Scholastic Identification','Skill',7)]};
 const decode:ExplorationHotspot={id:'culture-decode',label:'Read',description:'Writing',skill:'arcana',checkAction:'decipher-writing',dc:22,outcomes:{success:'Read'}};
 assert.ok(authoredSkillChoices(decode,scholar,undefined).includes('society'));
 assert.ok(!authoredSkillChoices(decode,{...scholar,feats:scholar.feats.slice(1)},undefined).includes('society'));
 const identify:ExplorationHotspot={...decode,checkAction:'identify-magic-item'};
 assert.ok(!authoredSkillChoices(identify,scholar,undefined).includes('society'));
 assert.ok(authoredSkillChoices({...identify,culturalSignificance:true},scholar,undefined).includes('society'));
 const speaker={...base,level:7,skills:{...base.skills,diplomacy:{profRank:6 as const,modifier:15}},feats:[classifyImportedFeat('Shameless Request','Skill',7)]};
 const outrageous:DialogueOption={id:'request-surcharge',label:'Request',skill:'diplomacy',checkAction:'request',dc:25,socialContext:{outrageousRequestDcIncrease:3},outcomes:{success:'Yes',failure:'No'}};
 assert.equal(resolveDialogueCheck(outrageous,[speaker],'auto')?.dc,23);
 assert.equal(resolveDialogueCheck({...outrageous,socialContext:{}},[speaker],'auto')?.dc,25);
 assert.equal(resolveDialogueCheck(outrageous,[{...speaker,feats:[]}],'auto')?.dc,25);
 const purist={...base,level:8,perception:0,feats:[classifyImportedFeat('Twilight Speaker Dedication','Archetype',2),classifyImportedFeat('Ilverani Purist','Skill',8)]};
 const motive:DialogueOption={id:'purist-sense',label:'Sense Motive',checkAction:'sense-motive',dc:20,isSecret:true,targetTraits:['humanoid','human'],outcomes:{success:'Read',failure:'Unclear',criticalFailure:'Misread'}};
 assert.equal(resolveDialogueAttempt(motive,[purist],'auto',()=>1)?.narrative,'Unclear');
 assert.equal(resolveDialogueAttempt({...motive,targetTraits:['humanoid','elf']},[purist],'auto',()=>1)?.narrative,'Misread');
 assert.equal(resolveDialogueAttempt({...motive,targetTraits:undefined},[purist],'auto',()=>1)?.narrative,'Misread');
}

{
 const root={...classifyImportedFeat('Magaambyan Attendant Dedication','Archetype',2),extra:'Emerald Boughs'};
 const feat=classifyImportedFeat('Emerald Boughs Accustomation','Skill',6);
 const scholar={...base,level:6,skills:{...base.skills,society:{profRank:4 as const,modifier:12}},feats:[root,feat]};
 const h:ExplorationHotspot={id:'subsist-bough',label:'Subsist',description:'Find shelter',skill:'society',checkAction:'subsist',inSettlement:true,dc:20,outcomes:{success:'Shelter found',criticalSuccess:'Ample shelter',failure:'No shelter'}};
 const outcome=resolveExplorationAttempt(h,resolveExplorationCheck(h,[scholar],'auto'),()=>8);
 assert.equal(outcome?.check?.degree,'criticalSuccess');
 assert.equal(outcome?.subsistAdditionalCreatures,2);
 assert.equal(resolveExplorationAttempt(h,resolveExplorationCheck(h,[{...scholar,feats:[{...root,extra:'Rain-Scribes'},feat]}],'auto'),()=>8)?.check?.degree,'success');
 const writingMaster={...scholar,level:8,skills:{...scholar.skills,society:{profRank:6 as const,modifier:15}},feats:[classifyImportedFeat('Scrollmaster Dedication','Archetype',6),classifyImportedFeat('Unravel Mysteries','Skill',8)]};
 assert.equal(hotspotMinutes({...writing,timeMinutes:4},writingMaster,'society'),2);
 assert.equal(hotspotMinutes({...writing,timeMinutes:4},{...writingMaster,feats:writingMaster.feats.slice(1)},'society'),4);
}

{
 const tasteFeat=classifyImportedFeat('Supertaster','General',7);
 const taster={...base,level:7,skills:{...base.skills,nature:{profRank:2 as const,modifier:10}},feats:[tasteFeat]};
 const taste:DialogueOption={id:'taste',label:'Taste a mineral sample',skill:'nature',checkAction:'recall-knowledge-material-taste',isSecret:true,dc:22,outcomes:{success:'Identified',failure:'Unknown'}};
 assert.equal(tasteFeat.publishedFeatSourceId,'feats:fOIUmDGa9gkeCHA0');
 assert.equal(resolveDialogueCheck(taste,[taster],'auto')?.modifier,resolveDialogueCheck(taste,[{...taster,feats:[]}],'auto')!.modifier+2);
 assert.equal(resolveDialogueCheck({...taste,checkAction:undefined},[taster],'auto')?.modifier,resolveDialogueCheck({...taste,checkAction:undefined},[{...taster,feats:[]}],'auto')?.modifier);
 assert.equal(resolveDialogueCheck(taste,[{...taster,level:6}],'auto')?.modifier,resolveDialogueCheck(taste,[{...taster,level:6,feats:[]}],'auto')?.modifier);
}
