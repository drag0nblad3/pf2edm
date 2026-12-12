import type { CharacterSheet, CompanionProfile } from '../types/pf2e';
import { normalizeRulesName } from './pf2eRulesCompendium';

export const familiarStatAbilities={hp:'Tough',speed:'Fast Movement',vision:'Darkvision'} as const;
// Shared existing familiar ability projection; no resource expenditure or preparation changes.
export function applyFamiliarStats(fam: CompanionProfile, masterLevel: number): CompanionProfile {
  const base = fam.baseStats ?? { speedFt: fam.speedFt, vision: fam.vision, hpBonus: 0 };
  const has = (n: string) => (fam.dailyAbilities ?? []).some((a) => normalizeRulesName(a) === normalizeRulesName(n));
  const hpBonus = has(familiarStatAbilities.hp) ? 2 * Math.max(1, masterLevel) : 0;
  const maxHp = fam.maxHp - base.hpBonus + hpBonus;
  const speedFt = has(familiarStatAbilities.speed) ? Math.max(base.speedFt, 40) : base.speedFt;
  const vision = has(familiarStatAbilities.vision) ? 'darkvision' : base.vision;
  return { ...fam, baseStats: { speedFt: base.speedFt, vision: base.vision, hpBonus }, maxHp, ...(fam.currentHp===undefined?{}:{currentHp:Math.max(0,Math.min(maxHp,fam.currentHp))}), speedFt, vision };
}

/** The same owner-linked statistics used when creating a combat familiar.
 * The familiar's stored profile may contain older factory placeholders. */
export function familiarOwnerStatistics(fam:CompanionProfile,owner:Pick<CharacterSheet,'ac'|'saves'|'level'|'attributes'|'keyAbility'>) {
 const check=owner.level+(owner.attributes?.[owner.keyAbility]??3);
 return {ac:owner.ac,saves:{...owner.saves},perception:check,skills:{...fam.skills,acrobatics:check,stealth:check}};
}
