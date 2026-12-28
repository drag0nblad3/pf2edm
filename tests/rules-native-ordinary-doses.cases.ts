import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {timedConsumableWaterBreathing,timedConsumableFlySpeed,timedConsumableStoneFist} from '../src/lib/rules/integration/timedConsumableEffects';
import {reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {strikeLethality} from '../src/lib/rules/combat/strikeLethality';
import {externalRemedy,externalRecoveryGrant,recoveryTreatmentModifiers} from '../src/lib/rules/integration/externalRemedyDefinitions';
import {externalRemedyIssue,settleExternalRemedy} from '../src/lib/rules/integration/externalConditionRemedy';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isOrdinaryHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {probePartyConsumables} from '../src/lib/rules/integration/partyConsumableGreenlight';
import {isNativeDrinkConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {combatConditionCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {advanceElapsedConditions,persistentElapsedCondition} from '../src/lib/rules/integration/elapsedConditions';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {applySaveFeatures} from '../src/lib/rules/combat/statistics';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {advanceCombatOwnedEffects,applyLiveCompiledEffect} from '../src/lib/rules/integration/liveCompiledEffects';
import {grantCombatTemporaryHp,settleCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC} from '../src/lib/rules/combat/statistics';
import {timedConsumableGrant} from '../src/lib/rules/integration/timedConsumableEffects';
import {timedConsumableClimbSpeed} from '../src/lib/rules/integration/timedConsumableEffects';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {timedConsumableSwimEqualsLand} from '../src/lib/rules/integration/timedConsumableEffects';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {activeReviewedMutagens,planReviewedMutagenReplacement} from '../src/lib/rules/integration/reviewedMutagenLifecycle';
import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {reconcileCombatMutation} from '../src/lib/rules/integration/basicCombatState';
import {reviewedOrdinaryDoseStock,publishedHealingActivationBound} from '../src/lib/rules/integration/healingConsumableAdmission';
import {ownedRecoveryCheckDC} from '../src/lib/rules/integration/dyingState';
import {timedPersistentDamageResistance} from '../src/lib/rules/integration/timedConsumableEffects';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';

const item:ConsumableItem={id:'healing-elixir',name:'Test elixir',category:'elixir',healFormula:'1d6+2',quantity:1,usedThisSession:0};
const actor:Combatant={...hero,saves:{fortitude:5,reflex:4,will:3},currentHp:10,maxHp:30,tempHp:0,actionsRemaining:3,conditions:[],consumables:[item],heldWeaponHands:{},heldItemHands:{'owned-elixir':1},carriedItems:[{id:'owned-elixir',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1,attacksThisTurn:2};
const geometry={...defensiveGeometry.strike!,turnOwnerId:actor.id};

// Ordinary one-action tea effects use the owned drink route.
for(const [suffix,seconds,kind] of [
 ['n5xlR7ApXgfJRkbF',3600,'sleep'],
 ['Cz0XxRVMma7cllCd',3600,'mental'],
 ['RK03uy9os4H0dUfS',600,'skills'],
 ['ByaYlK0QmnqEbCE2',600,'covenant'],
] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 assert.equal(source.category,'potion');
 const dose:ConsumableItem={...item,name:source.n,category:'potion',equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,conditions:[],skills:{athletics:5,acrobatics:5,diplomacy:5},speedFt:25,feats:[],className:undefined,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'ordinary-tea:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Ordinary tea unexpectedly rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Ordinary tea failed: '+suffix);
 const after=result.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='skills'){
  for(const skill of ['athletics','acrobatics'] as const){
   assert.equal(resolveCombatSkillCheck(after,skill).total,resolveCombatSkillCheck(owner,skill).total+1);
   assert.equal(resolveCombatSkillCheck(expired,skill).total,resolveCombatSkillCheck(owner,skill).total);
  }
 }else if(kind==='sleep'||kind==='mental'){
  const unrelated=kind==='sleep'?'mental':'sleep';
  assert.equal(resolveEffectSave(after,'will',[kind]).total,resolveEffectSave(owner,'will',[kind]).total+1);
  assert.equal(resolveEffectSave(after,'will',[unrelated]).total,resolveEffectSave(owner,'will',[unrelated]).total);
  assert.equal(resolveEffectSave(expired,'will',[kind]).total,resolveEffectSave(owner,'will',[kind]).total);
 }else{
  assert.equal(resolveCombatSkillCheck(after,'diplomacy').total,resolveCombatSkillCheck(owner,'diplomacy').total+1);
  assert.equal(resolveCombatPerceptionDC(after).dc,resolveCombatPerceptionDC(owner).dc+1);
  assert.equal(resolveCombatPerceptionCheck(after,{}).total,resolveCombatPerceptionCheck(owner,{}).total);
  assert.equal(resolveCombatPerceptionDC(expired).dc,resolveCombatPerceptionDC(owner).dc);
 }
}
console.log('Ordinary teas: native expenditure, exact scopes and expiry.');

// The same paid healing transaction handles the entire published oil family.
for(const [suffix,formula,amount] of [["fTQ5e4utVfgtXV1e","1d8",8],["BSInwFNVBVkfFK0B","2d8+5",21],["YHev1WJ2tOiTBg9o","3d8+10",34],["RhOx5wenvlljzOku","6d8+20",68],["obER4cKi8UbGhSg7","8d8+30",94]] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 const dose:ConsumableItem={...item,name:source.n,category:'other',equipmentSourceId:source.id,healFormula:formula};
 const owner:Combatant={...actor,currentHp:1,maxHp:150,voidHealing:true,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const run=(a:Combatant,id:string)=>routeNativeHealingConsumable(initialCombatantSnapshot([a]),id,a.id,dose.id,g,{next:()=>0.999999});
 const result=run(owner,'void-oil:'+suffix);
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Oil activation failed: '+suffix);
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,1+amount);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.heldItemHands?.['owned-elixir'],undefined);
 const undead=run({...owner,voidHealing:undefined,traits:['undead']},'undead-oil:'+suffix);
 assert.equal(undead.kind,'native','any undead creature regains Hit Points');
 for(const invalid of [{...owner,voidHealing:false},{...owner,consumables:[{...dose,healFormula:'1d4'}]}]){
  const rejected=run(invalid,'invalid-oil:'+suffix);
  assert.equal(rejected.kind,'unsupported');
 }
}
console.log('Five published void healing oils: ordinary application, target eligibility and exact dose settlement.');

{
 const source=lookupEquipment('equipment:qyjaueXduvCUeDbp')!;
 const dose=reviewedOrdinaryDoseStock(source,item.id,1)!;
 assert.equal(dose.healFormula,'2d8+5');
 assert.ok(publishedHealingActivationBound(dose));
 const owner:Combatant={...actor,currentHp:1,maxHp:50,voidHealing:false,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'resurrection-tea',owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>0.999999});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Resurrection Tea failed');
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,22);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(ownedRecoveryCheckDC(after,2),ownedRecoveryCheckDC(owner,2)-1);
 assert.equal(ownedRecoveryCheckDC({...after,conditions:advanceElapsedConditions(after.conditions,28920)},2),ownedRecoveryCheckDC(owner,2));
 assert.equal(isOrdinaryHealingConsumable({...dose,healFormula:'1d8'}),false);
}
for(const [id,value] of [['8g2U2PMC0lkPZEvq',5],['LNzJ2WwTg58g7vam',10],['3UXsXwUbvOdpPg6b',20]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose=reviewedOrdinaryDoseStock(source,item.id,1)!;
 assert.ok(dose);
 const owner:Combatant={...actor,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'blood-booster:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Blood Booster failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(timedPersistentDamageResistance(after.conditions,'bleed'),value);
 assert.equal(timedPersistentDamageResistance(after.conditions,'poison'),value);
 assert.equal(timedPersistentDamageResistance(after.conditions,'fire'),0);
 assert.equal(persistentRecoveryDC(after,'bleed'),10);
 assert.equal(timedPersistentDamageResistance(advanceElapsedConditions(after.conditions,720),'bleed'),0);
}
console.log('Resurrection Tea and Blood Booster: paid activation and scoped recovery mechanics');

import {liveQuickenedActions,recoverLiveTurnActions} from '../src/lib/rules/combat/conditionState';
import {playerActionPayment} from '../src/lib/playerRules';
import {projectPacketDefenses} from '../src/lib/damagePackets';
for(const [id,seconds] of [['kORpovlPYicysr2g',60],['zC7LipQPHRYw2RXx',600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose=reviewedOrdinaryDoseStock(source,item.id,1)!;
 assert.ok(dose,'published spell-effect potion must enter owned stock');
 const owner:Combatant={...actor,conditions:[],quickenedAction:false,resistances:[],weaknesses:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'spell-effect-dose:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Potion unexpectedly rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Spell-effect potion failed: '+id);
 const after=result.result.snapshot.state[0],expired=advanceElapsedConditions(after.conditions,120+seconds);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.heldItemHands?.['owned-elixir'],undefined);
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
 if(id==='kORpovlPYicysr2g'){
  assert.equal(after.quickenedAction,false,'no immediate extra action on drinking');
  assert.equal(recoverLiveTurnActions(after.conditions).quickened,true);
  const allowed=liveQuickenedActions(after.conditions);
  assert.deepEqual(allowed,['strike','stride']);
  assert.equal(playerActionPayment(0,true,false,1,'stride',allowed)?.useQuickened,true);
  assert.equal(playerActionPayment(0,true,false,1,'strike',allowed)?.useQuickened,true);
  assert.equal(playerActionPayment(0,true,false,1,'ordinary',allowed),null);
  assert.equal(recoverLiveTurnActions(expired).quickened,false);
 }else{
  const defenses=projectPacketDefenses(after);
  assert.ok(defenses.resistances.some(r=>r.type==='bludgeoning'&&r.value===2));
  assert.ok(defenses.resistances.some(r=>r.type==='piercing'&&r.value===2));
  assert.ok(!defenses.resistances.some(r=>r.type==='slashing'));
  assert.ok(defenses.weaknesses.some(w=>w.type==='fire'&&w.value===3));
  const end=projectPacketDefenses({...after,conditions:expired});
  assert.ok(!end.resistances.some(r=>r.type==='piercing'));
  assert.ok(!end.weaknesses.some(w=>w.type==='fire'));
 }
}
console.log('Quickness and Oak potions: paid source-bound spell-effect grants, action scope, IWR and expiry.');


// Source-bound locomotion and fist drinks: ordinary stock, one action,
// trusted elapsed time, independent effect readers, and expiry.
for(const [suffix,seconds,kind] of [
 ['WQhnfj1LbrEzvh8z',3600,'breath'],
 ['YcvSw7Zn3oyqlJaw',3600,'fist'],
 ['KlJSw919hpN6V9oK',60,'fly'],
 ['E999hL7XlAlfZhjK',3600,'fly'],
] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 const dose=reviewedOrdinaryDoseStock(source,'mobility-dose:'+suffix,1);
 assert.ok(dose,source.n);
 const owner:Combatant={...actor,conditions:[],consumables:[dose],carriedItems:[{id:'mobility-dose',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id}],heldItemHands:{'mobility-dose':1},heldWeaponHands:{},freeHands:1};
 const start=initialCombatantSnapshot([owner]);
 const result=routeNativeHealingConsumable(start,'mobility-activate:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Timed dose unexpectedly rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Timed mobility dose failed: '+suffix);
 const after=result.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,owner.actionsRemaining-1);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
 assert.equal(after.heldItemHands?.['mobility-dose'],undefined);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 const fist={name:'Fist',weaponCategory:'unarmed',group:'brawling',damageType:'bludgeoning',isRanged:false,traits:['unarmed','nonlethal']} as const;
 const ordinaryFist={...fist,traits:[...fist.traits]};
 if(kind==='breath'){
  assert.ok(timedConsumableWaterBreathing(after.conditions));
  assert.equal(timedConsumableWaterBreathing(expired.conditions),false);
 }else if(kind==='fly'){
  assert.equal(timedConsumableFlySpeed(after.conditions),40);
  assert.equal(reviewedFlySpeed(after),40);
  assert.equal(timedConsumableFlySpeed(expired.conditions),undefined);
 }else{
  assert.ok(timedConsumableStoneFist(after.conditions,ordinaryFist));
  assert.equal(timedConsumableStoneFist(after.conditions,{...ordinaryFist,name:'Jaws'}),false);
  assert.equal(strikeLethality(ordinaryFist,undefined,after).nonlethal,false);
  assert.equal(strikeLethality(ordinaryFist,true,after).penalty,-2);
  assert.equal(strikeLethality(ordinaryFist,undefined,expired).nonlethal,true);
 }
 assert.equal(timedConsumableGrant(dose,undefined,owner.id),undefined);
}

import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,setInventoryItemInvested,ensureCharacterInventory} from '../src/lib/inventoryState';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {refreshDailyResources} from '../src/lib/dailyResources';
import {wornUseOptions,wornUseRequest} from '../src/lib/rules/integration/wornUses';

for(const [sourceId,amount] of [['equipment:o1zKhvYUUc1hE2AE',19],['equipment:0GOHTXBxs6H6ARBz',39]] as const){
 const source=lookupEquipment(sourceId)!;
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const acquired=addInventoryItem(pc,{name:source.n,equipmentSourceId:sourceId,carryState:'worn'});
 assert.ok(acquired.ok);
 const physical=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===sourceId)!;
 assert.ok(physical);
 const equipped=setInventoryItemInvested(acquired.sheet,physical.id,true);
 assert.ok(equipped.ok);
 const bearer={...hero,carriedItems:ordinaryCombatItems(equipped.sheet),heldWeaponHands:{},heldItemHands:{},actionsRemaining:3,daily:equipped.sheet.daily};
 const recipient={...hero,id:'healing-ally',x:1,y:0,currentHp:1,maxHp:100};
 const option=wornUseOptions(bearer)[0];
 assert.ok(option?.ready);
 const g={...defensiveGeometry,strike:{...defensiveGeometry.strike!,turnOwnerId:bearer.id}};
 const random={next:()=>0.999999};
 const snapshot=initialCombatantSnapshot([bearer,recipient]);
 const request=wornUseRequest('glove-use:'+sourceId,bearer.id,recipient.id,option.id);
 const run=dispatchCombatAction(snapshot,request,snapshot.revision,g,random);
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route));
 const spent=run.snapshot.state.find(c=>c.id===bearer.id)!;
 assert.equal(spent.actionsRemaining,2);
 assert.equal(run.snapshot.state.find(c=>c.id===recipient.id)?.currentHp,1+amount);
 assert.equal(wornUseOptions(spent)[0].ready,false);
 // A new encounter with the same daily state does not refresh a physical use.
 const retry=initialCombatantSnapshot([{...spent,actionsRemaining:3},recipient]);
 const second=dispatchCombatAction(retry,{...request,id:request.id+':again'},retry.revision,g,random);
 assert.ok(second.route.route!=='resolver'||second.route.result.status!=='completed');
 const rested={...spent,daily:refreshDailyResources(equipped.sheet,spent.daily)};
 assert.equal(wornUseOptions(rested)[0].ready,true);
 for(const target of [{...recipient,x:4},{...recipient,voidHealing:true},{...recipient,side:'enemy' as const}]){
  const start=initialCombatantSnapshot([bearer,target]);
  const rejected=dispatchCombatAction(start,{...request,id:request.id+':invalid'},start.revision,g,random);
  assert.ok(rejected.route.route!=='resolver'||rejected.route.result.status!=='completed');
  assert.equal(rejected.snapshot.state[0].actionsRemaining,3);
 }
 const unworn={...bearer,carriedItems:ordinaryCombatItems(acquired.sheet)};
 assert.equal(wornUseOptions(unworn).length,0);
}
console.log('Healer’s Touch: both physical invested tiers, ordinary native healing, daily preparation recovery and invalid targets.');

