import assert from 'node:assert/strict';
import {scopedClassModifiers,scopedClassDyingMaximum} from '../src/lib/rules/imports/scopedClassRules';
import {dyingMaximum} from '../src/lib/rules/integration/dyingState';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {SHIFT_IMMANENCE,NO_SCAR,MOMENT_UNENDING,ownedBodyIkons,empoweredBodyIkon,exemplarSparkIssue,applyExemplarSparkChange,settleInitiativeSpark} from '../src/lib/rules/integration/exemplarSpark';
import {collectStrikeDamageRiders,consumeSuccessfulStrikeRiders,settleStrikeDamageRiders} from '../src/lib/rules/imports/strikeDamageRiders';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import type {StateChange} from '../src/lib/rules/core/contracts';
const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',3));
const actor={id:'exemplar',side:'pc',className:'Exemplar',level:3,feats:sheet.feats,conditions:[],currentHp:5,maxHp:30,tempHp:0,defeated:false,actionsRemaining:3} as unknown as Combatant;
const scar='class-features:9mYcuun58wYNL1Ci';
const gaze='class-features:hfn5w8ZuI22vfimn';
const clock={encounterId:'test',round:1};
assert.equal(ownedBodyIkons(actor).length,3);
assert.equal(empoweredBodyIkon(actor),undefined);
assert.equal(exemplarSparkIssue(actor,SHIFT_IMMANENCE,scar,clock,actor.id),undefined);
function change(action:string,nextIkon:string,round:number,dice:number[]=[]):StateChange{return {id:action+':'+round,type:'exemplar.spark',entityId:actor.id,source:{id:action,kind:'class',name:action===NO_SCAR?'No Scar but This':'Shift Immanence'},data:{encounterId:'test',round,nextIkon,dice}}}
const shifted=applyExemplarSparkChange([actor],change(SHIFT_IMMANENCE,scar,1));
assert.equal(empoweredBodyIkon(shifted[0]),scar);
assert.ok(exemplarSparkIssue(shifted[0],SHIFT_IMMANENCE,gaze,clock,actor.id));
assert.ok(exemplarSparkIssue(shifted[0],NO_SCAR,scar,clock,actor.id));
assert.ok(exemplarSparkIssue(shifted[0],NO_SCAR,'soul',clock,actor.id));
const healed=applyExemplarSparkChange(shifted,change(NO_SCAR,gaze,1,[4,5]));
assert.equal(healed[0].currentHp,14);
assert.equal(empoweredBodyIkon(healed[0]),gaze);
assert.equal(healed[0].sourceScopedEffects?.filter(e=>e.sourceId===SHIFT_IMMANENCE).length,1);
assert.equal(actor.currentHp,5);
const returned=applyExemplarSparkChange(healed,change(SHIFT_IMMANENCE,'soul',2));
assert.equal(empoweredBodyIkon(returned[0]),undefined);
assert.ok(exemplarSparkIssue({...actor,feats:[]},SHIFT_IMMANENCE,scar,clock,actor.id));

