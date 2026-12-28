import {ADVENTURERS_KIT_ID} from '../data/campaigns/adventurersKit';
import {isAeonStone} from './aeonStoneSockets';
import {activatesWhenAffixed} from './rules/integration/talismanStock';
import {TORCH_SOURCE} from './rules/integration/illumination';
import {bulkForCarrier,sizeBulkLimit} from './inventoryBulkSize';
import type {CreatureSize} from './rules/combat/gridGeometry';
import { containerBulkAdjustment } from './inventoryContainers';
import { ARMOR_CATALOG } from '../data/characterBuilder/equipment';
import {
  equipmentUnitPrice,
  lookupEquipment,
  lookupEquipmentByName,
  resolveEquipmentReference,
  resolveConsumableReference,
  type EquipmentRecord,
} from './equipmentCompendium';
import { initialHeldEquipment, isShieldAttachment, weaponHands, weaponGripTraits } from './playerEquipmentRules';
import { ownedWornItemSources } from './rules/imports/wornItemModifiers';
import type {
  CharacterSheet,
  InventoryItemCategory,
  InventoryItemEntry,
  ItemCarryState,
  WeaponAttack,
} from '../types/pf2e';

export const MAX_HELD_HANDS = 2;
export const MAX_INVESTED_ITEMS = 10;

export const normItemName = (s: string) =>
  s.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s*\(×\d+\)$/, '').replace(/\s+/g, ' ');

export const stripItemRunes = (name: string) =>
  name
    .replace(/^\+\d+\s+/i, '')
    .replace(/\b(?:major|greater)\s+striking\s+/gi, '')
    .replace(/\bstriking\s+/gi, '')
    .replace(/\b(?:major|greater)\s+resilient\s+/gi, '')
    .replace(/\bresilient\s+/gi, '')
    .trim();

/** Strict provenance parser: unknown and malformed source values are not negligible. */
export function recordedCompendiumBulk(rawBulk: number | string | undefined): number|undefined {
  if (rawBulk === undefined || rawBulk === null) return;
  if (typeof rawBulk === 'number') return Number.isFinite(rawBulk)&&rawBulk>=0?rawBulk:undefined;
  const s = String(rawBulk).trim().toUpperCase();
  if (s === '-' || s === '0' || s === 'NEGLIGIBLE') return 0;
  if (s === 'L' || s === 'LIGHT') return 0.1;
  if(!/^\d+(?:\.\d+)?$/.test(s))return;
  const parsed = Number(s);
  return Number.isFinite(parsed)&&parsed>=0?parsed:undefined;
}
/** Compatibility estimate only; use recordedCompendiumBulk for authority. */
export function parseCompendiumBulk(rawBulk: number | string | undefined): number {
  return recordedCompendiumBulk(rawBulk)??0;
}

export function formatBulkValue(bulk: number | undefined): string {
  if (!bulk || bulk <= 0) return '-';
  if (Math.abs(bulk - 0.1) < 0.001) return 'L';
  const whole = Math.floor(bulk + 1e-6);
  const light = Math.round((bulk - whole) * 10);
  if (whole === 0) return `${light}L`;
  return light === 0 ? `${whole}` : `${whole}B ${light}L`;
}

export function formatUsageSlot(usage: string | undefined): string | undefined {
  if (!usage) return undefined;
  const clean = usage.trim().toLowerCase().replace(/-/g, ' ');
  if (clean === 'wornarmor' || clean === 'worn armor') return 'worn armor';
  return clean.startsWith('worn') ? clean : undefined;
}

export function isSpecificWornSlot(slot: string | undefined): boolean {
  if (!slot) return false;
  const clean = slot.trim().toLowerCase();
  return clean !== '' && clean !== 'worn' && clean !== 'worn generic';
}

