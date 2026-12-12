import type { CombatEncounterData } from '../../../types/pf2e';

export function encounterFlagEffects(encounter: CombatEncounterData, flagSet: ReadonlySet<string>) {
  const bonusInit = encounter.flagEffects?.some(
    (f) => f.effectType === 'pc_bonus_initiative' && flagSet.has(f.flag)
  );
  const startBlessed = encounter.flagEffects?.some(
    (f) => f.effectType === 'pc_start_blessed' && flagSet.has(f.flag)
  );
  const enemiesOffGuard = encounter.flagEffects?.some(
    (f) => f.effectType === 'enemies_off_guard_round1' && flagSet.has(f.flag)
  );
  const removeConstructRes = encounter.flagEffects?.some(
    (f) => f.effectType === 'remove_construct_resistance' && flagSet.has(f.flag)
  );
  return { bonusInit, startBlessed, enemiesOffGuard, removeConstructRes };
}
