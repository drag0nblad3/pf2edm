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
for(const [id,trait,bonus,seconds] of [
 ['ktjFOp3U0wQD9t0Z','poison',2,21600],
 ['AJ1dC7EtTIfBey0M','poison',3,21600],
 ['XWkeL34yJK6t5qUE','poison',4,21600],
 ['UqinuuCWePTYGhVO','disease',2,86400],
 ['biRbqKo2C97XLfQ0','disease',3,86400],
 ['ORDaAzMZLrf6Hn8A','disease',4,86400],
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source?.d.includes('+'+bonus+' item bonus'));
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 assert.equal(isNativeDrinkConsumable(dose),true);
 assert.equal(isOrdinaryHealingConsumable(dose),false);
 const owner={...actor,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const start=initialCombatantSnapshot([owner]);
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(start,'preventive:'+id,owner.id,dose.id,g,{next:()=>{throw Error('Preventive dose must not roll healing');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Preventive dose failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.attacksThisTurn,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.heldItemHands?.['owned-elixir'],undefined);
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(persistentElapsedCondition(effect),true);
 const candidates=(save:'fortitude'|'will'|'reflex',traits:string[])=>combatConditionCandidates(after,save,undefined,undefined,traits).filter(m=>m.source==='consumable-effect').map(m=>m.value);
 assert.deepEqual(candidates('fortitude',[trait]),[bonus]);
 assert.deepEqual(candidates('fortitude',[trait==='poison'?'disease':'poison']),[]);
 assert.deepEqual(candidates('will',[trait]),[]);
 assert.deepEqual(candidates('reflex',[trait]),[]);
 assert.equal(resolveEffectSave(after,'fortitude',[trait]).total,resolveEffectSave(owner,'fortitude',[trait]).total+bonus);
 const [preventiveProof]=probePartyConsumables({...owner,sourceCharacterId:'preventive-probe'},geometry.encounter);
 assert.equal(preventiveProof.route,'native-preventive-consumable');
 assert.equal(preventiveProof.activationVerified,true,JSON.stringify(preventiveProof));
 assert.equal(advanceElapsedConditions(after.conditions,120+seconds).some(c=>c.sourceId===source.id),false);
 assert.equal(routeNativeHealingConsumable(result.result.snapshot,'spent:'+id,owner.id,dose.id,g,{next:()=>0.5}).kind,'unsupported');
 assert.equal(isNativeDrinkConsumable({...dose,healFormula:'1d6'}),false);
}
for(const id of ['ANzB9WzlGQXDn76G','kajpTXg3oHIJStQa'])assert.equal(isNativeDrinkConsumable({...item,equipmentSourceId:'equipment:'+id,healFormula:undefined}),false);
console.log('Preventive elixirs: six exact owned sources, no HP changes, Fortitude trait scope, elapsed expiry and stock debit');

import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {resolveDamagePackets} from '../src/lib/damagePackets';
const fixedDoseRows=[
 ['u1gZaIZHnEfZDc1o','acid',5,3600],
 ['mRs24OwmGPjoIDvO','cold',5,3600],
 ['cAyxcRSSnfscGyMa','electricity',5,3600],
 ['bDnk4TSzvD5BQmE5','fire',5,3600],
 ['eSHX07MqMT4SM1zY','sonic',5,3600],
 ['yG6Za8FaG3hpXUGh','acid',10,3600],
 ['evdDpgFpiFZt9UyA','cold',10,3600],
 ['MHoghQhxbvZRyyaB','electricity',10,3600],
 ['kbjspHV7kwKKULmd','sonic',10,3600],
 ['vDgDrbSoGuiUIz2R','acid',15,3600],
 ['VZmUrseCZs9xMaxt','cold',15,3600],
 ['F8vrGctUqYIEkKOz','electricity',15,3600],
 ['1OJxRnPs0viJVrZq','fire',15,3600],
 ['GcllrP56XWEsYQ4j','sonic',15,3600],
 ['tyt6rFtv32MZ4DT9','speed',5,60],
 ['AqLxu3ir4UGzdOaz','speed',10,600],
 ['t4X6GDybqLmt7UkN','speed',10,3600],
] as const;
for(const [id,kind,value,seconds] of fixedDoseRows){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source);
 const dose:ConsumableItem={...item,name:source.n,category:kind==='speed'?'elixir':'potion',equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,side:'pc',speedFt:25,className:undefined,conditions:[],resistances:[],weaknesses:[],immunities:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'fixed-dose:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Fixed dose failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='speed'){
  assert.equal(movementAllowanceFt(after,[after],'stride'),25+value);
  assert.equal(movementAllowanceFt(expired,[expired],'stride'),25);
  const alreadyFast:Combatant={...after,conditions:[...after.conditions,{name:'Bosun Command Speed'}]};
  assert.equal(movementAllowanceFt(alreadyFast,[alreadyFast],'stride'),35);
 }else{
  assert.equal(resolveDamagePackets(after,[{type:kind,amount:20}]).total,20-value);
  assert.equal(resolveDamagePackets(expired,[{type:kind,amount:20}]).total,20);
  assert.equal(resolveDamagePackets({...after,resistances:[{type:kind,value:18}]},[{type:kind,amount:20}]).total,2);
 }
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
}
console.log('Fixed timed drinks: exact resistance variants and land Speed, typed stacking, ordinary activation and expiry');

import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {applySaveFeatures} from '../src/lib/rules/combat/statistics';
for(const [id,kind,value,seconds] of [
 ['88pGCHV0uKMskTVO','vision',1,600],['Y8115p3cmQJBqk5d','vision',1,3600],['bz8Y8bVUe7QfBk9g','vision',1,86400],
 ['zM9VX3QwM81DzDUA','will',1,3600],['oCuwJ9IUDAuzsUwa','will',2,3600],['sWPkbSlWAEAStBqD','will',3,3600],
] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,vision:'normal',className:undefined,feats:[],hasBravery:false,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'sense-dose:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Sense/save dose failed: '+id);
 const after=result.result.snapshot.state[0];
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='vision'){
  const target:Combatant={...enemy,x:owner.x+1,y:owner.y,conditions:[]};
  const encounter={...g.encounter,ambientLight:'dark' as const};
  const visible=(a:Combatant)=>getTargetVisibilityState(a,target,encounter,new Map(),[],[]).state;
  assert.equal(visible(owner),'hidden');
  assert.equal(visible(after),'observed');
  assert.equal(visible(expired),'hidden');
 }else{
  const will=(a:Combatant,traits:string[])=>resolveEffectSave(a,'will',traits).total;
  assert.equal(will(after,['mental']),will(owner,['mental'])+value);
  assert.equal(will(after,['fear']),will(owner,['fear'])+value+1);
  assert.equal(will(expired,['fear']),will(owner,['fear']));
  assert.equal(applySaveFeatures(after,'will','success',{fear:true}),value===3?'criticalSuccess':'success');
  assert.equal(applySaveFeatures(after,'will','failure',{fear:true}),'failure');
 }
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
 assert.equal(after.consumables?.[0].usedThisSession,1);
}
console.log('Darkvision and courage drinks: three tiers each, actual sight and Will saves, fear upgrade and elapsed expiry');