export function inferCategoryFromRecord(name: string, rec?: EquipmentRecord): InventoryItemCategory {
  const lower = normItemName(name);
  if (rec) {
    if (rec.id===ADVENTURERS_KIT_ID) return 'adventuring';
    if (rec.type === 'weapon') return 'weapon';
    if (rec.type === 'armor') return 'armor';
    if (rec.type === 'shield') return 'shield';
    if (rec.type === 'consumable') return 'consumable';
    if (rec.type === 'backpack') return 'container';
    // A graft is part of its owner's body.
    if (rec.usage?.startsWith('worn') || rec.usage === 'implanted') return 'worn';
    if (rec.usage?.startsWith('held')) return 'held';
  }
  if (ARMOR_CATALOG.some((a) => normItemName(a.name) === normItemName(stripItemRunes(name)) && a.id !== 'unarmored')) {
    return 'armor';
  }
  if (/(backpack|pouch|sack|satchel|bag of holding|spacious pouch|bandolier|quiver|pack)/i.test(lower)) return 'container';
  if (/(cloak|cape|boots|shoes|gloves|gauntlets|ring|amulet|pendant|necklace|goggles|spectacles|eyepiece|hat|circlet|crown|helm|mask|belt|bracers|armbands|wayfinder|toolkit|kit|armor|plate|mail|leather|hide|breastplate|jerkin|robes)/i.test(lower)) return 'worn';
  if (/(wand|staff|rod|lantern|torch|everburning|compass|crowbar|rope|grappling)/i.test(lower)) return 'held';
  return 'adventuring';
}

export function inferHandsFromUsage(usage: string | undefined): 0 | 1 | 2 {
  if (!usage) return 1;
  if (usage.includes('two')) return 2;
  if (usage.includes('one')) return 1;
  return 0;
}

function isPhysicalCarriedWeapon(w: WeaponAttack): boolean {
  if (w.bestialRageAttack || w.requiresStance || w.onlyForAction) return false;
  if (w.id.startsWith('ancestry-heritage-') || w.id.startsWith('ancestry-feat-') || w.id.startsWith('witch-armament-')) return false;
  return weaponHands(w) > 0;
}

export function parseEquipmentString(raw: string): { name: string; quantity: number } {
  const match = raw.trim().match(/^(.*?)\s*\(×(\d+)\)\s*$/);
  return match ? { name: match[1].trim(), quantity: Math.max(1, parseInt(match[2], 10) || 1) } : { name: raw.trim(), quantity: 1 };
}

export function formatEquipmentString(name: string, quantity: number): string {
  return quantity > 1 ? `${name} (×${quantity})` : name;
}

