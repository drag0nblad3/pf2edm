import assert from 'node:assert/strict';
import {exposeAffliction,advanceAffliction,repeatPoisonExposure,type AfflictionDefinition} from '../src/lib/rules/effects/afflictions';
import {loseHp,grantTemporaryHp,expireTemporaryHp,healHp,resolveRecovery,setDrained,setDoomed,recoveryDC,type Vitality} from '../src/lib/rules/effects/vitality';
import {enterStance,leaveStance} from '../src/lib/rules/effects/stances';
const poison:AfflictionDefinition={id:'p',kind:'poison',onsetSeconds:6,maximumSeconds:60,stages:[{intervalSeconds:6,effectIds:['a']},{intervalSeconds:12,effectIds:['b']}]};
assert.equal(exposeAffliction(poison,'i',0,'success').state,null);
const initial=exposeAffliction(poison,'i',0,'failure');
assert.equal(initial.applyStage,undefined);
const repeated=repeatPoisonExposure(poison,initial.state!,'failure');
assert.equal(repeated.state!.stage,2);
assert.equal(repeated.state!.nextSaveAt,6);
const onset=advanceAffliction(poison,repeated.state!,6);
assert.equal(onset.applyStage,2);
assert.equal(onset.state!.nextSaveAt,18);
const capped=advanceAffliction(poison,onset.state!,18,'failure');
assert.equal(capped.applyStage,2);
assert.equal(capped.removeStageEffects,true);
assert.equal(advanceAffliction(poison,capped.state!,30,'criticalSuccess').state,null);
assert.equal(advanceAffliction(poison,capped.state!,66).reason,'expired');
const virulent={...poison,virulent:true,onsetSeconds:0};
const v1=exposeAffliction(virulent,'v',0,'criticalFailure').state!;
const held=advanceAffliction(virulent,v1,12,'success');
assert.equal(held.applyStage,undefined);
const v2=held.state!;
assert.equal(v2.stage,2);
assert.equal(advanceAffliction(virulent,v2,24,'success').state!.stage,1);
assert.equal(advanceAffliction(virulent,v1,12,'criticalSuccess').state!.stage,1);
const hp:Vitality={hp:20,maxHp:20,temporaryHp:0,dying:0,wounded:0,doomed:0,drained:0,dead:false};
const temp=grantTemporaryHp(hp,5,'a');
assert.equal(grantTemporaryHp(temp,3,'b').temporarySource,'a');
assert.equal(expireTemporaryHp(temp,'b').temporaryHp,5);
assert.equal(loseHp(temp,7).hp,18);
const dying=loseHp({...hp,wounded:1},20,true);
assert.equal(dying.dying,3);
assert.equal(recoveryDC(dying),13);
assert.equal(loseHp(dying,1).dead,true);
assert.equal(setDoomed(dying,1).dead,true);
assert.equal(healHp(dying,1).wounded,2);
assert.equal(resolveRecovery({...dying,dying:1},'success').wounded,2);
const drained=setDrained(hp,2,3);
assert.equal(drained.hp,14);
assert.equal(drained.maxHp,14);
assert.equal(setDrained(drained,0,3).hp,14);
assert.equal(setDrained(drained,0,3).maxHp,20);
const stance=enterStance({},'a',['effect-a'],1,true,true);
assert.ok(stance.ok);
if(stance.ok){
 assert.equal(enterStance(stance.state,'b',[],1,true,true).ok,false);
 const next=enterStance(stance.state,'b',['effect-b'],2,true,true);
 assert.ok(next.ok);
 if(next.ok)assert.deepEqual(next.removeEffectIds,['effect-a']);
 assert.deepEqual(leaveStance(stance.state,true).state,{});
}
console.log('Agent D lifecycle fixtures passed');


