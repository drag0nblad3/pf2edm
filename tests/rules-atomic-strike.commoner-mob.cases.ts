import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {commonerMobModifiers} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {hero,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const enemies=[[2,2],[3,2],[2,3]].map(([spawnX,spawnY],i)=>instantiateCreature({compendiumId:'pathfinder-npc-core:APn9B54hhRtr0oCQ',id:'commoner-'+i,spawnX,spawnY}));
const encounter={...geometry.encounter,id:'mob-test',enemies,terrainTiles:[],pcSpawns:[],flagEffects:[]};
const state=initializeCombatants([],encounter,[]);
const [a,b,c]=state;
assert.equal(state.length,3);
for(const actor of state){
 assert.equal(commonerMobModifiers(actor,state,'attack')[0]?.value,1);
 assert.equal(commonerMobModifiers(actor,state,'damage')[0]?.value,1);
 assert.equal(commonerMobModifiers(actor,state,'athletics','shove')[0]?.value,1);
 assert.deepEqual(commonerMobModifiers(actor,state,'athletics','trip'),[]);
}
assert.deepEqual(commonerMobModifiers(a,[a,b],'attack'),[]);
assert.deepEqual(commonerMobModifiers(a,[a,b,{...c,x:Math.max(a.x,b.x)+3,y:a.y}],'attack'),[]);
assert.deepEqual(commonerMobModifiers(a,[a,b,{...c,defeated:true}],'attack'),[]);
assert.deepEqual(commonerMobModifiers(a,[a,b,{...c,monsterSaveRoot:undefined}],'attack'),[]);
assert.deepEqual(commonerMobModifiers(a,[a,b,c,c],'attack'),[]);
assert.equal(stackModifiers([...commonerMobModifiers(a,state,'attack'),{source:'other',type:'circumstance',value:2}]).total,2);
const w=a.weapons.find(w=>w.name==='Sickle')!;
const target={...hero,x:1,y:2};
const damage=(party:typeof state,crit:boolean)=>planStrikeDamage(a,target,w,[...party,target],1,crit,false,false,undefined,()=>4).baseDmg;
assert.equal(damage(state,false),damage([a,b],false)+1);
assert.equal(damage(state,true),damage([a,b],true)+2);
console.log('Commoner Power of the Mob: exact adjacent cohort, typed modifiers and critical damage');
