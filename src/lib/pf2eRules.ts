import { parseDamageFormula } from './rules/resolution/damageFormula';
import { evaluateCheckDegree, multipleAttackPenalty } from './rules/resolution/checks';
import { normalizeTraits, hasTrait } from './rules/traits/traitRegistry';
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

/**
 * Treat Wounds / Battle Medicine DC tiers (Player Core): trained DC 15, expert DC 20 (+10 HP),
 * master DC 30 (+30 HP), legendary DC 40 (+50 HP). Picks the tier with the best expected healing for this modifier.
 */
/** Exact published Medic dedication grants a circumstance healing bonus, not a check bonus. */
export function hasMedicDedication(feats:readonly {name:string;sourceBook?:string}[]|undefined):boolean {
  return !!feats?.some(f=>f.name.trim().toLowerCase()==='medic dedication'&&(!f.sourceBook||f.sourceBook==='Pathfinder Player Core 2'||f.sourceBook==='Pathfinder Advanced Player\'s Guide'));
}
export function medicHealingBonus(dc:number,medic:boolean):number{return medic?({20:5,30:10,40:15} as Record<number,number>)[dc]??0:0;}
export function medicineTiers(rank:number,medic=false){return [
    { dc: 15, bonus: 0, rank: 2 },
    { dc: 20, bonus: 10, rank: 4 },
    { dc: 30, bonus: 30, rank: 6 },
    { dc: 40, bonus: 50, rank: 8 },
  ].filter((t) => rank >= t.rank).map(t=>({...t,bonus:t.bonus+medicHealingBonus(t.dc,medic)}));}
/** Daily exception applies to already-immune patients only; master hourly reset needs a clock. */
export function medicImmunityException(feats:readonly {name:string;sourceBook?:string}[]|undefined,used:boolean|undefined):boolean{return hasMedicDedication(feats)&&!used;}
export function chooseMedicineTier(mod: number, rank: number,medic=false): { dc: number; bonus: number } {
  const tiers=medicineTiers(rank,medic);
  if (tiers.length === 0) return { dc: 15, bonus: 0 };
  const expected = (t: { dc: number; bonus: number }) => {
    let total = 0;
    for (let d = 1; d <= 20; d++) {
      const r = d + mod;
      let deg = r >= t.dc + 10 ? 3 : r >= t.dc ? 2 : r <= t.dc - 10 ? 0 : 1;
      if (d === 20) deg = Math.min(3, deg + 1);
      if (d === 1) deg = Math.max(0, deg - 1);
      total += deg === 3 ? 18 + t.bonus : deg === 2 ? 9 + t.bonus : deg === 0 ? -4.5 : 0;
    }
    return total / 20;
  };
  return tiers.reduce((best, t) => (expected(t) > expected(best) ? t : best), tiers[0]);
}

