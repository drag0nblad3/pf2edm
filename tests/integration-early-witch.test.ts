import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft,recommendedWitchBook} from '../src/lib/pf2eBuilderData';
import {WITCH_PATRONS,witchPatron,witchBasicLesson,witchFocusCapacity,witchHex} from '../src/lib/rules/integration/witchPatrons';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';

for(const patron of WITCH_PATRONS){
 for(const level of [1,2,3]){
  const book=recommendedWitchBook(patron.name,level);
  assert.ok(book);
  assert.equal(book.selectedCantrips.length,10);
  const draft={...createRecommendedDraft('Witch',level),...book,subclassName:patron.name,attachCompanion:false,selectedFeats:[]};
  const sheet=buildCharacterSheetFromDraft(draft);
  const sc=sheet.spellcasters[0];
  assert.equal(sc.tradition,patron.tradition);
  assert.equal(sc.preparedCantrips?.length,5);
  assert.equal(sc.spells.filter(s=>s.rank===0).length,10);
  assert.ok(sc.spells.some(s=>s.name.toLowerCase()===patron.spell.toLowerCase()));
  assert.equal(sc.slotsMax[1],level===1?2:3);
  if(level===3)assert.equal(sc.slotsMax[2],2);
  const familiar=sheet.companions?.find(c=>c.kind==='familiar');
  assert.ok(familiar?.specialAbilities?.includes(patron.familiarAbility));
  const hex=sheet.focusSpells.find(s=>s.name===patron.hex);
  assert.ok(hex?.isCantrip&&hex.isFocus);
  assert.equal(sheet.focusPointsMax,1);
  const actor={...sheet,id:'witch'};
  const cast=buildCastOptions(actor).find(o=>o.spell.name===patron.hex);
  assert.ok(cast);
  assert.equal(cast.kind,'cantrip');
  assert.equal(cast.remaining,Infinity);
  const selection={actorId:actor.id,optionKey:cast.key,rank:cast.spell.rank};
  const plan=planCastResources(actor,selection);
  assert.ok(plan.ok);
  assert.equal(plan.resources.hexCastThisTurn,true);
  assert.equal(plan.resources.focusPointsCurrent,undefined);
  assert.equal(planCastResources({...actor,...plan.resources},selection).ok,false);
  assert.ok(buildCastOptions({...actor,...plan.resources}).some(o=>o.kind==='cantrip'&&!o.spell.isFocus&&o.usable));
 }
}
assert.equal(witchPatron("Faith's Flamekeeper (Divine)")?.tradition,'divine');
assert.equal(witchBasicLesson('Lesson of Life',undefined)?.hex,'Life Boost');
assert.equal(witchBasicLesson('Lesson of Elements','Hydraulic Push')?.spell,'Hydraulic Push');
assert.equal(witchFocusCapacity([{rank:0,isCantrip:true},{rank:1},{rank:1}]),2);
assert.equal(witchHex({name:'Evil Eye',isFocus:false}),false);
console.log('Early witch integration tests passed');

import {initializeCombatants,tickConditionDurations,statusBonus} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {resolveSpellSaveOutcome,validateSpellSaveOutcomes} from '../src/lib/rules/integration/spellSaveOutcomes';
import {sustainedHexCondition,lifeBoostCondition,sustainHexChoices,planSustainHex,applyLifeBoostAtTurnStart,planFreeWitchHex} from '../src/lib/rules/integration/witchHexEffects';

