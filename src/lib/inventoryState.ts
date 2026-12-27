import {ownsBlessedShield,projectBlessedShield,withoutBlessing} from './rules/progression/champion';
import {isAeonStone,socketPairs} from './aeonStoneSockets';
import {compiledMutagen,mutagenSkillRule} from './rules/effects/compiledMutagens';
import {affixedTalismanStock,isAffixed} from './rules/integration/talismanStock';
import {reviewedOrdinaryDoseStock} from './rules/integration/healingConsumableAdmission';
import {energyProfile,createdEnergyChoice} from './rules/integration/energyMutagenProfiles';
import {createdMutagenChoice} from './rules/integration/temporaryMutagenSkills';
import type {ConsumableItem} from '../types/pf2e';
import {compiledSnareStock} from './rules/effects/compiledSnares';
import {compiledLightStock,compiledLight} from './rules/effects/compiledLights';
import {isReplacedAdventuringGear} from '../data/campaigns/adventurersKit';
import {torchStock} from './torchStock';
import {TORCH_SOURCE} from './rules/integration/illumination';
import {mundaneArmorRecord,specificArmorRecord} from './equipmentCompendium';
import { characterBulkProjection } from './inventoryEncumbrance';
import { containerCapacityIssue, containerReservedCapacityIssue, containerRule, ownedDrinkStack, ownsPackRat } from './inventoryContainers';
import { equipmentUnitPrice, isPublishedSplashVial, lookupEquipmentByName, resolveEquipmentReference } from './equipmentCompendium';
import { publishedBombItem } from './alchemistClass';
import { acquiredMundaneWeapon, acquiredShield, unplayedItemNote, weaponTrainingNote } from './inventoryWeapon';
import { HANDWRAPS_SOURCE_ID } from './rules/integration/handwrapsRunes';
import { reconcileWornArmor } from './inventoryArmor';
import {reconcileWornVitality} from './inventoryVitality';
import { weaponHands, weaponGripTraits } from './playerEquipmentRules';
import {
  ownedWornItemSources,
  activeInvestmentCount,
  investmentBudgetUsed,
  recordInvestmentSpend,
  setWornItemRule,
} from './rules/imports/wornItemModifiers';
import {
  MAX_HELD_HANDS,
  MAX_INVESTED_ITEMS,
  computeBulkTotals,
  reconcileConsumableInventory,
  ensureCharacterInventory,
  formatBulkValue,
  formatEquipmentString,
  formatUsageSlot,
  inferCategoryFromRecord,
  inferHandsFromUsage,
  initialHeldEquipmentFromSheet,
  isSpecificWornSlot,
  normItemName,
  parseCompendiumBulk,
  stripItemRunes,
  type InventoryBulkSummary,
} from './inventorySynthesis';
import type {
  CharacterSheet,
  InventoryItemCategory,
  InventoryItemEntry,
  ItemCarryState,
} from '../types/pf2e';

export {
  MAX_HELD_HANDS,
  MAX_INVESTED_ITEMS,
  computeBulkTotals,
  ensureCharacterInventory,
  formatBulkValue,
  formatUsageSlot,
  initialHeldEquipmentFromSheet,
  parseCompendiumBulk,
  type InventoryBulkSummary,
};

import {computeInventorySummary} from './inventorySummary';
export {computeInventorySummary,type InventorySummary} from './inventorySummary';

export type InventoryMutationResult =
  | { ok: true; sheet: CharacterSheet }
  | { ok: false; reason: string };

function reconcileWornEquipment(previous:CharacterSheet,next:CharacterSheet):InventoryMutationResult{
 const armor=reconcileWornArmor(previous,next);
 return armor.ok?reconcileWornVitality(previous,armor.sheet):armor;
}

/** Carrying a second shield: the sheet's shield is the one in use, and the other
 * keeps its own Hit Points on its inventory entry until it is taken up. */
