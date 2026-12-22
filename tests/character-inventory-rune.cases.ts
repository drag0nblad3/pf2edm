import {computePathbuilderUpdateMerge} from '../src/lib/pathbuilderParser';
import {preserveCampaignCharacterState} from '../src/lib/characterSync';
import assert from 'node:assert/strict';
import type {CharacterSheet,CampaignState} from '../src/types/pf2e';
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

// Handwraps of Mighty Blows: worn & invested projects fundamental + Ghost Touch runes
// onto the wearer's own unarmed Strikes only, and accepts fundamental + property transfers.
import {setInventoryItemInvested} from '../src/lib/inventoryState';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {projectCombatReadState} from '../src/lib/rules/integration/combatReadProjection';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {HANDWRAPS_SOURCE_ID,handwrapsItemRunes} from '../src/lib/rules/integration/handwrapsRunes';
import {detectVaultPropertyRunes,executePropertyRuneTransfer,detectVaultReinforcingRune,executeShieldRuneTransfer} from '../src/lib/runeTransfer';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CombatEncounterData,CampaignVaultItem} from '../src/types/pf2e';
{
 const hwSource=lookupEquipment(HANDWRAPS_SOURCE_ID)!;
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Monk',4),name:'Handwraps Monk'});
 const fist=base.weapons.find(w=>w.weaponCategory==='unarmed')!;
 assert.ok(fist&&fist.potency===0&&fist.striking===0);
 const longsword={...fist,id:'wpn-longsword',name:'Longsword',weaponCategory:'martial' as const,group:'sword' as const,traits:['Versatile P'],attackBonus:10,damageDice:1,damageDie:8,damageBonus:3,propertyRunes:[]};
 const sheetWithSword={...base,weapons:[fist,longsword]};
 const added=addInventoryItem(sheetWithSword,{name:hwSource.n,equipmentSourceId:HANDWRAPS_SOURCE_ID,carryState:'worn'});
 assert.ok(added.ok);
 const hwEntry=ensureCharacterInventory(added.sheet).find(i=>i.equipmentSourceId===HANDWRAPS_SOURCE_ID)!;
 assert.ok(hwEntry&&hwEntry.category==='worn'&&hwEntry.investable===true);
 assert.deepEqual(handwrapsItemRunes(hwEntry),{potency:1,striking:0,propertyRunes:[]});
 // Uninvested Handwraps do NOT project runes.
 assert.equal(ordinaryCombatItems(added.sheet).some(i=>!!i.handwrapsRunes),false);
 const invested=setInventoryItemInvested(added.sheet,hwEntry.id,true);
 assert.ok(invested.ok);
 assert.equal(ordinaryCombatItems(invested.sheet).some(i=>i.handwrapsRunes?.potency===1),true);

 // Etch Striking + Ghost Touch onto Handwraps via campaign vault transfers.
 const strikingStone:CampaignVaultItem={id:'v-striking',name:'Striking Runestone',description:'Striking',gpValue:65,originSession:1,equipmentSourceId:'equipment:DxCuJKynlnMQZHgp'};
 const ghostStone:CampaignVaultItem={id:'v-ghost',name:'Ghost Touch Runestone',description:'Ghost Touch',gpValue:75,originSession:1,equipmentSourceId:'equipment:JQdwHECogcTzdd8R'};
 assert.deepEqual(detectVaultPropertyRunes(ghostStone).map(r=>[r.key,r.transferCostGp]),[['ghost-touch',0]]);
 const camp={...createCampaignState(),roster:[invested.sheet],activePartyIds:[invested.sheet.id],treasuryGp:100,vaultItems:[strikingStone,ghostStone]};
 const addStr=executeFundamentalRuneTransfer(camp,{mode:'vault_to_handwraps',vaultItemId:strikingStone.id,runeKind:'weapon_striking',targetPcId:invested.sheet.id,targetItemId:hwEntry.id});
 assert.ok(addStr.ok&&addStr.updatedCampaign,addStr.error);
 const addGhost=executePropertyRuneTransfer(addStr.updatedCampaign,{mode:'vault_to_handwraps',vaultItemId:ghostStone.id,runeKey:'ghost-touch',targetPcId:invested.sheet.id,targetItemId:hwEntry.id});
 assert.ok(addGhost.ok&&addGhost.updatedCampaign,addGhost.error);
 assert.equal(addGhost.updatedCampaign.treasuryGp,100);
 assert.equal(addGhost.updatedCampaign.vaultItems!.find(v=>v.id===ghostStone.id)?.sold,true);
 // Duplicate Ghost Touch on Handwraps is rejected.
 const ghostDup:CampaignVaultItem={...ghostStone,id:'v-ghost-dup',sold:false};
 const dupTry=executePropertyRuneTransfer({...addGhost.updatedCampaign,vaultItems:[ghostDup]},{mode:'vault_to_handwraps',vaultItemId:ghostDup.id,runeKey:'ghost-touch',targetPcId:invested.sheet.id,targetItemId:hwEntry.id});
 assert.equal(dupTry.ok,false);

 const equippedSheet=addGhost.updatedCampaign.roster[0];
 const encounter:CombatEncounterData={id:'hw-enc',title:'HW',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const combatant=initializeCombatants([equippedSheet],encounter,[]).find(c=>c.side==='pc')!;
 const projected=projectCombatReadState([combatant],new Map())[0];
 const projFist=projected.weapons.find(w=>w.id===fist.id)!;
 const projSword=projected.weapons.find(w=>w.id===longsword.id)!;
 assert.equal(projFist.potency,1);
 assert.equal(projFist.striking,1);
 assert.equal(projFist.attackBonus,fist.attackBonus+1);
 assert.equal(projFist.damageDice,fist.damageDice+1);
 assert.ok(projFist.propertyRunes.some(r=>r.name==='Ghost Touch'));
 const fistSource=strikeDamageSource(projected,projFist);
 assert.ok(fistSource);
 assert.equal(fistSource.magical,true);
 assert.equal(fistSource.ghostTouch,true);
 // Manufactured weapon is untouched by Handwraps.
 assert.equal(projSword.potency,0);
 assert.equal(projSword.attackBonus,longsword.attackBonus);
 assert.equal(projSword.propertyRunes.length,0);
 // Stowing Handwraps removes projection.
 const stowedHw=setInventoryItemCarryState(equippedSheet,hwEntry.id,'stowed');
 assert.ok(stowedHw.ok);
 const stowedCombatant=initializeCombatants([stowedHw.sheet],encounter,[]).find(c=>c.side==='pc')!;
 const stowedProj=projectCombatReadState([stowedCombatant],new Map())[0];
 assert.equal(stowedProj.weapons.find(w=>w.id===fist.id)?.attackBonus,fist.attackBonus);
}

// Ghost Touch property rune: vault_to_weapon & weapon_to_weapon, slot/potency/treasury checks.
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),primaryWeaponId:'longsword',secondaryWeaponId:'dagger',shieldId:'none'});
 const sword=pc.weapons.find(w=>w.name.toLowerCase()==='longsword')!;
 const dagger=pc.weapons.find(w=>w.name.toLowerCase()==='dagger')!;
 const plusSword={...sword,name:'+1 Longsword',potency:1 as const,attackBonus:sword.attackBonus+1,propertyRunes:[]};
 const plusDagger={...dagger,name:'+1 Dagger',potency:1 as const,attackBonus:dagger.attackBonus+1,propertyRunes:[]};
 const plainDagger={...dagger,potency:0 as const,propertyRunes:[]};
 const vaultWeapon:CampaignVaultItem={id:'v-ghost-blade',name:'+1 Ghost Touch Rapier',description:'Ghost Touch',gpValue:110,originSession:1,runeCarrier:'weapon',propertyRunes:['ghost-touch']};
 assert.deepEqual(detectVaultPropertyRunes(vaultWeapon).map(r=>[r.key,r.transferCostGp]),[['ghost-touch',7.5]]);
 const rosterPc={...pc,weapons:[plusSword,plainDagger]};
 const camp={...createCampaignState(),roster:[rosterPc],activePartyIds:[rosterPc.id],treasuryGp:20,vaultItems:[vaultWeapon]};
 // Potency 0 weapon cannot hold a property rune.
 assert.equal(executePropertyRuneTransfer(camp,{mode:'vault_to_weapon',vaultItemId:vaultWeapon.id,runeKey:'ghost-touch',targetPcId:rosterPc.id,targetWeaponId:plainDagger.id}).ok,false);
 // Insufficient treasury rejected.
 assert.equal(executePropertyRuneTransfer({...camp,treasuryGp:5},{mode:'vault_to_weapon',vaultItemId:vaultWeapon.id,runeKey:'ghost-touch',targetPcId:rosterPc.id,targetWeaponId:plusSword.id}).ok,false);
 // Valid vault_to_weapon transfer debits 7.5 gp and strips rune from vault weapon.
 const etched=executePropertyRuneTransfer(camp,{mode:'vault_to_weapon',vaultItemId:vaultWeapon.id,runeKey:'ghost-touch',targetPcId:rosterPc.id,targetWeaponId:plusSword.id});
 assert.ok(etched.ok&&etched.updatedCampaign,etched.error);
 assert.equal(etched.updatedCampaign.treasuryGp,12.5);
 assert.ok(etched.updatedCampaign.roster[0].weapons.find(w=>w.id===plusSword.id)?.propertyRunes.some(r=>r.name==='Ghost Touch'));
 assert.deepEqual(detectVaultPropertyRunes(etched.updatedCampaign.vaultItems![0]),[]);
 // Capacity full (1/1) rejects second property rune on +1 weapon; weapon_to_weapon moves it to +1 dagger.
 const upgradedRoster={...etched.updatedCampaign.roster[0],weapons:[etched.updatedCampaign.roster[0].weapons[0],plusDagger]};
 const moved=executePropertyRuneTransfer({...etched.updatedCampaign,roster:[upgradedRoster]},{mode:'weapon_to_weapon',sourcePcId:rosterPc.id,sourceWeaponId:plusSword.id,targetPcId:rosterPc.id,targetWeaponId:plusDagger.id,runeKey:'ghost-touch'});
 assert.ok(moved.ok&&moved.updatedCampaign,moved.error);
 assert.equal(moved.updatedCampaign.treasuryGp,5);
 assert.equal(moved.updatedCampaign.roster[0].weapons.find(w=>w.id===plusSword.id)?.propertyRunes.length,0);
 assert.ok(moved.updatedCampaign.roster[0].weapons.find(w=>w.id===plusDagger.id)?.propertyRunes.some(r=>r.name==='Ghost Touch'));
}

