/**
 * Fightin' 'Round the World — Circuit Outfitter Shop Engine.
 *
 * Applies real PF2e consumables, weapon potency/striking runes, armor potency runes,
 * and reinforcing shield runes directly onto CharacterSheet entries using exact copper.
 */
import type { CharacterSheet } from '../../../types/pf2e';
import type { TournamentCareerState } from './tournamentCareerStore';
import { getCombinedOutfitterDiscountPct } from './tournamentCoachingAndContracts';
import { CIRCUIT_OUTFITTER_CATALOG, type OutfitterItem } from './tournamentPaddockData';

export function applyOutfitterItemToPc(pc: CharacterSheet, item: OutfitterItem): CharacterSheet {
  if (item.category === 'consumable') {
    const existing = pc.consumables ?? [];
    const idx = existing.findIndex((c) => c.name === item.name);
    const nextConsumables =
      idx >= 0
        ? existing.map((c, i) => (i === idx ? { ...c, quantity: c.quantity + 1 } : c))
        : [
            ...existing,
            {
              id: `frtw-${item.id}-${existing.length + 1}`,
              name: item.name,
              quantity: 1,
              usedThisSession: 0,
              category: item.consumableKind ?? 'potion',
              healFormula: item.healFormula,
              effectNote: item.summary,
            },
          ];
    return {
      ...pc,
      consumables: nextConsumables,
      equipment: pc.equipment.includes(item.name) ? pc.equipment : [...pc.equipment, item.name],
    };
  }

  if (item.category === 'weapon-rune' && pc.weapons.length > 0) {
    const primary = pc.weapons[0];
    const nextPrimary = {
      ...primary,
      attackBonus: item.potencyRank ? primary.attackBonus + 1 : primary.attackBonus,
      damageDice: item.strikingDice ? Math.max(primary.damageDice, item.strikingDice) : primary.damageDice,
      name: primary.name.includes(item.name) ? primary.name : `${primary.name} (${item.name})`,
    };
    return {
      ...pc,
      weapons: [nextPrimary, ...pc.weapons.slice(1)],
      equipment: [...pc.equipment, item.name],
    };
  }

  if (item.category === 'armor-rune') {
    return {
      ...pc,
      ac: pc.ac + 1,
      equipment: [...pc.equipment, item.name],
    };
  }

  if (item.category === 'shield-upgrade' && pc.shield) {
    const nextMaxHp = pc.shield.maxHp + (item.shieldHpBonus ?? 12);
    return {
      ...pc,
      shield: {
        ...pc.shield,
        hardness: pc.shield.hardness + (item.shieldHardnessBonus ?? 2),
        maxHp: nextMaxHp,
        currentHp: nextMaxHp,
      },
      equipment: [...pc.equipment, item.name],
    };
  }

  return pc;
}

export function getEffectiveOutfitterPriceCp(state: TournamentCareerState, item: OutfitterItem): number {
  const discountPct = getCombinedOutfitterDiscountPct(state, item);
  if (discountPct <= 0) return item.priceCp;
  return Math.max(100, Math.round((item.priceCp * (100 - discountPct)) / 100));
}

/**
 * Purchase a real PF2e consumable, weapon rune, armor rune, or shield upgrade for a PC
 * using exact copper from `state.purseCp`.
 */
export function purchaseOutfitterItem(
  state: TournamentCareerState,
  itemId: string,
  pcId: string,
): { ok: boolean; reason?: string; priceCp?: number; state: TournamentCareerState } {
  const item = CIRCUIT_OUTFITTER_CATALOG.find((i) => i.id === itemId);
  if (!item) return { ok: false, reason: 'Unknown outfitter item.', state };
  const pc = state.party.find((p) => p.id === pcId);
  if (!pc) return { ok: false, reason: 'Target squad member not found.', state };
  if (item.category === 'shield-upgrade' && !pc.shield) {
    return { ok: false, reason: `${pc.name} does not carry a shield.`, state };
  }
  if (item.category === 'weapon-rune' && pc.weapons.length === 0) {
    return { ok: false, reason: `${pc.name} has no weapon to etch.`, state };
  }

  const priceCp = getEffectiveOutfitterPriceCp(state, item);
  if (state.purseCp < priceCp) {
    return {
      ok: false,
      reason: `Need ${(priceCp / 100).toFixed(2)} gp (treasury has ${(state.purseCp / 100).toFixed(2)} gp).`,
      state,
    };
  }

  const nextParty = state.party.map((member) =>
    member.id === pc.id ? applyOutfitterItemToPc(member, item) : member,
  );

  return {
    ok: true,
    priceCp,
    state: {
      ...state,
      party: nextParty,
      purseCp: state.purseCp - priceCp,
      paddockState: {
        ...state.paddockState,
        purchasedItemLedger: [
          ...state.paddockState.purchasedItemLedger,
          {
            itemId: item.id,
            itemName: item.name,
            pcId: pc.id,
            priceCp,
            regionId: state.activeRegionId,
          },
        ],
        recentLog: [
          `Outfitter: Purchased ${item.name} for ${pc.name} (-${(priceCp / 100).toFixed(2)} gp).`,
          ...state.paddockState.recentLog,
        ].slice(0, 18),
      },
      updatedAtIso: new Date().toISOString(),
    },
  };
}