/** Deterministically builds or reconciles structured inventory while preserving user carry states & investments. */
export function ensureCharacterInventory(sheet: CharacterSheet, legacyIndices?: Map<string, number>): InventoryItemEntry[] {
  const existing = sheet.inventory ?? [];
  const byId = new Map(existing.map((e) => [e.id, e]));
  const byWeaponId = new Map(existing.filter((e) => e.linkedWeaponId).map((e) => [e.linkedWeaponId!, e]));
  const byConsumableId = new Map(existing.filter((e) => e.linkedConsumableId).map((e) => [e.linkedConsumableId!, e]));
  const existingShield = existing.find((e) => e.linkedShield);

  const wornCatalogSources = ownedWornItemSources(sheet);
  const activeRuleById = new Map((sheet.wornItemRules ?? []).map((r) => [r.sourceId, r]));
  const defaultHeld = initialHeldEquipment(sheet.weapons, Boolean(sheet.shield));

  const result: InventoryItemEntry[] = [];
  const linkedAliases: {id:string;names:string[]}[] = [];
  const consumedLinked = new Set<number>();
  const reservedIds = new Set(existing.map(item => item.id));

  for (const w of sheet.weapons) {
    if (!isPhysicalCarriedWeapon(w)) continue;
    const prev = byWeaponId.get(w.id);
    const cleanName = stripItemRunes(w.name);
    const rec = resolveEquipmentReference(w.equipmentSourceId, [cleanName, w.name], 'weapon') ?? lookupEquipmentByName(cleanName);
    const defaultHands = weaponHands(w);
    const heldHands = defaultHeld.heldWeaponHands[w.id];
    result.push({
      id: prev?.id ?? `inv-wpn-${w.id}`,
      name: w.name,
      quantity: prev?.quantity ?? 1,
      category: 'weapon',
      carryState: prev?.carryState ?? (heldHands ? 'held' : 'stowed'),
      hands: prev?.hands ?? (heldHands === 2 ? 2 : defaultHands),
      bulk: prev?.bulk ?? parseCompendiumBulk(rec?.bulk ?? (defaultHands === 2 ? 2 : 1)),
      itemLevel: prev?.itemLevel ?? w.sourceItemLevel ?? rec?.l,
      priceGp: prev?.priceGp ?? equipmentUnitPrice(rec),
      traits: prev?.traits ?? (w.traits.length ? [...w.traits] : rec?.t),
      equipmentSourceId: prev?.equipmentSourceId ?? w.equipmentSourceId ?? rec?.id,
      linkedWeaponId: w.id,
      bulkVerified:prev?.bulkVerified,
      containerId:prev?.containerId,
      invested: prev?.invested ?? false,
      investable: prev?.investable ?? false,
      notes: prev?.notes,
    });
    linkedAliases.push({id:result.at(-1)!.id,names:[normItemName(w.name), normItemName(cleanName)]});
  }

  if (sheet.shield) {
    const cleanName = stripItemRunes(sheet.shield.name);
    const rec = resolveEquipmentReference(sheet.shield.equipmentSourceId, [cleanName, sheet.shield.name], 'shield') ?? lookupEquipmentByName(cleanName);
    result.push({
      id: existingShield?.id ?? 'inv-shield',
      name: sheet.shield.name,
      quantity: 1,
      category: 'shield',
      carryState: existingShield?.carryState ?? (defaultHeld.shieldHeld ? 'held' : 'stowed'),
      hands: existingShield?.hands ?? 1,
      bulk: existingShield?.bulk ?? parseCompendiumBulk(rec?.bulk ?? 1),
      itemLevel: existingShield?.itemLevel ?? rec?.l,
      priceGp: existingShield?.priceGp ?? equipmentUnitPrice(rec),
      traits: existingShield?.traits ?? rec?.t,
      equipmentSourceId: existingShield?.equipmentSourceId ?? sheet.shield.equipmentSourceId ?? rec?.id,
      linkedShield: true,
      bulkVerified:existingShield?.bulkVerified,
      containerId:existingShield?.containerId,
      invested: existingShield?.invested ?? false,
      investable: existingShield?.investable ?? Boolean(rec?.t.includes('invested')),
      notes: existingShield?.notes,
    });
    linkedAliases.push({id:result.at(-1)!.id,names:[normItemName(sheet.shield.name), normItemName(cleanName)]});
  }

  for (const c of sheet.consumables ?? []) {
    const remaining = Math.max(0, c.quantity - c.usedThisSession);
    if (remaining <= 0 && !byConsumableId.has(c.id) && c.equipmentSourceId!==TORCH_SOURCE) continue;
    const prev = byConsumableId.get(c.id);
    const rec = c.equipmentSourceId===TORCH_SOURCE?resolveEquipmentReference(c.equipmentSourceId,[c.name],'equipment'):resolveConsumableReference(c.equipmentSourceId,c.name)??(!c.equipmentSourceId?lookupEquipmentByName(c.name):undefined);
    result.push({
      id: prev?.id ?? `inv-cons-${c.id}`,
      name: c.name,
      quantity: remaining,
      category: 'consumable',
      carryState: remaining===0?'stowed':prev?.carryState ?? (c.category === 'talisman'&&!activatesWhenAffixed(c) ? 'worn' : 'stowed'),
      affixedToWeaponId:remaining===1&&prev?.carryState==='stowed'&&!prev.containerId?prev.affixedToWeaponId:undefined,
      ...(remaining===1&&prev?.carryState==='stowed'&&!prev.containerId&&prev.affixedToArmorId?{affixedToArmorId:prev.affixedToArmorId}:{}),
      hands: prev?.hands ?? 1,
      wornSlot: prev?.wornSlot ?? (c.category === 'talisman'&&!activatesWhenAffixed(c) ? 'worn' : undefined),
      bulk: prev?.bulk ?? parseCompendiumBulk(rec?.bulk ?? 'L'),
      itemLevel: prev?.itemLevel ?? c.itemLevel ?? rec?.l,
      priceGp: prev?.priceGp ?? c.priceGp ?? equipmentUnitPrice(rec),
      traits: prev?.traits ?? c.traits ?? rec?.t,
      equipmentSourceId: prev?.equipmentSourceId ?? c.equipmentSourceId ?? rec?.id,
      linkedConsumableId: c.id,
      bulkVerified:prev?.bulkVerified,
      containerId:remaining>0?prev?.containerId:undefined,
      invested: false,
      investable: false,
      notes: prev?.notes ?? c.effectNote,
    });
    linkedAliases.push({id:result.at(-1)!.id,names:[normItemName(c.name)]});
  }

  const existingUnlinked = existing.filter((e) => !e.linkedWeaponId && !e.linkedShield && !e.linkedConsumableId);
  const usedUnlinkedIds = new Set<string>();

  for (let idx = 0; idx < (sheet.equipment ?? []).length; idx++) {
    const raw = sheet.equipment[idx];
    if (!raw?.trim()) continue;
    const parsed = parseEquipmentString(raw);
    const key = normItemName(parsed.name);
    const linkedIndex = linkedAliases.findIndex((aliases, i) => !consumedLinked.has(i) && aliases.names.includes(key));
    if (linkedIndex >= 0) { consumedLinked.add(linkedIndex); legacyIndices?.set(linkedAliases[linkedIndex].id,idx); continue; }

    const prev = existingUnlinked.find((e) => !usedUnlinkedIds.has(e.id) && normItemName(e.name) === key);
    if (prev) usedUnlinkedIds.add(prev.id);

    const cleanName = stripItemRunes(parsed.name);
    // A reviewed label or durable physical instance outranks a name lookup.
    // Invalid explicit identities must not borrow another record's facts.
    const explicitSource = prev?.equipmentSourceId ?? sheet.equipmentSourceIds?.[parsed.name];
    const rec = explicitSource !== undefined
      ? resolveEquipmentReference(explicitSource, [])
      : lookupEquipmentByName(parsed.name) ?? lookupEquipmentByName(cleanName);
    const wornRuleSource = wornCatalogSources.find((src) => normItemName(src.name) === key);
    const activeRule = wornRuleSource ? activeRuleById.get(wornRuleSource.id) : undefined;
    const category = prev?.category ?? inferCategoryFromRecord(parsed.name, rec);
    const wornSlot =
      prev?.wornSlot ??
      formatUsageSlot(wornRuleSource?.usage ?? rec?.usage) ??
      (category === 'armor' ? 'worn armor' : category === 'worn' ? 'worn' : undefined);
    const armorRunes=prev?.armorRunes ?? (category==='armor'&&sheet.source==='builder'&&sheet.armorPotency===0&&sheet.armorResilient===0&&normItemName(parsed.name)===normItemName(cleanName)&&ARMOR_CATALOG.some(a=>a.id!=='unarmored'&&normItemName(a.name)===key)?{potency:0 as const,resilient:0 as const}:undefined);
    const hasInvestedTrait = Boolean(
      wornRuleSource?.invested ||
        rec?.t?.some((t) => t.toLowerCase() === 'invested') ||
        (category === 'armor' && Boolean(armorRunes?.potency || armorRunes?.resilient)) ||
        /handwraps of mighty blows/i.test(parsed.name)
    );
    const defaultCarryState: ItemCarryState = rec?.id===ADVENTURERS_KIT_ID ? 'stowed' : activeRule
      ? 'worn'
      : category === 'armor' || category === 'container' || /wayfinder|toolkit|kit/i.test(parsed.name)
      ? 'worn'
      : category === 'worn' && !hasInvestedTrait
      ? 'worn'
      : 'stowed';

    const carryState: ItemCarryState = prev?.carryState ?? defaultCarryState;
    const invested =
      wornRuleSource && sheet.passiveItemBase === 'pathbuilder-skill-perception-v1' && !(prev&&isAeonStone(prev))
        ? Boolean(activeRule?.invested)
        : prev?.invested ?? (sheet.eidolonInvestedHandwraps === raw);

    let id = prev?.id ?? `inv-eq-${idx}-${key.replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`;
    if (!prev) { while (reservedIds.has(id)) id += '-new'; reservedIds.add(id); }
    legacyIndices?.set(id, idx);
    result.push({
      id,
      name: prev?.name ?? parsed.name,
      quantity: prev?.quantity ?? parsed.quantity,
      category,
      carryState: invested && carryState !== 'worn' && !(prev&&isAeonStone(prev)) ? 'worn' : carryState,
      hands: prev?.hands ?? (category === 'held' ? inferHandsFromUsage(rec?.usage) : undefined),
      wornSlot,
      invested,
      investable: prev?.investable ?? hasInvestedTrait,
      bulk: prev?.bulk ?? parseCompendiumBulk(rec?.bulk ?? (category === 'armor' ? 2 : category === 'container' ? 0 : 'L')),
      itemLevel: prev?.itemLevel ?? rec?.l,
      priceGp: prev?.priceGp ?? equipmentUnitPrice(rec),
      traits: prev?.traits ?? rec?.t,
      equipmentSourceId: explicitSource ?? rec?.id,
      wornRuleSourceId: wornRuleSource?.id ?? prev?.wornRuleSourceId,
      notes: prev?.notes,
      armorRunes,
      ...(prev?.weaponRunes ? { weaponRunes: prev.weaponRunes } : {}),
      bulkVerified:prev?.bulkVerified,
      containerId:prev?.containerId,
      ...(prev?.affixedToWeaponId?{affixedToWeaponId:prev.affixedToWeaponId}:prev?.affixedToArmorId?{affixedToArmorId:prev.affixedToArmorId}:{}),
      aeonSocketId:prev?.aeonSocketId,
      ...(prev?.madeFor ? { madeFor: prev.madeFor } : {}),
      ...(prev?.spareShield ? { spareShield: prev.spareShield } : {}),
    });
  }

  for (const extra of existingUnlinked) {
    if (usedUnlinkedIds.has(extra.id) || byId.get(extra.id) !== extra) continue;
    // Standalone structured items need not have a legacy label.
    result.push(extra);
  }

  return result;
}

