import assert from 'node:assert/strict';
import type {GridTile} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {swimTogetherRequest} from '../src/lib/rules/integration/swimTogether';

const speakerPlacement=instantiateCreature({compendiumId:'pathfinder-monster-core:NAKHn3jzuaZTerir',id:'together-speaker',spawnX:1,spawnY:1});
const animalPlacement=instantiateCreature({compendiumId:'pathfinder-monster-core:WamGnH8v0QHz8NFr',id:'together-moray',spawnX:1,spawnY:2});
const water:GridTile[]=Array.from({length:16*16},(_,i)=>({x:i%16,y:Math.floor(i/16),terrain:'water'}));
const encounter={...defenseEncounter('Sedacthy Speaker'),enemies:[speakerPlacement,animalPlacement],gridWidth:16,gridHeight:16,terrainTiles:water};
const spawned=initializeCombatants([],encounter,[]);
const a={...spawned.find(c=>c.sourceEnemyId===speakerPlacement.id)!,x:1,y:1,zFt:0,actionsRemaining:3,conditions:[]};
const b={...spawned.find(c=>c.sourceEnemyId===animalPlacement.id)!,x:1,y:2,zFt:0,actionsRemaining:0,reactionAvailable:true,conditions:[]};
const tileMap=buildTileMap(water);
const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:a.id};
const geometry={encounter,tileMap,strike};
const selection={allyId:b.id,firstX:5,firstY:1,secondX:5,secondY:2};
const initial=initialCombatantSnapshot([a,b]);
const request=swimTogetherRequest('swim-together',a.id,selection);
const result=dispatchCombatAction(initial,request,0,geometry,{next:()=>0.5});
assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
const afterA=result.snapshot.state.find(c=>c.id===a.id)!,afterB=result.snapshot.state.find(c=>c.id===b.id)!;
assert.deepEqual([afterA.x,afterA.y,afterB.x,afterB.y],[5,1,5,2]);
assert.equal(afterA.actionsRemaining,1);assert.equal(afterB.actionsRemaining,0);
assert.equal(afterB.reactionAvailable,true);
assert.equal(afterA.attacksThisTurn,a.attacksThisTurn);assert.equal(afterB.attacksThisTurn,b.attacksThisTurn);
const invalid=dispatchCombatAction(initial,swimTogetherRequest('too-far',a.id,{...selection,secondX:8,secondY:6}),0,geometry,{next:()=>0.5});
assert.equal(invalid.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,3);
const nonAnimal=initialCombatantSnapshot([a,{...b,traits:['elemental','aquatic']}]);
assert.equal(dispatchCombatAction(nonAnimal,request,0,geometry,{next:()=>0.5}).snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,3);
const replay=dispatchCombatAction(result.snapshot,request,result.snapshot.revision,geometry,{next:()=>0.5});
assert.equal(replay.snapshot.state.find(c=>c.id===a.id)?.actionsRemaining,1);
console.log('Swim Together: two native movement children, correct acting owner, adjacency, ally action/reaction preservation and replay.');

// The Reef-Speaker's own fight has the animal that its abilities need, and its own turns use it.
{
 const {S6_SEA_DEVIL_CLAIM_ENCOUNTER:claim}=await import('../src/data/campaigns/starstone/sessionSixEncounters'),{decideEnemyAction}=await import('../src/lib/rules/combat/enemyAI');
 const tiles=buildTileMap(claim.terrainTiles),placed=initializeCombatants([],claim,[]).map(c=>({...c,actionsRemaining:3,conditions:[]}));
 const speaker=placed.find(c=>c.sourceEnemyId==='s6-reef-sedacthy-speaker')!,animal=placed.find(c=>c.sourceEnemyId==='s6-reef-crocodile')!;
 assert.ok(animal.traits?.includes('animal'));assert.equal(animal.size,'Large');
 const decide=(x:number,y:number,actions:number)=>{
  const me={...speaker,actionsRemaining:actions},hero={...animal,id:'hero',name:'Hero',side:'pc' as const,size:'Medium' as const,spaceSquares:undefined,x,y,zFt:0,traits:['humanoid'],abilities:[],monsterSaveRoot:undefined};
  const strike={encounter:claim,tileMap:tiles,lightSources:claim.lightSources??[],darknessZones:claim.darknessZones??[],round:1,turnOwnerId:me.id};
  return decideEnemyAction(me,[me,...placed.filter(c=>c.id!==me.id),hero],claim,tiles,1,strike.lightSources,strike.darknessZones,{encounter:claim,tileMap:tiles,strike},()=>.5);
 };
 assert.equal(decide(11,25,3).type,'swim-together');
 const shield=decide(10,9,1);assert.deepEqual([shield.type,shield.targetId],['animal-shield',animal.id]);
 console.log("Reef-Speaker's fight: swims in with its crocodile and shelters behind it.");
}
