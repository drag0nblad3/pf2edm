import assert from 'node:assert/strict';
import {searchEquipment,lookupEquipmentByName,lookupEquipment} from '../src/lib/equipmentCompendium';
const sword=lookupEquipmentByName('Longsword')!;
assert.equal(sword.priceGp,1);assert.equal(sword.type,'weapon');assert.equal(sword.l,0);assert.equal(lookupEquipment(sword.id)?.n,'Longsword');
assert.equal(lookupEquipmentByName('Steel Shield')?.stats.hardness,5);
assert.equal(lookupEquipmentByName('Healing Potion (Minor)')?.priceGp,4);
assert.ok(searchEquipment({type:'consumable',maxLevel:3}).length>20);
assert.ok(searchEquipment({query:'magical'}).length>100);
assert.ok(searchEquipment().length>4000);
// Item identity includes rank and quantity, and unknown variants must stay manual.
import { ABSALOM_OUTFITTER_CATALOG, auditConsumable, matchLootToConsumable } from '../src/data/outfitterCatalog';
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 2)', 'loot')?.manualOnly, true);
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 2)', 'loot')?.healFormula, undefined);
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 1)', 'loot')?.manualOnly, true);
assert.equal(matchLootToConsumable('Scroll of Heal (Rank 1)', 'loot')?.healFormula, undefined);
for (const [id, level] of [['shop-moderate-bottled-lightning',3],['shop-moderate-alchemists-fire',3],['shop-scroll-heal-2',3],['shop-mistform-elixir',4]] as const) {
  assert.equal(ABSALOM_OUTFITTER_CATALOG.find(e=>e.catalogId===id)?.minLevel,level);
}
for (const e of ABSALOM_OUTFITTER_CATALOG.filter(e=>['bomb','scroll','talisman'].includes(e.category))) {
  assert.equal(e.template.manualOnly,true);
  assert.equal(e.template.damageFormula,undefined);
  assert.equal(e.template.healFormula,undefined);
  assert.equal(e.template.appliesConditionToSelf,undefined);
}
const stale = auditConsumable({id:'old-crystal',name:'Potency Crystal',category:'talisman',quantity:3,usedThisSession:1,appliesConditionToSelf:{name:'Blessed',durationRounds:2}});
assert.equal(stale.id,'old-crystal');
assert.equal(stale.quantity,3);
assert.equal(stale.usedThisSession,1);
assert.equal(stale.manualOnly,true);
assert.equal(stale.appliesConditionToSelf,undefined);
assert.equal(auditConsumable(stale).usedThisSession,1);
assert.equal(auditConsumable({id:'potion',name:'Minor Healing Potion',category:'potion',quantity:1,usedThisSession:0}).healFormula,'1d8');

assert.equal(matchLootToConsumable('Scroll of Heal (Rank 3)', 'loot'), null);
assert.equal(matchLootToConsumable('Healing Potion (Minor) (×2)', 'loot')?.quantity, 2);
assert.equal(matchLootToConsumable('Minor Healing Potion x0', 'loot'), null);
assert.equal(matchLootToConsumable('Empty Minor Healing Potion Bottle', 'loot'), null);
console.log('Equipment catalog tests passed');

// Session settlement: recovered stock remains usable exactly once, whether or not spent.
import { settleCompletedSession } from '../src/lib/campaignEngine';
import type { CampaignState, CompletedSessionRecord, SessionCompletionExtras } from '../src/types/pf2e';
const campaign = {
  roster: [{id:'pc',xp:0,maxHp:20,focusPointsMax:0,sessionsPlayed:[],consumables:[]}],
  completedSessions:[], knownNpcs:[], worldFlags:[], foreshadowingLedger:[], factionReputation:{},
  campaignArc:[], vaultItems:[], treasuryGp:0,
} as unknown as CampaignState;
const record = {sessionNumber:1,partyIds:['pc'],perCharacterDeltas:[{characterId:'pc',xpGained:0,consumablesUsed:[]}]} as unknown as CompletedSessionRecord;
const extras: SessionCompletionExtras = {
  remainingGoldGp:0,debriefGoldAwardPerPc:0,purchasedConsumablesByPc:{},
  consumablesUsedByPc:{pc:['Minor Healing Potion']},
  lootFound:[
    {id:'recovered',name:'Minor Healing Potion (×2)',gpValue:8,description:'',assignedToPcId:'pc'},
    {id:'unassigned',name:'Minor Healing Potion',gpValue:4,description:'',assignedToPcId:''},
  ],
};
const settled = settleCompletedSession(campaign,record,[],[],{faction:'Grand Archive',amount:0} as Parameters<typeof settleCompletedSession>[4],{},extras);
assert.equal(settled.roster[0].consumables[0]?.quantity,1);
assert.equal(settled.roster[0].consumables[0]?.usedThisSession,0);
assert.deepEqual(settled.vaultItems?.map(v=>v.id),['unassigned']);
const spent = settleCompletedSession(campaign,record,[],[],{faction:'Grand Archive',amount:0} as Parameters<typeof settleCompletedSession>[4],{},{
  ...extras,consumablesUsedByPc:{pc:['Minor Healing Potion','Minor Healing Potion']},
});
assert.equal(spent.roster[0].consumables.length,0);
assert.deepEqual(spent.vaultItems?.map(v=>v.id),['unassigned']);
assert.equal(campaign.roster[0].consumables.length,0);