const encounter:CombatEncounterData={id:'witch-effects',title:'Witch test',subtitle:'Fixture',description:'Hex effects',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Witch',3),selectedFeats:[],witchInitialHex:'Patron’s Puppet'});
const initial=initializeCombatants([sheet],encounter,[]);
const witch=initial.find(c=>!c.masterCombatantId)!;
const familiar=initial.find(c=>c.companionKind==='familiar')!;
assert.ok(witch&&familiar);
const ice=resolveSpellEntry('Clinging Ice',0,'primal',3,true);
assert.equal(ice.damageFormula,'2d4');
assert.equal(validateSpellSaveOutcomes(ice,3),undefined);
for(const [degree,damage,penalty] of [['criticalSuccess',0,0],['success',3,0],['failure',6,5],['criticalFailure',12,10]] as const){
 const outcome=resolveSpellSaveOutcome(ice,degree,[{amount:6,type:'cold'}],{casterId:witch.id,casterLevel:3,targetId:familiar.id});
 assert.equal(outcome.packets.reduce((n,p)=>n+p.amount,0),damage);
 assert.equal(outcome.conditions[0]?.value??0,penalty);
 if(penalty)assert.equal(outcome.conditions[0].sourceId,witch.id);
}
const stoked={...familiar,conditions:[sustainedHexCondition('Stoke the Heart',2,witch.id),{name:'Courageous' as const}]};
assert.equal(statusBonus(stoked,'damage'),2);
let state=[{...witch,actionsRemaining:3},stoked];
assert.equal(sustainHexChoices(state,witch.id).length,0);
state=tickConditionDurations(state,[witch.id],'end').combatants;
state=tickConditionDurations(state,[witch.id],'start').combatants;
assert.equal(sustainHexChoices(state,witch.id).length,1);
assert.equal(planSustainHex(state,witch.id,familiar.id,familiar.id,'Stoke the Heart'),null);
const sustained=planSustainHex(state,witch.id,witch.id,familiar.id,'Stoke the Heart');
assert.ok(sustained);
assert.equal(sustained[0].actionsRemaining,2);
assert.equal(planSustainHex(sustained,witch.id,witch.id,familiar.id,'Stoke the Heart'),null);
assert.equal(tickConditionDurations(state,[witch.id],'end').combatants[1].conditions.some(c=>c.name==='Stoke the Heart'),false);
let healing=[{...witch,currentHp:1,conditions:[lifeBoostCondition(2,witch.id)]}];
for(let i=0;i<4;i++){
 healing=applyLifeBoostAtTurnStart(healing,[witch.id]);
 assert.equal(healing[0].currentHp,Math.min(witch.maxHp,1+4*(i+1)));
 healing=tickConditionDurations(healing,[witch.id],'start').combatants;
}
assert.equal(healing[0].conditions.length,0);
assert.equal(applyLifeBoostAtTurnStart(healing,[witch.id])[0].currentHp,healing[0].currentHp);
const puppet=planFreeWitchHex([{...witch,witchPuppetWindow:true,focusPointsCurrent:1},familiar],witch.id,witch.id,'puppet',familiar.id,undefined,20);
assert.ok(puppet&&!puppet.disrupted);
assert.equal(puppet.state[0].focusPointsCurrent,0);
assert.equal(puppet.state[0].actionsRemaining,witch.actionsRemaining);
assert.equal(puppet.state[0].hexCastThisTurn,true);
assert.equal(puppet.state[1].actionsRemaining,2);
assert.equal(planFreeWitchHex(puppet.state,witch.id,witch.id,'puppet',familiar.id,undefined,20),null);
const cackler={...state[0],focusSpells:[resolveSpellEntry('Cackle',1,'primal',3,true)],focusPointsCurrent:1,hexCastThisTurn:false};
const cackle=planFreeWitchHex([cackler,state[1]],witch.id,witch.id,'cackle',familiar.id,'Stoke the Heart',20);
assert.ok(cackle&&!cackle.disrupted);
assert.equal(cackle.state[0].actionsRemaining,cackler.actionsRemaining);
assert.equal(cackle.state[0].focusPointsCurrent,0);
assert.equal(sustainHexChoices(cackle.state,witch.id).length,0);
console.log('Witch live hex effect regressions passed');

import {witchArmamentAttack,WITCH_ARMAMENTS} from '../src/lib/rules/integration/witchPatrons';
import {openWitchPatronTrigger,witchPatronChoices,planWitchPatronBenefit} from '../src/lib/rules/integration/witchPatronEffects';
import {getEffectiveAC,isFlankedBy} from '../src/lib/combatEngine';
import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';
for(const choice of WITCH_ARMAMENTS){
 const arm=witchArmamentAttack(choice,3,{str:1,dex:3,con:0,int:4,wis:0,cha:0},2,0);
 assert.equal(arm.damageDie,choice==='Living Hair'?4:choice==='Iron Teeth'?8:6);
 assert.equal(arm.damageBonus,1);
 assert.equal(arm.attackBonus,choice==='Living Hair'?8:6);
 assert.equal(arm.handsRequired,0);
 assert.equal(arm.potency,0);
 assert.ok(arm.traits.includes('Unarmed'));
}
const spinner={...witch,playerSubclass:'Spinner of Threads'};
const nearFam={...familiar,x:spinner.x+1,y:spinner.y};
const ready=openWitchPatronTrigger([spinner,nearFam],spinner.id,1);
assert.ok(witchPatronChoices(ready,spinner.id,1).some(c=>c.targetId===spinner.id&&c.benefit==='luck-bonus'));
assert.equal(planWitchPatronBenefit(ready,spinner.id,nearFam.id,1,spinner.id,'luck-bonus'),null);
const luck=planWitchPatronBenefit(ready,spinner.id,spinner.id,1,spinner.id,'luck-bonus');
assert.ok(luck);
assert.equal(getEffectiveAC(luck[0],null,luck,new Map()).ac,spinner.ac+1);
assert.equal(witchPatronChoices(openWitchPatronTrigger(luck,spinner.id,1),spinner.id,1).length,0);
assert.equal(tickConditionDurations(luck,[spinner.id],'start').combatants[0].conditions.some(c=>c.name==='Familiar Luck Bonus'),false);
const debit=planCombatActionDebit(ready,spinner.id,1);
assert.ok(debit);
assert.equal(witchPatronChoices(applyCombatActionDebit(ready,debit),spinner.id,1).length,0);
const resent={...spinner,playerSubclass:'The Resentment'};
const sick={...nearFam,conditions:[{name:'Slowed' as const,value:1,durationRounds:2},{name:'Frightened' as const,value:2}]};
const cursed=planWitchPatronBenefit(openWitchPatronTrigger([resent,sick],resent.id,2),resent.id,resent.id,2,sick.id,'ongoing-misery',0);
assert.ok(cursed);
assert.equal(cursed[1].conditions[0].durationRounds,3);
assert.equal(cursed[1].conditions[0].miseryExtended,true);
assert.equal(witchPatronChoices(openWitchPatronTrigger(cursed,resent.id,3),resent.id,3).length,0);
assert.equal(cursed[1].conditions[1].durationRounds,undefined);
const inscribed={...spinner,playerSubclass:'The Inscribed One',x:1,y:1};
const flankFam={...nearFam,x:3,y:1};
const foe={...witch,id:'foe',side:'enemy' as const,x:2,y:1,conditions:[]};
const script=planWitchPatronBenefit(openWitchPatronTrigger([inscribed,flankFam,foe],inscribed.id,3),inscribed.id,inscribed.id,3,flankFam.id,'flowing-script');
assert.ok(script);
assert.equal(isFlankedBy(script[2],script[0],script),true);
console.log('Witch armament and patron trigger regressions passed');


import {phaseFamiliarCandidate,planPhaseFamiliar} from '../src/lib/rules/integration/witchHexEffects';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
const phaseSpell=resolveSpellEntry('Phase Familiar',1,'primal',3,true);
assert.equal(phaseSpell.rangeFt,60);
const phaseWitch={...witch,x:1,y:1,zFt:0,focusSpells:[phaseSpell],focusPointsCurrent:1,reactionAvailable:true,hexCastThisTurn:false,conditions:[]};
const phaseFam={...familiar,x:13,y:1,zFt:0,currentHp:20,maxHp:20,tempHp:0,resistances:[],weaknesses:[],immunities:[],hasPrecisionImmunity:false,conditions:[]};
const phaseState=[phaseWitch,phaseFam];
assert.equal(phaseFamiliarCandidate(phaseState,phaseFam.id)?.resistance,7);
assert.equal(phaseFamiliarCandidate([phaseWitch,{...phaseFam,x:14}],phaseFam.id),undefined);
assert.equal(phaseFamiliarCandidate([{...phaseWitch,reactionAvailable:false},phaseFam],phaseFam.id),undefined);
assert.equal(phaseFamiliarCandidate([{...phaseWitch,focusPointsCurrent:0},phaseFam],phaseFam.id),undefined);
assert.equal(phaseFamiliarCandidate([{...phaseWitch,hexCastThisTurn:true},phaseFam],phaseFam.id),undefined);
assert.equal(phaseFamiliarCandidate([phaseWitch,{...phaseFam,masterCombatantId:'other'}],phaseFam.id),undefined);
assert.equal(planPhaseFamiliar(phaseState,phaseFam.id,phaseFam.id,20),null);
const phased=planPhaseFamiliar(phaseState,phaseFam.id,phaseWitch.id,20);
assert.ok(phased&&!phased.disrupted);
assert.equal(phased.resistance,7);
assert.equal(phased.state[0].focusPointsCurrent,0);
assert.equal(phased.state[0].reactionAvailable,false);
assert.equal(phased.state[0].hexCastThisTurn,true);
assert.equal(planPhaseFamiliar(phased.state,phaseFam.id,phaseWitch.id,20),null);
const incoming={targetId:phaseFam.id,rawDamage:15,damageType:'slashing',extra:{packets:[{type:'slashing',amount:12,precision:3},{type:'fire',amount:3}],phaseFamiliarResistance:phased.resistance}};
const mitigated=applyCombatDamage(phased.state,incoming,phaseWitch.id,()=>20);
// Player Core p408, Spring 2026 errata: broad resistance applies once per effect.
assert.equal(mitigated.damage,5);
assert.equal(mitigated.state[1].currentHp,15);
assert.equal(mitigated.state[1].hasPrecisionImmunity,false);
assert.deepEqual(mitigated.state[1].resistances,[]);
const followup=applyCombatDamage(mitigated.state,{targetId:phaseFam.id,rawDamage:3,damageType:'fire'},phaseWitch.id,()=>20);
assert.equal(followup.damage,3);
console.log('Phase Familiar range, reaction resource and triggering damage regressions passed');


import {evilEyeSickenedFloor} from '../src/lib/rules/integration/witchHexEffects';
import {applySpellOutcomeConditions} from '../src/lib/rules/integration/spellSaveOutcomes';
const eye=resolveSpellEntry('Evil Eye',0,'occult',3,true);
assert.equal(validateSpellSaveOutcomes(eye,3),undefined);
for(const [degree,sick] of [['criticalSuccess',0],['success',0],['failure',1],['criticalFailure',2]] as const){
 const outcome=resolveSpellSaveOutcome(eye,degree,[],{casterId:witch.id,casterLevel:3,targetId:foe.id});
 assert.equal(outcome.conditions.find(c=>c.name==='Sickened')?.value??0,sick);
 assert.equal(outcome.conditions.some(c=>c.name==='Evil Eye'),sick>0);
 const marker=outcome.conditions.find(c=>c.name==='Evil Eye');
 if(marker){assert.equal(marker.sourceId,witch.id);assert.equal(marker.sustainClock?.maximumStartsRemaining,10);}
}
const eyeOut=resolveSpellSaveOutcome(eye,'criticalFailure',[],{casterId:witch.id,casterLevel:3,targetId:foe.id});
const eyeTarget=applySpellOutcomeConditions({...foe,conditions:[]},eyeOut.conditions);
const eyeState=[{...witch,conditions:[],actionsRemaining:3},eyeTarget];
assert.equal(evilEyeSickenedFloor(eyeState,foe.id,()=>true),1);
assert.equal(evilEyeSickenedFloor(eyeState,foe.id,()=>false),0);
assert.equal(evilEyeSickenedFloor([{...eyeState[0],conditions:[{name:'Blinded'}]},eyeTarget],foe.id,()=>true),0);
assert.equal(applySpellOutcomeConditions({...foe,conditions:[],immunities:['sickened']},eyeOut.conditions).conditions.length,0);
let eyeNext=tickConditionDurations(eyeState,[witch.id],'end').combatants;
eyeNext=tickConditionDurations(eyeNext,[witch.id],'start').combatants;
assert.ok(sustainHexChoices(eyeNext,witch.id).some(c=>c.name==='Evil Eye'));
const eyeSustained=planSustainHex(eyeNext,witch.id,witch.id,foe.id,'Evil Eye');
assert.ok(eyeSustained);
assert.equal(eyeSustained[0].actionsRemaining,2);
const eyeExpired=tickConditionDurations(eyeNext,[witch.id],'end').combatants;
assert.equal(evilEyeSickenedFloor(eyeExpired,foe.id,()=>true),0);
assert.equal(eyeExpired[1].conditions.find(c=>c.name==='Sickened')?.value,2);
console.log('Evil Eye four-degree, separate condition lifetime and vision-floor regressions passed');


import {planRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
const visibleRecoveryFloor=(state:readonly Combatant[],id:string)=>evilEyeSickenedFloor(state,id,()=>true);
const recoveryOut=resolveSpellSaveOutcome(eye,'criticalFailure',[],{casterId:witch.id,casterLevel:3,targetId:foe.id,spellDC:15});
const recoveryTarget=applySpellOutcomeConditions({...foe,actionsRemaining:3,conditions:[],saves:{...foe.saves,fortitude:20}},recoveryOut.conditions);
const recoveryState=[witch,recoveryTarget];
const recovery=planRetch(recoveryState,foe.id,foe.id,20,visibleRecoveryFloor);
assert.ok(recovery);
assert.equal(recovery.remaining,1);
assert.equal(recovery.state[1].actionsRemaining,2);
assert.equal(planRetch(recovery.state,foe.id,foe.id,20,visibleRecoveryFloor),null);
const hiddenRecovery=planRetch(recovery.state,foe.id,foe.id,20,()=>0);
assert.ok(hiddenRecovery);
assert.equal(hiddenRecovery.remaining,0);
assert.equal(hiddenRecovery.state[1].conditions.some(k=>k.name==='Sickened'),false);
assert.equal(hiddenRecovery.state[1].conditions.some(k=>k.name==='Evil Eye'),true);
assert.equal(planRetch(recoveryState,foe.id,witch.id,20,()=>0),null);
console.log('Known-DC Retch action and Evil Eye floor regressions passed');

 // Generic published spell -> settlement -> playable Retch, without a witch hex.
 for(const [name,rank,focus,dc] of [['Ashen Wind',1,true,17],['Vomit Swarm',2,false,19]] as const){
   const spell=resolveSpellEntry(name,rank,focus?'focus':'arcane',3,focus);
   const out=resolveSpellSaveOutcome(spell,'criticalFailure',[],{casterId:witch.id,casterLevel:3,targetId:foe.id,spellDC:dc});
   const target=applySpellOutcomeConditions({...foe,actionsRemaining:3,conditions:[],saves:{...foe.saves,fortitude:20}},out.conditions);
   const result=planRetch([witch,target],foe.id,foe.id,20,visibleRecoveryFloor);
   assert.ok(result,name);
   assert.equal(result.dc,dc);
   assert.equal(result.remaining,0);
   assert.equal(result.state[1].actionsRemaining,2);
 }
 const stronger=applySpellOutcomeConditions({...foe,conditions:[{name:'Sickened',value:3,spellDC:24}]},[{name:'Sickened',value:1,spellDC:14}]);
 assert.deepEqual(stronger.conditions,[{name:'Sickened',value:3,spellDC:24},{name:'Sickened',value:1,spellDC:14}]);

// Shared recovery retains separate applications and refuses ambiguous strongest DCs.
const independentRecovery={...recoveryTarget,conditions:[{name:'Sickened' as const,value:2,spellDC:15,sourceId:'a'},{name:'Sickened' as const,value:1,spellDC:12,sourceId:'b'}]};
const independentResult=planRetch([independentRecovery],foe.id,foe.id,20);
assert.ok(independentResult);
assert.equal(independentResult.dc,15);
assert.equal(independentResult.remaining,0);
const ambiguousRecovery={...independentRecovery,conditions:independentRecovery.conditions.map(c=>({...c,value:2}))};
assert.equal(planRetch([ambiguousRecovery],foe.id,foe.id,20),null);

import {addOrUpdateCondition as applyIndependentCondition,getConditionValue as effectiveLiveValue} from '../src/lib/rules/combat/conditionState';
const sickA={name:'Sickened' as const,value:2,sourceId:'source-a',spellDC:18};
const sickB={name:'Sickened' as const,value:1,sourceId:'source-b',spellDC:13};
const independent=applyIndependentCondition(applyIndependentCondition([],sickA),sickB);
assert.equal(independent.length,2);
assert.equal(effectiveLiveValue({...recoveryTarget,conditions:independent},'Sickened'),2);
assert.equal(applyIndependentCondition(independent,{...sickA,value:1}).length,2);
assert.equal(applyIndependentCondition(independent,{...sickA,spellDC:21}).length,3);

const retchPermission={...independentRecovery,actionsRemaining:0,quickenedAction:true,conditions:[...independentRecovery.conditions,{name:'Quickened' as const,extraActions:['retch']}]};
const quickRetch=planRetch([retchPermission],foe.id,foe.id,20);
assert.ok(quickRetch);
assert.equal(quickRetch.state[0].actionsRemaining,0);
assert.equal(quickRetch.state[0].quickenedAction,false);
assert.equal(planRetch([{...retchPermission,conditions:[...independentRecovery.conditions,{name:'Quickened',extraActions:['strike']}]}],foe.id,foe.id,20),null);

const iceContext={casterId:witch.id,casterLevel:3,targetId:foe.id};
const strongIce=resolveSpellSaveOutcome(ice,'criticalFailure',[],iceContext).conditions;
const weakIce=resolveSpellSaveOutcome(ice,'failure',[],iceContext).conditions;
assert.equal(strongIce[0].sustainClock?.maximumStartsRemaining,10);
assert.equal(weakIce[0].refreshValue,'replace');
const iced=applySpellOutcomeConditions({...foe,conditions:[]},strongIce);
const recastIce=applySpellOutcomeConditions(iced,weakIce);
assert.equal(recastIce.conditions.length,1);
assert.equal(recastIce.conditions[0].value,5);
const otherIce=applySpellOutcomeConditions(recastIce,[{...strongIce[0],sourceId:'other-caster',expiresOnId:'other-caster',sustainClock:{...strongIce[0].sustainClock!,ownerId:'other-caster'}}]);
assert.equal(otherIce.conditions.length,2);
assert.equal(effectiveLiveValue(otherIce,'Clinging Ice'),10);
const strongLife=lifeBoostCondition(2,witch.id),weakLife=lifeBoostCondition(1,witch.id);
assert.equal(applyIndependentCondition([strongLife],weakLife)[0].value,2);
const ordinaryRefresh={name:'Clumsy' as const,value:3,sourceId:'source'};
assert.equal(applyIndependentCondition([ordinaryRefresh],{...ordinaryRefresh,value:1})[0].value,3);
assert.equal(applyIndependentCondition([ordinaryRefresh],{...ordinaryRefresh,value:1,refreshValue:'replace'})[0].value,1);
// The explicit payload, rather than an effect's display name, creates a sustain clock.
const declaredSustain={...ice,traits:(ice.traits??[]).filter(t=>t.toLowerCase()!=='hex'),saveOutcomes:{...ice.saveOutcomes!,failure:{damageMultiplier:1 as const,conditions:[{name:'Clumsy' as const,value:1,durationRounds:2,expiresOn:'caster' as const,expiresAt:'end' as const,sustainRounds:4}]}}};
assert.equal(validateSpellSaveOutcomes(declaredSustain,3),undefined);
const declared=resolveSpellSaveOutcome(declaredSustain,'failure',[],iceContext).conditions[0];
assert.equal(declared.sustainClock?.maximumStartsRemaining,4);
assert.equal(declared.sourceId,witch.id);
const malformedSustain={...declaredSustain,saveOutcomes:{...declaredSustain.saveOutcomes,failure:{...declaredSustain.saveOutcomes.failure,conditions:[{...declaredSustain.saveOutcomes.failure.conditions[0],durationRounds:1}]}}};
assert.ok(validateSpellSaveOutcomes(malformedSustain,3));

const eligibleSustain={...declared,durationRounds:1,sustainClock:{...declared.sustainClock!,remainingEnds:1 as const}};
const unrelatedCondition={name:'Clumsy' as const,value:2,sourceId:witch.id,applicationId:'unrelated'};
const readySustainTarget={...foe,conditions:[eligibleSustain,unrelatedCondition]};
const readySustainCaster={...witch,actionsRemaining:0,quickenedAction:true,conditions:[{name:'Quickened' as const,extraActions:['sustain']}]};
assert.equal(sustainHexChoices([readySustainCaster,readySustainTarget],witch.id).length,1);
const declaredRenewal=planSustainHex([readySustainCaster,readySustainTarget],witch.id,witch.id,foe.id,'Clumsy');
assert.ok(declaredRenewal);
assert.equal(declaredRenewal[0].quickenedAction,false);
assert.equal(declaredRenewal[1].conditions[0].durationRounds,2);
assert.equal(declaredRenewal[1].conditions[0].sustainClock?.remainingEnds,2);
assert.deepEqual(declaredRenewal[1].conditions[1],unrelatedCondition);
const multiSustain={...readySustainTarget,conditions:[eligibleSustain,{...eligibleSustain,applicationId:'second'}]};
assert.equal(sustainHexChoices([readySustainCaster,multiSustain],witch.id).length,2);
assert.equal(planSustainHex([readySustainCaster,multiSustain],witch.id,witch.id,foe.id,'Clumsy'),null);
const chosenSecond=planSustainHex([readySustainCaster,multiSustain],witch.id,witch.id,foe.id,'Clumsy','second');
assert.ok(chosenSecond);
assert.equal(chosenSecond[1].conditions[0].durationRounds,1);
assert.equal(chosenSecond[1].conditions[1].durationRounds,2);
const chosenAnonymous=planSustainHex([readySustainCaster,multiSustain],witch.id,witch.id,foe.id,'Clumsy',null);
assert.ok(chosenAnonymous);
assert.equal(chosenAnonymous[1].conditions[0].durationRounds,2);
assert.equal(chosenAnonymous[1].conditions[1].durationRounds,1);
assert.equal(sustainHexChoices([readySustainCaster,{...multiSustain,conditions:[eligibleSustain,{...eligibleSustain}]}],witch.id).length,0);
assert.equal(planSustainHex([readySustainCaster,{...readySustainTarget,conditions:[{...eligibleSustain,sourceId:'another-caster'}]}],witch.id,witch.id,foe.id,'Clumsy'),null);

import {createSummonedMinionCombatant} from '../src/lib/pf2eCompanions';
import {advanceSummonSustain,planSustainSummon,summonSustainReady} from '../src/lib/rules/integration/combatSustain';
import {recoverLiveReaction} from '../src/lib/rules/combat/conditionState';
const summonedFixture=createSummonedMinionCombatant('animal',1,witch,4,4,0);
assert.equal(summonedFixture.summonSustain?.maximumStartsRemaining,10);
assert.equal(summonSustainReady(summonedFixture,witch.id),false);
assert.equal(recoverLiveReaction(summonedFixture),false);
const summonEnd=advanceSummonSustain(summonedFixture,witch.id);
const summonReady={...advanceSummonSustain(summonEnd,witch.id,'start'),commandedThisTurn:false,actionsRemaining:0};
assert.equal(summonReady.summonSustain?.maximumStartsRemaining,9);
assert.equal(summonSustainReady(summonReady,witch.id),true);
assert.equal(advanceSummonSustain(summonReady,witch.id).defeated,true);
assert.equal(advanceSummonSustain(summonReady,'other'),summonReady);
const quickSummoner={...readySustainCaster,conditions:[{name:'Quickened' as const,extraActions:['sustain']}]};
const paidSummon=planSustainSummon([quickSummoner,summonReady],witch.id,witch.id,summonReady.id);
assert.ok(paidSummon);
assert.equal(paidSummon[0].quickenedAction,false);
assert.equal(paidSummon[1].actionsRemaining,2);
assert.equal(paidSummon[1].reactionAvailable,false);
assert.equal(planSustainSummon(paidSummon,witch.id,witch.id,summonReady.id),null);
const cackledSummon=planFreeWitchHex([cackler,summonReady],witch.id,witch.id,'cackle',summonReady.id,undefined,20);
assert.ok(cackledSummon&&!cackledSummon.disrupted);
assert.equal(cackledSummon.state[0].focusPointsCurrent,0);
assert.equal(cackledSummon.state[0].actionsRemaining,cackler.actionsRemaining);
assert.equal(cackledSummon.state[1].actionsRemaining,2);
const finalSummon={...summonReady,summonSustain:{...summonReady.summonSustain!,maximumStartsRemaining:1}};
const finalSustain=planSustainSummon([quickSummoner,finalSummon],witch.id,witch.id,finalSummon.id);
assert.ok(finalSustain);
const afterFinal=advanceSummonSustain(finalSustain[1],witch.id);
assert.equal(afterFinal.defeated,false);
assert.equal(advanceSummonSustain(afterFinal,witch.id,'start').defeated,true);

// Generic declarations are not hexes, and each cast origin owns its clock.
assert.equal(declared.sustainPatronTrigger,undefined);
assert.equal(sustainHexChoices([readySustainCaster,readySustainTarget],witch.id)[0].patronTrigger,false);
const genericCastA=applySpellOutcomeConditions({...foe,conditions:[]},[declared],{sourceId:witch.id,applicationId:'cast-a'});
const genericCastB=applySpellOutcomeConditions(genericCastA,[declared],{sourceId:witch.id,applicationId:'cast-b'});
assert.equal(genericCastB.conditions.length,2);
const genericEnd=tickConditionDurations([witch,genericCastB],[witch.id],'end').combatants;
assert.equal(sustainHexChoices(genericEnd,witch.id).length,2);
const genericRenewed=planSustainHex(genericEnd.map(c=>c.id===witch.id?{...c,actionsRemaining:3}:c),witch.id,witch.id,foe.id,'Clumsy','cast-b');
assert.ok(genericRenewed);
assert.equal(tickConditionDurations(genericRenewed,[witch.id],'end').combatants[1].conditions.filter(c=>c.name==='Clumsy').length,1);

// One cast can own several effects on several recipients. The UI lists one
// renewal and paid/free paths renew the full cast without touching another.
const groupA={...genericEnd[1],conditions:[...genericEnd[1].conditions,{...eligibleSustain,name:'Enfeebled' as const,applicationId:'cast-b'}]};
const groupB={...genericEnd[1],id:'second-recipient',conditions:[{...eligibleSustain,applicationId:'cast-b'}]};
const groupState=[{...witch,actionsRemaining:3},groupA,groupB];
const groupChoices=sustainHexChoices(groupState,witch.id);
assert.equal(groupChoices.length,2);
assert.equal(groupChoices.find(c=>c.applicationId==='cast-b')?.targetName,'2 targets');
const groupPaid=planSustainHex(groupState,witch.id,witch.id,foe.id,'Clumsy','cast-b');
assert.ok(groupPaid);
assert.equal(groupPaid[0].actionsRemaining,2);
assert.equal(groupPaid[1].conditions.find(c=>c.applicationId==='cast-a')?.durationRounds,1);
assert.equal(groupPaid[1].conditions.filter(c=>c.applicationId==='cast-b').every(c=>c.durationRounds===2),true);
assert.equal(groupPaid[2].conditions[0].durationRounds,2);
assert.equal(planSustainHex(groupPaid,witch.id,witch.id,groupB.id,'Clumsy','cast-b'),null);
const groupFree=planFreeWitchHex([cackler,groupA,groupB],witch.id,witch.id,'cackle',foe.id,'Clumsy',20,'cast-b');
assert.ok(groupFree&&!groupFree.disrupted);
assert.equal(groupFree.state[2].conditions[0].durationRounds,2);
assert.equal(groupFree.state[0].actionsRemaining,cackler.actionsRemaining);

// Defeated sources keep their spell duration until their skipped initiative
// slot, then expiry occurs even though the board does not give them a turn.
import {advanceInactiveTurnDurations} from '../src/lib/rules/integration/combatTurnSettlement';
const fallenCaster={...witch,defeated:true,currentHp:0,actionsRemaining:0};
const lingeringAfterCast={...foe,conditions:[eligibleSustain,{name:'Slowed' as const,value:1,durationRounds:1,expiresOnId:witch.id,expiresAt:'start' as const}]};
const inactiveSlot=advanceInactiveTurnDurations([fallenCaster,lingeringAfterCast,summonReady],witch.id);
assert.equal(inactiveSlot[1].conditions.length,0);
assert.equal(inactiveSlot[2].defeated,true);
assert.equal(inactiveSlot[0].actionsRemaining,0);
assert.equal(advanceInactiveTurnDurations(groupState,witch.id),groupState);

// A generic Sustain can renew a non-spell effect, but Cackle cannot use
// spell-only permission to renew a separately activated ability.
const abilitySustain={...eligibleSustain,sustainSourceKind:'ability' as const,applicationId:'ability:1'};
const abilityState=[cackler,{...foe,conditions:[abilitySustain]}];
assert.equal(sustainHexChoices(abilityState,witch.id)[0].spell,false);
assert.equal(planFreeWitchHex(abilityState,witch.id,witch.id,'cackle',foe.id,'Clumsy',20,'ability:1'),null);
assert.ok(planSustainHex(abilityState,witch.id,witch.id,foe.id,'Clumsy','ability:1'));

// A disrupted paid Sustain ends the entire owned application, but not another
// cast, and a Dismiss requires declared permission for every member.
import {planNativeEffectLifecycle,dismissSustainChoices} from '../src/lib/rules/integration/combatSustain';
const disruptedGroup=planNativeEffectLifecycle(groupState,witch.id,witch.id,foe.id,'Clumsy','cast-b','sustain','disrupted');
assert.ok(disruptedGroup);
assert.equal(disruptedGroup[0].actionsRemaining,2);
assert.equal(disruptedGroup[1].conditions.length,1);
assert.equal(disruptedGroup[1].conditions[0].applicationId,'cast-a');
assert.equal(disruptedGroup[2].conditions.length,0);
assert.equal(dismissSustainChoices(groupState,witch.id).length,0);
assert.equal(planNativeEffectLifecycle(groupState,witch.id,witch.id,foe.id,'Clumsy','cast-b','dismiss'),null);
const dismissibleGroup=groupState.map(c=>({...c,conditions:c.conditions.map(k=>k.applicationId==='cast-b'?{...k,dismissibleBy:'source' as const}:k)}));
assert.equal(dismissSustainChoices(dismissibleGroup,witch.id).length,1);
const dismissedGroup=planNativeEffectLifecycle(dismissibleGroup,witch.id,witch.id,foe.id,'Clumsy','cast-b','dismiss');
assert.ok(dismissedGroup);
assert.equal(dismissedGroup[1].conditions.length,1);
assert.equal(dismissedGroup[2].conditions.length,0);
const interruptedDismiss=planNativeEffectLifecycle(dismissibleGroup,witch.id,witch.id,foe.id,'Clumsy','cast-b','dismiss','disrupted');
assert.ok(interruptedDismiss);
assert.deepEqual(interruptedDismiss[1].conditions,dismissibleGroup[1].conditions);
assert.equal(interruptedDismiss[0].actionsRemaining,2);