export interface InventoryBulkSummary {
  totalBulk: number;
  remainderLight: number;
  encumberedLimit: number;
  maxBulk: number;
  isEncumbered: boolean;
  isOverloaded: boolean;
}

// Source-owned additive capacity adjustments. Both limits are increased
// by the same amount; distinct future effects can use the existing reduction contract.
const wornCapacitySources:Readonly<Record<string,number>>={'equipment:g2oaOGSpttfH1q6W':1};
function capacitySource(item:InventoryItemEntry){
 const id=item.equipmentSourceId,source=id&&lookupEquipment(id);
 return source&&id&&source.type==='equipment'&&source.usage==='wornbelt'&&source.t.includes('invested')&&normItemName(source.n)===normItemName(item.name)&&item.category==='worn'&&!item.linkedWeaponId&&!item.linkedShield&&!item.linkedConsumableId?wornCapacitySources[id]:undefined;
}
export function wornCapacityIssue(items:readonly InventoryItemEntry[]):boolean{
 const belts=items.filter(i=>i.carryState==='worn'&&i.quantity>0&&(i.equipmentSourceId==='equipment:g2oaOGSpttfH1q6W'||normItemName(i.name)==='lifting belt'));
 return belts.some(i=>capacitySource(i)===undefined||i.quantity!==1||!!i.containerId)||belts.filter(i=>i.invested).length>1;
}
export function wornCapacityBonus(items:readonly InventoryItemEntry[]):number{
 if(wornCapacityIssue(items))return 0;
 const sourceIds=new Set<string>();
 let total=0;
 for(const item of items){
  const value=capacitySource(item);
  if(value===undefined||item.carryState!=='worn'||item.invested!==true||item.quantity!==1||item.containerId||sourceIds.has(item.equipmentSourceId!))continue;
  sourceIds.add(item.equipmentSourceId!);total+=value;
 }
 return total;
}

