import {
  CharacterSheet,
  DegreeOfSuccess,
  EnemyStatblock,
  SkillKey,
} from '../types/pf2e';

export const ALL_SKILLS: Array<{ key: SkillKey; label: string; ability: 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha' }> = [
  { key: 'acrobatics', label: 'Acrobatics', ability: 'dex' },
  { key: 'arcana', label: 'Arcana', ability: 'int' },
  { key: 'athletics', label: 'Athletics', ability: 'str' },
  { key: 'crafting', label: 'Crafting', ability: 'int' },
  { key: 'deception', label: 'Deception', ability: 'cha' },
  { key: 'diplomacy', label: 'Diplomacy', ability: 'cha' },
  { key: 'intimidation', label: 'Intimidation', ability: 'cha' },
  { key: 'medicine', label: 'Medicine', ability: 'wis' },
  { key: 'nature', label: 'Nature', ability: 'wis' },
  { key: 'occultism', label: 'Occultism', ability: 'int' },
  { key: 'performance', label: 'Performance', ability: 'cha' },
  { key: 'religion', label: 'Religion', ability: 'wis' },
  { key: 'society', label: 'Society', ability: 'int' },
  { key: 'stealth', label: 'Stealth', ability: 'dex' },
  { key: 'survival', label: 'Survival', ability: 'wis' },
  { key: 'thievery', label: 'Thievery', ability: 'dex' },
];

export const LEVEL_BASED_DCS: Record<number, number> = {
  [-1]: 13, 0: 14, 1: 15, 2: 16, 3: 18, 4: 19, 5: 20, 6: 22, 7: 23, 8: 24,
  9: 26, 10: 27, 11: 28, 12: 30, 13: 31, 14: 32, 15: 34, 16: 35, 17: 36, 18: 38, 19: 39, 20: 40,
};

export function getLevelDC(level: number): number {
  const clamped = Math.max(-1, Math.min(20, Math.round(level)));
  return LEVEL_BASED_DCS[clamped] ?? 15;
}

