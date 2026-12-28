import './campaign-wary-disarmament.cases';
import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {hazardSearchChoices,attemptHazardSearch,prepareHazardDisable,hazardSearchPlans} from '../src/lib/campaigns/hazardSearch';
import type {CharacterSheet,ExplorationScene} from '../src/types/pf2e';

const pitScene=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).find((n):n is ExplorationScene=>n.type==='exploration'&&!!n.hazardPlacements?.some(h=>h.sourceId==='hazards:OekigjNLNp9XENjx'))!;
const searcher={id:'searcher',name:'Searcher',source:'builder',className:'Wizard',level:1,currentHp:12,perception:8,explorationActivity:'Search'} as CharacterSheet;
const empty={states:{},flags:[]};
const choice=hazardSearchChoices(pitScene,empty,[searcher],{})!;
assert.equal(choice.label,'Search the disused salvage sluice');
const found=attemptHazardSearch(pitScene,empty,[searcher],{},searcher.id,()=>12)!;
assert.equal(found.discovered,true);
assert.equal(found.placementId,pitScene.hazardPlacements![0].id);
assert.equal(prepareHazardDisable(pitScene,{states:{[found.placementId]:found.state},flags:[found.flag]},{...searcher,equipment:["Thieves' Toolkit"]},{},{accessAndToolkitReady:true,triggerSettlementReady:true}),undefined);
assert.equal(hazardSearchChoices({...pitScene,id:'foreign'},empty,[searcher],{}),undefined);

const legacyScene={...pitScene,hazardPlacements:pitScene.hazardPlacements?.map(({searchArea,...rest})=>rest)};
assert.equal(hazardSearchChoices(legacyScene,empty,[searcher],{})?.label,choice.label);

const frightened={...searcher,persistentConditions:[{name:'Frightened' as const,value:2}]};
const impaired=attemptHazardSearch(pitScene,empty,[frightened],{},frightened.id,()=>12)!;
assert.equal(impaired.gmCheck?.total,18);
assert.equal(attemptHazardSearch(pitScene,empty,[searcher],{[searcher.id]:[{name:'Unconscious'}]},searcher.id,()=>{throw Error('ineligible roll');}),undefined);
assert.equal(attemptHazardSearch(pitScene,empty,[searcher],{[searcher.id]:[{name:'Blinded'}]},searcher.id,()=>{throw Error('unknown sensory modality');}),undefined);

import {reserveExplorationResult,explorationCheckpointIssue,pendingHazardIssue} from '../src/lib/campaigns/explorationAttempts';
import {sceneExitIssue} from '../src/lib/campaigns/sceneRoutes';
const session=createCampaignState().sessions.find(s=>Object.hasOwn(s.nodes,pitScene.id))!;
const authored=pitScene.hazardPlacements![0];
const pending={placementId:authored.id,sourceId:authored.sourceId,phase:'trigger-pending' as const,targetId:searcher.id,transactionId:'test-trigger'};
const saved={currentNodeId:pitScene.id,hotspotResults:{},simpleHazardStates:{[authored.id]:pending}};
assert.equal(explorationCheckpointIssue(session,saved,[searcher.id]),undefined);
assert.ok(pendingHazardIssue(saved.simpleHazardStates));
assert.ok(sceneExitIssue(session,pitScene.id,pitScene.nextNodeId,{flags:[],visitedLeadIds:[],discoveredMarkerIds:[],hotspotResults:{},simpleHazardStates:saved.simpleHazardStates}));
assert.ok(explorationCheckpointIssue(session,{...saved,currentNodeId:pitScene.nextNodeId},[searcher.id]));
assert.ok(explorationCheckpointIssue(session,{...saved,simpleHazardStates:{foreign:pending}},[searcher.id]));
assert.ok(explorationCheckpointIssue(session,{...saved,simpleHazardStates:{[authored.id]:{...pending,phase:'spent'}}},[searcher.id]));
const h=pitScene.hotspots[0],ref={current:{} as Record<string,string>};
assert.equal(reserveExplorationResult(ref,pitScene,h.id,'Failure'),true);
assert.equal(reserveExplorationResult(ref,pitScene,h.id,'Success'),false);
assert.equal(ref.current[h.id],'Failure');

import {hazardPerceptionRank} from '../src/lib/rules/exploration/hazardChecks';
assert.equal(hazardPerceptionRank({...searcher,className:'Fighter',level:8}),6,'Higher-level native character can search expert-rank hazards using class progression');

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const trapFinder={...searcher,className:'Rogue',explorationActivity:'Scout',feats:[classifyImportedFeat('Trap Finder','Class',1)]} as CharacterSheet;
assert.ok(hazardSearchChoices(pitScene,empty,[trapFinder],{})?.actors.some(a=>a.id===trapFinder.id));
const spotted=attemptHazardSearch(pitScene,empty,[trapFinder],{},trapFinder.id,()=>12)!;
assert.equal(spotted.gmCheck?.total,21);
assert.equal(spotted.minutes,0);
 
