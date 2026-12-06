import assert from 'node:assert/strict';
import {grantTemporaryImmunity,immunitySources,advanceImmunities} from '../src/lib/rules/effects/immunity';
import {sickenedRecovery,resolveRetch,resolveEscape,resolveStand} from '../src/lib/rules/effects/recovery';
import {conditionSpeedModifiers,adjustedSpeed,conditionTerrain,proneApplication,forcedMovementGate} from '../src/lib/rules/effects/movement';
import {assistPersistentDamage,defaultPersistentDuration} from '../src/lib/rules/effects/persistentDamage';
import {conditionModifiers,addCondition,type ConditionEffect} from '../src/lib/rules/effects/conditions';
import {startRecharge,rechargeReady,advanceRecharge} from '../src/lib/rules/resolution/resources';
const e=(name:string,id=name,value?:number):ConditionEffect=>({id,name,sourceId:id,value,duration:{kind:'until-removed'}});
const immunity=grantTemporaryImmunity([],{id:'im',abilityId:'demoralize',targetId:'b',originActorId:'a',duration:{kind:'elapsed',expiresAtSeconds:600}});
const application={abilityId:'demoralize',targetId:'b',originActorId:'a',phase:'new-application'} as const;
assert.equal(immunitySources(immunity,application).length,1);
assert.equal(immunitySources(immunity,{...application,originActorId:'c'}).length,0);
assert.equal(immunitySources(immunity,{...application,phase:'ongoing'}).length,0);
assert.equal(advanceImmunities(immunity,{kind:'time',nowSeconds:600}).active.length,0);
const sick=[{...e('sickened','poison',2),recoveryDC:20},{...e('sickened','food',2),recoveryDC:14}];
assert.equal(sickenedRecovery(sick).kind,'unresolved');
assert.deepEqual(sickenedRecovery(sick,'food'),{kind:'save',dc:14,sourceId:'food'});
assert.equal(resolveRetch(sick,'food','criticalSuccess').length,0);
assert.equal(sickenedRecovery([e('sickened','missing',1)]).kind,'unresolved');
assert.deepEqual(resolveEscape([e('grabbed','a'),e('grabbed','b')],['a'],'success').effects.map(e=>e.id),['b']);
assert.equal(resolveEscape([e('grabbed')],['grabbed'],'criticalFailure').escapeLockedThisTurn,true);
assert.equal(resolveStand([e('prone')],true).length,0);
assert.equal(conditionSpeedModifiers([e('encumbered')])[0].value,-10);
assert.equal(adjustedSpeed(10,-10),5);
assert.equal(adjustedSpeed(0,10),0);
assert.equal(conditionTerrain([e('blinded')],true),'difficult');
assert.equal(proneApplication('swim'),'immune');
assert.equal(proneApplication('fly'),'fall');
assert.equal(forcedMovementGate([{applicationId:'a',dc:18}],17).allowed,false);
assert.equal(forcedMovementGate([{applicationId:'a',dc:18}],18).allowed,true);
assert.equal(conditionModifiers([e('blinded')],{kind:'check',selector:'perception',visionOnlyPrecise:true})[0].value,-4);
assert.throws(()=>addCondition([],{...e('sickened','bad',1),recoveryDC:-1}));
const fire={...e('persistent-damage','fire'),damage:{type:'fire',formula:'2',min:2,max:2}};
const bleed={...e('persistent-damage','bleed'),damage:{type:'bleed',formula:'2',min:2,max:2}};
const failed=assistPersistentDamage([fire,bleed],[],{targetId:'t',roundId:'r1',effectId:'fire',method:'appropriate',roll:9});
assert.ok(failed.ok);
if(failed.ok){
 assert.equal(failed.effects.length,2);
 assert.equal(assistPersistentDamage(failed.effects,failed.history,{targetId:'t',roundId:'r1',effectId:'bleed',method:'ordinary',roll:20}).ok,false);
 const next=assistPersistentDamage(failed.effects,failed.history,{targetId:'t',roundId:'r2',effectId:'fire',method:'appropriate',roll:10});
 assert.ok(next.ok);
 if(next.ok)assert.deepEqual(next.effects.map(e=>e.id),['bleed']);
}
assert.deepEqual(defaultPersistentDuration(12),{kind:'elapsed',expiresAtSeconds:72});
const recharge=startRecharge('breath:a',3,2);
assert.equal(rechargeReady(recharge,'breath:a'),false);
const after=advanceRecharge(recharge,4);
assert.equal(rechargeReady(after,'breath:a'),false);
assert.equal(rechargeReady(advanceRecharge(after,5),'breath:a'),true);
console.log('Agent D recovery fixtures passed');