import {startSustainedDuration,renewSustainedDuration,advanceDuration,advanceEffects,isValidEffectDuration,type TimedEffect} from '../src/lib/rules/effects/durations';
import {settleEffectAction,type EffectActionRequest,type EffectActionBinding} from '../src/lib/rules/effects/effectActions';
const end=(actorId:string)=>({kind:'turn' as const,actorId,boundary:'end' as const});
const sustained=startSustainedDuration('caster',100,true);
assert.deepEqual(sustained,{kind:'sustained',actorId:'caster',remaining:2,expiresAtSeconds:700});
assert.equal(advanceDuration(sustained,end('other')),sustained);
assert.equal(advanceDuration(sustained,{kind:'turn',actorId:'caster',boundary:'start'}),sustained);
const nextTurn=advanceDuration(sustained,end('caster'))!;
assert.equal(nextTurn.kind,'sustained');
assert.equal(advanceDuration(nextTurn,end('caster')),null);
assert.equal(advanceDuration(startSustainedDuration('caster',100,false),end('caster')),null);
if(nextTurn.kind!=='sustained')throw Error('Expected sustained duration');
const renewed=renewSustainedDuration(nextTurn,'caster',106,true)!;
assert.equal(renewed.remaining,2);
assert.equal(renewed.expiresAtSeconds,700);
assert.equal(renewSustainedDuration(renewed,'caster',106,true),renewed);
assert.equal(renewSustainedDuration(renewed,'other',106,true),null);
assert.equal(renewSustainedDuration(renewed,'caster',106,false),null);
assert.equal(renewSustainedDuration(renewed,'caster',700,true),null);
assert.equal(advanceDuration(renewed,{kind:'time',nowSeconds:699}),renewed);
assert.equal(advanceDuration(renewed,{kind:'time',nowSeconds:700}),null);
assert.equal(startSustainedDuration('caster',100,true,60).expiresAtSeconds,160);
assert.throws(()=>startSustainedDuration('caster',100,true,0));
assert.equal(isValidEffectDuration({...sustained,remaining:3}),false);
assert.equal(isValidEffectDuration({...sustained,expiresAtSeconds:Infinity}),false);
assert.equal(isValidEffectDuration(JSON.parse(JSON.stringify(sustained))),true);
const active:TimedEffect[]=[{id:'cast-1',duration:nextTurn},{id:'cast-2',duration:sustained},{id:'fixed',duration:{kind:'elapsed',expiresAtSeconds:900}}];
const binding:EffectActionBinding={effectId:'cast-1',ownerId:'caster',dismissActors:['caster','target'],specialSustain:true};
const request:EffectActionRequest={effectId:'cast-1',actorId:'caster',action:'sustain',outcome:'completed',nowSeconds:106,duringOwnerTurn:true};
const success=settleEffectAction(active,request,binding);
assert.ok(success.ok);
if(success.ok){
 assert.deepEqual(success.active[0].duration,renewed);
 assert.equal(success.active[1],active[1]);
 assert.equal(success.specialSustain,true);
 assert.equal(success.removed.length,0);
 const repeat=settleEffectAction(success.active,request,binding);
 assert.ok(repeat.ok);
 if(repeat.ok)assert.equal(repeat.active,success.active);
}
assert.equal(active[0].duration,nextTurn);
const disruption=settleEffectAction(active,{...request,outcome:'disrupted'},binding);
assert.ok(disruption.ok);
if(disruption.ok){
 assert.deepEqual(disruption.removed.map(e=>e.id),['cast-1']);
 assert.deepEqual(disruption.active.map(e=>e.id),['cast-2','fixed']);
 assert.equal(disruption.specialSustain,false);
}
for(const [req,bind] of [
 [{...request,actorId:'other'},binding],
 [{...request,duringOwnerTurn:false},binding],
 [{...request,nowSeconds:700},binding],
 [{...request,effectId:'cast-2'},binding],
] as const){
 const rejected=settleEffectAction(active,req,bind);
 assert.equal(rejected.ok,false);
 assert.equal(rejected.active,active);
}
assert.equal(settleEffectAction([...active,active[0]],request,binding).ok,false);
assert.equal(settleEffectAction(active,{...request,action:'dismiss',actorId:'other'},binding).ok,false);
const dismissed=settleEffectAction(active,{...request,action:'dismiss',actorId:'target'},binding);
assert.ok(dismissed.ok);
if(dismissed.ok)assert.deepEqual(dismissed.removed.map(e=>e.id),['cast-1']);
const interruptedDismiss=settleEffectAction(active,{...request,action:'dismiss',outcome:'disrupted'},binding);
assert.ok(interruptedDismiss.ok);
if(interruptedDismiss.ok)assert.equal(interruptedDismiss.active,active);
const special=settleEffectAction(active,{...request,effectId:'fixed'},{...binding,effectId:'fixed'});
assert.ok(special.ok);
if(special.ok){assert.equal(special.active,active);assert.equal(special.specialSustain,true);}
assert.equal(settleEffectAction(active,{...request,effectId:'fixed'},{...binding,effectId:'fixed',specialSustain:false}).ok,false);
const expired=advanceEffects(active,{kind:'time',nowSeconds:700});
assert.deepEqual(expired.expired.map(e=>e.id),['cast-1','cast-2']);
assert.deepEqual(expired.active.map(e=>e.id),['fixed']);
console.log('Sustained durations and effect action settlement: independent clocks, exact occurrence, authorization, disruption, special benefits and dismiss passed.');


import {registerEffectGroup,appendEffectMembers,detachEffectMember,advanceEffectGroups,removeEffectGroup,settleGroupedEffectAction,validateEffectGroups,type EffectGroup,type EffectMember} from '../src/lib/rules/effects/effectGroups';
const member:EffectMember={kind:'condition',entityId:'target',occurrenceId:'condition-1'};
const modifier:EffectMember={kind:'modifier',entityId:'target',occurrenceId:'modifier-1'};
const summon:EffectMember={kind:'summon',entityId:'summoned-actor',occurrenceId:'summon-1'};
const firstGroup:EffectGroup={id:'cast-1',ownerId:'caster',sourceId:'spell-family',duration:nextTurn,members:[member,modifier]};
const secondGroup:EffectGroup={id:'cast-2',ownerId:'caster',sourceId:'spell-family',duration:sustained,members:[{...member,occurrenceId:'condition-2'}]};
const groups=registerEffectGroup(registerEffectGroup([],firstGroup),secondGroup);
assert.equal(validateEffectGroups(groups),undefined);
assert.throws(()=>registerEffectGroup(groups,firstGroup));
assert.throws(()=>registerEffectGroup(groups,{...firstGroup,id:'cast-3'}));
assert.throws(()=>registerEffectGroup(groups,{...firstGroup,id:'cast-3',members:[{...member,occurrenceId:''}]}));
const expanded=appendEffectMembers(groups,'cast-1',[summon]);
assert.equal(expanded[0].members.length,3);
assert.equal(expanded[0].duration,groups[0].duration);
assert.equal(groups[0].members.length,2);
assert.throws(()=>appendEffectMembers(groups,'cast-1',[secondGroup.members[0]]));
assert.throws(()=>appendEffectMembers(groups,'unknown',[summon]));
const detached=detachEffectMember(expanded,'cast-1',modifier);
assert.deepEqual(detached[0].members,[member,summon]);
assert.equal(detached[1],expanded[1]);
const advancedGroups=advanceEffectGroups(expanded,end('caster'));
assert.deepEqual(advancedGroups.active.map(g=>g.id),['cast-2']);
assert.deepEqual(advancedGroups.cleanup,[{groupId:'cast-1',ownerId:'caster',sourceId:'spell-family',reason:'expired',members:[member,modifier,summon]}]);
assert.equal(advanceEffectGroups(advancedGroups.active,end('other')).cleanup.length,0);
assert.equal(removeEffectGroup(groups,'cast-1','other').active,groups);
assert.equal(removeEffectGroup(groups,'cast-1','caster').cleanup[0].reason,'removed');
assert.equal(removeEffectGroup(groups,'spell-family','caster').cleanup.length,0);
const sustainedGroup=settleGroupedEffectAction(expanded,request,binding);
assert.ok(sustainedGroup.ok);
if(sustainedGroup.ok){
 assert.equal(sustainedGroup.cleanup.length,0);
 assert.deepEqual(sustainedGroup.active[0].duration,renewed);
 assert.deepEqual(sustainedGroup.active[0].members,[member,modifier,summon]);
}
const disruptedGroup=settleGroupedEffectAction(expanded,{...request,outcome:'disrupted'},binding);
assert.ok(disruptedGroup.ok);
if(disruptedGroup.ok){
 assert.equal(disruptedGroup.cleanup[0].reason,'disrupted');
 assert.deepEqual(disruptedGroup.active.map(g=>g.id),['cast-2']);
 assert.deepEqual(disruptedGroup.cleanup[0].members,[member,modifier,summon]);
}
const dismissedGroup=settleGroupedEffectAction(expanded,{...request,action:'dismiss',actorId:'target'},binding);
assert.ok(dismissedGroup.ok);
if(dismissedGroup.ok)assert.equal(dismissedGroup.cleanup[0].reason,'dismissed');
assert.equal(settleGroupedEffectAction(groups,request,{...binding,ownerId:'other'}).ok,false);
assert.equal(settleGroupedEffectAction(groups,{...request,action:'dismiss',actorId:'other'},binding).ok,false);
assert.equal(validateEffectGroups(JSON.parse(JSON.stringify(expanded))),undefined);
const elapsedGroup=registerEffectGroup([],{...firstGroup,duration:{kind:'elapsed',expiresAtSeconds:60}});
assert.equal(advanceEffectGroups(elapsedGroup,{kind:'time',nowSeconds:59}).cleanup.length,0);
assert.equal(advanceEffectGroups(elapsedGroup,{kind:'time',nowSeconds:60}).cleanup.length,1);
console.log('Effect groups: occurrence ownership, independent membership, expiry, exact cleanup, Sustain/Dismiss and checkpoint round-trip passed.');


