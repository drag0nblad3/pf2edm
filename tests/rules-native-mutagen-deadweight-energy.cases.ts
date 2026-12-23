import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,ConditionInstance} from '../src/types/pf2e';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isNativeDrinkConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {mutagensOf} from '../src/lib/rules/effects/compiledMutagens';
import {deadweightSaveModifiers,movementSaveContext} from '../src/lib/rules/integration/deadweightMutagenRules';
import {ENERGY_TYPES,createdEnergyChoice} from '../src/lib/rules/integration/energyMutagenProfiles';
import {energyDefenses,energyWeaponDamage,energyBurstPlan} from '../src/lib/rules/integration/energyMutagenRules';
import {lentSaveActivities} from '../src/lib/rules/integration/timedConsumableEffects';
import {itemEntries} from '../src/lib/rules/imports/compiledEntries';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {athleticsTargetSizeAllowed} from '../src/lib/rules/combat/athleticsManeuvers';
import {resolveCombatSkillCheck,resolveTargetedCombatSkillCheck,resolveRolledEffectSave,maneuverDefenseDC} from '../src/lib/rules/combat/statistics';
import {hasCondition,removeCondition} from '../src/lib/rules/combat/conditionState';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {settledEncounterVitality} from '../src/lib/rules/integration/sessionVitality';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
import {persistentRecoveryDC} from '../src/lib/rules/integration/persistentDamage';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';