import {escapeChoices,settleEscapeConditions} from '../src/lib/rules/integration/conditionRecoveryActions';
import type {Combatant} from '../src/types/pf2e';
const holdA={name:'Grabbed' as const,sourceId:'a',spellDC:18};
const holdB={name:'Immobilized' as const,sourceId:'b',spellDC:21};
const escapeActor={id:'victim',conditions:[holdA,holdB]} as Combatant;
assert.deepEqual(escapeChoices(escapeActor,[],()=>99).map(c=>c.dc),[18,21]);
assert.deepEqual(settleEscapeConditions(escapeActor,holdA,'success').conditions,[holdB]);
assert.equal(settleEscapeConditions(escapeActor,holdA,'criticalFailure').escapeLockedThisTurn,true);
assert.deepEqual(escapeChoices({...escapeActor,conditions:[{name:'Grabbed'}]},[],()=>99),[]);

import {reduceLiveCondition,recoverLiveTurnActions} from '../src/lib/rules/combat/conditionState';
const fearA={name:'Frightened' as const,value:3,sourceId:'a',durationRounds:2};
const fearB={name:'Frightened' as const,value:2,sourceId:'b',durationRounds:1};
assert.deepEqual(reduceLiveCondition([fearA,fearB],'Frightened',1),[{...fearA,value:2},{...fearB,value:1}]);
const stunA={name:'Stunned' as const,value:1,sourceId:'a'};
const slowB={name:'Slowed' as const,value:2,sourceId:'b'};
assert.equal(recoverLiveTurnActions([stunA,slowB]).regular,1);
assert.deepEqual(recoverLiveTurnActions([stunA,slowB]).conditions,[slowB]);
assert.equal(recoverLiveTurnActions([{name:'Stunned'}]).regular,0);

import {liveQuickenedActions} from '../src/lib/rules/combat/conditionState';
import {playerActionPayment} from '../src/lib/playerRules';
const hasteGrant={name:'Quickened' as const,sourceId:'haste',extraActions:['stride','strike']};
const climbGrant={name:'Quickened' as const,sourceId:'climb',extraActions:['climb','step']};
assert.deepEqual(liveQuickenedActions([hasteGrant,climbGrant]),['stride','strike','climb','step']);
assert.equal(playerActionPayment(0,true,false,1,'basic:step',liveQuickenedActions([hasteGrant,climbGrant]))?.useQuickened,true);
assert.equal(playerActionPayment(0,true,false,1,'basic:step',liveQuickenedActions([hasteGrant])),null);
assert.equal(playerActionPayment(0,true,false,1,'strike',liveQuickenedActions([{name:'Quickened'}])),null);
assert.equal(playerActionPayment(0,true,false,1,'basic:draw',null)?.useQuickened,true);
assert.equal(playerActionPayment(0,true,false,2,'strike',null),null);
assert.equal(recoverLiveTurnActions([hasteGrant,climbGrant]).quickened,true);

