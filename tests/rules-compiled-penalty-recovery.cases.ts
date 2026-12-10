import assert from 'node:assert/strict';
import {activateCompiledEffect,advanceCompiledEffects,compiledEffectModifiers,emptyCompiledEffects,type CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {recoverCompiledPenalty} from '../src/lib/rules/effects/compiledPenaltyRecovery';

for(const [type,selector,value,step] of [['untyped','land-speed',-10,5],['status','attack',-3,1]] as const){
 const source={id:'fixture:'+selector,kind:'spell' as const,name:'Penalty fixture',origin:'test'};
 const definition:CompiledEffectDefinition={source,duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:source.id+'/rule:0',kind:'modifier',selectors:[selector],type,value,predicate:{all:[]},requiresEffectTraits:false}]};
 const binding={groupId:'application:'+selector,originId:'enemy',recipientId:'hero',definition,step};
 const activated=activateCompiledEffect(emptyCompiledEffects(),definition,{id:binding.groupId,originId:binding.originId,recipientId:binding.recipientId,clock:{kind:'combat',encounterId:'fixture',turnOwnerId:'enemy',phase:'during-turn',turnCapOnly:true}});
 const penalty=(s:typeof activated)=>compiledEffectModifiers(s,'hero',selector).reduce((n,m)=>n+(m.applicable===false?0:m.value),0);
 assert.equal(penalty(activated),value);
 assert.throws(()=>recoverCompiledPenalty(activated,{...binding,recipientId:'other'}));
 assert.throws(()=>recoverCompiledPenalty(activated,{...binding,step:step+1}));
 let state=activated;
 for(let expected=value+step;expected<=0;expected+=step){
  state=recoverCompiledPenalty(JSON.parse(JSON.stringify(state)),binding);
  assert.equal(penalty(state),expected);
  if(expected!==0)assert.deepEqual(state.groups,activated.groups);
 }
 assert.equal(state.groups.length,0);
 assert.equal(state.modifiers.length,0);
 assert.throws(()=>recoverCompiledPenalty(state,binding));
 assert.equal(penalty(activated),value);
 let expired=activated;
 for(let i=0;i<12;i++)expired=advanceCompiledEffects(expired,{kind:'turn',actorId:'enemy',boundary:'start'}).state;
 assert.equal(penalty(expired),0);
 assert.throws(()=>recoverCompiledPenalty(expired,binding));
}
console.log('Compiled penalty recovery: exact ownership, incremental projection and existing group cleanup.');

// Pinned Monster Core linked effect: Qomp2EujVCbzJb4X, -5 ft per badge.
// This is the live effect and movement projection, not yet its save or Interact action.
import {hero,enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {applyLiveCompiledEffect,validateLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
const filthSource={id:'bestiary-effects:Qomp2EujVCbzJb4X',kind:'creature' as const,name:'Effect: Filth Wave',origin:'pathfinder-monster-core:9InGpxq5xbbHaL9f/item:mdqK7RuSjtezVyS8'};
const filthDefinition:CompiledEffectDefinition={source:filthSource,duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},members:[{id:filthSource.id+'/rule:0',kind:'modifier',selectors:['all-speeds'],type:'untyped',value:-10,predicate:{all:[]},requiresEffectTraits:false}]};
const filthBinding={groupId:'filth',originId:enemy.id,recipientId:hero.id,definition:filthDefinition,step:5};
const filthActors=applyLiveCompiledEffect([hero,enemy],filthDefinition,{id:filthBinding.groupId,originId:enemy.id,recipientId:hero.id,encounterId:'filth-fixture',turnOwnerId:enemy.id});
const filthy=filthActors[0];
assert.equal(validateLiveCompiledEffects(filthy.compiledEffects!,hero.id,new Set([hero.id,enemy.id])),undefined);
assert.equal(movementAllowanceFt(filthy,filthActors,'stride'),hero.speedFt-10);
assert.equal(movementAllowanceFt(filthy,filthActors,'fly',30),20);
const partiallyClean={...filthy,compiledEffects:recoverCompiledPenalty(filthy.compiledEffects!,filthBinding)};
assert.equal(validateLiveCompiledEffects(partiallyClean.compiledEffects,hero.id,new Set([hero.id,enemy.id])),undefined);
assert.equal(movementAllowanceFt(partiallyClean,[partiallyClean,enemy],'stride'),hero.speedFt-5);
assert.equal(movementAllowanceFt(partiallyClean,[partiallyClean,enemy],'fly',30),25);
const cleaned={...partiallyClean,compiledEffects:recoverCompiledPenalty(partiallyClean.compiledEffects,filthBinding)};
assert.equal(movementAllowanceFt(cleaned,[cleaned,enemy],'stride'),hero.speedFt);
assert.equal(movementAllowanceFt(cleaned,[cleaned,enemy],'fly',30),30);

// Actual published action source -> existing native save transaction.
import {geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {bindPublishedPenaltySave,FILTH_WAVE_ACTION} from '../src/lib/rules/integration/publishedPenaltySave';
import {executeReviewedSaveAbility,reviewedSaveAbilityRequest,previewReviewedSaveAbility} from '../src/lib/rules/integration/reviewedSaveAbility';
const oozePlacement=instantiateCreature({compendiumId:'pathfinder-monster-core:9InGpxq5xbbHaL9f',id:'ooze',spawnX:1,spawnY:1});
const oozeEncounter={...geometry.encounter,id:'ooze-save',enemies:[oozePlacement],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const ooze={...initializeCombatants([],oozeEncounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
const oozeRecipient={...hero,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:false};
const oozeGeometry={...geometry.strike,encounter:oozeEncounter,turnOwnerId:ooze.id};
const boundFilth=bindPublishedPenaltySave(ooze,FILTH_WAVE_ACTION,oozeGeometry);
assert.ok(boundFilth);
assert.deepEqual(boundFilth.timedPenalty?.definition,filthDefinition);
for(const [rng,damaged,prone] of [[.5,true,false],[.05,true,true],[.99,false,false]] as const){
 const initial=initialCombatantSnapshot([ooze,oozeRecipient]);
 const req=reviewedSaveAbilityRequest('filth-save:'+rng,ooze.id,FILTH_WAVE_ACTION,{kind:'area'});
 const result=executeReviewedSaveAbility(initial,boundFilth,req,0,oozeGeometry,{next:()=>rng});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const [origin,target]=result.snapshot.state;
 assert.equal(origin.actionsRemaining,2);
 assert.equal(origin.abilityResources?.entries[0].readyRound,oozeGeometry.round+10);
 assert.equal(target.currentHp<100,damaged);
 assert.equal(target.conditions.some(c=>c.name==='Prone'),prone);
 assert.equal(movementAllowanceFt(target,result.snapshot.state,'stride'),damaged?15:25);
 if(damaged)assert.ok(target.compiledEffects?.groups.length===1);
 assert.equal(previewReviewedSaveAbility(result.snapshot,boundFilth,{...req,id:'premature'},oozeGeometry).allowed,false);
}