const g={...defensiveGeometry.strike!,turnOwnerId:hero.id,nowSeconds:120};
const noRoll={next:()=>{throw Error('Uncontested preventive drink rolled');}};
const foe:Combatant={...enemy,x:3,size:'Medium',skills:{},saves:{fortitude:5,reflex:5,will:5},feats:[],conditions:[],maxHp:100,currentHp:100};
const base:Combatant={...hero,sourceCharacterId:'item-pc',level:3,size:'Medium',playerAttributes:{str:3,dex:2,con:1,int:0,wis:1,cha:0},skills:{athletics:8,thievery:7,acrobatics:7},skillRanks:{athletics:2,thievery:2,acrobatics:2},saves:{fortitude:6,reflex:7,will:6},perception:6,conditions:[],feats:[],heldWeaponHands:{},heldItemHands:{},freeHands:2};
function dose(sourceId:string,category:ConsumableItem['category']='elixir'):ConsumableItem{
 return {id:'dose:'+sourceId,name:lookupEquipment(sourceId)!.n,equipmentSourceId:sourceId,category,quantity:1,usedThisSession:0};
}
function owner(item:ConsumableItem):Combatant{
 return {...base,consumables:[item],heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
}
function drink(item:ConsumableItem,others:Combatant[]=[]){
 const a=owner(item);
 const r=routeNativeHealingConsumable(initialCombatantSnapshot([a,...others]),'drink:'+item.id,a.id,item.id,g,noRoll);
 if(r.kind!=='native'||r.result.status!=='completed')throw Error('Native dose unavailable: '+item.name);
 const after=r.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.[0].usedThisSession,1);
 return {a,after,snapshot:r.result.snapshot};
}
for(const [id,p] of Object.entries(mutagensOf('deadweight')).sort(([,a],[,b])=>a.level-b.level)){
 const {a,after}=drink(dose(id));
 assert.equal(hasCondition(after,'Encumbered'),true);
 assert.equal(hasCondition({...after,conditions:removeCondition(after.conditions,'Encumbered')},'Encumbered'),true);
 for(const action of ['shove','trip']){
  assert.equal(resolveTargetedCombatSkillCheck(after,'athletics',foe,action).total,resolveTargetedCombatSkillCheck(a,'athletics',foe,action).total+p.value);
  assert.equal(maneuverDefenseDC(after,'fortitude','shove'),maneuverDefenseDC(a,'fortitude','shove')+p.value);
 }
 assert.equal(resolveCombatSkillCheck(after,'athletics').total,resolveCombatSkillCheck(a,'athletics').total);
 assert.equal(maneuverDefenseDC(after,'fortitude','reposition'),maneuverDefenseDC(a,'fortitude','reposition'));
 assert.equal(athleticsTargetSizeAllowed(after,{size:'Huge'},'trip'),p.sizeLimit!>=2);
 assert.equal(athleticsTargetSizeAllowed(after,{size:'Gargantuan'},'shove'),p.sizeLimit!>=3);
 assert.equal(athleticsTargetSizeAllowed(after,{size:'Huge'},'grapple'),false);
 const forced=movementSaveContext({failure:{forcedMovement:{direction:'away',feet:10},conditions:[]}});
 const prone=movementSaveContext({failure:{conditions:[{name:'Prone'}]}});
 for(const movement of [forced,prone])assert.equal(resolveRolledEffectSave(after,'will',10,20,[],[],[],{movement}).total,resolveRolledEffectSave(after,'will',10,20).total+p.value);
 assert.deepEqual(deadweightSaveModifiers(after.conditions,movementSaveContext({success:{conditions:[]}})),[]);
 const expired=advanceCombatOwnedEffects(after,{kind:'time',nowSeconds:120+p.seconds});
 assert.equal(hasCondition(expired,'Encumbered'),false);
 assert.equal(maneuverDefenseDC(expired,'fortitude','shove'),maneuverDefenseDC(a,'fortitude','shove'));
}
for(const [index,[id,p]] of Object.entries(mutagensOf('energy')).sort(([,a],[,b])=>a.level-b.level).entries()){
 const item=dose(id),element=ENERGY_TYPES[index];
 assert.equal(isNativeDrinkConsumable(item),false);
 item.mutagenEnergyChoice=createdEnergyChoice(id,item.id,element);
 assert.equal(isNativeDrinkConsumable(item),true);
 assert.equal(isNativeDrinkConsumable({...item,id:'different-dose'}),false);
 const {a,after,snapshot}=drink(item,[foe]);
 assert.deepEqual(energyDefenses(after).resistances,[{type:element,value:p.value}]);
 const persisted=JSON.parse(JSON.stringify(settledEncounterVitality(after).conditions)) as ConditionInstance[];
 const resumed={...after,conditions:persisted};
 assert.deepEqual(energyDefenses(resumed),energyDefenses(after));
 assert.deepEqual(energyWeaponDamage(resumed,a.weapons[0]),energyWeaponDamage(after,a.weapons[0]));
 assert.equal(energyDefenses(advanceCombatOwnedEffects(resumed,{kind:'time',nowSeconds:120+p.seconds})).resistances.length,0);
 assert.deepEqual(energyDefenses(after).weaknesses,ENERGY_TYPES.filter(t=>t!==element).map(type=>({type,value:5})));
 assert.equal(energyDefenses({...after,id:'unrelated',sourceCharacterId:'unrelated'}).resistances.length,0);
 assert.equal(resolveCombatDamageMitigation([after],after,{targetId:after.id,rawDamage:30,damageType:element}).total,30-p.value);
 const other=ENERGY_TYPES.find(t=>t!==element)!;
 assert.equal(resolveCombatDamageMitigation([after],after,{targetId:after.id,rawDamage:10,damageType:other}).total,15);
 const weapon=a.weapons[0];
 assert.deepEqual(energyWeaponDamage(after,weapon),{formula:p.damage,type:element});
 assert.equal(energyWeaponDamage(after,{...weapon,isRanged:true}),undefined);
 assert.equal(energyWeaponDamage(after,{...weapon,traits:['unarmed']}),undefined);
 for(const crit of [false,true]){
  const dmg=planStrikeDamage(after,foe,weapon,[after,foe],1,crit,false,false,undefined,()=>3);
  assert.ok(dmg.extraPackets.some(packet=>packet.type===element&&packet.amount===[1,3,3,6][index]*(crit?2:1)));
 }
 if('burst' in p){
  const burst=energyBurstPlan(after,120)!;
  assert.equal(burst.dice,p.burst!.maxDice);
  assert.equal(energyBurstPlan(after,120+p.seconds-1199)?.dice,p.burst!.dicePerInterval);
  assert.equal(energyBurstPlan(after,120+p.seconds-599)?.dice,0);
  const r=routePlayerSaveAbility(snapshot,'release:'+id,after.id,{kind:'energy-mutagen',aim:{x:3,y:0}},g,{next:()=>0.5});
  if(r.kind!=='native'||r.result.status!=='completed')throw Error('Energy cone unavailable: '+id);
  const replay=routeNativeDamageRequest(snapshot,r.result.snapshot.receipts.at(-1)!.request,g,{next:()=>0.5})?.route;
  assert.deepEqual(replay?.kind==='native'&&replay.result.snapshot.state,r.result.snapshot.state);
  assert.equal(r.result.snapshot.state[0].actionsRemaining,0);
  assert.equal(energyDefenses(r.result.snapshot.state[0]).resistances.length,0);
  assert.equal(routePlayerSaveAbility(r.result.snapshot,'repeat:'+id,after.id,{kind:'energy-mutagen',aim:{x:3,y:0}},g,noRoll).kind,'unsupported');
 }else assert.equal(energyBurstPlan(after,120),undefined);
 const expired=advanceCombatOwnedEffects(after,{kind:'time',nowSeconds:120+p.seconds});
 assert.equal(energyDefenses(expired).resistances.length,0);
}
// Every dose that lends a save activity: drink it, use the activity, wait for it
// to recharge, and lose it when the dose ends.
{
 const at={...g,round:1,encounter:{...g.encounter,id:'lent-activity'}};
 const lenders=itemEntries.flatMap(e=>e.actions.flatMap(x=>x.effects).some(x=>JSON.stringify(x.data).includes('"save-activity"'))?[e.sourceId]:[]);
 assert.equal(lenders.length,23);
 for(const sourceId of lenders){
  const {after,snapshot}=drink(dose(sourceId,'potion'),[{...foe,x:base.x+1,y:base.y,maxHp:500,currentHp:500}]);
  const [lent]=lentSaveActivities(after.conditions,120);
  assert.ok(lent,sourceId);
  const aroundSelf=lent.activity.target.kind==='area'&&lent.activity.target.shape==='emanation',choice={kind:'lent-activity' as const,sourceId,...(aroundSelf?{}:{aim:{x:after.x+1,y:after.y}})};
  assert.equal(routePlayerSaveAbility(snapshot,'other:'+sourceId,after.id,{...choice,sourceId:'equipment:other'},at,noRoll).kind,'unsupported');
  const used=routePlayerSaveAbility(snapshot,'lent:'+sourceId,after.id,choice,at,{next:()=>0});
  if(used.kind!=='native'||used.result.status!=='completed')throw Error('Lent activity unavailable: '+sourceId+' '+JSON.stringify('reason' in used?used.reason:used.result.status));
  // The same request rebuilt after a reaction pause or a reload settles alike.
  const replay=routeNativeDamageRequest(snapshot,used.result.snapshot.receipts.at(-1)!.request,at,{next:()=>0})?.route;
  assert.deepEqual(replay?.kind==='native'&&replay.result.snapshot.state,used.result.snapshot.state);
  const [user,hit]=used.result.snapshot.state;
  assert.equal(user.actionsRemaining,1);
  // Lowest dice against a natural 1: double the number of dice.
  assert.equal(hit.currentHp,500-2*Number(lent.activity.damage[0]?.formula.split('d')[0]??0),sourceId);
  for(const c of lent.activity.outcomes.criticalFailure.conditions)assert.ok(hasCondition(hit,c.name),sourceId+' '+c.name);
  assert.equal(routePlayerSaveAbility(used.result.snapshot,'again:'+sourceId,user.id,choice,at,noRoll).kind,'unsupported');
  assert.equal(routePlayerSaveAbility(used.result.snapshot,'later:'+sourceId,user.id,choice,{...at,round:2,nowSeconds:126},{next:()=>0}).kind,'native');
  assert.equal(routePlayerSaveAbility(snapshot,'expired:'+sourceId,after.id,choice,{...at,nowSeconds:120+3600},noRoll).kind,'unsupported');
 }
}
{
 const {a,after}=drink(dose('equipment:hGw7Q1y2IEXRGAfv','potion'));
 assert.equal(resolveCombatSkillCheck(after,'athletics',[],'climb').total,resolveCombatSkillCheck(a,'athletics',[],'climb').total+1);
 assert.equal(resolveCombatSkillCheck(after,'thievery',[],'rolled-skill','palm-an-object').total,resolveCombatSkillCheck(a,'thievery',[],'rolled-skill','palm-an-object').total+1);
 assert.equal(resolveCombatSkillCheck(after,'thievery').total,resolveCombatSkillCheck(a,'thievery').total);
 assert.equal(maneuverDefenseDC(after,'reflex','disarm'),maneuverDefenseDC(a,'reflex','disarm')+1);
 assert.equal(maneuverDefenseDC(after,'reflex','trip'),maneuverDefenseDC(a,'reflex','trip'));
}
{
 const {after}=drink(dose('equipment:8g2U2PMC0lkPZEvq'));
 const tick:ConditionInstance={name:'Persistent Damage',damageType:'poison',damageFormula:'10',sourceId:'poison-source',applicationId:'poison-application'};
 const target={...after,conditions:[...after.conditions,tick]};
 assert.equal(persistentRecoveryDC(target,'poison'),10);
 assert.equal(persistentRecoveryDC(target,'bleed'),10);
 assert.equal(persistentRecoveryDC(target,'fire'),15);
 assert.equal(resolveCombatDamageMitigation([target],target,{targetId:target.id,rawDamage:10,damageType:'poison'}).total,10);
 assert.equal(resolveCombatDamageMitigation([target],target,{targetId:target.id,rawDamage:10,damageType:'poison',extra:{persistentRecovery:[tick],packets:[{type:'poison',amount:10}]}}).total,5);
}
console.log('Deadweight and Energy: eight paid tiers, scoped modifiers, size and source identity, damage and energy cone; Gecko and Blood Booster low-level dose regressions');

