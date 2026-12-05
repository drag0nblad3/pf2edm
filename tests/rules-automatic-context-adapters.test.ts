import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import type { RuleSource, RuleRollScope } from '../src/lib/rules/core/contracts';
import { bindCombatRuntimeContext } from '../src/lib/rules/integration/combatRuntimeContext';
import { collectAcquiredFeatSources, collectInheritedClassSources, collectWornRuleSources, collectConfirmedSheetItems } from '../src/lib/rules/integration/actorSourceInventory';
import { bindRuntimeSourceContext, evaluateRuntimePredicate, sourceOccurrenceId, projectOwnedModifiers, type RuntimeContext, type OwnedModifier } from '../src/lib/rules/core/runtimeOwnership';
import { projectOwnedRollOptions, type OwnedRollOption } from '../src/lib/rules/core/runtimeRollOptions';

const source:RuleSource={id:'feats:fixture',kind:'feat',name:'Fixture',origin:'archive@pinned:fixture'};
const sword={id:'sword',isRanged:false,traits:['Agile','Finesse']} as WeaponAttack;
const feat={id:'feat-fixture-1',slot:'Class 1',name:'Fixture',category:'Class',level:1} as ImportedFeat;
const hero={id:'hero',side:'pc',className:'Fighter',level:1,x:0,y:0,zFt:0,maxHp:20,currentHp:13,
 conditions:[{name:'Frightened',value:1},{name:'Prone',vsId:'foe'}],weapons:[sword],feats:[feat],
 wornSkillState:{sourceIds:['equipment:cloak'],included:{stealth:1}}} as Combatant;
const foe={...hero,id:'foe',side:'enemy',x:2,conditions:[],feats:undefined} as Combatant;
const other={...foe,id:'other',x:3};
const action={actorId:'hero',targetIds:['foe','other'],actionId:'spell:fixture',source};
const roll:RuleRollScope={id:'roll:1',kind:'save',selector:'will',subjectId:'foe',opposingId:'hero'};
function bind(r:RuleRollScope,weaponId?:string,actors=[hero,foe,other]){
 const result=bindCombatRuntimeContext(actors,{action,roll:r,effectTraits:[{id:'fear'}],...(weaponId?{weaponId}:{})});
 assert.ok(result.ok,JSON.stringify(result));return result.scope;
}
const save=bind(roll);
assert.equal(save.context.actorId,'hero');
assert.equal(save.context.roll?.subjectId,'foe');
assert.equal(save.context.roll?.opposingId,'hero');
assert.deepEqual(save.selectors,['will','saving-throw']);
assert.equal(save.context.facts['target:distance'],10);
assert.equal(save.context.facts['self:hp:current'],13);
assert.equal(save.context.facts['origin:id'],'hero');
assert.equal(save.context.facts['target:id'],'hero');
assert.equal(save.context.facts['action-target:id'],'foe');
const secondTarget=bind({...roll,id:'save:2',subjectId:'other'});
assert.equal(secondTarget.context.facts['action-target:id'],'other');
assert.equal(secondTarget.context.facts['origin:id'],'hero');
assert.equal(evaluateRuntimePredicate({option:'target:condition:prone'},save),true);
assert.equal(evaluateRuntimePredicate({option:'target:condition:prone'},secondTarget),false);
assert.equal(evaluateRuntimePredicate({trait:{domain:'effect',id:'fear'}},save),true);
assert.equal(evaluateRuntimePredicate({not:{option:'effect:trait:poison'}},save),undefined);
const attackRoll:RuleRollScope={id:'attack:1',kind:'attack',selector:'attack',subjectId:'hero',opposingId:'foe'};
const attack=bind(attackRoll,'sword');
assert.equal(attack.itemInstanceId,'sword');
assert.equal(attack.context.facts['item:instance-id'],'sword');
assert.equal(attack.context.facts['action-target:id'],'foe');
assert.equal(evaluateRuntimePredicate({option:'item:trait:finesse'},attack),true);
assert.equal(evaluateRuntimePredicate({trait:{domain:'weapon',id:'finesse'}},attack),true);
const partialWeapon={...hero,weapons:[{...sword,traits:['Agile','unknown-fixture-trait']}]};
const partial=bind(attackRoll,'sword',[partialWeapon,foe,other]);
assert.equal(evaluateRuntimePredicate({not:{trait:{domain:'weapon',id:'finesse'}}},partial),undefined);
assert.equal(evaluateRuntimePredicate({option:'item:trait:agile'},partial),true);
assert.equal(evaluateRuntimePredicate({not:{option:'item:trait:finesse'}},partial),undefined);
assert.equal(evaluateRuntimePredicate({option:'item:trait:agile'},attack),true);
assert.equal(evaluateRuntimePredicate({option:'self:condition:prone'},attack),true);
assert.equal(evaluateRuntimePredicate({option:'self:condition:prone'},bind({...attackRoll,opposingId:'other'},'sword')),false);
assert.equal(evaluateRuntimePredicate({not:{option:'self:condition:prone'}},bind({...attackRoll,opposingId:undefined},'sword')),undefined);
assert.equal(evaluateRuntimePredicate({not:{option:'self:condition:off-guard'}},attack),undefined);
assert.equal(evaluateRuntimePredicate({not:{option:'item:trait:agile'}},bind(attackRoll)),undefined);
assert.equal(bindCombatRuntimeContext([hero,foe,other],{action,roll,weaponId:'sword'}).ok,false);
assert.equal(bindCombatRuntimeContext([hero,foe,other],{action,roll:{...roll,selector:'ac'}}).ok,false);
assert.equal(bindCombatRuntimeContext([hero,foe,other,hero],{action,roll}).ok,false);
assert.equal(bindCombatRuntimeContext([hero,foe,other],{action,roll:{...roll,subjectId:'missing'}}).ok,false);
assert.equal(bindCombatRuntimeContext([hero,foe,other],{action,roll:attackRoll,weaponId:'other-sword'}).ok,false);