import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
for(const [id,kind,seconds] of [['bQPRKEpnLakJBAAh','targeting',60],['zcJgT5RS8p2MEbOB','swim',600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,x:0,y:0,zFt:0,size:'Medium',vision:'normal',conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'movement-sense-dose:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Movement/sense dose failed: '+id);
 const after=result.result.snapshot.state[0];
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)};
 if(kind==='targeting'){
  const target:Combatant={...enemy,x:6,y:0,zFt:0,size:'Medium',conditions:[{name:'Concealed'}]};
  const encounter={...g.encounter,ambientLight:'bright' as const};
  const view=(a:Combatant,b:Combatant)=>getTargetVisibilityState(a,b,encounter,new Map(),[],[]);
  assert.equal(view(after,target).state,'concealed');
  assert.equal(view(after,target).flatCheckDC,0);
  assert.ok(view(after,{...target,x:7}).flatCheckDC>0);
  assert.ok(view(expired,target).flatCheckDC>0);
  const dark={...encounter,ambientLight:'dark' as const};
  assert.equal(getTargetVisibilityState(after,{...target,conditions:[]},dark,new Map(),[],[]).flatCheckDC,5);
 }else{
  assert.equal(reviewedSwimSpeed(after),20);
  assert.equal(movementAllowanceFt(after,[after],'swim'),20);
  assert.equal(reviewedSwimSpeed(expired),undefined);
 }
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(after.conditions.find(c=>c.sourceId===source.id)?.expiresAtSeconds,120+seconds);
}
console.log('Cat eye and sea touch: actual range-sensitive visibility and swim Speed consumption');

