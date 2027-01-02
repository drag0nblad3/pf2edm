import assert from 'node:assert/strict';
import {type ConditionEffect,conditionModifiers,effectiveConditions,conditionRestrictions} from '../src/lib/rules/effects/conditions';
import {actionDisruption,targetingRequirement,sensoryConsequences,resolveConfusionRecovery,breakFascination} from '../src/lib/rules/effects/conditionChecks';
import {compulsionRestrictions,confusedExcludedOriginIds,confusedTarget} from '../src/lib/rules/effects/compulsion';
import {recoverResourcePools} from '../src/lib/rules/resolution/resources';
import {finishRest,clearWounded} from '../src/lib/rules/effects/vitality';
const e=(name:string,value?:number):ConditionEffect=>({id:name,name,sourceId:'source',duration:{kind:'until-removed'},value});
const effects=[e('grabbed'),e('deafened'),e('stupefied',2)];
assert.equal(actionDisruption(effects,{id:'cast',traits:['manipulate','auditory'],castsSpell:true})?.dc,7);
assert.equal(actionDisruption([e('restrained'),e('grabbed')],{id:'cast',traits:['manipulate']}) ,null);
assert.equal(targetingRequirement({detection:'hidden',concealed:true,area:false}).check?.dc,11);
assert.equal(targetingRequirement({detection:'undetected',concealed:false,area:false}).allowed,false);
assert.equal(targetingRequirement({detection:'undetected',concealed:false,area:false,guessedSpace:true}).check?.secret,true);
assert.equal(targetingRequirement({detection:'hidden',concealed:true,area:true}).check,null);
assert.equal(sensoryConsequences([e('dazzled')],{visionOnlyPrecise:false}).concealAll,false);
assert.equal(sensoryConsequences([e('deafened')],{visionOnlyPrecise:true,requiresHearing:true}).automaticCriticalFailure,true);
assert.equal(conditionModifiers([e('deafened')],{kind:'check',selector:'perception',initiative:true})[0].type,'status');
assert.equal(conditionModifiers([e('fascinated')],{kind:'check',selector:'skill'}).length,1);
assert.equal(conditionRestrictions([e('fascinated')],{id:'seek',traits:['concentrate'],relatedToFascination:false}).length,1);
assert.equal(effectiveConditions([e('dying',1)]).has('unconscious'),true);
assert.equal(effectiveConditions([e('confused')]).has('off-guard'),true);
assert.equal(resolveConfusionRecovery([e('confused')],true,10).effects.length,1);
assert.equal(resolveConfusionRecovery([e('confused')],true,11).effects.length,0);
assert.equal(breakFascination([e('fascinated')],true).length,0);
assert.equal(compulsionRestrictions([e('fleeing')],{id:'open-door',facilitatesEscape:true}).length,0);
assert.equal(compulsionRestrictions([e('confused')],{id:'react',reaction:true}).length,1);
assert.equal(confusedTarget(['a','b'],'self',()=>0.9).targetId,'b');
assert.equal(confusedTarget(['caster','b'],'self',()=>0,confusedExcludedOriginIds([{name:'Confused',sourceId:'caster',sparesOrigin:true}])).targetId,'b');
assert.equal(confusedTarget(['caster'],'self',()=>0,confusedExcludedOriginIds([{name:'Confused',sourceId:'caster',sparesOrigin:true}])).automaticHit,true);
assert.equal(confusedTarget([],'self',()=>0).automaticHit,true);
const restored=recoverResourcePools({focus:{current:0,maximum:3},daily:{current:0,maximum:2}},[{id:'focus',amount:1}]);
assert.ok(restored.ok);
if(restored.ok){assert.equal(restored.pools.focus.current,1);assert.equal(restored.pools.daily.current,0);}
assert.equal(recoverResourcePools({focus:{current:0,maximum:3}},[{id:'missing',amount:1}]).ok,false);
const hp={hp:10,maxHp:10,temporaryHp:0,dying:0,wounded:2,doomed:1,drained:1,dead:false};
assert.equal(clearWounded(hp,{kind:'rest',minutes:9}).wounded,2);
assert.equal(clearWounded(hp,{kind:'rest',minutes:10}).wounded,0);
assert.equal(finishRest(hp,3).maxHp,13);
assert.equal(finishRest(hp,3).doomed,0);
console.log('Agent D condition checks fixtures passed');

assert.equal(actionDisruption(effects,{id:'cast',traits:[' Manipulate ','AUDITORY'],castsSpell:true})?.dc,7);
assert.equal(actionDisruption([e('grabbed')],{id:'interact',traits:[' Manipulate ']})?.dc,5);

const improvedRest=finishRest({...hp,drained:3,doomed:3},3,4,2);
assert.equal(improvedRest.drained,1);
assert.equal(improvedRest.doomed,1);
assert.equal(improvedRest.maxHp,16);

import {combatReactionEligible,spendCombatReaction} from '../src/lib/rules/integration/combatReactionDebit';
import type {Combatant} from '../src/types/pf2e';
const reactor:Pick<Combatant,'reactionAvailable'|'defeated'|'conditions'>={reactionAvailable:true,defeated:false,conditions:[]};
const strikeReaction={id:'basic:strike',traits:['attack']};
assert.equal(combatReactionEligible(reactor,strikeReaction),true);
assert.equal(spendCombatReaction(reactor,strikeReaction).reactionAvailable,false);
assert.equal(reactor.reactionAvailable,true);
assert.throws(()=>spendCombatReaction({...reactor,reactionAvailable:false}));
for(const name of ['Confused','Stunned','Unconscious','Paralyzed','Petrified'] as const){
 const blocked={...reactor,conditions:[{name}]};
 assert.equal(combatReactionEligible(blocked,strikeReaction),false,name);
 assert.equal(combatReactionEligible(blocked,strikeReaction,true),false,name);
}
assert.equal(combatReactionEligible({...reactor,conditions:[{name:'Restrained'}]},strikeReaction),false);
assert.equal(combatReactionEligible({...reactor,conditions:[{name:'Grabbed'}]},strikeReaction),true);
assert.equal(combatReactionEligible({...reactor,reactionAvailable:false},strikeReaction,true),true);