// Reinforcing Rune (Minor): vault_to_shield, shield_to_shield, clamped HP/BT/Hardness, damage preservation, specific-shield rejection, and Champion Blessed Shield compatibility.
{
 const minorStone:CampaignVaultItem={id:'v-reinf-minor',name:'Reinforcing Rune (Minor)',description:'Shield rune',gpValue:75,originSession:1,equipmentSourceId:'equipment:x9SNVpAAnXKJeoqp'};
 const detected=detectVaultReinforcingRune(minorStone);
 assert.ok(detected&&detected.tier==='minor'&&detected.transferCostGp===0);
 const fighter=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),name:'Steel Bearer',shieldId:'steel_shield'});
 const damagedSteel={...fighter,shield:{...fighter.shield!,currentHp:15}};
 const ranger=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),name:'Buckler Bearer',shieldId:'buckler'});
 const champ=buildCharacterSheetFromDraft({...createRecommendedDraft('Champion',4),name:'Blessed Bearer',shieldId:'steel_shield'});
 const camp={...createCampaignState(),roster:[damagedSteel,ranger,champ],activePartyIds:[damagedSteel.id,ranger.id,champ.id],treasuryGp:50,vaultItems:[minorStone]};
 const etched=executeShieldRuneTransfer(camp,{mode:'vault_to_shield',vaultItemId:minorStone.id,targetPcId:damagedSteel.id});
 assert.ok(etched.ok&&etched.updatedCampaign,etched.error);
 const steelAfter=etched.updatedCampaign.roster[0].shield!;
 assert.equal(steelAfter.reinforcingRuneTier,'minor');
 assert.equal(steelAfter.hardness,8);
 assert.equal(steelAfter.maxHp,64);
 assert.equal(steelAfter.brokenThreshold,32);
 // Preserves existing 5 points of damage (20-15=5 -> 64-5=59), no free healing.
 assert.equal(steelAfter.currentHp,59);
 assert.equal(etched.updatedCampaign.vaultItems![0].sold,true);
 // Moving from Steel Shield to Buckler (base 3/6 -> Minor clamped 6/50/25) debits 7.5 gp (10% of 75 gp).
 const moved=executeShieldRuneTransfer(etched.updatedCampaign,{mode:'shield_to_shield',sourcePcId:damagedSteel.id,targetPcId:ranger.id});
 assert.ok(moved.ok&&moved.updatedCampaign,moved.error);
 assert.equal(moved.updatedCampaign.treasuryGp,42.5);
 assert.equal(moved.updatedCampaign.roster[0].shield?.reinforcingRuneTier,undefined);
 assert.equal(moved.updatedCampaign.roster[0].shield?.maxHp,20);
 assert.equal(moved.updatedCampaign.roster[0].shield?.currentHp,15);
 const bucklerAfter=moved.updatedCampaign.roster[1].shield!;
 assert.equal(bucklerAfter.reinforcingRuneTier,'minor');
 assert.equal(bucklerAfter.hardness,6);
 assert.equal(bucklerAfter.maxHp,50);
 assert.equal(bucklerAfter.brokenThreshold,25);
 // Specific magic shields (Sturdy Shield, Glamorous Buckler) are rejected.
 const sturdyOwner={...fighter,id:'sturdy-pc',shield:{name:'Sturdy Shield (Minor)',acBonus:2,hardness:8,maxHp:64,currentHp:64,brokenThreshold:32}};
 const stone2:CampaignVaultItem={...minorStone,id:'v-reinf-2',sold:false};
 assert.equal(executeShieldRuneTransfer({...camp,roster:[sturdyOwner],vaultItems:[stone2]},{mode:'vault_to_shield',vaultItemId:stone2.id,targetPcId:sturdyOwner.id}).ok,false);
 // Champion Blessed Shield stacks +1 Hardness when reinforcing tier equals Blessed Shield tier.
 const champEtched=executeShieldRuneTransfer({...camp,vaultItems:[stone2]},{mode:'vault_to_shield',vaultItemId:stone2.id,targetPcId:champ.id});
 assert.ok(champEtched.ok&&champEtched.updatedCampaign,champEtched.error);
 const champShield=champEtched.updatedCampaign.roster[2].shield!;
 assert.equal(champShield.reinforcingRuneTier,'minor');
 assert.equal(champShield.hardness,9);
 assert.equal(champShield.maxHp,64);
}
console.log('Handwraps of Mighty Blows, Ghost Touch property transfers, and Reinforcing Rune shield transfers verified.');