function takeUpShield(sheet:CharacterSheet,items:InventoryItemEntry[],target:InventoryItemEntry):CharacterSheet|undefined{
  const next=target.spareShield??acquiredShield(resolveEquipmentReference(target.equipmentSourceId,[target.name],'shield'),target.name);
  if(!next||!sheet.shield||target.quantity!==1)return;
  const spare=withoutBlessing(sheet.shield);
  return {...sheet,shield:ownsBlessedShield(sheet)?projectBlessedShield(next,sheet.level):next,
    inventory:items.map(i=>i.id===target.id?{...i,linkedShield:true,spareShield:undefined,hands:1}:i.linkedShield?{...i,linkedShield:undefined,spareShield:spare,carryState:'stowed'}:i)};
}
export function setInventoryItemCarryState(
  sheet: CharacterSheet,
  itemId: string,
  nextState: ItemCarryState,
  nextHands?: 0 | 1 | 2
): InventoryMutationResult {
  const items = ensureCharacterInventory(sheet);
  const target = items.find((i) => i.id === itemId);
  if (!target) return { ok: false, reason: 'Item not found in character inventory.' };
  if(isAffixed(target))return {ok:false,reason:'Remove it from its weapon or armor before moving it independently.'};

  if(nextState==='held'&&target.category==='shield'&&!target.linkedShield&&sheet.shield){
    const swapped=takeUpShield(sheet,items,target);
    if(swapped)return setInventoryItemCarryState(swapped,itemId,'held',1);
  }
  if(nextState!==target.carryState&&(target.aeonSocketId||items.some(i=>i.aeonSocketId===itemId)))return {ok:false,reason:'Unsocket the aeon stone before changing its carry state.'};
  if(nextState==='dropped'&&items.some(i=>i.containerId===itemId))return {ok:false,reason:'Empty this container before dropping it.'};
  const drink=ownedDrinkStack(sheet,target);
  const desiredHands = nextHands ?? target.hands ?? 1;
  if(drink&&nextState==='held'&&desiredHands!==1)return {ok:false,reason:'A drawn drink dose requires one hand.'};
  if(drink&&nextState==='worn')return {ok:false,reason:'Hold or stow a drink dose rather than wearing it.'};
  if(drink&&target.containerId&&target.quantity>1&&nextState==='held'){
   const parents=items.filter(i=>i.id===target.containerId),parent=parents[0];
   if(parents.length!==1||!containerRule(parent)||parent.carryState==='dropped'||parent.containerId||containerCapacityIssue(items.map(i=>i.id===itemId?{...i,carryState:'stowed' as const}:i),parent.id,ownsPackRat(sheet)))return {ok:false,reason:'Resolve the packed drink container and its capacity before drawing a dose.'};
  }
  if (nextState === 'held') {
    const weapon = sheet.weapons.find(w => w.id === target.linkedWeaponId);
    if (weapon) {
      const minimum = weaponHands(weapon), grip = weaponGripTraits(weapon);
      if (desiredHands < minimum || desiredHands > minimum && !(minimum===1 && (grip.twoHand || grip.fatalAim))) return {ok:false,reason:'That grip is not supported by this weapon.'};
    } else if (target.linkedShield && desiredHands !== 1) return {ok:false,reason:'A shield requires one hand.'};
    else if (!target.linkedShield && !weapon && desiredHands === 0) return {ok:false,reason:'A held item requires a hand.'};
  }
  if (nextState === 'held' && desiredHands > 0) {
    const otherHeldHands = items
      .filter((i) => i.id !== itemId && i.carryState === 'held')
      .reduce((sum, i) => sum + (i.hands ?? 1), 0);
    if (otherHeldHands + desiredHands > MAX_HELD_HANDS) {
      return {
        ok: false,
        reason: `Not enough free hands (${otherHeldHands}/${MAX_HELD_HANDS} hands occupied). Stow or drop a held item first.`,
      };
    }
  }

  if (nextState === 'worn' && isSpecificWornSlot(target.wornSlot)) {
    const conflict = items.find(
      (i) =>
        i.id !== itemId &&
        i.carryState === 'worn' &&
        isSpecificWornSlot(i.wornSlot) &&
        i.wornSlot!.toLowerCase() === target.wornSlot!.toLowerCase()
    );
    if (conflict) {
      return {
        ok: false,
        reason: `Worn slot conflict (${target.wornSlot}): already wearing ${conflict.name}. Stow or remove it first.`,
      };
    }
  }

  const keepInvested = nextState === 'worn' || (isAeonStone(target)||!!target.linkedWeaponId)&&nextState!=='dropped' ? Boolean(target.invested) : false;
  const nextItems = items.map((i) =>
    i.id === itemId
      ? { ...i, carryState: nextState, containerId:nextState==='stowed'||nextState==='held'&&drink&&target.quantity>1?i.containerId:undefined, ...(nextState === 'held' ? { hands: desiredHands } : {}), invested: keepInvested }
      : i
  );

  const capacityIssue=target.category==='container'?containerReservedCapacityIssue(nextItems,target.id,ownsPackRat(sheet)):target.containerId&&nextState==='stowed'?containerCapacityIssue(nextItems,target.containerId,ownsPackRat(sheet)):undefined;
  if(capacityIssue)return {ok:false,reason:capacityIssue};
  let nextSheet: CharacterSheet = { ...sheet, inventory: nextItems };
  if (target.wornRuleSourceId && sheet.passiveItemBase === 'pathbuilder-skill-perception-v1') {
    if (nextState !== 'worn') nextSheet = setWornItemRule(nextSheet, target.wornRuleSourceId, false, false);
    else if (!target.investable||keepInvested) nextSheet = setWornItemRule(nextSheet, target.wornRuleSourceId, true, false);
  }
  const armorResult = reconcileWornEquipment(sheet,nextSheet);
  if (!armorResult.ok) return armorResult;
  return { ok: true, sheet: recordInvestmentSpend(sheet,armorResult.sheet,0,computeInventorySummary(sheet).investedCount) };
}

