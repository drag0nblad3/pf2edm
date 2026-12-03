import assert from 'node:assert/strict';
import {publishedMonsterStrikeRider} from '../src/lib/monsterRules';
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
assert.equal(enemy.abilities.length, wolf.abilities.length + wolf.spells.length);
for (const ability of wolf.abilities) assert.ok(enemy.abilities.some(a => a.name === ability.name && JSON.stringify(a.traits) === JSON.stringify(ability.traits)));
for (const c of searchCreatures({minLevel:-1,maxLevel:4}).filter(c=>c.strikes.length)) {
 const instantiated=instantiateCreature({compendiumId:c.id,id:'audit',spawnX:0,spawnY:0});
 assert.equal(instantiated.maxHp,c.hp); assert.equal(instantiated.ac,c.ac); assert.deepEqual(instantiated.saves,c.saves);
 assert.equal(instantiated.weapons.length,c.strikes.length);
 for(let i=0;i<c.strikes.length;i++){assert.deepEqual(instantiated.weapons[i].damageComponents,c.strikes[i].damageComponents);assert.deepEqual(instantiated.weapons[i].attackEffects,c.strikes[i].attackEffects);} assert.equal(instantiated.abilities.length,c.abilities.length+c.spells.length);
 for (const [i,ability] of c.abilities.entries()) assert.deepEqual(instantiated.abilities[i].traits,ability.traits);
 assert.deepEqual(instantiated.manualReview,c.notes);
}
// Source-text audit: verify every actual passive occurrence, including the
// one published ordinary-damage Sneak Attack and untyped markup on Pack Attack.
let packCount=0,sneakCount=0,ordinarySneakCount=0;
for(const c of searchCreatures()) for(const a of c.abilities){
 if(!['Pack Attack','Sneak Attack'].includes(a.name)||a.action!=='passive')continue;
 const rider=publishedMonsterStrikeRider({name:a.name,description:a.text,type:'passive',actions:'free'});
 assert.ok(rider,c.name+' '+a.name+' needs a reviewed adapter');
 if(a.name==='Pack Attack'){packCount++;assert.equal(rider.predicate,'pack');}
 else {sneakCount++;assert.equal(rider.predicate,'off-guard');if(rider.category==='ordinary')ordinarySneakCount++;}
 const first=a.text.split(/\.\s|\.$/)[0];
 assert.equal(rider.category,/precision damage/i.test(first)?'precision':'ordinary');
 assert.equal(rider.formula,first.match(/\b\d+d\d+\b/i)?.[0]);
}
assert.ok(packCount>=23&&sneakCount>=79&&ordinarySneakCount>=1);
console.log('Bestiary runtime tests passed');

import type { Combatant } from '../src/types/pf2e';
import {monsterEffectSaveModifiers} from '../src/lib/rules/imports/monsterSaveModifiers';
import {resolveEffectSave,getEffectiveSave,resolveRolledEffectSave} from '../src/lib/combatEngine';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import monsterSaveCatalog from '../src/data/compendium/runtime-monster-save-rules.json';
// Every reviewed archived occurrence is reachable through actual compendium
// instantiation. Use a single source to isolate its predicate and selector.
for(const record of monsterSaveCatalog.records){
 const stat=instantiateCreature({compendiumId:record.parentId,id:'monster-save',spawnX:0,spawnY:0});
 const owned=stat.abilities.find(a=>a.publishedSaveSourceId===record.id);
 assert.ok(owned,record.id);
 const c={...stat,id:'enemy',side:'enemy',conditions:[],abilities:[owned]} as unknown as Combatant;
 const traitOf=(s:string)=>s.replace(/^item:trait:/,'');
 const traits=(record.rule.predicate as (string|{or:string[]})[]).map(p=>traitOf(typeof p==='string'?p:p.or[0]));
 for(const save of ['fortitude','reflex','will'] as const){
  const applies=record.rule.selector==='saving-throw'||record.rule.selector===save;
  const expected=applies?record.rule.value:0;
  assert.equal(stackModifiers(monsterEffectSaveModifiers(c,save,traits)).total,expected,record.id+':'+save);
  assert.equal(resolveEffectSave(c,save,traits).total,stat.saves[save]+expected);
  assert.equal(getEffectiveSave(c,save),stat.saves[save]);
  assert.equal(resolveEffectSave(c,save,[]).total,stat.saves[save]);
  assert.equal(resolveEffectSave(c,save).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...c,abilities:[{...owned,publishedSaveSourceId:undefined}]},save,traits).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...c,abilities:[owned,owned]},save,traits).total,stat.saves[save]);
  assert.equal(resolveEffectSave({...c,abilities:[{...owned,name:'Unverified ability'}]},save,traits).total,stat.saves[save]);
 }
}
const serpent=searchCreatures({query:'Zyss Serpentfolk'}).find(c=>c.name==='Zyss Serpentfolk')!;
const serpentStat=instantiateCreature({compendiumId:serpent.id,id:'serpent',spawnX:0,spawnY:0});
const defender={...serpentStat,side:'enemy',conditions:[]} as unknown as Combatant;
assert.equal(resolveEffectSave(defender,'will',['mental']).total,serpentStat.saves.will+4);
assert.equal(resolveEffectSave(defender,'fortitude',['mental']).total,serpentStat.saves.fortitude);
assert.equal(resolveEffectSave(defender,'will',['mental'],[{source:'other status',type:'status',value:2},{source:'cover',type:'circumstance',value:2}]).total,serpentStat.saves.will+6);
assert.equal(resolveEffectSave(defender,'will',['magical']).total,serpentStat.saves.will);
assert.equal(resolveRolledEffectSave(defender,'will',10,serpentStat.saves.will+13,['mental']).degree,'success');
