import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {buildEffectReport} from '../scripts/foundry-effect-compiler.mjs';
import {emptyCompiledEffects,activateCompiledEffect,advanceCompiledEffects,removeCompiledEffect,recoverCompiledCondition,resolveCompiledEffectModifier,validateCompiledEffect,type CompiledEffectDefinition,type EffectActivation} from '../src/lib/rules/effects/compiledEffects';
import {conditionValue} from '../src/lib/rules/effects/conditions';
const report=buildEffectReport(loadArchive(fileURLToPath(new URL('../data/pf2e-source/',import.meta.url))));
const activation:EffectActivation={id:'cast:1',originId:'caster',recipientId:'target',clock:{kind:'combat',encounterId:'encounter',turnOwnerId:'caster',phase:'during-turn'}};
let validated=0;
for(const entry of report.effects){
 if(!entry.draft)continue;
 const def=entry.draft as CompiledEffectDefinition;
 assert.equal(validateCompiledEffect(def),undefined,entry.id);
 const state=activateCompiledEffect(emptyCompiledEffects(),def,activation);
 assert.equal(state.groups.length,1);
 assert.equal(state.groups[0].members.length,def.members.length);
 assert.equal(state.modifiers.length+state.conditions.length,def.members.length);
 assert.throws(()=>activateCompiledEffect(state,def,{...activation,id:'duplicate'}));
 assert.deepEqual(removeCompiledEffect(state,activation.id,'other').state,state);
 assert.deepEqual(removeCompiledEffect(state,activation.id,'caster').state,emptyCompiledEffects());
 validated++;
}
assert.ok(validated>0);
const flames=report.effects.find(e=>e.id==='spell-effects:06zdFoxzuTpPPGyJ')!.draft as CompiledEffectDefinition;
const initial=activateCompiledEffect(emptyCompiledEffects(),flames,activation);
assert.equal(resolveCompiledEffectModifier(initial,'target','fortitude').total,1);
assert.equal(resolveCompiledEffectModifier(initial,'caster','fortitude').total,0);
assert.equal(resolveCompiledEffectModifier(initial,'target','reflex').total,0);
assert.equal(resolveCompiledEffectModifier(initial,'target','fortitude',[{source:'other',type:'status',value:2}]).total,2);
assert.equal(resolveCompiledEffectModifier(initial,'target','fortitude',[{source:'other',type:'status',value:-2}]).total,-1);
assert.throws(()=>activateCompiledEffect(emptyCompiledEffects(),flames,{...activation,clock:{...activation.clock,turnOwnerId:'other'} as EffectActivation['clock']}));
let state=initial;
for(let i=0;i<9;i++)state=advanceCompiledEffects(state,{kind:'turn',actorId:'caster',boundary:'start'}).state;
assert.equal(resolveCompiledEffectModifier(state,'target','fortitude').total,1);
assert.deepEqual(advanceCompiledEffects(state,{kind:'turn',actorId:'target',boundary:'start'}).state,state);
assert.deepEqual(advanceCompiledEffects(state,{kind:'turn',actorId:'caster',boundary:'start'}).state,emptyCompiledEffects());
const elapsed=activateCompiledEffect(emptyCompiledEffects(),flames,{...activation,clock:{kind:'elapsed',nowSeconds:100}});
assert.equal(advanceCompiledEffects(elapsed,{kind:'time',nowSeconds:159}).state.groups.length,1);
assert.deepEqual(advanceCompiledEffects(elapsed,{kind:'time',nowSeconds:160}).state,emptyCompiledEffects());
const clocked=activateCompiledEffect(emptyCompiledEffects(),flames,{...activation,clock:{kind:'combat',encounterId:'encounter',turnOwnerId:'caster',phase:'during-turn',nowSeconds:100}});
const afterTurn=advanceCompiledEffects(clocked,{kind:'turn',actorId:'caster',boundary:'start'}).state;
const between=advanceCompiledEffects(afterTurn,{kind:'encounter-end',encounterId:'encounter',nowSeconds:130}).state;
assert.deepEqual(between.groups[0].duration,{kind:'elapsed',expiresAtSeconds:160});
assert.equal(between.groups[0].id,clocked.groups[0].id);
assert.deepEqual(between.modifiers,clocked.modifiers);
assert.equal(resolveCompiledEffectModifier(between,'target','fortitude',[],undefined,{nowSeconds:159}).total,1);
assert.equal(resolveCompiledEffectModifier(between,'target','fortitude',[],undefined,{nowSeconds:160}).total,0);
assert.deepEqual(advanceCompiledEffects(between,{kind:'time',nowSeconds:160}).state,emptyCompiledEffects());
const mixed:CompiledEffectDefinition={...flames,source:{...flames.source,id:'spell-effects:fixture'},members:[
 {kind:'modifier',id:'spell-effects:fixture/rule:0',selectors:['will'],type:'status',value:2,predicate:{all:[{option:'effect:trait:fear'}]},requiresEffectTraits:true},
 {kind:'condition',id:'spell-effects:fixture/rule:1',name:'dazzled',conditionSourceId:'conditions:fixture',reference:'fixture',match:'exact-source'}
]};
const mixedState=activateCompiledEffect(initial,mixed,{...activation,id:'mixed'});
assert.equal(resolveCompiledEffectModifier(mixedState,'target','will').total,0);
assert.equal(resolveCompiledEffectModifier(mixedState,'target','will',[],['fear']).total,2);
assert.equal(resolveCompiledEffectModifier(mixedState,'target','will',[],['fire']).total,0);
assert.equal(conditionValue(mixedState.conditions.map(c=>c.condition),'dazzled'),1);
const recovered=recoverCompiledCondition(mixedState,'target',mixedState.conditions[0].condition.id);
assert.equal(recovered.conditions.length,0);
assert.equal(recovered.groups.find(g=>g.id==='mixed')?.members.length,1);
assert.equal(resolveCompiledEffectModifier(recovered,'target','will',[],['fear']).total,2);
assert.equal(removeCompiledEffect(recovered,'mixed','caster').state.modifiers.length,1);
console.log('Foundry compiled effects: '+validated+' complete generated effect drafts applied, validated and removed; source-scoped modifiers and exact clocks passed.');