export function setInventoryItemInvested(
  sheet: CharacterSheet,
  itemId: string,
  invested: boolean
): InventoryMutationResult {
  const summary = computeInventorySummary(sheet);
  const target = summary.items.find((i) => i.id === itemId);
  if (!target) return { ok: false, reason: 'Item not found in character inventory.' };

  const pair=socketPairs(summary.items).find(p=>p.host.id===itemId||p.stone.id===itemId);
  if(pair){
    const was=!!pair.host.invested&&!!pair.stone.invested;
    if(!!pair.host.invested!==!!pair.stone.invested)return {ok:false,reason:'Resolve inconsistent socket investment first.'};
    if(invested&&!was&&summary.investmentsUsed>=MAX_INVESTED_ITEMS)return {ok:false,reason:'Daily investment limit reached.'};
    const nextItems=summary.items.map(i=>i.id===pair.host.id||i.id===pair.stone.id?{...i,invested}:i);
    let next={...sheet,inventory:nextItems};
    if(pair.stone.wornRuleSourceId&&sheet.passiveItemBase==='pathbuilder-skill-perception-v1')next={...setWornItemRule(next,pair.stone.wornRuleSourceId,invested,false),inventory:nextItems};
    return {ok:true,sheet:recordInvestmentSpend(sheet,next,Number(invested&&!was),summary.investedCount)};
  }
  if(target.aeonSocketId||summary.items.some(i=>i.aeonSocketId===itemId))return {ok:false,reason:'Resolve invalid socket relationship before investing.'};
  if (invested) {
    if (!target.investable && !target.invested) return { ok: false, reason: 'Item has no recorded investment eligibility.' };
    if (target.carryState === 'dropped') {
      return { ok: false, reason: 'Cannot invest a dropped item. Pick it up and wear it first.' };
    }
    const alreadyInvested = Boolean(target.invested && (target.carryState === 'worn'||isAeonStone(target)||!!target.linkedWeaponId));
    if (!alreadyInvested && summary.investmentsUsed >= MAX_INVESTED_ITEMS) {
      return {
        ok: false,
        reason: `Daily investment limit reached (${summary.investmentsUsed}/${MAX_INVESTED_ITEMS}). Available again after daily preparations.`,
      };
    }
    if (target.carryState !== 'worn' && isSpecificWornSlot(target.wornSlot)) {
      const conflict = summary.items.find(
        (i) =>
          i.id !== itemId &&
          i.carryState === 'worn' &&
          isSpecificWornSlot(i.wornSlot) &&
          i.wornSlot!.toLowerCase() === target.wornSlot!.toLowerCase()
      );
      if (conflict) {
        return {
          ok: false,
          reason: `Cannot wear & invest ${target.name}: ${target.wornSlot} is occupied by ${conflict.name}.`,
        };
      }
    }
  }

  const nextItems = summary.items.map((i) =>
    i.id === itemId
      ? {
          ...i,
          invested,
          investable: invested ? true : i.investable,
          // A weapon is invested where it is carried, and works while wielded.
          carryState: invested && !i.linkedWeaponId ? ('worn' as ItemCarryState) : i.carryState,
          containerId:invested?undefined:i.containerId,
          wornSlot: invested && !i.wornSlot && !i.linkedWeaponId ? 'worn' : i.wornSlot,
        }
      : i
  );

  let nextSheet: CharacterSheet = { ...sheet, inventory: nextItems };
  if (target.wornRuleSourceId && sheet.passiveItemBase === 'pathbuilder-skill-perception-v1') {
    const synced = setWornItemRule(nextSheet, target.wornRuleSourceId, invested, false);
    nextSheet = { ...synced, inventory: nextItems };
  }
  const spend = Number(invested && !target.invested);
  const armorResult = reconcileWornEquipment(sheet,nextSheet);
  if (!armorResult.ok) return armorResult;
  return { ok: true, sheet: recordInvestmentSpend(sheet,armorResult.sheet,spend,summary.investedCount) };
}