import {recoverLiveActorTurn,tickConditionDurations} from '../src/lib/rules/combat/conditionState';
const turnActor={id:'turn',conditions:[{name:'Slowed',value:2,expiresOnId:'turn',expiresAt:'start',durationRounds:1},{name:'Quickened',extraActions:['step'],expiresOnId:'turn',expiresAt:'start',durationRounds:1}],weapons:[],side:'pc',defeated:false} as unknown as Combatant;
const afterBoundary=tickConditionDurations([turnActor],['turn'],'start').combatants[0];
assert.equal(recoverLiveActorTurn(afterBoundary).actionsRemaining,3);
assert.equal(recoverLiveActorTurn(afterBoundary).quickenedAction,false);

import {addOrUpdateCondition,removeLiveConditionSource,getConditionValue} from '../src/lib/rules/combat/conditionState';
const ownA={name:'Clumsy' as const,sourceId:'a',applicationId:'grant-1',value:2,durationRounds:1};
const ownB={name:'Clumsy' as const,sourceId:'b',applicationId:'grant-1',value:1,durationRounds:3};
const ownC={...ownB,applicationId:'grant-2',value:3};
const owned=[ownA,ownB,ownC].reduce((rows,c)=>addOrUpdateCondition(rows,c),[] as Combatant['conditions']);
assert.equal(owned.length,3);
assert.equal(getConditionValue({...turnActor,conditions:owned},'Clumsy'),3);
assert.deepEqual(removeLiveConditionSource(owned,'Clumsy','b','grant-2'),[ownA,ownB]);
const expiredOwned=tickConditionDurations([{...turnActor,conditions:owned}],['turn'],'end').combatants[0];
assert.equal(expiredOwned.conditions.length,2);
assert.equal(getConditionValue(expiredOwned,'Clumsy'),3);
assert.equal(addOrUpdateCondition(owned,{...ownA,value:0}).length,3);
assert.equal(addOrUpdateCondition(owned,{...ownC,value:1,refreshValue:'replace'}).find(c=>c.applicationId==='grant-2')?.value,1);

import {planMidTurnStunSettlement,applyMidTurnStunSettlement,settleMidTurnStun} from '../src/lib/rules/integration/combatTurnSettlement';
const beforeStun={...turnActor,actionsRemaining:2,quickenedAction:true,reactionAvailable:true,conditions:[hasteGrant]};
const gainedStun={...beforeStun,conditions:[hasteGrant,{name:'Stunned' as const,value:4,sourceId:'reaction'}]};
const settledStun=settleMidTurnStun(gainedStun);
assert.equal(settledStun.actionsRemaining,0);assert.equal(settledStun.quickenedAction,false);
assert.equal(getConditionValue(settledStun,'Stunned'),1);assert.equal(settledStun.reactionAvailable,true);
const requestStun={id:'activity',actorId:beforeStun.id,actionId:'test:activity',targetIds:[]};
const sourceStun={id:'test:activity',kind:'basic' as const,name:'Activity'};
const stunChanges=planMidTurnStunSettlement([beforeStun],[gainedStun],beforeStun.id,requestStun,sourceStun);
assert.equal(stunChanges.length,1);assert.deepEqual(applyMidTurnStunSettlement([gainedStun],stunChanges[0]),[settledStun]);
assert.deepEqual(planMidTurnStunSettlement([beforeStun],[gainedStun],'another',requestStun,sourceStun),[]);
assert.deepEqual(planMidTurnStunSettlement([gainedStun],[gainedStun],beforeStun.id,requestStun,sourceStun),[]);
const timedStun={...beforeStun,conditions:[{name:'Stunned' as const,durationRounds:1}]};
assert.equal(settleMidTurnStun(timedStun),timedStun);