import { applyPf2eLevelUp } from '../src/lib/campaignEngine';
import { createExtendedIconics } from '../src/data/iconicCharacters';
import { getArmorPotencyTier, getArmorResilientTier, getWeaponStrikingTier } from '../src/lib/runeTransfer';
import { preserveCampaignCharacterState } from '../src/lib/characterSync';
import type { CharacterSheet, WeaponAttack } from '../src/types/pf2e';
const weapon = {id:'sword',name:'Longsword',attackBonus:7,damageDice:1,damageDie:8,damageBonus:4,damageType:'slashing',group:'sword',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[],potencyRune:0,strikingRune:0} as WeaponAttack;
const mundane = {id:'mundane',name:'Mundane',className:'Fighter',level:3,xp:1000,keyAbility:'str',attributes:{str:4,dex:1,con:2,int:0,wis:0,cha:0},ac:20,saves:{fortitude:9,reflex:6,will:5},maxHp:40,currentHp:40,perception:8,classDC:19,skills:{},lores:[],weapons:[weapon],equipment:['Longsword'],consumables:[],feats:[],specials:[],spellcasters:[],focusSpells:[],focusPointsMax:0,focusPointsCurrent:0,rituals:[],sessionsPlayed:[],heroPoints:1} as unknown as CharacterSheet;
assert.equal(getArmorPotencyTier({...mundane,level:20}),0);
assert.equal(getArmorResilientTier({...mundane,level:20}),0);
assert.equal(getWeaponStrikingTier({...weapon,strikingRune:undefined,damageDice:4}),0);
const planned = {...mundane,ac:23,armorPotency:3,armorResilient:2,saves:{fortitude:11,reflex:8,will:7},weapons:[{...weapon,name:'+3 Major Striking Longsword',potencyRune:3,strikingRune:3,attackBonus:10,damageDice:4}]};
const live = preserveCampaignCharacterState(mundane,planned);
assert.equal(live.ac,mundane.ac);
assert.deepEqual(live.saves,mundane.saves);
assert.equal(live.weapons[0].damageDice,1);
assert.equal(live.weapons[0].attackBonus,7);
assert.equal(live.weapons[0].name,'Longsword');

const iconic = createExtendedIconics()[0];
for (const milestone of [2,4,5,8,10,11,12,14,16,18,19,20]) {
  const before = {...iconic,level:milestone-1,weapons:[weapon],armorPotency:0,armorResilient:0};
  const after = applyPf2eLevelUp(before);
  assert.equal(after.weapons[0].damageDice,1,'no striking grant at '+milestone);
  assert.equal(after.weapons[0].potencyRune,0,'no potency grant at '+milestone);
  assert.equal(after.armorPotency,0);
  assert.equal(after.armorResilient,0);
}

import { detectVaultFundamentalRunes, executeFundamentalRuneTransfer } from '../src/lib/runeTransfer';
const vaultArmor = {id:'armor',name:'+1 Greater Resilient Breastplate',description:'Once held a major resilient rune',gpValue:3600,originSession:1};
assert.equal(detectVaultFundamentalRunes(vaultArmor).find(r=>r.kind==='armor_resilient')?.tier,2);
assert.equal(detectVaultFundamentalRunes({...vaultArmor,name:'Breastplate',description:'Greater resilient rune transferred off'}).length,0);
const runestone = {...vaultArmor,id:'stone',name:'Runestone (+1 Armor Potency Rune)',gpValue:160};
assert.equal(detectVaultFundamentalRunes(runestone)[0]?.transferCostGp,0);
const runeCampaign = {...campaign,roster:[mundane],vaultItems:[runestone],treasuryGp:0};
const applied = executeFundamentalRuneTransfer(runeCampaign,{mode:'vault_to_armor',vaultItemId:'stone',runeKind:'armor_potency',targetPcId:mundane.id});
assert.equal(applied.ok,true);
assert.equal(applied.costGp,0);
assert.equal(applied.updatedCampaign?.roster[0].armorPotency,1);
assert.equal(applied.updatedCampaign?.roster[0].ac,mundane.ac+1);
assert.equal(applied.updatedCampaign?.vaultItems?.[0].sold,true);
const occupied = executeFundamentalRuneTransfer({...runeCampaign,roster:[{...mundane,armorPotency:1}]},{mode:'vault_to_armor',vaultItemId:'stone',runeKind:'armor_potency',targetPcId:mundane.id});
assert.equal(occupied.ok,false);

