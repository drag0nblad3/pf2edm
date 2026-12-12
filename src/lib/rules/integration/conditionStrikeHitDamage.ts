import type {Combatant,ConditionInstance} from '../../../types/pf2e';
/** Exact source-linked condition riders, never inferred from effective Frightened.
 * Identical spell applications do not stack; use the strongest surviving grant. */
export function validConditionStrikeHitDamage(c:ConditionInstance):boolean{
 const d=c.strikeHitDamage;
 return !!d&&Object.keys(d).length===3&&c.name==='Frightened'&&typeof c.sourceId==='string'&&!!c.sourceId&&typeof c.applicationId==='string'&&!!c.applicationId&&typeof d.sourceId==='string'&&d.sourceId.startsWith('spells:')&&d.type==='mental'&&Number.isSafeInteger(d.amount)&&d.amount>=1&&d.amount<=10&&c.counteractTarget?.kind==='spell'&&c.counteractTarget.rank===d.amount;
}
export function conditionStrikeHitDamage(target:Pick<Combatant,'conditions'>){
 const grants=new Map<string,NonNullable<ConditionInstance['strikeHitDamage']>>();
 for(const c of target.conditions){
  if(!validConditionStrikeHitDamage(c)||(c.value??0)<=0)continue;
  const d=c.strikeHitDamage!;
  if(d.amount>(grants.get(d.sourceId)?.amount??0))grants.set(d.sourceId,d);
 }
 return [...grants.values()];
}