{
 const source=lookupEquipment('equipment:BKdzb8hu3kZtKH3Z')!;
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const acquired=addInventoryItem(pc,{name:source.n,equipmentSourceId:source.id,carryState:'worn'});assert.ok(acquired.ok);
 const entry=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===source.id)!;
 const equipped=setInventoryItemInvested(acquired.sheet,entry.id,true);assert.ok(equipped.ok);
 const bearer={...hero,speedFt:25,conditions:[],carriedItems:ordinaryCombatItems(equipped.sheet),heldWeaponHands:{},heldItemHands:{},actionsRemaining:3,daily:equipped.sheet.daily};
 const option=wornUseOptions(bearer).find(o=>o.sourceId===source.id)!;assert.ok(option?.ready&&option.selfOnly);
 const dashEncounter={...defensiveGeometry.strike!.encounter,id:'bracelet-dash-fixture'};
 const g={...defensiveGeometry,encounter:dashEncounter,strike:{...defensiveGeometry.strike!,encounter:dashEncounter,turnOwnerId:bearer.id,nowSeconds:1000}};
 const snapshot=initialCombatantSnapshot([bearer]);
 const request=wornUseRequest('bracelet-dash',bearer.id,bearer.id,option.id);
 const random={next:()=>{throw Error('Jangling Dash unexpectedly rolled');}};
 const run=dispatchCombatAction(snapshot,request,snapshot.revision,g,random);
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route));
 const spent=run.snapshot.state[0];
 assert.equal(spent.actionsRemaining,2);
 assert.equal(wornUseOptions(spent).find(o=>o.sourceId===source.id)?.ready,false);
 assert.equal(movementAllowanceFt(spent,[spent],'stride'),movementAllowanceFt(bearer,[bearer],'stride')+10);
 assert.equal(spent.speedFt,bearer.speedFt);
 const stacked=applyLiveCompiledEffect([spent],{source:{id:'test:competing-speed',kind:'spell',name:'Competing speed',origin:'test:fixture'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{id:'test:competing-speed/rule:0',kind:'modifier',selectors:['land-speed'],value:5,type:'status',predicate:{all:[]},requiresEffectTraits:false}]},{id:'test:competing-speed:application',originId:spent.id,recipientId:spent.id,encounterId:g.strike.encounter.id,turnOwnerId:spent.id})[0];
 assert.equal(movementAllowanceFt(stacked,[stacked],'stride'),movementAllowanceFt(bearer,[bearer],'stride')+10);
 const base=movementAllowanceFt(bearer,[bearer],'stride'),at=(seconds:number)=>({...spent,conditions:advanceElapsedConditions(spent.conditions,1000+seconds)});
 assert.equal(movementAllowanceFt(at(59),[at(59)],'stride'),base+10);
 const expired=at(60);
 assert.equal(movementAllowanceFt(expired,[expired],'stride'),base);
 assert.equal(wornUseOptions(expired).find(o=>o.sourceId===source.id)?.ready,false);

 const retry=initialCombatantSnapshot([{...spent,actionsRemaining:3}]);
 const second=dispatchCombatAction(retry,{...request,id:'bracelet-retry'},retry.revision,g,random);
 assert.ok(second.route.route!=='resolver'||second.route.result.status!=='completed');
 assert.equal(wornUseOptions({...spent,daily:refreshDailyResources(equipped.sheet,spent.daily)}).find(o=>o.sourceId===source.id)?.ready,true);
 // One More Activation (thaumaturge 6): one use beyond the limit each day, but not twice in a round.
 {
  const half=2*source.l,deep=(level:number,feats=['One More Activation'])=>({...spent,actionsRemaining:3,className:'Thaumaturge',level,turnSourceUses:[],feats:feats.map(n=>classifyImportedFeat(n,'Class',6))}) as unknown as Combatant;
  const offer=(c:Combatant)=>{const o=wornUseOptions(c,1000).find(x=>x.sourceId===source.id)!;return [o.ready,o.oneMore];};
  const level=Math.max(6,half);
  assert.deepEqual(offer(deep(level)),[true,true]);
  assert.deepEqual([offer(deep(level,[])),offer({...deep(level),turnSourceUses:spent.turnSourceUses})],[[false,false],[false,false]]);
  if(half>6)assert.deepEqual(offer(deep(half-1)),[false,false],'half your level or lower');
  const start=initialCombatantSnapshot([deep(level)]),more=dispatchCombatAction(start,{...request,id:'bracelet-more'},start.revision,g,random);
  assert.ok(more.route.route==='resolver'&&more.route.result.status==='completed',JSON.stringify(more.route).slice(0,300));
  const after={...more.snapshot.state[0],turnSourceUses:[]};
  assert.deepEqual(offer(after),[false,false],'once a day');
 }
 const invalid=initialCombatantSnapshot([bearer,enemy]);
 const wrong=dispatchCombatAction(invalid,wornUseRequest('bracelet-wrong',bearer.id,enemy.id,option.id),invalid.revision,g,random);
 assert.ok(wrong.route.route!=='resolver'||wrong.route.result.status!=='completed');
 assert.equal(wrong.snapshot.state[0].actionsRemaining,3);
 assert.equal(wornUseOptions({...bearer,carriedItems:ordinaryCombatItems(acquired.sheet)}).some(o=>o.sourceId===source.id),false);
}
console.log('Bracelet of Dashing: one paid native timed land-Speed grant, physical daily use and self-only target.');