const featBinding={acquisitionId:feat.id,documentId:source.id,slot:feat.slot,category:feat.category,level:feat.level};
const acquisitions=collectAcquiredFeatSources(hero,[featBinding]);
assert.equal(acquisitions.sources[0].activation,'active');
assert.equal(collectAcquiredFeatSources({...hero,feats:[]},[featBinding]).sources[0].activation,'inactive');
assert.equal(collectAcquiredFeatSources({...hero,feats:undefined},[featBinding]).issues[0].code,'unresolved-acquisition');
assert.equal(collectAcquiredFeatSources({...hero,feats:[feat,feat]},[featBinding]).issues[0].code,'unresolved-acquisition');
assert.equal(collectAcquiredFeatSources(hero,[featBinding,featBinding]).sources.length,0);
assert.deepEqual(collectAcquiredFeatSources(JSON.parse(JSON.stringify(hero)),[featBinding]),acquisitions);
const classSources=collectInheritedClassSources(hero);
assert.equal(classSources.issues.length,0);
assert.ok(classSources.sources.some(s=>s.documentId==='classes:8zn3cD6GSmoo1LW4'));
assert.ok(classSources.sources.some(s=>s.kind==='grant'));
assert.equal(collectInheritedClassSources({...hero,side:'enemy'}).sources.length,0);
const worn=collectWornRuleSources(hero,'skill-perception',['equipment:cloak','equipment:boots']);
assert.deepEqual(worn.sources.map(s=>s.activation),['active','inactive']);
assert.equal(worn.sources[0].itemInstanceId,undefined);
assert.equal(collectWornRuleSources(hero,'save',['equipment:cloak']).sources[0].activation,'unknown');
assert.equal(collectWornRuleSources({...hero,wornSkillState:{sourceIds:[],included:{}}},'skill-perception',['equipment:cloak']).sources[0].activation,'inactive');
const cloakId='equipment:0HvjITehMdaFYUkb';
const itemBinding=[cloakId];
const sheet={id:'sheet',equipment:['Cloak of Illusions'],passiveItemBase:'pathbuilder-skill-perception-v1' as const};
assert.equal(collectConfirmedSheetItems({...sheet,wornItemRules:[{sourceId:cloakId,invested:false}]},itemBinding).issues[0].code,'native-worn-activation');
assert.equal(collectConfirmedSheetItems({...sheet,wornItemRules:[{sourceId:cloakId,invested:true}]},itemBinding).sources[0].activation,'active');
assert.equal(collectConfirmedSheetItems({...sheet,equipment:[],wornItemRules:[{sourceId:cloakId,invested:true}]},itemBinding).issues[0].code,'native-worn-activation');