import type {SpellEntry,SpellSaveOutcomes} from '../src/types/pf2e';
import {availableCastCosts,resolveCastVariant,validateCastVariants} from '../src/lib/rules/integration/spellCastVariants';
const emptyOutcome={damageMultiplier:0 as const,conditions:[]};
const variantOutcomes:SpellSaveOutcomes={criticalSuccess:emptyOutcome,success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
const variantSpell:SpellEntry={id:'variant-fixture',name:'Synthetic Variant',rank:2,actions:'variable',tradition:'arcane',targetType:'singleEnemy',rangeFt:30,damageFormula:'1d6',damageType:'fire',description:'Synthetic test',ruleStatus:'custom',traits:['manipulate'],castVariants:{rank:2,variants:[
 {actions:1,targetType:'singleAlly',rangeFt:5,healFormula:'2d8'},
 {actions:3,targetType:'aoeBurst',rangeFt:60,areaRadiusFt:15,saveType:'reflex',damageFormula:'4d6',damageType:'fire',saveOutcomes:variantOutcomes},
]}};
assert.deepEqual(availableCastCosts(variantSpell,3),[1,3]);
assert.equal(validateCastVariants(variantSpell,3),undefined);
const healVariant=resolveCastVariant(variantSpell,1,3);
assert.ok(healVariant.ok);
if(healVariant.ok){
 assert.equal(healVariant.spell.actions,1);
 assert.equal(healVariant.spell.rangeFt,5);
 assert.equal(healVariant.spell.healFormula,'2d8');
 assert.equal(healVariant.spell.damageFormula,undefined);
 assert.equal(healVariant.spell.castVariants,undefined);
 assert.equal(healVariant.spell.id,variantSpell.id);
 assert.deepEqual(healVariant.spell.traits,variantSpell.traits);
}
const areaVariant=resolveCastVariant(variantSpell,3,3);
assert.ok(areaVariant.ok);
if(areaVariant.ok){
 assert.equal(areaVariant.spell.areaRadiusFt,15);
 assert.equal(areaVariant.spell.saveType,'reflex');
 assert.equal(areaVariant.spell.damageFormula,'4d6');
 assert.equal(areaVariant.spell.healFormula,undefined);
 assert.deepEqual(areaVariant.spell.saveOutcomes,variantOutcomes);
}
assert.equal(resolveCastVariant(variantSpell,2,3).ok,false);
assert.equal(resolveCastVariant({...variantSpell,rank:3},1,5).ok,false);
assert.equal(resolveCastVariant({...variantSpell,rank:0,isCantrip:true},1,5).ok,false);
assert.deepEqual(availableCastCosts({...variantSpell,rank:0,isCantrip:true},3),[1,3]);
assert.equal(variantSpell.damageFormula,'1d6');
for(const malformed of [
 {...variantSpell.castVariants!,variants:[]},
 {...variantSpell.castVariants!,variants:[variantSpell.castVariants!.variants[0],variantSpell.castVariants!.variants[0]]},
 {rank:2,variants:[{actions:1,targetType:'aoeBurst',rangeFt:30,saveType:'reflex',saveOutcomes:variantOutcomes}]},
 {rank:2,variants:[{actions:1,targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:'2d6',damageType:'fire'}]},
 {rank:2,variants:[{actions:1,targetType:'singleEnemy',rangeFt:30,isSpellAttack:true,damageFormula:'@actor.level',damageType:'fire'}]},
 {rank:2,variants:[{actions:1,targetType:'singleAlly',rangeFt:5,healFormula:'2d8',unknown:true}]},
]){
 const invalid={...variantSpell,castVariants:malformed as SpellEntry['castVariants']};
 assert.ok(validateCastVariants(invalid,3));
 assert.deepEqual(availableCastCosts(invalid,3),[]);
}
assert.deepEqual(availableCastCosts({...variantSpell,castVariants:undefined,actions:2},3),[2]);
assert.deepEqual(availableCastCosts({...variantSpell,castVariants:undefined,name:'Heal Animal'},3),[1,2]);
assert.equal(resolveCastVariant({...variantSpell,castVariants:undefined,actions:2},1,3).ok,false);
console.log('Explicit cast variants: exact action count, rank, replacement semantics, invalid definitions and legacy costs passed.');


import {planCastExecution} from '../src/lib/rules/integration/spellCastResources';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellcasterProfile} from '../src/types/pf2e';
const variantCasterProfile:SpellcasterProfile={name:'Variant tester',tradition:'arcane',castingType:'spontaneous',ability:'cha',attackBonus:9,spellDC:19,slotsMax:{2:1,3:1},slotsUsed:{},spells:[variantSpell],signatureSpells:[variantSpell.name]};
const variantCaster={id:'variant-caster',level:5,spellcasters:[variantCasterProfile]};
const variantOption=buildCastOptions(variantCaster)[0];
const variantSelection={actorId:variantCaster.id,optionKey:variantOption.key,rank:2,actionCost:3 as const};
const execution=planCastExecution(variantCaster,variantSelection);
assert.ok(execution.ok);
if(execution.ok){
 assert.equal(execution.spell.targetType,'aoeBurst');
 assert.equal(execution.spell.actions,3);
 assert.equal(execution.spell.damageFormula,'4d6');
 assert.equal(execution.resources.spellcasters?.[0].slotsUsed[2],1);
 assert.equal(planCastExecution({...variantCaster,...execution.resources},variantSelection).ok,false);
}
const healingExecution=planCastExecution(variantCaster,{...variantSelection,actionCost:1});
assert.ok(healingExecution.ok);
if(healingExecution.ok)assert.equal(healingExecution.spell.healFormula,'2d8');
const illegalExecution=planCastExecution(variantCaster,{...variantSelection,actionCost:2});
assert.equal(illegalExecution.ok,false);
assert.equal('resources' in illegalExecution,false);
const staleRankExecution=planCastExecution(variantCaster,{...variantSelection,rank:3});
assert.equal(staleRankExecution.ok,false);
assert.equal('resources' in staleRankExecution,false);
assert.deepEqual(variantCasterProfile.slotsUsed,{});
console.log('Live cast execution plan: selected variant, slot debit, stale rank and unsupported action cost passed.');


