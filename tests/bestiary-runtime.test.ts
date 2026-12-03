import assert from 'node:assert/strict';
import {searchCreatures,instantiateCreature,creatureHandoff,lookupCreature} from '../src/lib/bestiary';
import {resolveCreatureReferences} from '../src/lib/bestiary';
import type {SessionNode} from '../src/types/pf2e';
const wolf=searchCreatures({query:'wolf'}).find(c=>c.name==='Wolf')!;
assert.ok(wolf);
assert.equal(wolf.hp,24);assert.equal(wolf.ac,15);
assert.equal(lookupCreature(wolf.id)?.perception,7);
const ref={compendiumId:wolf.id,id:'wolf-1',spawnX:2,spawnY:3};
const enemy=instantiateCreature(ref);
assert.equal(enemy.maxHp,24);assert.equal(enemy.weapons[0].attackBonus,9);assert.equal(enemy.vision,'low-light');
assert.equal(instantiateCreature({...ref,template:'elite'}).maxHp,34);
assert.equal(instantiateCreature({...ref,template:'elite'}).weapons[0].attackBonus,11);
assert.throws(()=>instantiateCreature({...ref,compendiumId:'unknown'}));
assert.throws(()=>instantiateCreature({...ref,spawnX:1.5}));
const nodes={fight:{type:'combat',encounter:{enemies:[ref]}}} as unknown as Record<string,SessionNode>;
resolveCreatureReferences(nodes);
const node=nodes.fight;
assert.equal(node.type,'combat');
if(node.type==='combat')assert.equal(node.encounter.enemies[0].maxHp,24);
assert.ok(creatureHandoff(1,'wolf').some(l=>l.includes(wolf.id)));
console.log('Bestiary runtime tests passed');

assert.equal(enemy.attributes?.int,wolf.attributes?.int);
assert.deepEqual(enemy.senses,wolf.senses);
assert.equal(enemy.creatureSize,wolf.size);
assert.deepEqual(enemy.weapons[0].damageComponents,wolf.strikes[0].damageComponents);
assert.ok(wolf.rawRules?.id,'Regenerate snapshots before shipping');

const published=(name:string)=>{const c=searchCreatures({query:name}).find(c=>c.name===name)!;assert.ok(c,name);return instantiateCreature({compendiumId:c.id,id:'test-'+name,spawnX:0,spawnY:0});};
const journal=published('Adept').weapons.find(w=>w.name==='Journal')!;
assert.ok(journal);assert.equal(journal.isRanged,false);assert.equal(journal.damageDice,1);
const blowgun=published('Lizardfolk Scout').weapons.find(w=>w.name==='Blowgun')!;
assert.ok(blowgun);assert.equal(blowgun.damageDice,0);assert.equal(blowgun.damageBonus,1);
const blade=published('Augur').weapons.find(w=>w.name==='Blade')!;
assert.ok(blade);assert.equal(blade.damageType,'slashing');assert.equal(blade.damageComponents?.[0].category,undefined);assert.equal(blade.damageComponents?.[1].category,'persistent');

// All published damaging fixed-range Strikes through level 6 must retain their hard cap.
for(const c of searchCreatures({maxLevel:6})){
 const e=instantiateCreature({compendiumId:c.id,id:'range-'+c.id,spawnX:0,spawnY:0});
 for(const item of c.rawRules?.items??[]){
  if(item.type!=='melee')continue;
  const system=item.system as {range?:{max?:number;increment?:number};damageRolls?:Record<string,{damage:string;damageType:string;category?:string}>};
  const range=system.range;
  if(!range?.max||range.increment||!Object.values(system.damageRolls??{}).some(d=>!d.category))continue;
  const w=e.weapons.find(w=>w.id===item.id);
  assert.ok(w,c.name+' '+item.name);assert.equal(w.maxRangeFt,range.max,c.name+' '+item.name);assert.equal(w.rangeIncrementFt,undefined);
 }
}

import {hasPermanentEnemySlow,hasCondition,getConditionValue} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
const slowNames=['Zombie Shambler','Plague Zombie','Zombie Brute','Shambler Troop','Sulfur Zombie','Zombie Hulk'];
for(const name of slowNames){
 const e=published(name);
 assert.ok(hasPermanentEnemySlow(e),name);
 const c={referenceAbilities:e.referenceAbilities,conditions:[]} as Combatant;
 assert.equal(hasCondition(c,'Slowed'),true,name);
 assert.equal(getConditionValue(c,'Slowed'),1,name);
 assert.equal(getConditionValue({...c,conditions:[{name:'Slowed',value:2}]},'Slowed'),2,name);
}
assert.equal(hasPermanentEnemySlow(enemy),false);
assert.equal(hasPermanentEnemySlow({referenceAbilities:[{name:'Slow',action:'passive',actions:null,traits:[],text:'While wet, permanently slowed 1.'}]}),false);
for(const [name,strike,effect] of [['Giant Frog','Tongue','tongue-grab'],['Hunting Spider','Web','web-trap'],['Nightgaunt','Tail','tickle'],['Bogwid','Larval Spit','ravenous-young']]){
 const e=published(name);
 assert.ok(!e.weapons.some(w=>w.name===strike),name);
 assert.ok(e.manualReview?.some(n=>n.startsWith('Manual Strike — '+strike)&&n.includes(effect)),name);
}

