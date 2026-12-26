import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {addInventoryItem,ensureCharacterInventory,setInventoryItemInvested} from '../src/lib/inventoryState';
import {ordinaryCombatItems,changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {wornHealingAmplification,wornEquipmentResistances} from '../src/lib/rules/integration/wornResistanceEquipment';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import type {Combatant} from '../src/types/pf2e';

for(const [id,type] of [['equipment:99B5wzvBZ8jZ4Ie7','fire'],['equipment:azZNewz2sEWwZwtZ','mental'],['equipment:vQxQStEySU3IcjE7','fire']] as const){
 const source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(ordinaryCombatItems(acquired.sheet).some(i=>i.wornPassiveSourceId===id),false);
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const carriedItems=ordinaryCombatItems(invested.sheet),link=carriedItems.find(i=>i.wornPassiveSourceId===id)!;
 assert.ok(link);
 assert.equal(link.drawAllowed,false);
 const actor={id:'worn-resistance-test',side:'pc',conditions:[],level:1,carriedItems,heldItemHands:{},heldWeaponHands:{},freeHands:2} as unknown as Combatant;
 assert.deepEqual(wornEquipmentResistances(actor),[{type,value:5}]);
 assert.equal(resolveDamagePackets(actor,[{type,amount:12}]).total,7);
 assert.equal(resolveDamagePackets({...actor,resistances:[{type,value:3}]},[{type,amount:12}]).total,7);
 assert.equal(resolveDamagePackets({...actor,resistances:[{type,value:8}]},[{type,amount:12}]).total,4);
 assert.equal(resolveDamagePackets({...actor,carriedItems:[]},[{type,amount:12}]).total,12);
 assert.equal(changeOrdinaryHeldItem(actor,link.id,true),null);
 const removed=setInventoryItemInvested(invested.sheet,item.id,false);
 assert.ok(removed.ok);
 assert.equal(ordinaryCombatItems(removed.sheet).some(i=>i.wornPassiveSourceId===id),false);
}
console.log('Worn resistance equipment: source ownership, investment, damage mitigation and strongest stacking.');

import {applyCombatHealing} from '../src/lib/rules/integration/combatHealing';
import {setAeonStoneSocket,setInventoryItemCarryState} from '../src/lib/inventoryState';
{
 const id='equipment:ZtiSyJMXellZRPRB',source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level:7});
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const carriedItems=ordinaryCombatItems(invested.sheet);
 const actor={id:'vital-amplification',side:'pc',conditions:[],level:7,carriedItems,heldItemHands:{},heldWeaponHands:{},freeHands:2,currentHp:10,maxHp:100,tempHp:0,defeated:false} as unknown as Combatant;
 assert.ok(carriedItems.some(i=>i.wornPassiveSourceId===id));
 assert.equal(wornHealingAmplification(actor,0),0);
 assert.equal(wornHealingAmplification(actor,5),1);
 assert.equal(wornHealingAmplification(actor,25),2);
 assert.equal(applyCombatHealing([actor],actor.id,25).restored,27);
 assert.equal(applyCombatHealing([actor],actor.id,5).restored,6);
 assert.equal(applyCombatHealing([{...actor,currentHp:99}],actor.id,25).restored,1);
 assert.equal(applyCombatHealing([{...actor,currentHp:100}],actor.id,25).restored,0);
 assert.equal(applyCombatHealing([{...actor,carriedItems:[]}],actor.id,25).restored,25);
 assert.deepEqual(wornEquipmentResistances(actor),[]);
 const wayfinder=lookupEquipment('equipment:gbwr57aT9ou8yKWT')!;
 const host=addInventoryItem(acquired.sheet,{name:wayfinder.n,equipmentSourceId:wayfinder.id,carryState:'stowed'});
 assert.ok(host.ok);
 const hostItem=ensureCharacterInventory(host.sheet).find(i=>i.equipmentSourceId===wayfinder.id)!;
 const socketed=setAeonStoneSocket(host.sheet,item.id,hostItem.id);
 assert.ok(socketed.ok);
 const pair=setInventoryItemInvested(socketed.sheet,item.id,true);
 assert.ok(pair.ok);
 const socketActor={...actor,carriedItems:ordinaryCombatItems(pair.sheet)};
 assert.deepEqual(wornEquipmentResistances(socketActor),[{type:'void',value:5}]);
 assert.equal(applyCombatHealing([socketActor],actor.id,25).restored,27);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');
 assert.ok(stowed.ok);
 assert.equal(ordinaryCombatItems(stowed.sheet).some(i=>i.wornPassiveSourceId===id),false);
}
console.log('Vital amplification: real invested stone, actual restored HP, capped bonus and stowed suppression.');

