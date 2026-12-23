import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveWillDefenseDC,getEffectiveSave,resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {ownedCheckModifiers} from '../src/lib/rules/imports/ownedCheckRules';
import {geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// The actual published level -1 creature, not a synthetic name match.
const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:kkAllKGsVCZVGFpf',id:'mitflit-defense',spawnX:3,spawnY:3});
const encounter={...geometry.encounter,id:'mitflit-defense',enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
assert.equal(actor.level,-1);
const willDefense=(owner:Combatant,action:string)=>ownedCheckModifiers(owner,{kind:'defense',statistic:'will',action});
const ordinary=10+getEffectiveSave(actor,'will');
for(const action of ['coerce','demoralize','make-an-impression','request'] as const){
 assert.equal(resolveWillDefenseDC(actor,action),ordinary-4);
 assert.deepEqual(willDefense(actor,action),[{source:'pathfinder-monster-core:kkAllKGsVCZVGFpf/item:3TfIMe12rJpDf9LZ/rule:0',type:'untyped',value:-4}]);
}
assert.equal(resolveRolledEffectSave(actor,'will',10,20,['mental','fear']).rollTotal,10+getEffectiveSave(actor,'will'));
assert.equal(resolveWillDefenseDC({...actor,monsterSaveRoot:undefined},'demoralize'),ordinary);
assert.equal(resolveWillDefenseDC({...actor,abilities:[]},'demoralize'),ordinary);
const duplicate=actor.abilities!.find(a=>a.name==='Self-Loathing')!;
assert.deepEqual(willDefense({...actor,abilities:[...actor.abilities!,duplicate]},'demoralize'),[]);
const frightened:Combatant={...actor,conditions:[...actor.conditions,{name:'Frightened',value:1}]};
assert.equal(resolveWillDefenseDC(frightened,'demoralize'),ordinary-5);
console.log('Mitflit Self-Loathing: exact source, action-scoped Will DC and ordinary save isolation');
