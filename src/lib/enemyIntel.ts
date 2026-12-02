import { loreDegree, unmistakableLoreRank } from './skillLore';
import {
  Combatant,
  DegreeOfSuccess,
  EnemyKnowledge,
  NumericBound,
  RecalledFactEntry,
  RecallQuestionKey,
  SaveKey,
  SkillKey,
} from '../types/pf2e';
import { formatMod, formatSecretRollText, rollSecretCheck, evaluateDegreeOfSuccess, degreeLabel } from './pf2eRules';
import { assuranceTotal } from './skillAssurance';
import { knowledgePenalty } from './skillSocial';

/**
 * Pathfinder 2e Remastered & Pathfinder Society (Organized Play)
 * Enemy Deduction & Recall Knowledge Engine
 *
 * - Tracks mathematically deduced stat bounds (Base AC, Saves, Perception, HP, Speed)
 *   derived purely from public combat outcomes without ever leaking un-deduced values.
 * - Implements PF2e Remastered / Organized Play Recall Knowledge:
 *   - Monster-specific base DC + escalating repeat difficulty (+0 / +2 / +5 / +10 / Exhausted)
 *   - Specific Lore (-5 DC) & Unspecific Lore (-2 DC) automatic detection
 *   - Player-chosen tactical questions (2 answers on Critical Success!)
 *   - Per-PC failure lockout (with secret lockout on Critical Failure so false intel isn't spoiled)
 *   - Outwit Ranger (+2 circ) & Dubious Knowledge feat support
 */

export interface RecallQuestionSpec {
  key: RecallQuestionKey;
  label: string;
  shortPrompt: string;
  description: string;
}

export const RECALL_QUESTIONS: RecallQuestionSpec[] = [
  {
    key: 'lowest_save',
    label: 'Lowest Save',
    shortPrompt: 'Which saving throw is its weakest?',
    description: 'Identifies the creature’s lowest save (Fortitude, Reflex, or Will).',
  },
  {
    key: 'weaknesses',
    label: 'Weaknesses',
    shortPrompt: 'What damage types exploit its weaknesses?',
    description: 'Reveals any damage weaknesses (or confirms it has none).',
  },
  {
    key: 'resistances_immunities',
    label: 'Resistances & Immunities',
    shortPrompt: 'What damage or effects does it resist or ignore?',
    description: 'Reveals damage resistances and immunities (or confirms none).',
  },
  {
    key: 'special_abilities',
    label: 'Special Abilities & Reactions',
    shortPrompt: 'What special attacks or reactions should we expect?',
    description: 'Uncovers Reactive Strike, AoE abilities, debuffs, or special actions.',
  },
  {
    key: 'highest_save',
    label: 'Highest Save',
    shortPrompt: 'Which saving throw is its strongest?',
    description: 'Identifies the save you should avoid targeting.',
  },
  {
    key: 'defenses_ac',
    label: 'Armor & AC',
    shortPrompt: 'How well-armored is it?',
    description: 'Narrows the creature’s Base AC range (or pinpoints it on a Crit).',
  },
  {
    key: 'attacks_tactics',
    label: 'Attacks & Tactics',
    shortPrompt: 'What weapons, range, and fighting style does it use?',
    description: 'Reveals primary weapons, reach/range, and tactical behavior.',
  },
  {
    key: 'speed_senses',
    label: 'Speed, Senses & Traits',
    shortPrompt: 'How fast is it, what are its senses, and what is it?',
    description: 'Reveals exact Speed, vision type, level tier, and creature traits.',
  },
];

export const PFS_RK_STAGE_ADJ = [0, 2, 5, 10] as const;

export function createInitialEnemyKnowledge(): EnemyKnowledge {
  return {
    baseAc: {},
    saves: { fortitude: {}, reflex: {}, will: {} },
    perception: {},
    damageTaken: 0,
    maxHp: {},
    observedWeapons: [],
    observedAbilities: [],
    knownWeaknesses: [],
    knownResistances: [],
    knownImmunities: [],
    rkStage: 0,
    rkFailedPcIds: [],
    rkSecretFailedPcIds: [],
    rkAskedQuestions: [],
    recalledFacts: [],
  };
}

export function getEnemyKnowledge(c: Combatant): EnemyKnowledge {
  return c.intel ?? createInitialEnemyKnowledge();
}

