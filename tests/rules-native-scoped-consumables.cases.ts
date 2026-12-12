import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isOrdinaryHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const item:ConsumableItem={id:'healing-elixir',name:'Test elixir',category:'elixir',healFormula:'1d6+2',quantity:1,usedThisSession:0};
const actor:Combatant={...hero,saves:{fortitude:5,reflex:4,will:3},currentHp:10,maxHp:30,tempHp:0,actionsRemaining:3,conditions:[],consumables:[item],heldWeaponHands:{},heldItemHands:{'owned-elixir':1},carriedItems:[{id:'owned-elixir',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1,attacksThisTurn:2};
const geometry={...defensiveGeometry.strike!,turnOwnerId:actor.id};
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
for(const [id,speed,bonus,seconds] of [['HuyWiPnkDZoAVhW9',15,1,60],['L4Db3CncPcZFPzGN',20,2,600],['ETLSXa4Po518z9Qx',25,3,3600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source.d.includes('climb Speed of '+speed+' feet'));
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,x:0,y:0,zFt:0,size:'Medium',speedFt:30,skills:{athletics:5},feats:[],className:undefined,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'spiderfoot:'+id,owner.id,dose.id,g,{next:()=>{throw Error('Spiderfoot must not roll healing');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Spiderfoot failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(timedConsumableClimbSpeed(after.conditions),speed);
 assert.equal(movementAllowanceFt(after,[after],'climb'),speed);
 assert.equal(movementAllowanceFt(after,[after],'stride'),30);
 assert.equal(resolveCombatSkillCheck(after,'athletics',[],'climb').total,resolveCombatSkillCheck(owner,'athletics',[],'climb').total+bonus);
 assert.equal(resolveCombatSkillCheck(after,'athletics').total,resolveCombatSkillCheck(owner,'athletics').total);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 assert.equal(timedConsumableClimbSpeed(expired.conditions),undefined);
 assert.equal(movementAllowanceFt(expired,[expired],'climb'),10);
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(timedConsumableClimbSpeed([{...effect,value:99}]),undefined);
 const encounter={...geometry.encounter,gridWidth:8,gridHeight:8};
 const tiles=new Map();
 const movement={encounter,tileMap:tiles,strike:{...g,encounter,tileMap:tiles},movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:owner.id}};
 assert.ok(computeReachableCells(after,encounter,tiles,[after],'climb').has(speed/5+',0'));
 const start=initialCombatantSnapshot([after]);
 const moved=dispatchCombatAction(start,moveRequest('spiderfoot-climb:'+id,owner.id,'climb',speed/5,0),0,movement,{next:()=>{throw Error('Ordinary acquired climb Speed rolled');}});
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[0].x,speed/5);
 assert.equal(moved.snapshot.state[0].actionsRemaining,1);
 assert.equal(moved.snapshot.receipts[0].events.filter(e=>e.data.kind==='movement-skill').length,0);
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'spiderfoot-probe'},geometry.encounter)[0].activationVerified,true);
}
console.log('Spiderfoot activation and expiry passed');