import { applyConsumableUses, settleConsumableUses, consumableUseToken, consumableUseName, mayHaveUsedConsumable } from '../src/lib/consumableLedger';
const first = matchLootToConsumable('Minor Healing Potion','first')!;
const second = matchLootToConsumable('Minor Healing Potion','second')!;
const token = consumableUseToken(second);
assert.equal(consumableUseName(token),second.name);
assert.deepEqual(applyConsumableUses([first,second],[token]).map(i=>i.usedThisSession),[0,1]);
assert.deepEqual(settleConsumableUses([first,second],[token]).map(i=>i.id),[first.id]);
assert.equal(mayHaveUsedConsumable(first,[token]),false);
assert.equal(mayHaveUsedConsumable(second,[token]),true);
assert.deepEqual(settleConsumableUses([first],[token]).map(i=>i.id),[first.id]);
assert.equal(settleConsumableUses([first,second],[token,first.name]).length,0);
assert.equal(settleConsumableUses([first,first],[]).length,1);
assert.equal(mayHaveUsedConsumable(first,[first.name]),true);

import { importedConsumable, importedShield } from '../src/lib/importedEquipment';
assert.equal(lookupEquipmentByName('Greater Healing Potion')?.n,'Healing Potion (Greater)');
assert.equal(importedConsumable('Greater Healing Potion',2,'test')?.healFormula,'6d8+20');
assert.equal(importedConsumable('Major Healing Potion',1,'test')?.healFormula,'8d8+30');
assert.equal(importedConsumable('Lesser Elixir of Life',1,'test')?.manualOnly,true);
assert.equal(importedConsumable("Alchemist's Lab",1,'test'),undefined);
assert.equal(importedShield('Wooden Shield')?.hardness,3);
assert.equal(importedShield('Wooden Shield')?.maxHp,12);
assert.equal(importedShield('Steel Shield')?.maxHp,20);
assert.equal(importedShield('Unknown Shield'),undefined);

import { ensureInventory, performInventoryAction, inventoryBulk } from '../src/lib/inventory';
const inventoryPc=ensureInventory({...mundane,equipment:['Longsword','Rope','Healing Potion (Minor) (×2)'],consumables:[]});
assert.equal(inventoryPc.inventory?.length,1);
assert.equal(inventoryPc.inventory?.[0].name,'Rope');
assert.equal(ensureInventory(inventoryPc),inventoryPc);
assert.equal(inventoryBulk(inventoryPc).bulk,1);
const other={...inventoryPc,id:'other',inventory:[],equipment:[],weapons:[]};
const invCamp={...campaign,roster:[inventoryPc,other],treasuryGp:10,vaultItems:[]};
const rope=lookupEquipmentByName('Rope')!;
const bought=performInventoryAction(invCamp,{type:'buy',pcId:inventoryPc.id,compendiumId:rope.id,lots:2,id:'new-rope'});
assert.ok(bought.ok);
if(bought.ok){
 assert.equal(bought.campaign.treasuryGp,9);
 assert.equal(bought.campaign.roster[0].inventory?.find(i=>i.id==='new-rope')?.quantity,2);
 const transferred=performInventoryAction(bought.campaign,{type:'transfer',pcId:inventoryPc.id,itemId:'new-rope',toPcId:'other'});
 assert.ok(transferred.ok);
 if(transferred.ok){
  assert.equal(transferred.campaign.roster[0].inventory?.some(i=>i.id==='new-rope'),false);
  const deposited=performInventoryAction(transferred.campaign,{type:'deposit',pcId:'other',itemId:'new-rope'});
  assert.ok(deposited.ok);
  if(deposited.ok){
   const claimed=performInventoryAction(deposited.campaign,{type:'claim',pcId:inventoryPc.id,vaultId:'inventory:new-rope'});
   assert.ok(claimed.ok);
   if(claimed.ok){
    assert.equal(claimed.campaign.roster[0].inventory?.find(i=>i.id==='new-rope')?.quantity,2);
    assert.equal(performInventoryAction(claimed.campaign,{type:'claim',pcId:inventoryPc.id,vaultId:'inventory:new-rope'}).ok,false);
   }
  }
 }
}
assert.equal(performInventoryAction(invCamp,{type:'buy',pcId:inventoryPc.id,compendiumId:rope.id,lots:-2,id:'bad'}).ok,false);
assert.equal(performInventoryAction({...invCamp,treasuryGp:0},{type:'buy',pcId:inventoryPc.id,compendiumId:rope.id,lots:1,id:'bad'}).ok,false);

const claimedVault={...invCamp,vaultItems:[{id:'assigned',name:'Rope',gpValue:0.5,description:'',originSession:1,assignedToPcId:'other'}]};
assert.equal(performInventoryAction(claimedVault,{type:'claim',pcId:inventoryPc.id,vaultId:'assigned'}).ok,false);
assert.equal(performInventoryAction(claimedVault,{type:'claim',pcId:'other',vaultId:'assigned'}).ok,true);
assert.equal(detectVaultFundamentalRunes({...vaultArmor,name:'+1 Longsword (×2)'}).length,0);