// The same source-owned detection permission applies to a real authored
// haunt without bypassing its rank requirement or admitting normal traps.
const hauntScene=createCampaignState().sessions.flatMap(s=>Object.values(s.nodes)).find((n):n is ExplorationScene=>n.type==='exploration'&&!!n.hazardPlacements?.some(h=>h.sourceId==='hazards:g9HovYB4pfHgIML9'))!;
const soother={...searcher,className:'Fighter',level:15,ancestry:'Human',heritage:'Duskwalker',perception:60,explorationActivity:'Scout',feats:[{...classifyImportedFeat('Spirit Soother','Ancestry',5),slot:'Ancestry Feat 5'}]} as CharacterSheet;
assert.ok(hazardSearchChoices(hauntScene,empty,[soother],{})?.actors.some(a=>a.id===soother.id));
const foundHaunt=attemptHazardSearch(hauntScene,empty,[soother],{},soother.id,()=>10)!;
assert.equal(foundHaunt.discovered,true);
assert.equal(foundHaunt.minutes,0);
assert.equal(foundHaunt.gmCheck?.total,70);
assert.equal(hazardSearchChoices(pitScene,empty,[soother],{})?.actors.length,0);
assert.equal(hazardSearchChoices(hauntScene,empty,[{...soother,feats:[]}],{})?.actors.length,0);
assert.equal(hazardSearchChoices(hauntScene,empty,[{...soother,heritage:'Versatile Human'}],{})?.actors.length,0);

// General feats use the actual secret detection route and game clock.
const thoroughFeat=classifyImportedFeat('Thorough Search','General',3);
const thoroughSearcher:CharacterSheet={...searcher,className:'Fighter',level:3,feats:[thoroughFeat]};
assert.deepEqual(hazardSearchPlans(thoroughSearcher).map(p=>[p.thorough,p.minutes]),[[false,10],[true,20]]);
const thoroughRoll=Math.max(2,found.gmCheck!.dc-thoroughSearcher.perception-2);
assert.ok(thoroughRoll<=19);
const careful=attemptHazardSearch(pitScene,empty,[thoroughSearcher],{},thoroughSearcher.id,()=>thoroughRoll,true)!;
assert.equal(careful.minutes,20);
assert.equal(careful.gmCheck?.total,thoroughRoll+thoroughSearcher.perception+2);
assert.equal(careful.gmCheck?.degree,'criticalSuccess');
assert.equal(careful.discovered,true);
assert.equal(attemptHazardSearch(pitScene,empty,[searcher],{},searcher.id,()=>{throw Error('unowned slow search rolled');},true),undefined);
const fastFeat=classifyImportedFeat('Expeditious Search','General',7);
const fastSearcher:CharacterSheet={...thoroughSearcher,level:8,feats:[fastFeat]};
assert.equal(hazardSearchPlans(fastSearcher)[0].minutes,5);
assert.equal(attemptHazardSearch(pitScene,empty,[fastSearcher],{},fastSearcher.id,()=>12)?.minutes,5);
assert.deepEqual(hazardSearchPlans({...fastSearcher,feats:[fastFeat,thoroughFeat]}).map(p=>p.minutes),[5,10]);
assert.equal(hazardSearchPlans({...fastSearcher,explorationActivity:'Scout'})[0].minutes,0);


