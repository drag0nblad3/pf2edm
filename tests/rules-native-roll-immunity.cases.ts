import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {composeSaveBatch,type SaveBatchPorts} from '../src/lib/rules/integration/saveOutcomeBatch';
import {grantTemporaryImmunityFromTemplate,temporaryImmunityActivity} from '../src/lib/rules/effects/temporaryImmunity';
import type {DurationBindingContext} from '../src/lib/rules/effects/durationBinding';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
const actors=[{id:'origin'},{id:'a'},{id:'b'},{id:'immune'}] as Combatant[];
const recipients=[{id:'immune',coverBonus:0},{id:'a',coverBonus:0},{id:'b',coverBonus:0}];
type Check={degree:'failure'};
const ports:SaveBatchPorts<Check,string,{state:Combatant[]}>={
 check:(_s,_o,target)=>target.id==='immune'?{kind:'skipped',detail:'immune'}:{kind:'resolved',check:{degree:'failure'}},
 rollDamage:(roll)=>[{type:'fire',amount:roll(6)}],
 settle:(state,_r,_check,packets)=>{packets[0].amount=999;return {state:[...state]};}
};
let dice=[2,5];
const shared=composeSaveBatch(actors,'origin',recipients,ports,()=>dice.shift()!);
assert.equal(dice.length,1);
assert.deepEqual(shared.basePackets,[{type:'fire',amount:2}]);
assert.deepEqual(shared.damageRolls,[{recipientId:'a',dice:[{sides:6,value:2}],packets:[{type:'fire',amount:2}]}]);
assert.deepEqual(shared.entries.flatMap(e=>e.kind==='resolved'?[e.basePackets[0].amount]:[]),[2,2]);
dice=[2,5];
const individual=composeSaveBatch(actors,'origin',recipients,{...ports,rollPolicy:'per-recipient'},()=>dice.shift()!);
assert.equal(dice.length,0);
assert.equal(individual.basePackets,undefined);
assert.deepEqual(individual.damageRolls.map(r=>r.recipientId),['a','b']);
assert.deepEqual(individual.entries.flatMap(e=>e.kind==='resolved'?[e.basePackets[0].amount]:[]),[2,5]);
assert.equal(composeSaveBatch(actors,'origin',recipients,{...ports,check:()=>({kind:'skipped',detail:'immune'}),rollPolicy:'per-recipient'},()=>{throw Error('Unexpected die')}).damageRolls.length,0);
assert.throws(()=>composeSaveBatch(actors,'origin',recipients,{...ports,rollPolicy:'unknown' as never},()=>{throw Error('Unexpected die')}),/roll policy/);
assert.throws(()=>composeSaveBatch(actors,'origin',recipients,ports,()=>7),/Invalid die result/);
const context:DurationBindingContext={originId:'origin',recipientId:'a',clock:{kind:'elapsed',nowSeconds:100}};
const rule={sourceId:'spell-a',scope:'all-casters' as const};
const effects=grantTemporaryImmunityFromTemplate([],rule,{kind:'elapsed',seconds:60},context);
assert.equal(effects[0].ownerId,'a');
assert.equal(temporaryImmunityActivity(effects,rule,'a','different',{nowSeconds:159}),true);
assert.equal(temporaryImmunityActivity(effects,rule,'a','different'),undefined);
assert.equal(temporaryImmunityActivity(effects,rule,'a','different',{nowSeconds:160}),false);
const repeated=grantTemporaryImmunityFromTemplate(effects,rule,{kind:'elapsed',seconds:60},{...context,clock:{kind:'elapsed',nowSeconds:130}});
assert.deepEqual(repeated,effects);
const sameRule={sourceId:'spell-b',scope:'same-caster' as const};
const both=grantTemporaryImmunityFromTemplate(effects,sameRule,{kind:'elapsed',seconds:120},context);
assert.equal(temporaryImmunityActivity(both,sameRule,'a','different',{nowSeconds:130}),false);
assert.equal(temporaryImmunityActivity(both,sameRule,'a','origin',{nowSeconds:130}),true);
assert.deepEqual(advanceScopedEffects(both,{kind:'time',nowSeconds:160}).active.map(e=>e.sourceId),['spell-b']);
assert.throws(()=>grantTemporaryImmunityFromTemplate([],rule,{kind:'until-removed'},context));
assert.throws(()=>grantTemporaryImmunityFromTemplate([],rule,{kind:'sustained',maximumSeconds:60},context));
console.log('Native shared-roll and immunity primitive fixtures passed');
