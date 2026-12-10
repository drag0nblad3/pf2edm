import {computePathbuilderUpdateMerge} from '../src/lib/pathbuilderParser';
import {preserveCampaignCharacterState} from '../src/lib/characterSync';
import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {executeFundamentalRuneTransfer,formatWeaponNameWithRunes} from '../src/lib/runeTransfer';
import {createCampaignState} from '../src/data/campaigns/factory';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {bindTransferredArmorRunes,bindImportedArmorRunes,verifiedWornRuneCarrier} from '../src/lib/inventoryArmor';
import {computeInventorySummary,ensureCharacterInventory,setInventoryItemCarryState} from '../src/lib/inventoryState';
import {importedArmorRunes} from '../src/lib/rules/imports/equipmentProvenance';
import {parsePathbuilderJson} from '../src/lib/pathbuilderParser';

// Rune swaps must not leave the old enhanced weapon label behind as extra
// inventory or create an additional physical carrier when a save is loaded.
{
 const raw=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'dagger',shieldId:'none'});
 const sword=raw.weapons.find(w=>w.name.toLowerCase()==='longsword')!;
 const dagger=raw.weapons.find(w=>w.name.toLowerCase()==='dagger')!;
 assert.ok(sword&&dagger);
 const enhanced={...sword,name:formatWeaponNameWithRunes(sword.name,2,0),potency:2 as const,striking:0 as const,attackBonus:sword.attackBonus+2};
 const base={...raw,weapons:raw.weapons.map(w=>w.id===sword.id?enhanced:w),equipment:[enhanced.name,dagger.name],inventory:undefined};
 const pc={...base,inventory:ensureCharacterInventory(base)};
 const before=computeInventorySummary(pc);
 const campaign={...createCampaignState(),roster:[pc],activePartyIds:[pc.id],treasuryGp:1000};
 const swap=executeFundamentalRuneTransfer(campaign,{mode:'weapon_to_weapon',sourcePcId:pc.id,sourceWeaponId:sword.id,targetPcId:pc.id,targetWeaponId:dagger.id,runeKind:'weapon_potency'});
 assert.ok(swap.ok&&swap.updatedCampaign);
 const next=swap.updatedCampaign.roster[0],after=computeInventorySummary(next);
 assert.equal(next.weapons.find(w=>w.id===sword.id)?.attackBonus,sword.attackBonus);
 assert.equal(next.weapons.find(w=>w.id===dagger.id)?.attackBonus,dagger.attackBonus+2);
 assert.deepEqual(next.equipment,[sword.name,formatWeaponNameWithRunes(dagger.name,2,0)]);
 assert.equal(after.items.length,before.items.length);
 assert.deepEqual(after.bulk,before.bulk);
 for(const id of [sword.id,dagger.id]){
  const prior=before.items.find(i=>i.linkedWeaponId===id)!;
  const updated=after.items.find(i=>i.linkedWeaponId===id)!;
  assert.equal(updated.id,prior.id);
  assert.equal(updated.carryState,prior.carryState);
  assert.equal(updated.bulk,prior.bulk);
 }
 assert.deepEqual(ensureCharacterInventory(JSON.parse(JSON.stringify(next))),after.items);
}


