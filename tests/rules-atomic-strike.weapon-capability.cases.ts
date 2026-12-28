import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {strikeWeaponNativeIssues,strikeWeaponEffectIssue,strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';

// Real published placements from the authored campaign, spawned through the
// production enemy projection. The census uses this same static gate.
const encounters=Object.values(INITIAL_SESSION_ONE.nodes).flatMap(n=>n.type==='combat'?[n.encounter]:[]);
assert.ok(encounters.length>0,'Session one has combat encounters');
const placed:{actor:Combatant;weapon:WeaponAttack;encounter:(typeof encounters)[number]}[]=[];
for(const encounter of encounters){
 const spawned:Combatant[]=[];
 spawnEncounterEnemies(spawned,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 for(const actor of spawned)for(const weapon of actor.weapons)placed.push({actor,weapon,encounter});
}
const clean=placed.find(p=>!p.weapon.attackEffects?.length&&!strikeWeaponNativeIssues(p.actor,p.weapon,p.encounter).length);
assert.ok(clean,'At least one real session-one Strike passes every static native gate');
const {actor,weapon,encounter}=clean!;
assert.deepEqual(strikeWeaponNativeIssues(actor,weapon,encounter),[]);

// An unreviewed on-hit rider fails closed, and supplied rider authority covers it.
const rider={...weapon,attackEffects:['Unreviewed rider']};
assert.equal(strikeWeaponEffectIssue(actor,rider),'On-hit effect not migrated');
assert.equal(strikeWeaponEffectIssue(actor,rider,true),undefined);
assert.deepEqual(strikeWeaponNativeIssues(actor,rider,encounter),['On-hit effect not migrated']);

// Traits outside the native Strike allowlist fail closed.
const odd={...weapon,traits:[...weapon.traits,'unheard-of-trait']};
assert.equal(strikeWeaponTraitIssue(actor,odd,encounter),'Unsupported weapon trait');
assert.ok(strikeWeaponNativeIssues(actor,odd,encounter).includes('Unsupported weapon trait'));

console.log('Static native Strike capability: real session-one placements, unreviewed riders and unsupported traits fail closed passed');

// Automatic greenlight by execution: the clean real placement settles native
// Strikes through the resolver; static failures never reach execution.
const executed=placed.find(p=>!strikeWeaponNativeIssues(p.actor,p.weapon,p.encounter).length&&!strikeGreenlightIssues(p.actor,p.weapon.id,p.encounter).length);
assert.ok(executed,'At least one real session-one Strike is greenlit by native execution');
assert.deepEqual(strikeGreenlightIssues({...actor,weapons:[odd]},odd.id,encounter),['Unsupported weapon trait']);
assert.deepEqual(strikeGreenlightIssues(actor,'missing-weapon',encounter),['Weapon not projected']);
console.log('Strike greenlight by native execution: real placement settles through the resolver; unsupported weapons fail before execution passed');

import {hero,enemy,tileMap} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {strikeWallRequest} from '../src/lib/rules/integration/battlefieldObjectStrike';
import {initialCombatantSnapshot,dispatchCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {authoredNpcStockHistoryIssue,AUTHORED_NPC_STOCK} from '../src/lib/rules/integration/npcAttackStock';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
const thrown:WeaponAttack={id:'finite-spear',name:'Spear',group:'spear',attackBonus:10,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',propertyRunes:[],isRanged:true,rangeIncrementFt:20,reachFt:5,reload:0,loaded:true,traits:['Thrown 20 ft.'],damageComponents:[{formula:'1d6',type:'piercing'}]};
const thrower:Combatant={...enemy,id:'comb-en-finite-0',sourceEnemyId:'finite',weapons:[thrown]};
const finite={...encounter,id:'finite-stock-probe',gridWidth:8,gridHeight:8,ambientLight:'bright' as const,enemies:[{id:'finite',weapons:[thrown],attackStock:{[thrown.id]:2}}]} as typeof encounter;
const geo={encounter:finite,tileMap,strike:{encounter:finite,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:thrower.id}};
let stockSnapshot=initialCombatantSnapshot([thrower,{...hero,currentHp:100,maxHp:100,reactionAvailable:false}]);
for(let i=0;i<2;i++){
 const req=strikeRequest('finite-attempt-'+i,thrower.id,hero.id,thrown.id);
 const result=dispatchCombatAction(stockSnapshot,req,stockSnapshot.revision,geo,new SeededRandom(42+i));
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 stockSnapshot=result.snapshot;
 assert.equal(stockSnapshot.state[0].abilityResources?.entries[0].uses.length,i+1);
 assert.equal(authoredNpcStockHistoryIssue(stockSnapshot,finite,1),undefined);
 const replay=dispatchCombatAction(stockSnapshot,req,stockSnapshot.revision,geo,{next:()=>{throw Error('replayed stock rolled');}});
 assert.deepEqual(replay.snapshot,stockSnapshot);
}
{ // A spear thrown at a wall counts against the same stock, and the third is not there to throw.
 const wall={x:thrower.x,y:thrower.y===0?2:thrower.y-1,terrain:'wall' as const,label:'Interior Timber Partition'},walled={...finite,terrainTiles:[wall]},tiles=new Map([[wall.x+','+wall.y,wall]]);
 const g={encounter:walled,tileMap:tiles,strike:{...geo.strike,encounter:walled,tileMap:tiles}};
 let s=initialCombatantSnapshot([{...thrower,actionsRemaining:3},{...hero,reactionAvailable:false}]);
 for(let i=0;i<3;i++){
  const sent=dispatchCombatAction(s,strikeWallRequest('finite-wall-'+i,thrower.id,wall.x,wall.y,3,thrown.id),s.revision,g,{next:()=>.3});
  assert.equal(sent.route.route==='resolver'&&sent.route.result.status==='completed',i<2,JSON.stringify(sent.route));
  s=sent.snapshot;assert.equal(authoredNpcStockHistoryIssue(s,walled,1),undefined);
 }
 assert.equal(s.state[0].abilityResources?.entries[0].uses.length,2);
}
const denied=dispatchCombatAction(stockSnapshot,strikeRequest('finite-exhausted',thrower.id,hero.id,thrown.id),stockSnapshot.revision,geo,{next:()=>{throw Error('exhausted attack rolled');}});
assert.deepEqual(denied.snapshot,stockSnapshot);
assert.ok(authoredNpcStockHistoryIssue({...stockSnapshot,state:stockSnapshot.state.map(v=>v.id===thrower.id?{...v,abilityResources:undefined}:v)},finite,1));
assert.ok(authoredNpcStockHistoryIssue({...stockSnapshot,receipts:stockSnapshot.receipts.map(r=>({...r,changes:r.changes.filter(v=>v.type!==AUTHORED_NPC_STOCK)}))},finite,1));
