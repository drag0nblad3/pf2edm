import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {saveFixtureCheckpoint,loadFixtureCheckpoint} from './integration-checkpoint-authority';
import type {CombatEncounterData,CharacterSheet} from '../src/types/pf2e';

const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf')!;
assert.ok(wolf);
const storageData=new Map<string,string>();
const storage={getItem:(k:string)=>storageData.get(k)??null,setItem:(k:string,v:string)=>{storageData.set(k,v)},removeItem:(k:string)=>{storageData.delete(k)}};
for(const level of [1,2,3,4,5]){
 const draft=createRecommendedDraft('Fighter',level);
 const pc=buildCharacterSheetFromDraft({...draft,name:'Integration Fighter '+level});
 assert.equal(pc.level,level);
 assert.ok(pc.maxHp>0&&pc.weapons.length>0);
 // Serialize the actual builder output, rather than invent a combatant.
 const restored=JSON.parse(JSON.stringify(pc)) as CharacterSheet;
 const encounter:CombatEncounterData={id:'agent-d-fixture',title:'Agent D fixture',subtitle:'Verification only',description:'Movement and checkpoint regression',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[instantiateCreature({compendiumId:wolf.id,id:'wolf-'+level,spawnX:8,spawnY:8})]};
 const combatants=initializeCombatants([restored],encounter,[]);
 const hero=combatants.find(c=>c.side==='pc')!;
 const enemy=combatants.find(c=>c.side==='enemy')!;
 assert.ok(hero&&enemy);
 assert.equal(hero.level,level);
 assert.equal(hero.maxHp,pc.maxHp);
 assert.equal(hero.ac,pc.ac);
 assert.equal(hero.speedFt,pc.speedFt);
 assert.equal(hero.actionsRemaining,3);
 assert.equal(hero.weapons[0].attackBonus,pc.weapons[0].attackBonus);
 assert.equal(hero.weapons[0].damageDice,pc.weapons[0].damageDice);
 assert.equal(enemy.maxHp,wolf.hp);
 assert.equal(enemy.ac,wolf.ac);
 const snapshot=initialCombatantSnapshot(combatants);
 const geometry={encounter,tileMap:new Map(),strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id}};
 const move=moveRequest('fixture-move-'+level,hero.id,'stride',2,1);
 const result=dispatchCombatAction(snapshot,move,0,geometry,new SeededRandom(42));
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const moved=result.snapshot.state.find(c=>c.id===hero.id)!;
 assert.equal(moved.actionsRemaining,2);
 assert.equal(moved.x,2);
 assert.equal(snapshot.state.find(c=>c.id===hero.id)!.x,1);
 const identity=encounterCheckpointIdentity('agent-d','fixture','none',[pc],[]);
 const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:result.snapshot,ownerId:hero.id,round:1,sequence:1,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 const key='fixture:'+level;
 assert.equal(loadFixtureCheckpoint(storage,key,identity,[restored],encounter,[]).status,'empty');
 saveFixtureCheckpoint(storage,key,checkpoint,[restored],encounter,[]);
 const loaded=loadFixtureCheckpoint(storage,key,identity,[restored],encounter,[]);
 assert.equal(loaded.status,'loaded');
 if(loaded.status!=='loaded')throw Error('Expected saved encounter');
 assert.deepEqual(loaded.value,JSON.parse(JSON.stringify(checkpoint)));
 const duplicate=dispatchCombatAction(loaded.value.snapshot,move,0,geometry,new SeededRandom(99));
 assert.deepEqual(duplicate.snapshot,loaded.value.snapshot);
 assert.equal(loadFixtureCheckpoint(storage,key,identity+'-wrong',[restored],encounter,[]).status,'invalid');
}
console.log('Agent D builder/equipment/bestiary/encounter/checkpoint integration fixtures: levels 1–5.');

await import('./integration-published-prepared-spells');

await import('./integration-published-strikes');

await import('./integration-overlapping-spells');

await import('./integration-worn-statistic-ownership');

await import('./integration-published-cantrips');