import {resolveSpellRankProfile,materializeSpellRankProfile} from '../src/lib/rules/integration/spellRankProfiles';
import {heightenSpell} from '../src/lib/spellcasting';
const rankProfileSpell:SpellEntry={...variantSpell,rank:2,castVariants:undefined,rankProfiles:[
 {rank:2,mode:'fixed',variants:[{actions:2,targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:'2d6',damageType:'fire',saveOutcomes:variantOutcomes}]},
 {rank:3,mode:'variable',variants:[
  {actions:1,targetType:'singleAlly',rangeFt:5,healFormula:'3d8'},
  {actions:3,targetType:'aoeBurst',rangeFt:60,areaRadiusFt:20,saveType:'reflex',damageFormula:'6d6',damageType:'fire',saveOutcomes:variantOutcomes}
 ]},
 {rank:4,mode:'fixed',variants:[{actions:2,targetType:'multiEnemy',targetCount:{min:2,max:4,pairwiseWithinFt:15},rangeFt:90,saveType:'will',saveOutcomes:variantOutcomes}]}
]};
const rankTwo=materializeSpellRankProfile(rankProfileSpell,2);
assert.equal(rankTwo.actions,2);
assert.equal(rankTwo.damageFormula,'2d6');
assert.equal(rankTwo.castVariants,undefined);
const rankThree=heightenSpell(rankTwo,3);
assert.equal(rankThree.actions,'variable');
assert.deepEqual(availableCastCosts(rankThree,5),[1,3]);
assert.equal(rankThree.castVariants?.rank,3);
const rankThreeBurst=resolveCastVariant(rankThree,3,5);
assert.ok(rankThreeBurst.ok);
if(rankThreeBurst.ok){
 assert.equal(rankThreeBurst.spell.areaRadiusFt,20);
 assert.equal(rankThreeBurst.spell.damageFormula,'6d6');
 assert.equal(rankThreeBurst.spell.healFormula,undefined);
}
const rankFour=heightenSpell(rankThree,4);
assert.equal(rankFour.saveType,'will');
assert.equal(rankFour.damageFormula,undefined);
assert.equal(rankFour.areaRadiusFt,undefined);
assert.equal(rankFour.healFormula,undefined);
assert.deepEqual(rankFour.targetCount,{min:2,max:4,pairwiseWithinFt:15});
assert.equal(rankFour.id,rankProfileSpell.id);
assert.equal(rankFour.rankProfiles,rankProfileSpell.rankProfiles);
const missingRank=heightenSpell(rankFour,5);
assert.deepEqual(availableCastCosts(missingRank,9),[]);
assert.equal(resolveSpellRankProfile(rankFour,5).ok,false);
assert.equal(heightenSpell(missingRank,2).damageFormula,'2d6');
assert.equal(resolveSpellRankProfile({...rankProfileSpell,rankProfiles:[...rankProfileSpell.rankProfiles!,rankProfileSpell.rankProfiles![0]]},2).ok,false);
assert.equal(resolveSpellRankProfile({...rankProfileSpell,rankProfiles:[...rankProfileSpell.rankProfiles!,{rank:5,mode:'fixed',variants:[]}]},2).ok,false);
assert.equal(rankProfileSpell.damageFormula,'1d6');
const rankProfileCaster={...variantCaster,spellcasters:[{...variantCasterProfile,spells:[rankProfileSpell],signatureSpells:[rankProfileSpell.name],slotsMax:{2:1,3:1,4:1,5:1}}]};
const rankProfileOption=buildCastOptions(rankProfileCaster)[0];
const higherRankPlan=planCastExecution(rankProfileCaster,{actorId:rankProfileCaster.id,optionKey:rankProfileOption.key,rank:3,actionCost:3});
assert.ok(higherRankPlan.ok);
if(higherRankPlan.ok){
 assert.equal(higherRankPlan.spell.damageFormula,'6d6');
 assert.equal(higherRankPlan.resources.spellcasters?.[0].slotsUsed[3],1);
}
const absentRankPlan=planCastExecution(rankProfileCaster,{actorId:rankProfileCaster.id,optionKey:rankProfileOption.key,rank:5,actionCost:2});
assert.equal(absentRankPlan.ok,false);
assert.equal('resources' in absentRankPlan,false);
const autoRankCantrip={...rankProfileSpell,rank:0,isCantrip:true};
const cantripProjection=materializeSpellRankProfile(autoRankCantrip,4);
assert.equal(cantripProjection.rank,0);
assert.equal(cantripProjection.rangeFt,90);
assert.deepEqual(availableCastCosts(cantripProjection,7),[2]);
console.log('Reviewed rank profiles: fixed and variable costs, complete replacement, auto-heightening projection, exact ranks, resource planning and fail-closed missing rows passed.');