import { buildOwnedWeapon, armorContribution } from '../src/lib/equipmentLoadout';
const swordRecord=lookupEquipmentByName('Longsword','weapon')!;
const ownedSword={id:'new-sword',name:'Longsword',compendiumId:swordRecord.id,quantity:1,location:'carried' as const};
const managedWeapon=buildOwnedWeapon(mundane,ownedSword,2);
assert.equal(managedWeapon?.attackBonus,mundane.level+2+mundane.attributes.str);
assert.equal(managedWeapon?.damageDice,1);
assert.equal(managedWeapon?.potencyRune,0);
const gearCampaign={...invCamp,roster:[{...inventoryPc,inventory:[ownedSword]}]};
const equipped=performInventoryAction(gearCampaign,{type:'equipWeapon',pcId:inventoryPc.id,itemId:ownedSword.id,rank:2});
assert.ok(equipped.ok);
if(equipped.ok){
 assert.equal(equipped.campaign.roster[0].inventory?.length,0);
 const stowed=performInventoryAction(equipped.campaign,{type:'stowWeapon',pcId:inventoryPc.id,weaponId:ownedSword.id});
 assert.ok(stowed.ok);
 if(stowed.ok)assert.equal(stowed.campaign.roster[0].inventory?.[0].id,ownedSword.id);
}

import { ammunitionFamily, deductAmmunition, weaponAmmunition } from '../src/lib/ammunition';
const arrowsRecord=lookupEquipmentByName('Arrows','ammo');
if(arrowsRecord){
 const arrows={id:'arrows-1',name:'Arrows',compendiumId:arrowsRecord.id,quantity:10,location:'carried' as const,gpValue:0.1};
 assert.equal(ammunitionFamily(arrows),'arrows');
 assert.equal(weaponAmmunition('Shortbow'),'arrows');
 assert.equal(weaponAmmunition('Heavy Crossbow'),'bolts');
 assert.equal(deductAmmunition([arrows],[consumableUseToken(arrows)])[0].quantity,9);
 assert.equal(deductAmmunition([arrows],['Arrows'])[0].quantity,10);
 assert.equal(deductAmmunition([arrows],Array(10).fill(consumableUseToken(arrows))).length,0);
}

// Shield HP persists across the final encounter and session boundary.
const shieldCampaign={...campaign,roster:[{...campaign.roster[0],shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20}}]};
const shieldSettled=settleCompletedSession(shieldCampaign,record,[],[],{faction:'Grand Archive',amount:0} as Parameters<typeof settleCompletedSession>[4],{}, {...extras,shieldHpByPc:{pc:7}});
assert.equal(shieldSettled.roster[0].shield?.currentHp,7);
const splitCampaign={...invCamp,roster:[{...inventoryPc,inventory:[{...ownedSword,quantity:2,gpValue:2}]}]};
const split=performInventoryAction(splitCampaign,{type:'split',pcId:inventoryPc.id,itemId:ownedSword.id,quantity:1,newId:'split-sword'});
assert.ok(split.ok);
if(split.ok){
 assert.deepEqual(split.campaign.roster[0].inventory?.map(i=>i.quantity),[1,1]);
 assert.equal(split.campaign.roster[0].inventory?.reduce((sum,i)=>sum+(i.gpValue??0),0),2);
}

import { validateGrip,gripWithWeapon,handsUsed,canStrikeHeld,freeHandCount,canReloadHeld } from '../src/lib/equipmentHands';
const loadout={weapons:[managedWeapon!],shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20}};
const grip={weapons:{[managedWeapon!.id]:1 as const},shield:true};
assert.equal(validateGrip(loadout,grip),true);
assert.equal(handsUsed(grip),2);
assert.equal(freeHandCount({equipmentGrip:grip}),0);
assert.equal(canStrikeHeld({equipmentGrip:grip},managedWeapon!),true);
assert.equal(canReloadHeld({equipmentGrip:grip},managedWeapon!),false);
assert.equal(gripWithWeapon(loadout,grip,'unknown',1),undefined);
assert.equal(canStrikeHeld({equipmentGrip:{weapons:{},shield:false}},managedWeapon!),false);

import {isOrdinaryBackpack,containerLoad} from '../src/lib/inventory';
const bag=lookupEquipmentByName('Backpack','backpack');
if(bag){
 const backpack={id:'bag',name:bag.n,compendiumId:bag.id,quantity:1,location:'carried' as const,wornContainer:true};
 const packedSword={...ownedSword,containerId:backpack.id};
 assert.equal(isOrdinaryBackpack(backpack),true);
 assert.equal(containerLoad([backpack,packedSword],backpack.id),10);
 const packedPc={...inventoryPc,weapons:[],inventory:[backpack,packedSword]};
 assert.equal(inventoryBulk(packedPc).bulk,0);
 const packCamp={...invCamp,roster:[packedPc]};
 assert.equal(performInventoryAction(packCamp,{type:'deposit',pcId:packedPc.id,itemId:backpack.id}).ok,false);
 assert.equal(performInventoryAction(packCamp,{type:'equipWeapon',pcId:packedPc.id,itemId:packedSword.id,rank:2}).ok,false);
}

