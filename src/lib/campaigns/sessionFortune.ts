import type { CharacterSheet } from '../../types/pf2e';
import { rollD20 } from '../pf2eRules';
import { FEYS_FORTUNE } from '../rules/integration/skillFeatIds';

/** The dice of one skill check outside a fight. `lucky`: a fortune effect is on it, so nothing else rerolls it. */
export interface SkillDice { roll: () => number; lucky: boolean }
export type SkillDiceFor = (actorId: string) => SkillDice;
export const plainSkillDice: SkillDiceFor = () => ({ roll: () => rollD20(), lucky: false });

/** Fey's Fortune (actions:TMBXArwICQRJdwT6): free, once per day, before a skill check is rolled. */
export const canUseFeysFortune = (pc: CharacterSheet) =>
  pc.feats.some((f) => f.publishedFeatSourceId === FEYS_FORTUNE) && !pc.daily?.classFeatureDailyUses?.includes(FEYS_FORTUNE);
/** The check of whoever readied it rolls its die twice; `onUse` hears of it only once dice are rolled. */
export const fortunateDice = (readied: string | undefined, onUse: (actorId: string) => void, die: () => number = rollD20): SkillDiceFor => (actorId) => {
  if (readied !== actorId) return { roll: () => die(), lucky: false };
  let used = false;
  return { lucky: true, roll: () => {
    const first = die();
    if (used) return first;
    used = true;
    onUse(actorId);
    return Math.max(first, die());
  } };
};