// Gaze's transcendence survives spark transfer, expires after the next owner
// turn end and is consumed only by a successful Strike against an enemy.
assert.ok(exemplarSparkIssue(healed[0],MOMENT_UNENDING,scar,clock,actor.id));
const moment=applyExemplarSparkChange(healed,change(MOMENT_UNENDING,scar,2))[0];
assert.equal(empoweredBodyIkon(moment),scar);
const enemy={id:'enemy',side:'enemy',conditions:[],traits:[]} as unknown as Combatant;
const weapon:WeaponAttack={id:'sword',name:'Sword',group:'sword',attackBonus:7,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',traits:[],isRanged:false,reachFt:5,reload:0,propertyRunes:[]};
const collect=(owner:Combatant,target=enemy)=>collectStrikeDamageRiders(owner,target,weapon,[owner,target],{critical:false,offGuard:false}).riders;
const active=collect(moment);
assert.equal(active.length,1);
assert.equal(active[0].source.id,MOMENT_UNENDING);
assert.equal(settleStrikeDamageRiders(active,false,()=>4,'slashing').precision,4);
assert.equal(settleStrikeDamageRiders(active,true,()=>4,'slashing').precision,8);
assert.equal(collect(moment,{...enemy,side:'pc'}).length,0);
assert.equal(collect(consumeSuccessfulStrikeRiders(moment,enemy)).length,0);
assert.equal(collect(moment).length,1); // planning/preview is read-only
const afterEnd={...moment,sourceScopedEffects:advanceScopedEffects(moment.sourceScopedEffects??[],{kind:'turn',actorId:actor.id,boundary:'end'}).active};
assert.equal(collect(afterEnd).length,1);
const expired={...afterEnd,sourceScopedEffects:advanceScopedEffects(afterEnd.sourceScopedEffects??[],{kind:'turn',actorId:actor.id,boundary:'end'}).active};
assert.equal(collect(expired).length,0);
assert.equal(collect({...moment,feats:[]}).length,0);

assert.equal(scopedClassModifiers(actor,'fortitude').length,0);
assert.equal(scopedClassDyingMaximum(actor),4);
assert.equal(dyingMaximum(shifted[0]),5);
assert.equal(stackModifiers(scopedClassModifiers(shifted[0],'fortitude')).total,1);
assert.equal(scopedClassModifiers(shifted[0],'perception').length,0);
assert.equal(dyingMaximum(healed[0]),4);
assert.equal(stackModifiers(scopedClassModifiers(healed[0],'perception')).total,1);
assert.equal(stackModifiers(scopedClassModifiers(healed[0],'ac',{ranged:true})).total,2);
assert.equal(scopedClassModifiers(healed[0],'ac',{ranged:false}).length,0);
assert.equal(scopedClassModifiers(healed[0],'ac').length,0);
assert.equal(stackModifiers([...scopedClassModifiers(healed[0],'ac',{ranged:true}),{source:'other',type:'status',value:1}]).total,2);
assert.equal(scopedClassDyingMaximum({...shifted[0],feats:[]}),4);

import {resolveInitiativeModifier} from '../src/lib/rules/imports/runtimeModifiers';
{
 const seerSheet=buildCharacterSheetFromDraft(createRecommendedDraft('Animist',1));
 const seer={id:'seer',side:'pc' as const,className:'Animist',level:1,feats:seerSheet.feats};
 assert.equal(scopedClassModifiers(seer,'ac',{originTraits:['spirit']})[0]?.value,1);
 assert.equal(scopedClassModifiers(seer,'will',{originTraits:['undead','incorporeal']})[0]?.value,1);
 assert.equal(scopedClassModifiers(seer,'will',{originTraits:['undead']}).length,0);
 assert.equal(scopedClassModifiers(seer,'will').length,0);
 assert.equal(scopedClassModifiers({...seer,feats:[]},'ac',{originTraits:['spirit']}).length,0);
 const draft=createRecommendedDraft('Gunslinger',1);
 const pistolero=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='way'?{...c,value:'Way of the Pistolero — deception'}:c)});
 const initBonus=resolveInitiativeModifier(pistolero,0,[],'perception');
 assert.ok(initBonus.trace.some(t=>t.applied&&t.modifier.source==='actions:EeM0Czaep7G5ZSh5'&&t.modifier.value===2));
 assert.equal(resolveInitiativeModifier({...pistolero,feats:[]},0,[],'perception').total,0);
 assert.equal(resolveInitiativeModifier(pistolero,0,[{source:'other',type:'circumstance',value:3}],'perception').trace.some(t=>t.applied&&t.modifier.source==='actions:EeM0Czaep7G5ZSh5'),false);
}