export function getEnemyTypeKey(c: Combatant): string {
  if (c.sourceEnemyId) return c.sourceEnemyId;
  return c.name.replace(/\s+#?\d+$/, '').trim().toLowerCase();
}

// ==================== Numeric Bound Deduction Math ====================

export function mergeBound(prev: NumericBound, incoming: NumericBound): NumericBound {
  if (prev.exact !== undefined) return { ...prev };
  if (incoming.exact !== undefined) {
    return { min: incoming.exact, max: incoming.exact, exact: incoming.exact };
  }
  const min =
    prev.min !== undefined && incoming.min !== undefined
      ? Math.max(prev.min, incoming.min)
      : prev.min ?? incoming.min;
  const max =
    prev.max !== undefined && incoming.max !== undefined
      ? Math.min(prev.max, incoming.max)
      : prev.max ?? incoming.max;

  // Guard against contradictory bounds (e.g. if GM adjudicated stats mid-fight)
  if (min !== undefined && max !== undefined && min > max) {
    return incoming;
  }
  if (min !== undefined && max !== undefined && min === max) {
    return { min, max, exact: min };
  }
  return { min, max };
}

/**
 * Given a public d20 attack/skill roll against an enemy's hidden DC (e.g. effective AC or 10 + effective Save),
 * returns the exact mathematical interval for the enemy's BASE stat (after subtracting known public modifiers
 * like Off-Guard -2, Frightened -1, Cover +2, etc.).
 */
export function deduceBaseTargetFromRoll(
  naturalRoll: number,
  total: number,
  degree: DegreeOfSuccess,
  publicModifierDelta = 0
): NumericBound {
  let effMin: number | undefined;
  let effMax: number | undefined;

  if (naturalRoll === 20) {
    // Nat 20 shifts raw degree UP by 1
    if (degree === 'criticalSuccess') {
      // Raw was success or critSuccess => total >= effDC
      effMax = total;
    } else if (degree === 'success') {
      // Raw was failure => effDC - 9 <= total <= effDC - 1 => total + 1 <= effDC <= total + 9
      effMin = total + 1;
      effMax = total + 9;
    } else {
      // Raw was critFailure => total <= effDC - 10 => effDC >= total + 10
      effMin = total + 10;
    }
  } else if (naturalRoll === 1) {
    // Nat 1 shifts raw degree DOWN by 1
    if (degree === 'success') {
      // Raw was critSuccess => effDC <= total - 10
      effMax = total - 10;
    } else if (degree === 'failure') {
      // Raw was success => total - 9 <= effDC <= total
      effMin = total - 9;
      effMax = total;
    } else {
      // Raw was failure or critFailure => effDC >= total + 1
      effMin = total + 1;
    }
  } else {
    if (degree === 'criticalSuccess') {
      effMax = total - 10;
    } else if (degree === 'success') {
      effMin = total - 9;
      effMax = total;
    } else if (degree === 'failure') {
      effMin = total + 1;
      effMax = total + 9;
    } else {
      effMin = total + 10;
    }
  }

  return {
    min: effMin !== undefined ? effMin - publicModifierDelta : undefined,
    max: effMax !== undefined ? effMax - publicModifierDelta : undefined,
  };
}

/**
 * Converts a deduced DC bound (e.g., Reflex DC = 10 + Reflex mod) into a Save/Perception modifier bound.
 */
export function dcBoundToModBound(dcBound: NumericBound): NumericBound {
  return {
    min: dcBound.min !== undefined ? dcBound.min - 10 : undefined,
    max: dcBound.max !== undefined ? dcBound.max - 10 : undefined,
    exact: dcBound.exact !== undefined ? dcBound.exact - 10 : undefined,
  };
}

/**
 * When an enemy rolls a hidden saving throw against a PC's public Spell/Class DC,
 * only extreme results mathematically bound the enemy's save modifier without revealing their d20!
 * - Critical Success requires at least raw Success on a nat 20 => 20 + effSave >= dc => effSave >= dc - 20
 * - Critical Failure requires at least raw Failure on a nat 1 => 1 + effSave <= dc - 1 => effSave <= dc - 2
 */
export function deduceSaveModFromHiddenSave(
  spellDC: number,
  degree: DegreeOfSuccess,
  publicSavePenaltyDelta = 0
): NumericBound {
  if (degree === 'criticalSuccess') {
    return { min: spellDC - 20 - publicSavePenaltyDelta };
  }
  if (degree === 'criticalFailure') {
    return { max: spellDC - 2 - publicSavePenaltyDelta };
  }
  return {};
}

// ==================== Formatting Helpers (Zero-Leak Display) ====================

export function formatNumericBound(bound: NumericBound | undefined, asModifier = false): string {
  if (!bound) return '?';
  const fmt = (n: number) => (asModifier ? formatMod(n) : `${n}`);
  if (bound.exact !== undefined) return fmt(bound.exact);
  if (bound.min !== undefined && bound.max !== undefined) {
    if (bound.min === bound.max) return fmt(bound.min);
    return `${fmt(bound.min)}–${fmt(bound.max)}`;
  }
  if (bound.min !== undefined) return `≥${fmt(bound.min)}`;
  if (bound.max !== undefined) return `≤${fmt(bound.max)}`;
  return '?';
}

export function formatEnemyAcLabel(c: Combatant, effectiveDelta = 0): string {
  const intel = getEnemyKnowledge(c);
  const b = intel.baseAc;
  if (b.exact !== undefined) {
    const eff = b.exact + effectiveDelta;
    return effectiveDelta !== 0 ? `${eff} (Base ${b.exact})` : `${b.exact}`;
  }
  if (b.min !== undefined || b.max !== undefined) {
    const shifted: NumericBound = {
      min: b.min !== undefined ? b.min + effectiveDelta : undefined,
      max: b.max !== undefined ? b.max + effectiveDelta : undefined,
    };
    const rangeStr = formatNumericBound(shifted, false);
    return effectiveDelta !== 0 ? `${rangeStr} eff` : rangeStr;
  }
  return '?';
}

export interface WoundStatusInfo {
  label: string;
  shortLabel: string;
  tone: 'full' | 'light' | 'wounded' | 'bloodied' | 'critical' | 'defeated';
  /** Quantized bar percentage (0/20/45/70/100) so max HP cannot be pixel-measured */
  barPct: number;
}

export function getEnemyWoundStatus(c: Combatant): WoundStatusInfo {
  if (c.defeated || c.currentHp <= 0) {
    return { label: 'Defeated', shortLabel: 'Down', tone: 'defeated', barPct: 0 };
  }
  const ratio = c.currentHp / Math.max(1, c.maxHp);
  if (ratio >= 1) {
    return { label: 'Unharmed', shortLabel: 'Full', tone: 'full', barPct: 100 };
  }
  if (ratio > 0.75) {
    return { label: 'Scratched', shortLabel: 'Hurt', tone: 'light', barPct: 80 };
  }
  if (ratio > 0.5) {
    return { label: 'Wounded', shortLabel: 'Wound', tone: 'wounded', barPct: 58 };
  }
  if (ratio > 0.25) {
    return { label: 'Bloodied', shortLabel: 'Blood', tone: 'bloodied', barPct: 36 };
  }
  return { label: 'Near Death', shortLabel: 'Crit', tone: 'critical', barPct: 16 };
}

export function formatEnemyHpStatus(c: Combatant): string {
  const intel = getEnemyKnowledge(c);
  const wound = getEnemyWoundStatus(c);
  if (c.defeated) {
    return intel.damageTaken > 0 ? `Defeated (${intel.damageTaken} dmg)` : 'Defeated';
  }
  if (intel.damageTaken > 0) {
    return `${wound.label} · ${intel.damageTaken} dmg`;
  }
  return wound.label;
}

// ==================== Syncing Shared Knowledge Across Same Creature Type ====================

/**
 * Updates statblock-level knowledge on the target AND any identical monster type on the board
 * (e.g., two Aspis Bronze Enforcers share AC/Save/RK deductions, while keeping individual damageTaken separate!).
 */
export function updateCombatantsWithEnemyIntel(
  combatants: Combatant[],
  targetId: string,
  statblockUpdater: (intel: EnemyKnowledge) => EnemyKnowledge,
  individualUpdater?: (intel: EnemyKnowledge) => EnemyKnowledge
): Combatant[] {
  const target = combatants.find((c) => c.id === targetId);
  if (!target || target.side !== 'enemy') return combatants;
  const typeKey = getEnemyTypeKey(target);

  return combatants.map((c) => {
    if (c.side !== 'enemy') return c;
    const isExactTarget = c.id === targetId;
    const isSameType = getEnemyTypeKey(c) === typeKey;
    if (!isExactTarget && !isSameType) return c;

    let nextIntel = getEnemyKnowledge(c);
    if (isSameType) {
      nextIntel = statblockUpdater(nextIntel);
    }
    if (isExactTarget && individualUpdater) {
      nextIntel = individualUpdater(nextIntel);
    }
    return {
      ...c,
      intel: nextIntel,
      recalledIntel: nextIntel.recalledFacts.map((f) => `${f.questionLabel}: ${f.text}`),
    };
  });
}

// ==================== PF2e Remastered / Organized Play Recall Knowledge ====================

export interface RecallSkillOption {
  id: string;
  label: string;
  modifier: number;
  dcAdjustment: 0 | -2 | -5;
  loreTier?: 'specific' | 'unspecific';
  /** Fixed result, with no natural die or modifiers. */
  assuredTotal?: number;
  notes?: string;
}

export function getRecallEscalationInfo(intel: EnemyKnowledge): {
  stage: number;
  adjustment: number;
  label: string;
  exhausted: boolean;
} {
  if (intel.rkStage >= PFS_RK_STAGE_ADJ.length) {
    return { stage: intel.rkStage, adjustment: 10, label: 'Exhausted', exhausted: true };
  }
  const adj = PFS_RK_STAGE_ADJ[intel.rkStage];
  const labels = ['Standard (+0)', 'Hard (+2)', 'Very Hard (+5)', 'Incredibly Hard (+10)'];
  return {
    stage: intel.rkStage,
    adjustment: adj,
    label: labels[intel.rkStage] ?? 'Incredibly Hard (+10)',
    exhausted: false,
  };
}

/**
 * Evaluates all legal Recall Knowledge skills & Lores for a PC against a specific enemy,
 * applying PF2e Remastered Lore DC reductions (Specific -5, Unspecific -2) and Outwit Ranger +2 circ!
 */
export function getRecallSkillOptions(actor: Combatant, target: Combatant): RecallSkillOption[] {
  const options: RecallSkillOption[] = [];
  const outwit = (rank = 0) => actor.rangerEdge === 'outwit' && actor.huntedPreyId === target.id ? (actor.level >= 17 && rank >= 6 ? 4 : 2) : 0;
  const penalty = knowledgePenalty(actor);
  const assuredKnowledge = actor.feats?.some(f => f.name.trim().toLowerCase() === 'assured knowledge');

  const coreSkills: SkillKey[] =
    target.recallKnowledgeSkills && target.recallKnowledgeSkills.length > 0
      ? target.recallKnowledgeSkills
      : ['arcana', 'society'];

  for (const sk of coreSkills) {
    const rank = actor.skillRanks?.[sk] ?? 0;
    const outwitBonus = outwit(rank);
    const baseMod = (actor.skills[sk] ?? 0) - penalty;
    const mod = baseMod + outwitBonus;
    options.push({
      id: `skill:${sk}`,
      label: sk.charAt(0).toUpperCase() + sk.slice(1),
      modifier: mod,
      dcAdjustment: 0,
      notes: [outwitBonus ? `+${outwitBonus} Outwit Prey` : '', penalty ? `-${penalty} status` : ''].filter(Boolean).join(' · ') || undefined,
    });
    const fixed = assuredKnowledge && rank > 0 ? 10 + actor.level + rank : assuranceTotal(actor, sk);
    if (fixed !== undefined) options.push({ id: `assurance:${sk}`, label: `${sk.charAt(0).toUpperCase() + sk.slice(1)} (Assurance)`, modifier: fixed - 10, assuredTotal: fixed, dcAdjustment: 0, notes: 'Fixed proficiency result' });
  }

  // Check PC Lore skills for Specific (-5) or Unspecific (-2) matches against creature name/traits
  const nameLower = target.name.toLowerCase();
  const traitsLower = (target.traits ?? []).map((t) => t.toLowerCase());
  const haystack = `${nameLower} ${traitsLower.join(' ')} ${target.subtitle.toLowerCase()}`;

  const unspecificCategories: Record<string, string[]> = {
    humanoid: ['mercantile', 'underworld', 'warfare', 'absalom', 'pathfinder', 'guild', 'legal', 'city', 'gladiatorial', 'scouting', 'sailing', 'labor'],
    construct: ['engineering', 'architecture', 'crafting', 'alchemy', 'golem', 'clockwork', 'academia'],
    animal: ['hunting', 'forest', 'farming', 'herbalism', 'stabling', 'nature'],
    beast: ['hunting', 'wilderness', 'scouting', 'monster'],
    undead: ['undead', 'vampire', 'necromancy', 'graveyard', 'esoteric'],
    fiend: ['hell', 'abyss', 'planar', 'esoteric'],
  };

  for (const lore of actor.lores ?? []) {
    const cleanLore = lore.name.toLowerCase().replace(/\blore\b/g, '').trim();
    if (!cleanLore) continue;

    // Specific Lore (-5 DC): directly names the creature, faction (e.g. Aspis), or exact creature trait
    const tokens = cleanLore.split(/\s+/).filter((t) => t.length >= 4);
    const isSpecific =
      haystack.includes(cleanLore) ||
      tokens.some((tok) => nameLower.includes(tok) || traitsLower.includes(tok));

    let isUnspecific = false;
    if (!isSpecific) {
      for (const [trait, keywords] of Object.entries(unspecificCategories)) {
        if (haystack.includes(trait) && keywords.some((kw) => cleanLore.includes(kw))) {
          isUnspecific = true;
          break;
        }
      }
      // Pathfinder Society Lore / Warfare Lore / Esoteric Lore are broadly applicable as Unspecific Lore in PFS
      if (
        cleanLore.includes('pathfinder society') ||
        cleanLore.includes('esoteric') ||
        cleanLore.includes('warfare')
      ) {
        isUnspecific = true;
      }
    }

    if (isSpecific || isUnspecific) {
      const dcAdj: -5 | -2 = isSpecific ? -5 : -2;
      const rank = lore.profRank ?? 0;
      const outwitBonus = outwit(rank);
      options.push({
        id: `lore:${lore.name}`,
        label: lore.name,
        modifier: lore.modifier + outwitBonus - penalty,
        dcAdjustment: dcAdj,
        loreTier: isSpecific ? 'specific' : 'unspecific',
        notes: `${isSpecific ? 'Specific Lore (-5 DC)' : 'Unspecific Lore (-2 DC)'}${outwitBonus > 0 ? ` · +${outwitBonus} Outwit` : ''}${penalty ? ` · -${penalty} status` : ''}`,
      });
      const normalized = (name: string) => name.trim().toLowerCase().replace(/\s+lore$/, '');
      const loreAssurance = actor.feats?.some(f => { const name = f.name.trim().toLowerCase(); const choice = name === 'assurance' ? f.extra : /^assurance\s*\(([^)]+)\)$/.exec(name)?.[1]; return choice !== undefined && normalized(choice) === normalized(lore.name); });
      if (rank > 0 && (assuredKnowledge || loreAssurance)) options.push({ id: `assurance:lore:${lore.name}`, label: `${lore.name} (Assurance)`, modifier: actor.level + rank, assuredTotal: 10 + actor.level + rank, dcAdjustment: dcAdj, loreTier: isSpecific ? 'specific' : 'unspecific', notes: 'Fixed proficiency result' });
    }
  }

  // Sort by effective advantage: modifier - dcAdjustment (higher is better!)
  options.sort((a, b) => b.modifier - b.dcAdjustment - (a.modifier - a.dcAdjustment));
  return options;
}