import {recoverLiveReaction} from '../src/lib/rules/combat/conditionState';
import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
const payer={...turnActor,actionsRemaining:0,quickenedAction:true,attacksThisTurn:0,conditions:[hasteGrant,climbGrant]};
const stepDebit=planCombatActionDebit([payer],payer.id,1,0,'basic:step');
assert.ok(stepDebit);
assert.equal(applyCombatActionDebit([payer],stepDebit)[0].quickenedAction,false);
const expiredPermission={...payer,conditions:[hasteGrant]};
assert.throws(()=>applyCombatActionDebit([expiredPermission],stepDebit),/Quickened permission changed/);
assert.equal(expiredPermission.quickenedAction,true);
const replacedPermission={...payer,conditions:[{...climbGrant,sourceId:'different-source'}]};
assert.equal(applyCombatActionDebit([replacedPermission],stepDebit)[0].quickenedAction,false);
const linkedReactor={...turnActor,masterCombatantId:'master',conditions:[{name:'Confused' as const,durationRounds:1,expiresOnId:'master',expiresAt:'start' as const}]};
assert.equal(recoverLiveReaction(linkedReactor),false);
const linkedAfter=tickConditionDurations([linkedReactor],['master'],'start').combatants[0];
assert.equal(recoverLiveReaction(linkedAfter),true);
assert.equal(recoverLiveReaction({...linkedAfter,conditions:[{name:'Stunned',durationRounds:2}]}),false);
assert.equal(recoverLiveReaction({...linkedAfter,defeated:true}),false);

