import assert from 'node:assert/strict';
import {searchEquipment,lookupEquipmentByName,lookupEquipment} from '../src/lib/equipmentCompendium';
const sword=lookupEquipmentByName('Longsword')!;
assert.equal(sword.priceGp,1);assert.equal(sword.type,'weapon');assert.equal(sword.l,0);assert.equal(lookupEquipment(sword.id)?.n,'Longsword');
assert.equal(lookupEquipmentByName('Steel Shield')?.stats.hardness,5);
assert.equal(lookupEquipmentByName('Healing Potion (Minor)')?.priceGp,4);
assert.ok(searchEquipment({type:'consumable',maxLevel:3}).length>20);
assert.ok(searchEquipment({query:'magical'}).length>100);
assert.ok(searchEquipment().length>4000);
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
