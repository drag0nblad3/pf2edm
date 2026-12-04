export function getMaxWeaponPotencyAtLevel(level: number): number {
  return level >= 16 ? 3 : level >= 10 ? 2 : level >= 2 ? 1 : 0;
}

export function getMaxStrikingDiceAtLevel(level: number): number {
  return level >= 19 ? 4 : level >= 12 ? 3 : level >= 4 ? 2 : 1;
}

export function getMaxArmorPotencyAtLevel(level: number): number {
  return level >= 18 ? 3 : level >= 11 ? 2 : level >= 5 ? 1 : 0;
}

export function getMaxResilientBonusAtLevel(level: number): number {
  return level >= 20 ? 3 : level >= 14 ? 2 : level >= 8 ? 1 : 0;
}

/**
 * PF2e Remastered Table 10-10: Lump-Sum Starting Wealth (gp) by Character Level.
 */
export const PF2E_EXPECTED_WEALTH_GP: Record<number, number> = {
  1: 15,
  2: 30,
  3: 75,
  4: 140,
  5: 270,
  6: 450,
  7: 720,
  8: 1100,
  9: 1600,
  10: 2300,
  11: 3200,
  12: 4500,
  13: 6400,
  14: 9300,
  15: 13500,
  16: 20000,
  17: 30000,
  18: 48000,
  19: 80000,
  20: 140000,
};

export function getExpectedWealthGp(level: number): number {
  const clamped = Math.max(1, Math.min(20, Math.trunc(level)));
  return PF2E_EXPECTED_WEALTH_GP[clamped] ?? 30;
}

/**
 * Estimates total gold piece value of a Pathbuilder 2e build's carried gear, runes, armor, weapons, and coin.
 */
export function estimatePathbuilderGearValueGp(build: Record<string, unknown>): {
  totalGp: number;
  hasOverLevelRunesFor: (targetLevel: number) => boolean;
} {
  let totalGp = 0;
  let maxWeaponPot = 0;
  let maxStrikingTier = 0;
  let maxPropertyRuneCount = 0;
  let maxArmorPot = 0;
  let maxResilientTier = 0;

  // 1. Coin pouch
  const money = build.money as Record<string, unknown> | undefined;
  if (money && typeof money === 'object') {
    const cp = typeof money.cp === 'number' ? money.cp : 0;
    const sp = typeof money.sp === 'number' ? money.sp : 0;
    const gp = typeof money.gp === 'number' ? money.gp : 0;
    const pp = typeof money.pp === 'number' ? money.pp : 0;
    totalGp += cp * 0.01 + sp * 0.1 + gp + pp * 10;
  }

  // 2. Weapons & weapon runes
  if (Array.isArray(build.weapons)) {
    for (const rawW of build.weapons) {
      if (!rawW || typeof rawW !== 'object') continue;
      const w = rawW as Record<string, unknown>;
      totalGp += 2; // base weapon estimate
      const pot = typeof w.pot === 'number' ? w.pot : 0;
      maxWeaponPot = Math.max(maxWeaponPot, pot);
      if (pot === 1) totalGp += 35;
      else if (pot === 2) totalGp += 935;
      else if (pot >= 3) totalGp += 8935;

      const strStr = String(w.str ?? '').toLowerCase();
      if (strStr.includes('major') || w.str === 3) {
        totalGp += 31065;
        maxStrikingTier = Math.max(maxStrikingTier, 3);
      } else if (strStr.includes('greater') || w.str === 2) {
        totalGp += 1065;
        maxStrikingTier = Math.max(maxStrikingTier, 2);
      } else if (strStr.includes('striking') || w.str === 1) {
        totalGp += 65;
        maxStrikingTier = Math.max(maxStrikingTier, 1);
      }

      if (Array.isArray(w.runes) && w.runes.length > 0) {
        maxPropertyRuneCount = Math.max(maxPropertyRuneCount, w.runes.length);
        for (const r of w.runes) {
          const rn = String(r).toLowerCase();
          totalGp += rn.includes('greater') ? 6500 : 500;
        }
      }

      const mat = String(w.mat ?? '').toLowerCase();
      if (mat && mat !== 'none' && mat !== 'null') {
        totalGp += mat.includes('high') ? 8000 : mat.includes('standard') ? 1000 : 100;
      }
    }
  }

  // 3. Armor & armor runes
  if (Array.isArray(build.armor)) {
    for (const rawA of build.armor) {
      if (!rawA || typeof rawA !== 'object') continue;
      const a = rawA as Record<string, unknown>;
      const prof = String(a.prof ?? '').toLowerCase();
      totalGp += prof === 'heavy' ? 25 : prof === 'medium' ? 8 : prof === 'light' ? 2 : 0.1;

      const pot = typeof a.pot === 'number' ? a.pot : 0;
      maxArmorPot = Math.max(maxArmorPot, pot);
      if (pot === 1) totalGp += 160;
      else if (pot === 2) totalGp += 1060;
      else if (pot >= 3) totalGp += 20560;

      const res = String(a.res ?? '').toLowerCase();
      if (res.includes('major') || a.res === 3) {
        totalGp += 49440;
        maxResilientTier = Math.max(maxResilientTier, 3);
      } else if (res.includes('greater') || a.res === 2) {
        totalGp += 3440;
        maxResilientTier = Math.max(maxResilientTier, 2);
      } else if (res.includes('resilient') || a.res === 1) {
        totalGp += 340;
        maxResilientTier = Math.max(maxResilientTier, 1);
      }

      if (Array.isArray(a.runes) && a.runes.length > 0) {
        totalGp += a.runes.length * 500;
      }
    }
  }

  // 4. Equipment & magic items
  if (Array.isArray(build.equipment)) {
    for (const entry of build.equipment) {
      const name = (Array.isArray(entry) ? String(entry[0] ?? '') : String(entry ?? '')).toLowerCase();
      const qty = Array.isArray(entry) && typeof entry[1] === 'number' ? Math.max(1, entry[1]) : 1;
      if (!name) continue;
      let unitGp = 1;
      if (name.includes('apex') || name.includes('true ')) unitGp = 15000;
      else if (name.includes('major ')) unitGp = 4000;
      else if (name.includes('greater ')) unitGp = 700;
      else if (name.includes('moderate ')) unitGp = 50;
      else if (name.includes('lesser ')) unitGp = 12;
      else if (name.includes('minor ')) unitGp = 4;
      else if (name.includes('staff of') || name.includes('wand of') || name.includes('ring of') || name.includes('boots of') || name.includes('cloak of') || name.includes('aeon stone') || name.includes('spacious pouch') || name.includes('bag of holding') || name.includes('handwraps')) {
        unitGp = 90;
      } else if (name.includes('scroll')) unitGp = 12;
      else if (name.includes('potion') || name.includes('elixir') || name.includes('bomb') || name.includes('talisman')) unitGp = 4;
      else if (name.includes('toolkit') || name.includes('kit') || name.includes('pack')) unitGp = 2;
      else if (name.includes('shield')) unitGp = 2;
      totalGp += unitGp * qty;
    }
  }

  return {
    totalGp: Math.round(totalGp * 100) / 100,
    hasOverLevelRunesFor: (targetLevel: number) =>
      maxWeaponPot > getMaxWeaponPotencyAtLevel(targetLevel) ||
      maxStrikingTier > getMaxStrikingDiceAtLevel(targetLevel) - 1 ||
      (maxPropertyRuneCount > 0 && targetLevel < 8) ||
      maxArmorPot > getMaxArmorPotencyAtLevel(targetLevel) ||
      maxResilientTier > getMaxResilientBonusAtLevel(targetLevel),
  };
}