import {afflictionBoundaryRequiresSave,planAfflictionBoundary,type ReviewedAffliction,type AfflictionBoundary} from '../src/lib/rules/integration/afflictionComposition';
const reviewAffliction:ReviewedAffliction={definition:{id:'fixture-affliction',kind:'poison',onsetSeconds:6,maximumSeconds:24,stages:[{intervalSeconds:6,effectIds:['damage','clumsy','lingering']},{intervalSeconds:6,effectIds:['damage','clumsy']}]},effects:[{effectId:'damage',lifetime:'instant'},{effectId:'clumsy',lifetime:'stage-bound'},{effectId:'lingering',lifetime:'independent'}]};
const exposure:AfflictionBoundary={kind:'expose',instanceId:'exposure-1',ownerId:'poisoner',recipientId:'victim',nowSeconds:0};
assert.equal(afflictionBoundaryRequiresSave(reviewAffliction,exposure,[]),true);
assert.throws(()=>planAfflictionBoundary(reviewAffliction,exposure,[]),/save degree/);
const afflictionOnset=planAfflictionBoundary(reviewAffliction,exposure,[],'failure');
assert.ok(afflictionOnset.next?.lifecycle.onsetPending);
assert.deepEqual(afflictionOnset.apply,[]);
const onsetBoundary:AfflictionBoundary={kind:'advance',occurrence:afflictionOnset.next!,nowSeconds:6};
assert.equal(afflictionBoundaryRequiresSave(reviewAffliction,onsetBoundary,[]),false);
const entry=planAfflictionBoundary(reviewAffliction,onsetBoundary,[]);
assert.deepEqual(entry.apply.map(e=>e.lifetime),['instant','stage-bound','independent']);
assert.ok(entry.stageGroupId);
const stageGroup:EffectGroup={id:entry.stageGroupId!,ownerId:'poisoner',sourceId:'fixture-affliction',duration:{kind:'until-removed'},members:[{kind:'condition',entityId:'victim',occurrenceId:'stage-clumsy'}]};
const independentGroup:EffectGroup={...stageGroup,id:'independent-group',members:[{kind:'condition',entityId:'victim',occurrenceId:'independent-condition'}]};
const stageGroups=[stageGroup,independentGroup];
const stageSnapshot=JSON.stringify(stageGroups);
const laterBoundary:AfflictionBoundary={kind:'advance',occurrence:entry.next!,nowSeconds:12};
assert.equal(afflictionBoundaryRequiresSave(reviewAffliction,laterBoundary,stageGroups),true);
const progressed=planAfflictionBoundary(reviewAffliction,laterBoundary,stageGroups,'failure');
assert.equal(progressed.next?.lifecycle.stage,2);
assert.deepEqual(progressed.removeGroup,{groupId:stageGroup.id,ownerId:'poisoner'});
assert.ok(progressed.stageGroupId!==stageGroup.id);
assert.deepEqual(progressed.apply.map(e=>e.effectId),['damage','clumsy']);
assert.equal(JSON.stringify(stageGroups),stageSnapshot);
assert.throws(()=>planAfflictionBoundary(reviewAffliction,{...laterBoundary,nowSeconds:13},stageGroups,'failure'),/Earlier affliction boundary/);
assert.throws(()=>planAfflictionBoundary(reviewAffliction,laterBoundary,[{...stageGroup,ownerId:'foreign'}],'failure'),/Unbound/);
assert.throws(()=>planAfflictionBoundary(reviewAffliction,laterBoundary,[],'failure'),/Unbound/);
assert.throws(()=>planAfflictionBoundary(reviewAffliction,{...laterBoundary,nowSeconds:11},stageGroups,'failure'),/save degree/);
const recover=planAfflictionBoundary(reviewAffliction,laterBoundary,stageGroups,'criticalSuccess');
assert.equal(recover.next,null);
assert.equal(recover.removeGroup?.groupId,stageGroup.id);
assert.deepEqual(recover.apply,[]);
const repeatExposure:AfflictionBoundary={kind:'repeat-poison',occurrence:entry.next!,nowSeconds:9};
const repeatPlan=planAfflictionBoundary(reviewAffliction,repeatExposure,stageGroups,'failure');
assert.equal(repeatPlan.next?.lifecycle.nextSaveAt,12);
assert.equal(repeatPlan.next?.lifecycle.startedAt,0);
assert.equal(repeatPlan.next?.lifecycle.stage,2);
assert.equal(repeatPlan.removeGroup?.groupId,stageGroup.id);
assert.throws(()=>planAfflictionBoundary(reviewAffliction,{...repeatExposure,nowSeconds:12},stageGroups,'failure'),/scheduled boundary/);
const shortReview:ReviewedAffliction={...reviewAffliction,definition:{...reviewAffliction.definition,maximumSeconds:4}};
const shortBoundary:AfflictionBoundary={kind:'advance',occurrence:entry.next!,nowSeconds:10};
assert.equal(afflictionBoundaryRequiresSave(shortReview,shortBoundary,stageGroups),false);
const expiration=planAfflictionBoundary(shortReview,shortBoundary,stageGroups);
assert.equal(expiration.reason,'expired');
assert.equal(expiration.removeGroup?.groupId,stageGroup.id);
assert.throws(()=>planAfflictionBoundary({...reviewAffliction,effects:reviewAffliction.effects.slice(0,1)},exposure,[],'failure'),/Incomplete stage/);
console.log('Affliction composition: exact scheduled saves, onset, repeat poison, expiry, independent lifetime and group removal intents passed.');