export function formatMod(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function profRankLabel(rank: number): string {
  if (rank >= 8) return 'L';
  if (rank >= 6) return 'M';
  if (rank >= 4) return 'E';
  if (rank >= 2) return 'T';
  return 'U';
}

export function getBestPcForSkill(
  party: CharacterSheet[],
  skill?: SkillKey
): CharacterSheet | undefined {
  if (party.length === 0) return undefined;
  if (!skill) return party[0];
  let best = party[0];
  let bestMod = best.skills?.[skill]?.modifier ?? -999;
  for (let i = 1; i < party.length; i++) {
    const mod = party[i].skills?.[skill]?.modifier ?? -999;
    if (mod > bestMod) {
      best = party[i];
      bestMod = mod;
    }
  }
  return best;
}

export function getBestPcForAnySkill(
  party: CharacterSheet[],
  skills: SkillKey[]
): CharacterSheet | undefined {
  if (party.length === 0) return undefined;
  if (skills.length === 0) return party[0];
  let best = party[0];
  let bestMod = Math.max(...skills.map((s) => best.skills?.[s]?.modifier ?? -999));
  for (let i = 1; i < party.length; i++) {
    const mod = Math.max(...skills.map((s) => party[i].skills?.[s]?.modifier ?? -999));
    if (mod > bestMod) {
      best = party[i];
      bestMod = mod;
    }
  }
  return best;
}

export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function rollD20(): number {
  return rollDie(20);
}

export function rollFormula(formula: string): { total: number; rolls: number[]; bonus: number } {
  const clean = formula.replace(/\s+/g, '').toLowerCase();
  const match = clean.match(/^(\d+)d(\d+)([+-]\d+)?$/);
  if (!match) {
    const flat = parseInt(clean, 10);
    return { total: Number.isNaN(flat) ? 1 : flat, rolls: [], bonus: Number.isNaN(flat) ? 1 : flat };
  }
  const count = Math.max(1, Math.min(24, parseInt(match[1], 10)));
  const sides = Math.max(2, Math.min(100, parseInt(match[2], 10)));
  const bonus = match[3] ? parseInt(match[3], 10) : 0;
  const rolls: number[] = [];
  let sum = 0;
  for (let i = 0; i < count; i++) {
    const r = rollDie(sides);
    rolls.push(r);
    sum += r;
  }
  return { total: Math.max(1, sum + bonus), rolls, bonus };
}

/**
 * Exact PF2e Remastered 4 Degrees of Success (±10 + Natural 20 / Natural 1 step shift)
 */
export function evaluateDegreeOfSuccess(
  naturalRoll: number,
  total: number,
  dc: number
): DegreeOfSuccess {
  let step: number;
  if (total >= dc + 10) step = 3;
  else if (total >= dc) step = 2;
  else if (total <= dc - 10) step = 0;
  else step = 1;

  if (naturalRoll === 20) step = Math.min(3, step + 1);
  else if (naturalRoll === 1) step = Math.max(0, step - 1);

  const map: DegreeOfSuccess[] = ['criticalFailure', 'failure', 'success', 'criticalSuccess'];
  return map[step];
}

/**
 * Behind-the-DM-Screen Secret Check Resolver:
 * Rolls genuinely against the DC without exposing raw d20/DC to the player UI!
 */
export function rollSecretCheck(modifier: number, dc: number): { degree: DegreeOfSuccess } {
  const nat = rollD20();
  const degree = evaluateDegreeOfSuccess(nat, nat + modifier, dc);
  return { degree };
}

export function degreeLabel(degree: DegreeOfSuccess): string {
  switch (degree) {
    case 'criticalSuccess': return 'Critical Success';
    case 'success': return 'Success';
    case 'failure': return 'Failure';
    case 'criticalFailure': return 'Critical Failure';
  }
}

export function degreeColorClass(degree: DegreeOfSuccess): string {
  switch (degree) {
    case 'criticalSuccess': return 'text-[#E5B85C]';
    case 'success': return 'text-[#62C38E]';
    case 'failure': return 'text-[#B4BAC6]';
    case 'criticalFailure': return 'text-[#E26A66]';
  }
}

/**
 * Computes Multiple Attack Penalty (MAP) including Agile & Flurry Ranger Edge!
 */
export function computeMAP(
  attacksThisTurn: number,
  traits: string[] = [],
  isFlurryTarget = false
): number {
  if (attacksThisTurn <= 0) return 0;
  const isAgile = traits.some((t) => t.toLowerCase().includes('agile'));
  if (isFlurryTarget) {
    if (attacksThisTurn === 1) return isAgile ? -2 : -3;
    return isAgile ? -4 : -6;
  }
  if (attacksThisTurn === 1) return isAgile ? -4 : -5;
  return isAgile ? -8 : -10;
}

export function extractCritTraitDie(traits: string[], keyword: 'deadly' | 'fatal'): number | null {
  for (const trait of traits) {
    const lower = trait.toLowerCase();
    if (lower.includes(keyword)) {
      const m = lower.match(/d(\d+)/);
      if (m) return parseInt(m[1], 10);
    }
  }
  return null;
}

/**
 * PF2e Falling Damage (half the distance fallen in ft, reduced by Cat Fall)
 */
export function calculateFallingDamage(dropFt: number, hasCatFall: boolean, acrobaticsProfRank = 0): number {
  if (dropFt < 5) return 0;
  let effectiveDrop = dropFt;
  if (hasCatFall) {
    const reduction = acrobaticsProfRank >= 6 ? 50 : acrobaticsProfRank >= 4 ? 25 : 10;
    effectiveDrop = Math.max(0, effectiveDrop - reduction);
  }
  if (effectiveDrop < 5) return 0;
  return Math.floor(effectiveDrop / 2);
}

/**
 * Validates strict 4-character party AND enforced session level range!
 */
export function validatePartyForSession(
  deployedParty: CharacterSheet[],
  levelRange: { min: number; max: number }
): {
  valid: boolean;
  reasons: string[];
  outOfRangeIds: string[];
  averageLevel: number;
} {
  const reasons: string[] = [];
  const outOfRangeIds: string[] = [];

  if (deployedParty.length !== 4) {
    reasons.push(`Exactly 4 Pathfinder agents are required (${deployedParty.length}/4 currently deployed).`);
  }

  for (const pc of deployedParty) {
    if (pc.level < levelRange.min || pc.level > levelRange.max) {
      outOfRangeIds.push(pc.id);
      reasons.push(
        `${pc.name} (Level ${pc.level}) is outside this session’s enforced level range (Levels ${levelRange.min}–${levelRange.max}).`
      );
    }
  }

  const averageLevel =
    deployedParty.length > 0
      ? deployedParty.reduce((sum, p) => sum + p.level, 0) / deployedParty.length
      : levelRange.min;

  return {
    valid: reasons.length === 0,
    reasons,
    outOfRangeIds,
    averageLevel,
  };
}

/**
 * Applies PF2e Remastered Weak or Elite template for Subtier scaling
 */
export function applySubtierTemplate(
  enemy: EnemyStatblock,
  template: 'none' | 'weak' | 'elite'
): EnemyStatblock {
  if (template === 'none') return enemy;
  const delta = template === 'elite' ? 2 : -2;
  const hpDelta = enemy.level <= 1 ? 10 : enemy.level <= 4 ? 15 : 20;
  return {
    ...enemy,
    name: `${template === 'elite' ? 'Elite ' : 'Weak '}${enemy.name}`,
    level: enemy.level + (template === 'elite' ? 1 : -1),
    maxHp: Math.max(6, enemy.maxHp + (template === 'elite' ? hpDelta : -hpDelta)),
    ac: enemy.ac + delta,
    perception: enemy.perception + delta,
    saves: {
      fortitude: enemy.saves.fortitude + delta,
      reflex: enemy.saves.reflex + delta,
      will: enemy.saves.will + delta,
    },
    weapons: enemy.weapons.map((w) => ({
      ...w,
      attackBonus: w.attackBonus + delta,
      damageBonus: w.damageBonus + delta,
    })),
    recallKnowledgeDC: enemy.recallKnowledgeDC + (template === 'elite' ? 1 : -1),
  };
}
