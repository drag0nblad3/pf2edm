import './character-inventory-worn-resistance.cases';
import './character-inventory-talisman.cases';
import './character-inventory-rune.cases';
import './character-inventory-combat.cases';
import { containerCapacityIssue, inventoryStorageOptions, ownsPackRat } from '../src/lib/inventoryContainers';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';
import { setInventoryContainer } from '../src/lib/inventoryState';
import { bindImportedArmorRunes, bindTransferredArmorRunes, verifiedWornRuneCarrier } from '../src/lib/inventoryArmor';
import { reconcileConsumableInventory } from '../src/lib/inventorySynthesis';
import { applyPf2eLevelUp } from '../src/lib/campaigns/characterAdvancement';
import { purchaseInventoryItem, readRecordedWallet, walletCopper } from '../src/lib/characterWallet';
import { lookupEquipmentByName, equipmentUnitPrice } from '../src/lib/equipmentCompendium';
import { availableHands } from '../src/lib/playerEquipmentRules';
import assert from 'node:assert/strict';
import {
  buildCharacterSheetFromDraft,
  createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import { parsePathbuilderJson } from '../src/lib/pathbuilderParser';
import {
  addInventoryItem,
  adjustInventoryQuantity,
  clearDailyInvestments,
  computeBulkTotals,
  computeInventorySummary,
  ensureCharacterInventory,
  formatBulkValue,
  initialHeldEquipmentFromSheet,
  removeInventoryItem,
  setInventoryItemCarryState,
  setInventoryItemInvested,
  setInventoryWornSource} from '../src/lib/inventoryState';
import { resolveWornItemModifier } from '../src/lib/rules/imports/wornItemModifiers';
import type { CharacterSheet, InventoryItemEntry } from '../src/types/pf2e';

// 1. Default inventory synthesis & PF2e 2-hand limit enforcement
{
  const draft = {
    ...createRecommendedDraft('Fighter'),
    name: 'Valen Shieldbearer',
    level: 1,
    primaryWeaponId: 'longsword',
    secondaryWeaponId: 'dagger',
    armorId: 'half_plate',
    shieldId: 'steel_shield'};
  let pc = buildCharacterSheetFromDraft(draft);
  const summary = computeInventorySummary(pc);

  assert.equal(summary.handsUsed, 2, 'Longsword (1H) + Steel Shield (1H) should occupy 2 hands');
  assert.equal(summary.freeHands, 0);

  const dagger = summary.items.find((i) => i.name.toLowerCase().includes('dagger'))!;
  const shield = summary.items.find((i) => i.linkedShield)!;
  const armor = summary.items.find((i) => i.category === 'armor')!;
  assert.ok(dagger && shield && armor);
  assert.equal(dagger.carryState, 'stowed');
  assert.equal(shield.carryState, 'held');
  assert.equal(armor.carryState, 'worn');

  // Cannot draw dagger while both hands are occupied
  const blockedDraw = setInventoryItemCarryState(pc, dagger.id, 'held', 1);
  assert.equal(blockedDraw.ok, false, 'Drawing a 3rd held hand item must be rejected');

  // Stow shield, then draw dagger -> succeeds with 2/2 hands
  const stowedShield = setInventoryItemCarryState(pc, shield.id, 'stowed');
  assert.equal(stowedShield.ok, true);
  pc = stowedShield.sheet;

  const drewDagger = setInventoryItemCarryState(pc, dagger.id, 'held', 1);
  assert.equal(drewDagger.ok, true);
  pc = drewDagger.sheet;

  // Encounter initialization respects saved sheet held loadout (sword + dagger held, shield stowed!)
  const heldForCombat = initialHeldEquipmentFromSheet(pc, pc.weapons);
  assert.equal(heldForCombat.shieldHeld, false);
  assert.equal(heldForCombat.freeHands, 0);
  assert.equal(heldForCombat.heldWeaponHands[dagger.linkedWeaponId!], 1);
}

// 2. Worn slot exclusivity & 10-item daily investment (attunement) limit
{
  let pc = buildCharacterSheetFromDraft(createRecommendedDraft('Rogue'));

  // Add two cloaks (same specific worn slot: worn cloak)
  const addCloak1 = addInventoryItem(pc, {
    name: 'Cloak of Repute',
    category: 'worn',
    carryState: 'stowed',
    wornSlot: 'worn cloak',
    investable: true,
    bulk: 0.1});
  assert.equal(addCloak1.ok, true);
  pc = addCloak1.sheet;

  const addCloak2 = addInventoryItem(pc, {
    name: 'Shadow Cloak',
    category: 'worn',
    carryState: 'stowed',
    wornSlot: 'worn cloak',
    investable: true,
    bulk: 0.1});
  assert.equal(addCloak2.ok, true);
  pc = addCloak2.sheet;

  const cloak1 = ensureCharacterInventory(pc).find((i) => i.name === 'Cloak of Repute')!;
  const cloak2 = ensureCharacterInventory(pc).find((i) => i.name === 'Shadow Cloak')!;

  // Investing a stowed item auto-wears it
  const invest1 = setInventoryItemInvested(pc, cloak1.id, true);
  assert.equal(invest1.ok, true);
  pc = invest1.sheet;
  assert.equal(ensureCharacterInventory(pc).find((i) => i.id === cloak1.id)?.carryState, 'worn');
  assert.equal(ensureCharacterInventory(pc).find((i) => i.id === cloak1.id)?.invested, true);

  // Wearing or investing a second cloak in the same slot is blocked
  const conflictWear = setInventoryItemCarryState(pc, cloak2.id, 'worn');
  assert.equal(conflictWear.ok, false);
  const conflictInvest = setInventoryItemInvested(pc, cloak2.id, true);
  assert.equal(conflictInvest.ok, false);

  // Stowing an invested item automatically uninvests it
  const stowCloak1 = setInventoryItemCarryState(pc, cloak1.id, 'stowed');
  assert.equal(stowCloak1.ok, true);
  pc = stowCloak1.sheet;
  assert.equal(ensureCharacterInventory(pc).find((i) => i.id === cloak1.id)?.invested, false);

  // Test 10-item daily investment cap using generic 'worn' charms/rings
  for (let n = 1; n <= 11; n++) {
    const added = addInventoryItem(pc, {
      name: `Aeon Ring #${n}`,
      category: 'worn',
      carryState: 'worn',
      wornSlot: 'worn',
      investable: true,
      bulk: 0});
    assert.equal(added.ok, true);
    pc = added.sheet;
  }

  const rings = ensureCharacterInventory(pc).filter((i) => i.name.startsWith('Aeon Ring #'));
  assert.equal(computeInventorySummary(pc).investmentsUsed,1,'Removed cloak still consumes one investment today');
  for (let i = 0; i < 9; i++) {
    const res = setInventoryItemInvested(pc, rings[i].id, true);
    assert.equal(res.ok, true, `Investing item #${i + 1} should succeed`);
    pc = res.sheet;
  }
  assert.equal(computeInventorySummary(pc).investedCount, 9);
  assert.equal(computeInventorySummary(pc).investmentsUsed, 10);

  const eleventh = setInventoryItemInvested(pc, rings[9].id, true);
  assert.equal(eleventh.ok, false, 'Investing an 11th item must be blocked by PF2e 10-item limit');

  // Clear daily investments resets count to 0
  pc = clearDailyInvestments(pc);
  assert.equal(computeInventorySummary(pc).investedCount, 0);
  assert.equal(computeInventorySummary(pc).investmentsUsed, 0);
}

// 3. Synchronization with verified Pathbuilder wornItemRules & passive skill bonuses
{
  const rawPb = {
    build: {
      name: 'Nora Scout',
      class: 'Ranger',
      level: 3,
      ancestry: 'Human',
      heritage: 'Versatile Human',
      background: 'Scout',
      keyability: 'dex',
      abilities: { str: 12, dex: 18, con: 14, int: 10, wis: 14, cha: 10 },
      attributes: { ancestryhp: 8, classhp: 10, speed: 25 },
      proficiencies: {
        perception: 4,
        fortitude: 4,
        reflex: 4,
        will: 2,
        survival: 2,
        light: 2,
        unarmored: 2},
      feats: [],
      specials: ['Precision'],
      equipment: [['Coyote Cloak', 1], ['Wayfinder', 1]],
      weapons: [],
      spellCasters: []}};
  let pc = parsePathbuilderJson(rawPb, undefined, undefined, { auditEquipmentWealth: false });
  const baseSurvival = pc.skills.survival.modifier;

  const cloak = ensureCharacterInventory(pc).find((i) => i.name === 'Coyote Cloak')!;
  assert.ok(cloak, 'Coyote Cloak should be present in structured inventory');
  assert.ok(cloak.wornRuleSourceId, 'Coyote Cloak should link to runtime worn-item catalog');

  // Invest Coyote Cloak -> activates wornItemRules and grants +1 item bonus to Survival
  const invested = setInventoryItemInvested(pc, cloak.id, true);
  assert.equal(invested.ok, true);
  pc = invested.sheet;
  assert.ok(pc.wornItemRules?.some((r) => r.sourceId === cloak.wornRuleSourceId && r.invested));
  assert.equal(resolveWornItemModifier(pc, 'survival', baseSurvival).total, baseSurvival + 1);

  // Stow Coyote Cloak -> clears investment and removes wornItemRules bonus
  const stowed = setInventoryItemCarryState(pc, cloak.id, 'stowed');
  assert.equal(stowed.ok, true);
  pc = stowed.sheet;
  assert.equal(pc.wornItemRules?.length ?? 0, 0);
  assert.equal(resolveWornItemModifier(pc, 'survival', baseSurvival).total, baseSurvival);

  // Both overview and inventory source checkboxes use the physical transaction.
  const source=cloak.wornRuleSourceId!;
  const dropped=setInventoryItemCarryState(pc,cloak.id,'dropped');assert.ok(dropped.ok);
  assert.equal(setInventoryWornSource(dropped.sheet,source,true).ok,false);
  const recovered=setInventoryItemCarryState(dropped.sheet,cloak.id,'stowed');assert.ok(recovered.ok);
  const confirmed=setInventoryWornSource(recovered.sheet,source,true);assert.ok(confirmed.ok);
  const item=ensureCharacterInventory(confirmed.sheet).find(i=>i.id===cloak.id)!;
  assert.equal(item.carryState,'worn');assert.equal(item.invested,true);
  assert.equal(computeInventorySummary(confirmed.sheet).investmentsUsed,2);
  assert.equal(resolveWornItemModifier(confirmed.sheet,'survival',baseSurvival).total,baseSurvival+1);
  const disabled=setInventoryWornSource(confirmed.sheet,source,false);assert.ok(disabled.ok);
  assert.equal(resolveWornItemModifier(disabled.sheet,'survival',baseSurvival).total,baseSurvival);
  assert.equal(computeInventorySummary(disabled.sheet).investmentsUsed,2);
  assert.equal(setInventoryWornSource({...disabled.sheet,daily:{...disabled.sheet.daily,investmentsUsed:10}},source,true).ok,false);
  const ambiguous={...disabled.sheet,inventory:ensureCharacterInventory(disabled.sheet).map(i=>i.id===cloak.id?{...i,quantity:2}:i)};
  assert.equal(setInventoryWornSource(ambiguous,source,true).ok,false);
}

// 4. PF2e Bulk math (10L = 1 Bulk, dropped excluded, Encumbered = 5+STR, Max = 10+STR)
{
  const items: InventoryItemEntry[] = [
    { id: '1', name: 'Half Plate', quantity: 1, category: 'armor', carryState: 'worn', bulk: 3 },
    { id: '2', name: 'Greatsword', quantity: 1, category: 'weapon', carryState: 'held', hands: 2, bulk: 2 },
    { id: '3', name: 'Daggers', quantity: 9, category: 'weapon', carryState: 'stowed', bulk: 0.1 },
    { id: '4', name: 'Dropped Barrel', quantity: 1, category: 'other', carryState: 'dropped', bulk: 8 },
  ];
  // 3 + 2 + 9L = 5 Bulk, 9L -> NOT encumbered for STR +0 (limit 5)
  const b1 = computeBulkTotals(items, 0);
  assert.equal(b1.totalBulk, 5);
  assert.equal(b1.remainderLight, 9);
  assert.equal(b1.encumberedLimit, 5);
  assert.equal(b1.maxBulk, 10);
  assert.equal(b1.isEncumbered, false);

  // Adding 1 more L tips 10L -> +1 Bulk (6 Bulk > 5 -> Encumbered!)
  const b2 = computeBulkTotals(
    [...items, { id: '5', name: 'Torch', quantity: 1, category: 'held', carryState: 'stowed', bulk: 0.1 }],
    0
  );
  assert.equal(b2.totalBulk, 6);
  assert.equal(b2.remainderLight, 0);
  assert.equal(b2.isEncumbered, true);
  assert.equal(b2.isOverloaded, false);
  assert.equal(formatBulkValue(0.1), 'L');
  assert.equal(formatBulkValue(0), '-');
}

// 5. Add, adjust quantity, and remove keep legacy sheet.equipment synchronized
{
  let pc = buildCharacterSheetFromDraft(createRecommendedDraft('Cleric'));
  const originalTorches = ensureCharacterInventory(pc).filter(i=>i.name==='Torch');
  const added = addInventoryItem(pc, { name: 'Torch', quantity: 2, bulk: 0.1, carryState: 'stowed' });
  assert.equal(added.ok, true);
  pc = added.sheet;
  assert.ok(pc.equipment.some((e) => e.includes('Torch (×2)')));

  const torch = ensureCharacterInventory(pc).find(i=>i.name==='Torch'&&!originalTorches.some(t=>t.id===i.id))!;
  assert.ok(torch);
  pc = adjustInventoryQuantity(pc, torch.id, 1);
  assert.ok(pc.equipment.some((e) => e.includes('Torch (×3)')));

  pc = removeInventoryItem(pc, torch.id);
  assert.deepEqual(ensureCharacterInventory(pc).filter(i=>i.name==='Torch').map(i=>[i.id,i.quantity]),originalTorches.map(i=>[i.id,i.quantity]));
}

console.log('Character inventory (held / worn / invested / bulk) tests passed');

// Distinct identical names remain independently addressable, even after deletion.
{
  let pc = buildCharacterSheetFromDraft(createRecommendedDraft('Cleric'));
  const first = addInventoryItem(pc, {name:'Audit Rope', quantity:2});
  assert.ok(first.ok); pc=first.sheet;
  const second = addInventoryItem(pc, {name:'Audit Rope', quantity:4});
  assert.ok(second.ok); pc=second.sheet;
  const ropes=ensureCharacterInventory(pc).filter(i=>i.name==='Audit Rope');
  assert.equal(ropes.length,2); assert.notEqual(ropes[0].id,ropes[1].id);
  pc=adjustInventoryQuantity(pc,ropes[1].id,1);
  assert.deepEqual(pc.equipment.filter(n=>n.startsWith('Audit Rope')), ['Audit Rope (×2)','Audit Rope (×5)']);
  pc=removeInventoryItem(pc,ropes[0].id);
  assert.deepEqual(ensureCharacterInventory(pc).filter(i=>i.name==='Audit Rope').map(i=>[i.id,i.quantity]),[[ropes[1].id,5]]);
  assert.equal(setInventoryItemInvested(pc,ropes[1].id,true).ok,false);
}

{
  const pc = buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'greatsword',secondaryWeaponId:'',shieldId:'none'});
  const item = ensureCharacterInventory(pc).find(i=>i.linkedWeaponId==='wpn-b-greatsword');
  assert.ok(item);
  assert.equal(setInventoryItemCarryState(pc,item.id,'held',1).ok,false);
  assert.equal(setInventoryItemCarryState(pc,item.id,'held',0).ok,false);
}