import {combatActionRestrictions,tacticalSkillAction} from '../src/lib/rules/integration/combatConditionProjection';
import {spellCastingIssue} from '../src/lib/rules/integration/spellDisruption';
const restrainedActor={...reactor,conditions:[{name:'Restrained' as const}]};
for(const kind of ['demoralize','feint','escape','take_cover'] as const)assert.equal(combatActionRestrictions(restrainedActor,tacticalSkillAction(kind)).length,0,kind);
for(const kind of ['trip','shove','grapple','disarm','reposition','regrip'] as const)assert.ok(combatActionRestrictions(restrainedActor,tacticalSkillAction(kind)).length,kind);
assert.ok(combatActionRestrictions({...reactor,conditions:[{name:'Stunned'}]},tacticalSkillAction('demoralize')).length);
const testCast={id:'test-cast',traits:[' Concentrate '],isSpellAttack:false};
const ragingActor={...reactor,conditions:[{name:'Raging' as const}]};
assert.equal(spellCastingIssue(ragingActor,testCast),'Concentrate prohibited while raging');
assert.equal(spellCastingIssue({...ragingActor,conditions:[...ragingActor.conditions,{name:'Moment of Clarity'}]},testCast),undefined);
assert.equal(spellCastingIssue(restrainedActor,{...testCast,traits:[' Manipulate ']}),'Casting action restricted');
assert.equal(spellCastingIssue({...reactor,finisherUsed:true},{...testCast,isSpellAttack:true}),'Attack prohibited after Finisher');

import {applyIncapacitation,incapacitationEligibility,type IncapacitationContext} from '../src/lib/rules/resolution/checks';
import {applySpellIncapacitation} from '../src/lib/rules/integration/spellChecks';
// Recipient and origin are opposite roll roles, regardless of the statistic.
const incap:IncapacitationContext={traits:[' INCAPACITATION '],source:{kind:'non-spell',generatingLevel:2},targetLevel:3,checkRole:'target-resisting'};
for(const [initial,defender,origin] of [
 ['criticalFailure','failure','criticalFailure'],['failure','success','criticalFailure'],
 ['success','criticalSuccess','failure'],['criticalSuccess','criticalSuccess','success'],
] as const){
 assert.equal(applyIncapacitation(incap,initial).degree,defender);
 assert.equal(applyIncapacitation({...incap,checkRole:'source-incapacitating'},initial).degree,origin);
 assert.equal(applyIncapacitation({...incap,targetLevel:2},initial).degree,initial);
 assert.equal(applySpellIncapacitation({rank:1,traits:['incapacitation']},5,3,'save',initial).degree,defender);
 assert.equal(applySpellIncapacitation({rank:1,traits:['incapacitation']},5,3,'attack',initial).degree,origin);
}
assert.equal(incapacitationEligibility({...incap,traits:undefined}),'unknown');
assert.equal(incapacitationEligibility({...incap,targetLevel:NaN}),'unknown');
assert.equal(incapacitationEligibility({...incap,source:{kind:'spell',effectiveRank:1.5}}),'unknown');
assert.equal(incapacitationEligibility({...incap,traits:['not-incapacitation']}),'unknown');
assert.equal(incapacitationEligibility({...incap,traits:[]}),'not-applicable');
assert.equal(incapacitationEligibility({...incap,traits:['incapacitation','unrecognized-sibling']}),'unknown');
assert.equal(incapacitationEligibility({...incap,checkRole:'unrelated'}),'not-applicable');
assert.equal(incapacitationEligibility({...incap,source:{kind:'non-spell',generatingLevel:-1},targetLevel:0}),'applies');
assert.equal(applySpellIncapacitation({rank:0,isCantrip:true,traits:['incapacitation']},5,6,'save','failure').degree,'failure');
assert.equal(applySpellIncapacitation({rank:0,isCantrip:true,traits:['incapacitation']},5,7,'save','failure').degree,'success');

import {multipleAttackPenalty} from '../src/lib/rules/resolution/checks';
import {computeMAP} from '../src/lib/pf2eRules';
import {resolveSpellAttackModifier} from '../src/lib/rules/integration/spellChecks';
const mapCandidates=[{sourceId:'scoped-map',penalty:-2}];
for(const attacks of [0,1,2,3]){
 const expected=attacks===0?0:attacks===1?-2:-4;
 assert.equal(multipleAttackPenalty({previousAttacks:attacks,onOwnTurn:true,agile:false,candidates:mapCandidates}),expected);
 assert.equal(computeMAP(attacks,[],false,mapCandidates),expected);
}
assert.equal(multipleAttackPenalty({previousAttacks:2,onOwnTurn:false,agile:false,candidates:mapCandidates}),0);
assert.equal(multipleAttackPenalty({previousAttacks:2,onOwnTurn:true,agile:true,flurry:'masterful',candidates:mapCandidates}),-2);
assert.equal(computeMAP(2,['agile'],false,[{sourceId:'worse',penalty:-6}]),-8);
assert.throws(()=>multipleAttackPenalty({previousAttacks:1,onOwnTurn:true,agile:false,candidates:[{sourceId:'bad',penalty:1}]}));
assert.throws(()=>multipleAttackPenalty({previousAttacks:1,onOwnTurn:true,agile:false,candidates:[...mapCandidates,...mapCandidates]}));
const mapCaster={id:'map-caster',level:2,attacksThisTurn:2,conditions:[],side:'pc'} as unknown as Combatant;
assert.equal(resolveSpellAttackModifier(mapCaster,10,{onOwnTurn:true,mapCandidates}).mapPenalty,-4);
assert.equal(resolveSpellAttackModifier(mapCaster,10,{onOwnTurn:true}).mapPenalty,-10);
assert.equal(resolveSpellAttackModifier(mapCaster,10,{onOwnTurn:false,mapCandidates}).mapPenalty,0);

