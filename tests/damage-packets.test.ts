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
