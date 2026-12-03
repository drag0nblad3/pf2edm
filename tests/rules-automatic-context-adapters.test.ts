import assert from 'node:assert/strict';
import type { Combatant, ImportedFeat, WeaponAttack } from '../src/types/pf2e';
import type { RuleSource, RuleRollScope } from '../src/lib/rules/core/contracts';
import { bindCombatRuntimeContext } from '../src/lib/rules/integration/combatRuntimeContext';
import { collectAcquiredFeatSources, collectInheritedClassSources, collectWornRuleSources, collectConfirmedSheetItems } from '../src/lib/rules/integration/actorSourceInventory';
import { evaluateRuntimePredicate, sourceOccurrenceId, projectOwnedModifiers, type RuntimeContext, type OwnedModifier } from '../src/lib/rules/core/runtimeOwnership';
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
assert.equal(evaluateRuntimePredicate({trait:{domain:'effect',id:'fear'}},save),true);
assert.equal(evaluateRuntimePredicate({not:{option:'effect:trait:poison'}},save),undefined);
const attackRoll:RuleRollScope={id:'attack:1',kind:'attack',selector:'attack',subjectId:'hero',opposingId:'foe'};
const attack=bind(attackRoll,'sword');
assert.equal(attack.itemInstanceId,'sword');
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
console.log('Automatic context: native combat snapshots, reviewed acquisitions, class grants, worn state, conditional and toggled roll options passed.');