import {grantCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
const escapeBound=grantCombatTemporaryHp({...escapeActor,tempHp:0},5,'hold-a',true,{name:holdA.name,sourceId:holdA.sourceId});
assert.equal(settleEscapeConditions(escapeBound,holdA,'failure').tempHp,5);
assert.equal(settleEscapeConditions(escapeBound,holdA,'success').tempHp,0);
assert.equal(settleEscapeConditions(escapeBound,holdB,'success').tempHp,5);

 
import {expireCombatTemporaryHp,settleCombatTemporaryHp,CHALICE_TEMP_HP_SOURCE} from '../src/lib/rules/integration/combatTemporaryHp';
import {advanceInactiveTurnDurations} from '../src/lib/rules/integration/combatTurnSettlement';
const emptyPool:Combatant={...turnActor,id:'recipient',name:'Recipient',conditions:[],tempHp:0};
const firstPool=grantCombatTemporaryHp(emptyPool,7,'source:one');
assert.equal(grantCombatTemporaryHp(firstPool,3,'source:two',false),firstPool);
const selectedPool=grantCombatTemporaryHp(firstPool,3,'source:two',true);
assert.equal(selectedPool.tempHp,3);assert.equal(selectedPool.temporaryHpSource,'source:two');
assert.equal(expireCombatTemporaryHp(selectedPool,'source:one'),selectedPool);
assert.equal(settleCombatTemporaryHp(selectedPool,1).temporaryHpSource,'source:two');
assert.equal(settleCombatTemporaryHp(selectedPool,0).temporaryHpSource,undefined);
assert.equal(expireCombatTemporaryHp(selectedPool,'source:two').tempHp,0);
const giver={...emptyPool,id:'giver'};
const chalice={...grantCombatTemporaryHp(emptyPool,5,CHALICE_TEMP_HP_SOURCE+':giver',true),chaliceTempHp:{sourceId:'giver',turnEndsRemaining:2 as const}};
let lifecycle:Combatant[]=[giver,chalice];
lifecycle=tickConditionDurations(lifecycle,['recipient'],'end').combatants;
assert.equal(lifecycle[1].chaliceTempHp?.turnEndsRemaining,2);
lifecycle=tickConditionDurations(lifecycle,['giver'],'end').combatants;
assert.equal(lifecycle[1].chaliceTempHp?.turnEndsRemaining,1);
assert.equal(lifecycle[1].tempHp,5);
lifecycle=tickConditionDurations(lifecycle,['giver'],'start').combatants;
assert.equal(lifecycle[1].tempHp,5);
lifecycle=advanceInactiveTurnDurations(lifecycle.map(c=>c.id==='giver'?{...c,defeated:true}:c),'giver');
assert.equal(lifecycle[1].tempHp,0);
assert.equal(lifecycle[1].temporaryHpSource,undefined);
assert.equal(lifecycle[1].chaliceTempHp,undefined);
const displaced=grantCombatTemporaryHp(chalice,8,'source:unrelated',true);
assert.equal(tickConditionDurations([giver,displaced],['giver'],'end').combatants[1].tempHp,8);

 
import {dismissSustainChoices,planNativeEffectLifecycle} from '../src/lib/rules/integration/combatSustain';
const sourceActor={...giver,actionsRemaining:3};
const recipient={...emptyPool,actionsRemaining:3};
const sibling={...recipient,id:'sibling'};
const dismissGrant={name:'Clumsy' as const,value:1,sourceId:'giver',applicationId:'cast-a',durationRounds:1,expiresOnId:'giver',expiresAt:'end' as const,
 sustainClock:{ownerId:'giver',remainingEnds:1 as const,maximumStartsRemaining:9},dismissibleBy:'source-or-recipient' as const};
const siblingGrant={...dismissGrant,name:'Dazzled' as const};
const dismissBound=grantCombatTemporaryHp({...recipient,conditions:[dismissGrant,siblingGrant]},4,'cast-temp',true,{name:'Clumsy',sourceId:'giver',applicationId:'cast-a'});
const dismissState=[sourceActor,dismissBound,{...sibling,conditions:[dismissGrant]}];
assert.equal(dismissSustainChoices(dismissState,'recipient').length,1);
assert.equal(dismissSustainChoices(dismissState,'giver').length,1);
assert.equal(planNativeEffectLifecycle(dismissState,'recipient','giver','recipient','Clumsy','cast-a','dismiss'),null);
assert.equal(planNativeEffectLifecycle(dismissState,'recipient','recipient','sibling','Clumsy','cast-a','dismiss'),null);
const recipientDismiss=planNativeEffectLifecycle(dismissState,'recipient','recipient','recipient','Clumsy','cast-a','dismiss');
assert.ok(recipientDismiss);
assert.equal(recipientDismiss[0].actionsRemaining,3);
assert.equal(recipientDismiss[1].actionsRemaining,2);
assert.equal(recipientDismiss[1].conditions.length,0);
assert.equal(recipientDismiss[1].tempHp,0);
assert.equal(recipientDismiss[2].conditions.length,1);
const sourceDismiss=planNativeEffectLifecycle(dismissState,'giver','giver','recipient','Clumsy','cast-a','dismiss');
assert.ok(sourceDismiss);
assert.equal(sourceDismiss[0].actionsRemaining,2);
assert.equal(sourceDismiss[1].conditions.length+sourceDismiss[2].conditions.length,0);
const disruptedRecipient=planNativeEffectLifecycle(dismissState,'recipient','recipient','recipient','Clumsy','cast-a','dismiss','disrupted');
assert.ok(disruptedRecipient);
assert.equal(disruptedRecipient[1].actionsRemaining,2);
assert.deepEqual(disruptedRecipient[1].conditions,dismissBound.conditions);
const casterOnly=dismissState.map(c=>({...c,conditions:c.conditions.map(k=>({...k,dismissibleBy:'source' as const}))}));
assert.equal(dismissSustainChoices(casterOnly,'recipient').length,0);
assert.equal(planNativeEffectLifecycle(casterOnly,'recipient','recipient','recipient','Clumsy','cast-a','dismiss'),null);
const recipientOnly=dismissState.map(c=>({...c,conditions:c.conditions.map(k=>({...k,dismissibleBy:'recipient' as const}))}));
assert.equal(dismissSustainChoices(recipientOnly,'giver').length,0);
const ambiguous=dismissState.map(c=>c.id==='recipient'?{...c,conditions:[...c.conditions,{...dismissGrant,sourceId:'sibling',expiresOnId:'sibling',sustainClock:{...dismissGrant.sustainClock,ownerId:'sibling'}}]}:c);
assert.equal(planNativeEffectLifecycle(ambiguous,'recipient','recipient','recipient','Clumsy','cast-a','dismiss'),null);

 
import {settleRecurringHealing} from '../src/lib/rules/integration/combatHealing';
import {applyLifeBoostAtTurnStart,lifeBoostCondition} from '../src/lib/rules/integration/witchHexEffects';
import {startHymnTurn,beginHymn} from '../src/lib/rules/integration/bardHymn';
const healMaster:Combatant={...emptyPool,id:'healer-master',level:2,currentHp:4,maxHp:30,conditions:[]};
const healEidolon:Combatant={...healMaster,id:'healer-eidolon',masterCombatantId:healMaster.id,companionKind:'eidolon'};
const recurring=[{recipientId:healMaster.id,sourceId:'a',familyId:'fixture',amount:2},{recipientId:healEidolon.id,sourceId:'b',familyId:'fixture',amount:6}];
const hpOf=(state:Combatant[])=>state.map(a=>a.currentHp);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],[healMaster.id,healEidolon.id],recurring)),[10,10]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],[healEidolon.id,healMaster.id,healMaster.id],[...recurring].reverse())),[10,10]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],[healMaster.id],recurring)),[6,6]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],[],recurring)),[4,4]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],[healMaster.id,healEidolon.id],[...recurring,{...recurring[0],familyId:'independent'}])),[12,12]);
assert.throws(()=>settleRecurringHealing([healMaster],[healMaster.id],[{...recurring[0],amount:Infinity}]));
const withLife=[{...healMaster,conditions:[lifeBoostCondition(1,'caster-a')]},{...healEidolon,conditions:[lifeBoostCondition(3,'caster-b')]}];
assert.deepEqual(hpOf(applyLifeBoostAtTurnStart(withLife,[healMaster.id,healEidolon.id])),[10,10]);
const hymnCaster:Combatant={...healMaster,id:'hymn-caster'};
const hymnState=beginHymn(beginHymn([healMaster,healEidolon,hymnCaster],hymnCaster.id,healMaster.id,1),hymnCaster.id,healEidolon.id,3);
assert.deepEqual(hpOf(startHymnTurn(hymnState,[healMaster.id,healEidolon.id])),[10,10,4]);
assert.deepEqual(hpOf(startHymnTurn(hymnState.filter(a=>a.id!==hymnCaster.id),[healMaster.id,healEidolon.id])),[4,4]);

 
import {grantTemporaryHp,expireTemporaryHp,type Vitality} from '../src/lib/rules/effects/vitality';
import {advanceDuration,startSustainedDuration} from '../src/lib/rules/effects/durations';
const vitalBase:Vitality={hp:20,maxHp:20,temporaryHp:0,dying:0,wounded:0,doomed:0,drained:0,dead:false};
const vitalTemp=grantTemporaryHp(vitalBase,5,'a');
const vitalSustained=startSustainedDuration('caster',100,true);