// Source-bound foods share the existing timed drink transaction; the other
// category does not grant permission to apply arbitrary consumables.
import {timedConsumableOutcomeSaveModifiers,timedConsumableSkillModifiers} from '../src/lib/rules/integration/timedConsumableEffects';
for(const [suffix,seconds,kind] of [
 ['myLNiXRscRFPriDu',60,'mud'],['NZDZzVgW2Pu8blar',6,'cloud'],
 ['TioBntQv3VAnS7Wb',60,'greater-cloud'],['Vemy5QGbLRdPedcP',3600,'porridge'],
 ['C1mX0irc7zvLqDEs',3600,'cold'],['Hm0dZYfXHMNcTCo3',3600,'recall'],
 ['7Sm8NhvQcwi84Nsh',14400,'journeybread'],['0Y0fmvvKSgFvUtA2',600,'gum'],['SlQ6KsMUnmG6FhtW',3600,'scholar'],['uPP678KODkgDy8UO',3600,'ginger']
] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 const dose=reviewedOrdinaryDoseStock(source,'food:'+suffix,1);
 assert.ok(dose,source.n);assert.equal(dose.category,'other');
 assert.equal(isNativeDrinkConsumable({...dose,name:'Forged food'}),false);
 const owner:Combatant={...actor,conditions:[],skills:{athletics:5,arcana:5,nature:5,religion:5},speedFt:25,alternateSpeeds:undefined,resistances:[],weaknesses:[],consumables:[dose],carriedItems:[{id:'food',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id}],heldItemHands:{food:1},heldWeaponHands:{},freeHands:1};
 const g={...geometry,nowSeconds:120};
 const use=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'eat:'+suffix,owner.id,dose.id,g,{next:()=>{throw Error('Food unexpectedly rolled');}});
 assert.ok(use.kind==='native'&&use.result.status==='completed',source.n);
 const after=use.result.snapshot.state[0],expired=advanceElapsedConditions(after.conditions,120+seconds);
 assert.equal(after.actionsRemaining,2);assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.heldItemHands?.food,undefined);
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
 const defenses=projectPacketDefenses(after);
 if(kind==='mud'){
  for(const [type,value] of [['slashing',2],['piercing',2],['fire',4]] as const)assert.ok(defenses.resistances.some(r=>r.type===type&&r.value===value));
  assert.ok(defenses.weaknesses.some(r=>r.type==='water'&&r.value===3));
  assert.ok(!defenses.resistances.some(r=>r.type==='bludgeoning'));
 }else if(kind==='cold'){
  assert.ok(defenses.resistances.some(r=>r.type==='cold'&&r.value===3));
  assert.ok(!defenses.resistances.some(r=>r.type==='fire'));
 }else if(kind==='recall'){
  for(const skill of ['arcana','nature','religion','lore']){
   assert.ok(timedConsumableSkillModifiers(after.conditions,skill,'recall-knowledge').some(m=>m.source===source.id&&m.type==='item'&&m.value===1));
   assert.ok(!timedConsumableSkillModifiers(after.conditions,skill).some(m=>m.source===source.id));
   if(skill==='arcana'||skill==='nature'||skill==='religion')assert.equal(resolveCombatSkillCheck(after,skill,[],'recall-knowledge').total,resolveCombatSkillCheck(owner,skill,[],'recall-knowledge').total+1);
   assert.ok(!timedConsumableSkillModifiers(expired,skill,'recall-knowledge').some(m=>m.source===source.id));
  }
  assert.ok(!timedConsumableSkillModifiers(after.conditions,'arcana','identify-magic').some(m=>m.source===source.id));
 }else if(kind==='journeybread'){
  for(const action of ['climb','force-open','swim']){
   assert.equal(resolveCombatSkillCheck(after,'athletics',[],'rolled-skill',action).total,resolveCombatSkillCheck(owner,'athletics',[],'rolled-skill',action).total+1);
   assert.equal(resolveCombatSkillCheck({...after,conditions:expired},'athletics',[],'rolled-skill',action).total,resolveCombatSkillCheck(owner,'athletics',[],'rolled-skill',action).total);
  }
  assert.equal(resolveCombatSkillCheck(after,'athletics',[],'rolled-skill','grapple').total,resolveCombatSkillCheck(owner,'athletics',[],'rolled-skill','grapple').total);
  const sickenedSave=(who:Combatant,save:'fortitude'|'reflex'|'will',condition:string)=>resolveEffectSave(who,save,[],[],undefined,undefined,undefined,undefined,{inflictedConditions:[condition]}).total;
  assert.equal(sickenedSave(after,'fortitude','Sickened'),sickenedSave(owner,'fortitude','Sickened')+1);
  assert.equal(sickenedSave(after,'reflex','Sickened'),sickenedSave(owner,'reflex','Sickened'));
  assert.equal(sickenedSave(after,'fortitude','Frightened'),sickenedSave(owner,'fortitude','Frightened'));
 }else if(kind==='gum'){
  for(const save of ['fortitude','reflex','will'] as const){
   for(const trait of ['auditory','sonic']){
    assert.equal(resolveEffectSave(after,save,[trait]).total,resolveEffectSave(owner,save,[trait]).total+1);
    assert.equal(resolveEffectSave({...after,conditions:expired},save,[trait]).total,resolveEffectSave(owner,save,[trait]).total);
   }
   assert.equal(resolveEffectSave(after,save,['fire']).total,resolveEffectSave(owner,save,['fire']).total);
  }
 }else if(kind==='ginger'){
  const saveAgainst=(who:Combatant,save:'fortitude'|'reflex'|'will',condition:string)=>resolveEffectSave(who,save,[],[],undefined,undefined,undefined,undefined,{inflictedConditions:[condition]}).total;
  assert.equal(saveAgainst(after,'fortitude','Sickened'),saveAgainst(owner,'fortitude','Sickened')+1);
  assert.equal(saveAgainst(after,'will','Sickened'),saveAgainst(owner,'will','Sickened'));
  assert.equal(saveAgainst(after,'fortitude','Fatigued'),saveAgainst(owner,'fortitude','Fatigued'));
  assert.equal(saveAgainst({...after,conditions:expired},'fortitude','Sickened'),saveAgainst(owner,'fortitude','Sickened'));
 }else if(kind==='scholar'){
  const saveAgainst=(who:Combatant,condition:string)=>resolveEffectSave(who,'fortitude',[],[],undefined,undefined,undefined,undefined,{inflictedConditions:[condition]}).total;
  assert.equal(saveAgainst(after,'Fatigued'),saveAgainst(owner,'Fatigued')+1);
  assert.equal(saveAgainst(after,'Sickened'),saveAgainst(owner,'Sickened'));
  assert.equal(saveAgainst({...after,conditions:expired},'Fatigued'),saveAgainst(owner,'Fatigued'));
 }else if(kind==='porridge'){
  assert.ok(defenses.resistances.some(r=>r.type==='physical'&&r.value===3));
  assert.equal(timedConsumableOutcomeSaveModifiers(after.conditions,['Petrified'])[0]?.value,2);
  assert.deepEqual(timedConsumableOutcomeSaveModifiers(after.conditions,['Slowed']),[]);
 }else{
  assert.equal(timedConsumableFlySpeed(after.conditions,25),25);
  assert.equal(timedConsumableFlySpeed(after.conditions,40),30);
  assert.equal(timedConsumableFlySpeed(after.conditions),undefined);
  assert.equal(reviewedFlySpeed(after),25);
  assert.equal(timedConsumableFlySpeed(expired,25),undefined);
  assert.equal(timedConsumableSkillModifiers(after.conditions,'acrobatics','maneuver-in-flight').find(m=>m.source===source.id)?.value,kind==='greater-cloud'?2:undefined);
  assert.ok(!timedConsumableSkillModifiers(after.conditions,'acrobatics','balance').some(m=>m.source===source.id));
 }
 const end=projectPacketDefenses({...after,conditions:expired});
 assert.equal(end.resistances.length,0);assert.equal(end.weaknesses.length,0);
 const sickened:Combatant={...owner,conditions:[{name:'Sickened',value:1}]};
 assert.equal(routeNativeHealingConsumable(initialCombatantSnapshot([sickened]),'sick-food:'+suffix,owner.id,dose.id,g,{next:()=>0}).kind,'unsupported');
 const replay=routeNativeHealingConsumable(use.result.snapshot,'eat:'+suffix,owner.id,dose.id,g,{next:()=>{throw Error('Food replay rolled');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
}
console.log('Timed food: exact source acquisition, ingestion, IWR, capped fly speed, outcome-scoped defense and replay');

// A second active lozenge of either the same or a different source
// consumes its stock and makes both inert, without removing a beverage.
for(const second of ['uPP678KODkgDy8UO','Hm0dZYfXHMNcTCo3']){
 const first=reviewedOrdinaryDoseStock(lookupEquipment('equipment:Hm0dZYfXHMNcTCo3'),'first-lozenge',1)!;
 const next=reviewedOrdinaryDoseStock(lookupEquipment('equipment:'+second),'second-lozenge',1)!;
 const tea=reviewedOrdinaryDoseStock(lookupEquipment('equipment:Cz0XxRVMma7cllCd'),'tea',1)!;
 const teaGrant=timedConsumableGrant(tea,120,actor.id)!;
 const owner:Combatant={...actor,conditions:[teaGrant],consumables:[first,next],heldWeaponHands:{},heldItemHands:{first:1,second:1},freeHands:0,
  carriedItems:[{id:'first',name:first.name,hands:1,drawAllowed:true,consumableId:first.id},{id:'second',name:next.name,hands:1,drawAllowed:true,consumableId:next.id}]};
 const g={...geometry,nowSeconds:120},random={next:()=>{throw Error('Lozenge unexpectedly rolled');}};
 const one=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'first-lozenge:'+second,owner.id,first.id,g,random);
 if(one.kind!=='native'||one.result.status!=='completed')throw Error('First lozenge failed');
 assert.ok(one.result.snapshot.state[0].conditions.some(c=>c.sourceId===first.equipmentSourceId));
 const two=routeNativeHealingConsumable(one.result.snapshot,'second-lozenge:'+second,owner.id,next.id,g,random);
 if(two.kind!=='native'||two.result.status!=='completed')throw Error('Second lozenge failed');
 const after=two.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,1);
 assert.deepEqual(after.consumables?.map(i=>i.usedThisSession),[1,1]);
 assert.ok(!after.conditions.some(c=>c.sourceId===first.equipmentSourceId||c.sourceId===next.equipmentSourceId));
 assert.ok(after.conditions.some(c=>c.sourceId===tea.equipmentSourceId));
}
console.log('Lozenges: shared occupancy, duplicate and different-source collision, unaffected tea.');


