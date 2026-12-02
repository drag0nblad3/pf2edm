import type { Combatant, ConditionInstance, DegreeOfSuccess, SkillKey } from '../types/pf2e';

/** Shared mental-skill penalty for Recall Knowledge, including Lore. */
export function knowledgePenalty(actor: Combatant): number {
  return Math.max(0, ...actor.conditions.map(c => c.name === 'Frightened' || c.name === 'Sickened' || c.name === 'Stupefied' ? c.value ?? 1 : c.name === 'Fascinated' ? 2 : 0));
}
export function bonMotPenalty(conditions: ConditionInstance[]): number {
  return Math.max(0, ...conditions.filter(c => c.name === 'Bon Mot').map(c => c.value ?? 2));
}
export function bonMotEligible(actor: Combatant, target: Combatant): boolean {
  if (target.defeated || target.conditions.some(c => c.name === 'Deafened' || c.name === 'Unconscious')) return false;
  if (target.traits?.some(t => t.toLowerCase() === 'mindless') || target.immunities?.some(i => ['mental', 'emotion', 'auditory', 'linguistic'].includes(i.trim().toLowerCase()))) return false;
  if (actor.languages !== undefined && target.languages !== undefined) {
    const languages = actor.languages.map(l => l.trim().toLowerCase());
    return target.languages.some(l => languages.includes(l.trim().toLowerCase()));
  }
  // Legacy statblocks omit languages; do not assume immunity or invent a language.
  return true;
}
export function applyBonMot(actor: Combatant, target: Combatant, degree: DegreeOfSuccess): { actor: Combatant; target: Combatant } {
  if (degree === 'failure') return { actor, target };
  const selfSource = 'bon-mot:self';
  if (degree === 'criticalFailure') {
    const own = actor.conditions.filter(c => !(c.name === 'Bon Mot' && c.sourceId === selfSource));
    return { actor: { ...actor, conditions: [...own, { name: 'Bon Mot', value: 2, sourceId: selfSource, durationRounds: 10, expiresAt: 'start' }] }, target };
  }
  const previous = target.conditions.find(c => c.name === 'Bon Mot' && c.sourceId === actor.id);
  const remaining = target.conditions.filter(c => !(c.name === 'Bon Mot' && c.sourceId === actor.id));
  const value = degree === 'criticalSuccess' ? 3 : 2;
  // A weaker application cannot shorten an existing stronger one.
  const incoming: ConditionInstance = previous && (previous.value ?? 2) > value ? previous : { name: 'Bon Mot', value, sourceId: actor.id, durationRounds: 10, expiresAt: 'start' };
  return { actor: { ...actor, conditions: actor.conditions.filter(c => !(c.name === 'Bon Mot' && c.sourceId === selfSource)) }, target: { ...target, conditions: [...remaining, incoming] } };
}
export function retort(actor: Combatant, sourceId: string): Combatant {
  if (sourceId === 'bon-mot:self') return actor;
  return { ...actor, conditions: actor.conditions.filter(c => !(c.name === 'Bon Mot' && c.sourceId === sourceId)) };
}