// An explicitly held nonweapon reserves a hand during encounter projection.
{
  const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
  const added=addInventoryItem(base,{name:'Audit Lantern',category:'held',carryState:'held',hands:1});
  assert.ok(added.ok);
  const held=initialHeldEquipmentFromSheet(added.sheet,added.sheet.weapons);
  assert.equal(held.freeHands,0);
  assert.equal(Object.values(held.heldItemHands??{}).reduce((a,b)=>a+b,0),1);
  assert.equal(availableHands(held),0);
}

// Mundane armor mutations alter AC using known proficiency, never an inferred rune grant.
{
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'full_plate'});
  const plate=ensureCharacterInventory(pc).find(i=>i.category==='armor');
  assert.ok(plate);
  const unarmored=setInventoryItemCarryState(pc,plate.id,'stowed');
  assert.ok(unarmored.ok);
  const rank=pc.sheetDetails?.proficiencies?.armor?.unarmored;
  assert.notEqual(rank,undefined);
  assert.equal(unarmored.sheet.ac,10+pc.attributes.dex+(rank?pc.level+rank:0));
  const reworn=setInventoryItemCarryState(unarmored.sheet,plate.id,'worn');
  assert.ok(reworn.ok); assert.equal(reworn.sheet.ac,pc.ac);
  assert.equal(setInventoryItemCarryState({...pc,armorPotency:1,ac:pc.ac+1},plate.id,'stowed').ok,false);
}