import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamage';
import {applyCrashReverberation,crashHitChange} from '../src/lib/rules/integration/exemplarCrash';
import {ownedDamageDefenses} from '../src/lib/rules/imports/ownedDamageDefenses';
import {scopedSkinResistance,CRASH_AGAINST_ME,crashResistance,crashWeaponModifiers} from '../src/lib/rules/imports/scopedClassRules';
{
 const seer=buildCharacterSheetFromDraft(createRecommendedDraft('Animist',9));
 const defense=ownedDamageDefenses({...seer,side:'pc'});
 assert.deepEqual(defense.resistances.filter(r=>['spirit','void'].includes(r.type)).sort((a,b)=>a.type.localeCompare(b.type)),[{type:'spirit',value:4},{type:'void',value:4}]);
 const draft=createRecommendedDraft('Exemplar',3);
 const choices=draft.taggedClassChoices?.map(c=>c.flag==='thirdIkon'?{...c,value:'Skin Hard as Horn'}:c);
 const skinSheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:choices});
 const skinActor={...actor,feats:skinSheet.feats,daily:{exemplarSkinDamageType:'piercing' as const}};
 const active=applyExemplarSparkChange([skinActor],change(SHIFT_IMMANENCE,'class-features:GyvVXuL0fDaNsa93',1))[0];
 assert.deepEqual(scopedSkinResistance(active,false),{type:'piercing',value:1});
 assert.equal(scopedSkinResistance(active,true),undefined);
 const saveDamage={targetId:active.id,rawDamage:5,damageType:'piercing',isCrit:true,extra:{criticalAttack:false}};
 assert.equal(resolveCombatDamageMitigation([active],active,saveDamage).total,4);
 assert.equal(resolveCombatDamageMitigation([active],active,{...saveDamage,extra:{criticalAttack:true}}).total,5);
 assert.equal(scopedSkinResistance(skinActor,false),undefined);
 assert.equal(scopedSkinResistance({...active,daily:{}},false),undefined);
 const crashed=applyExemplarSparkChange([active],change(CRASH_AGAINST_ME,scar,1))[0];
 assert.equal(empoweredBodyIkon(crashed),scar);
 assert.deepEqual(scopedSkinResistance(crashed,true),{type:'piercing',value:3});
 assert.equal(crashResistance({...crashed,sourceScopedEffects:advanceScopedEffects(crashed.sourceScopedEffects??[],{kind:'turn',actorId:crashed.id,boundary:'start'}).active}),undefined);
 const spear={...weapon,id:'spear',damageType:'piercing'};
 const assailant={...enemy,weapons:[spear,weapon]};
 const repelled=applyCrashReverberation([crashed,assailant],assailant.id,crashed.id,spear.id)[1];
 assert.ok(repelled.conditions.some(c=>c.name==='Off-Guard'));
 assert.deepEqual(crashWeaponModifiers(repelled,spear.id),[{source:CRASH_AGAINST_ME,type:'circumstance',value:-2}]);
 assert.deepEqual(crashWeaponModifiers(repelled,weapon.id),[]);
 assert.deepEqual(crashWeaponModifiers({...repelled,sourceScopedEffects:advanceScopedEffects(repelled.sourceScopedEffects??[],{kind:'turn',actorId:repelled.id,boundary:'start'}).active},spear.id),[]);
 assert.equal(crashHitChange([crashed,assailant],{targetId:crashed.id,rawDamage:3,damageType:'piercing',extra:{attackerId:assailant.id,packets:[{type:'piercing',amount:3}],strike:true,physicalAttack:true}},spear.id,0,'hit')?.type,'strike.crash-reverberation');
 assert.equal(crashHitChange([crashed,assailant],{targetId:crashed.id,rawDamage:5,damageType:'piercing',extra:{attackerId:assailant.id,packets:[{type:'piercing',amount:5}],strike:true,physicalAttack:true}},spear.id,2,'hit'),undefined);
}

