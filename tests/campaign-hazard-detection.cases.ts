import assert from 'node:assert/strict';
import {createCampaignState} from '../src/data/campaigns/factory';
import {hazardSearchChoices,attemptHazardSearch,prepareHazardDisable} from '../src/lib/campaigns/hazardSearch';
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