assert.equal(grantTemporaryHp(vitalTemp,0,'clear',true).temporarySource,undefined);
assert.throws(()=>grantTemporaryHp(vitalBase,5,''));
assert.equal(grantTemporaryHp(vitalTemp,3,'chosen',true).temporarySource,'chosen');
assert.equal(expireTemporaryHp(grantTemporaryHp(vitalTemp,3,'chosen',true),'a').temporaryHp,3);

 
import {durationActivity} from '../src/lib/rules/effects/durations';
assert.equal(durationActivity({kind:'elapsed',expiresAtSeconds:60}),undefined);
assert.equal(durationActivity({kind:'elapsed',expiresAtSeconds:60},{nowSeconds:59}),true);
assert.equal(durationActivity({kind:'elapsed',expiresAtSeconds:60},{nowSeconds:60}),false);
assert.equal(durationActivity({kind:'elapsed',expiresAtSeconds:60},{nowSeconds:-1}),undefined);
assert.equal(durationActivity({kind:'encounter',encounterId:'one'},{}),undefined);
assert.equal(durationActivity({kind:'encounter',encounterId:'one'},{encounterId:'two'}),false);
assert.equal(durationActivity(vitalSustained,{nowSeconds:700}),false);


import {isValidDurationEvent} from '../src/lib/rules/effects/durations';
assert.equal(isValidDurationEvent({kind:'turn',actorId:'caster',boundary:'middle'}),false);
assert.equal(isValidDurationEvent({kind:'time',nowSeconds:Infinity}),false);
assert.equal(isValidDurationEvent({kind:'daily-preparations',actorId:'caster'}),true);
assert.equal(isValidDurationEvent({kind:'encounter-end',encounterId:''}),false);
assert.throws(()=>advanceDuration(vitalSustained,{kind:'time',nowSeconds:-1}),/Invalid duration event/);