// The same native transaction administers an external treatment rather than
// ingesting a drink. Condition recovery is an independent reusable leaf.
for(const [suffix,kind,bonus] of [
 ['TaC5Eln00j3PMyiu','salts',0],
 ['KlI5oBAsPCL5OyH5','poultice',0],
 ['cHKqK8g9dS3GJ58F','paste',2],
 ['HNacrCOSJKJ6zn5t','paste',3],
 ['Qcla3yTa1MzcpMjb','paste',4],
] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 const dose=reviewedOrdinaryDoseStock(source,'external:'+suffix,2);
 assert.ok(dose,source.n);
 assert.ok(externalRemedy(dose));
 const condition=kind==='salts'?'Frightened':'Sickened';
 const owner:Combatant={...actor,sourceScopedEffects:[],conditions:[{name:condition,value:2,sourceId:'test-condition',spellDC:20}],consumables:[dose],heldItemHands:{'external-dose':1},heldWeaponHands:{},carriedItems:[{id:'external-dose',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id}],freeHands:1};
 const start=initialCombatantSnapshot([owner]);
 const rng={next:()=>{if(kind!=='paste')throw Error('Direct reduction must not roll');return .95;}};
 const result=routeNativeHealingConsumable(start,'external-use:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:60},rng);
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('External remedy failed: '+suffix);
 const after=result.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,owner.actionsRemaining-1);
 assert.equal(after.consumables![0].usedThisSession,1);
 assert.equal(after.heldItemHands?.['external-dose'],undefined);
 assert.equal(after.currentHp,owner.currentHp);
 if(kind==='paste'){
  const grant=after.conditions.find(c=>!!externalRecoveryGrant(c))!;
  assert.ok(grant);
  assert.equal(grant.expiresAtSeconds,3660);
  assert.ok(persistentElapsedCondition(grant));
  assert.deepEqual(recoveryTreatmentModifiers(after,'Sickened').map(m=>m.value),[bonus]);
  const expired={...after,conditions:advanceElapsedConditions(after.conditions,3660)};
  assert.deepEqual(recoveryTreatmentModifiers(expired,'Sickened'),[]);
  const retry={...owner,conditions:[...owner.conditions,grant]};
  const threshold=Array.from({length:18},(_,i)=>i+2).find(n=>settleRetch(retry,n)?.degree==='success'&&settleRetch(owner,n)?.degree==='failure');
  assert.ok(threshold!==undefined,'Scoped recovery bonus must improve at least one outcome');
 }else{
  assert.equal(after.conditions.find(c=>c.name===condition)?.value,1);
  if(kind==='salts'){
   assert.ok(after.conditions.some(c=>c.sourceId===source.id&&persistentElapsedCondition(c)));
   assert.match(externalRemedyIssue(dose,{...owner,id:'other-origin'},{...after,id:'new-encounter-recipient'},3659)??'',/immune/);
   assert.equal(externalRemedyIssue(dose,owner,after,3660),undefined);
   const reapplied=settleExternalRemedy(dose,owner,after,3660);
   assert.equal(reapplied.conditions.some(c=>c.name==='Frightened'),false);
  }else{
   assert.match(externalRemedyIssue(dose,owner,{...owner,id:'other'},60)??'',/self-only/);
  }
 }
 const replay=routeNativeHealingConsumable(result.result.snapshot,'external-use:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:60},{next:()=>{throw Error('Replay must not roll');}});
 assert.equal(replay.kind==='native'&&replay.result.status,'replayed');
}
console.log('External remedies: direct recovery, global temporary immunity, granted Retch and later scoped recovery-save bonuses.');

import {conditionCounteractDose} from '../src/lib/rules/integration/conditionCounteractDose';
for(const [suffix,rank,modifier] of [
 ['yE7PPagK0wsHMA8l',1,6],['1TWHN8RbimPVXM0U',2,8],['tslVf3qtQE7V1YvG',4,14],
 ['62HxCEDwhlZaeR0Q',6,19],['YIgIF1845n5UBFnE',9,28],
] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 const dose=reviewedOrdinaryDoseStock(source,'serum:'+suffix,1);
 assert.ok(dose,source.n);assert.equal(conditionCounteractDose(dose)?.rank,rank);assert.equal(conditionCounteractDose(dose)?.modifier,modifier);
 const low={kind:'spell' as const,rank:1,dc:15},high={kind:'spell' as const,rank:10,dc:40};
 const owner:Combatant={...actor,compiledEffects:undefined,conditions:[
  {name:'Clumsy',value:1,sourceId:'caster-a',applicationId:'cast-a',counteractTarget:low},
  {name:'Enfeebled',value:1,sourceId:'caster-a',applicationId:'cast-a',counteractTarget:low},
  {name:'Clumsy',value:2,sourceId:'caster-b',applicationId:'cast-b',counteractTarget:high},
  {name:'Frightened',value:1,sourceId:'caster-c',applicationId:'cast-c'}
 ],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,consumableId:dose.id,name:dose.name}))};
 const values=[.9999,0];let rolls=0;
 const use=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'serum:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{rolls++;return values.shift()!;}});
 assert.ok(use.kind==='native'&&use.result.status==='completed',source.n);
 const after=use.result.snapshot.state[0];
 assert.equal(rolls,2,'one check per effect group, not per condition');
 assert.equal(after.actionsRemaining,2);assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.ok(!after.conditions.some(c=>c.applicationId==='cast-a'));
 assert.ok(after.conditions.some(c=>c.applicationId==='cast-b'));
 assert.ok(after.conditions.some(c=>c.applicationId==='cast-c'));
 const invalid={...owner,conditions:[{name:'Clumsy' as const,value:1}]};
 assert.equal(routeNativeHealingConsumable(initialCombatantSnapshot([invalid]),'unbound-serum:'+suffix,owner.id,dose.id,geometry,{next:()=>{throw Error('Unbound effect must not roll');}}).kind,'unsupported');
 const replay=routeNativeHealingConsumable(use.result.snapshot,'serum:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Replay must not roll');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
}
console.log('Surging Serum: published tiers, effect-group counteract, payment and replay');

