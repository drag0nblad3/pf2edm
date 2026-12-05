import assert from 'node:assert/strict';
import { advanceEffects } from '../src/lib/rules/effects/durations';
import { addCondition, conditionValue, reduceCondition, decayFrightened, effectiveConditions, conditionModifiers, conditionRestrictions, stupefiedSpellFlatCheckDC, type ConditionEffect } from '../src/lib/rules/effects/conditions';
import { applyPersistentDamage, rollPersistentDamage, recoverPersistentDamage } from '../src/lib/rules/effects/persistentDamage';
import { recoverActions, spendAction, applyMidTurnStun, spendResources, recordUse } from '../src/lib/rules/resolution/resources';

const effect = (name: string, id = name, value?: number): ConditionEffect => ({ id, name, value, sourceId: id, duration: {kind:'until-removed'} });
const slow1: ConditionEffect = {...effect('slowed','slow1',1),duration:{kind:'turns',actorId:'caster',boundary:'start',remaining:3}};
const slow2: ConditionEffect = {...effect('slowed','slow2',2),duration:{kind:'turns',actorId:'target',boundary:'end',remaining:1}};
const both = addCondition([slow1],slow2);
assert.equal(conditionValue(both,'slowed'),2);
assert.equal(conditionValue(advanceEffects(both,{kind:'turn',actorId:'target',boundary:'start'}).active,'slowed'),2);
assert.equal(conditionValue(advanceEffects(both,{kind:'turn',actorId:'target',boundary:'end'}).active,'slowed'),1);
assert.deepEqual(reduceCondition(both,'slowed',1).map(e=>e.value),[1]);
assert.equal(conditionValue(decayFrightened([effect('frightened','fear',2)]),'frightened'),1);
assert.equal(conditionValue(decayFrightened([{...effect('frightened','aura',1),frightenedFloor:1}]),'frightened'),1);
assert.equal(effectiveConditions([effect('grabbed'),effect('restrained')]).has('grabbed'),false);
assert.equal(effectiveConditions([effect('restrained')]).has('off-guard'),true);
assert.equal(conditionValue([{...effect('off-guard'),againstActorId:'a'}],'off-guard','b'),0);
assert.deepEqual(conditionModifiers([effect('clumsy','c',2),effect('frightened','f',1)],{kind:'check',attribute:'dex'}).map(m=>m.value),[-1,-2]);
assert.equal(conditionModifiers([effect('enfeebled','e',2)],{kind:'check',attribute:'dex',selector:'attack'}).length,0);
assert.equal(conditionRestrictions([effect('restrained')],{id:'strike',traits:['attack']}).length,1);
assert.equal(conditionRestrictions([effect('restrained')],{id:'escape',traits:['attack']}).length,0);
assert.equal(stupefiedSpellFlatCheckDC([effect('stupefied','s',2)]),7);

const stun1 = effect('stunned','stun1',1);
const slowed2 = effect('slowed','slowed2',2);
const recovery = recoverActions([stun1,slowed2]);
assert.equal(recovery.pool.regular,1);
assert.equal(recovery.lostToStun,1);
assert.equal(recovery.lostToSlow,1);
assert.equal(conditionValue(recovery.effects,'stunned'),0);
assert.equal(conditionValue(recoverActions([effect('stunned','stun4',4)]).effects,'stunned'),1);
const quick = recoverActions([{...effect('quickened','haste'),extraActions:['stride','strike']},{...effect('quickened','other'),extraActions:['step']}]);
assert.equal(quick.pool.quickened,1);
assert.deepEqual(quick.pool.quickenedActions,['stride','strike','step']);
const extra = spendAction(quick.pool,'stride',1);
assert.equal(extra.ok && extra.pool.regular,3);
assert.equal(extra.ok && extra.pool.quickened,0);
assert.equal(spendAction({...quick.pool,regular:1},'double-slice',2).ok,false);
assert.equal(spendAction({...quick.pool,regular:0},'cast-spell',1).ok,false);
assert.equal(recoverActions([{...effect('quickened'),extraActions:['strike']},effect('slowed','slow',1)]).pool.regular,3);
assert.equal(applyMidTurnStun({...quick.pool,regular:1,quickened:0},[effect('stunned','s',2)]).pool.regular,0);
assert.equal(conditionValue(applyMidTurnStun({...quick.pool,regular:1,quickened:0},[effect('stunned','s',2)]).effects,'stunned'),1);
const unresolved = recoverActions([effect('quickened')]);
assert.deepEqual(unresolved.unresolvedQuickenedSources,['quickened']);
assert.equal(spendAction({...unresolved.pool,regular:0},'strike',1).ok,false);