const producer=(option:string,path:string,predicate?:OwnedRollOption['predicate']):OwnedRollOption=>({
 occurrence:{source,revision:'pinned',path},acquisition:acquisitions.sources[0],option,selectors:['attack-roll'],
 predicate,toggle:'constant',ownership:'disjoint'});
const first=producer('fixture:first','rule:1',{option:'item:trait:agile'});
const second=producer('fixture:second','rule:2',{option:'fixture:first'});
const third=producer('fixture:third','rule:3',{not:{option:'fixture:absent'}});
const outputs=['fixture:second','fixture:first','fixture:third','fixture:absent'];
const projected=projectOwnedRollOptions(attack,[second,third,first],outputs,[]);
assert.deepEqual(projected.issues,[]);
assert.equal(evaluateRuntimePredicate({option:'fixture:second'},projected.scope),true);
assert.equal(evaluateRuntimePredicate({option:'fixture:third'},projected.scope),true);
assert.deepEqual(projectOwnedRollOptions(attack,[first,second,third],outputs,[]),projected);
const modifier:OwnedModifier={occurrence:{source,revision:'pinned',path:'rule:4'},acquisition:acquisitions.sources[0],
 modifier:{source,id:'rule:4',selector:'attack',type:'status',value:1,predicate:{option:'fixture:second'}},ownership:'disjoint'};
assert.equal(projectOwnedModifiers(projected.scope,[modifier]).candidates.length,1);
assert.equal(projectOwnedModifiers(attack,[modifier]).issues[0].code,'unknown-predicate');
const cycle=projectOwnedRollOptions(attack,[producer('a','rule:a',{not:{option:'b'}}),producer('b','rule:b',{option:'a'})],['a','b'],[]);
assert.equal(cycle.issues[0].code,'option-cycle');assert.equal(cycle.scope,attack);
const toggle={...first,toggle:'explicit' as const};
const toggleId=sourceOccurrenceId(toggle.occurrence,toggle.acquisition);
assert.equal(projectOwnedRollOptions(attack,[toggle],['fixture:first'],[]).issues[0].code,'unconfirmed-option-toggle');
assert.equal(projectOwnedRollOptions(attack,[toggle],['fixture:first'],[{ownerId:'foe',occurrenceId:toggleId,value:true}]).issues[0].code,'unconfirmed-option-toggle');
const off=projectOwnedRollOptions(attack,[toggle],['fixture:first'],[{ownerId:'hero',occurrenceId:toggleId,value:false}]);
assert.equal(evaluateRuntimePredicate({option:'fixture:first'},off.scope),false);
const on=projectOwnedRollOptions(attack,[toggle],['fixture:first'],[{ownerId:'hero',occurrenceId:toggleId,value:true}]);
assert.equal(evaluateRuntimePredicate({option:'fixture:first'},on.scope),true);
assert.equal(projectOwnedRollOptions(attack,[{...first,acquisition:{...first.acquisition,activation:'unknown'}}],['fixture:first'],[]).issues[0].code,'unresolved-option-producer');
assert.equal(projectOwnedRollOptions(attack,[{...first,acquisition:{...first.acquisition,activation:'inactive'}}],['fixture:first'],[]).issues.length,0);
assert.equal(projectOwnedRollOptions(attack,[first,first],['fixture:first'],[]).issues[0].code,'duplicate-option-source');
assert.equal(projectOwnedRollOptions(attack,[first],[],[]).issues[0].code,'invalid-option-producer');
const choice:OwnedRollOption={...producer('fixture:choice','rule:choice'),toggle:'explicit',
 suboptions:[{value:'fire',predicate:{option:'item:trait:agile'}},{value:'cold',predicate:{not:{option:'item:trait:agile'}}}]};
