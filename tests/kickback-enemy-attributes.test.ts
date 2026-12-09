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

import {publishedKickbackFacts,publishedKickbackAttributeIssue,isPublishedKickbackRoot,publishedKickbackModifiers} from '../src/lib/rules/imports/publishedKickback';
import {expectedMonsterSaveRoots,monsterSaveOwnershipIssue} from '../src/lib/rules/imports/monsterSaveModifiers';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
assert.ok(isPublishedKickbackRoot(parentId));
for(const template of ['none','weak','elite'] as const){
 const actors:Combatant[]=[];
 spawnEncounterEnemies(actors,enc,[],new Set(),new Map(),template,undefined,undefined,()=>10);
 const a=actors[0],weapon=a.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='kickback'))!;
 assert.ok(weapon,'published Kickback profile');
 assert.equal(a.monsterSaveRoot?.parentId,parentId);
 assert.deepEqual(publishedKickbackFacts(a,weapon),{strengthModifier:2,baseDamageIncludesKickback:true,baseAttackIncludesPenalty:0});
 assert.equal(publishedKickbackModifiers(a,weapon).damage[0].value,0);
 assert.equal(monsterSaveOwnershipIssue(a,expectedMonsterSaveRoots(enc.enemies)),undefined);
 assert.equal(getEffectiveAttackBonus(a,weapon,null,0).bonus,weapon.attackBonus);
 const victim={...a,id:'damage-probe',side:'pc' as const,conditions:[],weapons:[],immunities:[],hasPrecisionImmunity:false};
 const plan=planStrikeDamage(a,victim,weapon,[a,victim],1,false,false,false,undefined,()=>4);
 assert.equal(plan.baseDmg,weapon.damageBonus+weapon.damageDice*4,'printed NPC damage already includes Kickback');
 const tampered={...a,enemyAttributes:{...a.enemyAttributes,str:1}};
 assert.equal(publishedKickbackFacts(tampered,weapon),undefined);
 assert.ok(publishedKickbackAttributeIssue(tampered));
 assert.ok(monsterSaveOwnershipIssue(tampered,expectedMonsterSaveRoots(enc.enemies)));
 assert.equal(publishedKickbackFacts({...a,monsterSaveRoot:undefined},weapon),undefined);
 assert.equal(publishedKickbackFacts(a,{...weapon,damageBonus:weapon.damageBonus+1}),undefined);
 assert.equal(publishedKickbackFacts({...a,weapons:[...a.weapons,weapon]},weapon),undefined);
}
console.log('Source-bound NPC Kickback: exact root, profiles, templates, shared modifiers and restored-claim checks passed.');

import {kickbackAdmissionTraits} from '../src/lib/rules/imports/publishedKickback';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
{
 const actors:Combatant[]=[];
 spawnEncounterEnemies(actors,enc,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 const a=actors[0],w=a.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='kickback'))!;
 const filtered=kickbackAdmissionTraits(a,w,enc);
 assert.deepEqual(filtered,w.traits.filter(t=>t.toLowerCase()!=='kickback'));
 assert.equal(kickbackAdmissionTraits({...a,monsterSaveRoot:undefined},w,enc),w.traits);
 assert.equal(kickbackAdmissionTraits(a,w,{...enc,enemies:[]}),w.traits);
 assert.equal(kickbackAdmissionTraits(a,w,{...enc,enemies:[{...enemy,compendiumId:'foreign'}]}),w.traits);
 assert.equal(kickbackAdmissionTraits(a,w,{...enc,enemies:[{...enemy,weapons:enemy.weapons.map(s=>s.id===w.id?{...s,damageBonus:s.damageBonus+1}:s)}]}),w.traits);
 assert.equal(strikeWeaponTraitIssue({...a,enemyAttributes:{str:1}},w,enc),'Kickback source ownership unavailable');
 assert.equal(strikeWeaponTraitIssue({...a,side:'pc'},w,enc),'Kickback source ownership unavailable');
 console.log('Kickback admission preserves all remaining traits: '+filtered.join(', '));
}