/** The legacy source checkbox is a view of the same physical inventory
 * transaction. Never activate a dropped or ambiguous item by its name alone. */
export function setInventoryWornSource(sheet:CharacterSheet,sourceId:string,enabled:boolean):InventoryMutationResult {
  if(sheet.passiveItemBase!=='pathbuilder-skill-perception-v1')return {ok:false,reason:'Item bonus provenance is not verified.'};
  const source=ownedWornItemSources(sheet).find(s=>s.id===sourceId);
  const matches=ensureCharacterInventory(sheet).filter(i=>i.wornRuleSourceId===sourceId&&i.quantity>0);
  if(!source||matches.length!==1||matches[0].quantity!==1)return {ok:false,reason:'Resolve the exact owned item in inventory before changing its bonus.'};
  const item=matches[0];
  if(enabled&&item.carryState==='dropped')return {ok:false,reason:'Pick up the dropped item before wearing or investing it.'};
  const result=source.invested
    ? setInventoryItemInvested(sheet,item.id,enabled)
    : setInventoryItemCarryState(sheet,item.id,enabled?'worn':'stowed');
  if(!result.ok)return result;
  const confirmed=!!result.sheet.wornItemRules?.some(r=>r.sourceId===sourceId&&(!source.invested||r.invested));
  if(confirmed!==enabled)return {ok:false,reason:'The reviewed item bonus could not be synchronized with inventory.'};
  return result;
}

export function clearDailyInvestments(sheet: CharacterSheet): CharacterSheet {
  const items = ensureCharacterInventory(sheet).map((i) => (i.invested ? { ...i, invested: false } : i));
  const nextRules = (sheet.wornItemRules ?? []).filter((r) => !r.invested);
  return { ...sheet, inventory: items, eidolonInvestedWeaponId:undefined, eidolonInvestedHandwraps:undefined, daily:{...sheet.daily,investmentsUsed:0}, ...(sheet.wornItemRules ? { wornItemRules: nextRules } : {}) };
}

export interface AddInventoryItemInput {
  /** Identity of an item that already exists, such as one changing hands. */
  entryId?:string;
  /** Explicit acquisition-time choice for a new physical Cognitive dose. */
  mutagenCreationSkill?:string;
  mutagenCreationEnergy?:string;
  name: string;
  equipmentSourceId?: string;
  quantity?: number;
  category?: InventoryItemCategory;
  carryState?: ItemCarryState;
  hands?: 0 | 1 | 2;
  wornSlot?: string;
  bulk?: number;
  investable?: boolean;
  notes?: string;
  /** Optional exact carried container destination; validated atomically with acquisition. */
  containerId?: string;
}