const choiceId=sourceOccurrenceId(choice.occurrence,choice.acquisition);
const choiceOutputs=['fixture:choice','fixture:choice:fire','fixture:choice:cold'];
const choiceToggle={ownerId:'hero',occurrenceId:choiceId,value:true,selection:'fire'};
const chosen=projectOwnedRollOptions(attack,[choice],choiceOutputs,[choiceToggle]);
assert.deepEqual(chosen.issues,[]);
assert.equal(evaluateRuntimePredicate({option:'fixture:choice'},chosen.scope),true);
assert.equal(evaluateRuntimePredicate({option:'fixture:choice:fire'},chosen.scope),true);
assert.equal(evaluateRuntimePredicate({option:'fixture:choice:cold'},chosen.scope),false);
assert.equal(projectOwnedRollOptions(attack,[choice],choiceOutputs.slice(0,2),[choiceToggle]).issues[0].code,'invalid-option-producer');
assert.equal(projectOwnedRollOptions(attack,[choice],choiceOutputs,[{...choiceToggle,selection:'cold'}]).issues[0].code,'unavailable-option-selection');
assert.equal(projectOwnedRollOptions(attack,[choice],choiceOutputs,[{...choiceToggle,selection:undefined}]).issues[0].code,'unconfirmed-option-selection');
const choiceOff=projectOwnedRollOptions(attack,[choice],choiceOutputs,[{...choiceToggle,value:false}]);
assert.equal(evaluateRuntimePredicate({not:{option:'fixture:choice:fire'}},choiceOff.scope),true);
const dependent=producer('fixture:chosen','rule:chosen',{option:'fixture:choice:fire'});
const choiceWithDep=projectOwnedRollOptions(attack,[dependent,choice],[...choiceOutputs,'fixture:chosen'],[choiceToggle]);
assert.equal(evaluateRuntimePredicate({option:'fixture:chosen'},choiceWithDep.scope),true);
const cyclicChoice={...choice,suboptions:[{value:'fire',predicate:{not:{option:'fixture:chosen'}}},{value:'cold'}]};
assert.equal(projectOwnedRollOptions(attack,[cyclicChoice,dependent],[...choiceOutputs,'fixture:chosen'],[choiceToggle]).issues[0].code,'option-cycle');
const scopedChoice:OwnedRollOption={...choice,itemScope:'source-item',acquisition:{...choice.acquisition,itemInstanceId:'other-sword'}};
assert.equal(evaluateRuntimePredicate({option:'fixture:choice'},projectOwnedRollOptions(attack,[scopedChoice],choiceOutputs,[]).scope),false);
assert.equal(projectOwnedRollOptions({...attack,itemInstanceId:undefined},[scopedChoice],choiceOutputs,[]).issues[0].code,'unbound-option-item');

console.log('Automatic context: native combat snapshots, reviewed acquisitions, class grants, worn state, conditional and toggled roll options passed.');