export function computeBulkTotals(items: readonly InventoryItemEntry[], strMod: number, capacityBonus=0,size:CreatureSize='Medium',reduction:{encumbered:number;maximum:number}={encumbered:0,maximum:0}): InventoryBulkSummary {
  let whole = 0;
  let light = 0;
  for (const item of items) {
    if (item.carryState === 'dropped') continue;
    const qty = Math.max(0, item.quantity);
    if (!Number.isSafeInteger(qty)||qty===0||item.bulk===undefined||!Number.isFinite(item.bulk)||item.bulk<0) continue;
    const unit=bulkForCarrier(item.bulk,size);
    if(unit===0)continue;
    const unitWhole = Math.floor(unit + 1e-6);
    whole += unitWhole * qty;
    light += Math.round((unit - unitWhole) * 10) * qty;
  }
  // Container relief uses its own physical capacity; nonstandard size
  // combinations remain unverified rather than subtracting unlike units.
  if(size==='Small'||size==='Medium')light=Math.max(-whole*10,light+containerBulkAdjustment(items));
  const totalBulk = whole + Math.floor(light / 10);
  const capacity=capacityBonus+wornCapacityBonus(items);
  const encumberedLimit = sizeBulkLimit(5 + strMod + capacity-reduction.encumbered,size);
  const maxBulk = sizeBulkLimit(10 + strMod + capacity-reduction.maximum,size);
  return {
    totalBulk,
    remainderLight: ((light % 10)+10)%10,
    encumberedLimit,
    maxBulk,
    isEncumbered: totalBulk > encumberedLimit,
    isOverloaded: totalBulk > maxBulk,
  };
}

