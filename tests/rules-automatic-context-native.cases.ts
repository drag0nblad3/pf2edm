import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import type { RuleSource } from '../src/lib/rules/core/contracts';
import { bindCombatRuntimeContext } from '../src/lib/rules/integration/combatRuntimeContext';
import { evaluateRuntimePredicate, projectOwnedModifiers, type OwnedModifier } from '../src/lib/rules/core/runtimeOwnership';
// Exercise the actual native roll consumers with synthetic reviewed, disjoint
// fixture contributions. This proves the adapter/consumer boundary, not
// authorization of published content or a new gameplay registry.
import { resolveRolledEffectSave, getEffectiveAttackBonus } from '../src/lib/combatEngine';
import { rollStrikeCheck } from '../src/lib/rules/integration/strikeCheck';

export function runNativeContextCases(foe:Combatant,saveActor:Combatant,source:RuleSource,modifier:OwnedModifier){
 const fixtureCaster={...foe,id:'fixture-caster',level:2};
 const nativeSaveContext=bindCombatRuntimeContext([fixtureCaster,saveActor],{
  action:{actorId:fixtureCaster.id,targetIds:[saveActor.id],actionId:'spell:fixture',source},
  roll:{id:'native-save:1',kind:'save',selector:'will',subjectId:saveActor.id,opposingId:fixtureCaster.id},
  effectTraits:[{id:'fear'}],
 });
 assert.ok(nativeSaveContext.ok);
 assert.equal(nativeSaveContext.domains.item,undefined);
 assert.deepEqual(nativeSaveContext.scope.selectors,['will','saving-throw','check']);
 const fixtureSaveModifier:OwnedModifier={...modifier,
  acquisition:{...modifier.acquisition,ownerId:saveActor.id,instanceId:'save-fixture'},
  modifier:{...modifier.modifier,selector:'will',type:'untyped',value:2,predicate:{all:[
    {fact:'origin:level',equals:2},{fact:'action-target:id',equals:saveActor.id},{trait:{domain:'effect',id:'fear'}}
  ]}}};
 const saveProjection=projectOwnedModifiers(nativeSaveContext.scope,[fixtureSaveModifier]);
 assert.deepEqual(saveProjection.issues,[]);
 const plainSave=resolveRolledEffectSave(saveActor,'will',10,18,['fear']);
 const modifiedSave=resolveRolledEffectSave(saveActor,'will',10,18,['fear'],saveProjection.candidates);
 assert.equal(modifiedSave.total,plainSave.total+2);
 assert.equal(modifiedSave.rollTotal,plainSave.rollTotal+2);
 assert.equal(projectOwnedModifiers(nativeSaveContext.scope,[{...fixtureSaveModifier,acquisition:{...fixtureSaveModifier.acquisition,ownerId:fixtureCaster.id}}]).candidates.length,0);
 
 const fixtureWeapon:WeaponAttack={id:'fixture-selected',name:'Fixture sword',group:'sword',attackBonus:7,
  damageDice:1,damageDie:6,damageBonus:0,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:['Agile']};
 const otherFixtureWeapon={...fixtureWeapon,id:'fixture-other'};
 const fixtureAttacker={...saveActor,weapons:[fixtureWeapon,otherFixtureWeapon],attacksThisTurn:0};
 const nativeStrikeInput={action:{actorId:fixtureAttacker.id,targetIds:[fixtureCaster.id],actionId:'strike',source},
  roll:{id:'native-strike:1',kind:'attack' as const,selector:'attack',subjectId:fixtureAttacker.id,opposingId:fixtureCaster.id},
  weaponId:fixtureWeapon.id};
 const nativeStrikeContext=bindCombatRuntimeContext([fixtureAttacker,fixtureCaster],nativeStrikeInput);
 assert.ok(nativeStrikeContext.ok);
 assert.deepEqual(nativeStrikeContext.domains,{actor:['actor:'+fixtureAttacker.id],action:['action:strike'],item:['item:'+fixtureWeapon.id]});
 assert.ok(nativeStrikeContext.scope.selectors.includes('check'));
 const fixtureStrikeModifier:OwnedModifier={...modifier,itemScope:'source-item',
  acquisition:{...modifier.acquisition,ownerId:fixtureAttacker.id,instanceId:'strike-fixture',kind:'equipment',itemInstanceId:fixtureWeapon.id},
  modifier:{...modifier.modifier,selector:'attack-roll',type:'untyped',value:2,predicate:{option:'item:trait:agile'}}};
 const strikeProjection=projectOwnedModifiers(nativeStrikeContext.scope,[fixtureStrikeModifier]);
 assert.deepEqual(strikeProjection.issues,[]);
 const nativeStrike=getEffectiveAttackBonus(fixtureAttacker,fixtureWeapon,fixtureCaster,0);
 const adjustedStrike=getEffectiveAttackBonus(fixtureAttacker,fixtureWeapon,fixtureCaster,0,{extraModifiers:strikeProjection.candidates});
 assert.equal(adjustedStrike.bonus,nativeStrike.bonus+2);
 assert.equal(rollStrikeCheck(fixtureAttacker,fixtureCaster.id,fixtureWeapon,adjustedStrike.bonus,15,()=>10).total,
  rollStrikeCheck(fixtureAttacker,fixtureCaster.id,fixtureWeapon,nativeStrike.bonus,15,()=>10).total+2);
 const differentItemContext=bindCombatRuntimeContext([fixtureAttacker,fixtureCaster],{...nativeStrikeInput,weaponId:otherFixtureWeapon.id});
 assert.ok(differentItemContext.ok);
 assert.equal(projectOwnedModifiers(differentItemContext.scope,[fixtureStrikeModifier]).candidates.length,0);
 console.log('Foundry compatibility context: native rolled save and Strike consumer fixtures passed.');
 
 const ownTurn=bindCombatRuntimeContext([fixtureAttacker,fixtureCaster],{...nativeStrikeInput,turn:{ownerId:fixtureAttacker.id,round:3}});
 assert.ok(ownTurn.ok);
 assert.equal(ownTurn.scope.context.facts['turn:round'],3);
 assert.equal(evaluateRuntimePredicate({option:'self:turn-owner'},ownTurn.scope),true);
 assert.equal(evaluateRuntimePredicate({option:'self:acting-turn'},ownTurn.scope),true);
 assert.equal(ownTurn.scope.context.facts['self:acting-turn-id'],JSON.stringify([3,fixtureAttacker.id]));
 const offTurn=bindCombatRuntimeContext([fixtureAttacker,fixtureCaster],{...nativeStrikeInput,turn:{ownerId:fixtureCaster.id,round:3}});
 assert.ok(offTurn.ok);
 assert.equal(evaluateRuntimePredicate({option:'self:acting-turn'},offTurn.scope),false);
 assert.equal(offTurn.scope.context.facts['self:acting-turn-id'],undefined);
 assert.equal(evaluateRuntimePredicate({not:{option:'self:acting-turn'}},nativeStrikeContext.scope),undefined);
 assert.equal(bindCombatRuntimeContext([fixtureAttacker,fixtureCaster],{...nativeStrikeInput,turn:{ownerId:'absent',round:3}}).ok,false);
 assert.equal(bindCombatRuntimeContext([fixtureAttacker,fixtureCaster],{...nativeStrikeInput,turn:{ownerId:fixtureCaster.id,round:0}}).ok,false);
 const linkedAttacker={...fixtureAttacker,masterCombatantId:fixtureCaster.id};
 const linkedTurn=bindCombatRuntimeContext([linkedAttacker,fixtureCaster],{...nativeStrikeInput,turn:{ownerId:fixtureCaster.id,round:3}});
 assert.ok(linkedTurn.ok);
 assert.equal(evaluateRuntimePredicate({option:'self:turn-owner'},linkedTurn.scope),false);
 assert.equal(evaluateRuntimePredicate({option:'self:acting-turn'},linkedTurn.scope),true);
 assert.equal(ownTurn.scope.context.facts['item:weapon-group'],'sword');
 assert.equal(ownTurn.scope.context.facts['item:level'],undefined);
}