/** XP for one creature relative to party level (GM Core, party of four). */
export function creatureXp(creatureLevel: number, partyLevel: number): number {
  const diff = creatureLevel - partyLevel;
  if (diff < -4) return 0;
  const table: Record<number, number> = { [-4]: 10, [-3]: 15, [-2]: 20, [-1]: 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 };
  return table[Math.min(4, diff)] ?? 160;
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

export function rollFormula(formula: string, die: (sides:number)=>number = rollDie): { total: number; rolls: number[]; bonus: number } {
  const terms=parseDamageFormula(formula);
  if(!terms)return {total:0,rolls:[],bonus:0};
  const rolls:number[]=[];let bonus=0,total=0,hasDice=false;
  for(const term of terms){
    if(term.kind==='flat'){bonus+=term.value;total+=term.value;continue;}
    hasDice=true;
    for(let i=0;i<term.count;i++){const n=term.sign*die(term.sides);rolls.push(n);total+=n;}
  }
  return {total:hasDice?Math.max(1,total):total,rolls,bonus};
}

/**
 * Exact PF2e Remastered 4 Degrees of Success (±10 + Natural 20 / Natural 1 step shift)
 */
export function evaluateDegreeOfSuccess(
  naturalRoll: number,
  total: number,
  dc: number
): DegreeOfSuccess {
  return evaluateCheckDegree(naturalRoll, total, dc);
}

/**
 * Behind-the-DM-Screen Secret Check Resolver:
 * Rolls genuinely against the DC without exposing raw d20/DC to the player UI!
 */
export interface SecretRollResult {
  degree: DegreeOfSuccess;
  natural: number;
  modifier: number;
  total: number;
  dc: number;
}

export function rollSecretCheck(modifier: number, dc: number): SecretRollResult {
  const nat = rollD20();
  const total = nat + modifier;
  const degree = evaluateDegreeOfSuccess(nat, total, dc);
  // Raw numbers are only ever surfaced in DM Mode (see lib/dmMode.tsx)
  return { degree, natural: nat, modifier, total, dc };
}

/** "d20 14 +7 = 21 vs DC 20 → Success" (DM Mode only) */
export function formatSecretRollText(r: SecretRollResult): string {
  const mod = r.modifier >= 0 ? `+${r.modifier}` : `${r.modifier}`;
  return `d20 ${r.natural} ${mod} = ${r.total} vs DC ${r.dc} → ${degreeLabel(r.degree)}`;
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
  const agile = hasTrait(normalizeTraits(traits, 'weapon'), 'agile');
  return multipleAttackPenalty({ previousAttacks: attacksThisTurn, onOwnTurn: true,
    agile, flurry: isFlurryTarget ? 'edge' : 'none' });
}

export function extractCritTraitDie(traits: string[], keyword: 'deadly' | 'fatal' | 'two-hand'): number | null {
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
    // Cat Fall: treat falls as 10 ft shorter (trained), 25 ft (expert), 50 ft (master); legendary takes no fall damage.
    if (acrobaticsProfRank >= 8) return 0;
    const reduction = acrobaticsProfRank >= 6 ? 50 : acrobaticsProfRank >= 4 ? 25 : 10;
    effectiveDrop = Math.max(0, effectiveDrop - reduction);
  }
  if (effectiveDrop < 5) return 0;
  return Math.floor(effectiveDrop / 2);
}

/**
 * Formats a session level range cleanly: "Level 2" when single-level (min === max),
 * or "Levels 2–3" when a range is provided.
 */
export function formatSessionLevelLabel(
  levelRange: { min: number; max: number },
  short = false
): string {
  if (levelRange.min === levelRange.max) {
    return short ? `Lvl ${levelRange.min}` : `Level ${levelRange.min}`;
  }
  return short
    ? `Lvl ${levelRange.min}–${levelRange.max}`
    : `Levels ${levelRange.min}–${levelRange.max}`;
}

/**
 * Validates strict 4-character party AND enforced session level requirement!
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

  const singleLevel = levelRange.min === levelRange.max;
  for (const pc of deployedParty) {
    if (pc.level < levelRange.min || pc.level > levelRange.max) {
      outOfRangeIds.push(pc.id);
      reasons.push(
        singleLevel
          ? `${pc.name} (Level ${pc.level}) does not match this session’s required level (Level ${levelRange.min}).`
          : `${pc.name} (Level ${pc.level}) is outside this session’s enforced level range (Levels ${levelRange.min}–${levelRange.max}).`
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
 * Adjusts a dice formula string (e.g. "2d6", "1d8+2", "3d4-1") by a flat delta for Elite (+2) / Weak (-2) templates.
 */
function adjustDamageFormula(formula: string, delta: number): string {
  const trimmed = formula.trim();
  const match = trimmed.match(/^(\d+d\d+)([+-]\d+)?$/i);
  if (!match) return trimmed;
  const dicePart = match[1];
  const existingBonus = match[2] ? parseInt(match[2], 10) : 0;
  const nextBonus = existingBonus + delta;
  if (nextBonus === 0) return dicePart;
  return nextBonus > 0 ? `${dicePart}+${nextBonus}` : `${dicePart}${nextBonus}`;
}

/**
 * Applies PF2e Remastered Weak or Elite template for Subtier scaling (GM Core RAW):
 * - Level +1/-1 (Level 0 Weak -> -1, Level -1 Elite -> 0)
 * - HP adjustment by level bracket: <=1 (±10), 2-4 (±15), 5-19 (±20), 20+ (±30)
 * - AC, Perception, Saves, Skills, Weapon Attacks & Damage, Ability DCs & Ability Damage all adjusted by ±2
 * - Recall Knowledge DC scaled cleanly by level-based DC shift
 */
/**
 * Which template a creature gets in an encounter: the GM's per-creature choice if set, otherwise the
 * session subtier. A statblock that already has a template baked in gets no second one.
 */