// Vault-to-armor rune transfer, exact owned carrier, stow and re-equip.
// All three saves change by the resilient delta, never by a second full bonus.
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'half_plate'});
 const carrier=verifiedWornRuneCarrier(pc)!;
 assert.ok(carrier);
 const source={id:'resilient-test',name:'Resilient Rune',description:'Loose rune',gpValue:340,originSession:1,equipmentSourceId:'equipment:eSjQgsl3pYkirOwk'};
 const state={...createCampaignState(),roster:[pc],activePartyIds:[pc.id],treasuryGp:1000,vaultItems:[source]};
 const result=executeFundamentalRuneTransfer(state,{mode:'vault_to_armor',vaultItemId:source.id,targetPcId:pc.id,runeKind:'armor_resilient'});
 assert.ok(result.ok&&result.updatedCampaign);
 const next=result.updatedCampaign.roster[0];
 assert.equal(next.armorResilient,1);
 assert.equal(next.ac,pc.ac);
 assert.equal(verifiedWornRuneCarrier(next)?.id,carrier.id);
 for(const save of ['fortitude','reflex','will'] as const)assert.equal(next.saves[save],pc.saves[save]+1);
 const stowed=setInventoryItemCarryState(next,carrier.id,'stowed');
 assert.ok(stowed.ok);
 assert.equal(stowed.sheet.armorResilient,0);
 assert.deepEqual(stowed.sheet.saves,pc.saves);
 assert.equal(ensureCharacterInventory(stowed.sheet).find(i=>i.id===carrier.id)?.armorRunes?.resilient,1);
 const reworn=setInventoryItemCarryState(stowed.sheet,carrier.id,'worn');
 assert.ok(reworn.ok);
 assert.deepEqual(reworn.sheet.saves,next.saves);
 assert.equal(reworn.sheet.ac,next.ac);
}

 
// Swap two independently owned armor carriers; preserve the other rune and
// exact AC/save deltas across both characters and serialization.
{
 const first=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Rune donor',armorId:'half_plate'});
 const second=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Rune recipient',armorId:'full_plate'});
 const enchant=(pc:CharacterSheet,potency:1|2,resilient:1|2)=>bindTransferredArmorRunes(pc,{...pc,armorPotency:potency,armorResilient:resilient,ac:pc.ac+potency,saves:{fortitude:pc.saves.fortitude+resilient,reflex:pc.saves.reflex+resilient,will:pc.saves.will+resilient}});
 const src=enchant(first,2,2),dst=enchant(second,1,1);
 const state={...createCampaignState(),roster:[src,dst],activePartyIds:[src.id,dst.id],treasuryGp:2000};
 const request={mode:'armor_to_armor' as const,sourcePcId:src.id,targetPcId:dst.id};
 const pot=executeFundamentalRuneTransfer(state,{...request,runeKind:'armor_potency'});
 assert.ok(pot.ok&&pot.updatedCampaign);
 const [p1,p2]=pot.updatedCampaign.roster;
 assert.equal(p1.ac,first.ac+1);assert.equal(p2.ac,second.ac+2);
 assert.deepEqual(p1.saves,src.saves);assert.deepEqual(p2.saves,dst.saves);
 assert.deepEqual(verifiedWornRuneCarrier(p1)?.armorRunes,{potency:1,resilient:2});
 assert.deepEqual(verifiedWornRuneCarrier(p2)?.armorRunes,{potency:2,resilient:1});
 const res=executeFundamentalRuneTransfer(pot.updatedCampaign,{...request,runeKind:'armor_resilient'});
 assert.ok(res.ok&&res.updatedCampaign);
 const [r1,r2]=res.updatedCampaign.roster;
 assert.equal(r1.ac,p1.ac);assert.equal(r2.ac,p2.ac);
 for(const save of ['fortitude','reflex','will'] as const){assert.equal(r1.saves[save],first.saves[save]+1);assert.equal(r2.saves[save],second.saves[save]+2);}
 assert.deepEqual(verifiedWornRuneCarrier(JSON.parse(JSON.stringify(r1)))?.armorRunes,{potency:1,resilient:1});
 assert.deepEqual(verifiedWornRuneCarrier(JSON.parse(JSON.stringify(r2)))?.armorRunes,{potency:2,resilient:2});
}


// Invalid explicit tiers are not equivalent to the zero-rune record.
{
 const record={name:'Full Plate',prof:'heavy',worn:true,pot:0,res:''};
 assert.equal(importedArmorRunes([record]).invalid,false);
 for(const malformed of [{pot:4},{pot:-1},{pot:'0'},{res:'unknown'},{res:4},{res:null}]){
  const armor=[{...record,...malformed}];
  assert.equal(importedArmorRunes(armor).invalid,true);
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'full_plate'});
  const pc:CharacterSheet={...base,source:'pathbuilder',armorPotency:0,armorResilient:0,inventory:base.inventory?.map(i=>({...i,armorRunes:undefined}))};
  assert.strictEqual(bindImportedArmorRunes(pc,{level:1,armor}),pc);
 }
 const build={name:'Malformed Rune Import',class:'Fighter',level:1,ancestry:'Human',heritage:'Versatile Human',background:'Scout',keyability:'str',abilities:{str:18,dex:12,con:14,int:10,wis:12,cha:10},attributes:{ancestryhp:8,classhp:10,speed:25},proficiencies:{heavy:2,unarmored:2,fortitude:4,reflex:4,will:2},equipment:[['Full Plate',1]],armor:[{...record,pot:9,res:'unknown'}],acTotal:{acTotal:19},feats:[],specials:[],weapons:[],spellCasters:[]};
 const imported=parsePathbuilderJson({build},undefined,undefined,{auditEquipmentWealth:false});
 assert.equal(imported.ac,19);
 assert.equal(imported.armorPotency,undefined);
 assert.equal(imported.armorResilient,undefined);
 assert.equal(imported.passiveSaveBase,undefined);
 assert.equal(verifiedWornRuneCarrier(imported),undefined);
 assert.ok(imported.importReport?.warnings.some(w=>w.includes('Invalid imported armor rune tier')));
}