import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {grantCombatTemporaryHp,settleCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
const tonicRows=[
 ['V35j3JEJMUbuJZNX',2,'temporaryHp'],
 ['7D6ENmL3mRfUOMwf',5,'temporaryHp'],
 ['WnJwPbObxmTNvYJy',10,'temporaryHp'],
 ['wuVD3kolQaFAEeBK',15,'temporaryHp'],
 ['EAgWYY1C4mDRfwqo',20,'temporaryHp'],
 ['7VDf5tQKh01XV6HQ',25,'temporaryHp'],
 ['zA2UPGE9RYwlLPZJ',1,'fastHealing'],
 ['RM7WoJYfd2edlNZ8',3,'fastHealing'],
 ['HIPkTfJLlLu4bWE3',5,'fastHealing'],
 ['UeUPNFw600HEdDgF',10,'fastHealing'],
] as const;
for(const [id,value,kind] of tonicRows){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source);
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,currentHp:1,maxHp:100,conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const g={...geometry,nowSeconds:120};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'tonic:'+id,owner.id,dose.id,g,{next:()=>0.5});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Tonic failed: '+id);
 const after=result.result.snapshot.state[0];
 assert.equal(after.currentHp,1);
 assert.equal(after.tempHp,kind==='temporaryHp'?value:0);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 const incoming=settleCombatTemporaryHp(after,0);
 const foe:Combatant={...enemy,id:'tonic-foe',conditions:[],saves:owner.saves};
 const turn=(recipient:Combatant,round=1)=>settleTurnBoundary([recipient,foe],foe.id,round,new Set([foe.id]),{encounterStartSeconds:120}).state[0];
 const renewed=turn(incoming);
 assert.equal(renewed.currentHp,kind==='fastHealing'?1+value:1);
 assert.equal(renewed.tempHp,kind==='temporaryHp'?value:0);
 const expired=advanceCombatOwnedEffects(renewed,{kind:'time',nowSeconds:180});
 assert.equal(expired.conditions.some(c=>c.sourceId===source.id),false);
 assert.equal(expired.tempHp,0);
 assert.equal(turn(expired,10).currentHp,renewed.currentHp);
 if(kind==='temporaryHp'){
  const unrelated=grantCombatTemporaryHp(after,value+1,'unrelated-pool');
  const kept=turn(unrelated);
  assert.equal(kept.temporaryHpSource,'unrelated-pool');
  assert.equal(advanceCombatOwnedEffects(kept,{kind:'time',nowSeconds:180}).tempHp,value+1);
 }
 const proof=probePartyConsumables({...owner,sourceCharacterId:'tonic-probe'},geometry.encounter)[0];
 assert.equal(proof.activationVerified,true,JSON.stringify(proof));
}
console.log('Ten tonic variants: action and stock, initial temp HP, actual start boundary, expiry and competing pools');