export function addInventoryItem(sheet: CharacterSheet, input: AddInventoryItemInput): InventoryMutationResult {
  const cleanName = input.name.trim();
  if (!cleanName) return { ok: false, reason: 'Item name is required.' };
  if(isReplacedAdventuringGear(cleanName))return {ok:false,reason:"Ordinary adventuring supplies are represented by the Adventurer's Kit."};
  if(input.bulk!==undefined&&(!Number.isFinite(input.bulk)||input.bulk<0||!Number.isSafeInteger(input.bulk*10)))return {ok:false,reason:'Physical Bulk must be nonnegative and recorded in tenths.'};
  const quantity = input.quantity ?? 1;
  if (!Number.isSafeInteger(quantity) || quantity < 1) return { ok: false, reason: 'Quantity must be a positive integer.' };
  const exact = resolveEquipmentReference(input.equipmentSourceId,[cleanName]);
  if(input.equipmentSourceId && (!exact || normItemName(exact.n)!==normItemName(cleanName))) return {ok:false,reason:'Selected equipment identity does not match the item name.'};
  const rec = exact ?? lookupEquipmentByName(cleanName) ?? lookupEquipmentByName(stripItemRunes(cleanName));
  const choiceRule=mutagenSkillRule(exact?.id);
  const energy=energyProfile(exact?.id);
  const mutagenDose=!!choiceRule||!!compiledMutagen(exact?.id)||!!energy;
  const entryId=input.entryId??`inv-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ordinaryDose=mutagenDose?undefined:reviewedOrdinaryDoseStock(exact,'dose-'+entryId,quantity);
  const talisman=affixedTalismanStock(exact,'talisman-'+entryId,quantity);
  if(talisman&&(input.category&&input.category!=='consumable'||input.carryState==='worn'||input.investable))return {ok:false,reason:'A talisman must be affixed to equipment, not worn or invested independently.'};
  const lightDose=compiledLightStock(exact,'light-'+entryId,quantity)??compiledSnareStock(exact,'snare-'+entryId,quantity);
  const splashVialData=isPublishedSplashVial(exact)?publishedBombItem(exact):undefined;
  const splashVialDose:ConsumableItem|undefined=splashVialData?{...splashVialData,id:'dose-'+entryId,quantity,usedThisSession:0}:undefined;
  const nativeDose=mutagenDose||!!ordinaryDose||!!talisman||!!lightDose||!!splashVialDose;
  if(nativeDose&&(input.category&&input.category!=='consumable'||input.carryState==='worn'||input.hands!==undefined&&input.hands!==1||input.investable))return {ok:false,reason:'Single-use doses require consumable stock and one hand, not investment.'};
  if(input.mutagenCreationSkill!==undefined&&choiceRule?.phase!=='creation')return {ok:false,reason:'Creation choice is not authorized for this exact item.'};
  if(choiceRule?.phase==='creation'&&!input.mutagenCreationSkill)return {ok:false,reason:'Choose the skill fixed when this Cognitive dose was created.'};
  if(energy&&!input.mutagenCreationEnergy)return {ok:false,reason:'Choose the energy type fixed when this dose was created.'};
  if(!energy&&input.mutagenCreationEnergy!==undefined)return {ok:false,reason:'This item has no creation energy choice.'};
  const isHandwraps = exact?.id === HANDWRAPS_SOURCE_ID;
  const category = nativeDose?'consumable':isHandwraps?'worn':input.category ?? inferCategoryFromRecord(cleanName, rec);
  const carryState = input.carryState ?? (category === 'armor' || category === 'worn' ? 'worn' : 'stowed');
  const hands = input.hands ?? (carryState === 'held' ? inferHandsFromUsage(rec?.usage) || 1 : undefined);
  const wornSlot =
    input.wornSlot ??
    formatUsageSlot(rec?.usage) ??
    (category === 'armor' ? 'worn armor' : category === 'worn' ? 'worn' : undefined);
  const investable = input.investable ?? Boolean(rec?.t?.includes('invested'));

  const items = ensureCharacterInventory(sheet);
  if (carryState === 'worn' && isSpecificWornSlot(wornSlot) && items.some(item => item.carryState === 'worn' && item.wornSlot?.toLowerCase() === wornSlot?.toLowerCase())) return { ok: false, reason: 'Worn slot is already occupied.' };
  if (carryState === 'held' && (hands ?? 1) > 0) {
    const heldNow = items.filter((i) => i.carryState === 'held').reduce((sum, i) => sum + (i.hands ?? 1), 0);
    if (heldNow + (hands ?? 1) > MAX_HELD_HANDS) {
      return { ok: false, reason: `Not enough free hands (${heldNow}/${MAX_HELD_HANDS}). Add as Stowed or free a hand first.` };
    }
  }

  const wornSource = ownedWornItemSources({ ...sheet, equipment: [...sheet.equipment, cleanName] }).find(
    (s) => normItemName(s.name) === normItemName(cleanName)
  );

  const newEntry: InventoryItemEntry = {
    id: entryId,
    name: cleanName,
    quantity,
    category,
    carryState,
    hands,
    wornSlot,
    invested: false,
    investable: investable || Boolean(wornSource?.invested),
    bulk: input.bulk ?? parseCompendiumBulk(rec?.bulk ?? 'L'),
    bulkVerified:input.bulk!==undefined&&Number.isFinite(input.bulk)&&input.bulk>=0,
    itemLevel: rec?.l,
    priceGp: equipmentUnitPrice(rec),
    traits: rec?.t,
    equipmentSourceId: rec?.id,
    armorRunes: category==='armor'&&mundaneArmorRecord(exact)&&normItemName(cleanName)===normItemName(stripItemRunes(cleanName))?{potency:0,resilient:0}:category==='armor'?specificArmorRecord(exact)?.runes:undefined,
    weaponRunes: isHandwraps?{potency:1,striking:0,property:[]}:undefined,
    wornRuleSourceId: wornSource?.id,
    notes: input.notes?.trim() || undefined,
  };

  const creationChoice=choiceRule?.phase==='creation'?createdMutagenChoice(exact!.id,'mutagen-'+newEntry.id,input.mutagenCreationSkill):undefined;
  if(choiceRule?.phase==='creation'&&!creationChoice)return {ok:false,reason:'Invalid source-bound Cognitive creation skill.'};
  const energyChoice=energy?createdEnergyChoice(exact!.id,'mutagen-'+newEntry.id,input.mutagenCreationEnergy):undefined;
  if(energy&&!energyChoice)return {ok:false,reason:'Invalid source-bound Energy creation choice.'};
  const mutagen:ConsumableItem|undefined=mutagenDose?{id:'mutagen-'+newEntry.id,name:exact!.n,equipmentSourceId:exact!.id,category:'elixir',quantity,usedThisSession:0,itemLevel:exact!.l,traits:exact!.t,...(creationChoice?{mutagenSkillChoice:creationChoice}:{}),...(energyChoice?{mutagenEnergyChoice:energyChoice}:{})}:undefined;
  const dose=mutagen??ordinaryDose??talisman??lightDose??splashVialDose;
  if(dose){newEntry.linkedConsumableId=dose.id;newEntry.category='consumable';newEntry.hands=1;}
  const fuel=exact?.id===TORCH_SOURCE&&carryState==='stowed'?torchStock('fuel-'+newEntry.id,quantity):undefined;
  if(fuel){newEntry.linkedConsumableId=fuel.id;newEntry.category='consumable';newEntry.hands=1;}
  const weapon=category==='weapon'&&quantity===1?acquiredMundaneWeapon(sheet,exact,cleanName,'wpn-inv-'+newEntry.id):undefined;
  const foundShield=category==='shield'&&quantity===1?acquiredShield(exact,cleanName):undefined,physicalShield=sheet.shield?undefined:foundShield;
  const shield=physicalShield&&ownsBlessedShield(sheet)?projectBlessedShield(physicalShield,sheet.level):physicalShield;
  if(weapon){newEntry.linkedWeaponId=weapon.id;newEntry.hands=weaponHands(weapon);}
  if(shield){newEntry.linkedShield=true;newEntry.hands=1;}
  if((weapon||shield)&&carryState==='held'){
    const used=items.filter(item=>item.carryState==='held').reduce((n,item)=>n+(item.hands??1),0);
    if(used+(newEntry.hands??1)>MAX_HELD_HANDS)return {ok:false,reason:'Not enough hands for the selected weapon or shield.'};
  }
  const unplayed=[weapon||foundShield?unplayedItemNote(exact):undefined,weapon&&weaponTrainingNote(sheet,weapon)].filter(Boolean).join(' ');
  if(unplayed)newEntry.notes=[newEntry.notes,unplayed].filter(Boolean).join(' ');
  if((category==='weapon'||category==='shield')&&!weapon&&!foundShield)newEntry.notes=[newEntry.notes,'Combat profile not verified; manual equipment only.'].filter(Boolean).join(' ');
  const added = reconcileWornEquipment(sheet,{
    ...sheet,
    weapons: weapon?[...sheet.weapons,weapon]:sheet.weapons,
    consumables:dose?[...sheet.consumables,dose]:fuel?[...sheet.consumables,fuel]:sheet.consumables,
    shield: shield??sheet.shield,
    equipment: [...sheet.equipment, formatEquipmentString(newEntry.name, quantity)],
    inventory: [...items, newEntry],
  });
  if (!added.ok || input.containerId === undefined) return added;
  return setInventoryContainer(added.sheet, newEntry.id, input.containerId);
}

export function removeInventoryItem(sheet: CharacterSheet, itemId: string): CharacterSheet {
  const indices = new Map<string, number>();
  const items = ensureCharacterInventory(sheet, indices);
  const target = items.find((i) => i.id === itemId);
  if (!target || target.linkedWeaponId || target.linkedShield || items.some(i=>i.containerId===itemId||i.aeonSocketId===itemId)) return sheet;
  if (target.linkedConsumableId) {
    // Torch fuel uses the consumable ledger, but remains removable equipment.
    const fuel = sheet.consumables.find(c => c.id === target.linkedConsumableId);
    if (!fuel||fuel.equipmentSourceId !== TORCH_SOURCE&&!compiledLight(fuel.equipmentSourceId)) return sheet;
    return reconcileConsumableInventory(sheet, sheet.consumables.filter(c => c.id !== fuel.id));
  }
  const index = indices.get(itemId);
  const nextEquipment = sheet.equipment.filter((_, n) => n !== index);
  let nextSheet: CharacterSheet = { ...sheet, equipment: nextEquipment, inventory: items.filter((i) => i.id !== itemId) };
  if (target.wornRuleSourceId && sheet.passiveItemBase === 'pathbuilder-skill-perception-v1') {
    nextSheet = setWornItemRule(nextSheet, target.wornRuleSourceId, false, false);
  }
  const armorResult=reconcileWornEquipment(sheet,nextSheet);
  return armorResult.ok?recordInvestmentSpend(sheet,armorResult.sheet,0,computeInventorySummary(sheet).investedCount):sheet;
}

export function adjustInventoryQuantity(sheet: CharacterSheet, itemId: string, delta: number): CharacterSheet {
  if (!Number.isSafeInteger(delta)) return sheet;
  const indices = new Map<string, number>();
  const items = ensureCharacterInventory(sheet, indices);
  const target = items.find((i) => i.id === itemId);
  if (!target || target.linkedWeaponId || target.linkedShield || isAffixed(target)) return sheet;
  const nextQty = Math.max(0, target.quantity + delta);
  if((target.aeonSocketId||items.some(i=>i.containerId===itemId||i.aeonSocketId===itemId))&&nextQty!==1)return sheet;
  if(target.containerId&&nextQty>target.quantity&&containerReservedCapacityIssue(items.map(i=>i.id===itemId?{...i,quantity:nextQty}:i),target.containerId,ownsPackRat(sheet)))return sheet;

  if (target.linkedConsumableId) {
    const nextConsumables = sheet.consumables.map((c) =>
      c.id === target.linkedConsumableId ? { ...c, quantity: Math.max(c.usedThisSession, c.usedThisSession + nextQty) } : c
    );
    return reconcileConsumableInventory(sheet,nextConsumables.filter(c=>c.quantity>0));
  }

  if (nextQty === 0) return removeInventoryItem(sheet, itemId);
  const index = indices.get(itemId);
  const nextEquipment = sheet.equipment.map((raw, n) => n === index ? formatEquipmentString(target.name, nextQty) : raw);
  const result=reconcileWornEquipment(sheet,{ ...sheet, equipment: nextEquipment, inventory: items.map((i) => (i.id === itemId ? { ...i, quantity: nextQty } : i)) });
  return result.ok?result.sheet:sheet;
}

export {setAeonStoneSocket,recordInventoryPhysicalBulk} from './inventoryPhysicalMutations';

/** One-level storage ownership, independent of unverified magical Bulk relief. */
export function setInventoryContainer(sheet:CharacterSheet,itemId:string,containerId?:string):InventoryMutationResult {
 const items=ensureCharacterInventory(sheet),item=items.find(i=>i.id===itemId);
 if(!item)return {ok:false,reason:'Item not found.'};
 if(isAffixed(item))return {ok:false,reason:'Remove it from its weapon or armor before packing it.'};
 if(containerId){
  const container=items.find(i=>i.id===containerId);
  if(!container||container.id===itemId||container.category!=='container'||container.quantity!==1||container.carryState==='dropped'||container.containerId)return {ok:false,reason:'Choose a single carried container.'};
  if(item.aeonSocketId||items.some(i=>i.aeonSocketId===item.id)||item.category==='container'||item.carryState!=='stowed'||item.invested)return {ok:false,reason:'Only stowed, non-container equipment can be packed.'};
 }
 const next=items.map(i=>i.id===itemId?{...i,containerId}:i);
 const issue=containerId?containerReservedCapacityIssue(next,containerId,ownsPackRat(sheet)):undefined;
 if(issue)return {ok:false,reason:issue};
 return {ok:true,sheet:{...sheet,inventory:next}};
}

