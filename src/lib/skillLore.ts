import type { Combatant, DegreeOfSuccess } from '../types/pf2e';
import type { RecallSkillOption } from './enemyIntel';

export function unmistakableLoreRank(actor: Combatant, option: RecallSkillOption): number {
  if (!(actor.feats ?? []).some(f=>f.name.trim().toLowerCase()==='unmistakable lore')) return 0;
  const id=option.id.replace(/^assurance:/,'');
  if(!id.startsWith('lore:'))return 0;
  return actor.lores?.find(l=>l.name===id.slice(5))?.profRank??0;
}
export function loreDegree(actor: Combatant, option: RecallSkillOption, degree: DegreeOfSuccess): DegreeOfSuccess {
  return degree==='criticalFailure'&&unmistakableLoreRank(actor,option)>=2?'failure':degree;
}