const pools = {focus:{current:2,maximum:3},vial:{current:1,maximum:2}};
assert.equal(spendResources(pools,[{id:'focus',amount:1},{id:'focus',amount:2}]).ok,false);
assert.equal(pools.focus.current,2);
const spent = spendResources(pools,[{id:'focus',amount:1},{id:'vial',amount:1}]);
assert.equal(spent.ok && spent.pools.vial.current,0);
const f = {kind:'period',limit:1,seconds:600} as const;
const used = recordUse([],'demoralize:a:b',f,0);
assert.ok(used.ok);
if (used.ok) {
  assert.equal(recordUse(used.history,'demoralize:a:b',f,599).ok,false);
  assert.equal(recordUse(used.history,'demoralize:a:b',f,600).ok,true);
  assert.equal(recordUse(used.history,'demoralize:a:c',f,1).ok,true);
}

const fire = {...effect('persistent-damage','fire'),damage:{type:'fire',formula:'2',min:2,max:2}};
const bleed = {...effect('persistent-damage','bleed'),damage:{type:'bleed',formula:'3',min:3,max:3}};
const persistent = applyPersistentDamage([fire],bleed);
assert.equal(persistent.length,2);
assert.throws(()=>applyPersistentDamage(persistent,{...fire,id:'random',damage:{type:'fire',formula:'1d4',min:1,max:4}}));
const ticks = rollPersistentDamage(persistent,Number);
assert.deepEqual(ticks.map(t=>t.amount),[2,3]);
const rolls = [15,14];
const after = recoverPersistentDamage(persistent,ticks,()=>rolls.shift()!);
assert.deepEqual(after.recovered,['fire']);
assert.deepEqual(after.active.map(e=>e.id),['bleed']);
console.log('Agent D effects and resource fixtures passed');

// Arbitrary source contributions require no content-name branch in core.
const custom:ConditionEffect={...effect('custom-effect','source-a'),againstActorId:'a',checkModifiers:[{kind:'check',selector:'reflex',type:'circumstance',value:-2}]};
const unrelated:ConditionEffect={...effect('custom-other','source-b'),checkModifiers:[{kind:'check',selector:'perception',type:'status',value:-1}]};
assert.deepEqual(conditionModifiers([custom,unrelated],{kind:'check',selector:'reflex',againstActorId:'a'}).map(m=>m.value),[-2]);
assert.equal(conditionModifiers([custom],{kind:'check',selector:'reflex',againstActorId:'b'}).length,0);
assert.equal(conditionModifiers([custom],{kind:'dc',selector:'reflex',againstActorId:'a'}).length,0);
assert.deepEqual(conditionModifiers([unrelated],{kind:'check',selector:'perception'}).map(m=>m.value),[-1]);
assert.equal(conditionModifiers(advanceEffects([{...custom,duration:{kind:'turns',actorId:'a',boundary:'end',remaining:1}}],{kind:'turn',actorId:'a',boundary:'end'}).active,{kind:'check',selector:'reflex',againstActorId:'a'}).length,0);

assert.equal(conditionRestrictions([effect('restrained')],{id:'basic:escape',traits:[' Attack ']}).length,0);
assert.equal(conditionRestrictions([effect('restrained')],{id:'basic:strike',traits:[' Attack ']}).length,1);
assert.equal(conditionRestrictions([effect('prone')],{id:'basic:stand',traits:['Move']}).length,0);
assert.equal(conditionRestrictions([effect('prone')],{id:'basic:stride',traits:['Move']}).length,1);
assert.equal(conditionRestrictions([effect('confused')],{id:'reaction',traits:[]}).length,1);
