import {executeFundamentalRuneTransfer,formatWeaponNameWithRunes} from '../src/lib/runeTransfer';
import {createCampaignState} from '../src/data/campaigns/factory';
import './character-inventory-combat.cases';
import { inventoryEncumbrance} from '../src/lib/inventoryEncumbrance';
import { containerCapacityIssue } from '../src/lib/inventoryContainers';
import { setInventoryContainer } from '../src/lib/inventoryState';
import { bindImportedArmorRunes, bindTransferredArmorRunes, verifiedWornRuneCarrier } from '../src/lib/inventoryArmor';
import { reconcileConsumableInventory } from '../src/lib/inventorySynthesis';
import { applyPf2eLevelUp } from '../src/lib/campaigns/characterAdvancement';
import { purchaseInventoryItem, readRecordedWallet, walletCopper } from '../src/lib/characterWallet';
import { lookupEquipmentByName, equipmentUnitPrice } from '../src/lib/equipmentCompendium';
import { resolveEquipmentReference } from '../src/lib/equipmentCompendium';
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
  const added = addInventoryItem(pc, { name: 'Torch', quantity: 2, bulk: 0.1, carryState: 'stowed' });
  assert.equal(added.ok, true);
  pc = added.sheet;
  assert.ok(pc.equipment.some((e) => e.includes('Torch (×2)')));

  const torch = ensureCharacterInventory(pc).find((i) => i.name === 'Torch')!;
  pc = adjustInventoryQuantity(pc, torch.id, 1);
  assert.ok(pc.equipment.some((e) => e.includes('Torch (×3)')));

  pc = removeInventoryItem(pc, torch.id);
  assert.ok(!pc.equipment.some((e) => e.includes('Torch')));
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