let rankCount=0;
for(const entry of report.effects){
 for(const row of entry.rankDrafts??[]){
  const definition=row.definition as CompiledEffectDefinition;
  assert.equal(validateCompiledEffect(definition),undefined,entry.id+' rank '+row.rank);
  const state=activateCompiledEffect(emptyCompiledEffects(),definition,activation);
  assert.equal(state.groups[0].members.length,definition.members.length);
  assert.deepEqual(removeCompiledEffect(state,activation.id,'caster').state,emptyCompiledEffects());
  rankCount++;
 }
}
assert.ok(rankCount>0);
console.log('Foundry ranked effect runtime materialization: '+rankCount+' literal rank definitions validated.');

import {collectPortableCompiledEffects,restorePortableCompiledEffects,portableCompiledIssue,transferPortableCompiledInventory,companionEffectKey,mergeEncounterPortableInventory} from '../src/lib/rules/integration/portableCompiledEffects';
import {hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const party=[{id:'a'},{id:'b'}],origin={...hero,id:'comb-pc-a',sourceCharacterId:'a',side:'pc' as const,masterCombatantId:undefined},target={...hero,id:'comb-pc-b',sourceCharacterId:'b',side:'pc' as const,masterCombatantId:undefined};
 const def:CompiledEffectDefinition={source:{id:'spell:portable-fixture',name:'Portable fixture',kind:'spell',origin:'test'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:'spell:portable-fixture/rule:0',kind:'modifier',selectors:['fortitude'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const state=activateCompiledEffect(emptyCompiledEffects(),def,{id:'portable',originId:origin.id,recipientId:target.id,clock:{kind:'combat',encounterId:'first',turnOwnerId:origin.id,phase:'during-turn',nowSeconds:100}});
 const exported=collectPortableCompiledEffects(party,[origin,{...target,compiledEffects:state}],'first',118);
 const saved=JSON.parse(JSON.stringify(exported));
 assert.equal(portableCompiledIssue(saved,party),undefined);
 assert.deepEqual(saved.b.state.groups[0].duration,{kind:'elapsed',expiresAtSeconds:160});
 const restored=restorePortableCompiledEffects(saved,party,'b',136)!;
 assert.equal(restored.groups[0].id,'portable');
 assert.deepEqual(restored.groups[0].duration,{kind:'elapsed',expiresAtSeconds:160});
 assert.equal(resolveCompiledEffectModifier(restored,target.id,'fortitude',[],undefined,{nowSeconds:136}).total,1);
 assert.equal(resolveCompiledEffectModifier(restored,target.id,'fortitude',[],undefined,{nowSeconds:160}).total,0);
 assert.equal(restorePortableCompiledEffects(saved,party,'b',160),undefined);
 assert.equal(restorePortableCompiledEffects(saved,party,'b',117),undefined);
 assert.equal(restorePortableCompiledEffects(saved,party,'b',undefined),undefined);
 assert.equal(portableCompiledIssue(saved,[{id:'b'}]),undefined);
 const transferred=transferPortableCompiledInventory(saved,party,[{id:'b'}],136);
 assert.equal(transferred.b.state.groups[0].ownerId,origin.id);
 assert.deepEqual(restorePortableCompiledEffects(transferred,[{id:'b'}],'b',136)?.groups[0].duration,{kind:'elapsed',expiresAtSeconds:160});
 assert.deepEqual(collectPortableCompiledEffects(party,[origin,{...target,compiledEffects:state}],'first',160),{});
}

import {projectPortableExplorationEffects,explorationCompiledModifiers} from '../src/lib/rules/integration/portableCompiledEffects';
{
 const party=[{id:'a'},{id:'b'}];
 const def:CompiledEffectDefinition={source:{id:'spell:portable-check',name:'Portable check',kind:'spell',origin:'test'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:'spell:portable-check/rule:0',kind:'modifier',selectors:['perception','athletics','thievery'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false}]};
 const state=activateCompiledEffect(emptyCompiledEffects(),def,{id:'portable-check',originId:'comb-pc-a',recipientId:'comb-pc-b',clock:{kind:'elapsed',nowSeconds:100}});
 const inventory={b:{settledAtSeconds:118,state}};
 const at=(now:number|undefined)=>({id:'b',explorationCompiledEffects:projectPortableExplorationEffects(inventory,party,now).b});
 for(const selector of ['perception','athletics','thievery']){
  assert.equal(explorationCompiledModifiers(at(159),selector)[0]?.value,2);
  assert.deepEqual(explorationCompiledModifiers(at(160),selector),[]);
  assert.deepEqual(explorationCompiledModifiers(at(undefined),selector),[]);
  assert.deepEqual(explorationCompiledModifiers(at(117),selector),[]);
 }
 assert.deepEqual(explorationCompiledModifiers({...at(159),id:'a'},'perception'),[]);
}

import {validateLiveCompiledEffects as validateCarriedLive} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const party=[{id:'b'}],recipient='comb-pc-b',enemy='combatant-enemy-previous-fight';
 const target={...hero,id:recipient,sourceCharacterId:'b',side:'pc' as const,masterCombatantId:undefined};
 const origin={...hero,id:enemy,side:'enemy' as const,defeated:true,masterCombatantId:undefined};
 const source={id:'spell-effects:enemy-carried-fixture',name:'Finite penalty',kind:'spell' as const,origin:'test'};
 const def:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:source.id+'/rule:0',kind:'modifier',selectors:['fortitude'],type:'status',value:-2,predicate:{all:[]},requiresEffectTraits:false}]};
 const applied=activateCompiledEffect(emptyCompiledEffects(),def,{id:'hostile-effect',originId:enemy,recipientId:recipient,clock:{kind:'combat',encounterId:'old',turnOwnerId:enemy,phase:'during-turn',nowSeconds:100}});
 const exported=collectPortableCompiledEffects(party,[origin,{...target,compiledEffects:applied}],'old',118);
 assert.deepEqual(collectPortableCompiledEffects(party,[{...target,compiledEffects:applied}],'old',118),exported);
 assert.equal(exported.b.state.groups[0].ownerId,enemy);
 const restored=restorePortableCompiledEffects(JSON.parse(JSON.stringify(exported)),party,'b',136)!;
 assert.equal(validateCarriedLive(restored,recipient,new Set([recipient])),undefined);
 assert.equal(resolveCompiledEffectModifier(restored,recipient,'fortitude',[],undefined,{nowSeconds:136}).total,-2);
 assert.equal(resolveCompiledEffectModifier(restored,recipient,'fortitude',[],undefined,{nowSeconds:160}).total,0);
 const afterTurn=advanceCompiledEffects(restored,{kind:'turn',actorId:enemy,boundary:'start'}).state;
 assert.deepEqual(afterTurn.groups,restored.groups);
 assert.equal(advanceCompiledEffects(afterTurn,{kind:'time',nowSeconds:160}).state.groups.length,0);
 const oldTurnOnly=activateCompiledEffect(emptyCompiledEffects(),{...def,duration:{kind:'next-turn-boundary',subject:'origin',boundary:'end'}},{id:'turn-bound',originId:enemy,recipientId:recipient,clock:{kind:'combat',encounterId:'old',turnOwnerId:enemy,phase:'during-turn',nowSeconds:100}});
 assert.deepEqual(collectPortableCompiledEffects(party,[origin,{...target,compiledEffects:oldTurnOnly}],'old',118),{});
 assert.ok(validateCarriedLive(oldTurnOnly,recipient,new Set([recipient])));
}