import { reusableEquipment,changeInvestment,resetMagicDay,validWandSpell,wandRank,recordWandCast } from '../src/lib/magicEquipment';
const cloak=lookupEquipmentByName('Cloak of Elvenkind');
if(cloak){
 const item={id:'cloak',name:cloak.n,compendiumId:cloak.id,quantity:1,location:'carried' as const};
 const firstInvest=changeInvestment(mundane,item,true)!;
 assert.equal(firstInvest.investment?.spent,1);
 const removed=changeInvestment({...mundane,daily:firstInvest},item,false)!;
 assert.equal(removed.investment?.spent,1);
 assert.equal(removed.investment?.activeIds.length,0);
 assert.equal(changeInvestment({...mundane,daily:{investment:{spent:10,activeIds:[]}}},item,true),undefined);
 assert.equal(resetMagicDay(removed).investment?.spent,0);
}
const wandRec=lookupEquipmentByName('Magic Wand (1st-Rank Spell)');
if(wandRec){
 assert.equal(reusableEquipment(wandRec),true);
 assert.equal(importedConsumable(wandRec.n,1,'wand'),undefined);
 const wand={id:'wand',name:wandRec.n,compendiumId:wandRec.id,quantity:1,location:'carried' as const,wandSpell:'Heal'};
 assert.equal(wandRank(wand),1);
 assert.ok(validWandSpell(wand,'Heal'));
 const caster={...mundane,spellcasters:[{tradition:'divine',castingType:'prepared'}]} as CharacterSheet;
 const cast=recordWandCast(caster,wand,false)!;
 assert.equal(cast.daily.itemUses?.wand.wandCasts,1);
 assert.equal(recordWandCast({...caster,daily:cast.daily},wand,false),undefined);
 const overcharge=recordWandCast({...caster,daily:cast.daily},wand,true,10)!;
 assert.equal(overcharge.item.itemCondition,'broken');
 assert.equal(recordWandCast({...caster,daily:cast.daily},wand,true,9)?.item.itemCondition,'destroyed');
}

import {recordManualActivation} from '../src/lib/magicEquipment';
if(cloak){
 const item={id:'activation-cloak',name:cloak.n,compendiumId:cloak.id,quantity:1,location:'carried' as const};
 const invested=changeInvestment(mundane,item,true)!;
 const active={...mundane,daily:invested};
 const used=recordManualActivation(active,item,'Invisibility',1)!;
 assert.equal(used.itemUses?.[item.id].activations?.invisibility,1);
 assert.equal(recordManualActivation({...active,daily:used},item,'Invisibility',2),undefined);
}
if(wandRec){
 const wand={id:'repair-wand',name:wandRec.n,compendiumId:wandRec.id,quantity:1,location:'carried' as const,wandSpell:'Heal',itemCondition:'broken' as const};
 const owner={...inventoryPc,inventory:[wand],daily:{itemUses:{[wand.id]:{wandCasts:2,overcharged:true}}},spellcasters:[{tradition:'divine',castingType:'prepared'}]} as CharacterSheet;
 const repair=performInventoryAction({...invCamp,roster:[owner]},{type:'confirmWandRepair',pcId:owner.id,itemId:wand.id});
 assert.ok(repair.ok);
 if(repair.ok){
  const restored=repair.campaign.roster[0];
  assert.equal(restored.inventory?.[0].itemCondition,undefined);
  assert.equal(restored.daily?.itemUses?.[wand.id].overcharged,true);
  assert.equal(recordWandCast(restored,restored.inventory![0],true)?.item.itemCondition,'destroyed');
 }
}

