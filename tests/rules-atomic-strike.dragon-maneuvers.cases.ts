import assert from 'node:assert/strict';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {instantiateCreature} from '../src/lib/bestiary';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
const vault=(INITIAL_SESSION_ONE.nodes as Record<string,{encounter:CombatEncounterData}>)['node-vault-combat'].encounter;
const spawn=(enc:CombatEncounterData)=>{const out:Combatant[]=[];spawnEncounterEnemies(out,enc,[],new Set(),new Map(),'none',undefined,undefined,()=>10);return out;};
import {publishedManeuverWeapon} from '../src/lib/rules/integration/publishedManeuverSources';
import {maneuverGreenlightIssues} from '../src/lib/rules/integration/maneuverGreenlight';
for(const [root,expected] of [
 ['pathfinder-monster-core:CXoAvRxBt3bJ5IZQ',['grab','knockdown']],
 ['pathfinder-monster-core:hybmXlTxljL9L1dW',['grab','knockdown']],
 ['pathfinder-monster-core:KdUMMd6ol83JpP62',['improved-grab','knockdown']],
 ['pathfinder-monster-core-2:wjcBIL5AuLGaYYXV',['grab','knockdown']],
 ['pathfinder-monster-core-2:5upnh1nfYmbEjAGK',['grab']],
] as const){
 const placed=instantiateCreature({compendiumId:root,id:'dragon-maneuver',spawnX:1,spawnY:1});
 const enc={...vault,id:'dragon-maneuver:'+root,gridWidth:16,gridHeight:16,terrainTiles:[],terrainModifications:[],enemies:[placed],flagEffects:[],pcSpawns:[]};
 const a=spawn(enc)[0];
 for(const effect of expected){
  const w=a.weapons.find(w=>w.attackEffects?.includes(effect))!;
  assert.ok(w&&publishedManeuverWeapon(a,w,effect),root+' '+effect);
  assert.equal(publishedManeuverWeapon({...a,monsterSaveRoot:undefined},w,effect),false);
  assert.equal(publishedManeuverWeapon({...a,abilities:[]},w,effect),false);
  assert.equal(publishedManeuverWeapon(a,{...w,attackBonus:w.attackBonus+1},effect),false);
  // The two campaign-priority young dragons must pass the same actual
  // Strike + subordinate maneuver probes used by the campaign census.
  if(root==='pathfinder-monster-core:CXoAvRxBt3bJ5IZQ'||root==='pathfinder-monster-core-2:wjcBIL5AuLGaYYXV'){
   const name=effect==='grab'?'Grab':'Knockdown';
   const ability=a.abilities!.find(x=>x.name===name)!;
   assert.deepEqual(maneuverGreenlightIssues(a,ability,enc),[],root+' '+name);
  }
 }
}
console.log('Dragon maneuvers: nine exact bindings and four campaign-priority native follow-up probes');