import {abilityResourceIssue,spendAbilityResource,abilityResourceCheckpointIssue,type AbilityFrequency} from '../src/lib/rules/integration/abilityResources';
const abilityClock={encounterId:'fixture',round:4,actorTurnIndex:8};
const scopedFrequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const fixedFrequency:AbilityFrequency={kind:'recharge',delay:{kind:'fixed',rounds:2}};
const usedScoped=spendAbilityResource(undefined,'owner','a',scopedFrequency,abilityClock);
assert.equal(abilityResourceIssue(usedScoped,'owner','b',scopedFrequency,{...abilityClock,round:3}),'Reversed encounter resource clock');
assert.throws(()=>spendAbilityResource(usedScoped,'owner','b',scopedFrequency,{...abilityClock,round:3}));
const usedRecharge=spendAbilityResource(usedScoped,'owner','b',fixedFrequency,abilityClock,2);
assert.equal(abilityResourceIssue(usedRecharge,'owner','c',fixedFrequency,{...abilityClock,actorTurnIndex:7}),'Reversed encounter resource clock');
assert.equal(abilityResourceIssue(usedRecharge,'owner','c',scopedFrequency,{...abilityClock,actorTurnIndex:-1}),'Invalid ability resource binding');
assert.equal(abilityResourceIssue(usedRecharge,'owner','b',fixedFrequency,{...abilityClock,round:5,actorTurnIndex:10}),undefined);
assert.equal(abilityResourceIssue(usedRecharge,'owner','a',scopedFrequency,{encounterId:'fixture',round:5}),undefined);
assert.equal(abilityResourceCheckpointIssue(usedRecharge,'owner',3,'fixture'),'Ability resource debit is after the checkpoint round');
assert.equal(abilityResourceCheckpointIssue(usedRecharge,'owner',4,'other'),'Ability resource encounter differs from authoritative checkpoint');
assert.equal(abilityResourceCheckpointIssue(JSON.parse(JSON.stringify(usedRecharge)),'owner',4,'fixture'),undefined);

// An explicit lower-pool choice must remain bound to the observed pool.
import {selectCombatTemporaryHp,grantSustainedTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
const poolChoice={expectedAmount:7,expectedSource:'source:one',choice:'replace' as const};
assert.equal(selectCombatTemporaryHp(firstPool,3,'source:two',poolChoice).tempHp,3);
assert.equal(selectCombatTemporaryHp(firstPool,9,'source:two',{...poolChoice,choice:'keep'}),firstPool);
assert.throws(()=>selectCombatTemporaryHp(settleCombatTemporaryHp(firstPool,6),3,'source:two',poolChoice),/stale/);
assert.throws(()=>selectCombatTemporaryHp(grantCombatTemporaryHp(firstPool,7,'other',true),3,'source:two',poolChoice),/stale/);
const refreshGrant={...dismissGrant,value:3,sustainBenefit:'refresh-temporary-hp' as const};
assert.equal(grantSustainedTemporaryHp(firstPool,refreshGrant),firstPool);
const lowerRefresh=grantSustainedTemporaryHp(firstPool,refreshGrant,poolChoice);
assert.equal(lowerRefresh.tempHp,3);
assert.equal(lowerRefresh.temporaryHpExpiresWith?.applicationId,refreshGrant.applicationId);
assert.equal(expireCombatTemporaryHp(lowerRefresh,'source:one'),lowerRefresh);
assert.equal(grantSustainedTemporaryHp(firstPool,refreshGrant,{...poolChoice,choice:'keep'}),firstPool);

// Suppressed and unknown grants never mask a smaller independently eligible grant.
const suppressedHealing={...recurring[1],suppression:'suppressed' as const};
const unknownHealing={...recurring[1],activation:'unknown' as const};
const timedHealing={...recurring[1],duration:{kind:'elapsed' as const,expiresAtSeconds:60}};
const healingStarts=[healMaster.id,healEidolon.id];
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],healingStarts,[recurring[0],suppressedHealing])),[6,6]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],healingStarts,[recurring[0],unknownHealing])),[6,6]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],healingStarts,[recurring[0],timedHealing])),[6,6]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],healingStarts,[recurring[0],timedHealing],{nowSeconds:59})),[10,10]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],healingStarts,[recurring[0],timedHealing],{nowSeconds:60})),[6,6]);
assert.deepEqual(hpOf(settleRecurringHealing([healMaster,healEidolon],healingStarts,[{...recurring[1],suppression:'unknown'}])),[4,4]);