export function templateForCreature(
  enemy: Pick<EnemyStatblock, 'id' | 'appliedTemplate'>,
  creatureTemplates: Record<string, 'none' | 'weak' | 'elite'> | undefined,
  sessionTemplate: 'none' | 'weak' | 'elite'
): 'none' | 'weak' | 'elite' {
  if (enemy.appliedTemplate) return 'none';
  const chosen=creatureTemplates?.[enemy.id];
  if(chosen==='none'||chosen==='weak'||chosen==='elite')return chosen;
  return sessionTemplate==='weak'||sessionTemplate==='elite'?sessionTemplate:'none';
}

export function applySubtierTemplate(
  enemy: EnemyStatblock,
  template: 'none' | 'weak' | 'elite'
): EnemyStatblock {
  if ((template !== 'weak' && template !== 'elite') || enemy.appliedTemplate) return enemy;
  const isElite = template === 'elite';
  const delta = isElite ? 2 : -2;
  // GM Core: Elite on a level -1 or 0 creature raises it 2 levels; Weak on a level 1 creature lowers it 2 levels.
  const newLevel = isElite
    ? enemy.level + (enemy.level <= 0 ? 2 : 1)
    : enemy.level - (enemy.level === 1 ? 2 : 1);
  // HP by starting level. Elite: <=1 +10, 2-4 +15, 5-19 +20, 20+ +30. Weak: 1-2 -10, 3-5 -15, 6-20 -20, 21+ -30.
  const hpDelta = isElite
    ? enemy.level <= 1 ? 10 : enemy.level <= 4 ? 15 : enemy.level <= 19 ? 20 : 30
    : enemy.level <= 2 ? 10 : enemy.level <= 5 ? 15 : enemy.level <= 20 ? 20 : 30;

  const scaledSkills: Partial<Record<SkillKey, number>> = {};
  for (const [k, v] of Object.entries(enemy.skills ?? {})) {
    if (typeof v === 'number') {
      scaledSkills[k as SkillKey] = v + delta;
    }
  }

  const scaledAbilities = (enemy.abilities ?? []).map((ab) => {
    const nextDc = typeof ab.dc === 'number' ? ab.dc + delta : undefined;
    // Limited-use abilities (once per day, or recharge "1d4 rounds") change by 4 instead of 2.
    const limitedUse = /1d4 rounds|once per (day|hour|minute)|can't use .* again/i.test(ab.description);
    const nextDmg = ab.damageFormula ? adjustDamageFormula(ab.damageFormula, limitedUse ? delta * 2 : delta) : undefined;
    const nextDesc =
      typeof nextDc === 'number'
        ? ab.description.replace(/\bDC\s+\d+\b/gi, `DC ${nextDc}`)
        : ab.description;
    return {
      ...ab,
      dc: nextDc,
      spellAttackBonus:typeof ab.spellAttackBonus==='number'?ab.spellAttackBonus+delta:undefined,
      spell:ab.spell?{...ab.spell,damageFormula:ab.spell.damageFormula?adjustDamageFormula(ab.spell.damageFormula,delta):undefined}:undefined,
      damageFormula: nextDmg,
      description: nextDesc,
    };
  });

  // Preserve creature's rarity/difficulty offset above/below standard level DC
  const baseLevelDc = getLevelDC(enemy.level);
  const newLevelDc = getLevelDC(newLevel);
  const rkOffset = enemy.recallKnowledgeDC - baseLevelDc;
  const nextRkDc = Math.max(10, newLevelDc + rkOffset);

  return {
    ...enemy,
    appliedTemplate: template,
    name: `${isElite ? 'Elite ' : 'Weak '}${enemy.name}`,
    level: newLevel,
    maxHp: Math.max(4, enemy.maxHp + (isElite ? hpDelta : -hpDelta)),
    ac: enemy.ac + delta,
    perception: enemy.perception + delta,
    saves: {
      fortitude: enemy.saves.fortitude + delta,
      reflex: enemy.saves.reflex + delta,
      will: enemy.saves.will + delta,
    },
    skills: scaledSkills,
    weapons: enemy.weapons.map((w) => ({
      ...w,
      attackBonus: w.attackBonus + delta,
      damageBonus: w.damageBonus + delta,
    })),
    abilities: scaledAbilities,
    recallKnowledgeDC: nextRkDc,
  };
}