// Two different suits from one unsliced export carry their own rune tiers.
// Inventory synthesis initially guesses both are worn; the exact export
// must correct that guess without duplicating either physical item.
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'full_plate'});
 const pc:CharacterSheet={...base,source:'pathbuilder',armorPotency:1,armorResilient:0,ac:base.ac+1,
  equipment:[...base.equipment,'Leather Armor'],inventory:undefined};
 const plate={name:'Full Plate',prof:'heavy',worn:true,pot:1,res:''};
 const leather={name:'Leather Armor',prof:'light',worn:false,pot:2,res:'resilient'};
 const raw={level:1,armor:[plate,leather]};
 const bound=bindImportedArmorRunes(pc,raw);
 const items=ensureCharacterInventory(bound);
 const worn=items.find(i=>i.name==='Full Plate')!,spare=items.find(i=>i.name==='Leather Armor')!;
 assert.ok(worn&&spare);
 assert.equal(worn.carryState,'worn');assert.equal(spare.carryState,'stowed');
 assert.deepEqual(worn.armorRunes,{potency:1,resilient:0});
 assert.deepEqual(spare.armorRunes,{potency:2,resilient:1});
 assert.equal(verifiedWornRuneCarrier(bound)?.id,worn.id);
 assert.equal(bound.ac,pc.ac);
 assert.equal(items.filter(i=>i.category==='armor').length,2);
 assert.deepEqual(ensureCharacterInventory(JSON.parse(JSON.stringify(bound))),items);
 assert.strictEqual(bindImportedArmorRunes(pc,{...raw,armor:[plate,{...leather,worn:true}]}),pc);
 assert.strictEqual(bindImportedArmorRunes(pc,{...raw,armor:[plate]}),pc);
 assert.strictEqual(bindImportedArmorRunes(pc,{...raw,armor:[plate,{...leather,name:'Full Plate'}]}),pc);
 assert.strictEqual(bindImportedArmorRunes(pc,{...raw,armor:[plate,{...leather,pot:99}]}),pc);
 const unarmored={...pc,armorPotency:0 as const,armorResilient:0 as const};
 const stowed=bindImportedArmorRunes(unarmored,{...raw,armor:[{...plate,worn:false},leather]});
 assert.equal(ensureCharacterInventory(stowed).filter(i=>i.category==='armor'&&i.carryState==='worn').length,0);
 assert.equal(verifiedWornRuneCarrier(stowed),undefined);
}


// The real import path must not drop armor recorded only in the armor list.
// The separate record supplies ownership, not a level-based rune grant.
{
 const plate={name:'Full Plate',prof:'heavy',worn:true,pot:1,res:''};
 const leather={name:'Leather Armor',prof:'light',worn:false,pot:0,res:''};
 const build={name:'Armor List Import',class:'Fighter',level:5,ancestry:'Human',heritage:'Versatile Human',background:'Scout',keyability:'str',
  abilities:{str:18,dex:12,con:14,int:10,wis:12,cha:10},attributes:{ancestryhp:8,classhp:10,speed:25},
  proficiencies:{heavy:2,light:2,unarmored:2,fortitude:4,reflex:4,will:2},equipment:[['Wayfinder',1]],
  armor:[plate,leather],acTotal:{acTotal:24},feats:[],specials:[],weapons:[],spellCasters:[]};
 const parse=(raw:typeof build)=>parsePathbuilderJson({build:raw},undefined,undefined,{auditEquipmentWealth:false});
 const pc=parse(build);
 const items=ensureCharacterInventory(pc);
 assert.equal(pc.ac,24);
 assert.equal(items.filter(i=>i.category==='armor').length,2);
 assert.equal(verifiedWornRuneCarrier(pc)?.name,'Full Plate');
 assert.deepEqual(verifiedWornRuneCarrier(pc)?.armorRunes,{potency:1,resilient:0});
 assert.equal(items.find(i=>i.name==='Leather Armor')?.carryState,'stowed');
 assert.ok(pc.equipment.includes('Full Plate')&&pc.equipment.includes('Leather Armor'));
 const partial=parse({...build,equipment:[['Wayfinder',1],['Full Plate',1]]});
 assert.equal(ensureCharacterInventory(partial).filter(i=>i.category==='armor').length,2);
 assert.equal(partial.equipment.filter(n=>n==='Full Plate').length,1);
 const ambiguous=parse({...build,armor:[plate,{...plate,worn:false}]});
 assert.equal(ensureCharacterInventory(ambiguous).filter(i=>i.category==='armor').length,0);
 const unknown=parse({...build,armor:[plate,{...leather,name:'Unknown Suit'}]});
 assert.equal(ensureCharacterInventory(unknown).filter(i=>i.category==='armor').length,0);
 const reset=parsePathbuilderJson({build:{...build,level:1}},undefined,undefined);
 assert.ok(reset.startingWealthStipendGp!==undefined);
 assert.equal(ensureCharacterInventory(reset).filter(i=>i.category==='armor').length,0);
}