for(const [id,seconds] of [['Eb4dEuV22QVlMumS',600],['OMJgFmy3jut79Iaj',3600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,category:'potion',name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,x:0,y:0,zFt:0,size:'Medium',speedFt:25,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'swimming:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Swimming potion rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Swimming potion failed: '+id);
 const after=result.result.snapshot.state[0];
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(movementAllowanceFt(after,[after],'swim'),25);
 const cheetah=timedConsumableGrant({...dose,category:'elixir',equipmentSourceId:'equipment:tyt6rFtv32MZ4DT9'},120,owner.id)!;
 const faster={...after,conditions:[...after.conditions,cheetah]};
 assert.equal(movementAllowanceFt(faster,[faster],'swim'),30);
 assert.equal(movementAllowanceFt(faster,[faster],'stride'),30);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 assert.equal(timedConsumableSwimEqualsLand(expired.conditions),false);
 assert.equal(timedConsumableSwimEqualsLand([{...effect,value:99}]),false);
 assert.equal(movementAllowanceFt(expired,[expired],'swim'),15);
 const encounter={...geometry.encounter,gridWidth:8,gridHeight:8};
 const tiles=new Map(Array.from({length:7},(_,x)=>[x+',0',{x,y:0,terrain:'water' as const}]));
 const g={encounter,tileMap:tiles,strike:{...geometry,encounter,tileMap:tiles},movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:owner.id}};
 const moved=dispatchCombatAction(initialCombatantSnapshot([after]),moveRequest('swimming-move:'+id,owner.id,'swim',5,0),0,g,{next:()=>{throw Error('Swimming potion movement rolled');}});
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[0].x,5);
 assert.equal(moved.snapshot.state[0].actionsRemaining,1);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'swim-probe'},geometry.encounter)[0].activationVerified,true);
}
for(const [id,bonus,seconds,kind] of [
 ['2Vd9v0TvEXdVyMTP',1,600,'affliction'],['CrOj1a997n9tku6x',2,600,'affliction'],['F9VX2CR9NaFmbTj4',3,600,'affliction'],
 ['gtDdDx9zbpkMoyLV',1,600,'devil'],['BqxcT008uwb8vWik',2,3600,'devil'],['mHTOxBHwCnChS12G',3,28800,'devil']
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,conditions:[],feats:[],className:undefined,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'scoped-save:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Scoped dose rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Scoped dose failed: '+id);
 const after=result.result.snapshot.state[0];
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,120+seconds);
 for(const save of ['fortitude','reflex','will'] as const){
  const value=(a:Combatant,origin?:readonly string[],affliction?:import('../src/lib/rules/integration/timedConsumableEffects').AfflictionSaveContext,nowSeconds=120)=>resolveEffectSave(a,save,['poison'],[],origin,undefined,{nowSeconds},affliction).total;
  const base=value(owner);
  assert.equal(value(after),base);
  assert.equal(value(after,['devil']),base+(kind==='devil'?bonus:0));
  assert.equal(value(after,['demon']),base);
  assert.equal(value(after,undefined,{kind:'exposure'}),base+(kind==='affliction'?bonus:0));
  assert.equal(value(after,undefined,{kind:'stage',intervalSeconds:600}),base+(kind==='affliction'?bonus:0));
  assert.equal(value(after,undefined,{kind:'stage',intervalSeconds:86400}),base);
  const origin=kind==='devil'?['devil']:undefined,affliction=kind==='affliction'?{kind:'exposure' as const}:undefined;
  assert.equal(value(after,origin,affliction,120+seconds),base);
  assert.equal(value({...after,conditions:[{...effect,value:99}]},origin,affliction),base);
  assert.equal(resolveRolledEffectSave(after,save,10,15,['poison'],[],origin,{affliction,effectClock:{nowSeconds:120}}).rollTotal,10+base+bonus);
  const spell={id:'scoped-dose-spell',name:'Devil spell fixture',rank:1,traits:['divine']} as Parameters<typeof resolveSpellSave>[2];
  const devil={level:1,id:'devil',traits:['devil']},demon={...devil,traits:['demon']};
  const spellBase=resolveSpellSave(devil,owner,spell,save,10,15).rollTotal;
  assert.equal(resolveSpellSave(devil,after,spell,save,10,15).rollTotal,spellBase+(kind==='devil'?bonus:0));
  assert.equal(resolveSpellSave(demon,after,spell,save,10,15).rollTotal,resolveSpellSave(demon,owner,spell,save,10,15).rollTotal);
 }
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'scoped-dose-probe'},geometry.encounter)[0].activationVerified,true);
}
console.log('Scoped drink activation passed');



