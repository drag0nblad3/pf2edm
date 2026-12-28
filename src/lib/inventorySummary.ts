import type {CharacterSheet,InventoryItemEntry} from '../types/pf2e';
import {characterBulkProjection} from './inventoryEncumbrance';
import {activeInvestmentCount,investmentBudgetUsed,investmentLimit} from './rules/imports/wornItemModifiers';
import {MAX_HELD_HANDS,ensureCharacterInventory,isSpecificWornSlot,type InventoryBulkSummary} from './inventorySynthesis';

export interface InventorySummary {
  items: InventoryItemEntry[];
  handsUsed: number;
  freeHands: number;
  maxHands: number;
  investedCount: number;
  investmentsUsed: number;
  investedLimit: number;
  bulk: InventoryBulkSummary;
  bulkIssue?:string;
  occupiedSlots: Record<string, string[]>;
  counts: {
    total: number;
    held: number;
    worn: number;
    invested: number;
    stowed: number;
    dropped: number;
    consumables: number;
  };
}

export function computeInventorySummary(sheet: CharacterSheet): InventorySummary {
  const items = ensureCharacterInventory(sheet);
  let handsUsed = 0;
  const occupiedSlots: Record<string, string[]> = {};

  for (const item of items) {
    if (item.carryState === 'held') {
      const h = item.hands ?? 1;
      if (h > 0) handsUsed += h;
    }
    if (item.carryState === 'worn' && isSpecificWornSlot(item.wornSlot)) {
      const slot = item.wornSlot!.toLowerCase();
      occupiedSlots[slot] = [...(occupiedSlots[slot] ?? []), item.name];
    }
  }
  const investedCount = activeInvestmentCount(sheet,items);
  const bulkProjection=characterBulkProjection(sheet,items);

  return {
    items,
    handsUsed,
    freeHands: Math.max(0, MAX_HELD_HANDS - handsUsed),
    maxHands: MAX_HELD_HANDS,
    investedCount,
    investmentsUsed: investmentBudgetUsed(sheet, investedCount),
    investedLimit: investmentLimit(sheet),
    bulk: bulkProjection.bulk,
    bulkIssue:bulkProjection.issue,
    occupiedSlots,
    counts: {
      total: items.length,
      held: items.filter((i) => i.carryState === 'held').length,
      worn: items.filter((i) => i.carryState === 'worn').length,
      invested: investedCount,
      stowed: items.filter((i) => i.carryState === 'stowed').length,
      dropped: items.filter((i) => i.carryState === 'dropped').length,
      consumables: items.filter((i) => i.category === 'consumable').length,
    },
  };
}