// A second physical weapon has its own executable profile and no free runes.
{
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
  const rec=lookupEquipmentByName('Dagger');assert.ok(rec);
  const added=addInventoryItem(pc,{name:'Dagger',equipmentSourceId:rec.id,carryState:'stowed'});assert.ok(added.ok);
  const entry=ensureCharacterInventory(added.sheet).find(i=>i.name==='Dagger');assert.ok(entry?.linkedWeaponId);
  const weapon=added.sheet.weapons.find(w=>w.id===entry.linkedWeaponId);assert.ok(weapon);
  assert.equal(weapon.potency,0);assert.equal(weapon.striking,0);assert.equal(weapon.damageDice,1);
  assert.equal(weapon.equipmentSourceId,rec.id);
  const next=addInventoryItem(added.sheet,{name:'Dagger',equipmentSourceId:rec.id,carryState:'stowed'});assert.ok(next.ok);
  assert.equal(new Set(next.sheet.weapons.filter(w=>w.name==='Dagger').map(w=>w.id)).size,2);
}

{
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),shieldId:'none'});
  const record=lookupEquipmentByName('Dagger');assert.ok(record);
  const input={name:record.n,equipmentSourceId:record.id,quantity:1,carryState:'stowed' as const};
  assert.equal(purchaseInventoryItem(pc,input).ok,false);
  const funded={...pc,sheetDetails:{...pc.sheetDetails,currency:{pp:0,gp:10,sp:0,cp:0}}};
  const result=purchaseInventoryItem(funded,input);assert.ok(result.ok);
  assert.equal(walletCopper(readRecordedWallet(result.sheet.sheetDetails?.currency)!),1000-Math.round(equipmentUnitPrice(record)!*100));
  assert.equal(funded.sheetDetails.currency.gp,10);
  assert.equal(purchaseInventoryItem(funded,{...input,equipmentSourceId:'unknown'}).ok,false);
  assert.equal(readRecordedWallet({gp:0}),undefined);
}

