import { ConsumableItem } from '../types/pf2e';

export interface OutfitterSupplyItem {
  catalogId: string;
  name: string;
  priceGp: number;
  minLevel?: number;
  category: ConsumableItem['category'];
  shortTag: string;
  description: string;
  tacticalTip: string;
  template: Omit<ConsumableItem, 'id' | 'quantity' | 'usedThisSession'>;
}

export const ABSALOM_OUTFITTER_CATALOG: OutfitterSupplyItem[] = [
  {
    catalogId: 'shop-minor-healing-potion',
    name: 'Minor Healing Potion',
    priceGp: 4,
    category: 'potion',
    shortTag: 'Heal · 1d8 HP',
    description: 'Drink (1◆) to restore 1d8 Hit Points immediately during combat.',
    tacticalTip: 'Essential emergency healing for frontliners.',
    template: {
      name: 'Minor Healing Potion',
      category: 'potion',
      priceGp: 4,
      healFormula: '1d8',
      effectNote: 'Restores 1d8 HP (1◆ Interact).',
    },
  },
  {
    catalogId: 'shop-minor-elixir-life',
    name: 'Minor Elixir of Life',
    priceGp: 3,
    category: 'elixir',
    shortTag: 'Manual · 1d6 HP + saves',
    description: 'Alchemical restorative (1◆): heals 1d6 HP and grants +1 item bonus to saves against disease and poison for 10 minutes (GM tracks bonus).',
    tacticalTip: 'Affordable backup healing; the conditional save bonus requires GM tracking.',
    template: {
      name: 'Minor Elixir of Life',
      category: 'elixir',
      priceGp: 3,
      manualOnly: true,
      effectNote: 'Drink: restore 1d6 HP and gain +1 item bonus to saves against diseases and poisons for 10 minutes.',
    },
  },
  {
    catalogId: 'shop-lesser-healing-potion',
    name: 'Lesser Healing Potion',
    priceGp: 12,
    minLevel: 3,
    category: 'potion',
    shortTag: 'Heal · 2d8+5 HP',
    description: 'Potent crimson draught (1◆) restoring 2d8+5 HP in a single action.',
    tacticalTip: 'Best saved for the Siege Tower Seven boss clash.',
    template: {
      name: 'Lesser Healing Potion',
      category: 'potion',
      priceGp: 12,
      healFormula: '2d8+5',
      effectNote: 'Restores 2d8+5 HP (1◆ Interact).',
    },
  },
  {
    catalogId: 'shop-bottled-lightning',
    name: 'Lesser Bottled Lightning',
    priceGp: 3,
    minLevel: 1,
    category: 'bomb',
    shortTag: "Manual · 1d6 + splash",
    description: "Strike with a thrown bomb (20-ft range increment). On a hit, 1d6 electricity and off-guard until your next turn starts; splash 1.",
    tacticalTip: "Use bomb proficiency, range penalties and splash rules.",
    template: {
      name: 'Lesser Bottled Lightning',
      category: 'bomb',
      priceGp: 3,
      manualOnly: true,
      effectNote: "Strike with a thrown bomb (20-ft range increment). On a hit, 1d6 electricity and off-guard until your next turn starts; splash 1.",
    },
  },
  {
    catalogId: 'shop-alchemists-fire',
    name: "Lesser Alchemist's Fire",
    priceGp: 3,
    minLevel: 1,
    category: 'bomb',
    shortTag: "Manual · 1d8 + persistent",
    description: "Strike with a thrown bomb (20-ft range increment). On hit: 1d8 fire and 1 persistent fire; splash 1.",
    tacticalTip: "Resolve splash around the target, including allies.",
    template: {
      name: "Lesser Alchemist's Fire",
      category: 'bomb',
      priceGp: 3,
      manualOnly: true,
      effectNote: "Strike with a thrown bomb (20-ft range increment). On hit: 1d8 fire and 1 persistent fire; splash 1.",
    },
  },
  {
    catalogId: 'shop-acid-flask',
    name: 'Lesser Acid Flask',
    priceGp: 3,
    minLevel: 1,
    category: 'bomb',
    shortTag: "Manual · persistent acid",
    description: "Strike with a thrown bomb (20-ft range increment). On hit: 1 acid and 1d6 persistent acid; splash 1.",
    tacticalTip: "Resolve splash and critical persistent damage correctly.",
    template: {
      name: 'Lesser Acid Flask',
      category: 'bomb',
      priceGp: 3,
      manualOnly: true,
      effectNote: "Strike with a thrown bomb (20-ft range increment). On hit: 1 acid and 1d6 persistent acid; splash 1.",
    },
  },
  {
    catalogId: 'shop-potency-crystal',
    name: 'Potency Crystal (Talisman)',
    priceGp: 4,
    minLevel: 1,
    category: 'talisman',
    shortTag: "Manual · temporary +1 striking",
    description: "Affix to a weapon. Free-action activation before rolling its Strike makes it a +1 striking weapon for that Strike and the rest of the turn.",
    tacticalTip: "Does not grant Blessed, temporary HP, or a permanent rune.",
    template: {
      name: 'Potency Crystal',
      category: 'talisman',
      priceGp: 4,
      manualOnly: true,
      effectNote: "Affix to a weapon. Free-action activation before rolling its Strike makes it a +1 striking weapon for that Strike and the rest of the turn.",
    },
  },
  {
    catalogId: 'shop-smokestick',
    name: 'Lesser Smokestick',
    priceGp: 3,
    minLevel: 1,
    category: 'other',
    shortTag: "Manual · smoke area (legacy)",
    description: "Legacy smokestick creates a localized smoke cloud, not a personal mobile concealment buff.",
    tacticalTip: "Use the legacy source only if allowed; adjudicate smoke position and duration.",
    template: {
      name: 'Lesser Smokestick',
      category: 'other',
      priceGp: 3,
      manualOnly: true,
      effectNote: "Legacy smokestick creates a localized smoke cloud, not a personal mobile concealment buff.",
    },
  },
  {
    catalogId: 'shop-scroll-heal',
    name: 'Scroll of Heal (Rank 1)',
    priceGp: 4,
    minLevel: 1,
    category: 'scroll',
    shortTag: "Manual · rank 1 Heal",
    description: "Cast Heal from the scroll using its normal action options and a compatible spellcasting tradition, or a valid item activation ability. Rank 1: 1d8 healing, with +8 on the two-action healing version.",
    tacticalTip: "Resolve target, range, actions and eligibility before recording use.",
    template: {
      name: 'Scroll of Heal (Rank 1)',
      category: 'scroll',
      priceGp: 4,
      manualOnly: true,
      effectNote: "Cast Heal from the scroll using its normal action options and a compatible spellcasting tradition, or a valid item activation ability. Rank 1: 1d8 healing, with +8 on the two-action healing version.",
    },
  },
  {
    catalogId: 'shop-scroll-force-barrage',
    name: 'Scroll of Force Barrage (Rank 1)',
    priceGp: 4,
    minLevel: 1,
    category: 'scroll',
    shortTag: "Manual · rank 1 Force Barrage",
    description: "Cast Force Barrage from the scroll with its normal one-, two-, or three-action options. Each action produces one dart dealing 1d4+1 force at rank 1.",
    tacticalTip: "Check casting eligibility and assign darts before resolving.",
    template: {
      name: 'Scroll of Force Barrage (Rank 1)',
      category: 'scroll',
      priceGp: 4,
      manualOnly: true,
      effectNote: "Cast Force Barrage from the scroll with its normal one-, two-, or three-action options. Each action produces one dart dealing 1d4+1 force at rank 1.",
    },
  },
  {
    catalogId: 'shop-scroll-bless',
    name: 'Scroll of Bless (Rank 1)',
    priceGp: 4,
    minLevel: 1,
    category: 'scroll',
    shortTag: "Manual · rank 1 Bless",
    description: "Cast Bless from the scroll with its normal two-action casting time; the aura provides a +1 status bonus to attacks for affected allies.",
    tacticalTip: "Resolve aura area, duration and expansion through the spell rules.",
    template: {
      name: 'Scroll of Bless (Rank 1)',
      category: 'scroll',
      priceGp: 4,
      manualOnly: true,
      effectNote: "Cast Bless from the scroll with its normal two-action casting time; the aura provides a +1 status bonus to attacks for affected allies.",
    },
  },
  {
    catalogId: 'shop-smelling-salts',
    name: 'Smelling Salts & Tonic',
    priceGp: 3,
    minLevel: 1,
    category: 'elixir',
    shortTag: "Custom · GM review",
    description: "Campaign-specific tonic, not a verified published item. No automatic healing or condition removal.",
    tacticalTip: "Only use with explicit GM approval and adjudicate the custom effect.",
    template: {
      name: 'Smelling Salts & Tonic',
      category: 'elixir',
      priceGp: 3,
      manualOnly: true,
      effectNote: "Campaign-specific tonic, not a verified published item. No automatic healing or condition removal.",
    },
  },
  {
    catalogId: 'shop-oil-of-potency',
    name: 'Oil of Potency',
    priceGp: 7,
    minLevel: 2,
    category: 'talisman',
    shortTag: "Manual · temporary runes",
    description: "Apply with the published one-action activation to a weapon or armor. For 1 minute it becomes a +1 striking weapon or +1 resilient armor, respectively.",
    tacticalTip: "Requires two hands; never adds permanent runes or Blessed.",
    template: {
      name: 'Oil of Potency',
      category: 'talisman',
      priceGp: 7,
      manualOnly: true,
      effectNote: "Apply with the published one-action activation to a weapon or armor. For 1 minute it becomes a +1 striking weapon or +1 resilient armor, respectively.",
    },
  },
  {
    catalogId: 'shop-moderate-bottled-lightning',
    name: 'Moderate Bottled Lightning',
    priceGp: 10,
    minLevel: 3,
    category: 'bomb',
    shortTag: "Manual · 2d6 + splash",
    description: "Thrown bomb (20-ft range increment) with +1 item bonus to attack. On hit: 2d6 electricity and off-guard until your next turn starts; splash 2.",
    tacticalTip: "Use bomb proficiency and resolve splash.",
    template: {
      name: 'Moderate Bottled Lightning',
      category: 'bomb',
      priceGp: 10,
      manualOnly: true,
      effectNote: "Thrown bomb (20-ft range increment) with +1 item bonus to attack. On hit: 2d6 electricity and off-guard until your next turn starts; splash 2.",
    },
  },
  {
    catalogId: 'shop-moderate-alchemists-fire',
    name: "Moderate Alchemist's Fire",
    priceGp: 10,
    minLevel: 3,
    category: 'bomb',
    shortTag: "Manual · 2d8 + persistent",
    description: "Thrown bomb (20-ft range increment) with +1 item bonus to attack. On hit: 2d8 fire and 2 persistent fire; splash 2.",
    tacticalTip: "Resolve splash and critical persistent damage.",
    template: {
      name: "Moderate Alchemist's Fire",
      category: 'bomb',
      priceGp: 10,
      manualOnly: true,
      effectNote: "Thrown bomb (20-ft range increment) with +1 item bonus to attack. On hit: 2d8 fire and 2 persistent fire; splash 2.",
    },
  },
  {
    catalogId: 'shop-scroll-heal-2',
    name: 'Scroll of Heal (Rank 2)',
    priceGp: 12,
    minLevel: 3,
    category: 'scroll',
    shortTag: "Manual · rank 2 Heal",
    description: "Cast rank 2 Heal using its normal action options. Healing is 2d8, with +16 on the two-action healing version.",
    tacticalTip: "Requires eligible casting, correct targets and action expenditure.",
    template: {
      name: 'Scroll of Heal (Rank 2)',
      category: 'scroll',
      priceGp: 12,
      manualOnly: true,
      effectNote: "Cast rank 2 Heal using its normal action options. Healing is 2d8, with +16 on the two-action healing version.",
    },
  },
  {
    catalogId: 'shop-mistform-elixir',
    name: 'Lesser Mistform Elixir',
    priceGp: 18,
    minLevel: 4,
    category: 'elixir',
    shortTag: "Manual · concealment",
    description: "Drink to become concealed for 3 rounds. This concealment cannot be used to Hide or Sneak when your position is obvious.",
    tacticalTip: "Resolve the conditional concealment rather than granting unrestricted stealth.",
    template: {
      name: 'Lesser Mistform Elixir',
      category: 'elixir',
      priceGp: 18,
      manualOnly: true,
      effectNote: "Drink to become concealed for 3 rounds. This concealment cannot be used to Hide or Sneak when your position is obvious.",
    },
  },
  {
    catalogId: 'shop-moderate-healing-potion',
    name: 'Moderate Healing Potion',
    priceGp: 50,
    minLevel: 6,
    category: 'potion',
    shortTag: 'Heal · 3d8+10 HP',
    description: 'Potent Society reserve potion (1◆) restoring 3d8+10 HP.',
    tacticalTip: 'Lifesaving reserve draught for Act II–IV climax fights.',
    template: {
      name: 'Moderate Healing Potion',
      category: 'potion',
      priceGp: 50,
      healFormula: '3d8+10',
      effectNote: 'Restores 3d8+10 HP (1◆ Interact).',
    },
  },
];

