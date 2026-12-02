import type { Combatant } from '../types/pf2e';
import type { RecallSkillOption } from './enemyIntel';

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+lore$/, '');
/** Automatic Knowledge requires expert proficiency and actual Assurance in the chosen skill. */
export function automaticKnowledgeOptions(actor: Combatant, options: RecallSkillOption[]): RecallSkillOption[] {
  const chosen = (prefix: string) => (actor.feats ?? []).flatMap(f => {
    const name = f.name.trim().toLowerCase();
    const value = name === prefix ? f.extra : name.startsWith(prefix + ' (') && name.endsWith(')') ? name.slice(prefix.length + 2, -1) : undefined;
    return value ? [normalize(value)] : [];
  });
  const automatic = chosen('automatic knowledge'), assurance = chosen('assurance');
  return options.filter(o => {
    if (o.assuredTotal === undefined || !o.id.startsWith('assurance:')) return false;
    const key = o.id.slice('assurance:'.length);
    const lore = key.startsWith('lore:') ? actor.lores?.find(l => l.name === key.slice(5)) : undefined;
    const rank = key.startsWith('lore:') ? lore?.profRank : actor.skillRanks?.[key as keyof NonNullable<Combatant['skillRanks']>];
    const name = normalize(lore?.name ?? key);
    return (rank ?? 0) >= 4 && automatic.includes(name) && assurance.includes(name);
  });
}
export function automaticKnowledgeAvailable(lastRound: number | undefined, round: number): boolean {
  return lastRound !== round;
}
