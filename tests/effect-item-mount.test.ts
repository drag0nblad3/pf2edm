import assert from 'node:assert/strict';
import {effectItemIds,effectItemDefinition,mountEffectItem} from '../src/lib/rules/effects/effectItems';
import {validateCompiledEffect,emptyCompiledEffects,advanceCompiledEffects,compiledEffectModifiers,removeCompiledEffect} from '../src/lib/rules/effects/compiledEffects';
import inventory from '../src/data/compendium/effect-item-inventory.json';

import {execFileSync} from 'node:child_process';
execFileSync('node',['scripts/build-effect-item-inventory.mjs','--check']);
const usable=effectItemIds().filter(effectItemDefinition);
assert.ok(usable.length>20,String(usable.length));
for(const id of usable)assert.equal(validateCompiledEffect(effectItemDefinition(id)!),undefined,id);

const combat={kind:'combat' as const,encounterId:'e',turnOwnerId:'a',phase:'during-turn' as const,nowSeconds:0};
// Every usable item mounts on another creature, contributes its bonus and ends.
for(const id of usable){
 const def=effectItemDefinition(id)!,first=def.members[0];
 assert.ok(first.kind==='modifier');
 let state=mountEffectItem(emptyCompiledEffects(),id,{id:'x',originId:'a',recipientId:'b',clock:combat})!;
 const clock={actorId:'a',encounterId:'e',nowSeconds:0};
 const values=()=>compiledEffectModifiers(state,'b',first.selectors[0],undefined,clock).map(m=>m.value);
 assert.deepEqual(values(),[first.value],id);
 if(def.duration.kind==='origin-start-or-elapsed'){
  for(let i=0;i<def.duration.rounds&&i<10;i++)state=advanceCompiledEffects(state,{kind:'turn',actorId:'a',boundary:'start'}).state;
  if(def.duration.rounds<=10)assert.equal(state.groups.length,0,id+' expires');
 }else if(def.duration.kind==='next-turn-boundary'){
  for(let i=0;i<2;i++)state=advanceCompiledEffects(state,{kind:'turn',actorId:'a',boundary:'end'}).state;
  assert.equal(state.groups.length,0,id+' expires');
 }else if(def.duration.kind==='encounter'){
  state=advanceCompiledEffects(state,{kind:'encounter-end',encounterId:'e'}).state;
  assert.equal(state.groups.length,0,id+' ends');
 }else{
  state=removeCompiledEffect(state,'x','a').state;
  assert.equal(state.groups.length,0,id+' removed');
 }
}
assert.equal(mountEffectItem(emptyCompiledEffects(),'spell-effects:nope',{id:'x',originId:'a',recipientId:'b',clock:combat}),undefined);
console.log(`Effect items: ${usable.length} of ${inventory.effects.length} listed mount, apply and end`);