import {resolveDamage,spellDamageTraits} from '../src/lib/damageResolution';
// Named published records exercise the runtime path, not just synthetic defenses.
for(const name of ['Voidworm','Akizendri']){
 const target=published(name);
 assert.equal(resolveDamage(target,[{type:'piercing',amount:12,precision:4}]).total,9,name);
}
for(const [name,material,amount] of [['Ort','silver',3],['Cythnigot','cold-iron',3],['Barghest','cold-iron',5],['Gargoyle','adamantine',5]] as const){
 const target=published(name);
 assert.equal(resolveDamage(target,[{type:'slashing',amount:12}],[]).total,12-amount,name);
 assert.equal(resolveDamage(target,[{type:'slashing',amount:12}],[material]).total,12,name);
}
const crab=published('Giant Crab');
assert.equal(resolveDamage(crab,[{type:'piercing',amount:10}]).total,7);
assert.equal(resolveDamage(crab,[{type:'bludgeoning',amount:10}]).total,10);
const spider=published('Spider Swarm');
assert.equal(resolveDamage(spider,[{type:'fire',amount:8}],spellDamageTraits([],true)).total,13);
assert.equal(resolveDamage(spider,[{type:'fire',amount:8}],spellDamageTraits([],false)).total,8);
const ghost=published('Ghost Commoner');
assert.equal(resolveDamage(ghost,[{type:'force',amount:12}],spellDamageTraits([],false)).total,12);
assert.equal(resolveDamage(ghost,[{type:'slashing',amount:12}],['magical']).total,7);
assert.equal(resolveDamage(ghost,[{type:'slashing',amount:12}],['non-magical']).total,2);
// Every low-level creature with a published area weakness must receive it for a
// damaging area effect (assuming the test damage type is not itself immune).
for(const c of searchCreatures({maxLevel:4})){
 const weakness=c.weaknesses.find(w=>w.type==='area-damage');
 if(!weakness)continue;
 const target=instantiateCreature({compendiumId:c.id,id:'area-'+c.id,spawnX:0,spawnY:0});
 const base=resolveDamage(target,[{type:'force',amount:20}],spellDamageTraits([],false));
 const area=resolveDamage(target,[{type:'force',amount:20}],spellDamageTraits([],true));
 assert.ok(area.weaknesses.some(w=>w.type==='area-damage'&&w.value===weakness.value),c.name);
 assert.ok(area.total>=base.total,c.name);
}


import {getConstructArmor,resolveConstructArmor} from '../src/lib/constructArmor.mjs';
import {getEnemyTypeKey} from '../src/lib/enemyIntel';
const armorFixtures=[["Animated Broom",-1,2,15,13],["Animated Silverware Swarm",1,3,16,12],["Animated Armor",2,9,17,13],["Animated Statue",3,6,19,15]] as const;
for(const [name,level,hardness,ac,brokenAc] of armorFixtures){
 const e=published(name);
 assert.equal(e.level,level);assert.equal(e.ac,ac);
 const c={...e,currentHp:e.maxHp,tempHp:0};
 assert.deepEqual(getConstructArmor(c),{hardness,acLoss:ac-brokenAc});
 assert.equal(resolveConstructArmor(c,hardness,true).breaks,false);
 assert.equal(resolveConstructArmor(c,hardness+1,true).ac,brokenAc);
 assert.equal(resolveConstructArmor({...c,currentHp:Math.ceil(c.maxHp/2)+1},hardness+1).breaks,false);
 assert.equal(resolveConstructArmor({...c,currentHp:Math.ceil(c.maxHp/2)},hardness+1).breaks,true);
 assert.equal(resolveConstructArmor({...c,ac:ac+2},hardness+1,true).ac,brokenAc+2);
 assert.equal(resolveConstructArmor({...c,constructArmorBroken:true,ac:brokenAc},hardness+1,true).damage,hardness+1);
 assert.notEqual(getEnemyTypeKey(c as unknown as Combatant),getEnemyTypeKey({...c,constructArmorBroken:true} as unknown as Combatant));
}
assert.equal(getConstructArmor({referenceAbilities:enemy.referenceAbilities,rawRules:enemy.rawRules}),undefined);
