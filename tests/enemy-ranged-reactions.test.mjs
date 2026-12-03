import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {firstRangedInReach,rangedLimit,firstMeleeInReach} from '../src/lib/enemyThreat.mjs';
const w=(name,rangeIncrementFt,reload=0,loaded=true,maxRangeFt)=>({name,isRanged:true,rangeIncrementFt,reload,loaded,maxRangeFt});
const grenade=w('grenade',20),bow=w('crossbow',60,1),empty=w('empty',30,1,false),two=w('two',60,2,false),ray=w('ray',undefined,0,true,20),both=w('both',10,0,true,100);
assert.equal(firstRangedInReach([grenade,bow],50,true),bow);
assert.equal(firstRangedInReach([grenade,bow],125),bow);
assert.equal(firstRangedInReach([empty,bow],30),bow);
assert.equal(firstRangedInReach([empty,bow],30,false,1),empty);
assert.equal(firstRangedInReach([two],30,false,1),undefined);
assert.equal(firstRangedInReach([two],30,false,2),two);
assert.equal(firstRangedInReach([ray],20),ray);
assert.equal(firstRangedInReach([ray],25),undefined);
assert.equal(rangedLimit(both),60);
assert.equal(rangedLimit(both,true),20);
const records=JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8')).filter(c=>c.level<=4);
let mixed=0,reactive=0;
for(const c of records){
 const ranged=c.strikes.filter(x=>x.isRanged);
 if(ranged.length>1){
  mixed++;
  for(const weapon of ranged){
   const distance=rangedLimit(weapon);
   assert.ok(firstRangedInReach(c.strikes,distance),c.name);
   assert.equal(firstRangedInReach([weapon],distance+5),undefined,c.name);
  }
 }
 const melee=c.strikes.filter(x=>!x.isRanged);
 if(c.abilities.some(x=>/^(reactive strike|attack of opportunity)$/i.test(x.name))&&new Set(melee.map(x=>x.reachFt)).size>1){
  reactive++;
  const reach=Math.max(...melee.map(x=>x.reachFt));
  assert.equal(firstMeleeInReach(c.strikes,reach).reachFt,reach,c.name);
  assert.equal(firstMeleeInReach(c.strikes,reach+5),undefined,c.name);
 }
}
assert.ok(mixed>=4);
assert.ok(reactive>=8);
console.log('Ranged and reactive reach regressions: '+mixed+' multi-ranged and '+reactive+' mixed-reach reactive records.');