import {bindReviewedActivityChild,prepareReviewedActivityChild,type ReviewedActivityBinding} from '../src/lib/rules/integration/activityChildBinding';
import {createActivity,startActivityStep,finishActivityStep} from '../src/lib/rules/resolution/activities.mjs';
import {ActionResolver,type ResolverPorts} from '../src/lib/rules/core/actionResolver';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import type {ActionDefinition,ActionInstance,RuleSource} from '../src/lib/rules/core/contracts';
const activitySource:RuleSource={id:'fixture-activity',kind:'basic',name:'Synthetic activity'};
const parentDef:ActionDefinition={id:'fixture:parent',source:activitySource,automation:'automated',traits:{action:[{id:'attack'}]},target:{min:0,max:0,kind:'none'},costs:[{id:'parent-cost',resource:'actions',amount:2}],effects:[]};
const childDef:ActionDefinition={id:'fixture:child',source:activitySource,automation:'automated',traits:{action:[{id:'manipulate'}]},target:{min:1,max:1,kind:'creature'},costs:[{id:'child-action',resource:'actions',amount:1},{id:'child-charge',resource:'charge',amount:1}],effects:[]};
const activityRegistry=new RuleRegistry();
activityRegistry.registerAction(parentDef);
activityRegistry.registerAction(childDef);
type ActivityFixtureState={charges:number;parentPaid:boolean};
const childPorts:ResolverPorts<ActivityFixtureState>={
 context:(_state,d,r)=>({actorId:r.actorId,targetIds:r.targetIds,source:d.source,actionId:d.id,traits:d.traits,options:[],facts:{}}),
 authorizeChild:(state,invocation)=>state.parentPaid&&invocation.request.targetIds[0]==='recipient'?[]:[{code:'not-authorized',ruleId:invocation.request.actionId,message:'Parent debit or target missing'}],
 validate:(state,a)=>a.costs.some(c=>c.resource==='charge'&&c.amount>state.charges)?[{code:'charge',ruleId:a.definition.id,message:'Charge unavailable'}]:[],
 pay:()=>[],mutate:state=>state,onStart:()=>({status:'continue',changes:[],events:[],trace:[]}),resolve:()=>({changes:[],events:[],trace:[]})
};
const activityResolver=new ActionResolver(activityRegistry,childPorts);
const activityReview:ReviewedActivityBinding={parentActionId:parentDef.id,plan:{id:'fixture',mapTiming:'sequential',steps:[{actionId:childDef.id,binding:{weapon:'first'}},{actionId:childDef.id,optional:true,binding:{weapon:'second'}}]},coveredActionCostIds:[['child-action'],['child-action']]};
const parentInstance:ActionInstance={id:'activity-root',rootId:'activity-root',actionId:parentDef.id,actorId:'owner',mode:'ordinary'};
const begunActivity=startActivityStep(createActivity(activityReview.plan,parentInstance.id),0);
const activityFixture={charges:1,parentPaid:true};
const childSelection={targetIds:['recipient']};
const firstBinding=bindReviewedActivityChild(begunActivity.activity,1,parentInstance,activityReview,childSelection);
assert.equal(firstBinding.request.id,begunActivity.child.instanceId);
const firstPrepared=prepareReviewedActivityChild(activityResolver,activityFixture,begunActivity.activity,1,parentInstance,activityReview,childSelection);
assert.ok(firstPrepared.allowed);
assert.deepEqual(firstPrepared.action?.costs.map(c=>c.id),['child-charge']);
assert.deepEqual(firstPrepared.action?.context.traits.action,[{id:'manipulate'}]);
assert.equal(firstPrepared.action?.context.instance?.parentId,parentInstance.id);
assert.equal(firstPrepared.action?.context.instance?.rootId,parentInstance.rootId);
assert.equal(prepareReviewedActivityChild(activityResolver,{...activityFixture,parentPaid:false},begunActivity.activity,1,parentInstance,activityReview,childSelection).allowed,false);
assert.equal(prepareReviewedActivityChild(activityResolver,{...activityFixture,charges:0},begunActivity.activity,1,parentInstance,activityReview,childSelection).allowed,false);
assert.equal(prepareReviewedActivityChild(activityResolver,activityFixture,begunActivity.activity,1,parentInstance,{...activityReview,coveredActionCostIds:[['child-charge'],['child-action']]},childSelection).allowed,false);
assert.equal(prepareReviewedActivityChild(activityResolver,activityFixture,begunActivity.activity,0,parentInstance,activityReview,childSelection).allowed,false);
assert.equal(prepareReviewedActivityChild(activityResolver,activityFixture,begunActivity.activity,1,parentInstance,activityReview,{targetIds:['other']}).allowed,false);
const activityFinished=finishActivityStep(begunActivity.activity,1,begunActivity.child.instanceId,'completed',0);
const secondBegun=startActivityStep(activityFinished.activity,2);
const secondBinding=bindReviewedActivityChild(JSON.parse(JSON.stringify(secondBegun.activity)),3,parentInstance,activityReview,childSelection);
assert.equal(secondBinding.request.id,secondBegun.child.instanceId);
assert.notEqual(secondBinding.request.id,firstBinding.request.id);
const forgedActivity={...secondBegun.activity,outcomes:[{instanceId:'wrong',actionId:childDef.id,outcome:'completed'}]};
assert.throws(()=>bindReviewedActivityChild(forgedActivity,3,parentInstance,activityReview,childSelection),/outcome prefix/);
const nestedParent:ActionInstance={...parentInstance,id:'nested-parent',parentId:parentInstance.id,mode:'subordinate'};
const nestedStarted=startActivityStep(createActivity(activityReview.plan,nestedParent.id),0);
const nestedPrepared=prepareReviewedActivityChild(activityResolver,activityFixture,nestedStarted.activity,1,nestedParent,activityReview,childSelection);
assert.ok(nestedPrepared.allowed);
assert.equal(nestedPrepared.action?.context.instance?.rootId,parentInstance.id);
assert.equal(nestedPrepared.action?.context.instance?.parentId,nestedParent.id);
assert.deepEqual(activityFixture,{charges:1,parentPaid:true});
console.log('Reviewed child binding: native activity identity, scoped cost waiver, child traits, authorization, stale continuations and nested root identity passed.');