import { buildOwnedShield, minorReinforcedStats, applyMinorReinforcingRune, repairShieldHp } from '../src/lib/equipmentLoadout';
import { canOrdinaryShieldBlock } from '../src/lib/combatEngine';
const steelRecord=lookupEquipmentByName('Steel Shield','shield')!;
const steelItem={id:'steel-test',name:steelRecord.n,compendiumId:steelRecord.id,location:'carried' as const,quantity:1,shieldHp:15};
const steel=buildOwnedShield(steelItem)!;
assert.equal(steel.currentHp,15);
const reinforced=applyMinorReinforcingRune(steel)!;
assert.equal(reinforced.hardness,8);
assert.equal(reinforced.maxHp,64);
assert.equal(reinforced.brokenThreshold,32);
assert.equal(reinforced.currentHp,59);
assert.equal(applyMinorReinforcingRune(reinforced),undefined);
const stowedReinforced=buildOwnedShield({...reinforced.ownedItem,shieldHp:41})!;
assert.equal(stowedReinforced.maxHp,64);
assert.equal(stowedReinforced.currentHp,41);
assert.equal(repairShieldHp(stowedReinforced,100)?.currentHp,64);
assert.equal(repairShieldHp({...steel,currentHp:0},10),undefined);
assert.equal(repairShieldHp(steel,-1),undefined);
const sturdyRecord=lookupEquipmentByName('Sturdy Shield (Minor)','shield')!;
assert.ok(sturdyRecord);
const sturdy=buildOwnedShield({id:'sturdy-test',name:sturdyRecord.n,compendiumId:sturdyRecord.id,quantity:1,location:'carried'})!;
assert.equal(sturdy.hardness,8);
assert.equal(sturdy.maxHp,64);
assert.equal(applyMinorReinforcingRune(sturdy),undefined);
assert.equal(minorReinforcedStats({hardness:10,maxHp:80,brokenThreshold:40}).maxHp,80);
const blocking={shield:steel,hasShieldBlock:true,reactionAvailable:true,conditions:[{name:'Shield Raised' as const}],equipmentGrip:{weapons:{},shield:true}};
assert.equal(canOrdinaryShieldBlock(blocking,'slashing'),true);
assert.equal(canOrdinaryShieldBlock(blocking,'fire'),false);
assert.equal(canOrdinaryShieldBlock({...blocking,shield:{...steel,currentHp:10}},'piercing'),false);
assert.equal(canOrdinaryShieldBlock({...blocking,equipmentGrip:{weapons:{},shield:false}},'bludgeoning'),false);
const runeRecord=lookupEquipmentByName('Reinforcing Rune (Minor)')!;
assert.ok(runeRecord);
const runeItem={id:'rune-test',name:runeRecord.n,compendiumId:runeRecord.id,quantity:1,location:'carried' as const,gpValue:75};
const shieldOwner={...inventoryPc,shield:steel,inventory:[runeItem]};
const etch=performInventoryAction({...invCamp,roster:[shieldOwner]},{type:'etchMinorReinforcing',pcId:shieldOwner.id,itemId:runeItem.id});
assert.equal(etch.ok,true);
if(etch.ok){
 assert.equal(etch.campaign.roster[0].inventory?.length,0);
 assert.equal(etch.campaign.roster[0].shield?.maxHp,64);
 assert.equal(performInventoryAction(etch.campaign,{type:'etchMinorReinforcing',pcId:shieldOwner.id,itemId:runeItem.id}).ok,false);
 const stowed=performInventoryAction(etch.campaign,{type:'stowShield',pcId:shieldOwner.id});
 assert.equal(stowed.ok,true);
 if(stowed.ok){
  const reequipped=performInventoryAction(stowed.campaign,{type:'equipShield',pcId:shieldOwner.id,itemId:steelItem.id});
  assert.equal(reequipped.ok,true);
  if(reequipped.ok)assert.equal(reequipped.campaign.roster[0].shield?.currentHp,59);
 }
}

import { toolkitKind, availableToolkits, bestToolkit, toolkitBonus, repairDelta, shieldRepairLevel } from '../src/lib/skillEquipment';
assert.equal(toolkitKind('Healer’s Toolkit (Expanded)')?.itemBonus,1);
assert.equal(toolkitKind('Expanded Healer’s Tools')?.family,'medicine');
assert.equal(toolkitKind('Infiltrator Thieves’ Tools')?.itemBonus,1);
assert.equal(toolkitKind('Superb Repair Kit')?.itemBonus,1);
assert.equal(toolkitKind('Replacement Picks'),undefined);
const kitPc={equipment:['Healer’s Toolkit'],inventory:undefined};
assert.equal(bestToolkit(availableToolkits(kitPc),'medicine',{wornOnly:true,freeHands:1})?.itemBonus,0);
assert.equal(bestToolkit(availableToolkits({...kitPc,inventory:[]}),'medicine'),undefined);
const toolkitItem={id:'kit-test',name:'Healer’s Toolkit (Expanded)',quantity:1,location:'carried' as const,wornToolkit:true};
assert.equal(bestToolkit(availableToolkits({...kitPc,inventory:[toolkitItem]}),'medicine',{wornOnly:true,freeHands:0}),undefined);
assert.equal(bestToolkit(availableToolkits({...kitPc,inventory:[{...toolkitItem,containerId:'bag'}]}),'medicine'),undefined);
assert.equal(bestToolkit(availableToolkits({...kitPc,inventory:[{...toolkitItem,location:'stored'}]}),'medicine'),undefined);
assert.equal(bestToolkit(availableToolkits({...kitPc,inventory:[{...toolkitItem,itemCondition:'broken'}]}),'medicine'),undefined);
const bestKit=bestToolkit(availableToolkits({...kitPc,inventory:[toolkitItem]}),'medicine',{wornOnly:true,freeHands:1})!;
assert.equal(toolkitBonus(bestKit),1);
assert.equal(toolkitBonus(bestKit,1),0);
assert.equal(repairDelta(0,'success',5),5);
assert.equal(repairDelta(2,'success',5),10);
assert.equal(repairDelta(4,'criticalSuccess',5),30);
assert.equal(repairDelta(2,'criticalFailure',5,9),-4);
assert.equal(repairDelta(2,'criticalFailure',8,6),0);
assert.equal(shieldRepairLevel(steel),0);
assert.equal(shieldRepairLevel(reinforced),4);
assert.equal(shieldRepairLevel(sturdy),4);