{
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'full_plate',shieldId:'none'});
  const rec=lookupEquipmentByName('Dagger');assert.ok(rec);
  const acquired=addInventoryItem(pc,{name:rec.n,equipmentSourceId:rec.id,carryState:'stowed'});assert.ok(acquired.ok);
  const item=acquired.sheet.weapons.find(w=>w.id.startsWith('wpn-inv-'));assert.ok(item);
  const next=applyPf2eLevelUp(acquired.sheet),w=next.weapons.find(w=>w.id===item.id);assert.ok(w);
  assert.equal(w.attackBonus,item.attackBonus+1);
  assert.equal(w.potency,0);assert.equal(w.damageDice,1);
  assert.equal(next.sheetDetails?.proficiencies?.armor?.heavy,pc.sheetDetails?.proficiencies?.armor?.heavy);
  assert.equal(next.sheetDetails?.proficiencies?.perception,pc.sheetDetails?.proficiencies?.perception);
  assert.equal(next.levelHistory?.at(-1)?.level,2);
}

// Consuming the last linked potion removes the label, not a separate same-name item.
{
  const base=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric'));
  const sample={id:'audit-potion',name:'Healing Potion (Minor)',quantity:2,usedThisSession:0,category:'potion'} as CharacterSheet['consumables'][number];
  const pc={...base,consumables:[sample],equipment:[...base.equipment,'Healing Potion (Minor) (×2)']};
  const one=reconcileConsumableInventory(pc,[{...sample,quantity:1}]);
  assert.equal(ensureCharacterInventory(one).find(i=>i.linkedConsumableId===sample.id)?.quantity,1);
  assert.ok(one.equipment.includes(sample.name));
  const empty=reconcileConsumableInventory(one,[]);
  assert.ok(!ensureCharacterInventory(empty).some(i=>i.name===sample.name));
  assert.ok(!empty.equipment.includes(sample.name));
}