// Special resource pools are exact acquisition-owned occurrences, not slugs.
import {ownedResourceId,reconcileOwnedResources,spendOwnedResources,recoverOwnedResources,validateOwnedResources,type OwnedResourceDefinition} from '../src/lib/rules/integration/ownedSpecialResources';
const specialA:OwnedResourceDefinition={ownerId:'special-owner',instanceId:'instance-a',sourceId:'feat:resource',slug:'fixture',maximum:3,recovery:'daily-preparations'};
const specialB:OwnedResourceDefinition={...specialA,instanceId:'instance-b',recovery:'none'};
const specialDefs=[specialA,specialB],specialId=ownedResourceId(specialA),specialIdB=ownedResourceId(specialB);
const specialInitial=reconcileOwnedResources([],specialA.ownerId,specialDefs);
assert.equal(specialInitial.length,2);
assert.notEqual(specialId,specialIdB);
assert.equal(spendOwnedResources(specialInitial,specialA.ownerId,specialDefs,[{id:specialId,amount:2},{id:specialId,amount:2}]).ok,false);
assert.equal(specialInitial[0].current,3);
const specialSpent=spendOwnedResources(specialInitial,specialA.ownerId,specialDefs,[{id:specialId,amount:2},{id:specialIdB,amount:1}]);
assert.ok(specialSpent.ok);
const specialCurrent=(entries:typeof specialInitial,id:string)=>entries.find(e=>e.id===id)?.current;
assert.equal(specialCurrent(specialSpent.entries,specialId),1);
assert.equal(specialCurrent(specialSpent.entries,specialIdB),2);
const specialRestored=recoverOwnedResources(JSON.parse(JSON.stringify(specialSpent.entries)),specialA.ownerId,specialDefs,{kind:'daily-preparations',actorId:specialA.ownerId});
assert.equal(specialCurrent(specialRestored,specialId),3);
assert.equal(specialCurrent(specialRestored,specialIdB),2);
assert.throws(()=>recoverOwnedResources(specialSpent.entries,specialA.ownerId,specialDefs,{kind:'daily-preparations',actorId:'foreign'}));
const specialExpanded=reconcileOwnedResources(specialSpent.entries,specialA.ownerId,[{...specialA,maximum:5},specialB]);
assert.equal(specialCurrent(specialExpanded,specialId),1);
assert.equal(reconcileOwnedResources(specialExpanded,specialA.ownerId,[{...specialA,maximum:0}])[0].current,0);
assert.deepEqual(reconcileOwnedResources(specialSpent.entries,specialA.ownerId,[specialB]),specialSpent.entries.filter(e=>e.id===specialIdB));
assert.throws(()=>spendOwnedResources(specialSpent.entries,specialA.ownerId,[specialB],[{id:specialId,amount:1}]));
assert.throws(()=>validateOwnedResources([...specialInitial,specialInitial[0]],specialA.ownerId));
assert.throws(()=>validateOwnedResources([{...specialInitial[0],id:'forged'}],specialA.ownerId));
