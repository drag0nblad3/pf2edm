import assert from 'node:assert/strict';
import { championCauseGrant, resolveChampionCause, supportedAllyChampionReaction } from '../src/lib/rules/progression/champion';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/combatEngine';
import type { Combatant, CombatEncounterData } from '../src/types/pf2e';

const encounter: CombatEncounterData = {
  id:'champion-cause', title:'Champion cause', subtitle:'Fixture', description:'Cause acquisition',
  severity:'Low', xpReward:0, gridWidth:12, gridHeight:12, ambientLight:'bright',
  terrainTiles:[], pcSpawns:[{x:1,y:1}], enemies:[],
};
assert.equal(resolveChampionCause(undefined, []), undefined);
assert.equal(resolveChampionCause(undefined, ['Retributive Strike','Liberating Step']), undefined);
assert.equal(resolveChampionCause('Redemption Cause', ['Retributive Strike']), 'redemption');
assert.equal(resolveChampionCause(undefined, ['Champion’s Reaction (Liberating Step)']), 'liberation');
assert.equal(resolveChampionCause(undefined, ['Paladin']), 'justice');
assert.equal(supportedAllyChampionReaction('desecration'), false);
for (const cause of ['Justice Cause','Redemption Cause','Liberation Cause']) {
  const [grant] = championCauseGrant(cause);
  for (const level of [1,2,3]) {
    const draft = createRecommendedDraft('Champion',level);
    const sheet = buildCharacterSheetFromDraft({...draft,subclassName:cause,selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
    assert.ok(sheet.feats.some(f => f.name === grant && f.category === 'Feature'));
    assert.ok(sheet.feats.some(f => f.name === 'Shield Block'));
    assert.equal(sheet.feats.some(f => f.name === 'Retributive Strike'), cause === 'Justice Cause');
    assert.equal(sheet.focusSpells.filter(s => s.name === 'Lay on Hands').length, 1);
    const actor = initializeCombatants([sheet],encounter,[]).find(c => c.side === 'pc');
    assert.ok(actor);
    assert.equal(actor.championCause, resolveChampionCause(cause, []));
  }
}
console.log('Champion cause acquisition passed');

import { championDevotionStatistic, championAllyResistance, redemptionDecision } from '../src/lib/rules/progression/champion';
import { resolveDamagePackets } from '../src/lib/damagePackets';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
assert.deepEqual(championDevotionStatistic('Champion','Lay on Hands',true,1,3),{ability:'cha',attackBonus:6,spellDC:16});
assert.equal(championDevotionStatistic('Champion','Lay on Hands',true,3,2)?.spellDC,17);
assert.equal(championDevotionStatistic('Champion','Lay on Hands',false,1,3),undefined);
assert.equal(championDevotionStatistic('Cleric','Lay on Hands',true,1,3),undefined);
assert.equal(championAllyResistance(3),5);
assert.equal(redemptionDecision(true,0),'refuse');
assert.equal(redemptionDecision(false,0),'repent');
assert.equal(redemptionDecision(false,3),'refuse');
const protectedSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',3),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
const protectedActor=initializeCombatants([protectedSheet],encounter,[]).find(c=>c.side==='pc')!;
const protectedTarget={...protectedActor,resistances:[{type:'slashing',value:7}]};
const packets=[{type:'slashing',amount:10},{type:'fire',amount:8}];
assert.equal(resolveDamagePackets(protectedTarget,packets).total,11);
const settled=applyCombatDamage([protectedTarget],{targetId:protectedTarget.id,rawDamage:18,damageType:'slashing',extra:{packets,reactionResistance:5}},protectedTarget.id,()=>1);
assert.equal(settled.damage,6);
assert.deepEqual(settled.state[0].resistances,protectedTarget.resistances);

import { championAuraActive,championHitTargetEligible,championSelfishResistance,recordSelfishShield,championStrikeSpiritDamage } from '../src/lib/rules/progression/champion';
const champion={...protectedActor,hasChampionsReaction:true,championCause:'desecration',conditions:[]};
assert.equal(championAuraActive(champion),true);
assert.equal(championAuraActive({...champion,championAuraSuppressed:true}),false);
assert.equal(championAuraActive({...champion,conditions:[{name:'Unconscious'}]}),false);
assert.equal(championHitTargetEligible(champion,champion.id),true);
assert.equal(championHitTargetEligible(champion,'other'),false);
assert.equal(championSelfishResistance(1),2);
assert.equal(championSelfishResistance(3),3);
const marked=recordSelfishShield(champion,'foe',false);
assert.equal(championStrikeSpiritDamage(marked,'foe'),1);
assert.equal(championStrikeSpiritDamage(marked,'other'),0);

import { recordChampionSelfReaction,championReprisalDice,ironCommandEligible,ironCommandDecision } from '../src/lib/rules/progression/champion';
import { advanceScopedEffects } from '../src/lib/rules/effects/sourceScopedEffects';
for(const cause of ['obedience','iniquity']){
 const self={...champion,championCause:cause};
 assert.equal(championHitTargetEligible(self,self.id),true);
 assert.equal(championHitTargetEligible(self,'other'),false);
 const mark=recordChampionSelfReaction(self,'foe',true);
 assert.equal(championStrikeSpiritDamage(mark,'foe'),cause==='iniquity'?2:1);
 assert.equal(championStrikeSpiritDamage(mark,'other'),0);
 const clock={kind:'turn' as const,actorId:self.id,boundary:'end' as const};
 const first=advanceScopedEffects(mark.sourceScopedEffects??[],clock).active;
 const second=advanceScopedEffects(first,clock).active;
 assert.equal(championStrikeSpiritDamage({...mark,sourceScopedEffects:first},'foe'),cause==='iniquity'?2:1);
 assert.equal(championStrikeSpiritDamage({...mark,sourceScopedEffects:second},'foe'),0);
}
assert.equal(championReprisalDice(3),1);
assert.equal(championReprisalDice(5),2);
assert.equal(championReprisalDice(19),6);
assert.equal(ironCommandEligible({traits:['mindless']}),false);
assert.equal(ironCommandEligible({immunities:['mental']}),false);
assert.equal(ironCommandDecision({...champion,currentHp:1,tempHp:0},1),'kneel');
assert.equal(ironCommandDecision({...champion,currentHp:20,tempHp:0},1),'refuse');
const vengeance=applyCombatDamage([protectedTarget],{targetId:protectedTarget.id,rawDamage:18,damageType:'slashing',extra:{packets,reactionDamageIncrease:4}},protectedTarget.id,()=>1);
assert.equal(vengeance.damage,15);

import { blessedShieldFromNativeBase,blessedArmamentCritical,blessedSwiftnessSpeed } from '../src/lib/rules/progression/champion';
import { criticalSpecializationActive } from '../src/lib/rules/integration/criticalSpecialization';
const nativeShield={name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:14};
assert.deepEqual(blessedShieldFromNativeBase(nativeShield,3),{...nativeShield,hardness:8,maxHp:64,currentHp:58,brokenThreshold:32});
assert.equal(blessedShieldFromNativeBase(nativeShield,2),nativeShield);
const buildBlessing=(level:number,choice:'shield'|'armament'|'swiftness')=>buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',level),selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false,primaryWeaponId:'longsword',secondaryWeaponId:'dagger',championBlessingChoice:choice,championArmamentSlot:'secondary'});
const shieldBlessed=buildBlessing(3,'shield');
assert.equal(shieldBlessed.shield?.hardness,8);
assert.equal(shieldBlessed.shield?.maxHp,64);
assert.equal(buildBlessing(2,'shield').shield?.maxHp,20);
assert.equal(buildBlessing(2,'shield').championBlessing,undefined);
const armament=buildBlessing(3,'armament');
assert.equal(armament.weapons[0].propertyRunes.some(r=>r.name==='Ghost Touch'),false);
assert.equal(armament.weapons[1].propertyRunes.some(r=>r.name==='Ghost Touch'),true);
const armActor=initializeCombatants([armament],encounter,[]).find(c=>c.side==='pc')!;
assert.equal(blessedArmamentCritical(armActor,armActor.weapons[0].id),false);
assert.equal(criticalSpecializationActive(armActor,armActor.weapons[0]),false);
assert.equal(criticalSpecializationActive(armActor,armActor.weapons[1]),true);
const swift=initializeCombatants([buildBlessing(3,'swiftness')],encounter,[]).find(c=>c.side==='pc')!;
assert.equal(blessedSwiftnessSpeed(swift),5);
const mounted={...swift,mountedOnId:'mount'};
const mount={...protectedActor,id:'mount',mountedRiderId:mounted.id};
assert.equal(blessedSwiftnessSpeed(mounted,[mount]),0);
assert.equal(blessedSwiftnessSpeed(mount,[mounted]),5);

import { grandeurReveal } from '../src/lib/rules/progression/champion';
import { tickConditionDurations,hasCondition } from '../src/lib/rules/combat/conditionState';
import { getTargetVisibilityState } from '../src/lib/rules/combat/visibility';
const grand={...champion,id:'grand',championCause:'grandeur'};
const enemy={...protectedActor,id:'enemy',side:'enemy' as const,conditions:[{name:'Concealed' as const}]};
assert.equal(championHitTargetEligible(grand,enemy.id),true);
assert.equal(championHitTargetEligible(grand,grand.id),false);
const lit=grandeurReveal(enemy,grand,true);
assert.equal(hasCondition(lit,'Dazzled'),true);
assert.equal(getTargetVisibilityState({...grand,vision:'darkvision'},lit,encounter,new Map(),[],[]).state,'observed');
const litImmune=grandeurReveal({...enemy,immunities:['dazzled']},grand,true);
assert.equal(hasCondition(litImmune,'Dazzled'),false);
const firstLight=tickConditionDurations([lit],[grand.id],'end').combatants[0];
assert.equal(hasCondition(firstLight,'Champion Revealing Light'),true);
const secondLight=tickConditionDurations([firstLight],[grand.id],'end').combatants[0];
assert.equal(hasCondition(secondLight,'Champion Revealing Light'),false);
assert.equal(hasCondition(secondLight,'Concealed'),true);

import {viciousVengeanceBonus} from '../src/lib/rules/progression/champion';
{
 const feat={id:'feats:KaCpXuYuho3nnDUy',name:'Vicious Vengeance',category:'Class' as const,level:1,publishedFeatSourceId:'feats:KaCpXuYuho3nnDUy'} as import('../src/types/pf2e').ImportedFeat;
 const champion={...protectedActor,className:'Champion',level:1,championCause:'iniquity' as const,hasChampionsReaction:true,feats:[feat]};
 for(const level of [1,4,5,9,12,16,19,20])assert.equal(viciousVengeanceBonus({...champion,level}),championReprisalDice(level));
 assert.equal(viciousVengeanceBonus({...champion,championCause:'obedience'}),0);
 assert.equal(viciousVengeanceBonus({...champion,feats:[]}),0);
 assert.equal(viciousVengeanceBonus({...champion,feats:[{...feat,publishedFeatSourceId:'feats:wrong'}]}),0);
 assert.equal(viciousVengeanceBonus({...champion,side:'enemy'}),0);
 assert.equal(championStrikeSpiritDamage(recordChampionSelfReaction(champion,'foe',false),'foe'),2);
}

// Brilliant Flash is an additional independent one-round condition.
{
 const feat={id:'feats:BA7fzRbqpmeWrgqg',name:'Brilliant Flash',summary:'',ruleStatus:'custom' as const,category:'Class' as const,level:1,publishedFeatSourceId:'feats:BA7fzRbqpmeWrgqg'};
 const brilliant={...grand,className:'Champion',feats:[feat]};
 const revealed=grandeurReveal(enemy,brilliant,false);
 assert.equal(hasCondition(revealed,'Off-Guard'),true);
 assert.equal(hasCondition(grandeurReveal(enemy,{...brilliant,feats:[]},false),'Off-Guard'),false);
 assert.equal(hasCondition(grandeurReveal(enemy,{...brilliant,feats:[{...feat,publishedFeatSourceId:'feats:wrong'}]},false),'Off-Guard'),false);
 const expired=tickConditionDurations([revealed],[brilliant.id],'start').combatants[0];
 assert.equal(hasCondition(expired,'Off-Guard'),false);
 assert.equal(hasCondition(expired,'Champion Revealing Light'),true);
}

import {recordOngoingSelfishness,ongoingSelfishnessResistance} from '../src/lib/rules/progression/champion';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
{
 const feat={id:'feats:MRMW0EiuOO20pzG2',name:'Ongoing Selfishness',summary:'',ruleStatus:'custom' as const,category:'Class' as const,level:1,publishedFeatSourceId:'feats:MRMW0EiuOO20pzG2'};
 const self={...champion,className:'Champion',level:8,feats:[feat],resistances:[]};
 const attacker={...enemy,id:'selfish-foe'};
 const unrelated={...enemy,id:'other-foe'};
 const marked=recordOngoingSelfishness(self,attacker.id,unrelated.id);
 assert.equal(ongoingSelfishnessResistance(marked,attacker.id),3);
 assert.equal(ongoingSelfishnessResistance(marked,unrelated.id),0);
 const incoming={targetId:self.id,rawDamage:10,damageType:'fire',extra:{attackerId:attacker.id}};
 assert.equal(resolveCombatDamageMitigation([marked,attacker,unrelated],marked,incoming).total,7);
 assert.equal(resolveCombatDamageMitigation([marked,attacker,unrelated],marked,{...incoming,extra:{attackerId:unrelated.id}}).total,10);
 assert.equal(resolveCombatDamageMitigation([marked,attacker],marked,{...incoming,extra:{...incoming.extra,reactionResistance:6}}).total,4);
 const wrongEnd=advanceScopedEffects(marked.sourceScopedEffects??[],{kind:'turn',actorId:attacker.id,boundary:'end'}).active;
 assert.equal(ongoingSelfishnessResistance({...marked,sourceScopedEffects:wrongEnd},attacker.id),3);
 const ended=advanceScopedEffects(wrongEnd,{kind:'turn',actorId:unrelated.id,boundary:'end'}).active;
 assert.equal(ongoingSelfishnessResistance({...marked,sourceScopedEffects:ended},attacker.id),0);
 assert.equal(ongoingSelfishnessResistance({...marked,feats:[]},attacker.id),0);
}

import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {despairAuraReaches,classFeatSpatialSaveModifiers} from '../src/lib/rules/combat/classFeatPassives';
{
 const feat={id:'feats:wjnfdh6WzN7HbmeE',name:'Aura of Despair',publishedFeatSourceId:'feats:wjnfdh6WzN7HbmeE',category:'Class' as const,level:4,summary:'',ruleStatus:'custom' as const};
 const owner={...champion,className:'Champion',level:4,feats:[feat],x:0,y:0};
 const foe={...enemy,x:1,y:0,conditions:[]};
 assert.equal(despairAuraReaches(owner,foe,()=>true),true);
 assert.equal(despairAuraReaches(owner,{...foe,x:4},()=>true),false);
 assert.equal(despairAuraReaches({...owner,championAuraSuppressed:true},foe,()=>true),false);
 assert.equal(despairAuraReaches(owner,foe,()=>false),false);
 assert.equal(despairAuraReaches({...owner,feats:[]},foe,()=>true),false);
 assert.equal(classFeatSpatialSaveModifiers([owner],foe,'will',['fear'],false,()=>true)[0]?.value,-1);
 assert.deepEqual(classFeatSpatialSaveModifiers([owner],foe,'will',['mental'],false,()=>true),[]);
 const end=(value:number,x:number,enabled=true)=>{
  const ending={...foe,x,conditions:value?[{name:'Frightened' as const,value}]:[]};
  const result=settleTurnBoundary([{...owner,championAuraSuppressed:!enabled},ending],ending.id,1,new Set([ending.id]),{sizeGeometry:{encounter,tileMap:new Map()}});
  return result.state.find(a=>a.id===ending.id)!.conditions.find(k=>k.name==='Frightened')?.value??0;
 };
 assert.equal(end(1,1),1);
 assert.equal(end(2,1),1);
 assert.equal(end(0,1),0);
 assert.equal(end(1,4),0);
 assert.equal(end(1,1,false),0);
}

// Blessed Swiftness is an ally-only status bonus against movement-triggered
// enemy reactions at the live aura position, not a permanent defense boost.
import {blessedSwiftnessReactionDefense} from '../src/lib/rules/progression/champion';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
{
 const origin={...swift,x:1,y:1,conditions:[],reactionAvailable:false};
 const ally={...protectedActor,x:4,y:1};
 const foe={...enemy,x:4,y:2};
 const bonus=(owner:Combatant=origin,recipient:Combatant=ally,attacker:Combatant=foe,movement=true)=>blessedSwiftnessReactionDefense(recipient,attacker,[owner,recipient,attacker],movement,encounter,new Map());
 assert.equal(stackModifiers(bonus()).total,2);
 assert.equal(stackModifiers([...bonus(),{source:'other status',type:'status',value:3}]).total,3);
 assert.deepEqual(bonus(origin,ally,foe,false),[]);
 assert.deepEqual(bonus({...origin,championAuraSuppressed:true}),[]);
 assert.deepEqual(bonus({...origin,conditions:[{name:'Unconscious'}]}),[]);
 assert.deepEqual(bonus({...origin,feats:[]}),[]);
 const unstamped=origin.feats?.map(f=>f.name==='Blessed Swiftness'?{...f,publishedFeatSourceId:undefined}:f);
 assert.equal(stackModifiers(bonus({...origin,feats:unstamped})).total,2);
 const conflicting=origin.feats?.map(f=>f.name==='Blessed Swiftness'?{...f,publishedFeatSourceId:'class-features:wrong'}:f);
 assert.deepEqual(bonus({...origin,feats:conflicting}),[]);
 assert.deepEqual(bonus(origin,{...ally,x:5}),[]);
 assert.deepEqual(bonus(origin,origin),[]);
 assert.deepEqual(bonus(origin,ally,{...foe,side:'pc'}),[]);
}

import {settleLiberatingFollowup} from '../src/lib/rules/integration/liberatingStep';
{
 const ally:Combatant={...protectedActor,x:2,y:2,conditions:[{name:'Grabbed',sourceId:enemy.id,spellDC:1}],attacksThisTurn:0,reactionAvailable:false};
 const foe:Combatant={...enemy,x:3,y:2};
 const state=[ally,foe];
 const result=settleLiberatingFollowup(state,ally.id,foe.id,foe.id,20,encounter,new Map()).find(c=>c.id===ally.id)!;
 assert.equal(result.conditions.some(c=>c.name==='Grabbed'),false);
 assert.equal(result.actionsRemaining,ally.actionsRemaining);
 assert.equal(result.reactionAvailable,false);
 assert.equal(result.attacksThisTurn,0);
 assert.equal(settleLiberatingFollowup(state,foe.id,ally.id,foe.id,20,encounter,new Map()),state);
}
{
 // Unimpeded Step: the Liberating Step retreat ignores difficult terrain.
 const ally:Combatant={...protectedActor,x:2,y:2,conditions:[],attacksThisTurn:0,reactionAvailable:false};
 const foe:Combatant={...enemy,x:3,y:2};
 const tiles=new Map([0,1,2,3,4].flatMap(y=>[0,1].map(x=>[x+','+y,{x,y,terrain:'difficult' as const,elevationFt:0}] as const)));
 const plain=settleLiberatingFollowup([ally,foe],ally.id,foe.id,foe.id,20,encounter,tiles,true).find(c=>c.id===ally.id)!;
 assert.equal(plain.x,2);
 const free=settleLiberatingFollowup([ally,foe],ally.id,foe.id,foe.id,20,encounter,tiles,true,true).find(c=>c.id===ally.id)!;
 assert.equal(free.x,1);
 assert.equal(free.conditions.some(c=>c.name==='Unimpeded'),false);
}

import {championDamageChoices} from '../src/lib/rules/integration/championDamageChoices';
{
 const owner:Combatant={...champion,x:1,y:1,reactionAvailable:true,conditions:[]};
 const ally:Combatant={...protectedActor,x:2,y:1,conditions:[]};
 const foe:Combatant={...enemy,x:3,y:1};
 const packets=[{type:'fire',amount:8}];
 assert.equal(championDamageChoices([owner,ally,foe],ally,foe,packets,new Map())[0]?.reactorId,owner.id);
 assert.deepEqual(championDamageChoices([{...owner,reactionAvailable:false},ally,foe],ally,foe,packets,new Map()),[]);
 assert.deepEqual(championDamageChoices([owner,ally,foe],ally,{...foe,side:'pc'},packets,new Map()),[]);
 assert.deepEqual(championDamageChoices([owner,ally,foe],ally,foe,[{type:'fire',amount:0}],new Map()),[]);
}

import {championArmamentDailyOptions,settleChampionArmamentDaily} from '../src/lib/campaigns/championBlessingAdvancement';
import {SHIFT_WEAPON,shiftingForms} from '../src/lib/shiftingWeapon';
import {executeBasicAction,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {propertyRuneCriticalConditions,propertyRunePersistent} from '../src/lib/rules/integration/propertyRuneRiders';
{
 const blade=armament.weapons[0],old=armament.weapons[1];
 const withPurchased={...armament,weapons:[{...blade,propertyRunes:[{name:'Ghost Touch'}]},old]};
 const choice=JSON.stringify([blade.id,'Fearsome']);
 assert(championArmamentDailyOptions(withPurchased).some(o=>o.value===choice));
 const moved=settleChampionArmamentDaily(withPurchased,choice)!;
 assert(moved.weapons[0].propertyRunes.some(r=>r.name==='Ghost Touch'&&!r.grantedBy));
 assert(moved.weapons[0].propertyRunes.some(r=>r.name==='Fearsome'&&r.grantedBy==='champion-blessing'));
 assert(!moved.weapons[1].propertyRunes.some(r=>r.grantedBy==='champion-blessing'));
 const fear=propertyRuneCriticalConditions(armActor,moved.weapons[0],enemy,true);
 assert.equal(fear[0]?.name,'Frightened');
 assert.deepEqual(propertyRuneCriticalConditions(armActor,moved.weapons[0],{...enemy,immunities:['mental']},true),[]);
 const vital=settleChampionArmamentDaily(moved,JSON.stringify([blade.id,'Vitalizing']))!;
 const undead={...enemy,traits:['undead'],immunities:[]};
 assert.equal(propertyRunePersistent(vital.weapons[0],undead,false)[0]?.formula,'1d6');
 assert.equal(propertyRuneCriticalConditions(armActor,vital.weapons[0],undead,true,armActor.id)[0]?.durationRounds,2);
 assert.deepEqual(propertyRunePersistent(vital.weapons[0],{...undead,traits:['beast']},true),[]);
 // Shifting: any other melee weapon with the same Hands entry, runes kept.
 const shifting=settleChampionArmamentDaily(moved,JSON.stringify([blade.id,'Shifting']))!.weapons[0];
 assert(shiftingForms(shifting).every(f=>f.hands===1&&!f.isRanged&&f.name!=='Longsword'));
 const holder:Combatant={...armActor,championBlessing:{kind:'armament',weaponId:shifting.id,rune:'Shifting'},weapons:[shifting],heldWeaponHands:{[shifting.id]:1},actionsRemaining:3,reactionAvailable:false,conditions:[],x:1,y:1};
 const flail=shiftingForms(shifting).find(f=>f.id==='flail')!;
 const ask=(formId:string)=>equipmentRequest('shift',holder.id,SHIFT_WEAPON,{kind:'weapon',weaponId:shifting.id,form:formId});
 const g={encounter,tileMap:new Map()};
 const shift=executeBasicAction(initialCombatantSnapshot([holder]),ask(flail.id),0,g);
 const shifted=shift.state[0];
 assert.equal(shifted.actionsRemaining,2);
 assert.deepEqual([shifted.weapons[0].name,shifted.weapons[0].group,shifted.weapons[0].damageDie,shifted.weapons[0].id],[flail.name,flail.group,flail.die,shifting.id]);
 assert.deepEqual(shifted.weapons[0].propertyRunes,shifting.propertyRunes);
 assert.equal(shifted.weapons[0].attackBonus,shifting.attackBonus);
 assert(blessedArmamentCritical(shifted,shifting.id));
 assert.equal(executeBasicAction(initialCombatantSnapshot([holder]),ask('greataxe'),0,g).receipts.length,0,'another number of hands');
 assert(!championArmamentDailyOptions(moved).some(o=>o.value===JSON.stringify([blade.id,'Returning'])),'Returning needs a thrown weapon');
}

import {projectBlessedShield,advanceBlessedShield} from '../src/lib/rules/progression/champion';
{
 const minor=projectBlessedShield(nativeShield,3);
 assert.equal(minor.maxHp,64);
 assert.equal(projectBlessedShield(minor,3).maxHp,64);
 const damaged={...minor,currentHp:40};
 const greater=projectBlessedShield(damaged,7);
 assert.equal(greater.maxHp,72); // steel shield +52 HP, capped at 80
 assert.equal(greater.currentHp,48);
 assert.equal(projectBlessedShield({...minor,currentHp:0},7).currentHp,0);
 const sturdy={name:'Sturdy Shield (Lesser)',acBonus:2,hardness:10,maxHp:80,currentHp:69,equipmentSourceId:'equipment:nDZX25OwoN0Imrq6'};
 assert.equal(projectBlessedShield(sturdy,7).hardness,11);
 assert.equal(projectBlessedShield(sturdy,3).hardness,10);
 const leveled=advanceBlessedShield({...shieldBlessed,level:6},7)!;
 assert.equal(leveled.maxHp,72);
}

import './champion-deity-devotion.cases';

// Blessed Armament can follow real equipment acquired during the campaign.
import {addInventoryItem} from '../src/lib/inventoryState';
import {championBlessingOptions} from '../src/lib/campaigns/championBlessingAdvancement';
{
 const stock=addInventoryItem(armament,{name:'Glaive',equipmentSourceId:'equipment:vlnzTSsRmWeSkt9O',category:'weapon',carryState:'stowed'});
 assert.ok(stock.ok);
 if(!stock.ok)throw Error('Could not acquire Glaive');
 const acquired=stock.sheet.weapons.find(w=>w.id.startsWith('wpn-inv-')&&w.equipmentSourceId==='equipment:vlnzTSsRmWeSkt9O')!;
 assert.ok(acquired);
 const choice=JSON.stringify([acquired.id,'Fearsome']);
 assert.ok(championArmamentDailyOptions(stock.sheet).some(o=>o.value===choice));
 const reassigned=settleChampionArmamentDaily(stock.sheet,choice)!;
 assert.ok(reassigned.weapons.find(w=>w.id===acquired.id)?.propertyRunes.some(r=>r.name==='Fearsome'&&r.grantedBy==='champion-blessing'));
 assert.ok(!reassigned.weapons.find(w=>w.id===armament.weapons[1].id)?.propertyRunes.some(r=>r.grantedBy==='champion-blessing'));
 const live=initializeCombatants([reassigned],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(blessedArmamentCritical(live,acquired.id),true);
 assert.equal(blessedArmamentCritical({...live,feats:[]},acquired.id),false);
 const dropped={...stock.sheet,inventory:stock.sheet.inventory?.map(i=>i.linkedWeaponId===acquired.id?{...i,carryState:'dropped' as const}:i)};
 assert.ok(!championArmamentDailyOptions(dropped).some(o=>o.value===choice));
 const forged={...stock.sheet,inventory:stock.sheet.inventory?.filter(i=>i.linkedWeaponId!==acquired.id)};
 assert.ok(!championArmamentDailyOptions(forged).some(o=>o.value===choice));
 const conflicting={...stock.sheet,inventory:stock.sheet.inventory?.map(i=>i.linkedWeaponId===acquired.id?{...i,equipmentSourceId:'equipment:wrong'}:i)};
 assert.ok(!championArmamentDailyOptions(conflicting).some(o=>o.value===choice));
 const before=addInventoryItem(buildBlessing(2,'armament'),{name:'Glaive',equipmentSourceId:'equipment:vlnzTSsRmWeSkt9O',category:'weapon',carryState:'stowed'});
 assert.ok(before.ok);
 if(before.ok){
  const id=before.sheet.weapons.find(w=>w.equipmentSourceId==='equipment:vlnzTSsRmWeSkt9O')!.id;
  assert.ok(championBlessingOptions(before.sheet).includes('armament:'+id+':Fearsome'));
 }
 assert.equal(blessedSwiftnessSpeed({...swift,feats:[]}),0);
 assert.equal(blessedSwiftnessSpeed({...swift,feats:swift.feats?.map(f=>f.name==='Blessed Swiftness'?{...f,publishedFeatSourceId:'class-features:wrong'}:f)}),0);
}

// A free Escape uses the same scoped statistic, MAP and roll rewards as an
// ordinary Escape, rather than an unmodified skill roll.
import {escapeRolledStatistic} from '../src/lib/rules/integration/conditionRecoveryActions';
{
 const hold={name:'Grabbed',sourceId:enemy.id,spellDC:10} as const;
 const ally:Combatant={...protectedActor,x:2,y:2,attacksThisTurn:2,reactionAvailable:false,conditions:[hold,{name:'Guidance'},{name:'Guidance Armed'}]};
 const foe:Combatant={...enemy,x:3,y:2};
 const projected={...ally,attacksThisTurn:0};
 const best=Math.max(escapeRolledStatistic(projected,hold,[ally,foe],'athletics').total,escapeRolledStatistic(projected,hold,[ally,foe],'acrobatics').total);
 const bound={...hold,spellDC:10+best};
 const guided={...ally,conditions:[bound,...ally.conditions.slice(1)]};
 const result=settleLiberatingFollowup([guided,foe],guided.id,foe.id,foe.id,10,encounter,new Map()).find(c=>c.id===guided.id)!;
 assert.ok(!result.conditions.some(c=>c.name==='Grabbed'));
 assert.ok(!result.conditions.some(c=>c.name==='Guidance'||c.name==='Guidance Armed'));
 assert.equal(result.attacksThisTurn,2);
 assert.equal(result.actionsRemaining,guided.actionsRemaining);
 assert.equal(result.reactionAvailable,false);
 const ownBest=Math.max(escapeRolledStatistic(guided,bound,[guided,foe],'athletics').total,escapeRolledStatistic(guided,bound,[guided,foe],'acrobatics').total);
 const ownBound={...bound,spellDC:Math.max(1,10+ownBest)};
 const own={...guided,conditions:[ownBound,...guided.conditions.slice(1)]};
 const ownResult=settleLiberatingFollowup([own,foe],own.id,foe.id,own.id,10,encounter,new Map()).find(c=>c.id===own.id)!;
 assert.equal(ownResult.attacksThisTurn,3);
 assert.equal(ownResult.actionsRemaining,own.actionsRemaining);
 const locked={...guided,escapeLockedThisTurn:true};
 const noRoll=settleLiberatingFollowup([locked,foe],locked.id,foe.id,foe.id,10,encounter,new Map()).find(c=>c.id===locked.id)!;
 assert.ok(noRoll.conditions.some(c=>c.name==='Grabbed'));
 assert.ok(noRoll.conditions.some(c=>c.name==='Guidance'));
 assert.equal(noRoll.attacksThisTurn,2);
}

import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {DESPERATE_PRAYER,desperatePrayerReady,desperatePrayerRequest} from '../src/lib/rules/integration/desperatePrayer';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
{
 // Desperate Prayer: at the start of a turn with no Focus Points, a free
 // action grants one Focus Point that only a devotion spell can spend, and
 // an unspent point is lost at the end of the turn. Once per day.
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',1),subclassName:'Justice Cause',selectedFeats:[],freeArchetypeFeats:[],attachCompanion:false});
 const base=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
 const pc:Combatant={...base,feats:[...(base.feats??[]),classifyImportedFeat('Desperate Prayer','Class',1)],focusPointsCurrent:0,focusPointsMax:1,x:0,y:0};
 const foe={...enemy,x:5,y:5,conditions:[]};
 const start=(state:Combatant[])=>settleTurnBoundary(state,foe.id,1,new Set([foe.id]),{sizeGeometry:{encounter,tileMap:new Map()}}).state;
 const begun=start([{...pc},foe]).find(a=>a.id===pc.id)!;
 const g={encounter,tileMap:new Map(),strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:pc.id}};
 assert.ok(desperatePrayerReady(begun,pc.id));
 assert.ok(!desperatePrayerReady(start([{...pc,focusPointsCurrent:1},foe]).find(a=>a.id===pc.id)!,pc.id),'needs no Focus Points at turn start');
 assert.ok(!desperatePrayerReady(start([{...pc,feats:base.feats},foe]).find(a=>a.id===pc.id)!,pc.id),'needs the feat');
 const live={...begun,actionsRemaining:3};
 const result=dispatchCombatAction(initialCombatantSnapshot([live,foe]),desperatePrayerRequest('prayer',pc.id),0,g,{next:()=>0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const prayed=result.snapshot.state.find(a=>a.id===pc.id)!;
 assert.equal(prayed.focusPointsCurrent,1);
 assert.equal(prayed.actionsRemaining,3,'free action');
 assert.ok(prayed.daily?.classFeatureDailyUses?.includes(DESPERATE_PRAYER));
 const options=buildCastOptions(prayed);
 assert.ok(options.find(o=>o.spell.name==='Lay on Hands')?.usable,'devotion spell can spend it');
 // Once per day: a second use is refused.
 const again=previewBasicAction(initialCombatantSnapshot([{...prayed,focusPointsCurrent:0},foe]),desperatePrayerRequest('again',pc.id),g);
 assert.ok(again.route==='resolver'&&!again.result.allowed);
 // Unspent, the point is lost at the end of the turn.
 const ended=settleTurnBoundary([prayed,foe],pc.id,1,new Set([pc.id]),{sizeGeometry:{encounter,tileMap:new Map()}}).state.find(a=>a.id===pc.id)!;
 assert.equal(ended.focusPointsCurrent,0);
 assert.equal(ended.daily?.restrictedFocus,undefined);
 console.log('Desperate Prayer passed');
}
import './champion-oaths.cases';
import './domain-spells.cases';