// A plan's lighter armor must not replace the AC baseline of the actual
// enchanted suit kept by the campaign. Both verified bases use new ranks.
{
 const draft=createRecommendedDraft('Fighter',1);
 const oldBase=buildCharacterSheetFromDraft({...draft,armorId:'full_plate'});
 const old=bindTransferredArmorRunes(oldBase,{...oldBase,armorPotency:1,ac:oldBase.ac+1});
 const planned={...buildCharacterSheetFromDraft({...draft,level:2,armorId:'leather'}),id:old.id};
 const expected=buildCharacterSheetFromDraft({...draft,level:2,armorId:'full_plate'});
 const actual=preserveCampaignCharacterState(old,planned);
 assert.equal(actual.level,2);
 assert.equal(actual.ac,expected.ac+1);
 assert.equal(actual.armorPotency,1);
 assert.equal(verifiedWornRuneCarrier(actual)?.id,verifiedWornRuneCarrier(old)?.id);
 assert.deepEqual(actual.equipment,old.equipment);
 assert.equal(ensureCharacterInventory(actual).some(i=>i.category==='armor'&&i.name==='Leather Armor'),false);
}


// Preserve an opaque AC residual without borrowing the planned suit's
// residual. The reimport preview must agree with the settled character.
{
 const draft=createRecommendedDraft('Fighter',1);
 const oldBase=buildCharacterSheetFromDraft({...draft,armorId:'full_plate'});
 const old={...oldBase,ac:oldBase.ac+2,armorPotency:undefined};
 const planned={...buildCharacterSheetFromDraft({...draft,level:2,armorId:'leather'}),id:old.id};
 const expected=buildCharacterSheetFromDraft({...draft,level:2,armorId:'full_plate'});
 const incoming={...planned,ac:planned.ac+7};
 const result=computePathbuilderUpdateMerge(old,incoming);
 assert.equal(result.merged.ac,expected.ac+2);
 assert.equal(result.merged.armorPotency,undefined);
 assert.equal(result.diffs.find(d=>d.field==='Armor Class')?.after,'AC '+result.merged.ac);
 const unverified={...incoming,sheetDetails:{...incoming.sheetDetails,proficiencies:{...incoming.sheetDetails?.proficiencies,armor:{light:2 as const}}}};
 const rejected=computePathbuilderUpdateMerge(old,unverified);
 assert.strictEqual(rejected.merged,old);
 assert.ok(rejected.diffs.some(d=>d.field==='Sync Status'&&d.after.includes('not applied')));
 assert.ok(!rejected.diffs.some(d=>d.field==='Level'));
}

import {addInventoryItem} from '../src/lib/inventoryState';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'half_plate'});
 const original=verifiedWornRuneCarrier(pc)!;
 assert.ok(original);
 const stowed=setInventoryItemCarryState(pc,original.id,'stowed');
 assert.ok(stowed.ok);
 // Scale Mail is a real published armor outside the old builder list.
 const source=lookupEquipment('equipment:YMQr577asquZIP65')!;
 assert.ok(source);
 const acquired=addInventoryItem(stowed.sheet,{name:source.n,equipmentSourceId:source.id,carryState:'stowed'});
 assert.ok(acquired.ok);
 const mail=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===source.id)!;
 assert.ok(mail);
 const equipped=setInventoryItemCarryState(acquired.sheet,mail.id,'worn');
 assert.ok(equipped.ok);
 assert.equal(equipped.sheet.ac,10+Math.min(pc.attributes.dex,2)+3+pc.level+2);
 assert.equal(verifiedWornRuneCarrier(equipped.sheet)?.id,mail.id);
 assert.deepEqual(verifiedWornRuneCarrier(equipped.sheet)?.armorRunes,{potency:0,resilient:0});
 const removed=setInventoryItemCarryState(equipped.sheet,mail.id,'stowed');
 assert.ok(removed.ok);
 assert.equal(removed.sheet.ac,stowed.sheet.ac);
}