import { wornSkillBaseline, wornSaveBaseline } from '../src/lib/rules/integration/nativeStatisticBaseline';
import { reconcileOwnedStatistic } from '../src/lib/rules/core/runtimeOwnership';
import { collectLiveEffectOccurrences } from '../src/lib/rules/integration/liveEffectInventory';
import { applyLiveCompiledEffect, tickLiveCompiledEffects, liveCompiledModifiers } from '../src/lib/rules/integration/liveCompiledEffects';
import type { CompiledEffectDefinition } from '../src/lib/rules/effects/compiledEffects';
const skillActor={...hero,skills:{stealth:8},perception:5,wornSkillState:{sourceIds:[cloakId],included:{stealth:1,perception:0}}};
const skillBaseline=wornSkillBaseline(skillActor,'stealth');
assert.equal(skillBaseline.kind,'baked');
if(skillBaseline.kind!=='baked')throw Error('Expected verified native baseline');
assert.equal(skillBaseline.candidates[0].source,cloakId+'/rule:0');
const recalculated=reconcileOwnedStatistic(skillBaseline,skillBaseline.candidates,{candidates:[{source:'disjoint:status',type:'status',value:1}],issues:[]});
assert.ok(recalculated.ok);assert.equal(recalculated.total,9);
assert.equal(wornSkillBaseline({...skillActor,wornSkillState:{sourceIds:[cloakId],included:{stealth:2}}},'stealth').kind,'unknown');
assert.equal(wornSkillBaseline({...skillActor,wornSkillState:undefined},'stealth').kind,'unknown');
// Use the native encounter-start acquisition projection, including independent
// worn evidence when the ownership fix is merged, rather than a naked source list.
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import type { CombatEncounterData } from '../src/types/pf2e';
const saveSheet={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1)),
 passiveItemBase:'pathbuilder-skill-perception-v1' as const,passiveSaveBase:'pathbuilder-resilient-v1' as const,
 armorResilient:1 as const,saves:{fortitude:8,reflex:7,will:6},equipment:[],wornItemRules:[]};
