import assert from 'node:assert/strict';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {recordedActorAttribute} from '../src/lib/rules/combat/actorAttributes';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
const parentId='pathfinder-npc-core:liMzj39g48s8ZtIf';
const source=lookupCreature(parentId)!;
assert.equal(source.attributes?.str,2,'pinned Sniper strength');
const enemy=instantiateCreature({compendiumId:parentId,id:'kickback-source',spawnX:0,spawnY:0});
const enc={id:'kickback-attribute-probe',gridWidth:10,gridHeight:10,enemies:[enemy],terrainTiles:[],ambientLight:'bright'} as unknown as CombatEncounterData;
for(const template of ['none','weak','elite'] as const){
 const actors:Combatant[]=[];
 spawnEncounterEnemies(actors,enc,[],new Set(),new Map(),template,undefined,undefined,()=>10);
 assert.equal(actors.length,1);
 const a=actors[0];
 assert.deepEqual(a.enemyAttributes,source.attributes);
 assert.equal(recordedActorAttribute(a,'str'),2);
 assert.notEqual(a.enemyAttributes,enemy.attributes,'detached snapshot');
 assert.deepEqual(JSON.parse(JSON.stringify(a)).enemyAttributes,source.attributes);
}
const actors:Combatant[]=[];
spawnEncounterEnemies(actors,{...enc,enemies:[{...enemy,compendiumId:undefined,attributes:undefined}]},[],new Set(),new Map(),'none',undefined,undefined,()=>10);
assert.equal(recordedActorAttribute(actors[0],'str'),undefined,'never infer missing strength from attack totals');
console.log('Published NPC attributes: real Sniper, weak/elite variants, detached snapshot, unknown-source guard passed.');