// Additional weapon property rune transfers: usage gates (Returning thrown-only, Wounding melee P/S),
// in-place family upgrades (Fearsome -> Greater Fearsome), and Astral on Handwraps.
import {
  detectVaultArmorPropertyRunes,
  executeArmorPropertyRuneTransfer,
} from '../src/lib/runeTransfer';
import {wornArmorPropertyRunes} from '../src/lib/inventoryArmor';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {sessionSkillModifiers} from '../src/lib/campaigns/challengeChecks';
import {projectPacketDefenses} from '../src/lib/packetDefenseProjection';
import {persistentRecoveryDC,quenchingAutomaticAssistedRecovery} from '../src/lib/rules/integration/persistentDamage';
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',8),primaryWeaponId:'longsword',secondaryWeaponId:'dagger',shieldId:'none'});
 const sword=base.weapons.find(w=>w.name.toLowerCase()==='longsword')!;
 const dagger=base.weapons.find(w=>w.name.toLowerCase()==='dagger')!;
 const plusSword={...sword,name:'+1 Longsword',potency:1 as const,attackBonus:sword.attackBonus+1,propertyRunes:[]};
 const plusDagger={...dagger,name:'+1 Dagger',potency:1 as const,attackBonus:dagger.attackBonus+1,propertyRunes:[]};
 const plusBow={...dagger,id:'wpn-shortbow',name:'+1 Shortbow',isRanged:true,weaponCategory:'martial' as const,damageType:'piercing' as const,traits:['Deadly d10'],potency:1 as const,propertyRunes:[]};
 const plusMace={...sword,id:'wpn-mace',name:'+1 Mace',damageType:'bludgeoning' as const,traits:['Shove'],potency:1 as const,propertyRunes:[]};
 const pc={...base,weapons:[plusSword,plusDagger,plusBow,plusMace]};

 const returningStone:CampaignVaultItem={id:'v-ret',name:'Returning Rune',description:'Returning',gpValue:55,originSession:1,equipmentSourceId:'equipment:qlunQzfnzPQpMG6U'};
 const woundingStone:CampaignVaultItem={id:'v-wnd',name:'Wounding Rune',description:'Wounding',gpValue:340,originSession:1,equipmentSourceId:'equipment:fo6Yhq5mbQXsnZs0'};
 const fearsomeStone:CampaignVaultItem={id:'v-fr',name:'Fearsome Rune',description:'Fearsome',gpValue:160,originSession:1,equipmentSourceId:'equipment:P6v2AtJw7AUwaDzf'};
 const greaterFearsomeStone:CampaignVaultItem={id:'v-frg',name:'Fearsome (Greater) Rune',description:'Greater Fearsome',gpValue:2000,originSession:1,equipmentSourceId:'equipment:uz3JCjRvkE44jxMd'};
 const camp={...createCampaignState(),roster:[pc],activePartyIds:[pc.id],treasuryGp:500,vaultItems:[returningStone,woundingStone,fearsomeStone,greaterFearsomeStone]};

 // Returning requires a thrown weapon.
 assert.equal(executePropertyRuneTransfer(camp,{mode:'vault_to_weapon',vaultItemId:returningStone.id,runeKey:'returning',targetPcId:pc.id,targetWeaponId:plusSword.id}).ok,false);
 const retOk=executePropertyRuneTransfer(camp,{mode:'vault_to_weapon',vaultItemId:returningStone.id,runeKey:'returning',targetPcId:pc.id,targetWeaponId:plusDagger.id});
 assert.ok(retOk.ok&&retOk.updatedCampaign,retOk.error);
 assert.ok(retOk.updatedCampaign.roster[0].weapons.find(w=>w.id===plusDagger.id)?.propertyRunes.some(r=>r.name==='Returning'));

 // Wounding requires a melee piercing or slashing weapon.
 assert.equal(executePropertyRuneTransfer(retOk.updatedCampaign,{mode:'vault_to_weapon',vaultItemId:woundingStone.id,runeKey:'wounding',targetPcId:pc.id,targetWeaponId:plusBow.id}).ok,false);
 assert.equal(executePropertyRuneTransfer(retOk.updatedCampaign,{mode:'vault_to_weapon',vaultItemId:woundingStone.id,runeKey:'wounding',targetPcId:pc.id,targetWeaponId:plusMace.id}).ok,false);
 const wndOk=executePropertyRuneTransfer(retOk.updatedCampaign,{mode:'vault_to_weapon',vaultItemId:woundingStone.id,runeKey:'wounding',targetPcId:pc.id,targetWeaponId:plusSword.id});
 assert.ok(wndOk.ok&&wndOk.updatedCampaign,wndOk.error);

 // Fearsome -> Greater Fearsome upgrades in-place on a +1 mace without needing a 2nd slot.
 const frOk=executePropertyRuneTransfer(wndOk.updatedCampaign,{mode:'vault_to_weapon',vaultItemId:fearsomeStone.id,runeKey:'fearsome',targetPcId:pc.id,targetWeaponId:plusMace.id});
 assert.ok(frOk.ok&&frOk.updatedCampaign,frOk.error);
 const frUp=executePropertyRuneTransfer(frOk.updatedCampaign,{mode:'vault_to_weapon',vaultItemId:greaterFearsomeStone.id,runeKey:'fearsome-greater',targetPcId:pc.id,targetWeaponId:plusMace.id});
 assert.ok(frUp.ok&&frUp.updatedCampaign,frUp.error);
 const maceRunes=frUp.updatedCampaign.roster[0].weapons.find(w=>w.id===plusMace.id)!.propertyRunes;
 assert.equal(maceRunes.length,1);
 assert.equal(maceRunes[0].name,'Fearsome (Greater)');

 // Astral on invested Handwraps projects ghostTouch + 1d6 spirit onto unarmed Strikes.
 const hwSource=lookupEquipment(HANDWRAPS_SOURCE_ID)!;
 const monk=buildCharacterSheetFromDraft({...createRecommendedDraft('Monk',8),name:'Astral Monk'});
 const addedHw=addInventoryItem(monk,{name:hwSource.n,equipmentSourceId:HANDWRAPS_SOURCE_ID,carryState:'worn'});
 assert.ok(addedHw.ok);
 const hwId=ensureCharacterInventory(addedHw.sheet).find(i=>i.equipmentSourceId===HANDWRAPS_SOURCE_ID)!.id;
 const invMonk=setInventoryItemInvested(addedHw.sheet,hwId,true);
 assert.ok(invMonk.ok);
 const astralStone:CampaignVaultItem={id:'v-astral',name:'Astral Rune',description:'Astral',gpValue:450,originSession:1,equipmentSourceId:'equipment:6llILJtsTPgtYXgx'};
 const monkCamp={...createCampaignState(),roster:[invMonk.sheet],activePartyIds:[invMonk.sheet.id],treasuryGp:100,vaultItems:[astralStone]};
 const etchedAstral=executePropertyRuneTransfer(monkCamp,{mode:'vault_to_handwraps',vaultItemId:astralStone.id,runeKey:'astral',targetPcId:invMonk.sheet.id,targetItemId:hwId});
 assert.ok(etchedAstral.ok&&etchedAstral.updatedCampaign,etchedAstral.error);
 const enc:CombatEncounterData={id:'astral-enc',title:'A',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const mc=initializeCombatants([etchedAstral.updatedCampaign.roster[0]],enc,[]).find(c=>c.side==='pc')!;
 const proj=projectCombatReadState([mc],new Map())[0];
 const fist=proj.weapons.find(w=>w.weaponCategory==='unarmed')!;
 assert.ok(fist.propertyRunes.some(r=>r.name==='Astral'&&r.damageFormula==='1d6'&&r.damageType==='spirit'));
 assert.equal(strikeDamageSource(proj,fist)?.ghostTouch,true);
}

