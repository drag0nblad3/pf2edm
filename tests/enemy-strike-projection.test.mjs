import test from 'node:test';
import assert from 'node:assert/strict';
import {recoverSourceStrike,sourceStrikeSummary} from '../src/lib/enemyStrikeProjection.mjs';
const item=(system)=>({_id:'strike',type:'melee',name:'Strike',system:{bonus:{value:9},...system}});
test('thrown melee retains melee attack instead of disappearing',()=>{const w=recoverSourceStrike(item({range:null,traits:{value:['agile','thrown-10']},damageRolls:{a:{damage:'1d4+1',damageType:'piercing'}}}));assert.equal(w.isRanged,false);assert.equal(w.damageBonus,1);assert.equal(w.reachFt,5);});
test('explicit ranged entry uses its actual increment',()=>{const w=recoverSourceStrike(item({range:{increment:20},traits:{value:['thrown-10']},damageRolls:{a:{damage:'1d4',damageType:'piercing'}}}));assert.equal(w.isRanged,true);assert.equal(w.rangeIncrementFt,20);});
test('primary component precedes persistent, precision and splash riders',()=>{for(const category of ['persistent','precision','splash']){const w=recoverSourceStrike(item({range:null,damageRolls:{a:{damage:'1',damageType:'bleed',category},b:{damage:'1d6-1',damageType:'slashing'}}}));assert.equal(w.damageType,'slashing');assert.equal(w.damageBonus,-1);assert.equal(w.damageComponents[1].category,category);}});
test('flat damage uses zero dice and exact flat bonus',()=>{const w=recoverSourceStrike(item({range:{increment:20},damageRolls:{a:{damage:'1',damageType:'piercing'}}}));assert.equal(w.damageDice,0);assert.equal(w.damageBonus,1);});
test('no direct damage and invalid formulas remain manual',()=>{assert.equal(recoverSourceStrike(item({damageRolls:{}})),null);assert.equal(recoverSourceStrike(item({damageRolls:{a:{damage:'1d4',damageType:'fire',category:'persistent'}}})),null);assert.equal(recoverSourceStrike(item({damageRolls:{a:{damage:'@mod',damageType:'fire'}}})),null);});

test('fixed range is not an increment; flat damage is supported',()=>{const w=recoverSourceStrike(item({range:{increment:null,max:20},damageRolls:{a:{damage:'1',damageType:'acid'}}}));assert.equal(w.isRanged,true);assert.equal(w.maxRangeFt,20);assert.equal(w.rangeIncrementFt,undefined);assert.equal(w.damageDice,0);});
test('fixed range trait works without explicit range data',()=>{const w=recoverSourceStrike(item({traits:{value:['range-30']},damageRolls:{a:{damage:'1d6',damageType:'fire'}}}));assert.equal(w.maxRangeFt,30);assert.equal(w.rangeIncrementFt,undefined);});

test('effect-only reference retains bonus, reach, effects and absence of damage',()=>{
 const i=item({traits:{value:['reach-15']},damageRolls:{},attackEffects:{value:['tongue-grab']}});
 assert.equal(recoverSourceStrike(i),null);
 assert.match(sourceStrikeSummary(i),/\+9 · reach 15 ft · no direct damage listed/);
 assert.match(sourceStrikeSummary(i),/effects: tongue-grab/);
});
test('persistent-only fixed-range reference preserves category and cap',()=>{
 const i=item({range:{max:30},damageRolls:{a:{damage:'2d8',damageType:'bleed',category:'persistent'}}});
 assert.equal(recoverSourceStrike(i),null);
 assert.match(sourceStrikeSummary(i),/maximum 30 ft · 2d8 bleed persistent/);
});