export function hasDubiousKnowledge(actor: Combatant): boolean {
  return Boolean(
    actor.feats?.some((f) => f.name.toLowerCase().includes('dubious knowledge'))
  );
}

// ==================== True & False Answer Generators ====================

function buildTrueAnswer(
  target: Combatant,
  question: RecallQuestionKey,
  isCrit: boolean
): { text: string; applyIntel: (intel: EnemyKnowledge) => EnemyKnowledge } {
  const saveKeys: SaveKey[] = ['fortitude', 'reflex', 'will'];
  const sortedSaves = [...saveKeys].sort((a, b) => target.saves[a] - target.saves[b]);
  const lowest = sortedSaves[0];
  const highest = sortedSaves[2];
  const saveLabel = (k: SaveKey) => k.charAt(0).toUpperCase() + k.slice(1);

  switch (question) {
    case 'lowest_save': {
      const modText = isCrit ? ` (${formatMod(target.saves[lowest])})` : '';
      return {
        text: `Its weakest saving throw is ${saveLabel(lowest)}${modText}.`,
        applyIntel: (intel) => ({
          ...intel,
          knownLowestSave: lowest,
          saves: isCrit
            ? {
                ...intel.saves,
                [lowest]: { min: target.saves[lowest], max: target.saves[lowest], exact: target.saves[lowest] },
              }
            : intel.saves,
        }),
      };
    }

    case 'highest_save': {
      const modText = isCrit ? ` (${formatMod(target.saves[highest])})` : '';
      return {
        text: `Its strongest saving throw is ${saveLabel(highest)}${modText}.`,
        applyIntel: (intel) => ({
          ...intel,
          knownHighestSave: highest,
          saves: isCrit
            ? {
                ...intel.saves,
                [highest]: { min: target.saves[highest], max: target.saves[highest], exact: target.saves[highest] },
              }
            : intel.saves,
        }),
      };
    }

    case 'weaknesses': {
      if (target.weaknesses && target.weaknesses.length > 0) {
        const list = target.weaknesses.map((w) => `${w.type} ${w.value}`).join(', ');
        return {
          text: `Weak to ${list}.`,
          applyIntel: (intel) => {
            const merged = [...intel.knownWeaknesses];
            for (const w of target.weaknesses ?? []) {
              const idx = merged.findIndex((m) => m.type.toLowerCase() === w.type.toLowerCase());
              if (idx >= 0) merged[idx] = { type: w.type, value: w.value, exact: true };
              else merged.push({ type: w.type, value: w.value, exact: true });
            }
            return { ...intel, knownWeaknesses: merged, noWeaknessesKnown: false };
          },
        };
      }
      return {
        text: 'It has no notable damage weaknesses.',
        applyIntel: (intel) => ({ ...intel, noWeaknessesKnown: true }),
      };
    }

    case 'resistances_immunities': {
      const parts: string[] = [];
      if (target.resistances && target.resistances.length > 0) {
        parts.push(`Resists ${target.resistances.map((r) => `${r.type} ${r.value}`).join(', ')}`);
      }
      if (target.immunities && target.immunities.length > 0) {
        parts.push(`Immune to ${target.immunities.join(', ')}`);
      }
      const text =
        parts.length > 0
          ? `${parts.join('; ')}.`
          : 'It has no notable damage resistances or special immunities.';
      return {
        text,
        applyIntel: (intel) => {
          const mergedRes = [...intel.knownResistances];
          for (const r of target.resistances ?? []) {
            const idx = mergedRes.findIndex((m) => m.type.toLowerCase() === r.type.toLowerCase());
            if (idx >= 0) mergedRes[idx] = { type: r.type, value: r.value, exact: true };
            else mergedRes.push({ type: r.type, value: r.value, exact: true });
          }
          const mergedImm = Array.from(new Set([...intel.knownImmunities, ...(target.immunities ?? [])]));
          return {
            ...intel,
            knownResistances: mergedRes,
            knownImmunities: mergedImm,
            noResistancesKnown: parts.length === 0,
          };
        },
      };
    }

    case 'special_abilities': {
      const notes: string[] = [];
      if (target.hasReactiveStrike) {
        notes.push('Reactive Strike (punishes movement or manipulate actions in reach)');
      }
      for (const ab of target.abilities ?? []) {
        const actionStr = typeof ab.actions === 'number' ? `${ab.actions}◆` : ab.actions;
        notes.push(`${ab.name} (${actionStr}): ${ab.description}`);
      }
      const text =
        notes.length > 0
          ? notes.join(' · ')
          : 'No unusual supernatural abilities or Reactive Strike — relies on standard martial Strikes.';
      return {
        text,
        applyIntel: (intel) => ({
          ...intel,
          knownReactiveStrike: target.hasReactiveStrike,
          observedAbilities: Array.from(
            new Set([
              ...intel.observedAbilities,
              ...(target.abilities ?? []).map((a) => a.name),
              ...(target.hasReactiveStrike ? ['Reactive Strike'] : []),
            ])
          ),
        }),
      };
    }

    case 'defenses_ac': {
      // On Success, narrows Base AC to a tight window (±1) or exact if already close; on Crit Success reveals exact Base AC!
      if (isCrit) {
        return {
          text: `Its Base AC is ${target.ac}.`,
          applyIntel: (intel) => ({
            ...intel,
            baseAc: { min: target.ac, max: target.ac, exact: target.ac },
          }),
        };
      }
      const low = target.ac - 1;
      const high = target.ac + 1;
      const tier = target.ac >= 19 ? 'heavily armored' : target.ac >= 16 ? 'moderately armored' : 'lightly armored';
      return {
        text: `It is ${tier} (Base AC around ${low}–${high}).`,
        applyIntel: (intel) => ({
          ...intel,
          baseAc: mergeBound(intel.baseAc, { min: low, max: high }),
        }),
      };
    }

    case 'attacks_tactics': {
      const wList = target.weapons.map((w) => {
        const rangeStr = w.isRanged ? `${w.rangeIncrementFt ?? 30} ft ranged` : `${w.reachFt} ft melee`;
        return `${w.name} (${w.damageType}, ${rangeStr})`;
      });
      const roleLabel: Record<string, string> = {
        melee_flanker: 'tries to flank in melee',
        ranged_skirmisher: 'keeps distance and fires from cover',
        brute: 'closes in for heavy frontline Strikes',
        caster_support: 'supports allies and disrupts from the backline',
      };
      const tacticText = target.tactics ? roleLabel[target.tactics] : 'fights opportunistically';
      return {
        text: `Armed with ${wList.join(', ') || 'improvised strikes'}; typically ${tacticText}.`,
        applyIntel: (intel) => ({
          ...intel,
          observedWeapons: Array.from(
            new Set([...intel.observedWeapons, ...target.weapons.map((w) => w.name)])
          ),
        }),
      };
    }

    case 'speed_senses': {
      const visionLabel =
        target.vision === 'darkvision'
          ? 'Darkvision'
          : target.vision === 'low-light'
          ? 'Low-Light Vision'
          : 'Normal Vision';
      const traitStr = target.traits && target.traits.length > 0 ? target.traits.join(', ') : 'Unknown type';
      return {
        text: `Level ${target.level} (${traitStr}) · Speed ${target.speedFt} ft · ${visionLabel}.`,
        applyIntel: (intel) => ({
          ...intel,
          observedSpeedFt: target.speedFt,
          knownSpeedExact: true,
          knownVision: true,
          knownLevel: true,
          knownTraits: target.traits && target.traits.length > 0 ? [...target.traits] : intel.knownTraits,
        }),
      };
    }
  }
}

