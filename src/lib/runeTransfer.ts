import {
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  DowntimeActivityRecord,
  WeaponAttack,
} from '../types/pf2e';
import { formatGpAmount } from './campaignEngine';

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

export function getWeaponPotencyTier(weapon: WeaponAttack): 0 | 1 | 2 | 3 {
  const m = weapon.name.trim().match(/^\+([1-3])\b/);
  if (!m) return 0;
  return Number(m[1]) as 1 | 2 | 3;
}

export function getWeaponStrikingTier(weapon: WeaponAttack): 0 | 1 | 2 | 3 {
  const n = weapon.name.toLowerCase();
  const byName = n.includes('major striking') ? 3 : n.includes('greater striking') ? 2 : n.includes('striking') ? 1 : 0;
  const byDice = Math.max(0, Math.min(3, (weapon.damageDice ?? 1) - 1));
  return Math.max(byName, byDice) as 0 | 1 | 2 | 3;
}

export function getArmorPotencyTier(pc: CharacterSheet): 0 | 1 | 2 | 3 {
  if (typeof pc.armorPotency === 'number') {
    return Math.max(0, Math.min(3, pc.armorPotency)) as 0 | 1 | 2 | 3;
  }
  return (pc.level >= 18 ? 3 : pc.level >= 11 ? 2 : pc.level >= 5 ? 1 : 0) as 0 | 1 | 2 | 3;
}

export function getArmorResilientTier(pc: CharacterSheet): 0 | 1 | 2 | 3 {
  if (typeof pc.armorResilient === 'number') {
    return Math.max(0, Math.min(3, pc.armorResilient)) as 0 | 1 | 2 | 3;
  }
  return (pc.level >= 20 ? 3 : pc.level >= 14 ? 2 : pc.level >= 8 ? 1 : 0) as 0 | 1 | 2 | 3;
}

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

/**
 * Inspects a Party Vault item name/description to detect transferable PF2e fundamental runes.
 */
export function detectVaultFundamentalRunes(item: CampaignVaultItem): FundamentalRuneSpec[] {
  if (item.sold) return [];
  const text = `${item.name} ${item.description}`.toLowerCase();
  const nameLower = item.name.toLowerCase();
  const found: FundamentalRuneSpec[] = [];

  const isArmorItem =
    /\b(armor|breastplate|chain|leather|plate|studded|scale|hide|robes?|explorer'?s clothing|resilient)\b/i.test(nameLower);
  const isStandaloneWeaponRune = /\bweapon potency\b|\bstriking rune\b/i.test(nameLower);
  const isWeaponLike =
    isStandaloneWeaponRune ||
    /\b(handwraps|dagger|sword|rapier|bow|crossbow|axe|mace|hammer|spear|halberd|staff|blade|club|flail|glaive|scimitar|katana|kukri|starknife|sling|musket|pistol|potency rune)\b/i.test(
      nameLower
    );

  // Armor fundamental runes
  if (isArmorItem) {
    const potMatch = nameLower.match(/\+([1-3])\b/);
    if (potMatch) {
      found.push(FUNDAMENTAL_RUNE_SPECS.armor_potency[Number(potMatch[1]) as 1 | 2 | 3]);
    }
    if (/\bmajor resilient\b/i.test(text)) {
      found.push(FUNDAMENTAL_RUNE_SPECS.armor_resilient[3]);
    } else if (/\bgreater resilient\b/i.test(text)) {
      found.push(FUNDAMENTAL_RUNE_SPECS.armor_resilient[2]);
    } else if (/\bresilient\b/i.test(nameLower)) {
      found.push(FUNDAMENTAL_RUNE_SPECS.armor_resilient[1]);
    }
    return found;
  }

  // Weapon fundamental runes
  if (isWeaponLike) {
    const potMatch = nameLower.match(/\+([1-3])\b/);
    if (potMatch) {
      found.push(FUNDAMENTAL_RUNE_SPECS.weapon_potency[Number(potMatch[1]) as 1 | 2 | 3]);
    }
    if (/\bmajor striking\b/i.test(nameLower)) {
      found.push(FUNDAMENTAL_RUNE_SPECS.weapon_striking[3]);
    } else if (/\bgreater striking\b/i.test(nameLower)) {
      found.push(FUNDAMENTAL_RUNE_SPECS.weapon_striking[2]);
    } else if (/\bstriking\b/i.test(nameLower)) {
      found.push(FUNDAMENTAL_RUNE_SPECS.weapon_striking[1]);
    }
  }

  return found;
}

function isStandaloneRunestone(item: CampaignVaultItem): boolean {
  const n = item.name.toLowerCase();
  const hasRuneWord = /\brune\b|\brunestone\b/i.test(n);
  const hasBaseGearWord =
    /\b(handwraps|dagger|sword|rapier|bow|crossbow|axe|mace|hammer|spear|halberd|staff|blade|club|armor|plate|mail|leather|breastplate|robes?)\b/i.test(
      n
    );
  return hasRuneWord && !hasBaseGearWord;
}

function stripRuneFromVaultItem(item: CampaignVaultItem, rune: FundamentalRuneSpec): CampaignVaultItem {
  if (isStandaloneRunestone(item)) {
    return { ...item, sold: true };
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
      attackBonus:
        req.runeKind === 'weapon_potency'
          ? targetWeapon.attackBonus + (rune.tier - curPot)
          : targetWeapon.attackBonus,
      damageDice:
        req.runeKind === 'weapon_striking'
          ? Math.max(targetWeapon.damageDice, rune.tier + 1)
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
            ? { ...c, weapons: c.weapons.map((w) => (w.id === targetWeapon.id ? updatedWeapon : w)) }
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
        roster: campaign.roster.map((c) => (c.id === targetPc.id ? updatedPc : c)),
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
      return {
        ...c,
        weapons: c.weapons.map((w) => {
          if (c.id === srcPc.id && w.id === srcW.id) return updatedSrcW;
          if (c.id === dstPc.id && w.id === dstW.id) return updatedDstW;
          return w;
        }),
      };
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
        c.id === srcPc.id ? nextSrcPc : c.id === dstPc.id ? nextDstPc : c
      ),
      downtimeLog: [record, ...(campaign.downtimeLog ?? [])].slice(0, 40),
    },
  };
}