{
 const party=[{id:'a',companions:[{id:'animal',kind:'animal_companion' as const}]}],recipient='comb-comp-animal',key=companionEffectKey('animal'),origin='comb-pc-a';
 const target={...hero,id:recipient,side:'pc' as const,masterCombatantId:origin,companionKind:'animal_companion' as const};
 const def:CompiledEffectDefinition={source:{id:'spell-effects:companion-fixture',name:'Companion defense',kind:'spell',origin:'test'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:'spell-effects:companion-fixture/rule:0',kind:'modifier',selectors:['ac'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const state=activateCompiledEffect(emptyCompiledEffects(),def,{id:'companion-carried',originId:'previous-enemy',recipientId:recipient,clock:{kind:'elapsed',nowSeconds:100}});
 const exported=collectPortableCompiledEffects(party,[{...target,compiledEffects:state}],'first',118);
 assert.equal(exported[key].state.groups[0].ownerId,'previous-enemy');
 assert.equal(portableCompiledIssue(exported,party),undefined);
 assert.ok(portableCompiledIssue(exported,[{id:'a'}]));
 assert.equal(resolveCompiledEffectModifier(restorePortableCompiledEffects(exported,party,key,136)!,recipient,'ac',[],undefined,{nowSeconds:136}).total,1);
 const stable=[{...party[0],companions:[{...party[0].companions[0],stabled:true}]}];
 assert.equal(mergeEncounterPortableInventory(exported,{},stable,136)[key].state.groups[0].id,'companion-carried');
 assert.deepEqual(mergeEncounterPortableInventory(exported,{},stable,160),{});
 assert.deepEqual(mergeEncounterPortableInventory(exported,{},party,136),{});
 assert.throws(()=>collectPortableCompiledEffects(party,[{...target,masterCombatantId:'wrong-owner',compiledEffects:state}],'first',118),/recipient actor/);
}

import {BLUR_SOURCE,TARGETING_CONCEALMENT_DC,SEE_UNSEEN_SOURCE,INVISIBILITY_SIGHT,SILENCE_SOURCE,SOUND_SUPPRESSION,hasCompiledTargetingConcealment,compiledSeeUnseen,compiledSoundSuppressed} from '../src/lib/rules/effects/compiledEffects';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
{
 const apply=(id:string,suffix:string,selector:string,value:number)=>{
  const def:CompiledEffectDefinition={source:{id,name:'Timed property fixture',kind:'spell',origin:'test'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:id+'/rule:'+suffix,kind:'modifier',selectors:[selector],type:'untyped',value,predicate:{all:[]},requiresEffectTraits:false}]};
  return activateCompiledEffect(emptyCompiledEffects(),def,{id:'carried:'+id,originId:'departed-caster',recipientId:hero.id,clock:{kind:'elapsed',nowSeconds:100}});
 };
 const blur=apply(BLUR_SOURCE,'targeting-concealment',TARGETING_CONCEALMENT_DC,5);
 const sight={...hero,compiledEffects:apply(SEE_UNSEEN_SOURCE,'invisibility-sight',INVISIBILITY_SIGHT,1)};
 const silence={...hero,compiledEffects:apply(SILENCE_SOURCE,'sound-suppression',SOUND_SUPPRESSION,1)};
 for(const nowSeconds of [159,160,undefined]){
  const active=nowSeconds===159;
  assert.equal(hasCompiledTargetingConcealment(blur,hero.id,{nowSeconds}),active);
  assert.equal(compiledSeeUnseen(sight,{nowSeconds}),active);
  assert.equal(compiledSoundSuppressed(silence,{nowSeconds}),active);
  assert.equal(combatActionRestrictions(silence,{id:'test:auditory',traits:['auditory']},nowSeconds).some(r=>r.condition==='silence'),active);
  assert.equal(combatActionRestrictions(silence,{id:'test:silent',traits:['visual']},nowSeconds).some(r=>r.condition==='silence'),false);
 }
}