/**
 * Generates plausible, question-matched misinformation on a Secret Critical Failure.
 * Never mutates mathematical deduction bounds (so true combat hits still override it honestly!),
 * and formats identically to a genuine Recall Knowledge entry.
 */
function buildFalseAnswer(target: Combatant, question: RecallQuestionKey): string {
  const saveKeys: SaveKey[] = ['fortitude', 'reflex', 'will'];
  const sortedSaves = [...saveKeys].sort((a, b) => target.saves[a] - target.saves[b]);
  const highest = sortedSaves[2];
  const lowest = sortedSaves[0];
  const saveLabel = (k: SaveKey) => k.charAt(0).toUpperCase() + k.slice(1);

  switch (question) {
    case 'lowest_save':
      return `Its weakest saving throw is ${saveLabel(highest)}.`;
    case 'highest_save':
      return `Its strongest saving throw is ${saveLabel(lowest)}.`;
    case 'weaknesses':
      return target.weaknesses && target.weaknesses.length > 0
        ? 'It has no notable damage weaknesses.'
        : target.falseRecallFact || 'It appears vulnerable to poison and cold iron.';
    case 'resistances_immunities':
      return (
        target.falseRecallFact ||
        'You recall it resists slashing blades and ignores mental effects.'
      );
    case 'special_abilities':
      return (
        target.falseRecallFact ||
        (target.hasReactiveStrike
          ? 'It lacks Reactive Strike and cannot punish movement past its reach.'
          : 'Watch your footing — it is trained in Reactive Strike against any movement in reach.')
      );
    case 'defenses_ac': {
      const wrongAc = target.ac >= 17 ? target.ac - 3 : target.ac + 3;
      return `It appears ${wrongAc >= 18 ? 'heavily armored' : 'lightly armored'} (Base AC around ${wrongAc - 1}–${wrongAc + 1}).`;
    }
    case 'attacks_tactics':
      return (
        target.falseRecallFact ||
        'It relies purely on melee bludgeoning strikes and has no ranged capability.'
      );
    case 'speed_senses': {
      const fakeSpeed = target.speedFt >= 30 ? 20 : 35;
      const fakeVision = target.vision === 'darkvision' ? 'Normal Vision (blind in darkness)' : 'Darkvision';
      return `Speed ${fakeSpeed} ft · ${fakeVision}.`;
    }
  }
}