import { basicBomb, bombWeapon, bombOutcome } from '../src/lib/alchemicalBombs';
const lightningItem={id:'lightning-bomb',name:'Bottled Lightning (Moderate)',category:'bomb' as const,quantity:1,usedThisSession:0};
const lightningBomb=basicBomb(lightningItem)!;
assert.equal(lightningBomb.level,3);
assert.equal(bombWeapon(lightningItem,lightningBomb,3,3,2).attackBonus,9);
assert.equal(bombWeapon(lightningItem,lightningBomb,3,3,0).attackBonus,4);
assert.equal(bombOutcome(lightningBomb,'success',7).targetDamage,9);
assert.equal(bombOutcome(lightningBomb,'criticalSuccess',7).targetDamage,16);
assert.equal(bombOutcome(lightningBomb,'failure',7).targetDamage,2);
assert.equal(bombOutcome(lightningBomb,'failure',7).adjacentDamage,0);
assert.equal(bombOutcome(lightningBomb,'criticalFailure',7).targetDamage,0);
assert.equal(bombOutcome(lightningBomb,'criticalSuccess',7).adjacentDamage,2);
assert.equal(bombOutcome(lightningBomb,'success',7).offGuard,true);
assert.equal(bombOutcome(lightningBomb,'failure',7).offGuard,false);
const acidBomb=basicBomb({name:'Lesser Acid Flask',category:'bomb'})!;
assert.equal(bombOutcome(acidBomb,'criticalSuccess',1).persistent,'2d6');
assert.equal(bombOutcome(acidBomb,'failure',1).persistent,undefined);
assert.equal(basicBomb({name:'Greater Acid Flask',category:'bomb'}),undefined);
assert.equal(basicBomb({name:'Lesser Acid Flask',category:'other'}),undefined);

assert.equal(basicBomb({name:'Moderate Acid Flask',category:'bomb'})?.damage,'1');

import { scrollIdentity, bindScrollSpell, scrollCastOptions } from '../src/lib/scrollEquipment';
const healScroll={id:'scroll-test',name:'Scroll of Heal (Rank 2)',category:'scroll' as const,quantity:1,usedThisSession:0};
assert.equal(scrollIdentity(healScroll)?.rank,2);
const divineScrollCaster={name:'Divine',tradition:'divine' as const,castingType:'prepared' as const,ability:'wis' as const,attackBonus:7,spellDC:17,slotsMax:{1:2},slotsUsed:{1:2},spells:[]};
const arcaneScrollCaster={...divineScrollCaster,tradition:'arcane' as const};
const castFromScroll=scrollCastOptions(healScroll,[arcaneScrollCaster,divineScrollCaster],1);
assert.equal(castFromScroll.length,1);
assert.equal(castFromScroll[0].casterIndex,1);
assert.equal(castFromScroll[0].spell.rank,2);
assert.equal(castFromScroll[0].spell.healFormula,'2d8+16');
assert.equal(castFromScroll[0].scrollItemId,healScroll.id);
assert.equal(scrollCastOptions({...healScroll,usedThisSession:1},[divineScrollCaster],1).length,0);
assert.equal(scrollCastOptions(healScroll,[arcaneScrollCaster],1).length,0);
const genericScroll={...healScroll,name:'Scroll of 3rd-rank Spell'};
assert.equal(scrollIdentity(genericScroll),undefined);
const boundScroll=bindScrollSpell(genericScroll,'Force Barrage')!;
assert.equal(scrollIdentity(boundScroll)?.rank,3);
assert.equal(scrollCastOptions(boundScroll,[arcaneScrollCaster],1)[0].spell.damageFormula,'2d4+2');
assert.equal(bindScrollSpell(boundScroll,'Heal'),undefined);
assert.equal(bindScrollSpell({...genericScroll,quantity:2},'Heal'),undefined);
assert.equal(bindScrollSpell({...genericScroll,name:'Scroll of 1st-rank Spell'},'Light'),undefined);
assert.equal(scrollCastOptions({...healScroll,name:'Scroll of Bless (Rank 1)'},[divineScrollCaster],1).length,0);