// A transferred rune stays etched on its own armor when that armor is stowed.
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'full_plate'});
 const carrier=verifiedWornRuneCarrier(pc);assert.ok(carrier);
 const enchanted=bindTransferredArmorRunes(pc,{...pc,armorPotency:1,ac:pc.ac+1});
 assert.equal(verifiedWornRuneCarrier(enchanted)?.armorRunes?.potency,1);
 const stowed=setInventoryItemCarryState(enchanted,carrier.id,'stowed');assert.ok(stowed.ok);
 assert.equal(stowed.sheet.armorPotency,0);
 assert.equal(ensureCharacterInventory(stowed.sheet).find(i=>i.id===carrier.id)?.armorRunes?.potency,1);
 const again=setInventoryItemCarryState(stowed.sheet,carrier.id,'worn');assert.ok(again.ok);
 assert.equal(again.sheet.ac,enchanted.ac);assert.equal(again.sheet.armorPotency,1);
}

{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),armorId:'full_plate'});
 const pc:CharacterSheet={...base,source:'pathbuilder',armorPotency:1,armorResilient:0,ac:base.ac+1,inventory:base.inventory?.map(i=>({...i,armorRunes:undefined}))};
 const raw={level:1,armor:[{name:'Full Plate',worn:true,pot:1,res:''}]};
 const bound=bindImportedArmorRunes(pc,raw);
 assert.equal(verifiedWornRuneCarrier(bound)?.armorRunes?.potency,1);
 assert.strictEqual(bindImportedArmorRunes(pc,{...raw,level:2}),pc);
 assert.strictEqual(bindImportedArmorRunes(pc,{...raw,armor:[...raw.armor,...raw.armor]}),pc);
}

