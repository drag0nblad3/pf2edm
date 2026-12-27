import { reconcileRenamedWeaponInventory } from './inventorySynthesis';
import { bindTransferredArmorRunes, verifiedWornRuneCarrier } from './inventoryArmor';
import { explicitRuneTier, weaponPotency, weaponStriking } from './rules/imports/equipmentProvenance';
import { HANDWRAPS_SOURCE_ID, handwrapsItemRunes } from './rules/integration/handwrapsRunes';
import {
  REINFORCING_TIERS,
  REINFORCING_RUNE_SPECS,
  applyReinforcingRuneToShield,
  ownsBlessedShield,
  projectBlessedShield,
  type ReinforcingRuneSpec,
  type ReinforcingTier,
} from './rules/progression/champion';
import {
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  DowntimeActivityRecord,
  WeaponAttack,
} from '../types/pf2e';
import { formatGpAmount } from './campaignEngine';
import { lookupEquipment, resolveEquipmentReference } from './equipmentCompendium';
import { ensureCharacterInventory } from './inventorySynthesis';
import {
  ARMOR_PROPERTY_RUNE_SPECS,
  ENERGY_RESISTANT_ELEMENTS,
  LOOSE_ARMOR_PROPERTY_RUNES,
  LOOSE_WEAPON_PROPERTY_RUNES,
  WEAPON_PROPERTY_RUNE_SPECS,
  armorAcceptsPropertyRune,
  formatArmorPropertyRuneToken,
  handwrapsAcceptsPropertyRune,
  lookupWeaponPropertyRune,
  normalizeWeaponPropertyRuneKey,
  parseArmorPropertyRuneToken,
  weaponAcceptsPropertyRune,
  weaponPropertyRuneEntry,
  type ArmorPropertyRuneKey,
  type ArmorPropertyRuneSpec,
  type EnergyResistantElement,
  type WeaponPropertyRuneKey,
  type WeaponPropertyRuneSpec,
} from './rules/integration/propertyRuneCatalog';

export type FundamentalRuneKind =
  | 'weapon_potency'
  | 'weapon_striking'
  | 'armor_potency'
  | 'armor_resilient';

export interface FundamentalRuneSpec {
  kind: FundamentalRuneKind;
  tier: 1 | 2 | 3;
  name: string;
  itemLevel: number;
  priceGp: number;
  transferCostGp: number;
}

export const FUNDAMENTAL_RUNE_SPECS: Record<FundamentalRuneKind, Record<1 | 2 | 3, FundamentalRuneSpec>> = {
  weapon_potency: {
    1: { kind: 'weapon_potency', tier: 1, name: '+1 Weapon Potency Rune', itemLevel: 2, priceGp: 35, transferCostGp: 3.5 },
    2: { kind: 'weapon_potency', tier: 2, name: '+2 Weapon Potency Rune', itemLevel: 10, priceGp: 935, transferCostGp: 93.5 },
    3: { kind: 'weapon_potency', tier: 3, name: '+3 Weapon Potency Rune', itemLevel: 16, priceGp: 8935, transferCostGp: 893.5 },
  },
  weapon_striking: {
    1: { kind: 'weapon_striking', tier: 1, name: 'Striking Rune', itemLevel: 4, priceGp: 65, transferCostGp: 6.5 },
    2: { kind: 'weapon_striking', tier: 2, name: 'Greater Striking Rune', itemLevel: 12, priceGp: 1065, transferCostGp: 106.5 },
    3: { kind: 'weapon_striking', tier: 3, name: 'Major Striking Rune', itemLevel: 19, priceGp: 31065, transferCostGp: 3106.5 },
  },
  armor_potency: {
    1: { kind: 'armor_potency', tier: 1, name: '+1 Armor Potency Rune', itemLevel: 5, priceGp: 160, transferCostGp: 16 },
    2: { kind: 'armor_potency', tier: 2, name: '+2 Armor Potency Rune', itemLevel: 11, priceGp: 1060, transferCostGp: 106 },
    3: { kind: 'armor_potency', tier: 3, name: '+3 Armor Potency Rune', itemLevel: 18, priceGp: 20560, transferCostGp: 2056 },
  },
  armor_resilient: {
    1: { kind: 'armor_resilient', tier: 1, name: 'Resilient Rune', itemLevel: 8, priceGp: 340, transferCostGp: 34 },
    2: { kind: 'armor_resilient', tier: 2, name: 'Greater Resilient Rune', itemLevel: 14, priceGp: 3440, transferCostGp: 344 },
    3: { kind: 'armor_resilient', tier: 3, name: 'Major Resilient Rune', itemLevel: 20, priceGp: 49440, transferCostGp: 4944 },
  },
};

export const getWeaponPotencyTier=weaponPotency;
export const getWeaponStrikingTier=weaponStriking;
export function getArmorPotencyTier(pc:CharacterSheet):0|1|2|3{return explicitRuneTier(pc.armorPotency)??0;}
export function getArmorResilientTier(pc:CharacterSheet):0|1|2|3{return explicitRuneTier(pc.armorResilient)??0;}
const knownArmorRunes=(pc:CharacterSheet)=>!!verifiedWornRuneCarrier(pc);

export function formatWeaponNameWithRunes(
  rawName: string,
  potencyTier: 0 | 1 | 2 | 3,
  strikingTier: 0 | 1 | 2 | 3
): string {
  const stripped = rawName
    .replace(/^\+[1-3]\s+/i, '')
    .replace(/\b(major|greater)\s+striking\s+/gi, '')
    .replace(/\bstriking\s+/gi, '')
    .trim();
  const parts: string[] = [];
  if (potencyTier > 0) parts.push(`+${potencyTier}`);
  if (strikingTier === 3) parts.push('Major Striking');
  else if (strikingTier === 2) parts.push('Greater Striking');
  else if (strikingTier === 1) parts.push('Striking');
  parts.push(stripped || rawName);
  return parts.join(' ');
}

/** Stable compendium identities for loose fundamental runes. The source data
 * provides usage, not the fundamental family/tier, for these twelve records. */
const looseRunes: Record<string, readonly [FundamentalRuneKind, 1 | 2 | 3]> = {
  'equipment:DKWuJb2rSgiotOG7': ['weapon_potency', 1],
  'equipment:pOoEiuEuITm4I2Il': ['weapon_potency', 2],
  'equipment:rvItjGQaYT7Luwtm': ['weapon_potency', 3],
  'equipment:DxCuJKynlnMQZHgp': ['weapon_striking', 1],
  'equipment:KCQRFvUgbyclvOGi': ['weapon_striking', 2],
  'equipment:woxl2FrrgAcJDu0t': ['weapon_striking', 3],
  'equipment:Ro3g2JpJXrKXVyEr': ['armor_potency', 1],
  'equipment:4Hb8tvvWFtykbZhG': ['armor_potency', 2],
  'equipment:6ELjUFY0sEJ7nZlZ': ['armor_potency', 3],
  'equipment:eSjQgsl3pYkirOwk': ['armor_resilient', 1],
  'equipment:fCdcyCkGlmp0c34A': ['armor_resilient', 2],
  'equipment:WKcvvaZ0LxwYreb7': ['armor_resilient', 3],
};
const normalizedTraits = (traits: string[] = []) => new Set(traits.map(t => t.trim().toLowerCase()));
const hasIneligibleWeaponTrait = (traits: string[]) => {
  const tags = normalizedTraits(traits);
  return ['unarmed', 'bomb', 'consumable', 'improvised'].some(t => tags.has(t));
};

/** A weapon attack is not necessarily a physical weapon. No display-name checks. */
export function weaponCanHoldFundamentalRunes(w: WeaponAttack): boolean {
  return w.weaponCategory !== 'unarmed' && !w.requiresStance && !w.bestialRageAttack
    && !hasIneligibleWeaponTrait(w.traits);
}

