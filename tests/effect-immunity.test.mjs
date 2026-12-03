import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {effectImmunity,conditionImmunity} from '../src/lib/effectImmunity.mjs';
const creatures=JSON.parse(readFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),'utf8')).filter(c=>c.level<=3);
const named=name=>{const c=creatures.find(c=>c.name===name);assert.ok(c,name);return c;};
let checks=0;
const eq=(a,b,msg)=>{assert.equal(a,b,msg);checks++;};
for(const c of creatures){
 if(c.traits.includes('mindless')){
  eq(effectImmunity(c,['mental'],true),'mindless',c.name);
  eq(effectImmunity(c,['fear'],false),'mindless',c.name);
 }
 if(c.traits.includes('swarm')) for(const name of ['Grabbed','Prone','Restrained']) eq(Boolean(conditionImmunity(c,{name})),true,c.name+' '+name);
 if(c.immunities.includes('swarm-mind')&&!c.traits.includes('mindless')){
  eq(effectImmunity(c,['mental'],false),'swarm-mind',c.name);
  eq(effectImmunity(c,['mental'],true),undefined,c.name);
  eq(effectImmunity(c,['mental']),undefined,c.name);
 }
 for(const name of ['Paralyzed','Unconscious','Controlled','Sickened','Blinded','Dazzled','Confused','Petrified']){
  if(c.immunities.includes(name.toLowerCase()))eq(conditionImmunity(c,{name}),name.toLowerCase(),c.name);
 }
 if(c.immunities.includes('bleed'))eq(conditionImmunity(c,{name:'Persistent Damage',damageType:'bleed'}),'bleed',c.name);
}
eq(conditionImmunity(named('Wolf'),{name:'Prone'}),undefined);
eq(conditionImmunity(named('Skeleton Guard'),{name:'Persistent Damage',damageType:'fire'}),undefined);
eq(conditionImmunity(named('Cythnigot'),{name:'Frightened'},['fear','mental'],false),'fear');
eq(conditionImmunity(named('Cythnigot'),{name:'Frightened'}),undefined);
eq(effectImmunity({traits:['construct']},['mental'],false),undefined);
eq(conditionImmunity({immunities:['poison'],rawRules:{system:{attributes:{immunities:[{type:'poison',exceptions:['magical']}]}}}},{name:'Persistent Damage',damageType:'poison'}),undefined);
eq(conditionImmunity({immunities:[],rawRules:{system:{attributes:{immunities:[{type:'paralyzed'}]}}}},{name:'Paralyzed'}),undefined);
console.log(checks+' immunity assertions across '+creatures.length+' retained creatures');