import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
import {settleInitiativeDeed,oneShotDice,ONE_SHOT,livingFortificationAC,LIVING_FORTIFICATION} from '../src/lib/rules/integration/gunslingerInitiativeDeeds';
{
 const peerless=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',7));
 assert.equal(criticalSpecializationActive({...actor,level:7,feats:peerless.feats,criticalSpecializationFromClass:true},weapon),true);
 const base=createRecommendedDraft('Gunslinger',1);
 const sniper=buildCharacterSheetFromDraft({...base,taggedClassChoices:base.taggedClassChoices?.map(c=>c.flag==='way'?{...c,value:'Way of the Sniper'}:c)});
 const rifle:WeaponAttack={...weapon,id:'rifle',name:'Rifle',group:'firearm',isRanged:true,handsRequired:2,reload:1,traits:['parry']};
 const gunslinger={...actor,className:'Gunslinger',level:1,feats:sniper.feats,initiativeStatistic:'stealth' as const,weapons:[rifle],heldWeaponHands:{},heldItemHands:{},shieldHeld:false,freeHands:2};
 const geometry={encounter:{id:'deed-test',gridWidth:8,gridHeight:8} as import('../src/types/pf2e').CombatEncounterData,tileMap:new Map()};
 const deed=settleInitiativeDeed([gunslinger],gunslinger,geometry)!;
 assert.equal(deed.actor.heldWeaponHands?.rifle,2);
 assert.equal(oneShotDice(deed.actor,rifle),1);
 assert.equal(oneShotDice(deed.actor,{...rifle,id:'other'}),0);
 assert.equal(oneShotDice(consumeSuccessfulStrikeRiders(deed.actor,enemy,rifle),rifle),0);
 assert.equal(oneShotDice(consumeSuccessfulStrikeRiders(deed.actor,enemy,weapon),rifle),1);
 const vanguard=buildCharacterSheetFromDraft({...base,taggedClassChoices:base.taggedClassChoices?.map(c=>c.flag==='way'?{...c,value:'Way of the Vanguard'}:c)});
 const v={...gunslinger,feats:vanguard.feats,initiativeStatistic:'perception' as const};
 const fortified=settleInitiativeDeed([v],v,geometry)!;
 assert.deepEqual(livingFortificationAC(fortified.actor),[{source:LIVING_FORTIFICATION,type:'circumstance',value:2}]);
 assert.deepEqual(livingFortificationAC({...fortified.actor,sourceScopedEffects:advanceScopedEffects(fortified.actor.sourceScopedEffects??[],{kind:'turn',actorId:v.id,boundary:'end'}).active}),[]);
 const pistolero=buildCharacterSheetFromDraft({...base,taggedClassChoices:base.taggedClassChoices?.map(c=>c.flag==='way'?{...c,value:'Way of the Pistolero — deception'}:c)});
 const pistol:WeaponAttack={...rifle,id:'pistol',name:'Pistol',handsRequired:1};
 const p={...gunslinger,feats:pistolero.feats,initiativeStatistic:'perception' as const,weapons:[pistol,rifle]};
 const ten=settleInitiativeDeed([p],p,geometry)!;
 assert.equal(ten.name,'Ten Paces');
 assert.deepEqual(ten.actor.heldWeaponHands,{pistol:1});
 assert.equal(settleInitiativeDeed([p],{...p,weapons:[rifle]},geometry),undefined);
 assert.equal(settleInitiativeDeed([p],{...p,packedEquipmentLinks:[{itemId:'pack-pistol',weaponId:pistol.id}]},geometry),undefined);
 assert.equal(settleInitiativeDeed([p],{...p,feats:[]},geometry),undefined);
 const drifter=buildCharacterSheetFromDraft({...base,taggedClassChoices:base.taggedClassChoices?.map(c=>c.flag==='way'?{...c,value:'Way of the Drifter'}:c)});
 const blade:WeaponAttack={...weapon,id:'blade',handsRequired:1,isRanged:false};
 const d={...p,feats:drifter.feats,weapons:[pistol,blade]};
 const fray=settleInitiativeDeed([d],d,geometry)!;
 assert.equal(fray.name,'Into the Fray');
 assert.deepEqual(fray.actor.heldWeaponHands,{pistol:1,blade:1});
 assert.equal(fray.actor.freeHands,0);
 assert.equal(settleInitiativeDeed([d],{...d,weapons:[blade]},geometry),undefined);
}


// The actual encounter initiative owner takes the free Shift once; the
// ordinary frequency remains spent for round 1 without reducing actions.
{
 const levelOne=buildCharacterSheetFromDraft(createRecommendedDraft('Exemplar',1));
 const initial={...actor,level:1,feats:levelOne.feats,currentHp:20,maxHp:20,actionsRemaining:3};
 const first=ownedBodyIkons(initial)[0].publishedFeatSourceId!;
 const chosen=settleInitiativeSpark(initial,'opening-initiative',first);
 assert.ok(chosen);
 assert.equal(empoweredBodyIkon(chosen),first);
 assert.equal(chosen.actionsRemaining,3);
 const another=ownedBodyIkons(initial).find(f=>f.publishedFeatSourceId!==first)!.publishedFeatSourceId!;
 assert.ok(exemplarSparkIssue(chosen,SHIFT_IMMANENCE,another,{encounterId:'opening-initiative',round:1},chosen.id));
 assert.equal(exemplarSparkIssue(chosen,SHIFT_IMMANENCE,another,{encounterId:'opening-initiative',round:2},chosen.id),undefined);
 assert.equal(settleInitiativeSpark(chosen,'opening-initiative',another),undefined);
 assert.equal(settleInitiativeSpark(initial,'opening-initiative','unowned'),undefined);
 assert.equal(settleInitiativeSpark({...initial,feats:[]},'opening-initiative',first),undefined);
 const logs:{actorName:string;summary:string;detail:string}[]=[];
 const opened=settleClassInitiative([initial],{encounter:{id:'opening-initiative'} as import('../src/types/pf2e').CombatEncounterData,tileMap:new Map()},logs)[0];
 assert.equal(empoweredBodyIkon(opened),first);
 assert.equal(opened.actionsRemaining,3);
 assert.equal(logs[0]?.summary,'Shift Immanence');
}

