import type { Combatant, EnemyKnowledge, RecallQuestionKey, SaveKey } from '../../../types/pf2e';
import { formatMod } from '../../pf2eRules';
import { mergeBound } from './enemyDeduction';

// ==================== True & False Answer Generators ====================

export function buildTrueAnswer(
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
export function buildFalseAnswer(target: Combatant, question: RecallQuestionKey): string {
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