import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {wornPersistentResistance} from '../src/lib/rules/integration/wornResistanceEquipment';
import type {ConditionInstance} from '../src/types/pf2e';
{
 const id='equipment:xwX93cp1GiTwgtBj',source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level:5});
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const conditions:ConditionInstance[]=[{name:'Persistent Damage',damageType:'fire',damageFormula:'2'},{name:'Persistent Damage',damageType:'bleed',damageFormula:'6'}];
 const actor={id:'preserving-stone',name:'Hero',side:'pc',level:5,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,reactionAvailable:true,initiative:15,defeated:false,conditions,carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{},heldWeaponHands:{},freeHands:2} as unknown as Combatant;
 assert.equal(wornPersistentResistance(actor),3);
 assert.deepEqual(wornEquipmentResistances(actor),[]);
 assert.equal(resolveDamagePackets(actor,[{type:'fire',amount:2}]).total,2);
 let rolls=0;
 const tick={targetId:actor.id,rawDamage:8,damageType:'fire',extra:{packets:[{type:'fire',amount:2},{type:'bleed',amount:6}],persistentRecovery:conditions}};
 const settled=applyCombatDamage([actor],tick,actor.id,sides=>{assert.equal(sides,20);rolls++;return 1;});
 assert.equal(settled.damage,3);
 assert.equal(settled.state[0].currentHp,17);
 assert.deepEqual(settled.state[0].conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageType),['bleed']);
 assert.equal(rolls,1);
 const stronger=applyCombatDamage([{...actor,resistances:[{type:'bleed',value:8}]}],tick,actor.id,()=>1);
 assert.equal(stronger.damage,0);
 assert.deepEqual(stronger.state[0].conditions.filter(c=>c.name==='Persistent Damage').map(c=>c.damageType),['bleed']);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');
 assert.ok(stowed.ok);
 const without={...actor,carriedItems:ordinaryCombatItems(stowed.sheet)};
 assert.equal(wornPersistentResistance(without),0);
 const plain=applyCombatDamage([without],tick,actor.id,()=>1);
 assert.equal(plain.damage,8);
 assert.equal(plain.state[0].conditions.filter(c=>c.name==='Persistent Damage').length,2);
}
console.log('Preserving stone: persistent-only resistance, automatic recovery and independent stronger defenses.');

import {persistentRecoveryDC,settlePersistentRecovery} from '../src/lib/rules/integration/persistentDamage';
import {combatConditionCandidates,combatStatusPenalty} from '../src/lib/rules/integration/combatConditionModifiers';
{
 const id='equipment:PdTOhCwNutBjmEkh',source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level:4});
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);assert.ok(invested.ok);
 const bleed:ConditionInstance={name:'Persistent Damage',damageType:'bleed',damageFormula:'3'};
 const actor={id:'waistcoat',side:'pc',level:4,conditions:[bleed],carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{}} as unknown as Combatant;
 assert.equal(persistentRecoveryDC(actor,'bleed'),10);
 assert.equal(persistentRecoveryDC(actor,'bleed',true),5);
 assert.equal(persistentRecoveryDC(actor,'fire'),15);
 assert.equal(settlePersistentRecovery(actor,[bleed],()=>10).actor.conditions.length,0);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
 const without={...actor,carriedItems:ordinaryCombatItems(stowed.sheet)};
 assert.equal(persistentRecoveryDC(without,'bleed'),15);
 assert.equal(persistentRecoveryDC(without,'bleed',true),10);
 assert.equal(settlePersistentRecovery(without,[bleed],()=>10).actor.conditions.length,1);
}
{
 const id='equipment:3obTVPkQ5mGwXJat',source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level:7});
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);assert.ok(invested.ok);
 const conditions:ConditionInstance[]=[{name:'Frightened',value:1},{name:'Clumsy',value:1},{name:'Enfeebled',value:1},{name:'Sickened',value:1},{name:'Stupefied',value:1}];
 const actor={id:'smoothing-stone',side:'pc',level:7,conditions,carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{}} as unknown as Combatant;
 for(const tag of ['skill-str','skill-dex','skill-mental','skill-cha'] as const)assert.equal(combatStatusPenalty(actor,tag),0);
 assert.equal(combatStatusPenalty(actor,'reflex'),1);
 assert.equal(combatStatusPenalty(actor,'attack-melee'),1);
 assert.equal(combatStatusPenalty({...actor,conditions:[...conditions,{name:'Frightened',value:2}]},'skill-dex'),2);
 assert.equal(combatConditionCandidates(actor,'skill-dex').some(m=>m.source==='clumsy'),false);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
 assert.equal(combatStatusPenalty({...actor,carriedItems:ordinaryCombatItems(stowed.sheet)},'skill-dex'),1);
}