/** Projects a character's saved held-equipment loadout into combat initialization. */
export function initialHeldEquipmentFromSheet(
  pc: CharacterSheet,
  playerWeapons: readonly WeaponAttack[]
): { heldWeaponHands: Record<string, number>; heldItemHands?: Record<string, number>; shieldHeld: boolean; freeHands: number } {
  if (!pc.inventory?.some((i) => i.linkedWeaponId || i.linkedShield || i.carryState === 'held')) {
    return initialHeldEquipment(playerWeapons, Boolean(pc.shield));
  }
  const heldWeaponHands: Record<string, number> = {};
  const heldItemHands: Record<string, number> = {};
  let used = 0;
  const items=ensureCharacterInventory(pc);
  const shieldEntry = items.find((i) => i.linkedShield);
  const shieldHeld = Boolean(pc.shield && shieldEntry?.carryState === 'held');
  if (shieldHeld) used += 1;

  for (const item of items) {
    if (!item.linkedWeaponId || item.carryState !== 'held') continue;
    const w = playerWeapons.find((wpn) => wpn.id === item.linkedWeaponId);
    if (!w || weaponHands(w) === 0 || (shieldHeld && isShieldAttachment(w))) continue;
    const minimum = weaponHands(w), grip = weaponGripTraits(w);
    const needed = minimum===1 && item.hands===2 && (grip.twoHand || grip.fatalAim) ? 2 : minimum;
    if (used + needed > MAX_HELD_HANDS) continue;
    heldWeaponHands[w.id] = needed;
    used += needed;
  }

  for (const item of items) {
    if (item.linkedWeaponId || item.linkedShield || item.carryState !== 'held' || item.quantity <= 0) continue;
    const hands = item.hands === 2 ? 2 : 1;
    if (used + hands > MAX_HELD_HANDS) continue;
    heldItemHands[item.id] = hands; used += hands;
  }
  return { heldWeaponHands, ...(Object.keys(heldItemHands).length ? {heldItemHands} : {}), shieldHeld, freeHands: Math.max(0, MAX_HELD_HANDS - used) };
}

/** Settle exact linked consumable quantities and their legacy labels together.
 * A consumed item must not be reconstructed as unlinked gear from an old label. */
export function reconcileConsumableInventory(pc:CharacterSheet,consumables:CharacterSheet['consumables']):CharacterSheet {
 const indices=new Map<string,number>(),items=ensureCharacterInventory(pc,indices);
 const nextById=new Map(consumables.map(c=>[c.id,c]));
 const replacements=new Map<number,string|undefined>();
 for(const item of items){
  if(!item.linkedConsumableId)continue;
  const index=indices.get(item.id),next=nextById.get(item.linkedConsumableId);
  if(index===undefined)continue;
  const qty=next?Math.max(0,next.quantity-next.usedThisSession):0;
  replacements.set(index,qty?formatEquipmentString(item.name,qty):undefined);
 }
 const equipment=pc.equipment.flatMap((label,index)=>replacements.has(index)?[replacements.get(index)].filter((x):x is string=>x!==undefined):[label]);
 const updated={...pc,equipment,consumables,inventory:items.filter(i=>!i.linkedConsumableId||nextById.has(i.linkedConsumableId))};
 return {...updated,inventory:ensureCharacterInventory(updated)};
}

/** Change weapon profiles and their existing linked legacy labels together.
 * A renamed rune carrier must not be synthesized as a second owned weapon.
 * Retain the exact prior inventory identity, carry state and physical Bulk. */
export function reconcileRenamedWeaponInventory(pc:CharacterSheet,weapons:CharacterSheet['weapons']):CharacterSheet {
 // Older partial records have no legacy inventory labels to reconcile.
 if(!Array.isArray(pc.equipment)||!Array.isArray(pc.consumables))return {...pc,weapons};
 const indices=new Map<string,number>(),items=ensureCharacterInventory(pc,indices);
 const byId=new Map(weapons.map(w=>[w.id,w]));
 const labels=[...pc.equipment];
 const inventory=items.map(item=>{
  const prior=pc.weapons.find(w=>w.id===item.linkedWeaponId);
  const next=prior&&byId.get(prior.id);
  if(!prior||!next||prior.name===next.name)return item;
  const index=indices.get(item.id);
  if(index!==undefined)labels[index]=formatEquipmentString(next.name,parseEquipmentString(labels[index]).quantity);
  return {...item,name:next.name};
 });
 const updated={...pc,weapons,equipment:labels,inventory};
 return {...updated,inventory:ensureCharacterInventory(updated)};
}