// Source: pinned Strong-Blooded Dwarf heritage UV2sABrTC5teOXTE.
const strongDwarf={id:'strong',ancestry:'Dwarf',heritage:'Strong-Blooded Dwarf',level:3};
const poisonStages=[1,2,3,4,5].map(()=>({intervalSeconds:6,effectIds:[]}));
const strongReview:ReviewedAffliction={definition:{id:'strong-poison',kind:'poison',stages:poisonStages},effects:[]};
const strongState={instanceId:'ongoing',definitionId:'strong-poison',stage:4,onsetPending:false,startedAt:0,nextSaveAt:6,consecutiveSuccesses:0};
const strongBoundary:AfflictionBoundary={kind:'advance',nowSeconds:6,occurrence:{ownerId:'foe',recipientId:'comb-pc-strong',lifecycle:strongState}};
const strongPlan=(degree:'success'|'criticalSuccess'|'failure'|'criticalFailure',virulent=false,party=[strongDwarf])=>planAfflictionBoundary({...strongReview,definition:{...strongReview.definition,virulent}},strongBoundary,[],degree,party);
assert.equal(strongPlan('success').next?.lifecycle.stage,2);
assert.equal(strongPlan('criticalSuccess').next?.lifecycle.stage,1);
assert.equal(strongPlan('success',true).next?.lifecycle.stage,3);
assert.equal(strongPlan('success',true).next?.lifecycle.consecutiveSuccesses,0);
assert.equal(strongPlan('criticalSuccess',true).next?.lifecycle.stage,2);
assert.equal(strongPlan('failure').next?.lifecycle.stage,5);
assert.equal(strongPlan('criticalFailure').next?.lifecycle.stage,5);
assert.equal(strongPlan('success',false,[]).next?.lifecycle.stage,3);
assert.equal(strongPlan('success',true,[]).next?.lifecycle.stage,4);
for(const party of [[{...strongDwarf,ancestry:'Human'}],[{...strongDwarf,heritage:'Rock Dwarf'}],[{...strongDwarf,id:'foe'}],[strongDwarf,strongDwarf]]){
 assert.equal(strongPlan('success',false,party).next?.lifecycle.stage,3);
}
assert.equal(planAfflictionBoundary({...strongReview,definition:{...strongReview.definition,kind:'disease'}},strongBoundary,[],'success',[strongDwarf]).next?.lifecycle.stage,3);
assert.equal(planAfflictionBoundary(strongReview,{kind:'expose',instanceId:'new',ownerId:'foe',recipientId:'comb-pc-strong',nowSeconds:0},[],'success',[strongDwarf]).reason,'resisted');
assert.equal(planAfflictionBoundary(strongReview,{kind:'repeat-poison',nowSeconds:3,occurrence:strongBoundary.occurrence},[],'success',[strongDwarf]).next?.lifecycle.stage,4);
assert.equal(planAfflictionBoundary(strongReview,{...strongBoundary,occurrence:{...strongBoundary.occurrence,lifecycle:{...strongState,stage:2}}},[],'success',[strongDwarf]).reason,'recovered');
console.log('Strong-Blooded Dwarf poison recovery and recipient authority regressions passed.');

import {stabilizeVitality} from '../src/lib/rules/effects/vitality';
assert.equal(loseHp(temp,2).temporarySource,'a');
assert.equal(loseHp(temp,5).temporarySource,undefined);
const heroStabilized=stabilizeVitality(dying);
assert.equal(heroStabilized.dying,0);
assert.equal(heroStabilized.hp,dying.hp);
assert.equal(heroStabilized.wounded,dying.wounded);
const alreadyDead={...dying,dead:true};
assert.equal(stabilizeVitality(alreadyDead),alreadyDead);

import {startTurnSustainClock,advanceTurnSustainClock,renewTurnSustainClock} from '../src/lib/rules/effects/durations';
const clockStart=(actorId:string)=>({kind:'turn' as const,actorId,boundary:'start' as const});
let bounded=startTurnSustainClock('caster',4);
assert.equal(advanceTurnSustainClock(bounded,end('other')),bounded);
bounded=advanceTurnSustainClock(bounded,end('caster'))!;
assert.deepEqual(bounded,{ownerId:'caster',remainingEnds:1,maximumStartsRemaining:4});
assert.equal(advanceTurnSustainClock(bounded,end('caster')),null,'missed renewal');
for(let remaining=3;remaining>=1;remaining--){
 bounded=advanceTurnSustainClock(bounded,clockStart('caster'))!;
 assert.equal(bounded.maximumStartsRemaining,remaining);
 assert.equal(renewTurnSustainClock(bounded,'another'),null);
 bounded=renewTurnSustainClock(bounded,'caster')!;
 assert.equal(bounded.maximumStartsRemaining,remaining,'renewal must not extend the cap');
 assert.equal(renewTurnSustainClock(bounded,'caster'),bounded);
 bounded=advanceTurnSustainClock(bounded,end('caster'))!;
}
assert.equal(advanceTurnSustainClock(bounded,clockStart('caster')),null,'expire at start following final usable round');
assert.throws(()=>startTurnSustainClock('caster',0));

