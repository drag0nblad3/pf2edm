// Combined checkpoint regression: use authoritative sheet and encounter
// placement, never derive the expected maps from a restored actor.
import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {setWornItemRule,expectedWornSaveAcquisitions,expectedEncounterWornSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {spendAbilityResource} from '../src/lib/rules/integration/abilityResources';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity} from '../src/lib/rules/integration/encounterCheckpoint';
import wornCatalog from '../src/data/compendium/runtime-worn-save-rules.json';
import monsterCatalog from '../src/data/compendium/runtime-monster-save-rules.json';

const item=wornCatalog.records[0],monster=monsterCatalog.records[0];
const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
const sheet=setWornItemRule({...base,id:'combined-sheet',equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',armorResilient:0,wornItemRules:[]},item.id,true);
const stat=instantiateCreature({compendiumId:monster.parentId,id:'combined-creature',spawnX:7,spawnY:7});
const encounter={id:'combined-checkpoint',title:'Combined checkpoint',subtitle:'Fixture',description:'Regression only',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[stat]};
const actors=initializeCombatants([sheet],encounter,[]);
const hero=actors.find(a=>a.side==='pc'),enemy=actors.find(a=>a.side==='enemy');
const roots=expectedMonsterSaveRoots(encounter.enemies,[]),acquisitions=expectedWornSaveAcquisitions([sheet]);
assert.ok(hero&&enemy&&hero.wornSaveAcquisition&&enemy.monsterSaveRoot);
assert.deepEqual(hero.wornSaveAcquisition,acquisitions.get(hero.id));
assert.deepEqual(enemy.monsterSaveRoot,roots.get(enemy.id));
const abilityResources=spendAbilityResource(undefined,enemy.id,'fixture:limited-use',{kind:'scope',scope:'encounter',limit:1},{encounterId:encounter.id,round:1});
assert.ok(abilityResources);
const state=actors.map(a=>a.id===enemy.id?{...a,abilityResources}:a);
const identity=encounterCheckpointIdentity('combined',encounter.id,'none',[sheet],[]);
const checkpoint=state=>({version:1,identity,snapshot:initialCombatantSnapshot(state),ownerId:hero.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'});
const decode=(state,expectedRoots=roots,expectedAcquisitions=acquisitions)=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(state)),identity,expectedRoots,expectedAcquisitions,expectedEncounterWornSkills([sheet])).snapshot.state;
assert.deepEqual(decode(state),JSON.parse(JSON.stringify(state)));
const mutate=(id,fn)=>state.map(a=>a.id===id?fn(a):a);
assert.throws(()=>decode(mutate(enemy.id,a=>({...a,abilityResources:{...a.abilityResources,ownerId:hero.id}}))),/Malformed ability resources/);
assert.throws(()=>decode(mutate(enemy.id,a=>({...a,monsterSaveRoot:{...a.monsterSaveRoot,revision:'stale'}}))),/Invalid or stale/);
assert.throws(()=>decode(mutate(hero.id,a=>({...a,wornSaveAcquisition:{...a.wornSaveAcquisition,revision:'stale'}}))),/Invalid or stale/);
assert.throws(()=>decode(state,new Map(),acquisitions),/differs from encounter placement/);
assert.throws(()=>decode(state,roots,new Map()),/differs from character sheet/);
console.log('Combined checkpoint: valid mixed resource/monster/equipment state reloads, independent corruption of each boundary rejects.');