import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC} from '../src/lib/rules/combat/statistics';
import {timedConsumableGrant} from '../src/lib/rules/integration/timedConsumableEffects';
for(const [id,bonus] of [['7Y2yOr4ltpP2tyuL',1],['lPcnDlBGz5QwCMYw',2],['xWCdsGSwLLTeX6tQ',3]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source.d.includes('+'+bonus+' item bonus'));
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,perception:5,conditions:[],feats:[],className:undefined,consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'perception-dose:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('No healing roll for a perception dose');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Perception dose failed: '+id);
 const after=result.result.snapshot.state[0];
 const check=(a:Combatant,context:Parameters<typeof resolveCombatPerceptionCheck>[1]={})=>resolveCombatPerceptionCheck(a,context).total;
 assert.equal(check(after)-check(owner),bonus);
 assert.equal(check(after,{initiative:true})-check(owner,{initiative:true}),bonus);
 assert.equal(check(after,{findingTrap:true})-check(owner,{findingTrap:true}),bonus+1);
 assert.equal(check(after,{findingSecretDoor:true})-check(owner,{findingSecretDoor:true}),bonus+1);
 assert.equal(check(after,{initiative:true,findingTrap:true})-check(owner,{initiative:true,findingTrap:true}),bonus);
 assert.equal(resolveCombatPerceptionDC(after).dc,resolveCombatPerceptionDC(owner).dc);
 const stronger=timedConsumableGrant({...dose,equipmentSourceId:'equipment:xWCdsGSwLLTeX6tQ'},120,owner.id)!;
 assert.equal(check({...after,conditions:[...after.conditions,stronger]}),check(owner)+3);
 const withKnownBase={...after,wornSkillState:{sourceIds:[],included:{perception:0}}};
 assert.equal(resolveCombatPerceptionCheck(withKnownBase,{},[{source:'stronger-item',type:'item',value:5}]).total,check(owner)+5);
 assert.equal(resolveCombatPerceptionCheck(after,{},[{source:'unproven-item',type:'item',value:5}]).total,check(after));
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,3720);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,3720)};
 assert.equal(check(expired,{findingTrap:true}),check(owner,{findingTrap:true}));
 assert.equal(check({...after,conditions:[{...effect,value:99}]}),check(owner));
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'eagle-eye-probe'},geometry.encounter)[0].activationVerified,true);
}
assert.equal(isNativeDrinkConsumable({...item,equipmentSourceId:'equipment:kicNrnZz1KjJYRVI',healFormula:undefined}),false);
console.log('Eagle Eye: three exact tiers, ordinary, initiative and discovery checks, no passive DC, expiry and stacking');

for(const [id,seconds] of [['GyO89RBVjAKFxsFm',18],['Ax8XcBd0rRd1Z7hN',60],['04giYigfDL5geu5f',300]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source.d.includes('Hide')&&source.d.includes('Sneak'));
 const dose:ConsumableItem={...item,name:source.n,equipmentSourceId:source.id,healFormula:undefined};
 const owner:Combatant={...actor,x:0,y:0,zFt:0,size:'Medium',conditions:[],consumables:[dose],carriedItems:actor.carriedItems!.map(i=>({...i,name:dose.name}))};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'mistform:'+id,owner.id,dose.id,{...geometry,nowSeconds:120},{next:()=>{throw Error('Mistform does not roll healing');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Mistform failed: '+id);
 const after=result.result.snapshot.state[0];
 const observer:Combatant={...enemy,x:1,y:0,zFt:0,size:'Medium',vision:'normal',conditions:[]};
 const bright={...geometry.encounter,ambientLight:'bright' as const};
 const view=(target:Combatant,stealth=false,dim=false)=>getTargetVisibilityState(observer,target,{...bright,ambientLight:dim?'dim':'bright'},new Map(),[],[],false,stealth);
 assert.equal(view(after).state,'concealed');
 assert.equal(view(after).flatCheckDC,5);
 assert.equal(view(after,true).state,'observed');
 assert.equal(view(after,true,true).state,'concealed');
 assert.equal(view({...after,conditions:[...after.conditions,{name:'Concealed'}]},true).state,'concealed');
 assert.equal(view({...after,conditions:[...after.conditions,{name:'Hidden'}]}).state,'hidden');
 const effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,120+seconds);
 assert.equal(view({...after,conditions:advanceElapsedConditions(after.conditions,119+seconds)}).state,'concealed');
 assert.equal(view({...after,conditions:advanceElapsedConditions(after.conditions,120+seconds)}).state,'observed');
 assert.equal(view({...after,conditions:[{...effect,value:99}]}).state,'observed');
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(probePartyConsumables({...owner,sourceCharacterId:'mistform-probe'},geometry.encounter)[0].activationVerified,true);
}
console.log('Three Mistform tiers: targeting-only concealment, independent shelter, duration, stock and action debit');

import {timedConsumableClimbSpeed} from '../src/lib/rules/integration/timedConsumableEffects';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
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
console.log('Spiderfoot: three acquired climb Speeds, native Climb without a roll on ordinary terrain, scoped Athletics bonuses and expiry');

import {timedConsumableSwimEqualsLand} from '../src/lib/rules/integration/timedConsumableEffects';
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
console.log('Eight scoped/dynamic drink variants: swimming movement, actual save resolution, negative scopes and elapsed expiry');

import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';

import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