import { timedDrink, applyTimedDrink, advanceTimedItems, conditionalItemSaveBonus, stoneBodyResistance, stoneBodySpeed, stoneBodySavePenalty } from '../src/lib/timedConsumables';
const lesserLife=timedDrink({name:'Elixir of Life (Lesser)',category:'elixir'})!;
assert.equal(lesserLife.heal,'3d6+6');
assert.equal(lesserLife.rounds,100);
const antidoteDrink=timedDrink({name:'Antidote (Lesser)',category:'elixir'})!;
const antiplagueDrink=timedDrink({name:'Lesser Antiplague',category:'elixir'})!;
const stoneDrink=timedDrink({name:'Stone Body Mutagen (Lesser)',category:'elixir'})!;
const mistDrink=timedDrink({name:'Lesser Mistform Elixir',category:'elixir'})!;
const drinkConditions=applyTimedDrink(applyTimedDrink(applyTimedDrink([],lesserLife),antidoteDrink),antiplagueDrink);
assert.equal(conditionalItemSaveBonus({conditions:drinkConditions},'fortitude',['poison']),2);
assert.equal(conditionalItemSaveBonus({conditions:drinkConditions},'will',['disease']),1);
assert.equal(conditionalItemSaveBonus({conditions:drinkConditions},'fortitude',[]),0);
assert.equal(conditionalItemSaveBonus({conditions:drinkConditions},'fortitude',['poison'],2),0);
assert.equal(advanceTimedItems(drinkConditions,100).length,2);
assert.equal(advanceTimedItems(drinkConditions,4800).length,1);
assert.equal(advanceTimedItems(drinkConditions,14400).length,0);
assert.equal(advanceTimedItems(applyTimedDrink([],mistDrink),3).length,0);
const stoneActor={conditions:applyTimedDrink([],stoneDrink)};
assert.equal(stoneBodyResistance(stoneActor,'slashing'),5);
assert.equal(stoneBodyResistance(stoneActor,'bludgeoning'),0);
assert.equal(stoneBodySpeed(stoneActor,10),5);
assert.equal(stoneBodySpeed(stoneActor,25),15);
assert.equal(stoneBodySavePenalty(stoneActor,'reflex'),2);
assert.equal(stoneBodySavePenalty(stoneActor,'fortitude'),0);
assert.equal(applyTimedDrink(stoneActor.conditions,stoneDrink).length,1);
assert.equal(timedDrink({name:'Lesser Quicksilver Mutagen',category:'elixir'}),undefined);

import { identifyEnergyMutagen, energyResistance, energyWeakness, energyMeleeDamage, hasActiveMutagen, applyWeaponOil, temporaryWeaponProfile, isPotencyOil } from '../src/lib/timedConsumables';
const unboundEnergy={id:'energy',name:'Energy Mutagen (Moderate)',category:'elixir' as const,quantity:1,usedThisSession:0};
assert.equal(timedDrink(unboundEnergy),undefined);
const identifiedEnergy=identifyEnergyMutagen(unboundEnergy,'cold')!;
assert.equal(identifyEnergyMutagen(identifiedEnergy,'fire'),undefined);
assert.equal(identifyEnergyMutagen({...unboundEnergy,quantity:2},'fire'),undefined);
const energyActor={conditions:applyTimedDrink([],timedDrink(identifiedEnergy)!)};
assert.equal(energyResistance(energyActor,'cold'),10);
assert.equal(energyWeakness(energyActor,'cold'),0);
assert.equal(energyWeakness(energyActor,'fire'),5);
assert.equal(energyWeakness(energyActor,'slashing'),0);
assert.equal(hasActiveMutagen(energyActor),true);
assert.equal(hasActiveMutagen({conditions:advanceTimedItems(energyActor.conditions,100)}),false);
const oilWeapon={id:'oil-test',name:'Longsword',group:'sword' as const,attackBonus:7,damageDice:1,damageDie:8,damageBonus:4,damageType:'slashing',traits:[],isRanged:false,rangeIncrementFt:undefined,reachFt:5,reload:0,propertyRunes:[],potencyRune:0,strikingRune:0,ownedItem:{id:'owned-oil-test',name:'Longsword',quantity:1,location:'carried' as const}};
assert.equal(energyMeleeDamage(energyActor,oilWeapon)?.formula,'1d4');
assert.equal(energyMeleeDamage(energyActor,{...oilWeapon,isRanged:true}),undefined);
assert.equal(energyMeleeDamage(energyActor,{...oilWeapon,traits:['unarmed']}),undefined);
assert.equal(isPotencyOil({name:'Oil of Potency'}),true);
const oiled={conditions:applyWeaponOil([],oilWeapon)!};
assert.equal(temporaryWeaponProfile(oiled,oilWeapon).attackBonus,8);
assert.equal(temporaryWeaponProfile(oiled,oilWeapon).damageDice,2);
assert.equal(oilWeapon.potencyRune,0);
assert.equal(oilWeapon.damageDice,1);
assert.equal(temporaryWeaponProfile(oiled,{...oilWeapon,id:'different'}).damageDice,1);
assert.equal(temporaryWeaponProfile({conditions:advanceTimedItems(oiled.conditions,10)},oilWeapon).damageDice,1);
assert.equal(applyWeaponOil(oiled.conditions,oilWeapon),undefined);
assert.equal(applyWeaponOil([],{...oilWeapon,ownedItem:undefined}),undefined);