{
 let pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const bag=addInventoryItem(pc,{name:'Audit Bag',category:'container',carryState:'stowed',bulk:0.1});assert.ok(bag.ok);pc=bag.sheet;
 const rope=addInventoryItem(pc,{name:'Audit Rope',carryState:'stowed',bulk:1});assert.ok(rope.ok);pc=rope.sheet;
 const items=ensureCharacterInventory(pc),container=items.find(i=>i.name==='Audit Bag')!,item=items.find(i=>i.name==='Audit Rope')!;
 const packed=setInventoryContainer(pc,item.id,container.id);assert.ok(packed.ok);
 assert.equal(ensureCharacterInventory(packed.sheet).find(i=>i.id===item.id)?.containerId,container.id);
 assert.equal(setInventoryItemCarryState(packed.sheet,container.id,'dropped').ok,false);
 assert.strictEqual(removeInventoryItem(packed.sheet,container.id),packed.sheet);
 assert.equal(setInventoryContainer(packed.sheet,container.id,container.id).ok,false);
 assert.equal(computeInventorySummary(packed.sheet).bulk.totalBulk,computeInventorySummary(pc).bulk.totalBulk);
 const unpacked=setInventoryContainer(packed.sheet,item.id);assert.ok(unpacked.ok);
 assert.equal(setInventoryItemCarryState(unpacked.sheet,container.id,'dropped').ok,true);
}