import {resolveSpellAttackRoll,resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
const scopedCaster={...mapCaster,attacksThisTurn:0,feats:[],weapons:[],skills:{},saves:{fortitude:10,reflex:10,will:10}};
const scopedTarget={...scopedCaster,id:'scoped-target',side:'enemy' as const,level:3};
const scopedSpell={rank:1,traits:['incapacitation']};
const scopedAdjustments={
 modifierAdjustments:[{id:'fixture:adjust',priority:0,target:{source:'fixture:bonus'},mode:'override' as const,value:3}],
 degreeAdjustments:[{source:'fixture:degree',from:'failure' as const,shift:1 as const}],
};
const scopedBonus=[{source:'fixture:bonus',type:'status' as const,value:1}];
const attackResult=resolveSpellAttackRoll(scopedCaster,scopedTarget,scopedSpell,10,5,20,{onOwnTurn:true,extra:scopedBonus,...scopedAdjustments});
assert.equal(attackResult.rollTotal,18);
assert.equal(attackResult.rawDegree,'failure');
assert.equal(attackResult.preIncapacitationDegree,'success');
assert.equal(attackResult.degree,'failure');
assert.equal(attackResult.scopedDegreeAdjustmentTrace.length,1);
const saveResult=resolveSpellSave(scopedCaster,scopedTarget,scopedSpell,'fortitude',5,20,scopedBonus,scopedAdjustments);
assert.equal(saveResult.rollTotal,18);
assert.equal(saveResult.rawDegree,'failure');
assert.equal(saveResult.preIncapacitationDegree,'success');
assert.equal(saveResult.degree,'criticalSuccess');
assert.equal(resolveSpellSave(scopedCaster,scopedTarget,scopedSpell,'fortitude',5,20,scopedBonus).degree,'success');
assert.equal(scopedBonus[0].value,1);

import {rollSpellSave,rollSpellAttack} from '../src/lib/rules/integration/spellChecks';
const ordinarySpell={rank:1,traits:[]};
let fortuneDice=[3,15];
const fortunateSave=rollSpellSave(scopedCaster,scopedTarget,ordinarySpell,'fortitude',20,()=>fortuneDice.shift()!,{fortune:'fixture:fortune'});
assert.equal(fortunateSave.natural,15);
assert.equal(fortunateSave.degree,'success');
assert.equal(fortuneDice.length,0);
let cancelledSaveDraws=0;
const cancelledSave=rollSpellSave(scopedCaster,scopedTarget,ordinarySpell,'fortitude',20,()=>{cancelledSaveDraws++;return 5},{fortune:'fixture:fortune',misfortune:'fixture:misfortune'});
assert.equal(cancelledSave.d20.fortuneCancelled,true);
assert.equal(cancelledSaveDraws,1);
assert.equal(cancelledSave.degree,'failure');
const substitutedSave=rollSpellSave(scopedCaster,scopedTarget,scopedSpell,'fortitude',20,()=>{throw Error('unexpected RNG')},{substitution:{source:'fixture:fixed',value:1,effectType:'misfortune'}});
assert.equal(substitutedSave.rawDegree,'criticalFailure');
assert.equal(substitutedSave.degree,'failure');
const nextSave=rollSpellSave(scopedCaster,{...scopedTarget,id:'second-target'},ordinarySpell,'fortitude',20,()=>10);
assert.equal(nextSave.natural,10);
assert.equal(nextSave.degree,'success');
let spellAttackDice=[20,5];
const unfortunateAttack=rollSpellAttack(scopedCaster,scopedTarget,ordinarySpell,10,20,{onOwnTurn:true},()=>spellAttackDice.shift()!,{misfortune:'fixture:misfortune'});
assert.equal(unfortunateAttack.degree,'failure');
assert.equal(unfortunateAttack.natural,5);
assert.equal(spellAttackDice.length,0);

import type {RuleContext} from '../src/lib/rules/core/contracts';
import type {EphemeralModifierOccurrence} from '../src/lib/rules/integration/ephemeralModifiers';
const eSpellSource={id:'fixture:spell',name:'Fixture',kind:'spell' as const};
const eSaveContext:RuleContext={actorId:scopedCaster.id,targetIds:[scopedTarget.id],source:eSpellSource,actionId:eSpellSource.id,traits:{},facts:{},options:[],instance:{id:'cast-1',rootId:'cast-1',actionId:eSpellSource.id,actorId:scopedCaster.id,mode:'ordinary'},roll:{id:'save-1',kind:'save',selector:'fortitude',subjectId:scopedTarget.id,opposingId:scopedCaster.id}};
const eSaveRow:EphemeralModifierOccurrence={id:'ephemeral-save',rootId:'cast-1',instanceId:'cast-1',rollId:'save-1',originId:scopedCaster.id,targetId:scopedTarget.id,recipient:'target',modifier:{id:'penalty',source:eSpellSource,selector:'fortitude',type:'status',value:-2}};
const ephemeralSaveResult=resolveSpellSave(scopedCaster,scopedTarget,ordinarySpell,'fortitude',10,20,[],{ephemeral:{context:eSaveContext,occurrences:[eSaveRow]}});
assert.equal(ephemeralSaveResult.rollTotal,18);
assert.equal(ephemeralSaveResult.degree,'failure');
assert.deepEqual(ephemeralSaveResult.ephemeralModifierIds,['ephemeral-save']);
assert.equal(resolveSpellSave(scopedCaster,scopedTarget,ordinarySpell,'fortitude',10,20).degree,'success');
assert.throws(()=>resolveSpellSave(scopedCaster,{...scopedTarget,id:'other'},ordinarySpell,'fortitude',10,20,[],{ephemeral:{context:eSaveContext,occurrences:[eSaveRow]}}));
const eAttackContext:RuleContext={...eSaveContext,roll:{id:'attack-1',kind:'attack',selector:'attack',subjectId:scopedCaster.id,opposingId:scopedTarget.id}};
const eAttackRow:EphemeralModifierOccurrence={...eSaveRow,id:'ephemeral-attack',rollId:'attack-1',recipient:'origin',modifier:{...eSaveRow.modifier,selector:'attack',value:2}};
const ephemeralAttackResult=resolveSpellAttackRoll(scopedCaster,scopedTarget,ordinarySpell,10,8,20,{onOwnTurn:true,ephemeral:{context:eAttackContext,occurrences:[eAttackRow,eSaveRow]}});
assert.equal(ephemeralAttackResult.degree,'success');
assert.deepEqual(ephemeralAttackResult.ephemeralModifierIds,['ephemeral-attack']);

import './rules-restricted-reaction.cases';


/** The native port must retain the verified spell's conditional save data.
 * It must not replace the reviewed effect with only rank and traits. */
import {nativePrimitiveSave} from '../src/lib/rules/integration/nativePrimitiveSave';
import type {EffectInvocation} from '../src/lib/rules/core/effectRegistry';
import type {ActionDefinition} from '../src/lib/rules/core/contracts';
import {spellSaveInflictsDamage} from '../src/lib/rules/integration/spellChecks';
const nativeSaveEffect={id:'fixture:native-save',type:'primitive.native-save',scope:'target' as const,data:{statistic:'fortitude',dc:null,rank:1,traits:[]}};
const nativeSaveAction:ActionDefinition={id:eSpellSource.id,source:eSpellSource,traits:{},costs:[],target:{kind:'creature',min:1,max:1},effects:[nativeSaveEffect],automation:'automated'};
const nativeSaveInvocation:EffectInvocation={action:{definition:nativeSaveAction,context:eSaveContext,costs:[],modifiers:[],exceptions:[]},effect:nativeSaveEffect,index:0,targetId:scopedTarget.id,occurrenceId:'fixture-save-occurrence'};
const nativeSaveTarget={...scopedTarget,conditions:[{name:'Frightened' as const,value:1}]};
const verifiedSaveProfile={publishedSpellSourceId:eSpellSource.id,saveModifiers:[{type:'circumstance' as const,value:-2,whenAny:['self:condition:frightened']}]};
const nativeSaveState=[scopedCaster,nativeSaveTarget];
const nativeProfilePort=nativePrimitiveSave(id=>id===nativeSaveAction.id?nativeSaveAction:undefined,()=>({ordinaryRollAuthorized:true,dc:20,spellProfile:verifiedSaveProfile}));
const nativeWithoutProfile=nativePrimitiveSave(id=>id===nativeSaveAction.id?nativeSaveAction:undefined,()=>({ordinaryRollAuthorized:true,dc:20}));
const expectedNativeSave=resolveSpellSave(scopedCaster,nativeSaveTarget,{...ordinarySpell,...verifiedSaveProfile},'fortitude',10,20);
const profileRoll=nativeProfilePort.handler.begin(nativeSaveState,nativeSaveInvocation,{next:()=>.45});
const bareRoll=nativeWithoutProfile.handler.begin(nativeSaveState,nativeSaveInvocation,{next:()=>.45});
assert.ok(profileRoll.events?.length&&bareRoll.events?.length);
assert.equal(profileRoll.events[0].data.total,expectedNativeSave.rollTotal);
assert.equal(profileRoll.events[0].data.total,Number(bareRoll.events[0].data.total)-2);
assert.equal(profileRoll.outcome,expectedNativeSave.degree);
const wrongProfile=nativePrimitiveSave(()=>nativeSaveAction,()=>({ordinaryRollAuthorized:true,dc:20,spellProfile:{...verifiedSaveProfile,publishedSpellSourceId:'other-source'}}));
assert.throws(()=>wrongProfile.handler.begin(nativeSaveState,nativeSaveInvocation,{next:()=>.45}),/Unbound spell save profile/);
assert.equal(spellSaveInflictsDamage({}),false);
assert.equal(spellSaveInflictsDamage({damageFormula:'1d6'}),true);


import {activateCompiledEffect,emptyCompiledEffects} from '../src/lib/rules/effects/compiledEffects';
import {resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
const checkActor={...scopedCaster,perception:8,skills:{athletics:7,stealth:6}} as Combatant;
const timedCheckEffects=activateCompiledEffect(emptyCompiledEffects(),{
 source:{id:'fixture:timed-check',name:'Timed check',kind:'spell',origin:'fixture'},
 duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},
 members:[{id:'fixture:timed-check/rule:modifier',kind:'modifier',selectors:['athletics','stealth','perception'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false}]
},{id:'timed-check-application',originId:scopedTarget.id,recipientId:checkActor.id,clock:{kind:'elapsed',nowSeconds:100}});
const timedCheckActor={...checkActor,compiledEffects:timedCheckEffects};
const checkClock={nowSeconds:159};
const expiredCheckClock={nowSeconds:160};
const ordinaryAthletics=resolveCombatSkillCheck(checkActor,'athletics',[],'rolled-skill','climb').total;
assert.equal(resolveCombatSkillCheck(timedCheckActor,'athletics',[],'rolled-skill','climb',undefined,checkClock).total,ordinaryAthletics+2);
assert.equal(resolveCombatSkillCheck(timedCheckActor,'athletics',[],'rolled-skill','climb',undefined,expiredCheckClock).total,ordinaryAthletics);
assert.equal(resolveCombatSkillCheck(timedCheckActor,'athletics',[],'rolled-skill','climb').total,ordinaryAthletics);
const ordinarySeek=resolveCombatPerceptionCheck(checkActor,{action:'seek'}).total;
assert.equal(resolveCombatPerceptionCheck(timedCheckActor,{action:'seek',effectClock:checkClock}).total,ordinarySeek+2);
assert.equal(resolveCombatPerceptionCheck(timedCheckActor,{action:'seek',effectClock:expiredCheckClock}).total,ordinarySeek);
const ordinaryTrip=resolveTargetedCombatSkillCheck(checkActor,'athletics',scopedTarget,'trip').total;
assert.equal(resolveTargetedCombatSkillCheck(timedCheckActor,'athletics',scopedTarget,'trip',[],checkClock).total,ordinaryTrip+2);
assert.equal(resolveTargetedCombatSkillCheck(timedCheckActor,'athletics',scopedTarget,'trip',[],expiredCheckClock).total,ordinaryTrip);


import {settleActionStart,planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
const windowActor={...scopedCaster,actionsRemaining:3,lastRaiseShieldAction:true,witchPatronTriggerRound:1,witchPuppetWindow:true};
const actualDebit=planCombatActionDebit([windowActor],windowActor.id,1);
assert.ok(actualDebit);
const legacyActionStart=applyCombatActionDebit([windowActor],actualDebit)[0];
const nativeActionStart=settleActionStart(windowActor,true);
for(const key of ['lastRaiseShieldAction','witchPatronTriggerRound','witchPuppetWindow'] as const)
 assert.equal(nativeActionStart[key],legacyActionStart[key],key);
assert.equal(legacyActionStart.actionsRemaining,2);
assert.equal(nativeActionStart.actionsRemaining,3);
assert.equal(nativeActionStart.witchPatronTriggerRound,undefined);
assert.equal(nativeActionStart.witchPuppetWindow,false);
assert.equal(settleActionStart(windowActor,false).witchPatronTriggerRound,1);
assert.equal(settleActionStart(windowActor,false).witchPuppetWindow,true);
assert.equal(windowActor.witchPuppetWindow,true);

import {resolveCheck as flooredCheck,checkDistribution as flooredDistribution} from '../src/lib/rules/resolution/checks';
const floored=flooredCheck({baseModifier:8,dc:18,minimumDieResult:10},()=>1);
assert.deepEqual(floored.dice,[1]);assert.equal(floored.natural,10);assert.equal(floored.degree,'success');
assert.equal(flooredDistribution({baseModifier:8,dc:18,minimumDieResult:10}).counts.failure,0);
assert.throws(()=>flooredCheck({baseModifier:8,dc:18,minimumDieResult:21},()=>1),RangeError);

import {BRIGHT_LIGHT_RADIUS,DOUBLE_LEAP_DISTANCE,GENTLE_LANDING_ON_END,HUNTS_BY_SCENT} from '../src/lib/rules/effects/compiledEffects';
import {horizontalLeapDistance} from '../src/lib/rules/combat/jumping';
import {getTargetVisibilityState,impreciseArchetypeSense} from '../src/lib/rules/combat/visibility';
import {combatLightsForState} from '../src/lib/rules/integration/wispAbilities';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {compiledDismissChoices,planLiveCompiledDismiss} from '../src/lib/rules/integration/combatSustain';
import {scentSuppressedAt,temporaryTerrainMovementKeys} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';

// Double Leap distance (Augmented Body: Spring-Loaded Legs) and compiled spell Dismiss.
const leapBaseActor={...scopedCaster,id:'pc-leaper',side:'pc' as const,speedFt:25,actionsRemaining:3} as Combatant;
const baseLeap=horizontalLeapDistance(leapBaseActor);
const augEffects=activateCompiledEffect(emptyCompiledEffects(),{
 source:{id:'spells:pSepsfCrrAKuwA0N',name:'Augmented Body',kind:'spell',origin:'archive'},
 duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},
 members:[{id:'spells:pSepsfCrrAKuwA0N/rule:0/double-leap-distance',kind:'modifier',selectors:[DOUBLE_LEAP_DISTANCE],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false}]
},{id:'aug-app',originId:leapBaseActor.id,recipientId:leapBaseActor.id,clock:{kind:'combat',encounterId:'enc-1',turnOwnerId:leapBaseActor.id,phase:'during-turn',nowSeconds:100}});
const augActor={...leapBaseActor,compiledEffects:augEffects};
assert.equal(horizontalLeapDistance(augActor,100),baseLeap*2);
const dismissChoices=compiledDismissChoices([augActor],augActor.id);
assert.equal(dismissChoices.length,1);
const afterDismiss=planLiveCompiledDismiss([augActor],augActor.id,augActor.id,dismissChoices[0]);
assert.ok(afterDismiss);
assert.equal(afterDismiss[0].actionsRemaining,2);
assert.equal(afterDismiss[0].compiledEffects,undefined);

// Keen Smell (HUNTS_BY_SCENT) downgrades Undetected hunted prey within scent range to Hidden.
const rangerBase={...scopedCaster,id:'pc-ranger',side:'pc' as const,x:0,y:0,zFt:0,huntedPreyId:'npc-prey',senseRanges:{scent:30}} as Combatant;
const keenEffects=activateCompiledEffect(emptyCompiledEffects(),{
 source:{id:'spells:SXmEI4kVWVSagK4H',name:'Keen Smell',kind:'spell',origin:'archive'},
 duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},
 members:[
  {id:'spells:SXmEI4kVWVSagK4H/rule:0/hunts-by-scent',kind:'modifier',selectors:[HUNTS_BY_SCENT],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false},
  {id:'spells:SXmEI4kVWVSagK4H/rule:1/published-rule',kind:'modifier',selectors:['published-rule'],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false}
 ]
},{id:'keen-app',originId:rangerBase.id,recipientId:rangerBase.id,clock:{kind:'combat',encounterId:'enc-1',turnOwnerId:rangerBase.id,phase:'during-turn',nowSeconds:100}});
const ranger={...rangerBase,compiledEffects:keenEffects};
const prey={...scopedTarget,id:'npc-prey',side:'enemy' as const,x:2,y:0,zFt:0,conditions:[{name:'Undetected' as const,vsId:ranger.id}]} as Combatant;
const visEnc={id:'enc-1',name:'Test',gridWidth:20,gridHeight:20,ambientLight:'bright' as const,enemies:[],pcSpawns:[],terrainTiles:[]} as never;
const keenVis=getTargetVisibilityState(ranger,prey,visEnc,new Map(),[], [],false,false,100);
assert.equal(keenVis.state,'hidden');
assert.match(keenVis.reason??'',/Keen Smell/);

// Ash Cloud: difficult terrain for fliers and scent suppression inside the cloud.
const ashCaster={...scopedCaster,id:'pc-ash',side:'pc' as const,x:0,y:0,zFt:0,temporaryTerrain:[{id:'ash-zone',sourceId:'spells:23cv1p49NFd0Onng',originId:'pc-ash',encounterId:'enc-1',cells:[{x:0,y:0,elevationFt:0},{x:1,y:0,elevationFt:0}],difficult:false,saveDC:20,duration:{kind:'turns' as const,actorId:'pc-ash',boundary:'start' as const,remaining:10},contact:{entry:'spells:23cv1p49NFd0Onng',rank:2}}]} as Combatant;
assert.equal(temporaryTerrainMovementKeys([ashCaster],visEnc,new Map(),false)?.has('0,0')??false,false);
assert.equal(temporaryTerrainMovementKeys([ashCaster],visEnc,new Map(),true)?.has('0,0'),true);
assert.equal(scentSuppressedAt([ashCaster,ranger],ranger,new Map()),true);
assert.equal(impreciseArchetypeSense(ranger,prey,new Map(),[ashCaster,ranger,prey]),undefined);

// Angelic Wings: 30-ft bright light projection and Gentle Landing on duration expiry.
const angelBase={...scopedCaster,id:'pc-angel',side:'pc' as const,x:3,y:4,zFt:20,conditions:[{name:'Flying' as const}]} as Combatant;
const angelEffects=activateCompiledEffect(emptyCompiledEffects(),{
 source:{id:'spells:kRsmUlSWhi6PJvZ7',name:'Angelic Wings',kind:'spell',origin:'archive'},
 duration:{kind:'origin-start-or-elapsed',seconds:6,rounds:1},
 members:[
  {id:'spells:kRsmUlSWhi6PJvZ7/rule:0/bright-light-radius',kind:'modifier',selectors:[BRIGHT_LIGHT_RADIUS],type:'untyped',value:30,predicate:{all:[]},requiresEffectTraits:false},
  {id:'spells:kRsmUlSWhi6PJvZ7/rule:1/gentle-landing-on-end',kind:'modifier',selectors:[GENTLE_LANDING_ON_END],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false}
 ]
},{id:'angel-app',originId:angelBase.id,recipientId:angelBase.id,clock:{kind:'combat',encounterId:'enc-1',turnOwnerId:angelBase.id,phase:'during-turn',nowSeconds:100}});
const angel={...angelBase,compiledEffects:angelEffects};
const angelLights=combatLightsForState([],[angel]);
assert.ok(angelLights.some(l=>l.attachedToCombatantId===angel.id&&l.brightRadiusFt===30));
const landedAngel=tickLiveCompiledEffects(angel,[angel.id],'start');
assert.equal(landedAngel.zFt,0);
assert.equal(landedAngel.conditions.some(c=>c.name==='Flying'),false);

import {freeDamageDismissChoices,planFreeDamageDismiss} from '../src/lib/rules/integration/combatSustain';
import {compiledTargetEmanationFt,dismissOnDamageType,isEmotionCompiledSource} from '../src/lib/compendium/compiledSpells';
import {compiledTargetEmanationRecipients} from '../src/lib/rules/integration/primitiveSpellRecipients';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
import {emotionSuppressed,getConditionValue,hasCondition} from '../src/lib/rules/combat/conditionState';
import primitiveSpellCatalog from '../src/data/compendium/primitive-spell-actions.json';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';

// Command (rank 5+ multi-target) & Roaring Applause (requiresPerceivingOrigin) spell programs.
const cmdRow=primitiveSpellCatalog.records.find(e=>e.sourceId==='spells:aIHY2DArKFweIrpf') as Record<string,unknown>|undefined;
assert.ok(cmdRow&&(cmdRow.targetHeightening as {rank?:number;max?:number}|undefined)?.rank===5&&(cmdRow.targetHeightening as {rank?:number;max?:number}|undefined)?.max===10);
assert.equal(cmdRow?.manualFollowups,undefined);
const applauseRow=primitiveSpellCatalog.records.find(e=>e.sourceId==='spells:czO0wbT1i320gcu9') as Record<string,unknown>|undefined;
assert.ok(applauseRow&&applauseRow.requiresPerceivingOrigin===true);
assert.equal(applauseRow?.manualFollowups,undefined);

// Calm: suppresses emotion conditions (Frightened, Fascinated, Raging) and emotion-trait compiled modifiers.
const emotionBuff=activateCompiledEffect(emptyCompiledEffects(),{
 source:{id:'spells:czO0wbT1i320gcu9',name:'Roaring Applause',kind:'spell',origin:'archive'},
 duration:{kind:'origin-start-or-elapsed',seconds:60,rounds:10},
 members:[{id:'spells:czO0wbT1i320gcu9/rule:0/ac',kind:'modifier',selectors:['ac'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false}]
},{id:'emo-app',originId:'pc-1',recipientId:'pc-calm',clock:{kind:'combat',encounterId:'enc-1',turnOwnerId:'pc-1',phase:'during-turn',nowSeconds:100}});
assert.equal(isEmotionCompiledSource('spells:czO0wbT1i320gcu9'),true);
const calmedActor={...scopedCaster,id:'pc-calm',conditions:[{name:'Calmed' as const},{name:'Frightened' as const,value:2},{name:'Fascinated' as const},{name:'Raging' as const},{name:'Clumsy' as const,value:1}],compiledEffects:emotionBuff} as Combatant;
assert.equal(emotionSuppressed(calmedActor),true);
assert.equal(hasCondition(calmedActor,'Frightened'),false);
assert.equal(getConditionValue(calmedActor,'Frightened'),0);
assert.equal(hasCondition(calmedActor,'Fascinated'),false);
assert.equal(hasCondition(calmedActor,'Raging'),false);
assert.equal(hasCondition(calmedActor,'Clumsy'),true);
assert.equal(liveCompiledModifiers(calmedActor,'ac',[],{nowSeconds:100}).length,0);

// Oaken Resilience: free-action Dismiss on fire damage without spending an action.
assert.equal(dismissOnDamageType('spells:YWrfKetOqDwVFut7'),'fire');
const oakEffects=activateCompiledEffect(emptyCompiledEffects(),{
 source:{id:'spells:YWrfKetOqDwVFut7',name:'Oaken Resilience',kind:'spell',origin:'archive'},
 duration:{kind:'origin-start-or-elapsed',seconds:600,rounds:100},
 members:[{id:'spells:YWrfKetOqDwVFut7/rule:0/ac',kind:'modifier',selectors:['ac'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]
},{id:'oak-app',originId:'pc-oak',recipientId:'pc-oak',clock:{kind:'combat',encounterId:'enc-1',turnOwnerId:'pc-oak',phase:'during-turn',nowSeconds:100}});
const oakActor={...scopedCaster,id:'pc-oak',actionsRemaining:3,compiledEffects:oakEffects} as Combatant;
assert.equal(freeDamageDismissChoices([oakActor],oakActor.id,'cold').length,0);
const fireChoices=freeDamageDismissChoices([oakActor],oakActor.id,'fire');
assert.equal(fireChoices.length,1);
const afterOakDismiss=planFreeDamageDismiss([oakActor],oakActor.id,'fire',fireChoices[0]);
assert.ok(afterOakDismiss);
assert.equal(afterOakDismiss[0].actionsRemaining,3);
assert.equal(afterOakDismiss[0].compiledEffects,undefined);

// Protection: rank-3 10-ft ally emanation recipients.
assert.equal(compiledTargetEmanationFt('spells:gMODOGamz88rgHuf',1),undefined);
assert.equal(compiledTargetEmanationFt('spells:gMODOGamz88rgHuf',3),10);
const protCaster={...scopedCaster,id:'pc-prot',side:'pc' as const,x:0,y:0,zFt:0} as Combatant;
const protTarget={...scopedCaster,id:'pc-ward',side:'pc' as const,x:1,y:0,zFt:0} as Combatant;
const nearAlly={...scopedCaster,id:'pc-near',side:'pc' as const,x:3,y:0,zFt:0} as Combatant;
const farAlly={...scopedCaster,id:'pc-far',side:'pc' as const,x:6,y:0,zFt:0} as Combatant;
const nearEnemy={...scopedTarget,id:'npc-near',side:'enemy' as const,x:2,y:0,zFt:0} as Combatant;
const protRecips=compiledTargetEmanationRecipients([protCaster,protTarget,nearAlly,farAlly,nearEnemy],protCaster,protTarget,{publishedSpellSourceId:'spells:gMODOGamz88rgHuf'} as never,3,{encounter:visEnc,tileMap:new Map()});
assert.deepEqual(protRecips?.slice().sort(),['pc-near','pc-prot','pc-ward']);

// Jealous Hex (origin-start repeat Will save) & Roaring Applause (turn-start manipulate trigger) in nativeTurnBoundary.
const hexVictim={...scopedTarget,id:'npc-hex',side:'enemy' as const,saves:{fortitude:5,reflex:5,will:10},conditions:[{name:'Stupefied' as const,value:1,sourceId:'pc-witch',spellDC:15,repeatSave:{save:'will' as const,on:'origin-start' as const}},{name:'Slowed' as const,value:1,triggersManipulateOnTurnStart:true as const}]} as Combatant;
const hexWitch={...scopedCaster,id:'pc-witch',side:'pc' as const,actionsRemaining:3,conditions:[]} as Combatant;
// Turn ends for npc-hex -> starts for pc-witch: Jealous Hex repeat Will save succeeds (d20=15 + 10 = 25 >= 15) and clears Stupefied.
const hexTurn=executeEndTurn({revision:0,state:[hexVictim,hexWitch],receipts:[]},endTurnRequest('tx-hex','npc-hex'),{turnOwnerId:'npc-hex',round:1,encounterStartSeconds:0},0,{next:()=>0.74});
assert.equal(hexTurn.status,'completed');
const victimAfterHex=hexTurn.snapshot.state.find(c=>c.id==='npc-hex')!;
assert.equal(victimAfterHex.conditions.some(c=>c.name==='Stupefied'),false);
// Turn ends for pc-witch -> starts for npc-hex: Roaring Applause Slowed emits manipulate trigger event at start of npc-hex's turn.
const manipTurn=executeEndTurn({revision:0,state:[hexWitch,hexVictim],receipts:[]},endTurnRequest('tx-manip','pc-witch'),{turnOwnerId:'pc-witch',round:1,encounterStartSeconds:0},0,{next:()=>0.5});
assert.equal(manipTurn.status,'completed');
assert.ok(manipTurn.receipt.events.some(e=>e.type==='effect.outcome'&&e.actorId==='npc-hex'&&e.data.window==='manipulate'&&e.data.trigger==='turn-start-condition'));

import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';

// Tier 1 Priority Batch: Paralyze, Threatening Mimicry, Waking Nightmare.
for(const id of ['spells:DCQHaLrYXMI37dvW','spells:s0i3S4fg2XDQX4a7','spells:DU5daB09xwfE1y38']){
 const rec=primitiveSpellCatalog.records.find(e=>e.sourceId===id) as Record<string,unknown>|undefined;
 assert.ok(rec,'missing primitive spell record '+id);
 assert.equal(rec?.manualFollowups,undefined,'expected 0 manualFollowups for '+id);
}

// Paralyze: target-end repeat Will save reduces durationRounds by 1 on success, ends on critical success.
const paraVictim={...scopedTarget,id:'npc-para',side:'enemy' as const,saves:{fortitude:5,reflex:5,will:8},conditions:[{name:'Paralyzed' as const,durationRounds:4,expiresOnId:'pc-caster',expiresAt:'start' as const,sourceId:'pc-caster',spellDC:18,repeatSave:{save:'will' as const,on:'target-end' as const,reduceRounds:1}}]} as Combatant;
const paraCaster={...scopedCaster,id:'pc-caster',side:'pc' as const,actionsRemaining:3,conditions:[]} as Combatant;
// d20=11 + 8 = 19 >= 18 -> success: 4 -> 3 on repeat save, then 3 -> 2 on pc-caster turn start.
const paraSuccess=executeEndTurn({revision:0,state:[paraVictim,paraCaster],receipts:[]},endTurnRequest('tx-para-1','npc-para'),{turnOwnerId:'npc-para',round:1,encounterStartSeconds:0},0,{next:()=>0.54});
assert.equal(paraSuccess.status,'completed');
const afterParaSuccess=paraSuccess.snapshot.state.find(c=>c.id==='npc-para')!;
assert.equal(afterParaSuccess.conditions.find(c=>c.name==='Paralyzed')?.durationRounds,2);
// d20=20 + 8 = 28 >= 28 -> criticalSuccess: Paralyzed removed entirely.
const paraCrit=executeEndTurn({revision:0,state:[paraVictim,paraCaster],receipts:[]},endTurnRequest('tx-para-2','npc-para'),{turnOwnerId:'npc-para',round:1,encounterStartSeconds:0},0,{next:()=>0.99});
assert.equal(paraCrit.status,'completed');
assert.equal(paraCrit.snapshot.state.find(c=>c.id==='npc-para')!.conditions.some(c=>c.name==='Paralyzed'),false);

// Threatening Mimicry: Frightened value preserved at turn end if bearer damaged origin during its turn.
const mimicCaster={...scopedCaster,id:'pc-mimic',side:'pc' as const,currentHp:40,maxHp:40,tempHp:0,conditions:[]} as Combatant;
const mimicFoe={...scopedTarget,id:'npc-mimic',side:'enemy' as const,currentHp:40,maxHp:40,tempHp:0,conditions:[{name:'Frightened' as const,value:2,sourceId:'pc-mimic',preserveIfDamagedOrigin:true as const}]} as Combatant;
const afterHitOrigin=applyCombatDamage([mimicFoe,mimicCaster],{targetId:'pc-mimic',rawDamage:5,damageType:'slashing',extra:{attackerId:'npc-mimic',strike:true}},'npc-mimic',()=>1);
assert.equal(afterHitOrigin.state.find(c=>c.id==='npc-mimic')!.conditions.find(c=>c.name==='Frightened')?.preservedThisTurn,true);
const mimicTurn=executeEndTurn({revision:0,state:afterHitOrigin.state,receipts:[]},endTurnRequest('tx-mimic','npc-mimic'),{turnOwnerId:'npc-mimic',round:1,encounterStartSeconds:0},0,{next:()=>0.5});
assert.equal(mimicTurn.status,'completed');
const mimicFoeAfter=mimicTurn.snapshot.state.find(c=>c.id==='npc-mimic')!;
assert.equal(mimicFoeAfter.conditions.find(c=>c.name==='Frightened')?.value,2);
assert.equal(mimicFoeAfter.conditions.find(c=>c.name==='Frightened')?.preservedThisTurn,undefined);

// Waking Nightmare: strikeBonusDamage adds rank-scaled mental damage on Strike hit.
const nightmareFoe={...scopedTarget,id:'npc-nightmare',name:'Nightmare Foe',side:'enemy' as const,currentHp:40,maxHp:40,tempHp:0,conditions:[{name:'Frightened' as const,value:2,strikeBonusDamage:{damageType:'mental',value:3}}]} as Combatant;
const strikeHit=applyCombatDamage([mimicCaster,nightmareFoe],{targetId:'npc-nightmare',rawDamage:6,damageType:'slashing',extra:{attackerId:'pc-mimic',strike:true}},'pc-mimic',()=>1);
assert.equal(strikeHit.damage,9);
assert.equal(strikeHit.state.find(c=>c.id==='npc-nightmare')?.currentHp,31);