// Turn-capped native effects share the compiled lifecycle settlement; elapsed
// effects still refuse requests without an authoritative time.
const boundedGroup={id:'native-cast',ownerId:'caster',sourceId:'spell-source',members:[member],duration:{kind:'sustained-turn' as const,ownerId:'caster',remainingEnds:1 as const,maximumStartsRemaining:3}};
const boundedRequest:EffectActionRequest={effectId:boundedGroup.id,actorId:'caster',action:'sustain',outcome:'completed',duringOwnerTurn:true};
const boundedBinding={effectId:boundedGroup.id,ownerId:'caster',dismissActors:['caster']};
const boundedRenew=settleGroupedEffectAction([boundedGroup],boundedRequest,boundedBinding);
assert.ok(boundedRenew.ok);
if(boundedRenew.ok){
 assert.deepEqual(boundedRenew.active[0].duration,{...boundedGroup.duration,remainingEnds:2});
 assert.equal(advanceEffectGroups(boundedRenew.active,end('caster')).active.length,1);
}
assert.equal(settleGroupedEffectAction([boundedGroup],{...boundedRequest,actorId:'other'},boundedBinding).ok,false);
const boundedBreak=settleGroupedEffectAction([boundedGroup],{...boundedRequest,outcome:'disrupted'},boundedBinding);
assert.ok(boundedBreak.ok);
if(boundedBreak.ok)assert.equal(boundedBreak.cleanup[0].reason,'disrupted');
assert.equal(settleEffectAction(active,{...request,nowSeconds:undefined},binding).ok,false);


// Shared definition-time scheduling; compiled and scoped effects use the
// same persisted duration and existing boundary advancement.
import {bindDurationTemplate,durationTemplateIssue,type DurationBindingContext} from '../src/lib/rules/effects/durationBinding';
const bindingContext:DurationBindingContext={originId:'caster',recipientId:'target',clock:{kind:'combat',encounterId:'enc',turnOwnerId:'caster',phase:'during-turn',nowSeconds:100}};
const elapsedContext:DurationBindingContext={originId:'caster',recipientId:'target',clock:{kind:'elapsed',nowSeconds:100}};
const recipientEnd=bindDurationTemplate({kind:'actor-boundary',subject:'recipient',boundary:'end',occurrences:2},bindingContext);
assert.deepEqual(recipientEnd,{kind:'turns',actorId:'target',boundary:'end',remaining:2});
assert.equal(advanceDuration(recipientEnd,end('caster')),recipientEnd);
assert.equal(advanceDuration(advanceDuration(recipientEnd,end('target'))!,end('target')),null);
const nextDaily=bindDurationTemplate({kind:'daily-preparations',subject:'recipient'},elapsedContext);
assert.equal(advanceDuration(nextDaily,{kind:'daily-preparations',actorId:'caster'}),nextDaily);
assert.equal(advanceDuration(nextDaily,{kind:'daily-preparations',actorId:'target'}),null);
const deadline=bindDurationTemplate({kind:'elapsed',seconds:60},bindingContext);
assert.deepEqual(deadline,bindDurationTemplate({kind:'elapsed',seconds:60},elapsedContext));
assert.equal(advanceDuration(deadline,{kind:'time',nowSeconds:159}),deadline);
assert.equal(advanceDuration(deadline,{kind:'time',nowSeconds:160}),null);
assert.deepEqual(bindDurationTemplate({kind:'origin-start-or-elapsed',rounds:10,seconds:60},elapsedContext),deadline);
assert.deepEqual(bindDurationTemplate({kind:'origin-start-or-elapsed',rounds:10,seconds:60},bindingContext),{kind:'turns',actorId:'caster',boundary:'start',remaining:10});
const encounterClock=bindDurationTemplate({kind:'encounter'},bindingContext);
assert.equal(advanceDuration(encounterClock,{kind:'encounter-end',encounterId:'other'}),encounterClock);
assert.equal(advanceDuration(encounterClock,{kind:'encounter-end',encounterId:'enc'}),null);
const otherTurn:DurationBindingContext={...bindingContext,clock:{kind:'combat',encounterId:'enc',turnOwnerId:'target',phase:'during-turn',nowSeconds:100}};
const offTurn=bindDurationTemplate({kind:'sustained',maximumSeconds:600},otherTurn);
assert.deepEqual(offTurn,startSustainedDuration('caster',100,false));
assert.equal(advanceDuration(offTurn,end('caster')),null);
const roundOnly:DurationBindingContext={...bindingContext,clock:{kind:'combat',encounterId:'enc',turnOwnerId:'caster',phase:'during-turn',turnCapOnly:true}};
assert.deepEqual(bindDurationTemplate({kind:'sustained',maximumSeconds:60},roundOnly),{kind:'sustained-turn',ownerId:'caster',remainingEnds:2,maximumStartsRemaining:10});
assert.throws(()=>bindDurationTemplate({kind:'elapsed',seconds:60},roundOnly));
assert.throws(()=>bindDurationTemplate({kind:'actor-boundary',subject:'origin',boundary:'start',occurrences:1},elapsedContext));
assert.throws(()=>bindDurationTemplate({kind:'encounter'},elapsedContext));
assert.throws(()=>bindDurationTemplate({kind:'sustained',maximumSeconds:61},roundOnly));
assert.throws(()=>bindDurationTemplate({kind:'elapsed',seconds:Number.MAX_SAFE_INTEGER},elapsedContext));
assert.ok(durationTemplateIssue({kind:'actor-boundary',subject:'other',boundary:'end',occurrences:1}));
assert.ok(durationTemplateIssue({kind:'origin-start-or-elapsed',rounds:2,seconds:6}));
assert.ok(durationTemplateIssue({kind:'until-removed',actorId:'forged'}));
assert.ok(durationTemplateIssue({kind:'elapsed',seconds:0}));
assert.equal(durationTemplateIssue({kind:'daily-preparations',subject:'origin'}),undefined);
console.log('Shared duration binding fixtures passed');