// Pack Rat: half again as much in a mundane container, through the roster's own packing.
{
 const made=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter')),bag={id:'bag',name:'Backpack',equipmentSourceId:'equipment:3lgwjrFEsQVKzhh7',quantity:1,category:'container',carryState:'worn',bulk:0} as InventoryItemEntry;
 const cargo=(bulk:number)=>({id:'cargo',name:'Cargo',quantity:1,category:'other',carryState:'stowed',bulk}) as InventoryItemEntry;
 const packs=(pc:CharacterSheet,bulk:number)=>setInventoryContainer({...pc,equipment:[],consumables:[],weapons:[],inventory:[bag,cargo(bulk)]},'cargo','bag').ok;
 const rat:CharacterSheet={...made,ancestry:'Ratfolk',heritage:'Deep Rat',feats:[{...classifyImportedFeat('Pack Rat','Ancestry',1),slot:'Level 1 Ancestry'}]};
 assert.deepEqual([packs(made,4),packs(made,5)],[true,false]);
 assert.deepEqual([packs(rat,6),packs(rat,7)],[true,false]);
 assert.ok(inventoryStorageOptions([bag],ownsPackRat(rat))[0].label.endsWith('/ 6 Bulk'));
}

// Exact reviewed source container capacity and relief; unpacked objects retain full Bulk.
{
 const backpack:InventoryItemEntry={id:'bag',name:'Backpack',equipmentSourceId:'equipment:3lgwjrFEsQVKzhh7',quantity:1,category:'container',carryState:'worn',bulk:0};
 const cargo:InventoryItemEntry={id:'cargo',name:'Cargo',quantity:1,category:'other',carryState:'stowed',bulk:4,containerId:'bag'};
 assert.equal(computeBulkTotals([backpack,cargo],0).totalBulk,2);
 assert.equal(computeBulkTotals([{...backpack,carryState:'stowed'},cargo],0).totalBulk,4);
 assert.equal(computeBulkTotals([{...backpack,carryState:'stowed'},cargo],0).remainderLight,1);
 assert.ok(containerCapacityIssue([backpack,{...cargo,bulk:5}],'bag'));
 const pouch={...backpack,name:'Spacious Pouch (Type I)',equipmentSourceId:'equipment:jaEEvuQ32GjAa8jy',bulk:1};
 assert.equal(computeBulkTotals([pouch,{...cargo,bulk:25}],0).totalBulk,1);
 assert.equal(computeBulkTotals([pouch,{...cargo,bulk:26}],0).totalBulk,27);
}




import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {isNativeDrinkConsumable} from '../src/lib/rules/integration/healingConsumableAdmission';

// Purchase/ordinary Add Item must create the same stock used by combat, not
// a separate inert physical item. One drawn dose leaves the remainder stowed.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 for(const [suffix,category,formula] of [
  ['ktjFOp3U0wQD9t0Z','elixir',undefined],
  ['ByaYlK0QmnqEbCE2','potion',undefined],
  ['2RuepCemJhrpKKao','potion','1d8'],
  ['hDLbR56Id2OtU318','elixir','1d6'],
  ['fTQ5e4utVfgtXV1e','other','1d8'],
 ] as const){
  const source=lookupEquipment('equipment:'+suffix)!;
  const result=addInventoryItem(base,{name:source.n,equipmentSourceId:source.id,quantity:2,carryState:'stowed'});
  assert.ok(result.ok);
  const dose=result.sheet.consumables.find(d=>!base.consumables.some(old=>old.id===d.id))!;
  assert.equal(dose.category,category);assert.equal(dose.healFormula,formula);
  assert.ok(isNativeDrinkConsumable(dose));
  assert.equal(dose.quantity,2);
  const item=ensureCharacterInventory(result.sheet).find(i=>i.linkedConsumableId===dose.id)!;
  assert.equal(item.equipmentSourceId,source.id);assert.equal(item.quantity,2);
  assert.equal(ordinaryCombatItems(result.sheet).find(i=>i.consumableId===dose.id)?.drawAllowed,true);
  assert.equal(addInventoryItem(base,{name:source.n,equipmentSourceId:source.id,carryState:'worn'}).ok,false);
 }
 // Surging Serum now uses the reviewed counteract dose contract.
 const serum=lookupEquipment('equipment:1TWHN8RbimPVXM0U')!;
 const result=addInventoryItem(base,{name:serum.n,equipmentSourceId:serum.id});
 assert.ok(result.ok);assert.equal(result.sheet.consumables.length,base.consumables.length+1);
 const dose=result.sheet.consumables.find(d=>!base.consumables.some(old=>old.id===d.id))!;
 assert.equal(dose.equipmentSourceId,serum.id);assert.ok(isNativeDrinkConsumable(dose));
}

