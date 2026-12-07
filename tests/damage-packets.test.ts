import assert from 'node:assert/strict';
import {resolveDamagePackets,reduceDamagePackets,groupDamage,supportedAdditionalDamage} from '../src/lib/damagePackets';
import {rollFormula} from '../src/lib/pf2eRules';
const packets=[{type:'slashing',amount:8},{type:'fire',amount:5},{type:'fire',amount:3}];
assert.deepEqual(groupDamage(packets).map(p=>[p.type,p.amount]),[['slashing',8],['fire',8]]);
assert.equal(resolveDamagePackets({resistances:[{type:'physical',value:3}],weaknesses:[{type:'fire',value:4}]},packets).total,17);
assert.equal(resolveDamagePackets({immunities:['fire']},packets).total,8);
assert.equal(resolveDamagePackets({immunities:['precision']},[{type:'piercing',amount:10,precision:4}]).total,6);
assert.equal(resolveDamagePackets({immunities:['critical-hits']},[{type:'piercing',amount:10,precision:4}]).total,10);
assert.equal(resolveDamagePackets({immunities:['negative']},[{type:'void',amount:9}]).total,0);
assert.equal(reduceDamagePackets(packets,20,true).reduce((s,p)=>s+p.amount,0),8);
assert.equal(supportedAdditionalDamage([{formula:'1d6',type:'slashing'},{formula:'1d4',type:'fire'},{formula:'1d4',type:'bleed',category:'persistent'},{formula:'1',type:'acid',category:'splash'}]).length,2);
const old=Math.random;Math.random=()=>0;try{assert.equal(rollFormula('1d12+1d4+2').total,4);assert.equal(rollFormula('bad').total,0);}finally{Math.random=old;}
console.log('Typed damage packet regressions passed.');

// Distinct weaknesses stack; repeated grants of one weakness use the strongest.
assert.equal(resolveDamagePackets({weaknesses:[{type:'physical',value:2},{type:'slashing',value:3},{type:'slashing',value:1}]},[{type:'slashing',amount:8}]).total,13);
// One broad resistance per event, optimally assigned across its damage types.
assert.equal(resolveDamagePackets({resistances:[{type:'all',value:3}]},packets).total,13);
assert.equal(resolveDamagePackets({resistances:[{type:'all',value:3},{type:'fire',value:4}]},packets).total,9);
assert.equal(resolveDamagePackets({resistances:[{type:'precision',value:8}]},[{type:'piercing',amount:10,precision:3}]).total,7);