const saveActor=initializeCombatants([saveSheet],{id:'save-baseline',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData,[]).find(c=>c.side==='pc')!;
assert.deepEqual(wornSaveBaseline(saveActor,'will'),{kind:'baked',total:6,candidates:[{source:'armor:resilient',type:'item',value:1}]});
assert.equal(wornSaveBaseline({...saveActor,wornSaveState:{resilient:1,sourceIds:['unknown']}},'will').kind,'unknown');
// Reconcile the shadow inventory with the merged native worn-save proof.
import {setWornItemRule} from '../src/lib/rules/imports/wornItemModifiers';
const sashId='equipment:3cV1kzaP1ofw3xtU';
const equippedSaveSheet=setWornItemRule({...saveSheet,equipment:['Fearless Sash']},sashId,true);
const equippedSaveActor=initializeCombatants([equippedSaveSheet],{id:'owned-save-baseline',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData,[]).find(c=>c.side==='pc')!;
assert.equal(collectWornRuleSources(equippedSaveActor,'save',[sashId]).sources[0].activation,'active');
assert.equal(collectWornRuleSources({...equippedSaveActor,wornSaveAcquisition:undefined},'save',[sashId]).sources[0].activation,'unknown');
assert.equal(collectWornRuleSources({...saveActor,wornSaveState:equippedSaveActor.wornSaveState},'save',[sashId]).issues[0].code,'invalid-worn-acquisition');
assert.equal(wornSaveBaseline({...equippedSaveActor,wornSaveAcquisition:undefined},'will').kind,'unknown');
assert.equal(wornSaveBaseline({...saveActor,wornSaveAcquisition:undefined,wornSaveState:{sourceIds:[],resilient:0}},'will').kind,'unknown');
const effectSource:RuleSource={id:'spell-effects:fixture',kind:'spell',name:'Fixture effect',origin:'archive@pinned:fixture'};
const definition:CompiledEffectDefinition={source:effectSource,duration:{kind:'origin-start-or-elapsed',seconds:6,rounds:1},
 members:[{id:effectSource.id+'/rule:0',kind:'modifier',selectors:['will'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
const affected=applyLiveCompiledEffect([hero,foe],definition,{id:'cast:1',originId:'hero',recipientId:'foe',encounterId:'encounter',turnOwnerId:'hero'});
const observed=collectLiveEffectOccurrences(affected,'foe');
assert.equal(observed.issues.length,0);assert.equal(observed.occurrences.length,1);
assert.equal(observed.occurrences[0].ownership,'native-owned');assert.equal(observed.occurrences[0].acquisition.ownerId,'foe');
assert.equal(observed.occurrences[0].acquisition.activation,'active');
assert.equal(observed.occurrences[0].acquisition.originId,'hero');
// A third creature causes this save, unrelated to the earlier effect caster.
const laterCaster={...other,level:3};
const laterContext=bindCombatRuntimeContext([affected[0],affected[1],laterCaster],{action:{...action,actorId:'other',targetIds:['foe']},roll:{...roll,opposingId:'other'}});
assert.ok(laterContext.ok);
const laterSave=laterContext.scope;
const persistentOccurrence={source:effectSource,revision:'pinned',path:'rule:0'};
const persistentScope=bindRuntimeSourceContext(laterSave,persistentOccurrence,observed.occurrences[0].acquisition);
assert.equal(persistentScope.context.facts['source-origin:id'],'hero');
assert.equal(persistentScope.context.facts['source-origin:level'],1);
assert.equal(persistentScope.context.facts['target:id'],'other');
assert.equal(persistentScope.context.facts['origin:id'],'other');
assert.equal(persistentScope.context.facts['source:owner-id'],'foe');
assert.equal(evaluateRuntimePredicate({fact:'source-origin:id',equals:'other'},persistentScope),false);
const unrelated=bindRuntimeSourceContext(persistentScope,persistentOccurrence,{...observed.occurrences[0].acquisition,originId:undefined});
assert.equal(evaluateRuntimePredicate({not:{fact:'source-origin:id',equals:'hero'}},unrelated),undefined);
const removedOrigin=bindRuntimeSourceContext({...laterSave,actorFactsById:{foe:{level:1}}},persistentOccurrence,observed.occurrences[0].acquisition);
assert.equal(removedOrigin.context.facts['source-origin:id'],undefined);
assert.equal(projectOwnedModifiers(laterSave,[{occurrence:persistentOccurrence,acquisition:observed.occurrences[0].acquisition,
 ownership:'native-owned',modifier:{id:'rule:0',source:effectSource,selector:'will',type:'status',value:1}}]).candidates.length,0);

assert.equal(observed.occurrences[0].nativeOccurrenceId,liveCompiledModifiers(affected[1],'will')[0].source);
assert.deepEqual(collectLiveEffectOccurrences(JSON.parse(JSON.stringify(affected)),'foe'),observed);
assert.equal(collectLiveEffectOccurrences([affected[1]],'foe').issues[0].code,'invalid-live-effect-inventory');
const expired=affected.map(a=>tickLiveCompiledEffects(a,['hero'],'start'));
assert.equal(collectLiveEffectOccurrences(expired,'foe').occurrences.length,0);
assert.equal(liveCompiledModifiers(expired[1],'will').length,0);
console.log('Automatic context: native worn baseline reconstruction and live effect observation, checkpoint round trip and expiry passed.');

// Exercise the actual native roll consumers with synthetic reviewed, disjoint
// fixture contributions. This proves the adapter/consumer boundary, not
// authorization of published content or a new gameplay registry.
import { resolveRolledEffectSave, getEffectiveAttackBonus } from '../src/lib/combatEngine';
import { rollStrikeCheck } from '../src/lib/rules/integration/strikeCheck';
const fixtureCaster={...foe,id:'fixture-caster',level:2};
const nativeSaveContext=bindCombatRuntimeContext([fixtureCaster,saveActor],{
 action:{actorId:fixtureCaster.id,targetIds:[saveActor.id],actionId:'spell:fixture',source},
 roll:{id:'native-save:1',kind:'save',selector:'will',subjectId:saveActor.id,opposingId:fixtureCaster.id},
 effectTraits:[{id:'fear'}],
});
assert.ok(nativeSaveContext.ok);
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
assert.equal(save.context.facts['action-target:distance'],10);
assert.equal(secondTarget.context.facts['action-target:distance'],15);