// Search of the actual campaign pit uses the existing discovery bonus and
// Seek-scoped invested gear, in one typed stack.
import {createStarterRoster as hazardRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {setWornItemRule} from '../src/lib/rules/imports/wornItemModifiers';
{
 const base={...hazardRoster(1).find(p=>p.id==='iconic-merisiel')!,explorationActivity:'Search' as const,perception:8,persistentConditions:[],equipment:[],inventory:undefined,wornItemRules:[],passiveItemBase:'pathbuilder-skill-perception-v1' as const,feats:[]};
 const gear=setWornItemRule({...base,equipment:["Diviner's Nose Chain"]},'equipment:O6deRhRldwTqMP97',true);
 const dose={name:'Consumable Effect' as const,sourceId:'equipment:7Y2yOr4ltpP2tyuL',applicationId:'activation:preventive-dose',value:1,expiresAtSeconds:3600};
 const total=(pc:CharacterSheet,conditions:Record<string,import('../src/types/pf2e').ConditionInstance[]>={})=>attemptHazardSearch(pitScene,empty,[pc],conditions,pc.id,()=>12)?.gmCheck?.total;
 assert.equal(total(gear),Number(total(base))+1);
 const enhanced={...gear,persistentConditions:[dose]};
 assert.equal(total(enhanced),Number(total(base))+2);
 assert.equal(total(enhanced,{[gear.id]:[]}),total(gear));
 assert.equal(total(setWornItemRule(gear,'equipment:O6deRhRldwTqMP97',false)),total(base));
}

// The real hazard detection roll uses the same owned worn-item modifiers
// as ordinary checks, without double stacking or inventing target facts.
const chain={sourceId:'equipment:O6deRhRldwTqMP97',invested:false};
const wings={sourceId:'equipment:NiO3YZ6e9RmajCS7',invested:true};
const equipped:CharacterSheet={...searcher,equipment:["Diviner's Nose Chain",'Umbral Wings'],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[chain,wings]};
const searchTotal=(pc:CharacterSheet)=>attemptHazardSearch(pitScene,empty,[pc],{},pc.id,()=>12)?.gmCheck?.total;
assert.equal(searchTotal(equipped),21);
assert.equal(searchTotal({...equipped,equipment:[]}),20);
assert.equal(searchTotal({...equipped,equipment:['Umbral Wings'],wornItemRules:[{...wings,invested:false}]}),20);
assert.equal(searchTotal({...equipped,passiveItemBase:undefined}),20);
assert.equal(searchTotal({...trapFinder,equipment:equipped.equipment,passiveItemBase:equipped.passiveItemBase,wornItemRules:equipped.wornItemRules}),21);
assert.equal(searchTotal({...equipped,persistentConditions:[{name:'Frightened',value:2}]}),19);

// Explicit non-structure placement and owned terrain choice permit Survival
// on the same secret Search roll. This fixture is not a campaign retag.
{
 const base={...hazardRoster(1).find(p=>p.id==='iconic-merisiel')!,level:3,explorationActivity:'Search' as const,perception:8,persistentConditions:[],equipment:[],inventory:undefined,wornItemRules:[],passiveItemBase:undefined,skills:{...hazardRoster(1).find(p=>p.id==='iconic-merisiel')!.skills,survival:{profRank:4 as const,modifier:14}}};
 const spotter={...classifyImportedFeat('Wilderness Spotter','Skill',2),publishedFeatSourceId:'feats:BV5jpSifVJsTwoO7',extra:'Forest'};
 const actor={...base,feats:[spotter]};
 const scene={...pitScene,hazardPlacements:pitScene.hazardPlacements!.map(p=>({...p,naturalRegion:'forest' as const}))};
 const run=(pc:CharacterSheet,site=scene,thorough=false)=>attemptHazardSearch(site,empty,[pc],{},pc.id,()=>12,thorough);
 assert.equal(run(actor)?.statistic,'survival');
 assert.equal(run(actor)?.gmCheck?.total,26);
 assert.equal(run(actor)?.minutes,10);
 assert.equal(run({...actor,feats:[]})?.statistic,'perception');
 assert.equal(run({...actor,feats:[{...spotter,extra:'Swamp'}]})?.statistic,'perception');
 assert.equal(attemptHazardSearch(pitScene,empty,[actor],{},actor.id,()=>12)?.statistic,'perception');
 assert.equal(run({...actor,skills:{...actor.skills,survival:{profRank:2,modifier:14}}})?.statistic,'perception');
 assert.equal(run({...actor,persistentConditions:[{name:'Frightened',value:2}]})?.gmCheck?.total,24);
 assert.notEqual(attemptHazardSearch({...hauntScene,hazardPlacements:hauntScene.hazardPlacements!.map(p=>({...p,naturalRegion:'forest' as const}))},empty,[actor],{},actor.id,()=>12)?.statistic,'survival');
 const careful={...actor,className:'Fighter',feats:[spotter,thoroughFeat]};
 assert.equal(run(careful,scene,true)?.statistic,'perception');
 assert.equal(run(careful,scene,true)?.minutes,20);
}

// Haunt Ingenuity admits a real passive haunt search, not an unrelated trap.
const ingenuity={...searcher,className:'Thaumaturge',level:1,perception:60,explorationActivity:'Scout',feats:[{...classifyImportedFeat('Haunt Ingenuity','Class',1),publishedFeatSourceId:'feats:iP01b6eyUm4m6KQp'}]} as CharacterSheet;
assert.ok(hazardSearchChoices(hauntScene,empty,[ingenuity],{})?.actors.some(a=>a.id===ingenuity.id));
assert.equal(hazardSearchChoices(pitScene,empty,[ingenuity],{})?.actors.length,0);
assert.equal(hazardSearchChoices(hauntScene,empty,[{...ingenuity,feats:[]}],{})?.actors.length,0);

import {dialogueMinutes} from '../src/lib/campaigns/explorationTime';
assert.equal(dialogueMinutes({checkAction:'seek',timeMinutes:10},fastSearcher),5);
assert.equal(dialogueMinutes({checkAction:'seek',timeMinutes:0.1},fastSearcher),0.1);
assert.equal(dialogueMinutes({checkAction:'seek',timeMinutes:10},{...fastSearcher,explorationActivity:'Scout'}),10);