{
 for(const [id,resistance,level] of [['equipment:Uc88bGfysDAeaAD8',3,3],['equipment:LD2cFdr3IntL71oP',10,8],['equipment:dPQhe0tAa5LkPFoW',10,8]] as const){
  const source=lookupEquipment(id)!;
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level});
  const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
  assert.ok(acquired.ok);
  const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
  const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
  assert.ok(invested.ok);
  const actor={id:'worn-context-recipient',name:'Wearer',side:'pc',level,currentHp:50,maxHp:50,tempHp:0,conditions:[],carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{},heldWeaponHands:{},freeHands:2,reactionAvailable:false,actionsRemaining:3,initiative:15,defeated:false} as unknown as Combatant;
  assert.ok(actor.carriedItems?.some(i=>i.wornPassiveSourceId===id));
  assert.deepEqual(wornEquipmentResistances(actor),[]);
  const ally={...actor,id:'worn-context-ally',carriedItems:[],traits:['humanoid']};
  const foe={...ally,id:'worn-context-foe',side:'enemy' as const,traits:['swarm']};
  const noRoll=()=>{throw Error('Unexpected contextual damage roll');};
  const damage=(wearer:Combatant,attacker:Combatant,type:string,splash?:true)=>applyCombatDamage([wearer,attacker],{targetId:wearer.id,rawDamage:12,damageType:type,extra:{attackerId:attacker.id,alchemicalSplash:splash}},attacker.id,noRoll).damage;
  if(id==='equipment:dPQhe0tAa5LkPFoW'){
   assert.equal(damage(actor,foe,'piercing'),2);
   assert.equal(damage(actor,foe,'fire'),12);
   assert.equal(damage(actor,{...foe,traits:[]},'piercing'),12);
   assert.equal(damage({...actor,resistances:[{type:'piercing',value:11}]},foe,'piercing'),1);
  }else{
   assert.equal(damage(actor,ally,'fire',true),12-resistance);
   assert.equal(damage(actor,ally,'fire'),12);
   assert.equal(damage(actor,foe,'fire',true),12);
   assert.equal(damage({...actor,resistances:[{type:'fire',value:11}]},ally,'fire',true),1);
  }
  const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');
  assert.ok(stowed.ok);
  const without={...actor,carriedItems:ordinaryCombatItems(stowed.sheet)};
  assert.equal(damage(without,foe,'piercing'),12);
  assert.equal(damage(without,ally,'fire',true),12);
 }
}
console.log('Contextual worn resistance: both Backfire Mantles and Swarmeater clasp; real ownership, source scope and strongest stacking.');