export interface RecallResolutionResult {
  logText: string;
  entriesAdded: RecalledFactEntry[];
  applyToIntel: (intel: EnemyKnowledge) => EnemyKnowledge;
  /** True only when a visible Failure occurred (or retry after secret crit-fail) */
  visiblyFailed: boolean;
  /** Raw secret roll + DC + true outcome, for DM Mode only */
  gmDetail?: string;
}

export function resolveOrganizedPlayRecallKnowledge(
  actor: Combatant,
  target: Combatant,
  primaryQuestion: RecallQuestionKey,
  bonusQuestion: RecallQuestionKey | null,
  skillOption: RecallSkillOption
): RecallResolutionResult {
  const gm: { detail?: string } = {};
  const res = resolveRecallKnowledgeInner(actor, target, primaryQuestion, bonusQuestion, skillOption, gm);
  return { ...res, gmDetail: gm.detail };
}

function resolveRecallKnowledgeInner(
  actor: Combatant,
  target: Combatant,
  primaryQuestion: RecallQuestionKey,
  bonusQuestion: RecallQuestionKey | null,
  skillOption: RecallSkillOption,
  gm: { detail?: string }
): RecallResolutionResult {
  const currentIntel = getEnemyKnowledge(target);
  const esc = getRecallEscalationInfo(currentIntel);
  const qSpec = RECALL_QUESTIONS.find((q) => q.key === primaryQuestion) ?? RECALL_QUESTIONS[0];
  const bonusSpec =
    bonusQuestion && bonusQuestion !== primaryQuestion
      ? RECALL_QUESTIONS.find((q) => q.key === bonusQuestion) ?? null
      : null;

  // If this PC previously crit-failed secretly, a follow-up attempt yields nothing and visibly locks them out (PF2e RAW!)
  if (currentIntel.rkSecretFailedPcIds.includes(actor.id) || esc.exhausted) {
    gm.detail = esc.exhausted
      ? 'No roll: Recall Knowledge on this foe is exhausted.'
      : `No roll: ${actor.name} critically failed earlier and is locked out.`;
    return {
      logText: `${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,
      entriesAdded: [],
      visiblyFailed: true,
      applyToIntel: (intel) => ({
        ...intel,
        rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
      }),
    };
  }

  const baseDC = target.recallKnowledgeDC ?? 16;
  const effectiveDC = baseDC + esc.adjustment + skillOption.dcAdjustment;
  const fixed = skillOption.assuredTotal;
  const secretRoll = fixed === undefined ? rollSecretCheck(skillOption.modifier, effectiveDC) : undefined;
  const rawDegree = secretRoll ? secretRoll.degree : evaluateDegreeOfSuccess(10, fixed!, effectiveDC);
  const degree = loreDegree(actor, skillOption, rawDegree);
  gm.detail = `${skillOption.label}: ${secretRoll ? formatSecretRollText(secretRoll) : `Fixed ${fixed} vs DC ${effectiveDC} → ${degreeLabel(degree)}`}${
    rawDegree !== degree ? ' (Unmistakable Lore: critical failure becomes failure)' : degree === 'criticalFailure' ? ' (the recalled fact is FALSE)' : ''
  }`;

  const nowId = () => `rk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (degree === 'criticalSuccess') {
    const primaryRes = buildTrueAnswer(target, primaryQuestion, true);
    const entries: RecalledFactEntry[] = [
      {
        id: nowId(),
        question: primaryQuestion,
        questionLabel: qSpec.label,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: primaryRes.text,
      },
    ];

    // PF2e Remastered / Organized Play Crit Success: answer TWO questions!
    const fallbackBonusKey =
      bonusSpec?.key ??
      RECALL_QUESTIONS.find(
        (q) => q.key !== primaryQuestion && !currentIntel.rkAskedQuestions.includes(q.key)
      )?.key ??
      null;
    const resolvedBonusSpec = fallbackBonusKey
      ? RECALL_QUESTIONS.find((q) => q.key === fallbackBonusKey) ?? null
      : null;
    const bonusRes =
      fallbackBonusKey && resolvedBonusSpec
        ? buildTrueAnswer(target, fallbackBonusKey, false)
        : null;

    if (bonusRes && resolvedBonusSpec) {
      entries.push({
        id: nowId(),
        question: resolvedBonusSpec.key,
        questionLabel: resolvedBonusSpec.label,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: bonusRes.text,
      });
    }

    const extraSpec = unmistakableLoreRank(actor, skillOption) >= 6 ? RECALL_QUESTIONS.find(q => q.key !== primaryQuestion && q.key !== fallbackBonusKey && !currentIntel.rkAskedQuestions.includes(q.key)) : undefined;
    const extraRes = extraSpec ? buildTrueAnswer(target, extraSpec.key, false) : undefined;
    if (extraSpec && extraRes) entries.push({ id: nowId(), question: extraSpec.key, questionLabel: extraSpec.label, askedByName: actor.name, skillUsed: skillOption.label, text: extraRes.text });
    const logDetail = bonusRes && resolvedBonusSpec
      ? `${target.name} — ${qSpec.label}: ${primaryRes.text} Also recalled (${resolvedBonusSpec.label}): ${bonusRes.text}`
      : `${target.name} — ${qSpec.label}: ${primaryRes.text}`;

    return {
      logText: logDetail + (extraRes && extraSpec ? ` Additional context (${extraSpec.label}): ${extraRes.text}` : ''),
      entriesAdded: entries,
      visiblyFailed: false,
      applyToIntel: (intel) => {
        let next = primaryRes.applyIntel(intel);
        if (bonusRes) next = bonusRes.applyIntel(next);
        if (extraRes) next = extraRes.applyIntel(next);
        const asked = Array.from(
          new Set([
            ...next.rkAskedQuestions,
            primaryQuestion,
            ...(resolvedBonusSpec ? [resolvedBonusSpec.key] : []),
            ...(extraSpec ? [extraSpec.key] : []),
          ])
        );
        return {
          ...next,
          rkStage: next.rkStage + 1,
          rkAskedQuestions: asked,
          recalledFacts: [...next.recalledFacts, ...entries],
        };
      },
    };
  }

  if (degree === 'success') {
    const primaryRes = buildTrueAnswer(target, primaryQuestion, false);
    const entry: RecalledFactEntry = {
      id: nowId(),
      question: primaryQuestion,
      questionLabel: qSpec.label,
      askedByName: actor.name,
      skillUsed: skillOption.label,
      text: primaryRes.text,
    };
    return {
      logText: `${target.name} — ${qSpec.label}: ${primaryRes.text}`,
      entriesAdded: [entry],
      visiblyFailed: false,
      applyToIntel: (intel) => {
        const next = primaryRes.applyIntel(intel);
        return {
          ...next,
          rkStage: next.rkStage + 1,
          rkAskedQuestions: Array.from(new Set([...next.rkAskedQuestions, primaryQuestion])),
          recalledFacts: [...next.recalledFacts, entry],
        };
      },
    };
  }

  if (degree === 'failure') {
    // Dubious Knowledge feat (PF2e RAW): on a failure, get 1 true and 1 false fact!
    if (hasDubiousKnowledge(actor)) {
      const trueRes = buildTrueAnswer(target, primaryQuestion, false);
      const falseText = buildFalseAnswer(target, primaryQuestion);
      const pair =
        Math.random() < 0.5
          ? `${trueRes.text} Alternatively, you half-remember: ${falseText}`
          : `${falseText} Alternatively, you half-remember: ${trueRes.text}`;
      const entry: RecalledFactEntry = {
        id: nowId(),
        question: primaryQuestion,
        questionLabel: `${qSpec.label} (Dubious)`,
        askedByName: actor.name,
        skillUsed: skillOption.label,
        text: pair,
      };
      return {
        logText: `${target.name} — ${qSpec.label} (Dubious Knowledge): ${pair}`,
        entriesAdded: [entry],
        visiblyFailed: true,
        applyToIntel: (intel) => ({
          ...intel,
          rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
          recalledFacts: [...intel.recalledFacts, entry],
        }),
      };
    }

    return {
      logText: `${target.name} (${qSpec.label}): Nothing further springs to mind about this foe.`,
      entriesAdded: [],
      visiblyFailed: true,
      applyToIntel: (intel) => ({
        ...intel,
        rkFailedPcIds: Array.from(new Set([...intel.rkFailedPcIds, actor.id])),
      }),
    };
  }

  // Critical Failure: believable false fact, secretly locks out this PC (does NOT reveal they failed!)
  const falseText = buildFalseAnswer(target, primaryQuestion);
  const falseEntry: RecalledFactEntry = {
    id: nowId(),
    question: primaryQuestion,
    questionLabel: qSpec.label,
    askedByName: actor.name,
    skillUsed: skillOption.label,
    text: falseText,
    isFalse: true,
  };
  return {
    logText: `${target.name} — ${qSpec.label}: ${falseText}`,
    entriesAdded: [falseEntry],
    visiblyFailed: false,
    applyToIntel: (intel) => ({
      ...intel,
      rkSecretFailedPcIds: Array.from(new Set([...intel.rkSecretFailedPcIds, actor.id])),
      recalledFacts: [...intel.recalledFacts, falseEntry],
    }),
  };
}