import './character-inventory-aeon-stone.cases';

// Acquisition into a chosen container uses the same capacity and identity checks as repacking.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Rogue'));
 const bag=addInventoryItem(pc,{name:'Backpack',equipmentSourceId:'equipment:3lgwjrFEsQVKzhh7',category:'container',carryState:'stowed',bulk:0.1});assert.ok(bag.ok);
 const parent=bag.sheet.inventory!.findLast(i=>i.equipmentSourceId==='equipment:3lgwjrFEsQVKzhh7')!;
 const packed=addInventoryItem(bag.sheet,{name:'Storage test cargo',category:'other',carryState:'stowed',bulk:4,containerId:parent.id});assert.ok(packed.ok);
 assert.equal(ensureCharacterInventory(packed.sheet).find(i=>i.name==='Storage test cargo')?.containerId,parent.id);
 assert.equal(addInventoryItem(packed.sheet,{name:'Extra cargo',category:'other',bulk:0.1,carryState:'stowed',containerId:parent.id}).ok,false);
 assert.equal(addInventoryItem(bag.sheet,{name:'Invalid cargo',category:'other',bulk:1,carryState:'stowed',containerId:'missing'}).ok,false);
 assert.equal(addInventoryItem(bag.sheet,{name:'Second bag',category:'container',bulk:0.1,carryState:'stowed',containerId:parent.id}).ok,false);
 assert.ok(!ensureCharacterInventory(bag.sheet).some(i=>i.name==='Storage test cargo'));
}

// Non-invested worn equipment adjusts both real HP values exactly once.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4));
 const wounded={...base,currentHp:base.maxHp-6,tempHp:3};
 const id='equipment:AhvjU4QbinWPM9t3';
 const acquired=addInventoryItem(wounded,{name:'Belt of Good Health',equipmentSourceId:id,carryState:'stowed'});
 assert.ok(acquired.ok);
 const belt=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===id)!;
 assert.equal(belt.investable,false);
 const worn=setInventoryItemCarryState(acquired.sheet,belt.id,'worn');assert.ok(worn.ok);
 assert.equal(worn.sheet.maxHp,base.maxHp+4);
 assert.equal(worn.sheet.currentHp,wounded.currentHp+4);
 assert.equal(worn.sheet.tempHp,3);
 const repeated=setInventoryItemCarryState(worn.sheet,belt.id,'worn');assert.ok(repeated.ok);
 assert.equal(repeated.sheet.maxHp,worn.sheet.maxHp);
 assert.equal(repeated.sheet.currentHp,worn.sheet.currentHp);
 const stowed=setInventoryItemCarryState(worn.sheet,belt.id,'stowed');assert.ok(stowed.ok);
 assert.equal(stowed.sheet.maxHp,base.maxHp);assert.equal(stowed.sheet.currentHp,wounded.currentHp);
 const removed=removeInventoryItem(worn.sheet,belt.id);assert.equal(removed.maxHp,base.maxHp);assert.equal(removed.currentHp,wounded.currentHp);
 const wornAtPurchase=addInventoryItem(wounded,{name:'Belt of Good Health',equipmentSourceId:id,carryState:'worn'});assert.ok(wornAtPurchase.ok);
 assert.equal(wornAtPurchase.sheet.maxHp,base.maxHp+4);
 assert.equal(clearDailyInvestments(worn.sheet).maxHp,worn.sheet.maxHp);
 const rebuilt=preserveCampaignCharacterState(worn.sheet,base);
 assert.equal(rebuilt.maxHp,base.maxHp+4);assert.equal(rebuilt.currentHp,wounded.currentHp+4);
 assert.equal(rebuilt.wornEquipmentHpBonus,4);
 assert.equal(setInventoryItemCarryState({...worn.sheet,currentHp:3},belt.id,'stowed').ok,false);
}

import {preserveCampaignCharacterState} from '../src/lib/characterSync';
