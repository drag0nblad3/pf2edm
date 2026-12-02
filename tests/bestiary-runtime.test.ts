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