import {settleClassInitiative} from '../src/lib/rules/combat/encounterPartyFacts';


import {exemplarEpithetTargets,exemplarSparkRequest} from '../src/lib/rules/integration/exemplarSpark';
import {ownedTranscendenceEpithet,RADIANT,MOURNFUL} from '../src/lib/rules/imports/exemplarEpithet';
import {temporaryImmunityActivity} from '../src/lib/rules/effects/temporaryImmunity';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
{
 const encounter={id:'root-epithet',gridWidth:8,gridHeight:8,ambientLight:'bright'} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map();
 const strike={encounter,tileMap,lightSources:[],darknessZones:[],round:2,turnOwnerId:actor.id,nowSeconds:100};
 const geometry={encounter,tileMap,strike};
 const fixture:Combatant={...actor,name:'Exemplar',x:0,y:0,zFt:0,vision:'normal',weapons:[weapon],attacksThisTurn:0,heroPoints:0,speedFt:25,reactionAvailable:true,initiative:20,ac:18,saves:{fortitude:8,reflex:6,will:6},skills:{},traits:[],immunities:[]} as Combatant;
 const ally:Combatant={...fixture,id:'ally',name:'Ally',className:'Fighter',feats:[],x:1,currentHp:8,maxHp:25};
 const witness:Combatant={...ally,id:'witness',name:'Witness',side:'enemy',x:2};
 for(const [label,source,target] of [['The Radiant',RADIANT,ally],['The Mournful',MOURNFUL,witness]] as const){
  const draft=createRecommendedDraft('Exemplar',3);
  const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='rootEpithet'?{...c,value:label}:c)});
  const owner={...fixture,feats:sheet.feats};
  assert.equal(ownedTranscendenceEpithet(owner),source);
  const active=settleInitiativeSpark(owner,encounter.id,scar)!;
  assert.ok(active);
  const state=[active,ally,witness];
  assert.deepEqual(exemplarEpithetTargets(state,active,strike).map(t=>t.id),[target.id]);
  const snapshot=initialCombatantSnapshot(state);
  const request=exemplarSparkRequest('root:'+source,active.id,NO_SCAR,gaze,undefined,target.id);
  const result=dispatchCombatAction(snapshot,request,0,geometry,new SeededRandom(42));
  assert.equal(result.snapshot.receipts[0]?.status,'completed',JSON.stringify(result.route));
  const next=result.snapshot.state,recipient=next.find(c=>c.id===target.id)!;
  assert.equal(next[0].actionsRemaining,2);
  assert.equal(empoweredBodyIkon(next[0]),gaze);
  if(source===RADIANT)assert.equal(recipient.currentHp,16);
  else assert.ok(recipient.conditions.some(c=>c.name==='Dazzled'&&c.expiresOnId===active.id&&c.expiresAt==='start'&&c.durationRounds===1));
  const binding={sourceId:source,scope:'same-caster' as const};
  assert.equal(temporaryImmunityActivity(recipient.sourceScopedEffects??[],binding,recipient.id,active.id,{nowSeconds:699}),true);
  assert.equal(temporaryImmunityActivity(recipient.sourceScopedEffects??[],binding,recipient.id,active.id,{nowSeconds:source===RADIANT?700:706}),false);
  assert.deepEqual(exemplarEpithetTargets(next,next[0],strike),[]);
  const wrong=source===RADIANT?witness:ally;
  assert.equal(dispatchCombatAction(snapshot,exemplarSparkRequest('bad-epithet:'+source,active.id,NO_SCAR,gaze,undefined,wrong.id),0,geometry,new SeededRandom(42)).snapshot.revision,0);
  assert.deepEqual(exemplarEpithetTargets([active,{...target,immunities:['mental']}],active,strike),[]);
  assert.deepEqual(exemplarEpithetTargets([active,{...target,x:7}],active,strike),[]);
 }
}


