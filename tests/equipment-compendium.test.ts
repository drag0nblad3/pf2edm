import type {CharacterSheet} from '../src/types/pf2e';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import assert from 'node:assert/strict';
import {searchEquipment,lookupEquipmentByName,lookupEquipment,lookupEquipmentSourceMechanics,offeredEquipmentNamed} from '../src/lib/equipmentCompendium';
import {ADVENTURERS_KIT} from '../src/data/campaigns/adventurersKit';
import {equipmentExclusion,removedRule,replacedByOrc} from '../scripts/equipment-admission.mjs';
import {isDniCompendiumEquipment} from '../src/lib/compendium/contentDni';
import {memoizeText} from '../src/lib/textKeys';
const sword=lookupEquipmentByName('Longsword')!;
assert.equal(sword.priceGp,1);assert.equal(sword.type,'weapon');assert.equal(sword.l,0);assert.equal(lookupEquipment(sword.id)?.n,'Longsword');
assert.equal(lookupEquipmentByName('Steel Shield')?.stats.hardness,5);
assert.equal(lookupEquipmentByName('Healing Potion (Minor)')?.priceGp,4);
assert.ok(searchEquipment({type:'consumable',maxLevel:3}).length>20);
assert.ok(searchEquipment({query:'magical'}).length>100);
assert.ok(searchEquipment().length>3500);
assert.ok(searchEquipment({includeDni:true}).length>4000);
// The exact-name index must agree with a plain scan, exclusions included.
{
 const key=(s:string)=>s.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g,' ');
 const scan=new Map<string,string[]>();
 for(const e of searchEquipment()){assert.ok(!isDniCompendiumEquipment(e),e.n);scan.set(key(e.n),[...(scan.get(key(e.n))??[]),e.id]);}
 for(const e of searchEquipment({includeDni:true}))for(const label of [e.n,'  '+e.n.toUpperCase().replace(/'/g,'’')+' '])
  assert.deepEqual(offeredEquipmentNamed(label).map(x=>x.id),scan.get(key(e.n))??[],label);
 // Callers may reorder a result without corrupting the shared catalog.
 const first=searchEquipment().map(e=>e.id);searchEquipment().reverse();
 assert.deepEqual(searchEquipment().map(e=>e.id),first);
 let calls=0;const upper=memoizeText(s=>{calls++;return s.toUpperCase();});
 assert.deepEqual([upper('a'),upper('a'),upper('b')],['A','A','B']);assert.equal(calls,2);
}
for(const name of ['Serpent Oil (Lesser)','Beetle Gel','Oil of Dynamism','Oil of Ownership (Lesser)','Oil of Corpse Restoration','Obfuscation Oil'])assert.equal(offeredEquipmentNamed(name).length,0,name);
// OGL items are offered unless an ORC item took over or a removed rule is needed.
{
 const orc=new Set(searchEquipment({includeDni:true}).filter(e=>e.license==='ORC').map(e=>e.id));
 for(const name of ['Ghost Oil','Repeating Crossbow','Potion of Fire Resistance (Moderate)'])assert.equal(lookupEquipmentByName(name)?.license,'OGL',name);
 for(const [old,now] of replacedByOrc){assert.equal(lookupEquipment('equipment:'+old),undefined,old);assert.ok(orc.has('equipment:'+now),now);}
 for(const id of removedRule.keys())assert.equal(lookupEquipment('equipment:'+id),undefined,id);
 assert.equal(equipmentExclusion('anything',undefined),'license');
 // Every record keeps the mechanics its archive entry has.
 assert.ok(searchEquipment({includeDni:true}).every(e=>e.id.startsWith('equipment:')===false||e.id===ADVENTURERS_KIT.id||lookupEquipmentSourceMechanics(e.id)),'a facts shard is not loaded');
 // Base gear: OGL additions never displace an ORC choice.
 assert.ok(WEAPON_CATALOG.some(w=>w.name==='Throwing Knife')&&ARMOR_CATALOG.some(a=>a.name==='Armored Cloak'));
 for(const row of [...WEAPON_CATALOG,...ARMOR_CATALOG,...SHIELD_CATALOG]){const e=row.sourceId?lookupEquipment(row.sourceId):undefined;
  if(e?.license==='OGL')assert.ok(!searchEquipment({type:e.type,maxLevel:0,commonOnly:true}).some(o=>o.license==='ORC'&&o.baseItem===e.baseItem&&!o.t.includes('magical')&&o.n===e.n),e.n);}
}
console.log('Equipment catalog tests passed');

import { detectVaultFundamentalRunes, executeFundamentalRuneTransfer, weaponCanHoldFundamentalRunes } from '../src/lib/runeTransfer';
import type { CampaignState, CampaignVaultItem, WeaponAttack } from '../src/types/pf2e';
const vault = (extra: Partial<CampaignVaultItem> = {}): CampaignVaultItem => ({
 id:'vault-test', name:'Unrelated display label', description:'No rune names here', gpValue:100,
 originSession:1, ...extra,
});
const physical = (extra: Partial<WeaponAttack> = {}): WeaponAttack => ({
 id:'weapon-test', name:'Unknown custom weapon', group:'sword', weaponCategory:'advanced',
 attackBonus:5, potency:0, striking:0, damageDice:1, damageDie:6, damageBonus:2,
 damageType:'slashing', propertyRunes:[], isRanged:false, reachFt:5, reload:0, traits:[],
 ...extra,
});
const source = vault({equipmentSourceId:'equipment:DKWuJb2rSgiotOG7'});
assert.deepEqual(detectVaultFundamentalRunes(source).map(r=>[r.kind,r.tier,r.transferCostGp]),[['weapon_potency',1,0]]);
assert.deepEqual(detectVaultFundamentalRunes(vault({name:'+1 Sword',description:'Striking rune'})),[]);
assert.deepEqual(detectVaultFundamentalRunes(vault({equipmentSourceId:'equipment:6KdYdFovFBivwI8M'})),[]);
assert.deepEqual(detectVaultFundamentalRunes(vault({equipmentSourceId:'equipment:ts5z3xR9j48Cic5H'})).map(r=>r.kind),['weapon_potency']);
assert.deepEqual(detectVaultFundamentalRunes(vault({equipmentSourceId:'equipment:ts5z3xR9j48Cic5H',fundamentalRunes:{}})),[]);
assert.deepEqual(detectVaultFundamentalRunes(vault({runeCarrier:'weapon',fundamentalRunes:{weapon_potency:1,weapon_striking:2,armor_resilient:1}})).map(r=>r.kind),['weapon_potency','weapon_striking']);
assert.ok(weaponCanHoldFundamentalRunes(physical({name:'Fist (custom manufactured weapon)'})));
assert.ok(weaponCanHoldFundamentalRunes(physical({isRanged:true,traits:['Reload 1']})));
assert.ok(!weaponCanHoldFundamentalRunes(physical({name:'Longsword',traits:['Unarmed']})));
assert.ok(!weaponCanHoldFundamentalRunes(physical({weaponCategory:'unarmed'})));
assert.ok(!weaponCanHoldFundamentalRunes(physical({traits:['Bomb']})));
const state = {treasuryGp:100,completedSessions:[],vaultItems:[source],roster:[{id:'pc',name:'PC',weapons:[physical()]}]} as unknown as CampaignState;
const request = {mode:'vault_to_weapon',vaultItemId:source.id,runeKind:'weapon_potency',targetPcId:'pc',targetWeaponId:'weapon-test'} as const;
const result=executeFundamentalRuneTransfer(state,request);
assert.ok(result.ok);
assert.equal(result.updatedCampaign?.roster[0].weapons[0].potency,1);
assert.equal(result.updatedCampaign?.roster[0].weapons[0].attackBonus,6);
assert.equal(result.updatedCampaign?.treasuryGp,100);
assert.deepEqual(detectVaultFundamentalRunes(result.updatedCampaign!.vaultItems![0]),[]);
assert.ok(!executeFundamentalRuneTransfer(result.updatedCampaign!,request).ok);
const invalid = {...state,roster:[{...state.roster[0],weapons:[physical({traits:['Unarmed']})]}]};
assert.ok(!executeFundamentalRuneTransfer(invalid,request).ok);
assert.equal(invalid.vaultItems?.[0].sold,undefined);
const gear = vault({runeCarrier:'weapon',fundamentalRunes:{weapon_potency:1,weapon_striking:1}});
const gearState = {...state,vaultItems:[gear]};
const gearResult=executeFundamentalRuneTransfer(gearState,request);
assert.ok(gearResult.ok);
assert.deepEqual(detectVaultFundamentalRunes(gearResult.updatedCampaign!.vaultItems![0]).map(r=>r.kind),['weapon_striking']);
assert.equal(gearResult.updatedCampaign?.treasuryGp,96.5);
console.log('Structured rune transfer tests passed');

import { resolveEquipmentReference, equipmentWeaponTraits, equipmentWeaponRange, equipmentWeaponReload, equipmentMerchantType, equipmentUnitPrice } from '../src/lib/equipmentCompendium';
import { estimatePathbuilderGearValueGp } from '../src/lib/rules/progression/gearEconomics';
import { extractConsumables, importedWeaponSource, inferReload, isWeaponRanged, inferWeaponTraits } from '../src/lib/pathbuilder/support';

const spear=lookupEquipmentByName('Spear')!;
assert.ok(spear);
assert.equal(importedWeaponSource({equipmentSourceId:spear.id,name:'Renamed spear'})?.id,spear.id);
assert.equal(resolveEquipmentReference('missing-id',['Spear'],'weapon'),undefined);
assert.ok(!equipmentWeaponTraits(spear).includes('reach'));
assert.ok(equipmentWeaponTraits(spear).includes('thrown 20'));
assert.equal(inferWeaponTraits('Unidentified fake spear').length,0);
assert.deepEqual(inferWeaponTraits('Spear',[]),[]);
const greatpick=lookupEquipmentByName('Greatpick')!;
assert.ok(equipmentWeaponTraits(greatpick).includes('fatal d12'));
const blowgun=lookupEquipmentByName('Blowgun')!;
assert.equal(equipmentWeaponRange(blowgun),20);
assert.equal(equipmentWeaponReload(blowgun),1);
assert.equal(inferReload('Renamed weapon',{equipmentSourceId:blowgun.id}),1);
assert.equal(isWeaponRanged('Renamed weapon',{equipmentSourceId:blowgun.id}),true);
assert.equal(isWeaponRanged('Unknown bow-shaped item',{}),false);
assert.equal(isWeaponRanged('Blowgun',{isRanged:false}),false);
assert.equal(equipmentMerchantType(lookupEquipmentByName('Weapon Potency (+1)')!),'rune');
assert.equal(equipmentMerchantType({...spear,n:'Rune of Something'}),'weapon');
const potion=lookupEquipmentByName('Healing Potion (Minor)')!;
const elixir=lookupEquipmentByName('Elixir of Life (Minor)')!;
assert.equal(extractConsumables([{equipmentSourceId:elixir.id,name:'Renamed drink',quantity:2}])[0].healFormula,'1d6');
assert.equal(extractConsumables([[potion.n,2]])[0].quantity,2);
const aliasedDose=extractConsumables([['Minor Healing Potion',2]])[0];
assert.equal(aliasedDose.equipmentSourceId,potion.id);
assert.equal(aliasedDose.healFormula,'1d8');
assert.equal(aliasedDose.quantity,2);
assert.equal(extractConsumables([['Minor Elixir of Life',1]])[0].equipmentSourceId,elixir.id);
assert.equal(extractConsumables([{equipmentSourceId:'missing-source',name:'Minor Healing Potion'}]).length,0);
assert.equal(extractConsumables([{equipmentSourceId:potion.id,quantity:2}])[0].name,potion.n);
assert.equal(extractConsumables([['Major Fake Healing Potion',1]]).length,0);
assert.equal(extractConsumables([['Fake potion of healing',1]]).length,0);
const valuation=estimatePathbuilderGearValueGp({equipment:[[potion.n,2],['Fake Major Ring',1]],weapons:[{name:'Longsword',pot:0}]});
assert.equal(valuation.totalGp,2*equipmentUnitPrice(potion)!+equipmentUnitPrice(sword)!);
assert.deepEqual(valuation.unresolvedItems,['Fake Major Ring']);
console.log('Derived equipment metadata regressions passed');

import {createStarterRoster} from '../src/data/characterBuilder/iconics/roster/starter';
import {linkAuthoredWeapon,linkAuthoredShield,linkAuthoredConsumable} from '../src/lib/compendium/authoredEquipmentIdentity';
const roster=createStarterRoster();
const val=roster.find(pc=>pc.name.toLowerCase().includes('valeros'))!,kyra=roster.find(pc=>pc.name.toLowerCase().includes('kyra'))!,ez=roster.find(pc=>pc.name.toLowerCase().includes('ezren'))!,mer=roster.find(pc=>pc.name.toLowerCase().includes('merisiel'))!;
assert.equal(val.weapons[0].equipmentSourceId,'equipment:LJdbVTOZog39EEbi');
assert.equal(val.weapons[0].potency,1);
assert.equal(val.weapons[0].attackBonus,11);
assert.equal(val.weapons[1].equipmentSourceId,'equipment:hIgqLgH3YcLZBeoT');
assert.equal(kyra.weapons[0].equipmentSourceId,'equipment:grmaV4GdoGD7sKbn');
assert.equal(mer.weapons[0].equipmentSourceId,'equipment:tH5GirEy7YB3ZgCk');
assert.equal(ez.weapons[0].equipmentSourceId,undefined);
assert.equal(val.shield?.equipmentSourceId,'equipment:Yr9yCuJiAlFh3QEB');
assert.equal(val.consumables.find(x=>x.name==='Minor Healing Potion')?.equipmentSourceId,'equipment:2RuepCemJhrpKKao');
const baseBow={...val.weapons[1],equipmentSourceId:undefined};
assert.equal(linkAuthoredWeapon({...baseBow,damageDie:8}).equipmentSourceId,undefined);
assert.equal(linkAuthoredWeapon({...baseBow,traits:[]}).equipmentSourceId,undefined);
assert.equal(linkAuthoredWeapon({...baseBow,name:'Custom Bow'}).equipmentSourceId,undefined);
assert.equal(linkAuthoredShield({...val.shield!,equipmentSourceId:undefined,hardness:8}).equipmentSourceId,undefined);
const basePotion={...val.consumables.find(x=>x.name==='Minor Healing Potion')!,equipmentSourceId:undefined};
assert.equal(linkAuthoredConsumable({...basePotion,healFormula:'1d10'}).equipmentSourceId,undefined);
console.log('Authored equipment links preserve native stats, explicit rune provenance, exact structured facts and unresolved aliases');

import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {linkAuthoredEquipment,linkNewAuthoredEquipment} from '../src/lib/compendium/authoredEquipmentIdentity';
const levelOneRoster=createStarterRoster(1);
const starter=levelOneRoster.find(pc=>pc.id==='iconic-valeros')!;
assert.ok(starter);
const backpack=resolveEquipmentReference(undefined,['Backpack'])!;
assert.ok(backpack);
assert.equal(starter.equipmentSourceIds?.Backpack,backpack.id);
const pack=ensureCharacterInventory(starter).find(i=>i.name==='Backpack')!;
assert.equal(pack.equipmentSourceId,backpack.id);
assert.equal(pack.priceGp,equipmentUnitPrice(backpack));
// New iconic presets are ordinary builder sheets. Exercise the explicit trusted acquisition boundary,
// and independently prove the legacy wrapper does not rebind arbitrary builder saves.
const unlinked={...starter,equipment:['Backpack','Wayfinder','Unknown custom pack'],equipmentSourceIds:undefined,inventory:undefined};
assert.strictEqual(linkAuthoredEquipment({...unlinked,source:'builder'}).equipmentSourceIds,undefined);
const copied=linkNewAuthoredEquipment(unlinked);
// The campaign's Wayfinder is the published GM Core item (Tyler, 2026-12-11).
assert.deepEqual(copied.equipmentSourceIds,{Backpack:backpack.id,Wayfinder:'equipment:gbwr57aT9ou8yKWT'});
const invalidIdentity=ensureCharacterInventory({...copied,equipmentSourceIds:{Backpack:'equipment:missing-test-source'}}).find(i=>i.name==='Backpack')!;
assert.equal(invalidIdentity.equipmentSourceId,'equipment:missing-test-source');
assert.equal(invalidIdentity.priceGp,undefined);
console.log('Iconic starting gear acquisition and exact inventory identity passed');

import {bindInitialIconicArmor,verifiedWornRuneCarrier} from '../src/lib/inventoryArmor';
import {setInventoryItemCarryState} from '../src/lib/inventoryState';
const breastplate=verifiedWornRuneCarrier(starter);
assert.ok(breastplate,'Level-one Valeros owns a verified mundane breastplate');
assert.deepEqual(breastplate.armorRunes,{potency:0,resilient:0});
assert.equal(starter.ac,18);
assert.equal(starter.sheetDetails?.proficiencies?.armor?.medium,2);
const unarmored=setInventoryItemCarryState(starter,breastplate.id,'stowed');
assert.ok(unarmored.ok);
assert.equal(unarmored.sheet.ac,15);
const reequipped=setInventoryItemCarryState(unarmored.sheet,breastplate.id,'worn');
assert.ok(reequipped.ok);
assert.equal(reequipped.sheet.ac,18);
const opaque={...starter,inventory:undefined,ac:99};
assert.strictEqual(bindInitialIconicArmor(opaque),opaque,'Do not infer ownership against an inconsistent authored AC');
assert.strictEqual(bindInitialIconicArmor(unarmored.sheet),unarmored.sheet,'Never overwrite a saved carry state');
console.log('Fresh iconic armor can be removed and re-equipped through ordinary inventory settlement');

import {nativeArmorCheckProfile,nativeArmorSpeed,armorSkillCandidates,armorSaveCandidates,armorInitiativeCandidates} from '../src/lib/armorCheckRules';
import {challengeModifier} from '../src/lib/campaigns/challengeChecks';
{
 const fighter=createStarterRoster(1).find(p=>p.id==='iconic-valeros')!;
 const weak={...fighter,attributes:{...fighter.attributes,str:1}};
 const profile=nativeArmorCheckProfile(weak)!;
 assert.equal(profile.checkPenalty,-2);
 assert.equal(nativeArmorSpeed(weak),weak.speedFt-5);
 const iron=lookupCompendiumFeat('Unburdened Iron')!;
 assert.ok(iron.sourceId);
 assert.equal(nativeArmorSpeed({...weak,feats:[...weak.feats,{id:'armor-iron-test',name:iron.n,category:'Ancestry',level:1,publishedFeatSourceId:iron.sourceId} as CharacterSheet['feats'][number]]}),weak.speedFt);
 assert.equal(nativeArmorSpeed(fighter),fighter.speedFt);
 assert.equal(challengeModifier(weak,'athletics'),weak.skills.athletics.modifier-2);
 assert.deepEqual(armorSkillCandidates(profile,1,'medicine'),[]);
 const chain={...profile,flexible:true,noisy:true,checkPenalty:-1,strength:1};
 assert.deepEqual(armorSkillCandidates(chain,0,'athletics'),[]);
 assert.equal(armorSkillCandidates(chain,3,'stealth')[0].value,-1);
 const inventory=ensureCharacterInventory(weak).map(i=>i.category==='armor'?{...i,carryState:'stowed' as const}:i);
 assert.equal(nativeArmorSpeed({...weak,inventory}),weak.speedFt);
 assert.equal(nativeArmorCheckProfile({...weak,source:'pathbuilder'}),undefined);
}

{
 const profile={sourceId:'equipment:Gq1cZWSKOtJhKd2p',strength:4,checkPenalty:-3,speedPenalty:-10,flexible:false,noisy:false,bulwark:true as const};
 assert.equal(armorSaveCandidates(profile,1,'reflex',true)[0].value,2);
 assert.equal(armorSaveCandidates(profile,4,'reflex',true)[0].value,-1);
 assert.deepEqual(armorSaveCandidates(profile,1,'reflex',false),[]);
 assert.deepEqual(armorSaveCandidates(profile,1,'fortitude',true),[]);
 const guardian={side:'pc',className:'Guardian',level:8,feats:[{id:'feats:5TPKikTyN7lrCvzY',name:'Mighty Bulwark',level:8,category:'Class'}]} as unknown as import('../src/types/pf2e').Combatant;
 assert.equal(armorSaveCandidates(profile,1,'reflex',false,guardian)[0].value,3);
 assert.equal(armorSaveCandidates(profile,5,'reflex',true,guardian)[0].value,-1);
 assert.deepEqual(armorSaveCandidates(profile,1,'reflex',false,{...guardian,level:7}),[]);
 assert.deepEqual(armorSaveCandidates(profile,1,'will',true,guardian),[]);

}

// Reviewed consumable effects share the ordinary typed modifier and elapsed clock primitives.
import {timedConsumableGrant,timedConsumableCheckModifiers} from '../src/lib/rules/integration/timedConsumableEffects';
import {advanceElapsedConditions,persistentElapsedCondition} from '../src/lib/rules/integration/elapsedConditions';
import {combatConditionCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
const timedDose={id:'dose',name:'Minor Elixir of Life',category:'elixir' as const,equipmentSourceId:'equipment:hDLbR56Id2OtU318',healFormula:'1d6',quantity:1,usedThisSession:0};
const grant=timedConsumableGrant(timedDose,120,'recipient')!;
assert.equal(grant.expiresAtSeconds,720);
assert.equal(persistentElapsedCondition(grant),true);
assert.equal(timedConsumableGrant({...timedDose,healFormula:'1d8'},120,'recipient'),undefined);
assert.equal(timedConsumableCheckModifiers({...grant,value:4}).length,0);
for(const save of ['fortitude','reflex','will'] as const){
 const candidates=(traits?:string[])=>combatConditionCandidates({conditions:[grant]},save,undefined,undefined,traits);
 assert.equal(stackModifiers(candidates(['disease'])).total,1);
 assert.equal(stackModifiers(candidates(['poison','disease'])).total,1);
 assert.equal(stackModifiers(candidates(['fear'])).total,0);
 assert.equal(stackModifiers(candidates()).total,0);
 assert.equal(stackModifiers([...candidates(['poison']),{source:'resilient',type:'item',value:2}]).total,2);
}
assert.equal(advanceElapsedConditions([grant],719).length,1);
assert.equal(advanceElapsedConditions([grant],720).length,0);
assert.equal(timedConsumableGrant(timedDose,undefined,'recipient')?.durationRounds,100);

import {resolveConsumableReference,isPublishedBomb} from '../src/lib/equipmentCompendium';
import {publishedBombItem} from '../src/lib/alchemistClass';
import {heldConsumableLink,releaseHeldConsumable} from '../src/lib/combatCarriedItems';
import {bombWeaponProfile} from '../src/lib/rules/integration/alchemistActions';
import type {Combatant} from '../src/types/pf2e';
const importedBombs=extractConsumables([['Lesser Acid Flask',2],['Moderate Alchemist’s Fire',1],['Bottled Lightning (Moderate)',1],['Longsword',1]]);
assert.equal(importedBombs.length,3);
const acidDose=importedBombs[0],fireDose=importedBombs[1],lightningDose=importedBombs[2];
assert.equal(acidDose.category,'bomb');
assert.equal(acidDose.quantity,2);
assert.equal(acidDose.damageFormula,'1');
assert.deepEqual(acidDose.persistentDamage,{formula:'1d6',type:'acid'});
assert.equal(fireDose.damageFormula,'2d8');
assert.equal(fireDose.attackItemBonus,1);
assert.equal(fireDose.splashDamage,2);
assert.deepEqual(lightningDose.appliesConditionToTarget,{name:'Off-Guard',durationRounds:1});
assert.equal(lightningDose.riderUntilThrowerTurn,true);
assert.equal(resolveConsumableReference('bad-id','Lesser Acid Flask'),undefined);
assert.ok(isPublishedBomb(resolveConsumableReference(undefined,'Lesser Acid Flask')));
assert.equal(publishedBombItem(lookupEquipmentByName('Longsword')!),undefined);
const bombHolder={id:'bomb-holder',side:'pc',className:'fighter',level:3,playerAttributes:{dex:2},weapons:[],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:acidDose.name,hands:1,drawAllowed:true,consumableId:acidDose.id}],freeHands:1} as unknown as Combatant;
assert.equal(heldConsumableLink(bombHolder,acidDose)?.id,'dose');
assert.equal(bombWeaponProfile(bombHolder,fireDose).attackBonus,10);
assert.deepEqual(releaseHeldConsumable(bombHolder,acidDose).heldItemHands,{});
assert.equal(releaseHeldConsumable(bombHolder,acidDose).freeHands,2);

import {activatesWhenAffixed} from '../src/lib/rules/integration/talismanStock';
assert.equal(activatesWhenAffixed({equipmentSourceId:'equipment:ZCsksGf6NPUKz2Uw',name:'Renamed crystal'}),true);
assert.equal(activatesWhenAffixed({name:'Potency Crystal (Talisman)'}),true);
assert.equal(activatesWhenAffixed({name:'Potency Crystal'}),true);
assert.equal(activatesWhenAffixed({equipmentSourceId:'equipment:2RuepCemJhrpKKao',name:'Potency Crystal'}),false);
assert.equal(activatesWhenAffixed({name:'Other talisman'}),false);

import {WEAPON_CATALOG} from '../src/data/characterBuilder/equipment';
import {publishedBaseWeapon,acquiredPublishedBaseWeapon,favoredBaseWeapon} from '../src/data/characterBuilder/publishedBaseWeapons';
import {mundaneWeaponProfile,acquiredMundaneWeapon,advanceAcquiredWeapon} from '../src/lib/inventoryWeapon';
const expandedWeapons=WEAPON_CATALOG.filter(w=>w.sourceId);
assert.ok(expandedWeapons.length>0);
assert.equal(new Set(WEAPON_CATALOG.map(w=>w.id)).size,WEAPON_CATALOG.length);
assert.equal(new Set(WEAPON_CATALOG.map(w=>w.name.toLowerCase())).size,WEAPON_CATALOG.length);
for(const item of expandedWeapons){
 const source=lookupEquipment(item.sourceId!)!;
 // Deity-gated entries are the uncommon projection; every other choice stays common.
 // Deity favored weapons may use the wider favored projection (free-hand and similar).
 assert.deepEqual(item.favoredOnly?{...favoredBaseWeapon(source),favoredOnly:true}:publishedBaseWeapon(source)??favoredBaseWeapon(source),item);
 const profile=mundaneWeaponProfile(item,'base-weapon-probe','Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 assert.equal(profile.equipmentSourceId,source.id);
 assert.equal(profile.potency,0);assert.equal(profile.striking,0);
 assert.equal(profile.damageDie,item.die);assert.equal(profile.attackHands,item.hands);
 assert.equal(profile.attackBonus,item.isRanged?7:9);
}
const expandedSpear=WEAPON_CATALOG.find(w=>w.name==='Longspear')!;
assert.equal(expandedSpear.reachFt,10);assert.equal(expandedSpear.hands,2);
const handCrossbow=WEAPON_CATALOG.find(w=>w.name==='Hand Crossbow')!;
assert.equal(handCrossbow.rangeIncrementFt,60);assert.equal(handCrossbow.reload,1);
assert.equal(publishedBaseWeapon(lookupEquipmentByName('Air Repeater')!),undefined);
assert.equal(publishedBaseWeapon(lookupEquipmentByName('Blowgun')!)?.die,1);
assert.equal(publishedBaseWeapon(lookupEquipmentByName('Gauntlet')!)?.die,4);
const acquiredExpanded=acquiredMundaneWeapon({...starter,source:'builder',feats:[]},lookupEquipment(expandedSpear.sourceId!),expandedSpear.name,'wpn-inv-expanded');
assert.equal(acquiredExpanded?.equipmentSourceId,expandedSpear.sourceId);
assert.equal(acquiredExpanded?.reachFt,10);
console.log('Source-backed ordinary base weapon acquisition regressions passed');

import {weaponParryBonus} from '../src/lib/rules/traits/weaponParry';
import {weaponAmmunitionDemand} from '../src/lib/rules/integration/playerAmmunition';
import {weaponReady} from '../src/lib/playerEquipmentRules';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import type {CombatEncounterData} from '../src/types/pf2e';
const makeExpanded=(name:string)=>{
 const entry=WEAPON_CATALOG.find(w=>w.name===name)!;
 assert.ok(entry?.sourceId,name);
 return mundaneWeaponProfile(entry,'expanded-'+entry.id,'Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
};
const parryArena={enemies:[]} as unknown as CombatEncounterData;
for(const name of ['Bo Staff','Main-Gauche','Scizore','Shield Bow']){
 const w=makeExpanded(name);
 const a={id:'parry-owner',side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:w.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(weaponParryBonus(a,w.id),1,name);
 assert.equal(weaponParryBonus({...a,heldWeaponHands:{}},w.id),0,name);
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
}
const gakgung=makeExpanded('Gakgung');
assert.equal(gakgung.handsRequired,1);
assert.equal(gakgung.attackHands,2);
assert.equal(gakgung.damageBonus,2);
assert.equal(gakgung.rangeIncrementFt,100);
assert.deepEqual(weaponAmmunitionDemand(gakgung),{baseType:'arrows',expend:1});
const archer={side:'pc',weapons:[gakgung],heldWeaponHands:{[gakgung.id]:1},shieldHeld:false,conditions:[]} as unknown as Combatant;
assert.equal(weaponReady(archer,gakgung),true);
assert.equal(weaponReady({...archer,shieldHeld:true},gakgung),false);
assert.equal(strikeWeaponTraitIssue(archer,gakgung,parryArena),undefined);
assert.equal(publishedBaseWeapon(lookupEquipmentByName('Forked Bipod')!),undefined);

const uncommonOwner={...starter,source:'builder' as const,feats:[]};
for(const name of ['Katana','Bladed Scarf','Kukri','Daikyu']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(source.ra,'uncommon');
 assert.equal(publishedBaseWeapon(source),undefined);
 // Katana is in the hand-reviewed favored-weapon rows; only the
 // compendium projection must leave uncommon weapons out.
 assert.ok(!expandedWeapons.some(w=>w.name===name&&!w.favoredOnly));
 const base=acquiredPublishedBaseWeapon(source)!;
 assert.equal(base.sourceId,source.id);
 const owned=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-'+base.id)!;
 assert.equal(owned.equipmentSourceId,source.id);
 assert.equal(owned.weaponCategory,source.category);
 assert.equal(owned.damageDie,base.die);
 assert.equal(owned.potency,0);
 const advanced=advanceAcquiredWeapon(uncommonOwner,owned,2,uncommonOwner.attributes)!;
 assert.equal(advanced.equipmentSourceId,source.id);
 assert.ok(advanced.attackBonus===owned.attackBonus||advanced.attackBonus===owned.attackBonus+1);
 assert.equal(advanced.damageDie,owned.damageDie);
 assert.equal(acquiredMundaneWeapon(uncommonOwner,source,'Wrong label','wpn-inv-wrong'),undefined);
}
for(const name of ['Battle Lute','Fighting Oar','Air Repeater','Forked Bipod']){
 assert.equal(acquiredPublishedBaseWeapon(lookupEquipmentByName(name)!),undefined,name);
}

const adze=makeExpanded('Adze');
assert.ok(adze.traits.includes('tripkee'));
assert.equal(strikeWeaponTraitIssue({side:'pc',weapons:[adze],conditions:[]} as unknown as Combatant,adze,parryArena),undefined);
for(const name of ['Elven Curve Blade','Gnome Hooked Hammer','Horsechopper','Orc Necksplitter','Claw Blade','Tengu Gale Blade','Bladesweeper','Spirit Thresher','Halfling Sling Staff','Gnome Flickmace','Orc Knuckle Dagger']){
 const source=lookupEquipmentByName(name)!;
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 assert.equal(publishedBaseWeapon(source),undefined,name);
 const w=mundaneWeaponProfile(item,'wpn-inv-'+item.id,'Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 const a={side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:w.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 const forged={...w,traits:[...w.traits,'elf'].filter((v,i,all)=>all.indexOf(v)===i)};
 if(!w.traits.includes('elf'))assert.equal(strikeWeaponTraitIssue({...a,weapons:[forged]},forged,parryArena),'Unsupported weapon trait',name);
}
assert.equal(acquiredPublishedBaseWeapon(lookupEquipmentByName('Maul-spade')!),undefined);
assert.ok(acquiredPublishedBaseWeapon(lookupEquipmentByName('Thunder Sling')!));

// Ordinary source-backed base armor uses the same character and inventory paths.
import {ARMOR_CATALOG} from '../src/data/characterBuilder/equipment';
import {createRecommendedDraft} from '../src/lib/characterBuilderDefaults';
import {buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {mundaneArmorRecord} from '../src/lib/equipmentCompendium';
assert.equal(new Set(ARMOR_CATALOG.map(a=>a.id)).size,ARMOR_CATALOG.length);
// Chain Mail and Splint Mail are hand-reviewed catalog rows (armor
// specialization, existing armorId 'chain_mail'), so they are not projected here.
for(const name of ['Gi','Kilted Breastplate','Lattice Armor','Quilted Armor','Wooden Breastplate','Leaf Weave','Leather Lamellar','Niyaháat','Sankeit','Lamellar Breastplate','Rattan Armor']){
 const entry=ARMOR_CATALOG.find(a=>a.name===name)!;
 assert.ok(entry,name);
 const source=resolveEquipmentReference(undefined,[name],'armor')!;
 assert.ok(source,name);
 const facts=mundaneArmorRecord(source)!;
 assert.deepEqual(entry,{...facts,id:source.baseItem,sourceId:source.id});
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Armor probe',armorId:entry.id});
 const item=verifiedWornRuneCarrier(pc)!;
 assert.equal(item?.equipmentSourceId,source.id,name);
 assert.deepEqual(item.armorRunes,{potency:0,resilient:0});
 const rank=pc.sheetDetails!.proficiencies!.armor![entry.category];
 assert.ok(rank!==undefined,name);
 assert.equal(pc.equipmentSourceIds?.[name],source.id);
 assert.equal(pc.ac,10+Math.min(pc.attributes.dex,entry.dexCap)+entry.acBonus+(rank>0?pc.level+rank:0));
 if(entry.category!=='unarmored')assert.equal(nativeArmorCheckProfile(pc)?.sourceId,source.id);
 const stowed=setInventoryItemCarryState(pc,item.id,'stowed');
 assert.ok(stowed.ok,name);
 const reworn=setInventoryItemCarryState(stowed.sheet,item.id,'worn');
 assert.ok(reworn.ok,name);
 assert.equal(reworn.sheet.ac,pc.ac,name);
}
assert.ok(!ARMOR_CATALOG.some(a=>['Light Barding','Bastion Plate'].includes(a.name)));
console.log('Ordinary source-backed base armor builder and inventory regressions passed');

// More ordinary acquired weapon profiles; uncommon rarity remains acquisition-only.
// Pantograph Gauntlet has no baseItem in the pinned source, so it has no
// catalog identity to project; it stays out of this acquisition cohort.
for(const name of ['Fangwire','Shuriken']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(publishedBaseWeapon(source),undefined,name);
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 const w=mundaneWeaponProfile(item,'wpn-inv-'+item.id,'Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 assert.equal(w.equipmentSourceId,source.id);
 const a={side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:1},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 if(name==='Shuriken'){
  assert.equal(w.isRanged,true);assert.equal(w.reload,0);assert.equal(w.rangeIncrementFt,20);
  assert.equal(w.damageBonus,4);assert.equal(w.attackBonus,7);
  assert.equal(weaponAmmunitionDemand(w),undefined);assert.ok(w.traits.includes('Thrown 20'));
 }else assert.equal(w.group,'brawling');
}
import {SHIELD_CATALOG} from '../src/data/characterBuilder/equipment';
import {acquiredMundaneShield} from '../src/lib/inventoryWeapon';
const rondache=SHIELD_CATALOG.find(s=>s.name==='Heavy Rondache')!;
const rondacheSource=lookupEquipmentByName('Heavy Rondache')!;
assert.deepEqual(rondache,{id:'heavy-rondache',sourceId:rondacheSource.id,name:'Heavy Rondache',acBonus:1,hardness:5,maxHp:24});
const shieldOwner=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Shield probe',shieldId:rondache.id});
assert.equal(shieldOwner.shield?.equipmentSourceId,rondacheSource.id);
assert.equal(shieldOwner.shield?.currentHp,24);
assert.deepEqual(acquiredMundaneShield(rondacheSource,rondache.name),{name:rondache.name,equipmentSourceId:rondacheSource.id,acBonus:1,hardness:5,maxHp:24,currentHp:24});
assert.ok(!SHIELD_CATALOG.some(s=>['Dart Shield','Gauntlet Buckler'].includes(s.name)));

// Concussive is an existing physical-defense primitive, now bound to an exact
// owned equipment source as well as the existing enemy and feature sources.
import {bindStrikePhysicalDefense,concussiveContextIssue} from '../src/lib/rules/integration/strikePhysicalDefense';
for(const name of ['Clan Pistol','Dawnsilver Tree','Flintlock Musket','Flintlock Pistol','Kestros']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(publishedBaseWeapon(source),undefined,name);
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 const w=mundaneWeaponProfile(item,'wpn-inv-'+item.id,'Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 const a={side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:item.hands},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 assert.equal(concussiveContextIssue(a,w,'ordinary','basic:strike',{}),undefined,name);
 assert.equal(bindStrikePhysicalDefense(a,w,[],undefined,'ordinary','basic:strike')?.physicalDefenseAlternative,'bludgeoning',name);
 assert.equal(bindStrikePhysicalDefense({...a,weapons:[]},w,[],undefined,'ordinary','basic:strike'),undefined,name);
 const forged={...w,equipmentSourceId:undefined};
 assert.equal(bindStrikePhysicalDefense({...a,weapons:[forged]},forged,[],undefined,'ordinary','basic:strike'),undefined,name);
 assert.ok(weaponAmmunitionDemand(w),name);
}
const spikes=makeExpanded('Shield Spikes');
const spikeBearer={side:'pc',weapons:[spikes],conditions:[],heldWeaponHands:{},shieldHeld:true,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20}} as unknown as Combatant;
assert.equal(weaponReady(spikeBearer,spikes),true);
assert.equal(strikeWeaponTraitIssue(spikeBearer,spikes,parryArena),undefined);
assert.equal(weaponReady({...spikeBearer,shieldHeld:false},spikes),false);
assert.equal(strikeWeaponTraitIssue({...spikeBearer,shieldHeld:false},spikes,parryArena),'Unsupported weapon trait');

// Deflecting shield choices retain their actual physical source and base stats.
import {shieldBlockHardness,effectiveShieldHardness} from '../src/lib/playerEquipmentRules';
for(const [name,damageType,rangedWeapon] of [['Hide Shield','bludgeoning',false],['Swordstealer Shield','slashing',false],['Salvo Shield','piercing',true]] as const){
 const source=lookupEquipmentByName(name)!;
 const catalog=SHIELD_CATALOG.find(s=>s.name===name)!;
 assert.ok(catalog,name);assert.equal(catalog.sourceId,source.id);
 const acquired=acquiredMundaneShield(source,name)!;
 assert.equal(acquired.equipmentSourceId,source.id);
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Deflecting probe',shieldId:catalog.id});
 assert.equal(pc.shield?.equipmentSourceId,source.id);
 const actor={shield:acquired,shieldHeld:true};
 assert.equal(effectiveShieldHardness(actor),4);
 assert.equal(shieldBlockHardness(actor,{damageType,rangedWeapon}),6,name);
 assert.equal(shieldBlockHardness(actor,{damageType:'fire',rangedWeapon}),4);
 assert.equal(shieldBlockHardness({...actor,shieldHeld:false},{damageType,rangedWeapon}),4);
 assert.equal(shieldBlockHardness({...actor,shield:{...acquired,equipmentSourceId:undefined}},{damageType,rangedWeapon}),4);
 assert.equal(shieldBlockHardness(actor,{damageType:'piercing',rangedWeapon:false}),4);
}

import {heldShieldSpeedPenalty,raiseShieldActionCost,shieldTakeCoverAC} from '../src/lib/playerEquipmentRules';
for(const [name,speed,baseAC,hardness,hp] of [['Tower Shield',-5,2,5,20],['Fortress Shield',-10,3,6,24]] as const){
 const source=lookupEquipmentByName(name)!;
 const catalog=SHIELD_CATALOG.find(s=>s.name===name)!;
 assert.ok(catalog,name);assert.equal(catalog.sourceId,source.id);
 const shield=acquiredMundaneShield(source,name)!;
 assert.deepEqual([shield.acBonus,shield.hardness,shield.maxHp],[baseAC,hardness,hp]);
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Heavy shield probe',shieldId:catalog.id});
 assert.equal(pc.shield?.equipmentSourceId,source.id);
 const actor={side:'pc' as const,shield,shieldHeld:true,playerAttributes:{str:1},conditions:[{name:'Shield Raised' as const},{name:'Taking Cover' as const}]} as unknown as Combatant;
 assert.equal(heldShieldSpeedPenalty(actor),speed);
 assert.equal(heldShieldSpeedPenalty({...actor,shieldHeld:false}),0);
 assert.equal(shieldTakeCoverAC(actor),4);
 assert.equal(shieldTakeCoverAC({...actor,conditions:[{name:'Taking Cover'}]}),0);
 assert.equal(shieldTakeCoverAC({...actor,shield:{...shield,currentHp:1}}),0);
 assert.equal(raiseShieldActionCost(actor),name==='Fortress Shield'?2:1);
 assert.equal(raiseShieldActionCost({...actor,playerAttributes:{...actor.playerAttributes!,str:2}}),1);
}

// Hindering is a separate source-owned penalty, even at adequate Strength.
const lamellar=ARMOR_CATALOG.find(a=>a.name==='Lamellar Breastplate')!;
const lamellarPC=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Hindering probe',armorId:lamellar.id});
const lamellarProfile=nativeArmorCheckProfile(lamellarPC)!;
assert.equal(lamellarProfile.hindering,true);
assert.equal(nativeArmorSpeed({...lamellarPC,speedFt:25,attributes:{...lamellarPC.attributes,str:3}}),20);
assert.equal(nativeArmorSpeed({...lamellarPC,speedFt:25,attributes:{...lamellarPC.attributes,str:2}}),15);
assert.equal(nativeArmorSpeed({...lamellarPC,speedFt:5,attributes:{...lamellarPC.attributes,str:3}}),5);
for(const name of ['Buckler','Wooden Shield','Steel Shield']){
 const source=lookupEquipmentByName(name)!;
 const entry=SHIELD_CATALOG.find(s=>s.name===name)!;
 assert.equal(entry.sourceId,source.id);
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Legacy shield probe',shieldId:entry.id});
 assert.equal(pc.shield?.equipmentSourceId,source.id);
 assert.equal(acquiredMundaneShield(source,name)?.equipmentSourceId,source.id);
 assert.equal(acquiredMundaneShield({...source,id:'equipment:forged'},name),undefined);
}

// Native player Kickback shares the existing typed penalty primitive and
// bakes the unconditional damage once; no enemy baseline is changed.
import {publishedKickbackFacts,publishedKickbackModifiers} from '../src/lib/rules/imports/publishedKickback';
for(const name of ['Arquebus','Harmona Gun']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(publishedBaseWeapon(source),undefined,name);
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 const w=mundaneWeaponProfile(item,'wpn-inv-'+item.id,'Fighter',1,{str:1,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 assert.equal(w.damageBonus,1,name);assert.equal(w.attackBonus,7);
 const a={side:'pc',weapons:[w],conditions:[],playerAttributes:{str:1},heldWeaponHands:{[w.id]:2},shieldHeld:false} as unknown as Combatant;
 assert.equal(publishedKickbackFacts(a,w)?.baseDamageIncludesKickback,true);
 assert.equal(publishedKickbackModifiers(a,w).attack[0]?.value,-2);
 assert.equal(publishedKickbackModifiers(a,w).damage[0]?.value,0);
 assert.equal(publishedKickbackModifiers({...a,playerAttributes:{...a.playerAttributes!,str:2}},w).attack[0]?.value,0);
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 assert.equal(strikeWeaponTraitIssue({...a,weapons:[]},w,parryArena),'Kickback source ownership unavailable');
 const forged={...w,equipmentSourceId:undefined};
 assert.equal(strikeWeaponTraitIssue({...a,weapons:[forged]},forged,parryArena),'Kickback source ownership unavailable');
 assert.ok(weaponAmmunitionDemand(w),name);
 const pc={...uncommonOwner,attributes:{...uncommonOwner.attributes,str:1}};
 const acquired=acquiredMundaneWeapon(pc,source,name,'wpn-inv-'+item.id)!;
 assert.ok(acquired,name);assert.equal(acquired.damageBonus,1);
 const advanced=advanceAcquiredWeapon(pc,acquired,2,{...pc.attributes,str:2})!;
 assert.equal(advanced.damageBonus,1,name);
}
assert.equal(acquiredPublishedBaseWeapon(lookupEquipmentByName('Long Air Repeater')!),undefined);

// Positive alternate speeds inherit the same penalties, without inventing a
// movement speed from zero or cancelling Hindering with ordinary relief.
import {armorAdjustedBaseSpeed} from '../src/lib/armorCheckRules';
assert.equal(armorAdjustedBaseSpeed(25,lamellarProfile,3),20);
assert.equal(armorAdjustedBaseSpeed(25,lamellarProfile,2),15);
assert.equal(armorAdjustedBaseSpeed(25,lamellarProfile,2,true),20);
assert.equal(armorAdjustedBaseSpeed(25,lamellarProfile,3,false,true),15);
assert.equal(armorAdjustedBaseSpeed(0,lamellarProfile,2),0);
assert.equal(armorAdjustedBaseSpeed(5,lamellarProfile,2),5);
const rattan=ARMOR_CATALOG.find(a=>a.name==='Rattan Armor')!;
const rattanPC=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Aquadynamic probe',armorId:rattan.id});
const rattanProfile=nativeArmorCheckProfile(rattanPC)!;
assert.equal(rattanProfile.aquadynamic,true);
assert.equal(armorSkillCandidates(rattanProfile,-1,'athletics')[0]?.value,-1);
assert.deepEqual(armorSkillCandidates(rattanProfile,-1,'athletics',false,{inWater:true}),[]);
assert.deepEqual(armorSkillCandidates(rattanProfile,-1,'acrobatics',false,{inWater:true}),[]);
assert.equal(armorSkillCandidates(rattanProfile,-1,'stealth',false,{inWater:true})[0]?.value,-1);
assert.equal(armorSkillCandidates({...rattanProfile,aquadynamic:undefined},-1,'athletics',false,{inWater:true})[0]?.value,-1);

// Inscribed equipment can be acquired and used for its ordinary defense;
// crafting/activation of the inscription is deliberately not simulated here.
const scrollRobes=ARMOR_CATALOG.find(a=>a.name==='Scroll Robes')!;
assert.ok(scrollRobes);
const robePC=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),name:'Inscribed armor probe',armorId:scrollRobes.id});
assert.equal(verifiedWornRuneCarrier(robePC)?.equipmentSourceId,scrollRobes.sourceId);
const targe=SHIELD_CATALOG.find(s=>s.name==="Caster's Targe")!;
assert.ok(targe);
const targePC=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Inscribed shield probe',shieldId:targe.id});
assert.equal(targePC.shield?.equipmentSourceId,targe.sourceId);
assert.deepEqual([targePC.shield?.acBonus,targePC.shield?.hardness,targePC.shield?.maxHp],[1,3,12]);
import {acquiredReviewedMagicShield} from '../src/lib/inventoryWeapon';
import {addInventoryItem} from '../src/lib/inventoryState';
import {raisedShieldSkillCandidates} from '../src/lib/playerEquipmentRules';
const glamorousSource=lookupEquipmentByName('Glamorous Buckler')!;
assert.ok(!SHIELD_CATALOG.some(s=>s.name===glamorousSource.n));
const glamorous=acquiredReviewedMagicShield(glamorousSource,glamorousSource.n)!;
assert.deepEqual([glamorous.acBonus,glamorous.hardness,glamorous.maxHp],[1,3,6]);
const noShield=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',2),name:'Specific shield probe',shieldId:'none'});
const purchased=addInventoryItem(noShield,{name:glamorousSource.n,equipmentSourceId:glamorousSource.id,category:'shield',carryState:'stowed'});
assert.ok(purchased.ok);
assert.equal(purchased.sheet.shield?.equipmentSourceId,glamorousSource.id);
const glamorousActor={shield:glamorous,shieldHeld:true,conditions:[{name:'Shield Raised'}]} as unknown as Combatant;
assert.equal(raisedShieldSkillCandidates(glamorousActor,'deception','feint')[0]?.value,1);
assert.equal(raisedShieldSkillCandidates(glamorousActor,'deception','basic:feint')[0]?.type,'item');
for(const actor of [{...glamorousActor,shieldHeld:false},{...glamorousActor,conditions:[]},{...glamorousActor,shield:{...glamorous,currentHp:3}},{...glamorousActor,shield:{...glamorous,equipmentSourceId:undefined}}])assert.deepEqual(raisedShieldSkillCandidates(actor,'deception','feint'),[]);
assert.deepEqual(raisedShieldSkillCandidates(glamorousActor,'deception','create-diversion'),[]);
assert.deepEqual(raisedShieldSkillCandidates(glamorousActor,'athletics','feint'),[]);
assert.equal(stackModifiers([...raisedShieldSkillCandidates(glamorousActor,'deception','feint'),{source:'other',type:'item',value:2}]).total,2);

// Twin checks the published type rather than display name or instance ID;
// a miss counts as an attempt and the current turn owns the history.
import {ownedTwinType,weaponHistoryProfile} from '../src/lib/rules/integration/weaponHistory';
for(const name of ['Butterfly Sword','Feng Huo Lun','Hook Sword','Sawtooth Saber']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(publishedBaseWeapon(source),undefined,name);
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 const first=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-twin-first')!;
 const second=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-twin-second')!;
 assert.ok(first&&second,name);
 const turnId='turn-twin';
 const a={id:'twin-owner',side:'pc',weapons:[first,second],conditions:[],heldWeaponHands:{[first.id]:1,[second.id]:1},shieldHeld:false,weaponAttemptsThisTurn:[{id:'attempt-1',weaponId:first.id,targetId:'target',turnId,outcome:'failure'}]} as unknown as Combatant;
 assert.equal(ownedTwinType(a,first),ownedTwinType(a,second));
 assert.ok(ownedTwinType(a,second));
 assert.equal(strikeWeaponTraitIssue(a,second,parryArena),undefined,name);
 assert.equal(weaponHistoryProfile(a,second,'target',turnId).twin,true);
 assert.equal(weaponHistoryProfile(a,first,'target',turnId).twin,false);
 assert.equal(weaponHistoryProfile(a,second,'target','other-turn').twin,false);
 assert.equal(weaponHistoryProfile(a,second,'target').twin,false);
 const forged={...first,equipmentSourceId:undefined};
 assert.equal(weaponHistoryProfile({...a,weapons:[forged,second]},second,'target',turnId).twin,false);
 assert.equal(ownedTwinType({...a,weapons:[first,second,second]},second),undefined);
 const other={...second,equipmentSourceId:undefined};
 assert.equal(strikeWeaponTraitIssue({...a,weapons:[first,other]},other,parryArena),'Unsupported weapon trait');
}

// A Jousting weapon has one physical instance and an explicit grip. A
// rider can release one hand or draw in one hand; on foot it is carry-only.
import {publishedJoustingDie} from '../src/lib/weaponEquipmentFacts';
import {availableHands,changeWeaponGrip,equipWeapon} from '../src/lib/playerEquipmentRules';
import {liveWeaponTraitProfile} from '../src/lib/rules/integration/weaponHistory';
for(const name of ['Lance','War Lance']){
 const source=lookupEquipmentByName(name)!;
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 assert.equal(!!publishedBaseWeapon(source),name==='Lance');
 const w=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-joust')!;
 assert.equal(publishedJoustingDie(w),6);assert.equal(w.damageDie,8);
 const a={id:'joust-owner',side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:2},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 assert.equal(weaponReady(a,w),true);
 assert.equal(changeWeaponGrip(a,w,1),null);
 const rider={...a,mountedOnId:'mount'};
 const released=changeWeaponGrip(rider,w,1)!;
 assert.equal(released.freeHands,1);
 const one={...rider,...released};
 assert.equal(weaponReady(one,w),true);
 assert.equal(liveWeaponTraitProfile(one,w,'target').normalDie,6);
 assert.equal(strikeWeaponTraitIssue(one,w,parryArena),undefined,name);
 if(name==='War Lance')assert.equal(weaponParryBonus(one,w.id),1);
 assert.equal(liveWeaponTraitProfile(rider,w,'target').normalDie,8);
 const foot={...one,mountedOnId:undefined,shieldHeld:true};
 assert.equal(weaponReady(foot,w),false);
 assert.equal(changeWeaponGrip(foot,w,2),null);
 assert.equal(changeWeaponGrip({...foot,shieldHeld:false},w,2)?.heldWeaponHands[w.id],2);
 const drawn=equipWeapon({...rider,heldWeaponHands:{},shieldHeld:true},w,true)!;
 assert.equal(drawn.heldWeaponHands[w.id],1);
 assert.equal(availableHands({...rider,...drawn}),0);
 const forged={...w,equipmentSourceId:undefined};
 assert.equal(publishedJoustingDie(forged),undefined);
 assert.equal(strikeWeaponTraitIssue({...a,weapons:[forged]},forged,parryArena),'Unsupported weapon trait');
}

// Razing: the exact owned weapon type grants the extra object damage, not
// a flat damage bonus against the creature who is wielding the shield.
import {ownedRazingWeapon,razingObjectDamage,razingShieldDamage} from '../src/lib/weaponEquipmentFacts';
import {resolveShieldBlock} from '../src/lib/rules/resolution/damage';
for(const name of ['Bec de Corbin','Breaching Pike','Dwarven Dorn-Dergar','Earthbreaker','Tetsubo','Zhuazhi Bang']){
 const source=lookupEquipmentByName(name)!;
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item,name);
 assert.equal(!!publishedBaseWeapon(source),source.ra==='common',name);
 const w=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-razing')!;
 assert.ok(w,name);
 const a={id:'razing-owner',side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:w.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(ownedRazingWeapon(a,w),true,name);
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 assert.equal(razingObjectDamage(a,w),2);
 const shieldDamageOverride=razingShieldDamage(a,w,12,5);
 assert.equal(shieldDamageOverride,9);
 const block=resolveShieldBlock({blockableDamage:12,hardness:5,shield:{hp:20,brokenThreshold:10},shieldDamageOverride});
 assert.equal(block.creatureDamage,7);
 assert.equal(block.shieldHP,11);
 assert.equal(razingShieldDamage(a,w,5,5),undefined);
 const striking={...w,damageDice:2};
 assert.equal(razingObjectDamage({...a,weapons:[striking]},striking),4);
 assert.equal(razingObjectDamage(a,striking),0);
 assert.equal(razingObjectDamage({...a,weapons:[w,w]},w),0);
 assert.equal(razingObjectDamage({...a,weapons:[]},w),0);
 const forged={...w,equipmentSourceId:undefined};
 assert.equal(razingObjectDamage({...a,weapons:[forged]},forged),0);
}
for(const name of ['Ceramic Plate','Coral Armor']){
 const source=lookupEquipmentByName(name)!;
 const armor=ARMOR_CATALOG.find(v=>v.sourceId===source.id)!;
 assert.ok(armor,name);
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),name:'Adjusted probe',armorId:armor.id});
 assert.equal(verifiedWornRuneCarrier(pc)?.equipmentSourceId,source.id);
 const profile=nativeArmorCheckProfile(pc)!;
 assert.equal(profile.sourceId,source.id);
 assert.equal(profile.checkPenalty,-2);
 assert.equal(profile.noisy,name==='Ceramic Plate');
 assert.equal(armorSkillCandidates(profile,2,'stealth')[0]?.value,name==='Ceramic Plate'?-2:undefined);
 if(name==='Coral Armor')assert.deepEqual(armorSkillCandidates(profile,1,'athletics',false,{inWater:true}),[]);
}

// Low-level base weapons: dual-mode melee thrown, Wakizashi, L1 composite bows (acquisition-only), and ranged Ghost Touch.
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
for(const name of ['Club','Spear','Light Hammer','Hand Adze','Cruuk']){
 const source=lookupEquipmentByName(name)!;
 assert.ok(source&&publishedBaseWeapon(source),name);
 assert.ok(WEAPON_CATALOG.some(w=>w.sourceId===source.id),name);
 const owned=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-thrown-'+name.toLowerCase())!;
 assert.ok(owned&&!owned.isRanged&&owned.traits.some(t=>/^Thrown \d+/.test(t)),name);
 const a={id:'thrown-owner',side:'pc',weapons:[owned],conditions:[],heldWeaponHands:{[owned.id]:owned.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,owned,parryArena),undefined,name);
}
for(const name of ["Filcher's Fork",'Mambele','Wakizashi']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(publishedBaseWeapon(source),undefined,name);
 assert.ok(acquiredPublishedBaseWeapon(source),name);
 const owned=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-uncommon-'+name.toLowerCase())!;
 assert.ok(owned,name);
 const a={id:'uncommon-melee',side:'pc',weapons:[owned],conditions:[],heldWeaponHands:{[owned.id]:owned.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,owned,parryArena),undefined,name);
}
for(const name of ['Composite Longbow','Composite Shortbow']){
 const source=lookupEquipmentByName(name)!;
 assert.equal(source.l,1,name);
 assert.equal(publishedBaseWeapon(source),undefined,name+' must stay out of L0 starting WEAPON_CATALOG');
 const item=acquiredPublishedBaseWeapon(source)!;
 assert.ok(item&&item.itemLevel===1,name);
 const strongOwner={...uncommonOwner,attributes:{...uncommonOwner.attributes,str:4,dex:4}};
 const owned=acquiredMundaneWeapon(strongOwner,source,name,'wpn-inv-comp-'+name.toLowerCase())!;
 assert.ok(owned&&owned.isRanged&&owned.sourceItemLevel===1,name);
 assert.equal(owned.damageBonus,2,name+' adds half positive Strength via Propulsive');
 if(name==='Composite Longbow')assert.ok(owned.traits.includes('Volley 30 ft'));
 const a={id:'bow-owner',side:'pc',weapons:[owned],conditions:[],heldWeaponHands:{[owned.id]:owned.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,owned,parryArena),undefined,name);
 const advanced=advanceAcquiredWeapon(strongOwner,owned,2,{...strongOwner.attributes,str:4,dex:4})!;
 assert.ok(advanced&&advanced.attackBonus===owned.attackBonus+1,name);
 const ghostBow={...owned,potency:1 as const,propertyRunes:[{name:'Ghost Touch'}]};
 assert.equal(strikeWeaponTraitIssue({...a,weapons:[ghostBow]},ghostBow,parryArena),undefined,name+' with Ghost Touch');
 assert.deepEqual(strikeDamageSource({...a,weapons:[ghostBow]},ghostBow),{magical:true,ghostTouch:true});
}


// Source acquisition, not a name-only or forged combat profile.
for(const name of ['Bola','Gauntlet','Spiked Gauntlet','Blowgun','Capturing Spetum','Sword Cane','Thunder Sling','Tricky Pick','Whip Claw','Flying Talon','Heavy Crossbow','Dart Umbrella','Pantograph Gauntlet','Macuahuitl']){
 const record=lookupEquipmentByName(name)!;
 const profile=acquiredPublishedBaseWeapon(record);
 assert.ok(profile,name);
 assert.equal(profile.sourceId,record.id);
 const acquired=acquiredMundaneWeapon({...starter,source:'builder',feats:[]},record,name,'wpn-inv-review-'+profile.id);
 assert.ok(acquired,name);
}
import {publishedFreeHandWeapon,publishedRangedTrip} from '../src/lib/weaponEquipmentFacts';
import {raisedSkillActivation} from '../src/lib/rules/integration/wornUses';
import {projectWornFundamentalMirror} from '../src/lib/rules/integration/handwrapsRunes';
{
 const record=lookupEquipmentByName('Gauntlet')!;
 const w=mundaneWeaponProfile(acquiredPublishedBaseWeapon(record)!,'free-hand','Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 assert.ok(publishedFreeHandWeapon(w));
 const actor={side:'pc',weapons:[w],conditions:[],heldWeaponHands:{},shieldHeld:false,carriedItems:[{id:'glove',name:w.name,hands:1,drawAllowed:false,wornFreeHandWeaponId:w.id}]} as unknown as Combatant;
 assert.equal(availableHands(actor),2);
 assert.equal(weaponReady(actor,w),true);
 assert.equal(weaponReady({...actor,heldWeaponHands:{other:2}},w),false);
 assert.equal(weaponReady({...actor,carriedItems:[]},w),false);
 assert.equal(publishedFreeHandWeapon({...w,equipmentSourceId:undefined}),false);
}
{
 const w=mundaneWeaponProfile(acquiredPublishedBaseWeapon(lookupEquipmentByName('Bola')!)!,'bola','Fighter',1,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 assert.equal(publishedRangedTrip(w),20);
 assert.equal(publishedRangedTrip({...w,equipmentSourceId:undefined}),undefined);
}
{
 const a={...glamorousActor,side:'pc',daily:{}} as Combatant;
 const activation=raisedSkillActivation(a,'feint')!;
 assert.equal(activation.condition,'Dazzled');
 assert.equal(raisedSkillActivation({...a,shieldHeld:false},'feint'),undefined);
 assert.equal(raisedSkillActivation({...a,daily:{actionReadyAt:{[activation.key]:Number.MAX_SAFE_INTEGER}}},'feint'),undefined);
 assert.equal(raisedSkillActivation(a,'demoralize'),undefined);
}
{
 const a=mundaneWeaponProfile(WEAPON_CATALOG.find(w=>w.name==='Longsword')!,'primary','Fighter',4,{str:4,dex:2,con:2,int:0,wis:0,cha:0},4,false);
 const primary={...a,potency:1,striking:1,damageDice:2,attackBonus:a.attackBonus+1};
 const secondary={...a,id:'secondary',potency:2,attackBonus:a.attackBonus+2};
 const rings={id:'rings',name:'Doubling Rings',hands:1,drawAllowed:false,wornPassiveSourceId:'equipment:DwMXEqy7Ws8NYQQh'};
 const actor={side:'pc',weapons:[primary,secondary],conditions:[],heldWeaponHands:{primary:1,secondary:1},shieldHeld:false,carriedItems:[rings]} as unknown as Combatant;
 const result=projectWornFundamentalMirror(actor);
 assert.deepEqual([result.weapons[1].potency,result.weapons[1].striking,result.weapons[1].damageDice,result.weapons[1].attackBonus],[1,1,2,primary.attackBonus]);
 assert.equal(result.weapons[0],primary);
 assert.equal(actor.weapons[1],secondary);
 assert.equal(projectWornFundamentalMirror({...actor,carriedItems:[]}).weapons[1],secondary);
 assert.equal(projectWornFundamentalMirror({...actor,heldWeaponHands:{primary:1}}).weapons[1],secondary);
}

// Weapons above level 0 with ordinary traits, and magic staves, are Strikes like any other.
import {isSpecificMagicWeapon} from '../src/lib/runeTransfer';
import {weaponTraitProfile} from '../src/lib/rules/traits/weaponProfile';
for(const [name,die] of [['Aldori Dueling Sword',8],['Boarding Pike',10],['Combat Grapnel',6],['Dueling Pistol',6],['Jezail',8],['Sukgung',8],['Exquisite Sword Cane',6],...searchEquipment({type:'weapon',maxLevel:4}).filter(e=>e.t.includes('staff')&&e.ra!=='unique').map(e=>[e.n,4] as const)] as const){
 const source=lookupEquipmentByName(name)!;
 assert.equal(publishedBaseWeapon(source),undefined,name);
 const w=acquiredMundaneWeapon({...starter,source:'builder',feats:[]},source,source.n,'wpn-inv-dearer')!;
 assert.ok(w,name);
 assert.equal(w.damageDie,die,name);
 assert.equal(w.potency??0,(source.stats?.runes as {potency?:number}|undefined)?.potency??0,name);
 const a={id:'dearer',side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:w.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 assert.ok(weaponCanHoldFundamentalRunes(w),name);
 assert.equal(isSpecificMagicWeapon(w),source.t.includes('magical'),name);
}
for(const name of ['Jezail','Sukgung']){
 const w=acquiredMundaneWeapon({...starter,source:'builder',feats:[]},lookupEquipmentByName(name)!,name,'wpn-inv-aim')!;
 const facts={mode:'ranged',weaponId:w.id,weaponTypeId:w.id,actorId:'a',targetId:'b',turnId:'t',onOwnTurn:true,baseDamageType:'piercing',baseDie:8,rangeIncrementFeet:w.rangeIncrementFt} as const;
 assert.equal(weaponTraitProfile(w.traits,{...facts,grip:'one-hand'},[]).fatalDie,undefined,name);
 assert.equal(weaponTraitProfile(w.traits,{...facts,grip:'two-hand'},[]).fatalDie,12,name);
 assert.ok(changeWeaponGrip({heldWeaponHands:{[w.id]:1},shieldHeld:false,conditions:[]} as unknown as Combatant,w,2),name);
}
assert.equal(acquiredPublishedBaseWeapon(lookupEquipmentByName('Switchscythe')!),undefined);
for(const name of ['Phalanx Piercer','Frying Pan','Tekko-Kagi']){
 const source=lookupEquipmentByName(name)!;
 const item=acquiredPublishedBaseWeapon(source)!;
 const w=acquiredMundaneWeapon(uncommonOwner,source,name,'wpn-inv-profile')!;
 assert.ok(item&&w,name);
 const a={id:'profile-owner',side:'pc',weapons:[w],conditions:[],heldWeaponHands:{[w.id]:w.handsRequired},shieldHeld:false} as unknown as Combatant;
 assert.equal(strikeWeaponTraitIssue(a,w,parryArena),undefined,name);
 if(name==='Phalanx Piercer'){
  assert.equal(w.reload,1);assert.equal(w.rangeIncrementFt,80);assert.equal(razingObjectDamage(a,w),2);
  assert.equal(razingShieldDamage(a,w,12,5),9);
  assert.equal(razingObjectDamage(a,{...w,isRanged:false}),0);
 }
}

import {projectOwnedLengthMode} from '../src/lib/weaponEquipmentFacts';
{
 const source=lookupEquipmentByName("Fighter's Fork")!;
 const w=acquiredMundaneWeapon({...starter,source:'builder',feats:[]},source,source.n,'wpn-inv-fork')!;
 assert.equal(w.potency,1);
 assert.equal(w.reachFt,5);
 const actor={heldWeaponHands:{[w.id]:1},shieldHeld:false,conditions:[]} as unknown as Combatant;
 const grip=changeWeaponGrip(actor,w,2)!;
 assert.ok(grip);
 const long=projectOwnedLengthMode({...actor,...grip},w);
 assert.equal(long.reachFt,10);
 assert.equal(long.handsRequired,2);
 assert.ok(!long.traits.some(t=>/^thrown/i.test(t)));
 assert.equal(projectOwnedLengthMode(actor,w),w);
}

import {recordAttackRetaliation,attackRetaliationModifiers,consumeAttackRetaliation} from '../src/lib/rules/integration/monsterDamageHistory';
{
 const source=lookupEquipmentByName('Retribution Axe')!;
 const w=acquiredMundaneWeapon({...starter,source:'builder',feats:[]},source,source.n,'wpn-inv-axe')!;
 const owner={id:'axe-owner',side:'pc',weapons:[w]} as Combatant;
 assert.equal(w.potency,1);
 const first=recordAttackRetaliation(owner,'attacker-a','attacker-a');
 assert.equal(attackRetaliationModifiers(first,w,'attacker-a')[0].value,2);
 const latest=recordAttackRetaliation(first,'attacker-b','attacker-b');
 assert.equal(attackRetaliationModifiers(latest,w,'attacker-a').length,0);
 assert.equal(attackRetaliationModifiers(latest,w,'attacker-b')[0].value,2);
 assert.equal(attackRetaliationModifiers(consumeAttackRetaliation(latest,w.id,'attacker-b'),w,'attacker-b').length,0);
 assert.equal(attackRetaliationModifiers({...latest,weapons:[]},w,'attacker-b').length,0);
}

import {rollWeaponDamage} from '../src/lib/rules/resolution/weaponDamage';
assert.equal(rollWeaponDamage({weaponDice:1,dieSize:1,flat:0,critical:false,strikingDice:1},()=>{throw Error('Fixed damage must not roll dice');}).total,1);
assert.equal(rollWeaponDamage({weaponDice:2,dieSize:1,flat:0,critical:true,strikingDice:2},()=>{throw Error('Fixed damage must not roll dice');}).total,4);

import {combatCarrySettlement,applyCombatCarrySettlement} from '../src/lib/combatCarriedItems';
{
 const source=lookupEquipmentByName('Tricky Pick')!;
 const acquired=addInventoryItem({...starter,source:'builder'},{name:source.n,equipmentSourceId:source.id,category:'weapon',carryState:'stowed'});
 assert.ok(acquired.ok);
 const pick=acquired.sheet.weapons.find(w=>w.equipmentSourceId===source.id)!;
 assert.ok(pick);
 const actor={side:'pc',weapons:[{...pick,damageType:'slashing'}],heldWeaponHands:{[pick.id]:1},shieldHeld:false,carriedItems:[]} as unknown as Combatant;
 const settlement=combatCarrySettlement(actor)!;
 assert.equal(settlement.weaponDamageModes?.[pick.id],'slashing');
 const sheet=applyCombatCarrySettlement(acquired.sheet,settlement);
 assert.equal(sheet.weapons.find(w=>w.id===pick.id)?.damageType,'slashing');
 assert.equal(applyCombatCarrySettlement(acquired.sheet,{...settlement,weaponDamageModes:{foreign:'slashing'}}),acquired.sheet);
}


{
 const source=lookupEquipmentByName('Fortress Plate')!;
 const fighter=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const inventory=[...ensureCharacterInventory(fighter).filter(i=>i.category!=='armor'),{id:'fortress-test',name:source.n,category:'armor' as const,quantity:1,carryState:'worn' as const,equipmentSourceId:source.id}];
 const armored={...fighter,equipment:[source.n],equipmentSourceIds:{[source.n]:source.id},inventory};
 const profile=nativeArmorCheckProfile(armored)!;
 assert.equal(armorInitiativeCandidates(profile,4)[0]?.value,-1);
 assert.equal(armorInitiativeCandidates(profile,3)[0]?.value,-3);
 assert.deepEqual(armorInitiativeCandidates({...profile,sourceId:'equipment:forged'},3),[]);
 assert.deepEqual(armorInitiativeCandidates(nativeArmorCheckProfile({...armored,inventory:inventory.map(i=>i.id==='fortress-test'?{...i,carryState:'stowed' as const}:i)}),3),[]);
}
