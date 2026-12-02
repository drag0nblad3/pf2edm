import { untrainedImprovisationBonus } from './skillProficiency';
import type { CharacterSheet, ConditionInstance } from '../types/pf2e';
import { sheetSkillModifier } from './skillRecovery';

type Explorer = Pick<CharacterSheet, 'feats' | 'specials' | 'explorationActivity'>;
export function explorerHasFeat(pc: Explorer, name: string): boolean {
  return [...(pc.feats ?? []).map(f=>f.name), ...(pc.specials ?? [])].some(n=>n.trim().toLowerCase()===name.toLowerCase());
}
export function scoutInitiativeBonus(pc: Explorer): number {
  if (pc.explorationActivity !== 'Scout') return 0;
  return explorerHasFeat(pc,'Scout Dedication') || explorerHasFeat(pc,'Incredible Scout') ? 2 : 1;
}
export function personalInitiativeBonus(pc: Explorer): number {
  return explorerHasFeat(pc,'Incredible Initiative') ? 2 : 0;
}
export function explorationPerception(pc: CharacterSheet, conditions: ConditionInstance[]): number {
  const penalty = Math.max(0,...conditions.map(c=>c.name==='Frightened'||c.name==='Sickened'||c.name==='Stupefied'?c.value??1:c.name==='Fascinated'?2:c.name==='Unconscious'?4:0));
  return pc.perception-penalty;
}
export function followExpertStealth(pc: CharacterSheet, conditions: ConditionInstance[], leaderRank: number): { modifier: number; circumstance: number } {
  const untrained = (pc.skills.stealth?.profRank ?? 0) === 0;
  return { modifier: sheetSkillModifier(pc,'stealth',conditions)+(untrained?Math.max(0,pc.level-untrainedImprovisationBonus(pc.level,pc.feats,pc.specials)):0), circumstance: leaderRank>=8?4:leaderRank>=6?3:2 };
}