// Bottled Catharsis (Minor & Lesser): counteracts Stupefied and emotion-trait (including fear) effect groups.
for(const [suffix,rank,modifier] of [['e2II4yMBFBqVivnk',1,6],['8KbayiwrUJtvif0a',2,8]] as const){
 const source=lookupEquipment('equipment:'+suffix)!;
 const dose=reviewedOrdinaryDoseStock(source,'catharsis:'+suffix,1);
 assert.ok(dose,source.n);
 assert.equal(conditionCounteractDose(dose)?.rank,rank);
 assert.equal(conditionCounteractDose(dose)?.modifier,modifier);
 const low={kind:'spell' as const,rank:1,dc:15},high={kind:'spell' as const,rank:10,dc:40};
 const owner:Combatant={...actor,compiledEffects:undefined,conditions:[
  {name:'Stupefied',value:1,sourceId:'caster-a',applicationId:'stupefy-low',counteractTarget:low},
  {name:'Frightened',value:2,sourceId:'caster-b',applicationId:'fear-low',effectTraits:['fear'],counteractTarget:low},
  {name:'Fascinated',sourceId:'caster-c',applicationId:'emotion-high',effectTraits:['emotion'],counteractTarget:high},
  {name:'Clumsy',value:1,sourceId:'caster-d',applicationId:'unrelated',counteractTarget:low},
 ],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,consumableId:dose.id,name:dose.name}))};
 const values=[.9999,.9999,0];let rolls=0;
 const use=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'catharsis:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{rolls++;return values.shift()!;}});
 assert.ok(use.kind==='native'&&use.result.status==='completed',source.n);
 const after=use.result.snapshot.state[0];
 assert.equal(rolls,3,'one check each for Stupefied, fear->emotion, and high emotion group');
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.ok(!after.conditions.some(c=>c.applicationId==='stupefy-low'));
 assert.ok(!after.conditions.some(c=>c.applicationId==='fear-low'));
 assert.ok(after.conditions.some(c=>c.applicationId==='emotion-high'));
 assert.ok(after.conditions.some(c=>c.applicationId==='unrelated'));
 const invalid={...owner,conditions:[{name:'Stupefied' as const,value:1}]};
 assert.equal(routeNativeHealingConsumable(initialCombatantSnapshot([invalid]),'unbound-catharsis:'+suffix,owner.id,dose.id,geometry,{next:()=>{throw Error('Unbound effect must not roll');}}).kind,'unsupported');
 const replay=routeNativeHealingConsumable(use.result.snapshot,'catharsis:'+suffix,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Replay must not roll');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
}
console.log('Bottled Catharsis (Minor & Lesser): Stupefied + emotion/fear trait counteract, unrelated exclusion and replay');