import {impulseAttackModifier} from '../src/lib/rules/integration/dedicationCombatEffects';
import {wornImpulseAttackBonus} from '../src/lib/rules/integration/wornResistanceEquipment';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData} from '../src/types/pf2e';
{
 const encounter:CombatEncounterData={id:'gate-attenuator',title:'Equipment',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 for(const [id,level,bonus] of [['equipment:ioiMUDqv85BI4shY',3,1],['equipment:RC3axCXEWwiSEEUl',11,2]] as const){
  const source=lookupEquipment(id)!;
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Kineticist',level),subclassName:'Fire Gate'});
  const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
  assert.ok(acquired.ok);
  const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
  const invested=setInventoryItemInvested(acquired.sheet,item.id,true);assert.ok(invested.ok);
  const spawn=(sheet:typeof base)=>initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
  const plain=spawn(acquired.sheet),actor=spawn(invested.sheet);
  assert.ok(actor.classDC!==undefined);
  assert.ok(actor.carriedItems?.some(i=>i.wornPassiveSourceId===id));
  assert.equal(impulseAttackModifier(actor),actor.classDC!-10+bonus);
  assert.equal(impulseAttackModifier(plain),actor.classDC!-10);
  assert.equal(actor.classDC,plain.classDC);
  assert.equal(wornImpulseAttackBonus(actor,[{source:'other',type:'item',value:3}]),3);
  assert.equal(impulseAttackModifier({...actor,className:'Fighter',feats:[]}),undefined);
  const removed=setInventoryItemInvested(invested.sheet,item.id,false);assert.ok(removed.ok);
  assert.equal(impulseAttackModifier(spawn(removed.sheet)),actor.classDC!-10);
  const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
  assert.equal(impulseAttackModifier(spawn(stowed.sheet)),actor.classDC!-10);
 }
}

// The level-3 mantle and its greater version share the actual spell-save
// owner and the same physical acquisition used for their splash resistance.
import {resolveSpellSave} from '../src/lib/rules/integration/spellChecks';
import {resolveRolledEffectSave} from '../src/lib/rules/combat/statistics';
import {wornContextualSaveModifiers} from '../src/lib/rules/integration/wornResistanceEquipment';
for(const [id,level,bonus] of [['equipment:Uc88bGfysDAeaAD8',3,1],['equipment:LD2cFdr3IntL71oP',8,2],['equipment:BHjJpNILf85M2LJE',4,1]] as const){
 const source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter'),level});
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(ordinaryCombatItems(acquired.sheet).some(i=>i.wornPassiveSourceId===id),false);
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);assert.ok(invested.ok);
 const actor={id:'context-save-wearer',name:'Wearer',side:'pc',level,traits:['holy'],saves:{fortitude:7,reflex:7,will:7},conditions:[],carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{},heldWeaponHands:{},feats:[],currentHp:20,maxHp:20,actionsRemaining:3} as unknown as Combatant;
 assert.ok(actor.carriedItems?.some(i=>i.wornPassiveSourceId===id));
 const plain={...actor,carriedItems:[]};
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
 const without={...actor,carriedItems:ordinaryCombatItems(stowed.sheet)};
 if(id==='equipment:BHjJpNILf85M2LJE'){
  const roll=(a:Combatant,save:'fortitude'|'reflex'|'will',traits:string[])=>resolveRolledEffectSave(a,save,10,20,traits).total;
  for(const save of ['fortitude','reflex','will'] as const){
   for(const trait of ['holy','unholy'])assert.equal(roll(actor,save,[trait]),roll(plain,save,[trait])+bonus);
   assert.equal(roll(actor,save,['mental']),roll(plain,save,['mental']));
   assert.equal(roll({...actor,traits:[]},save,['holy']),roll(plain,save,['holy']));
   assert.equal(roll(without,save,['holy']),roll(plain,save,['holy']));
  }
 }else{
  const spell={rank:1,traits:['fire']};
  const ally={id:'ally',side:'pc' as const,level},foe={...ally,id:'foe',side:'enemy' as const};
  const roll=(a:Combatant,caster:typeof ally|typeof foe,save:'fortitude'|'reflex'|'will'='reflex',extra:Parameters<typeof resolveSpellSave>[6]=[])=>resolveSpellSave(caster,a,spell,save,10,20,extra).total;
  assert.equal(roll(actor,ally),roll(plain,ally)+bonus);
  assert.equal(roll(actor,{...ally,id:actor.id}),roll(plain,ally)+bonus);
  assert.equal(roll(actor,foe),roll(plain,foe));
  assert.equal(roll(actor,ally,'will'),roll(plain,ally,'will'));
  assert.equal(roll(without,ally),roll(plain,ally));
  assert.equal(roll(actor,ally,'reflex',[{source:'larger',type:'circumstance',value:3}]),roll(plain,ally)+3);
  assert.deepEqual(wornContextualSaveModifiers(actor,'reflex',['fire']),[]);
  assert.deepEqual(wornContextualSaveModifiers(actor,'reflex',['fire'],{side:'pc'}),[]);
  assert.equal(resolveRolledEffectSave(actor,'reflex',10,20,['fire'],[],undefined,{magical:true}).total,resolveRolledEffectSave(plain,'reflex',10,20,['fire'],[],undefined,{magical:true}).total);
 }
}
console.log('Contextual worn saves: allied spell origin, sanctification, typed stacking and physical ownership');