import {BRAVE,CUNNING} from '../src/lib/rules/imports/exemplarEpithet';
import {braveEpithetRoutes} from '../src/lib/rules/integration/exemplarSpark';
{
 const encounter={id:'epithet-children',gridWidth:8,gridHeight:8,ambientLight:'bright'} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:2,turnOwnerId:actor.id,nowSeconds:100};
 const geometry={encounter,tileMap,strike};
 const fixture:Combatant={...actor,name:'Exemplar',x:0,y:0,zFt:0,vision:'normal',weapons:[weapon],attacksThisTurn:0,heroPoints:0,speedFt:25,reactionAvailable:true,initiative:20,ac:18,saves:{fortitude:8,reflex:6,will:6},skills:{deception:30} as Combatant['skills'],traits:[],immunities:[],languages:['Common'],perception:0};
 const target:Combatant={...fixture,id:'foe',name:'Foe',side:'enemy',className:'Fighter',feats:[],x:4,skills:{}};
 for(const [name,source] of [['The Brave',BRAVE],['The Cunning',CUNNING]] as const){
  const draft=createRecommendedDraft('Exemplar',3);
  const built=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='rootEpithet'?{...c,value:name}:c)});
  const owner=settleInitiativeSpark({...fixture,feats:built.feats},encounter.id,scar)!;
  assert.equal(ownedTranscendenceEpithet(owner),source);
  const state=[owner,target],initial=initialCombatantSnapshot(state);
  assert.ok(exemplarEpithetTargets(state,owner,strike).some(t=>t.id===target.id));
  const request=exemplarSparkRequest('child:'+source,owner.id,NO_SCAR,gaze,undefined,target.id,source===BRAVE?'2,0':undefined);
  const result=dispatchCombatAction(initial,request,0,geometry,{next:()=>0.5}).snapshot;
  assert.equal(result.receipts[0]?.status,'completed');
  assert.equal(result.state[0].actionsRemaining,2);
  assert.equal(empoweredBodyIkon(result.state[0]),gaze);
  if(source===BRAVE){
   assert.equal(result.state[0].x,2);
   assert.equal(braveEpithetRoutes(result.state,result.state[0],target.id,strike).length,0);
   assert.equal(dispatchCombatAction(initial,exemplarSparkRequest('too-far',owner.id,NO_SCAR,gaze,undefined,target.id,'3,0'),0,geometry,new SeededRandom(42)).snapshot.revision,0);
  }else{
   assert.ok(result.state[0].conditions.some(c=>c.name==='Hidden'));
   assert.ok(result.state[1].conditions.some(c=>c.name==='Diversion Alert'));
   assert.equal(result.state[0].x,0);
  }
 }
}

// Cunning's alternative is the same paid transcendence followed by a free
// Deception-vs-Perception Feint, with the ordinary melee-only scoped outcome.
import {feintAttackOffGuard,consumeFeintAttackEffects} from '../src/lib/rules/integration/feintAttackEffects';
{
 const encounter={id:'cunning-feint',gridWidth:8,gridHeight:8,ambientLight:'bright'} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:2,turnOwnerId:actor.id,nowSeconds:100};
 const geometry={encounter,tileMap,strike};
 const draft=createRecommendedDraft('Exemplar',3);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='rootEpithet'?{...c,value:'The Cunning'}:c)});
 const fixture:Combatant={...actor,name:'Exemplar',feats:sheet.feats,x:0,y:0,zFt:0,vision:'normal',weapons:[weapon],attacksThisTurn:0,heroPoints:0,speedFt:25,reactionAvailable:true,initiative:20,ac:18,saves:{fortitude:8,reflex:6,will:6},skills:{deception:8} as Combatant['skills'],traits:[],immunities:[],perception:0};
 const owner=settleInitiativeSpark(fixture,encounter.id,scar)!;
 const target:Combatant={...fixture,id:'foe',name:'Foe',side:'enemy',className:'Fighter',feats:[],x:1,perception:5,skills:{}};
 const initial=initialCombatantSnapshot([owner,target]);
 assert.deepEqual(exemplarEpithetTargets(initial.state,owner,strike,'feint').map(t=>t.id),[target.id]);
 const request=exemplarSparkRequest('cunning-feint',owner.id,NO_SCAR,gaze,undefined,target.id,undefined,'feint');
 const result=dispatchCombatAction(initial,request,0,geometry,{next:()=>0.5}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 assert.equal(result.state[0].actionsRemaining,2);
 assert.equal(result.state[0].attacksThisTurn,0);
 assert.equal(empoweredBodyIkon(result.state[0]),gaze);
 assert.equal(feintAttackOffGuard(result.state[1],result.state[0],true),true);
 assert.equal(feintAttackOffGuard(result.state[1],result.state[0],false),false);
 assert.equal(feintAttackOffGuard(result.state[1],consumeFeintAttackEffects(result.state[0],target.id,true),true),false);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([owner,{...target,x:4}]),request,0,geometry,{next:()=>0.5}).snapshot.revision,0);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([owner,{...target,immunities:['mental']}]),request,0,geometry,{next:()=>0.5}).snapshot.revision,0);
}