/** A staff or another specific magic weapon takes fundamental runes, but never property runes. */
export function isSpecificMagicWeapon(w: Pick<WeaponAttack, 'equipmentSourceId'>): boolean {
  const source = w.equipmentSourceId ? lookupEquipment(w.equipmentSourceId) : undefined;
  return source?.type === 'weapon' && (source.t.includes('magical') || ((source.stats?.runes as { potency?: number } | undefined)?.potency ?? 0) > 0);
}

export type PropertyRuneKey = WeaponPropertyRuneKey;
export type PropertyRuneSpec = WeaponPropertyRuneSpec;
export const PROPERTY_RUNE_SPECS: Record<PropertyRuneKey, PropertyRuneSpec> = WEAPON_PROPERTY_RUNE_SPECS;

export {
  ARMOR_PROPERTY_RUNE_SPECS,
  ENERGY_RESISTANT_ELEMENTS,
  type ArmorPropertyRuneKey,
  type ArmorPropertyRuneSpec,
  type EnergyResistantElement,
};

const looseReinforcingRunes: Record<string, ReinforcingTier> = Object.fromEntries(
  REINFORCING_TIERS.map((tier) => [REINFORCING_RUNE_SPECS[tier].sourceId, tier])
);

function vaultRuneCarrier(item: CampaignVaultItem): CampaignVaultItem['runeCarrier'] {
  if (item.runeCarrier) return item.runeCarrier;
  if (!item.equipmentSourceId) return undefined;
  const source = lookupEquipment(item.equipmentSourceId);
  if (!source) return undefined;
  if (
    looseRunes[source.id] ||
    LOOSE_WEAPON_PROPERTY_RUNES[source.id] ||
    LOOSE_ARMOR_PROPERTY_RUNES[source.id] ||
    looseReinforcingRunes[source.id] ||
    source.id === 'equipment:ev3F9qlMNlNdCOAI'
  ) {
    return 'runestone';
  }
  if (source.type === 'weapon' && !hasIneligibleWeaponTrait(source.t)) return 'weapon';
  if (source.type === 'armor') return 'armor';
  if (source.type === 'shield') return 'shield';
  return undefined;
}

/** Linked catalog metadata or explicit current item state, never name/description heuristics. */
export function detectVaultFundamentalRunes(item: CampaignVaultItem): FundamentalRuneSpec[] {
  if (item.sold) return [];
  const carrier = vaultRuneCarrier(item);
  if (!carrier) return [];
  const source = item.equipmentSourceId ? lookupEquipment(item.equipmentSourceId) : undefined;
  const loose = source && looseRunes[source.id];
  const raw = source?.stats.runes as Record<string, unknown> | undefined;
  const tiers = item.fundamentalRunes ?? (loose ? { [loose[0]]: loose[1] } :
    carrier === 'weapon' ? { weapon_potency: raw?.potency, weapon_striking: raw?.striking } :
    carrier === 'armor' ? { armor_potency: raw?.potency, armor_resilient: raw?.resilient } : {});
  const found: FundamentalRuneSpec[] = [];
  for (const kind of Object.keys(FUNDAMENTAL_RUNE_SPECS) as FundamentalRuneKind[]) {
    if (carrier !== 'runestone' && !kind.startsWith(carrier + '_')) continue;
    const tier = explicitRuneTier((tiers as Partial<Record<FundamentalRuneKind, unknown>>)[kind]);
    if (tier) {
      const spec = FUNDAMENTAL_RUNE_SPECS[kind][tier];
      found.push(carrier === 'runestone' ? { ...spec, transferCostGp: 0 } : spec);
    }
  }
  return found;
}

function stripRuneFromVaultItem(item: CampaignVaultItem, rune: FundamentalRuneSpec): CampaignVaultItem {
  const carrier = vaultRuneCarrier(item);
  const remaining = Object.fromEntries(detectVaultFundamentalRunes(item)
    .filter(r => r.kind !== rune.kind).map(r => [r.kind, r.tier]));
  if (carrier === 'runestone') {
    return { ...item, fundamentalRunes: remaining, sold: true };
  }

  let nextName = item.name;
  if (rune.kind === 'weapon_potency' || rune.kind === 'armor_potency') {
    nextName = nextName
      .replace(/^\+[1-3]\s+/i, '')
      .replace(/\s*\(potency rune\)/i, '')
      .replace(/\s*\(transferable\)/i, '')
      .trim();
  } else if (rune.kind === 'weapon_striking') {
    nextName = nextName
      .replace(/\b(major|greater)\s+striking\s+/gi, '')
      .replace(/\bstriking\s+/gi, '')
      .trim();
  } else if (rune.kind === 'armor_resilient') {
    nextName = nextName
      .replace(/\b(major|greater)\s+resilient\s+/gi, '')
      .replace(/\bresilient\s+/gi, '')
      .trim();
  }

  const remainingGp = Math.max(1, Math.round((item.gpValue - rune.priceGp) * 100) / 100);
  return {
    ...item,
    name: nextName || `${item.name} (Rune Removed)`,
    fundamentalRunes: remaining,
    gpValue: remainingGp,
    description: `${item.description} (${rune.name} transferred off via Grand Lodge rune-smithing.)`,
  };
}

export type RuneTransferRequest =
  | {
      mode: 'vault_to_weapon';
      vaultItemId: string;
      runeKind: 'weapon_potency' | 'weapon_striking';
      targetPcId: string;
      targetWeaponId: string;
    }
  | {
      mode: 'vault_to_armor';
      vaultItemId: string;
      runeKind: 'armor_potency' | 'armor_resilient';
      targetPcId: string;
    }
  | {
      mode: 'weapon_to_weapon';
      sourcePcId: string;
      sourceWeaponId: string;
      runeKind: 'weapon_potency' | 'weapon_striking';
      targetPcId: string;
      targetWeaponId: string;
    }
  | {
      mode: 'armor_to_armor';
      sourcePcId: string;
      runeKind: 'armor_potency' | 'armor_resilient';
      targetPcId: string;
    }
  | {
      mode: 'vault_to_handwraps';
      vaultItemId: string;
      runeKind: 'weapon_potency' | 'weapon_striking';
      targetPcId: string;
      targetItemId: string;
    };

export interface RuneTransferResult {
  ok: boolean;
  error?: string;
  updatedCampaign?: CampaignState;
  summary?: string;
  costGp?: number;
}

/**
 * Executes a PF2e Remastered fundamental rune transfer (10% of the moved rune's Price,
 * paid from Campaign Treasury) from a Vault item or another PC's gear onto a target weapon/armor.
 */