import {quickJumpAvailable} from '../src/lib/rules/combat/jumping';
{
 // Pinned Leaper's Elixir (Lesser) is OGL-only; the ORC runtime catalog
 // deliberately excludes it. Exercise rejection rather than fabricate a dose.
 const sourceId='equipment:uG3xtNrs26scOVgW';
 assert.equal(lookupEquipment(sourceId),undefined);
 const item:ConsumableItem={id:'dose:'+sourceId,name:"Leaper's Elixir (Lesser)",equipmentSourceId:sourceId,category:'elixir',quantity:1,usedThisSession:0};
 const actor=owner(item),snapshot=initialCombatantSnapshot([actor]);
 assert.equal(isNativeDrinkConsumable(item),false);
 assert.equal(routeNativeHealingConsumable(snapshot,'unadmitted-leaper',actor.id,item.id,g,noRoll).kind,'unsupported');
 assert.equal(snapshot.state[0].actionsRemaining,actor.actionsRemaining);
 assert.equal(snapshot.state[0].consumables?.[0].usedThisSession,0);
 assert.equal(quickJumpAvailable(actor),false);
}
{
 // The exact pinned Antivenom Potion is OGL (Troubles in Otari), while the
 // admitted runtime equipment snapshot is ORC-only. No fabricated dose or
 // saved grant may acquire its mechanics; keep positive activation blocked
 // until an independently admitted published source is available.
 const sourceId='equipment:N3jcmW5XzEJZQVtJ';
 assert.equal(lookupEquipment(sourceId),undefined);
 const item:ConsumableItem={id:'dose:'+sourceId,name:'Antivenom Potion',equipmentSourceId:sourceId,category:'potion',quantity:1,usedThisSession:0};
 const poison:ConditionInstance={name:'Persistent Damage',damageType:'poison',damageFormula:'1d6',sourceId:'poison'};
 const actor={...owner(item),conditions:[poison]};
 assert.equal(isNativeDrinkConsumable(item),false);
 const snapshot=initialCombatantSnapshot([actor]);
 const r=routeNativeHealingConsumable(snapshot,'unadmitted-antivenom',actor.id,item.id,g,noRoll);
 assert.equal(r.kind,'unsupported');
 assert.equal(snapshot.state[0].actionsRemaining,actor.actionsRemaining);
 assert.equal(snapshot.state[0].consumables?.[0].usedThisSession,0);
 assert.deepEqual(snapshot.state[0].conditions,[poison]);
 const forged:Combatant={...actor,conditions:[poison,{name:'Consumable Effect',sourceId,applicationId:'activation:preventive-dose',value:1,expiresAtSeconds:180}]};
 assert.equal(resolveRolledEffectSave(forged,'fortitude',10,20,['poison']).total,resolveRolledEffectSave(actor,'fortitude',10,20,['poison']).total);
}
console.log('Unadmitted Leaper and Antivenom source boundaries');
