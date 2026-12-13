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
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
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

// Ordinary one-action tea effects use the owned drink route; the OGL-only
// archive rows are not admitted in the playable equipment catalog.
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
