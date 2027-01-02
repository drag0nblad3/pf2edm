import {loreCoversFoe} from '../exploration/loreSubjects';
import type {Combatant} from '../../../types/pf2e';
/** Exact normalized Lore identity. No partial-word matching. */
export function normalizeLoreSubject(value:string):string{
  return value.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+lore$/,'').trim().replace(/\s+/g,' ');
}
export function recallLoreTier(target:Pick<Combatant,'traits'|'recallLoreSubjects'>,loreName:string):'specific'|'unspecific'|undefined{
  const subject=normalizeLoreSubject(loreName);
  if(!subject)return undefined;
  if(target.recallLoreSubjects?.specific?.some(s=>normalizeLoreSubject(s)===subject))return 'specific';
  if(target.recallLoreSubjects?.unspecific?.some(s=>normalizeLoreSubject(s)===subject))return 'unspecific';
  if(target.traits?.some(t=>normalizeLoreSubject(t)===subject))return 'unspecific';
  // Kinds no trait names, such as wolves for Canine Lore, go by the published creature.
  return loreCoversFoe(loreName,target.recallLoreSubjects?.specific)?'unspecific':undefined;
}