// Channel Protection Amulet: resistance 5 vs Harm (living) or Heal (undead), wired through spell save settlement & damage mitigation.
import {settleSpellSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import {hero,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import type {SpellEntry} from '../src/types/pf2e';
{
 const id='equipment:3vxoffA4slKHXtj2',harmId='spells:wdA52JJnsuQWeyqz',healId='spells:rfZpqmj0AIIdkVIs';
 const source=lookupEquipment(id)!;
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',3));
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(ordinaryCombatItems(acquired.sheet).some(i=>i.wornPassiveSourceId===id),false);
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);assert.ok(invested.ok);
 const stowed=setInventoryItemCarryState(invested.sheet,item.id,'stowed');assert.ok(stowed.ok);
 const caster={...hero,id:'cpa-caster',side:'enemy' as const};
 const living={...hero,id:'cpa-living',name:'Living',side:'pc' as const,level:3,traits:['humanoid'],conditions:[],carriedItems:ordinaryCombatItems(invested.sheet),heldItemHands:{},heldWeaponHands:{},feats:[],currentHp:30,maxHp:30,tempHp:0,resistances:[],weaknesses:[],immunities:[],actionsRemaining:3,reactionAvailable:false} as unknown as Combatant;
 const undead={...living,id:'cpa-undead',name:'Undead',traits:['undead'],voidHealing:true};
 const unworn={...living,carriedItems:ordinaryCombatItems(stowed.sheet)};
 const noRoll=()=>{throw Error('Unexpected damage roll');};
 const hit=(target:Combatant,damageType:'void'|'vitality',spellSourceId?:string)=>applyCombatDamage([caster,target],{targetId:target.id,rawDamage:12,damageType,extra:{attackerId:caster.id,spellSourceId}},caster.id,noRoll).damage;
 assert.equal(hit(living,'void',harmId),7);
 assert.equal(hit(living,'void'),12);
 assert.equal(hit(living,'vitality',healId),12);
 assert.equal(hit(undead,'vitality',healId),7);
 assert.equal(hit(undead,'vitality'),12);
 assert.equal(hit(unworn,'void',harmId),12);
 assert.equal(hit({...living,resistances:[{type:'void',value:8}]},'void',harmId),4);
 // Also verify propagation through settleSpellSaveOutcome.
 const harmSpell={name:'Harm',rank:1,save:'fortitude',traits:['void'],publishedSpellSourceId:harmId} as unknown as SpellEntry;
 const settled=settleSpellSaveOutcome([caster,living],harmSpell,caster.id,living.id,'failure',[{amount:12,type:'void'}],defensiveGeometry.strike!,noRoll,18,'cpa-harm-app');
 assert.equal(settled.state.find(c=>c.id===living.id)?.currentHp,23);
}
console.log('Channel Protection Amulet: living vs Harm, undead vs Heal, non-stacking highest resistance and physical ownership');



import {actorHandwrapsRunes,HANDWRAPS_SOURCE_ID} from '../src/lib/rules/integration/handwrapsRunes';
import {projectCombatReadState} from '../src/lib/rules/integration/combatReadProjection';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {routePlayerSaveAbility,wornActivities} from '../src/lib/rules/integration/playerSaveAbilities';
// A graft's unarmed attack is an ordinary Strike while it is worn and invested, and gone without it.
for(const [id,name,dice,type,mode] of [['equipment:ovXO1mVLO1Y3H5Oc','Horn','1d8','piercing','str'],['equipment:pze7NQzMOhUxvkoM','Claw','1d4','slashing','dex'],['equipment:CWoEVroYgXBYtYaU','Jaws','1d6','piercing','str'],['equipment:ACdeqHG0cnSHoaOB','Tail','1d6','bludgeoning','str']] as const){
 const source=lookupEquipment(id)!,encounter={id:'graft',name:'Graft',gridWidth:9,gridHeight:9,enemies:[],pcSpawns:[{x:1,y:1}],terrainTiles:[]} as never;
 const base={...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4)),attributes:{str:1,dex:4,con:2,int:0,wis:1,cha:0}};
 const acquired=addInventoryItem(base,{name:source.n,equipmentSourceId:id,carryState:'worn'});
 assert.ok(acquired.ok);
 const item=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(item.category,'worn');
 const invested=setInventoryItemInvested(acquired.sheet,item.id,true);
 assert.ok(invested.ok);
 const enter=(sheet:typeof base)=>({...initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!,x:1,y:1,actionsRemaining:3,conditions:[],heroPoints:0}) as Combatant;
 assert.ok(!enter(acquired.sheet).weapons.some(w=>w.id.startsWith('worn-strike:')));
 const actor=enter(invested.sheet),attack=actor.weapons.find(w=>w.id.startsWith('worn-strike:'))!;
 assert.deepEqual([attack.name,attack.damageDice+'d'+attack.damageDie,attack.damageType,attack.attackAttribute,attack.damageBonus],[name,dice,type,mode,1]);
 const foe={id:'foe',name:'Foe',side:'enemy',size:'Medium',level:4,x:2,y:1,zFt:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],feats:[],traits:[],saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false,defeated:false} as unknown as Combatant;
 const snapshot=initialCombatantSnapshot([actor,foe]);
 const run=dispatchCombatAction(snapshot,strikeRequest('graft:'+id,actor.id,foe.id,attack.id),snapshot.revision,{strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:0},encounter,tileMap:new Map()} as never,{next:()=>.5});
 assert.equal(run.snapshot.receipts[0]?.status,'completed',JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
 assert.equal(run.snapshot.state[1].currentHp,100-(1+Math.floor(.5*attack.damageDie)+1),name);
}
// Handwraps lend a graft their property runes, as they do a fist.
{
 const id='equipment:pze7NQzMOhUxvkoM',encounter={id:'graft-wraps',name:'Graft',gridWidth:9,gridHeight:9,enemies:[],pcSpawns:[{x:1,y:1}],terrainTiles:[]} as never;
 const worn=[id,HANDWRAPS_SOURCE_ID].reduce((sheet,sourceId)=>{
  const source=lookupEquipment(sourceId)!,added=addInventoryItem(sheet,{name:source.n,equipmentSourceId:sourceId,carryState:'worn'});
  assert.ok(added.ok);
  const items=ensureCharacterInventory(added.sheet),item=items.find(i=>i.equipmentSourceId===sourceId)!;
  const runed=sourceId===HANDWRAPS_SOURCE_ID?{...added.sheet,inventory:items.map(i=>i.id===item.id?{...i,weaponRunes:{potency:1 as const,striking:0 as const,property:['Flaming']}}:i)}:added.sheet;
  const invested=setInventoryItemInvested(runed,item.id,true);
  assert.ok(invested.ok);
  return invested.sheet;
 },{...buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4)),attributes:{str:1,dex:4,con:2,int:0,wis:1,cha:0}});
 const actor={...initializeCombatants([worn],encounter,[]).find(c=>c.side==='pc')!,x:1,y:1,actionsRemaining:3,conditions:[],heroPoints:0} as Combatant;
 assert.deepEqual(actorHandwrapsRunes(actor)?.propertyRunes,['Flaming']);
 const claw=projectCombatReadState([actor],new Map())[0].weapons.find(w=>w.id.startsWith('worn-strike:'))!;
 assert.deepEqual(claw.propertyRunes.map(r=>r.name),['Flaming']);
 assert.equal(claw.potency,1);
 const foe={id:'foe',name:'Foe',side:'enemy',size:'Medium',level:4,x:2,y:1,zFt:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],feats:[],traits:[],saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false,defeated:false} as unknown as Combatant;
 const snapshot=initialCombatantSnapshot([actor,foe]);
 const run=dispatchCombatAction(snapshot,strikeRequest('graft-wraps',actor.id,foe.id,claw.id),snapshot.revision,{strike:{encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:0},encounter,tileMap:new Map()} as never,{next:()=>.5});
 assert.equal(run.snapshot.receipts[0]?.status,'completed',JSON.stringify('result' in run.route&&'issues' in run.route.result?run.route.result.issues:run.route.route));
 // 1d4 claw, Strength 1 and the rune's 1d6 fire.
 assert.equal(run.snapshot.state[1].currentHp,100-(3+1+4));
}
// A worn or held item's save power is used through the ordinary save ability: printed DC, own shape, one use a day.
{
 const encounter={id:'item-power',name:'Item power',ambientLight:'bright',gridWidth:15,gridHeight:9,enemies:[],pcSpawns:[{x:1,y:1}],terrainTiles:[]} as never;
 const grid=new Map(Array.from({length:135},(_,i)=>[i%15+','+Math.floor(i/15),{x:i%15,y:Math.floor(i/15),type:'floor'}])) as never;
 for(const [id,carry,reach,harm] of [
  ['equipment:4Pb2znon7PTxVtqM','worn',2,'1d8'],['equipment:3qTVRohDdcCyDA0w','worn',2,'2d8'],['equipment:vk8ruSuKiv6pUtlK','held',3,''],
  ['equipment:Sdb13IJJMmryDqox','worn',2,'2d8'],['equipment:NZJkdq4AezyeUvGi','held',9,'1d8'],['equipment:9jnzgwNZMs5GbaRn','held',3,'4d6'],
 ] as const){
  const source=lookupEquipment(id)!,added=addInventoryItem(buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',Math.max(1,source.l))),{name:source.n,equipmentSourceId:id,carryState:carry==='held'?'stowed':'worn'});
  assert.ok(added.ok,source.n);
  const item=ensureCharacterInventory(added.sheet).find(i=>i.equipmentSourceId===id)!;
  const enter=(sheet:typeof added.sheet)=>({...initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!,x:1,y:1,actionsRemaining:3,conditions:[],heroPoints:0,heldWeaponHands:{},shieldHeld:false}) as Combatant;
  const worn=carry==='worn'?setInventoryItemInvested(added.sheet,item.id,true):undefined;
  if(worn)assert.ok(worn.ok,source.n);
  const base=enter(worn?.ok?worn.sheet:added.sheet),links=base.carriedItems?.filter(l=>l.id===item.id)??[];
  assert.equal(links.length,1,source.n+' is carried');
  const actor=carry==='held'?{...base,freeHands:1,heldItemHands:{[links[0].id]:1}} as Combatant:base;
  // Neither uninvested gear nor gear in the pack offers its power.
  assert.deepEqual(wornActivities(carry==='held'?{...base,heldItemHands:{}} as Combatant:enter(added.sheet),0),[],source.n);
  const [power,...more]=wornActivities(actor,0);
  assert.ok(power?.ready&&!more.length,source.n);
  const {activity}=power,direct=activity.target.kind!=='area',burst=activity.target.kind==='area'&&activity.target.shape==='emanation';
  const foe={id:'foe',name:'Foe',side:'enemy',size:'Medium',level:4,x:reach,y:1,zFt:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],feats:[],traits:[],saves:{fortitude:-20,reflex:-20,will:-20},reactionAvailable:false,defeated:false} as unknown as Combatant;
  const g={encounter,tileMap:grid,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:0} as never;
  const choice={kind:'worn-activity' as const,useId:activity.spendUse!.useId,...(direct?{targetId:foe.id}:burst?{}:{aim:{x:reach,y:1}})};
  const use=(state:Combatant[],key:string)=>routePlayerSaveAbility(initialCombatantSnapshot(state),key,actor.id,choice,g,{next:()=>.5});
  const run=use([actor,foe],'power:'+id);
  assert.ok(run.kind==='native'&&run.result.status==='completed',source.n+' '+JSON.stringify(run).slice(0,400));
  const after=run.result.snapshot.state,user=after.find(c=>c.id===actor.id)!,hit=after.find(c=>c.id===foe.id)!;
  assert.equal(user.actionsRemaining,3-activity.actions,source.n);
  if(harm)assert.ok(hit.currentHp<100,source.n+' deals '+harm);
  else assert.ok(hit.conditions.some(c=>c.name==='Blinded'),source.n);
  assert.equal(wornActivities(user,0)[0]?.ready,false,source.n+' is spent');
  const again=use([{...user,actionsRemaining:3},foe],'again:'+id);
  assert.ok(again.kind!=='native'||again.result.status!=='completed',source.n+' has one use');
 }
}
console.log('Grafts and item powers: bought, invested or held, and used');