/**
 * Matches narrative loot drops (from exploration/combat) to a playable ConsumableItem
 * so recovered potions, bombs, talismans, and scrolls automatically become usable in combat!
 */
export function matchLootToConsumable(lootName: string, idPrefix: string): ConsumableItem | null {
  const qtyMatch = lootName.match(/\s*\(?[×x]\s*(\d+)\)?\s*$/i);
  const quantity = qtyMatch ? Number(qtyMatch[1]) : 1;
  if (!Number.isSafeInteger(quantity) || quantity < 1) return null;
  const normalize = (name: string) => name.toLowerCase().replace(/[’‘]/g, "'").trim()
    .replace(/\s+/g, ' ')
    .replace(/^(.+) \((minor|lesser|moderate|greater|major|true)\)$/, '$2 $1');
  const lower = normalize(qtyMatch ? lootName.slice(0, qtyMatch.index) : lootName);

  for (const entry of ABSALOM_OUTFITTER_CATALOG) {
    const key = normalize(entry.name);
    // Older narrative loot sometimes omits Rank 1 or the talisman label.
    // Never erase a specified rank: that used to turn Rank 2 Heal into Rank 1.
    const legacy = key.replace(/ \((?:rank 1|talisman)\)$/, '');
    if (lower === key || lower === legacy) {
      return {
        id: `${idPrefix}-${entry.catalogId}`,
        quantity,
        usedThisSession: 0,
        ...entry.template,
      };
    }
  }
  return null;
}

/** Reconcile stale item shortcuts without touching stock identity or expenditure. */
export function auditConsumable(item: ConsumableItem): ConsumableItem {
  const known = matchLootToConsumable(item.name, 'audit');
  if (known) {
    const { id, quantity, usedThisSession, compendiumId } = item;
    // Rebuild mechanical fields rather than retaining old, fabricated effects.
    return { ...known, name:item.name, priceGp:item.priceGp??known.priceGp, id, quantity, usedThisSession, compendiumId: compendiumId ?? known.compendiumId };
  }
  // Unsupported activations must never fall through to the old generic attack/buff path.
  if (item.category === 'bomb' || item.category === 'scroll' || item.category === 'talisman') return { ...item, manualOnly: true };
  return item;
}