import {activeReviewedMutagens,planReviewedMutagenReplacement} from '../src/lib/rules/integration/reviewedMutagenLifecycle';
for(const [id,resistance,seconds] of [['5ftFTiKY0BMvhzL9',5,600],['FZ6SMwiei6NnEp3e',5,3600],['cqTCg6C0lvYUKQmx',10,3600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,conditions:[],speedFt:25,feats:[],className:undefined,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'stone-body:'+id,owner.id,dose.id,g,{next:()=>{throw Error('Uncontested mutagen rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Stone Body failed: '+id);
 const after=result.result.snapshot.state[0],effect=activeReviewedMutagens(after.conditions)[0];
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(movementAllowanceFt(after,[after],'stride'),15);
 assert.equal(movementAllowanceFt({...after,speedFt:5},[after],'stride'),5);
 assert.equal(resolveEffectSave(after,'reflex').total,resolveEffectSave(owner,'reflex').total-2);
 assert.equal(resolveEffectSave(after,'will').total,resolveEffectSave(owner,'will').total);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 assert.equal(movementAllowanceFt(expired,[expired],'stride'),25);
 assert.equal(resolveEffectSave(expired,'reflex').total,resolveEffectSave(owner,'reflex').total);
 assert.equal(activeReviewedMutagens([{...effect,value:99}]).length,0);
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 for(const type of ['piercing','slashing','bludgeoning','fire'] as const){
  const baseline=resolveDamagePackets(owner,[{type,amount:20}]).total;
  assert.equal(resolveDamagePackets(after,[{type,amount:20}]).total,baseline-(['piercing','slashing'].includes(type)?resistance:0));
 }
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'stone-body-probe'},geometry.encounter)[0].activationVerified,true);
 const other=timedConsumableGrant(dose,60,owner.id)!;
 const original={...owner,conditions:[other,{name:'Frightened' as const,value:1}]};
 const failed=planReviewedMutagenReplacement(original.conditions,effect,1);
 assert.equal(failed.apply,false);assert.deepEqual(failed.conditions,original.conditions);
 const succeeded=planReviewedMutagenReplacement(original.conditions,effect,20);
 assert.equal(succeeded.apply,true);assert.equal(succeeded.conditions.length,1);assert.equal(succeeded.conditions[0].name,'Frightened');
 for(const [natural,expected] of [[1,other.sourceId],[20,effect.sourceId]] as const){
  const contested=routeNativeHealingConsumable(initialCombatantSnapshot([original]),'stone-contest:'+id+':'+natural,owner.id,dose.id,g,{next:()=>natural===1?0:0.999});
  if(contested.kind!=='native'||contested.result.status!=='completed')throw Error('Mutagen counteract failed to settle');
  const recipient=contested.result.snapshot.state[0];
  assert.equal(activeReviewedMutagens(recipient.conditions).length,1);
  assert.equal(activeReviewedMutagens(recipient.conditions)[0].sourceId,expected);
  assert.equal(activeReviewedMutagens(recipient.conditions)[0].expiresAtSeconds,natural===1?60+seconds:120+seconds);
  assert.equal(recipient.consumables?.[0].usedThisSession,1);
 }
}
console.log('Stone Body native grants, drawbacks, expiration and counteract receipt settlement');

const lower=timedConsumableGrant({...item,healFormula:undefined,equipmentSourceId:'equipment:5ftFTiKY0BMvhzL9'},120,actor.id)!;
const higher=timedConsumableGrant({...item,healFormula:undefined,equipmentSourceId:'equipment:cqTCg6C0lvYUKQmx'},120,actor.id)!;
assert.equal(planReviewedMutagenReplacement([higher],lower,20).apply,false,'rank gap prevents even a critical-success replacement');
assert.equal(planReviewedMutagenReplacement([lower],higher,1).apply,true,'failure can counteract a much lower rank');

import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {reconcileCombatMutation} from '../src/lib/rules/integration/basicCombatState';
for(const [id,bonus,temp,seconds,upgrade] of [
 ['xE0EdDrf734l2fQH',1,5,60,'none'],['mj9i9GeQTADByNPZ',2,10,600,'none'],
 ['TMtQnY6yvIRCpK9v',3,30,3600,'success'],['1kNp6yOS0aZPBPzZ',4,45,3600,'both']
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,currentHp:30,maxHp:30,tempHp:0,perception:5,conditions:[],feats:[],className:undefined,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'juggernaut:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Uncontested Juggernaut rolled');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Juggernaut failed: '+id);
 const after=result.result.snapshot.state[0],effect=activeReviewedMutagens(after.conditions)[0];
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(effect.fullHpSinceSeconds,120);
 assert.equal(after.tempHp,temp);
 assert.equal(resolveEffectSave(after,'fortitude').total,resolveEffectSave(owner,'fortitude').total+bonus);
 assert.equal(resolveEffectSave(after,'will').total,resolveEffectSave(owner,'will').total-2);
 assert.equal(resolveEffectSave(after,'reflex').total,resolveEffectSave(owner,'reflex').total);
 for(const context of [{},{initiative:true}])assert.equal(resolveCombatPerceptionCheck(after,context).total,resolveCombatPerceptionCheck(owner,context).total-2);
 assert.equal(applySaveFeatures(after,'fortitude','success'),upgrade==='none'?'success':'criticalSuccess');
 assert.equal(applySaveFeatures(after,'fortitude','criticalFailure'),upgrade==='both'?'failure':'criticalFailure');
 const spent=settleCombatTemporaryHp(after,0);
 const tick=(a:Combatant,nowSeconds:number)=>advanceCombatOwnedEffects(a,{kind:'time',nowSeconds});
 assert.equal(tick(spent,179).tempHp,0);
 assert.equal(tick(spent,180).tempHp,seconds===60?0:temp);
 const damaged=reconcileCombatMutation([after],[{...spent,currentHp:29}])[0];
 assert.equal(activeReviewedMutagens(damaged.conditions)[0].fullHpSinceSeconds,undefined);
 if(seconds>60){
  const hit=applyCombatDamage([spent],{targetId:owner.id,rawDamage:1,damageType:'fire'},owner.id,()=>10).state[0];
  assert.equal(activeReviewedMutagens(hit.conditions)[0].fullHpSinceSeconds,undefined);
  const healed=applyCombatHealing([hit],owner.id,1).state[0];
  const full=tick(healed,180);
  assert.equal(full.tempHp,0);
  assert.equal(tick(full,239).tempHp,0);
  assert.equal(tick(full,240).tempHp,temp);
  const unrelated=grantCombatTemporaryHp(spent,temp+1,'unrelated');
  assert.equal(tick(unrelated,180).temporaryHpSource,'unrelated');
 }
 assert.equal(tick(after,120+seconds).tempHp,0);
 assert.equal(resolveEffectSave(tick(after,120+seconds),'fortitude').total,resolveEffectSave(owner,'fortitude').total);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'juggernaut-probe'},geometry.encounter)[0].activationVerified,true);
}
console.log('Juggernaut lifecycle passed');

import './rules-native-quicksilver.cases';
import './rules-native-bomb-cover.cases';
import './rules-native-mutagen-vision.cases';
import './rules-native-mutagen-cognitive.cases';
import './rules-native-mutagen-bestial.cases';
import './rules-native-mutagen-bendy-arm.cases';
import './rules-native-mutagen-serene-staged.cases';
import './rules-temporary-mutagen-skills.cases';
import './rules-native-mutagen-drakeheart-staged.cases';
import './rules-native-mutagen-deadweight-energy.cases';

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

import {reviewedOrdinaryDoseStock,publishedHealingActivationBound} from '../src/lib/rules/integration/healingConsumableAdmission';
import {ownedRecoveryCheckDC} from '../src/lib/rules/integration/dyingState';
import {timedPersistentDamageResistance} from '../src/lib/rules/integration/timedConsumableEffects';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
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
