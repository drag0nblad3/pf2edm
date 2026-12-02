import assert from 'node:assert/strict';
import { automaticKnowledgeOptions, automaticKnowledgeAvailable } from '../src/lib/skillAutomaticKnowledge';
import { scoutInitiativeBonus, personalInitiativeBonus, explorationPerception, followExpertStealth } from '../src/lib/skillExploration';
import { crawlDistance, movementAllowedWhileProne } from '../src/lib/skillMobility';
import type { Combatant, CharacterSheet, ImportedFeat } from '../src/types/pf2e';
import type { RecallSkillOption } from '../src/lib/enemyIntel';
const feat=(name:string,extra?:string)=>({name,extra}) as ImportedFeat;
const actor={level:3,speedFt:25,conditions:[{name:'Prone'}],skillRanks:{arcana:4,acrobatics:4},feats:[feat('Automatic Knowledge','Arcana'),feat('Assurance (Arcana)'),feat('Nimble Crawl')]} as Combatant;
const options:RecallSkillOption[]=[
  {id:'skill:arcana',label:'Arcana',modifier:10,dcAdjustment:0},
  {id:'assurance:arcana',label:'Arcana (Assurance)',modifier:7,assuredTotal:17,dcAdjustment:0},
  {id:'assurance:society',label:'Society (Assurance)',modifier:7,assuredTotal:17,dcAdjustment:0},
];
assert.deepEqual(automaticKnowledgeOptions(actor,options),[options[1]]);
assert.deepEqual(automaticKnowledgeOptions({...actor,skillRanks:{arcana:2}},options),[]);
assert.deepEqual(automaticKnowledgeOptions({...actor,feats:[feat('Automatic Knowledge','Arcana')]},options),[]);
assert.deepEqual(automaticKnowledgeOptions({...actor,feats:[feat('Automatic Knowledge'),feat('Assurance (Arcana)')]},options),[]);
assert.equal(automaticKnowledgeAvailable(undefined,1),true);
assert.equal(automaticKnowledgeAvailable(1,1),false);
assert.equal(automaticKnowledgeAvailable(1,2),true);
assert.equal(crawlDistance(actor),10);
assert.equal(crawlDistance({...actor,feats:[]}),5);
assert.equal(crawlDistance({...actor,skillRanks:{acrobatics:2}}),5);
assert.equal(crawlDistance({...actor,skillRanks:{acrobatics:6}}),25);
assert.equal(crawlDistance({...actor,conditions:[{name:'Prone'},{name:'Encumbered'}]}),5);
assert.equal(movementAllowedWhileProne(true,'stride'),false);
assert.equal(movementAllowedWhileProne(true,'crawl'),true);
assert.equal(movementAllowedWhileProne(false,'crawl'),false);
assert.equal(movementAllowedWhileProne(false,'stride'),true);
const pc={level:3,perception:8,skills:{stealth:{modifier:3,profRank:0}},explorationActivity:'Scout',feats:[feat('Scout Dedication'),feat('Incredible Initiative')],specials:[]} as unknown as CharacterSheet;
assert.equal(scoutInitiativeBonus(pc),2);
assert.equal(scoutInitiativeBonus({...pc,feats:[]}),1);
assert.equal(scoutInitiativeBonus({...pc,explorationActivity:'Avoid Notice'}),0);
assert.equal(personalInitiativeBonus(pc),2);
assert.equal(personalInitiativeBonus({...pc,feats:[]}),0);
assert.equal(explorationPerception(pc,[{name:'Sickened',value:1},{name:'Frightened',value:2}]),6);
assert.deepEqual(followExpertStealth(pc,[{name:'Clumsy',value:1}],4),{modifier:5,circumstance:2});
assert.deepEqual(followExpertStealth({...pc,skills:{...pc.skills,stealth:{modifier:8,profRank:2}}},[],6),{modifier:8,circumstance:3});
console.log('Exploration, Automatic Knowledge and mobility regression checks passed');