// Armor property runes: Shadow (Stealth + initiative, nonmetal light/medium gate),
// Slick (Acrobatics Escape/Squeeze), Quenching (persistent acid/fire recovery DC & True auto),
// and Energy-Resistant (parameterized element, distinct elements allowed, in-place upgrade, defense projection).
{
 const rogueBase=buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',8),name:'Shadow Rogue',armorId:'leather'});
 const rogue=bindTransferredArmorRunes(rogueBase,{...rogueBase,armorPotency:2,ac:rogueBase.ac+2});
 const fighterBase=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',8),name:'Plate Fighter',armorId:'full_plate'});
 const fighter=bindTransferredArmorRunes(fighterBase,{...fighterBase,armorPotency:2,ac:fighterBase.ac+2});

 const shadowStone:CampaignVaultItem={id:'v-shadow',name:'Shadow Rune',description:'Shadow',gpValue:55,originSession:1,equipmentSourceId:'equipment:kEy7Uc1VisizGgtf'};
 const greaterShadowStone:CampaignVaultItem={id:'v-shadow-g',name:'Shadow (Greater) Rune',description:'Greater Shadow',gpValue:650,originSession:1,equipmentSourceId:'equipment:bSm0Hki8N2L50OZw'};
 const slickStone:CampaignVaultItem={id:'v-slick',name:'Slick Rune',description:'Slick',gpValue:45,originSession:1,equipmentSourceId:'equipment:uQOaRpfkUFVYD0Gx'};
 const quenchTrueStone:CampaignVaultItem={id:'v-qtrue',name:'Quenching (True) Rune',description:'True Quenching',gpValue:22000,originSession:1,equipmentSourceId:'equipment:hGZNrPMdxsabNFLx'};
 const fireResStone:CampaignVaultItem={id:'v-er-fire',name:'Energy-Resistant (Fire) Rune',description:'Fire resist',gpValue:420,originSession:1,equipmentSourceId:'equipment:Lw3B9DpnyrpXD9Di',energyResistantElement:'fire'};
 const greaterFireResStone:CampaignVaultItem={id:'v-erg-fire',name:'Energy-Resistant (Greater Fire) Rune',description:'Greater fire resist',gpValue:1650,originSession:1,equipmentSourceId:'equipment:9CAWAKkZE7dr4FlJ',energyResistantElement:'fire'};
 const coldResStone:CampaignVaultItem={id:'v-er-cold',name:'Energy-Resistant (Cold) Rune',description:'Cold resist',gpValue:420,originSession:1,equipmentSourceId:'equipment:Lw3B9DpnyrpXD9Di',energyResistantElement:'cold'};
 const bareResStone:CampaignVaultItem={id:'v-er-bare',name:'Energy-Resistant Rune',description:'No element chosen',gpValue:420,originSession:1,equipmentSourceId:'equipment:Lw3B9DpnyrpXD9Di'};

 assert.deepEqual(detectVaultArmorPropertyRunes(shadowStone).map(r=>[r.token,r.transferCostGp]),[['shadow',0]]);
 assert.deepEqual(detectVaultArmorPropertyRunes(fireResStone).map(r=>[r.token,r.transferCostGp]),[['energy-resistant:fire',0]]);

 let camp:CampaignState={
  ...createCampaignState(),
  roster:[rogue,fighter],
  activePartyIds:[rogue.id,fighter.id],
  treasuryGp:1000,
  vaultItems:[shadowStone,greaterShadowStone,slickStone,quenchTrueStone,fireResStone,greaterFireResStone,coldResStone,bareResStone],
 };

 // Shadow rejected on heavy/metal Full Plate, accepted on Leather Armor.
 assert.equal(executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:shadowStone.id,runeKey:'shadow',targetPcId:fighter.id}).ok,false);
 const rShadow=executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:shadowStone.id,runeKey:'shadow',targetPcId:rogue.id});
 assert.ok(rShadow.ok&&rShadow.updatedCampaign,rShadow.error);
 camp=rShadow.updatedCampaign;
 // Upgrade Shadow -> Shadow (Greater) in place (still 1 slot used on +2 armor).
 const rShadowUp=executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:greaterShadowStone.id,runeKey:'shadow-greater',targetPcId:rogue.id});
 assert.ok(rShadowUp.ok&&rShadowUp.updatedCampaign,rShadowUp.error);
 camp=rShadowUp.updatedCampaign;
 // Add Slick to slot 2 of rogue's +2 Leather Armor.
 const rSlick=executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:slickStone.id,runeKey:'slick',targetPcId:rogue.id});
 assert.ok(rSlick.ok&&rSlick.updatedCampaign,rSlick.error);
 camp=rSlick.updatedCampaign;
 assert.deepEqual(wornArmorPropertyRunes(camp.roster[0]),['shadow-greater','slick']);

 // Energy-Resistant without element rejected; Fire + Cold allowed on Fighter's +2 Full Plate; Fire upgrades in-place to Greater Fire.
 assert.equal(executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:bareResStone.id,runeKey:'energy-resistant',targetPcId:fighter.id}).ok,false);
 const fFire=executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:fireResStone.id,runeKey:'energy-resistant',element:'fire',targetPcId:fighter.id});
 assert.ok(fFire.ok&&fFire.updatedCampaign,fFire.error);
 camp=fFire.updatedCampaign;
 const fCold=executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:coldResStone.id,runeKey:'energy-resistant',element:'cold',targetPcId:fighter.id});
 assert.ok(fCold.ok&&fCold.updatedCampaign,fCold.error);
 camp=fCold.updatedCampaign;
 // Capacity full (2/2), yet upgrading existing Fire -> Greater Fire succeeds in-place.
 const fFireUp=executeArmorPropertyRuneTransfer(camp,{mode:'vault_to_armor',vaultItemId:greaterFireResStone.id,runeKey:'energy-resistant-greater',element:'fire',targetPcId:fighter.id});
 assert.ok(fFireUp.ok&&fFireUp.updatedCampaign,fFireUp.error);
 camp=fFireUp.updatedCampaign;
 assert.deepEqual(wornArmorPropertyRunes(camp.roster[1]),['energy-resistant-greater:fire','energy-resistant:cold']);

 // Verify Shadow (+2 Stealth) and Slick (+1 Acrobatics Escape/Squeeze only) in exploration & combat.
 const rogueRuned=camp.roster[0];
 const fighterRuned=camp.roster[1];
 assert.ok(sessionSkillModifiers(rogueRuned,'stealth').some(m=>m.type==='item'&&m.value===2));
 assert.ok(sessionSkillModifiers(rogueRuned,'acrobatics','escape').some(m=>m.type==='item'&&m.value===1));
 assert.ok(sessionSkillModifiers(rogueRuned,'acrobatics','squeeze').some(m=>m.type==='item'&&m.value===1));
 assert.equal(sessionSkillModifiers(rogueRuned,'acrobatics','balance').some(m=>m.source==='equipment:uQOaRpfkUFVYD0Gx'),false);

 // Convincing (+2 Diplomacy to Make an Impression and Request only), also under the names negotiations use.
 const convincing:CampaignVaultItem={id:'v-convincing',name:'Convincing (Greater) Rune',description:'Convincing',gpValue:450,originSession:1,equipmentSourceId:'equipment:QyR2zHM3tChs6I6M'};
 const rConvincing=executeArmorPropertyRuneTransfer({...camp,roster:[rogue],vaultItems:[convincing]},{mode:'vault_to_armor',vaultItemId:convincing.id,runeKey:'convincing-greater',targetPcId:rogue.id});
 assert.ok(rConvincing.ok&&rConvincing.updatedCampaign,rConvincing.error);
 const charming=rConvincing.updatedCampaign.roster[0],diplomacy=(use?:string)=>sessionSkillModifiers(charming,'diplomacy',use).filter(m=>m.type==='item').map(m=>m.value);
 assert.deepEqual(['make-an-impression','make-impression','make-impression-noble','request','gather-information',undefined].map(diplomacy),[[2],[2],[2],[2],[],[]]);

 const enc:CombatEncounterData={id:'armor-rune-enc',title:'AR',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1},{x:2,y:1}],enemies:[]};
 const combatPcs=initializeCombatants([rogueRuned,fighterRuned],enc,[]).filter(c=>c.side==='pc');
 const rc=combatPcs.find(c=>c.name===rogueRuned.name)!;
 const fc=combatPcs.find(c=>c.name===fighterRuned.name)!;
 const rcPlain=initializeCombatants([rogue],enc,[]).find(c=>c.side==='pc')!;
 assert.equal(resolveCombatSkillCheck(rc,'stealth').total,resolveCombatSkillCheck(rcPlain,'stealth').total+2);
 assert.equal(resolveCombatSkillCheck(rc,'acrobatics',[],undefined,'escape').total,resolveCombatSkillCheck(rcPlain,'acrobatics',[],undefined,'escape').total+1);
 assert.equal(resolveCombatSkillCheck(rc,'acrobatics',[],undefined,'balance').total,resolveCombatSkillCheck(rcPlain,'acrobatics',[],undefined,'balance').total);

 // Verify Energy-Resistant defense projection (fire 10, cold 5).
 const fighterDefenses=projectPacketDefenses(fc);
 assert.equal(fighterDefenses.resistances.find(r=>r.type==='fire')?.value,10);
 assert.equal(fighterDefenses.resistances.find(r=>r.type==='cold')?.value,5);

 // Verify Quenching (True) reduces persistent fire/acid recovery DC to 5 and grants automatic assisted recovery.
 const fighter3=bindTransferredArmorRunes(fighterRuned,{...fighterRuned,armorPotency:3,ac:fighterRuned.ac+1});
 const qCamp={...camp,roster:[rogueRuned,fighter3]};
 const fQuench=executeArmorPropertyRuneTransfer(qCamp,{mode:'vault_to_armor',vaultItemId:quenchTrueStone.id,runeKey:'quenching-true',targetPcId:fighter3.id});
 assert.ok(fQuench.ok&&fQuench.updatedCampaign,fQuench.error);
 const fcQuench=initializeCombatants([fQuench.updatedCampaign.roster[1]],enc,[]).find(c=>c.side==='pc')!;
 assert.equal(persistentRecoveryDC(fcQuench,'fire',false),5);
 assert.equal(persistentRecoveryDC(fcQuench,'acid',false),5);
 assert.equal(persistentRecoveryDC(fcQuench,'bleed',false),15);
 assert.equal(quenchingAutomaticAssistedRecovery(fcQuench,'fire'),true);
 assert.equal(quenchingAutomaticAssistedRecovery(fcQuench,'bleed'),false);

 // Verify armor_to_armor transfer moves Slick from Rogue to Fighter (+3 armor with 2 runes) and debits 4.5 gp.
 const movedSlick=executeArmorPropertyRuneTransfer(qCamp,{mode:'armor_to_armor',sourcePcId:rogueRuned.id,targetPcId:fighter3.id,runeToken:'slick'});
 assert.ok(movedSlick.ok&&movedSlick.updatedCampaign,movedSlick.error);
 assert.ok(qCamp.treasuryGp!==undefined);
 assert.equal(movedSlick.updatedCampaign.treasuryGp,qCamp.treasuryGp-4.5);
 assert.deepEqual(wornArmorPropertyRunes(movedSlick.updatedCampaign.roster[0]),['shadow-greater']);
 assert.deepEqual(wornArmorPropertyRunes(movedSlick.updatedCampaign.roster[1]),['energy-resistant-greater:fire','energy-resistant:cold','slick']);

 // Stowing enchanted armor removes wornArmorPropertyRunes.
 const rogueCarrier=verifiedWornRuneCarrier(rogueRuned)!;
 const stowedRogue=setInventoryItemCarryState(rogueRuned,rogueCarrier.id,'stowed');
 assert.ok(stowedRogue.ok);
 assert.deepEqual(wornArmorPropertyRunes(stowedRogue.sheet),[]);
}
console.log('Expanded weapon and armor property rune transfers, skill bonuses, defenses, and quenching verified.');