export function executeFundamentalRuneTransfer(
  campaign: CampaignState,
  req: RuneTransferRequest
): RuneTransferResult {
  const treasury = campaign.treasuryGp ?? 24;
  const afterSessionNumber = campaign.completedSessions.length;

  // 1. Vault Item -> PC Weapon
  if (req.mode === 'vault_to_weapon') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const rune = detectVaultFundamentalRunes(vaultItem).find((r) => r.kind === req.runeKind);
    if (!rune) return { ok: false, error: 'That Vault item does not carry the selected fundamental rune.' };
    if (treasury < rune.transferCostGp) {
      return {
        ok: false,
        error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).`,
      };
    }

    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    const targetWeapon = targetPc?.weapons.find((w) => w.id === req.targetWeaponId);
    if (!targetPc || !targetWeapon) return { ok: false, error: 'Target character or weapon not found.' };
    if (!weaponCanHoldFundamentalRunes(targetWeapon)) return { ok: false, error: 'Target must be a physical, permanent weapon that accepts runes.' };

    const curPot = getWeaponPotencyTier(targetWeapon);
    const curStr = getWeaponStrikingTier(targetWeapon);
    if (req.runeKind === 'weapon_potency' && curPot >= rune.tier) {
      return {
        ok: false,
        error: `${targetWeapon.name} already has a +${curPot} potency rune (equal or higher).`,
      };
    }
    if (req.runeKind === 'weapon_striking' && curStr >= rune.tier) {
      return {
        ok: false,
        error: `${targetWeapon.name} already has an equal or higher Striking rune.`,
      };
    }

    const nextPot = (req.runeKind === 'weapon_potency' ? rune.tier : curPot) as 0 | 1 | 2 | 3;
    const nextStr = (req.runeKind === 'weapon_striking' ? rune.tier : curStr) as 0 | 1 | 2 | 3;
    const updatedWeapon: WeaponAttack = {
      ...targetWeapon,
      name: formatWeaponNameWithRunes(targetWeapon.name, nextPot, nextStr),
      potency:nextPot,striking:nextStr,
      attackBonus:
        req.runeKind === 'weapon_potency'
          ? targetWeapon.attackBonus + (rune.tier - curPot)
          : targetWeapon.attackBonus,
      damageDice:
        req.runeKind === 'weapon_striking'
          ? targetWeapon.damageDice+(rune.tier-curStr)
          : targetWeapon.damageDice,
    };

    const summary = `Transferred ${rune.name} from ${vaultItem.name} onto ${targetPc.name}’s ${updatedWeapon.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };

    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripRuneFromVaultItem(v, rune) : v
        ),
        roster: campaign.roster.map((c) =>
          c.id === targetPc.id
            ? reconcileRenamedWeaponInventory(c,c.weapons.map((w) => (w.id === targetWeapon.id ? updatedWeapon : w)))
            : c
        ),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // 1b. Vault Item -> PC Handwraps of Mighty Blows
  if (req.mode === 'vault_to_handwraps') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const rune = detectVaultFundamentalRunes(vaultItem).find((r) => r.kind === req.runeKind);
    if (!rune) return { ok: false, error: 'That Vault item does not carry the selected fundamental rune.' };
    if (treasury < rune.transferCostGp) {
      return {
        ok: false,
        error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).`,
      };
    }

    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    const targetItem = targetPc?.inventory?.find(
      (i) => i.id === req.targetItemId && i.equipmentSourceId === HANDWRAPS_SOURCE_ID && i.quantity === 1
    );
    const current = targetItem ? handwrapsItemRunes(targetItem) : undefined;
    if (!targetPc || !targetItem || !current) {
      return { ok: false, error: 'Target character or Handwraps of Mighty Blows not found.' };
    }
    if (req.runeKind === 'weapon_potency' && current.potency >= rune.tier) {
      return { ok: false, error: `${targetItem.name} already has a +${current.potency} potency rune (equal or higher).` };
    }
    if (req.runeKind === 'weapon_striking' && current.striking >= rune.tier) {
      return { ok: false, error: `${targetItem.name} already has an equal or higher Striking rune.` };
    }

    const nextPot = (req.runeKind === 'weapon_potency' ? rune.tier : current.potency) as 0 | 1 | 2 | 3;
    const nextStr = (req.runeKind === 'weapon_striking' ? rune.tier : current.striking) as 0 | 1 | 2 | 3;
    const updatedName = formatWeaponNameWithRunes('Handwraps of Mighty Blows', nextPot, nextStr);
    const updatedItem = {
      ...targetItem,
      name: updatedName,
      weaponRunes: { potency: nextPot, striking: nextStr, property: [...current.propertyRunes] },
    };
    const summary = `Transferred ${rune.name} from ${vaultItem.name} onto ${targetPc.name}’s ${updatedName} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };
    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripRuneFromVaultItem(v, rune) : v
        ),
        roster: campaign.roster.map((c) =>
          c.id === targetPc.id
            ? {
                ...c,
                inventory: (c.inventory ?? []).map((i) => (i.id === targetItem.id ? updatedItem : i)),
              }
            : c
        ),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // 2. Vault Item -> PC Armor
  if (req.mode === 'vault_to_armor') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const rune = detectVaultFundamentalRunes(vaultItem).find((r) => r.kind === req.runeKind);
    if (!rune) return { ok: false, error: 'That Vault item does not carry the selected armor rune.' };
    if (treasury < rune.transferCostGp) {
      return {
        ok: false,
        error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).`,
      };
    }

    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    if (!targetPc) return { ok: false, error: 'Target character not found.' };

    if(!knownArmorRunes(targetPc))return {ok:false,error:'Confirm the worn armor rune tiers before transferring runes; legacy sheet totals may already contain bonuses.'};
    const curPot = getArmorPotencyTier(targetPc);
    const curRes = getArmorResilientTier(targetPc);
    if (req.runeKind === 'armor_potency' && curPot >= rune.tier) {
      return { ok: false, error: `${targetPc.name}’s armor already has +${curPot} Armor Potency.` };
    }
    if (req.runeKind === 'armor_resilient' && curRes >= rune.tier) {
      return { ok: false, error: `${targetPc.name}’s armor already has an equal or higher Resilient rune.` };
    }

    const updatedPc: CharacterSheet =
      req.runeKind === 'armor_potency'
        ? {
            ...targetPc,
            ac: targetPc.ac + (rune.tier - curPot),
            armorPotency: rune.tier,
            armorResilient: curRes,
          }
        : {
            ...targetPc,
            saves: {
              fortitude: targetPc.saves.fortitude + (rune.tier - curRes),
              reflex: targetPc.saves.reflex + (rune.tier - curRes),
              will: targetPc.saves.will + (rune.tier - curRes),
            },
            armorPotency: curPot,
            armorResilient: rune.tier,
          };

    const summary = `Transferred ${rune.name} from ${vaultItem.name} onto ${targetPc.name}’s armor (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };

    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripRuneFromVaultItem(v, rune) : v
        ),
        roster: campaign.roster.map((c) => (c.id === targetPc.id ? bindTransferredArmorRunes(targetPc,updatedPc) : c)),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // 3. PC Weapon <-> PC Weapon (Transfer or Swap!)
  if (req.mode === 'weapon_to_weapon') {
    if (req.sourcePcId === req.targetPcId && req.sourceWeaponId === req.targetWeaponId) {
      return { ok: false, error: 'Choose two different weapons to transfer a rune.' };
    }
    const srcPc = campaign.roster.find((c) => c.id === req.sourcePcId);
    const dstPc = campaign.roster.find((c) => c.id === req.targetPcId);
    const srcW = srcPc?.weapons.find((w) => w.id === req.sourceWeaponId);
    const dstW = dstPc?.weapons.find((w) => w.id === req.targetWeaponId);
    if (!srcPc || !dstPc || !srcW || !dstW) return { ok: false, error: 'Source or target weapon not found.' };
    if (!weaponCanHoldFundamentalRunes(srcW) || !weaponCanHoldFundamentalRunes(dstW)) return { ok: false, error: 'Both weapons must be physical, permanent rune carriers.' };

    const srcPot = getWeaponPotencyTier(srcW);
    const srcStr = getWeaponStrikingTier(srcW);
    const dstPot = getWeaponPotencyTier(dstW);
    const dstStr = getWeaponStrikingTier(dstW);

    const srcTier = req.runeKind === 'weapon_potency' ? srcPot : srcStr;
    const dstTier = req.runeKind === 'weapon_potency' ? dstPot : dstStr;
    if (srcTier === 0) {
      return { ok: false, error: `${srcW.name} does not have that fundamental rune to move.` };
    }
    if (srcTier === dstTier) {
      return { ok: false, error: 'Both weapons already carry the same tier of that rune.' };
    }

    // PF2e RAW: When swapping two runes, pay 10% of the higher-level rune's Price.
    const highestTier = Math.max(srcTier, dstTier) as 1 | 2 | 3;
    const rune = FUNDAMENTAL_RUNE_SPECS[req.runeKind][highestTier];
    if (treasury < rune.transferCostGp) {
      return {
        ok: false,
        error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).`,
      };
    }

    const nextSrcPot = (req.runeKind === 'weapon_potency' ? dstPot : srcPot) as 0 | 1 | 2 | 3;
    const nextSrcStr = (req.runeKind === 'weapon_striking' ? dstStr : srcStr) as 0 | 1 | 2 | 3;
    const nextDstPot = (req.runeKind === 'weapon_potency' ? srcPot : dstPot) as 0 | 1 | 2 | 3;
    const nextDstStr = (req.runeKind === 'weapon_striking' ? srcStr : dstStr) as 0 | 1 | 2 | 3;

    const updatedSrcW: WeaponAttack = {
      ...srcW,
      name: formatWeaponNameWithRunes(srcW.name, nextSrcPot, nextSrcStr),
      potency:nextSrcPot,striking:nextSrcStr,
      attackBonus:
        req.runeKind === 'weapon_potency' ? srcW.attackBonus + (nextSrcPot - srcPot) : srcW.attackBonus,
      damageDice:
        req.runeKind === 'weapon_striking'
          ? Math.max(1, srcW.damageDice + (nextSrcStr - srcStr))
          : srcW.damageDice,
    };
    const updatedDstW: WeaponAttack = {
      ...dstW,
      name: formatWeaponNameWithRunes(dstW.name, nextDstPot, nextDstStr),
      potency:nextDstPot,striking:nextDstStr,
      attackBonus:
        req.runeKind === 'weapon_potency' ? dstW.attackBonus + (nextDstPot - dstPot) : dstW.attackBonus,
      damageDice:
        req.runeKind === 'weapon_striking'
          ? Math.max(1, dstW.damageDice + (nextDstStr - dstStr))
          : dstW.damageDice,
    };

    const actionWord = dstTier > 0 ? 'Swapped' : 'Moved';
    const summary = `${actionWord} ${rune.name} from ${srcPc.name}’s ${srcW.name} → ${dstPc.name}’s ${updatedDstW.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: dstPc.id,
      characterName: dstPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };

    const updatedRoster = campaign.roster.map((c) => {
      if (c.id !== srcPc.id && c.id !== dstPc.id) return c;
      return reconcileRenamedWeaponInventory(c,c.weapons.map((w) => {
        if (c.id === srcPc.id && w.id === srcW.id) return updatedSrcW;
        if (c.id === dstPc.id && w.id === dstW.id) return updatedDstW;
        return w;
      }));
    });

    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        roster: updatedRoster,
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // 4. PC Armor <-> PC Armor (Transfer or Swap!)
  if (req.sourcePcId === req.targetPcId) {
    return { ok: false, error: 'Choose two different squad members to transfer an armor rune.' };
  }
  const srcPc = campaign.roster.find((c) => c.id === req.sourcePcId);
  const dstPc = campaign.roster.find((c) => c.id === req.targetPcId);
  if (!srcPc || !dstPc) return { ok: false, error: 'Source or target character not found.' };

  if(!knownArmorRunes(srcPc)||!knownArmorRunes(dstPc))return {ok:false,error:'Confirm both worn armor rune tiers before transferring runes.'};
  const srcPot = getArmorPotencyTier(srcPc);
  const srcRes = getArmorResilientTier(srcPc);
  const dstPot = getArmorPotencyTier(dstPc);
  const dstRes = getArmorResilientTier(dstPc);
  const srcTier = req.runeKind === 'armor_potency' ? srcPot : srcRes;
  const dstTier = req.runeKind === 'armor_potency' ? dstPot : dstRes;

  if (srcTier === 0) return { ok: false, error: `${srcPc.name}’s armor has no ${req.runeKind === 'armor_potency' ? 'Armor Potency' : 'Resilient'} rune to move.` };
  if (srcTier === dstTier) return { ok: false, error: 'Both characters already carry the same armor rune tier.' };

  const highestTier = Math.max(srcTier, dstTier) as 1 | 2 | 3;
  const rune = FUNDAMENTAL_RUNE_SPECS[req.runeKind][highestTier];
  if (treasury < rune.transferCostGp) {
    return {
      ok: false,
      error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).`,
    };
  }

  const nextSrcPc: CharacterSheet =
    req.runeKind === 'armor_potency'
      ? { ...srcPc, ac: srcPc.ac + (dstPot - srcPot), armorPotency: dstPot, armorResilient: srcRes }
      : {
          ...srcPc,
          saves: {
            fortitude: srcPc.saves.fortitude + (dstRes - srcRes),
            reflex: srcPc.saves.reflex + (dstRes - srcRes),
            will: srcPc.saves.will + (dstRes - srcRes),
          },
          armorPotency: srcPot,
          armorResilient: dstRes,
        };

  const nextDstPc: CharacterSheet =
    req.runeKind === 'armor_potency'
      ? { ...dstPc, ac: dstPc.ac + (srcPot - dstPot), armorPotency: srcPot, armorResilient: dstRes }
      : {
          ...dstPc,
          saves: {
            fortitude: dstPc.saves.fortitude + (srcRes - dstRes),
            reflex: dstPc.saves.reflex + (srcRes - dstRes),
            will: dstPc.saves.will + (srcRes - dstRes),
          },
          armorPotency: dstPot,
          armorResilient: srcRes,
        };

  const summary = `${dstTier > 0 ? 'Swapped' : 'Moved'} ${rune.name} from ${srcPc.name}’s armor → ${dstPc.name}’s armor (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
  const record: DowntimeActivityRecord = {
    id: `dt-rune-${Date.now()}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber,
    characterId: dstPc.id,
    characterName: dstPc.name,
    activityType: 'rune_transfer',
    summary,
    goldDeltaGp: -rune.transferCostGp,
  };

  return {
    ok: true,
    summary,
    costGp: rune.transferCostGp,
    updatedCampaign: {
      ...campaign,
      treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
      roster: campaign.roster.map((c) =>
        c.id === srcPc.id ? bindTransferredArmorRunes(srcPc,nextSrcPc) : c.id === dstPc.id ? bindTransferredArmorRunes(dstPc,nextDstPc) : c
      ),
      downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
    },
  };
}

/** Detect supported weapon property runes on a Vault weapon or runestone. */
export function detectVaultPropertyRunes(item: CampaignVaultItem): PropertyRuneSpec[] {
  if (item.sold) return [];
  const carrier = vaultRuneCarrier(item);
  if (carrier !== 'runestone' && carrier !== 'weapon') return [];
  const source = item.equipmentSourceId ? lookupEquipment(item.equipmentSourceId) : undefined;
  const looseKey = source ? LOOSE_WEAPON_PROPERTY_RUNES[source.id] : undefined;
  const rawProps = (source?.stats.runes as { property?: unknown } | undefined)?.property;
  const rawKeys = item.propertyRunes ?? (looseKey ? [looseKey] : Array.isArray(rawProps) ? rawProps.filter((v): v is string => typeof v === 'string') : []);
  const seen = new Set<PropertyRuneKey>();
  const found: PropertyRuneSpec[] = [];
  for (const raw of rawKeys) {
    const key = normalizeWeaponPropertyRuneKey(raw);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const spec = WEAPON_PROPERTY_RUNE_SPECS[key];
    found.push(carrier === 'runestone' ? { ...spec, transferCostGp: 0 } : spec);
  }
  return found;
}

function stripPropertyRuneFromVaultItem(item: CampaignVaultItem, rune: PropertyRuneSpec): CampaignVaultItem {
  const carrier = vaultRuneCarrier(item);
  const remaining = detectVaultPropertyRunes(item)
    .filter((r) => r.key !== rune.key)
    .map((r) => r.key);
  if (carrier === 'runestone') {
    return { ...item, propertyRunes: remaining, sold: remaining.length === 0 };
  }
  const remainingGp = Math.max(1, Math.round((item.gpValue - rune.priceGp) * 100) / 100);
  return {
    ...item,
    propertyRunes: remaining,
    gpValue: remainingGp,
    description: `${item.description} (${rune.name} rune transferred off via Grand Lodge rune-smithing.)`,
  };
}

function applyWeaponPropertyRuneUpgrade(
  existing: WeaponAttack['propertyRunes'],
  potency: number,
  rune: PropertyRuneSpec,
  weaponName: string
): { ok: true; next: WeaponAttack['propertyRunes'] } | { ok: false; error: string } {
  if (existing.some((r) => normalizeWeaponPropertyRuneKey(r.name) === rune.key)) {
    return { ok: false, error: `${weaponName} already has a ${rune.name} rune.` };
  }
  let replaceIndex = -1;
  if (rune.family) {
    for (let idx = 0; idx < existing.length; idx++) {
      if (existing[idx].grantedBy) continue;
      const spec = lookupWeaponPropertyRune(existing[idx].name);
      if (spec?.family === rune.family) {
        if ((spec.tier ?? 1) >= (rune.tier ?? 1)) {
          return { ok: false, error: `${weaponName} already has an equal or higher ${rune.name} rune.` };
        }
        replaceIndex = idx;
        break;
      }
    }
  }
  const permanentCount = existing.filter((r) => !r.grantedBy).length;
  if (replaceIndex < 0 && permanentCount >= potency) {
    return { ok: false, error: `${weaponName} has no open property rune slots (${permanentCount}/${potency}).` };
  }
  const entry = weaponPropertyRuneEntry(rune);
  const next =
    replaceIndex >= 0
      ? existing.map((r, i) => (i === replaceIndex ? entry : r))
      : [...existing, entry];
  return { ok: true, next };
}

export type PropertyRuneTransferRequest =
  | {
      mode: 'vault_to_weapon';
      vaultItemId: string;
      runeKey: PropertyRuneKey;
      targetPcId: string;
      targetWeaponId: string;
    }
  | {
      mode: 'weapon_to_weapon';
      sourcePcId: string;
      sourceWeaponId: string;
      runeKey: PropertyRuneKey;
      targetPcId: string;
      targetWeaponId: string;
    }
  | {
      mode: 'vault_to_handwraps';
      vaultItemId: string;
      runeKey: PropertyRuneKey;
      targetPcId: string;
      targetItemId: string;
    };

/**
 * Etch or transfer a supported weapon property rune from the shared catalog.
 * Enforces PF2e usage requirements, potency capacity (1 property rune per +1 potency),
 * non-stacking family tier upgrades, duplicate prevention, 0 gp runestone etching vs
 * 10% transfer fee, and treasury/vault/downtime settlement.
 */
export function executePropertyRuneTransfer(
  campaign: CampaignState,
  req: PropertyRuneTransferRequest
): RuneTransferResult {
  const treasury = campaign.treasuryGp ?? 24;
  const afterSessionNumber = campaign.completedSessions.length;

  if (req.mode === 'vault_to_weapon') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const rune = detectVaultPropertyRunes(vaultItem).find((r) => r.key === req.runeKey);
    if (!rune) return { ok: false, error: 'That Vault item does not carry the selected property rune.' };
    if (treasury < rune.transferCostGp) {
      return { ok: false, error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
    }
    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    const targetWeapon = targetPc?.weapons.find((w) => w.id === req.targetWeaponId);
    if (!targetPc || !targetWeapon) return { ok: false, error: 'Target character or weapon not found.' };
    if (!weaponCanHoldFundamentalRunes(targetWeapon)) {
      return { ok: false, error: 'Target must be a physical, permanent weapon that accepts runes.' };
    }
    if (isSpecificMagicWeapon(targetWeapon)) {
      return { ok: false, error: `${targetWeapon.name} is a specific magic weapon, so it cannot take property runes.` };
    }
    if (!weaponAcceptsPropertyRune(targetWeapon, rune)) {
      return { ok: false, error: `${targetWeapon.name} does not meet the usage requirements for a ${rune.name} rune.` };
    }
    const potency = getWeaponPotencyTier(targetWeapon);
    if (potency < 1) {
      return { ok: false, error: `${targetWeapon.name} needs at least a +1 weapon potency rune before etching a property rune.` };
    }
    const applied = applyWeaponPropertyRuneUpgrade(targetWeapon.propertyRunes, potency, rune, targetWeapon.name);
    if (!applied.ok) return { ok: false, error: applied.error };
    const updatedWeapon: WeaponAttack = {
      ...targetWeapon,
      propertyRunes: applied.next,
    };
    const summary = `Etched ${rune.name} rune from ${vaultItem.name} onto ${targetPc.name}’s ${updatedWeapon.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };
    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripPropertyRuneFromVaultItem(v, rune) : v
        ),
        roster: campaign.roster.map((c) =>
          c.id === targetPc.id
            ? { ...c, weapons: c.weapons.map((w) => (w.id === targetWeapon.id ? updatedWeapon : w)) }
            : c
        ),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  if (req.mode === 'vault_to_handwraps') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const rune = detectVaultPropertyRunes(vaultItem).find((r) => r.key === req.runeKey);
    if (!rune) return { ok: false, error: 'That Vault item does not carry the selected property rune.' };
    if (!handwrapsAcceptsPropertyRune(rune)) {
      return { ok: false, error: `Handwraps of Mighty Blows cannot accept a ${rune.name} rune.` };
    }
    if (treasury < rune.transferCostGp) {
      return { ok: false, error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
    }
    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    const targetItem = targetPc?.inventory?.find(
      (i) => i.id === req.targetItemId && i.equipmentSourceId === HANDWRAPS_SOURCE_ID && i.quantity === 1
    );
    const current = targetItem ? handwrapsItemRunes(targetItem) : undefined;
    if (!targetPc || !targetItem || !current) {
      return { ok: false, error: 'Target character or Handwraps of Mighty Blows not found.' };
    }
    if (current.potency < 1) {
      return { ok: false, error: `${targetItem.name} needs at least a +1 weapon potency rune before etching a property rune.` };
    }
    if (current.propertyRunes.some((name) => normalizeWeaponPropertyRuneKey(name) === rune.key)) {
      return { ok: false, error: `${targetItem.name} already has a ${rune.name} rune.` };
    }
    let replaceIndex = -1;
    if (rune.family) {
      for (let idx = 0; idx < current.propertyRunes.length; idx++) {
        const spec = lookupWeaponPropertyRune(current.propertyRunes[idx]);
        if (spec?.family === rune.family) {
          if ((spec.tier ?? 1) >= (rune.tier ?? 1)) {
            return { ok: false, error: `${targetItem.name} already has an equal or higher ${rune.name} rune.` };
          }
          replaceIndex = idx;
          break;
        }
      }
    }
    if (replaceIndex < 0 && current.propertyRunes.length >= current.potency) {
      return { ok: false, error: `${targetItem.name} has no open property rune slots (${current.propertyRunes.length}/${current.potency}).` };
    }
    const nextProps =
      replaceIndex >= 0
        ? current.propertyRunes.map((name, idx) => (idx === replaceIndex ? rune.name : name))
        : [...current.propertyRunes, rune.name];
    const updatedItem = {
      ...targetItem,
      weaponRunes: {
        potency: current.potency,
        striking: current.striking,
        property: nextProps,
      },
    };
    const summary = `Etched ${rune.name} rune from ${vaultItem.name} onto ${targetPc.name}’s ${targetItem.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };
    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripPropertyRuneFromVaultItem(v, rune) : v
        ),
        roster: campaign.roster.map((c) =>
          c.id === targetPc.id
            ? {
                ...c,
                inventory: (c.inventory ?? []).map((i) => (i.id === targetItem.id ? updatedItem : i)),
              }
            : c
        ),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // weapon_to_weapon
  if (req.sourcePcId === req.targetPcId && req.sourceWeaponId === req.targetWeaponId) {
    return { ok: false, error: 'Choose two different weapons to transfer a property rune.' };
  }
  const srcPc = campaign.roster.find((c) => c.id === req.sourcePcId);
  const dstPc = campaign.roster.find((c) => c.id === req.targetPcId);
  const srcW = srcPc?.weapons.find((w) => w.id === req.sourceWeaponId);
  const dstW = dstPc?.weapons.find((w) => w.id === req.targetWeaponId);
  if (!srcPc || !dstPc || !srcW || !dstW) return { ok: false, error: 'Source or target weapon not found.' };
  if (!weaponCanHoldFundamentalRunes(srcW) || !weaponCanHoldFundamentalRunes(dstW)) {
    return { ok: false, error: 'Both weapons must be physical, permanent rune carriers.' };
  }
  const rune = WEAPON_PROPERTY_RUNE_SPECS[req.runeKey];
  if (!rune) return { ok: false, error: 'Unsupported property rune.' };
  const srcIndex = srcW.propertyRunes.findIndex((r) => !r.grantedBy && normalizeWeaponPropertyRuneKey(r.name) === rune.key);
  if (srcIndex < 0) return { ok: false, error: `${srcW.name} does not carry a permanent ${rune.name} rune.` };
  if (isSpecificMagicWeapon(dstW)) {
    return { ok: false, error: `${dstW.name} is a specific magic weapon, so it cannot take property runes.` };
  }
  if (!weaponAcceptsPropertyRune(dstW, rune)) {
    return { ok: false, error: `${dstW.name} does not meet the usage requirements for a ${rune.name} rune.` };
  }
  const dstPotency = getWeaponPotencyTier(dstW);
  if (dstPotency < 1) {
    return { ok: false, error: `${dstW.name} needs at least a +1 weapon potency rune before receiving a property rune.` };
  }
  const applied = applyWeaponPropertyRuneUpgrade(dstW.propertyRunes, dstPotency, rune, dstW.name);
  if (!applied.ok) return { ok: false, error: applied.error };
  if (treasury < rune.transferCostGp) {
    return { ok: false, error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
  }
  const updatedSrcW: WeaponAttack = {
    ...srcW,
    propertyRunes: srcW.propertyRunes.filter((_, idx) => idx !== srcIndex),
  };
  const updatedDstW: WeaponAttack = {
    ...dstW,
    propertyRunes: applied.next,
  };
  const summary = `Moved ${rune.name} rune from ${srcPc.name}’s ${srcW.name} → ${dstPc.name}’s ${dstW.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
  const record: DowntimeActivityRecord = {
    id: `dt-rune-${Date.now()}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber,
    characterId: dstPc.id,
    characterName: dstPc.name,
    activityType: 'rune_transfer',
    summary,
    goldDeltaGp: -rune.transferCostGp,
  };
  return {
    ok: true,
    summary,
    costGp: rune.transferCostGp,
    updatedCampaign: {
      ...campaign,
      treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
      roster: campaign.roster.map((c) => {
        if (c.id !== srcPc.id && c.id !== dstPc.id) return c;
        return {
          ...c,
          weapons: c.weapons.map((w) => {
            if (c.id === srcPc.id && w.id === srcW.id) return updatedSrcW;
            if (c.id === dstPc.id && w.id === dstW.id) return updatedDstW;
            return w;
          }),
        };
      }),
      downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
    },
  };
}

export interface DetectedArmorPropertyRune extends ArmorPropertyRuneSpec {
  element?: EnergyResistantElement;
  token?: string;
}

/** Detect supported armor property runes on a Vault armor suit or runestone. */
export function detectVaultArmorPropertyRunes(item: CampaignVaultItem): DetectedArmorPropertyRune[] {
  if (item.sold) return [];
  const carrier = vaultRuneCarrier(item);
  if (carrier !== 'runestone' && carrier !== 'armor') return [];
  const source = item.equipmentSourceId ? lookupEquipment(item.equipmentSourceId) : undefined;
  const looseKey = source ? LOOSE_ARMOR_PROPERTY_RUNES[source.id] : undefined;
  const rawProps = (source?.stats.runes as { property?: unknown } | undefined)?.property;
  const rawTokens =
    item.propertyRunes ??
    (looseKey
      ? [
          item.energyResistantElement && ARMOR_PROPERTY_RUNE_SPECS[looseKey].requiresElement
            ? formatArmorPropertyRuneToken(looseKey, item.energyResistantElement)
            : looseKey,
        ]
      : Array.isArray(rawProps)
        ? rawProps.filter((v): v is string => typeof v === 'string')
        : []);
  const seen = new Set<string>();
  const found: DetectedArmorPropertyRune[] = [];
  for (const raw of rawTokens) {
    const parsed = parseArmorPropertyRuneToken(raw);
    if (parsed) {
      if (seen.has(parsed.token)) continue;
      seen.add(parsed.token);
      found.push({
        ...(carrier === 'runestone' ? { ...parsed.spec, transferCostGp: 0 } : parsed.spec),
        ...(parsed.element ? { element: parsed.element } : {}),
        token: parsed.token,
      });
      continue;
    }
    const bare = raw.trim().toLowerCase().replace(/[()]/g, '').replace(/\s+/g, '-') as ArmorPropertyRuneKey;
    if (Object.prototype.hasOwnProperty.call(ARMOR_PROPERTY_RUNE_SPECS, bare)) {
      const spec = ARMOR_PROPERTY_RUNE_SPECS[bare];
      const element = spec.requiresElement ? item.energyResistantElement : undefined;
      const token = element ? formatArmorPropertyRuneToken(spec.key, element) : undefined;
      const dedupeKey = token ?? spec.key;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      found.push({
        ...(carrier === 'runestone' ? { ...spec, transferCostGp: 0 } : spec),
        ...(element ? { element } : {}),
        ...(token ? { token } : {}),
      });
    }
  }
  return found;
}

function stripArmorPropertyRuneFromVaultItem(
  item: CampaignVaultItem,
  rune: DetectedArmorPropertyRune
): CampaignVaultItem {
  const carrier = vaultRuneCarrier(item);
  const remaining = detectVaultArmorPropertyRunes(item)
    .filter((r) => (rune.token ? r.token !== rune.token : r.key !== rune.key))
    .map((r) => r.token ?? r.key);
  if (carrier === 'runestone') {
    return { ...item, propertyRunes: remaining, sold: remaining.length === 0 };
  }
  const remainingGp = Math.max(1, Math.round((item.gpValue - rune.priceGp) * 100) / 100);
  return {
    ...item,
    propertyRunes: remaining,
    gpValue: remainingGp,
    description: `${item.description} (${rune.name} rune transferred off via Grand Lodge rune-smithing.)`,
  };
}

function applyArmorPropertyRuneUpgrade(
  existing: readonly string[],
  potency: number,
  spec: ArmorPropertyRuneSpec,
  element: EnergyResistantElement | undefined,
  armorName: string
): { ok: true; next: string[]; token: string } | { ok: false; error: string } {
  const token = formatArmorPropertyRuneToken(spec.key, element);
  if (existing.some((raw) => parseArmorPropertyRuneToken(raw)?.token === token)) {
    return { ok: false, error: `${armorName} already has a ${spec.name}${element ? ` (${element})` : ''} rune.` };
  }
  let replaceIndex = -1;
  for (let idx = 0; idx < existing.length; idx++) {
    const parsed = parseArmorPropertyRuneToken(existing[idx]);
    if (!parsed) continue;
    if (parsed.spec.family !== spec.family) continue;
    if (spec.requiresElement && parsed.element !== element) continue;
    if (parsed.spec.tier >= spec.tier) {
      return {
        ok: false,
        error: `${armorName} already has an equal or higher ${spec.name}${element ? ` (${element})` : ''} rune.`,
      };
    }
    replaceIndex = idx;
    break;
  }
  if (replaceIndex < 0 && existing.length >= potency) {
    return { ok: false, error: `${armorName} has no open property rune slots (${existing.length}/${potency}).` };
  }
  const next =
    replaceIndex >= 0
      ? existing.map((t, i) => (i === replaceIndex ? token : t))
      : [...existing, token];
  return { ok: true, next, token };
}

export type ArmorPropertyRuneTransferRequest =
  | {
      mode: 'vault_to_armor';
      vaultItemId: string;
      runeKey: ArmorPropertyRuneKey;
      element?: EnergyResistantElement;
      targetPcId: string;
    }
  | {
      mode: 'armor_to_armor';
      sourcePcId: string;
      runeToken: string;
      targetPcId: string;
    };

/**
 * Etch or transfer a supported armor property rune (Shadow, Slick, Quenching, Energy-Resistant).
 * Enforces PF2e usage requirements (e.g., Shadow requires light/medium nonmetal armor),
 * potency slot capacity, non-stacking family upgrades, distinct elemental Energy-Resistant slots,
 * and treasury/vault/downtime settlement.
 */
export function executeArmorPropertyRuneTransfer(
  campaign: CampaignState,
  req: ArmorPropertyRuneTransferRequest
): RuneTransferResult {
  const treasury = campaign.treasuryGp ?? 24;
  const afterSessionNumber = campaign.completedSessions.length;

  if (req.mode === 'vault_to_armor') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const detected = detectVaultArmorPropertyRunes(vaultItem).find(
      (r) => r.key === req.runeKey && (!r.element || !req.element || r.element === req.element)
    );
    if (!detected) return { ok: false, error: 'That Vault item does not carry the selected armor property rune.' };
    if (treasury < detected.transferCostGp) {
      return { ok: false, error: `Need ${formatGpAmount(detected.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
    }
    const chosenElement = detected.requiresElement ? (req.element ?? detected.element) : undefined;
    if (detected.requiresElement && (!chosenElement || !ENERGY_RESISTANT_ELEMENTS.includes(chosenElement))) {
      return { ok: false, error: `Choose an energy type (${ENERGY_RESISTANT_ELEMENTS.join(', ')}) for ${detected.name}.` };
    }
    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    if (!targetPc) return { ok: false, error: 'Target character not found.' };
    const carrier = verifiedWornRuneCarrier(targetPc);
    if (!carrier) {
      return { ok: false, error: 'Confirm the worn armor rune tiers before etching armor property runes.' };
    }
    const potency = getArmorPotencyTier(targetPc);
    if (potency < 1) {
      return { ok: false, error: `${carrier.name} needs at least a +1 armor potency rune before etching a property rune.` };
    }
    const armorSource = resolveEquipmentReference(carrier.equipmentSourceId, [carrier.name], 'armor');
    if (!armorAcceptsPropertyRune(armorSource, detected)) {
      return { ok: false, error: `${carrier.name} does not meet the usage requirements for a ${detected.name} rune.` };
    }
    const existingProps = carrier.armorRunes?.property ?? [];
    const applied = applyArmorPropertyRuneUpgrade(existingProps, potency, detected, chosenElement, carrier.name);
    if (!applied.ok) return { ok: false, error: applied.error };

    const label = chosenElement ? `${detected.name} (${chosenElement})` : detected.name;
    const summary = `Etched ${label} rune from ${vaultItem.name} onto ${targetPc.name}’s ${carrier.name} (${formatGpAmount(detected.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -detected.transferCostGp,
    };
    const nextInventory = ensureCharacterInventory(targetPc).map((i) =>
      i.id === carrier.id
        ? {
            ...i,
            armorRunes: {
              potency: carrier.armorRunes!.potency,
              resilient: carrier.armorRunes!.resilient,
              property: applied.next,
            },
            investable: true,
          }
        : i
    );
    return {
      ok: true,
      summary,
      costGp: detected.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - detected.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripArmorPropertyRuneFromVaultItem(v, detected) : v
        ),
        roster: campaign.roster.map((c) => (c.id === targetPc.id ? { ...c, inventory: nextInventory } : c)),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // armor_to_armor
  if (req.sourcePcId === req.targetPcId) {
    return { ok: false, error: 'Choose two different squad members to transfer an armor property rune.' };
  }
  const srcPc = campaign.roster.find((c) => c.id === req.sourcePcId);
  const dstPc = campaign.roster.find((c) => c.id === req.targetPcId);
  if (!srcPc || !dstPc) return { ok: false, error: 'Source or target character not found.' };
  const srcCarrier = verifiedWornRuneCarrier(srcPc);
  const dstCarrier = verifiedWornRuneCarrier(dstPc);
  if (!srcCarrier || !dstCarrier) {
    return { ok: false, error: 'Confirm worn armor rune tiers on both characters before transferring property runes.' };
  }
  const parsed = parseArmorPropertyRuneToken(req.runeToken);
  if (!parsed) return { ok: false, error: 'Unsupported armor property rune.' };
  const srcProps = srcCarrier.armorRunes?.property ?? [];
  const srcIndex = srcProps.findIndex((raw) => parseArmorPropertyRuneToken(raw)?.token === parsed.token);
  if (srcIndex < 0) return { ok: false, error: `${srcCarrier.name} does not carry that armor property rune.` };
  const dstPotency = getArmorPotencyTier(dstPc);
  if (dstPotency < 1) {
    return { ok: false, error: `${dstCarrier.name} needs at least a +1 armor potency rune before receiving a property rune.` };
  }
  const dstArmorSource = resolveEquipmentReference(dstCarrier.equipmentSourceId, [dstCarrier.name], 'armor');
  if (!armorAcceptsPropertyRune(dstArmorSource, parsed.spec)) {
    return { ok: false, error: `${dstCarrier.name} does not meet the usage requirements for a ${parsed.spec.name} rune.` };
  }
  const dstProps = dstCarrier.armorRunes?.property ?? [];
  const applied = applyArmorPropertyRuneUpgrade(dstProps, dstPotency, parsed.spec, parsed.element, dstCarrier.name);
  if (!applied.ok) return { ok: false, error: applied.error };
  if (treasury < parsed.spec.transferCostGp) {
    return { ok: false, error: `Need ${formatGpAmount(parsed.spec.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
  }
  const nextSrcProps = srcProps.filter((_, idx) => idx !== srcIndex);
  const srcInventory = ensureCharacterInventory(srcPc).map((i) =>
    i.id === srcCarrier.id
      ? {
          ...i,
          armorRunes: {
            potency: srcCarrier.armorRunes!.potency,
            resilient: srcCarrier.armorRunes!.resilient,
            ...(nextSrcProps.length ? { property: nextSrcProps } : {}),
          },
        }
      : i
  );
  const dstInventory = ensureCharacterInventory(dstPc).map((i) =>
    i.id === dstCarrier.id
      ? {
          ...i,
          armorRunes: {
            potency: dstCarrier.armorRunes!.potency,
            resilient: dstCarrier.armorRunes!.resilient,
            property: applied.next,
          },
          investable: true,
        }
      : i
  );
  const label = parsed.element ? `${parsed.spec.name} (${parsed.element})` : parsed.spec.name;
  const summary = `Moved ${label} rune from ${srcPc.name}’s ${srcCarrier.name} → ${dstPc.name}’s ${dstCarrier.name} (${formatGpAmount(parsed.spec.transferCostGp)} PF2e transfer fee).`;
  const record: DowntimeActivityRecord = {
    id: `dt-rune-${Date.now()}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber,
    characterId: dstPc.id,
    characterName: dstPc.name,
    activityType: 'rune_transfer',
    summary,
    goldDeltaGp: -parsed.spec.transferCostGp,
  };
  return {
    ok: true,
    summary,
    costGp: parsed.spec.transferCostGp,
    updatedCampaign: {
      ...campaign,
      treasuryGp: Math.round((treasury - parsed.spec.transferCostGp) * 100) / 100,
      roster: campaign.roster.map((c) =>
        c.id === srcPc.id
          ? { ...c, inventory: srcInventory }
          : c.id === dstPc.id
            ? { ...c, inventory: dstInventory }
            : c
      ),
      downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
    },
  };
}

/** Detect a shield reinforcing rune on a Vault runestone or shield. */
export function detectVaultReinforcingRune(item: CampaignVaultItem): ReinforcingRuneSpec | undefined {
  if (item.sold) return undefined;
  const carrier = vaultRuneCarrier(item);
  if (carrier !== 'runestone' && carrier !== 'shield') return undefined;
  const source = item.equipmentSourceId ? lookupEquipment(item.equipmentSourceId) : undefined;
  const tier = item.shieldReinforcingTier ?? (source ? looseReinforcingRunes[source.id] : undefined);
  if (!tier || !Object.prototype.hasOwnProperty.call(REINFORCING_RUNE_SPECS, tier)) return undefined;
  const spec = REINFORCING_RUNE_SPECS[tier];
  return carrier === 'runestone' ? { ...spec, transferCostGp: 0 } : spec;
}

function stripReinforcingRuneFromVaultItem(item: CampaignVaultItem, rune: ReinforcingRuneSpec): CampaignVaultItem {
  const carrier = vaultRuneCarrier(item);
  if (carrier === 'runestone') {
    return { ...item, shieldReinforcingTier: undefined, sold: true };
  }
  const remainingGp = Math.max(1, Math.round((item.gpValue - rune.priceGp) * 100) / 100);
  return {
    ...item,
    shieldReinforcingTier: undefined,
    gpValue: remainingGp,
    description: `${item.description} (${rune.name} transferred off via Grand Lodge rune-smithing.)`,
  };
}

export type ShieldRuneTransferRequest =
  | {
      mode: 'vault_to_shield';
      vaultItemId: string;
      targetPcId: string;
    }
  | {
      mode: 'shield_to_shield';
      sourcePcId: string;
      targetPcId: string;
    };

/**
 * Etch or transfer a shield Reinforcing Rune (Minor through Supreme) onto a mundane catalog shield.
 * Rejects specific magic shields (Sturdy Shield, Glamorous Buckler) and preserves Champion Blessed Shield projection.
 */
export function executeShieldRuneTransfer(
  campaign: CampaignState,
  req: ShieldRuneTransferRequest
): RuneTransferResult {
  const treasury = campaign.treasuryGp ?? 24;
  const afterSessionNumber = campaign.completedSessions.length;

  if (req.mode === 'vault_to_shield') {
    const vaultItem = (campaign.vaultItems ?? []).find((v) => v.id === req.vaultItemId && !v.sold);
    if (!vaultItem) return { ok: false, error: 'Selected Vault item is no longer available.' };
    const rune = detectVaultReinforcingRune(vaultItem);
    if (!rune) return { ok: false, error: 'That Vault item does not carry a reinforcing rune.' };
    if (treasury < rune.transferCostGp) {
      return { ok: false, error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
    }
    const targetPc = campaign.roster.find((c) => c.id === req.targetPcId);
    if (!targetPc?.shield) return { ok: false, error: 'Target character does not carry a shield.' };
    const curTier = targetPc.shield.reinforcingRuneTier;
    if (curTier && REINFORCING_TIERS.indexOf(curTier) >= REINFORCING_TIERS.indexOf(rune.tier)) {
      return { ok: false, error: `${targetPc.shield.name} already has an equal or higher reinforcing rune.` };
    }
    const applied = applyReinforcingRuneToShield(targetPc.shield, rune.tier);
    if (!applied) {
      return { ok: false, error: `${targetPc.shield.name} cannot accept a reinforcing rune (specific or non-standard shield).` };
    }
    const finalShield = ownsBlessedShield(targetPc) ? projectBlessedShield(applied, targetPc.level) : applied;
    const summary = `Etched ${rune.name} from ${vaultItem.name} onto ${targetPc.name}’s ${finalShield.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
    const record: DowntimeActivityRecord = {
      id: `dt-rune-${Date.now()}`,
      timestamp: new Date().toISOString(),
      afterSessionNumber,
      characterId: targetPc.id,
      characterName: targetPc.name,
      activityType: 'rune_transfer',
      summary,
      goldDeltaGp: -rune.transferCostGp,
    };
    return {
      ok: true,
      summary,
      costGp: rune.transferCostGp,
      updatedCampaign: {
        ...campaign,
        treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
        vaultItems: (campaign.vaultItems ?? []).map((v) =>
          v.id === vaultItem.id ? stripReinforcingRuneFromVaultItem(v, rune) : v
        ),
        roster: campaign.roster.map((c) => (c.id === targetPc.id ? { ...c, shield: finalShield } : c)),
        downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
      },
    };
  }

  // shield_to_shield
  if (req.sourcePcId === req.targetPcId) {
    return { ok: false, error: 'Choose two different squad members to transfer a shield rune.' };
  }
  const srcPc = campaign.roster.find((c) => c.id === req.sourcePcId);
  const dstPc = campaign.roster.find((c) => c.id === req.targetPcId);
  if (!srcPc?.shield || !dstPc?.shield) return { ok: false, error: 'Source or target shield not found.' };
  const srcTier = srcPc.shield.reinforcingRuneTier;
  const dstTier = dstPc.shield.reinforcingRuneTier;
  if (!srcTier) return { ok: false, error: `${srcPc.shield.name} has no reinforcing rune to move.` };
  if (srcTier === dstTier) return { ok: false, error: 'Both shields already carry the same reinforcing rune tier.' };
  const highestTier = dstTier && REINFORCING_TIERS.indexOf(dstTier) > REINFORCING_TIERS.indexOf(srcTier) ? dstTier : srcTier;
  const rune = REINFORCING_RUNE_SPECS[highestTier];
  if (treasury < rune.transferCostGp) {
    return { ok: false, error: `Need ${formatGpAmount(rune.transferCostGp)} in Treasury (10% PF2e transfer fee).` };
  }
  const nextSrcApplied = applyReinforcingRuneToShield(srcPc.shield, dstTier);
  const nextDstApplied = applyReinforcingRuneToShield(dstPc.shield, srcTier);
  if (!nextSrcApplied || !nextDstApplied) {
    return { ok: false, error: 'Both shields must be mundane catalog shields that accept reinforcing runes.' };
  }
  const finalSrc = ownsBlessedShield(srcPc) ? projectBlessedShield(nextSrcApplied, srcPc.level) : nextSrcApplied;
  const finalDst = ownsBlessedShield(dstPc) ? projectBlessedShield(nextDstApplied, dstPc.level) : nextDstApplied;
  const summary = `${dstTier ? 'Swapped' : 'Moved'} ${rune.name} from ${srcPc.name}’s ${srcPc.shield.name} → ${dstPc.name}’s ${dstPc.shield.name} (${formatGpAmount(rune.transferCostGp)} PF2e transfer fee).`;
  const record: DowntimeActivityRecord = {
    id: `dt-rune-${Date.now()}`,
    timestamp: new Date().toISOString(),
    afterSessionNumber,
    characterId: dstPc.id,
    characterName: dstPc.name,
    activityType: 'rune_transfer',
    summary,
    goldDeltaGp: -rune.transferCostGp,
  };
  return {
    ok: true,
    summary,
    costGp: rune.transferCostGp,
    updatedCampaign: {
      ...campaign,
      treasuryGp: Math.round((treasury - rune.transferCostGp) * 100) / 100,
      roster: campaign.roster.map((c) =>
        c.id === srcPc.id ? { ...c, shield: finalSrc } : c.id === dstPc.id ? { ...c, shield: finalDst } : c
      ),
      downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
    },
  };
}