// The Proud uses the actual roll target for both signs of its status modifier.
import {PROUD,PROUD_EFFECT} from '../src/lib/rules/imports/exemplarEpithet';
import {targetScopedRollModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {getEffectiveAttackBonus,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
{
 const encounter={id:'proud',gridWidth:8,gridHeight:8,ambientLight:'bright'} as import('../src/types/pf2e').CombatEncounterData;
 const tileMap=new Map(),strike={encounter,tileMap,lightSources:[],darknessZones:[],round:2,turnOwnerId:actor.id,nowSeconds:100};
 const geometry={encounter,tileMap,strike};
 const draft=createRecommendedDraft('Exemplar',3);
 const sheet=buildCharacterSheetFromDraft({...draft,taggedClassChoices:draft.taggedClassChoices?.map(c=>c.flag==='rootEpithet'?{...c,value:'The Proud'}:c)});
 const fixture:Combatant={...actor,name:'Exemplar',feats:sheet.feats,x:0,y:0,zFt:0,vision:'normal',weapons:[weapon],attacksThisTurn:0,heroPoints:0,speedFt:25,reactionAvailable:true,initiative:20,ac:18,saves:{fortitude:8,reflex:6,will:6},skills:{athletics:8} as Combatant['skills'],traits:[],immunities:[],languages:['Common'],perception:5};
 const owner=settleInitiativeSpark(fixture,encounter.id,scar)!;
 const foe:Combatant={...fixture,id:'foe',name:'Foe',side:'enemy',className:'Fighter',feats:[],x:1};
 const ally:Combatant={...fixture,id:'ally',name:'Ally',className:'Fighter',feats:[],x:2};
 assert.equal(ownedTranscendenceEpithet(owner),PROUD);
 const request=exemplarSparkRequest('proud',owner.id,NO_SCAR,gaze,undefined,foe.id);
 const result=dispatchCombatAction(initialCombatantSnapshot([owner,foe,ally]),request,0,geometry,{next:()=>0.5}).snapshot;
 assert.equal(result.receipts[0]?.status,'completed');
 const [next,marked]=result.state;
 assert.equal(next.actionsRemaining,2);
 assert.equal(empoweredBodyIkon(next),gaze);
 assert.equal(marked.sourceScopedEffects?.filter(e=>e.sourceId===PROUD_EFFECT).length,1);
 for(const [target,delta] of [[next,1],[ally,-1]] as const){
  assert.equal(getEffectiveAttackBonus(marked,weapon,target).bonus-getEffectiveAttackBonus(foe,weapon,target).bonus,delta);
  assert.equal(resolveTargetedCombatSkillCheck(marked,'athletics',target,'trip').total-resolveTargetedCombatSkillCheck(foe,'athletics',target,'trip').total,delta);
  assert.equal(planStrikeDamage(marked,target,weapon,result.state,2,false,false,false,undefined,()=>4).baseDmg-planStrikeDamage(foe,target,weapon,[next,foe,ally],2,false,false,false,undefined,()=>4).baseDmg,delta);
 }
 assert.deepEqual(targetScopedRollModifiers(marked,'attack'),[]);
 const expired={...marked,sourceScopedEffects:advanceScopedEffects(marked.sourceScopedEffects??[],{kind:'turn',actorId:owner.id,boundary:'start'}).active};
 assert.deepEqual(targetScopedRollModifiers(expired,'attack',next.id),[]);
 assert.deepEqual(exemplarEpithetTargets([owner,{...foe,languages:['Draconic']}],owner,strike),[]);
}