import {combineDamageEffects,mitigateDamage} from '../src/lib/rules/resolution/damage';
import type {DamageSourceContext} from '../src/lib/rules/imports/monsterDamageDefenses';
const ignoringFire:DamageSourceContext={resistanceIgnores:[{sourceId:'application:ignore-fire',defenseType:'fire'}]};
const defenses={resistances:[{type:'fire',value:7},{type:'all',value:3}],weaknesses:[{type:'fire',value:2}]};
const incoming=[{type:'fire',amount:10},{type:'cold',amount:8}];
assert.equal(resolveDamagePackets(defenses,incoming).total,10);
const bypassed=resolveDamagePackets(defenses,incoming,undefined,ignoringFire);
assert.equal(bypassed.total,17);
assert.deepEqual(bypassed.ignoredResistances,[{id:'resistance:0',sources:['application:ignore-fire']}]);
assert.equal(resolveDamagePackets(defenses,incoming).total,10); // no next-action leakage
assert.equal(resolveDamagePackets({...defenses,immunities:['fire']},incoming,undefined,ignoringFire).total,5);
assert.equal(resolveDamagePackets({resistances:[{type:'all',value:3}]},incoming,undefined,ignoringFire).total,15);
assert.equal(resolveDamagePackets(defenses,incoming,{mode:'personal',type:'personal',amount:2},ignoringFire).total,19);
const effect={components:[{source:'hit',type:'fire',amount:10}],resistanceIgnores:ignoringFire.resistanceIgnores};
assert.equal(mitigateDamage(effect,{resistances:[{id:'compound',require:['fire','all-damage'],value:3}]}).total,7);
const combined=combineDamageEffects([effect,{components:[{source:'other',type:'fire',amount:5}]}]);
const fireDefense={resistances:[{id:'fire',require:['fire'],value:8}]};
const local=mitigateDamage(combined,fireDefense);
assert.equal(local.total,10);
assert.deepEqual(local.ignoredResistances,[]);
assert.deepEqual(local.partiallyIgnoredResistances,[{id:'fire',sources:['application:ignore-fire']}]);
assert.equal(mitigateDamage({components:[{source:'other',type:'fire',amount:5}]},fireDefense).total,0);
assert.equal(mitigateDamage(combineDamageEffects([effect,{components:[{source:'cold',type:'cold',amount:10}]}]),{resistances:[{id:'fire',require:['fire'],value:8},{id:'cold',require:['cold'],value:3}]}).total,17);
assert.equal(mitigateDamage(combined,{...fireDefense,immunities:[{id:'immune',require:['fire']}]}).total,0);
assert.throws(()=>mitigateDamage({components:[{source:'hit',type:'fire',amount:5,resistanceIgnores:[{sourceId:'application:ignore-fire',defenseType:'cold'}]}],resistanceIgnores:ignoringFire.resistanceIgnores},fireDefense));
const taggedContact=combineDamageEffects([{components:[],resistanceIgnores:ignoringFire.resistanceIgnores,contactWeaknesses:[{defenseId:'contact',damageType:'fire'}]}]);
assert.equal(mitigateDamage(taggedContact,{...fireDefense,weaknesses:[{id:'contact',require:['fire'],value:4}]}).total,4);
assert.equal(mitigateDamage(combineDamageEffects([effect]),{resistances:[{id:'fire',require:['fire'],value:3}]}).total,10);
assert.throws(()=>resolveDamagePackets(defenses,incoming,undefined,{resistanceIgnores:[{sourceId:'bad',defenseType:'*'}]}));

// Native packet projection cannot coalesce equal damage types before applying local facts.
const indexed:DamageSourceContext={packetResistanceIgnores:[{packetIndex:1,ignores:ignoringFire.resistanceIgnores!}]};
const twoFire=[{type:'fire',amount:3},{type:'fire',amount:10,precision:2}];
assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}]},twoFire,undefined,indexed).total,10);
assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}],hasPrecisionImmunity:true},twoFire,undefined,indexed).total,8);
assert.equal(resolveDamagePackets({resistances:[{type:'fire',value:8}]},twoFire).total,5);
assert.throws(()=>resolveDamagePackets({},twoFire,undefined,{packetResistanceIgnores:[{packetIndex:2,ignores:ignoringFire.resistanceIgnores!}]}));
assert.throws(()=>resolveDamagePackets({},twoFire,undefined,{packetResistanceIgnores:[...indexed.packetResistanceIgnores!,...indexed.packetResistanceIgnores!]}));

// The same damage scaling kernel is used by legacy spells, monster basic
// saves, native primitive damage and explicit four-degree outcome tables.
import {basicDamage,scaleBasicPackets,scaleSpellAttackPackets,scaleSpellDamagePackets} from '../src/lib/spellEffects';
import {basicSaveMultiplier,scaleDamage} from '../src/lib/rules/resolution/damage';
{
 const degrees=['criticalSuccess','success','failure','criticalFailure'] as const;
 for(const amount of [0,1,3,8])for(const degree of degrees){
  assert.equal(basicDamage(amount,degree),scaleDamage(amount,basicSaveMultiplier(degree)));
  const input=[{type:'fire',amount}];
  assert.deepEqual(scaleBasicPackets(input,degree),scaleSpellDamagePackets(input,basicSaveMultiplier(degree)));
 }
 assert.equal(basicDamage(1,'success'),1);
 assert.deepEqual(scaleBasicPackets([{type:'piercing',amount:3,precision:1}],'success'),[{type:'piercing',amount:1,precision:1}]);
 assert.deepEqual(scaleSpellAttackPackets([{type:'cold',amount:3,precision:1}],'criticalSuccess'),[{type:'cold',amount:6,precision:2}]);
 assert.deepEqual(scaleBasicPackets([{type:'fire',amount:1}],'criticalSuccess'),[]);
}
