import type { Combatant, DegreeOfSuccess, SkillKey } from '../types/pf2e';

export const TRADITION_SKILLS = { arcane:'arcana', divine:'religion', occult:'occultism', primal:'nature' } as const;
export type MagicTradition = keyof typeof TRADITION_SKILLS;
export function magicTraditions(values: string[]): MagicTradition[] {
  return values.filter((v):v is MagicTradition=>Object.hasOwn(TRADITION_SKILLS,v));
}
export function scrollSpellName(name:string): {name:string;rank?:number}|undefined {
  const hit=/^scroll of\s+(.+?)(?:\s*\(\s*(?:rank\s*)?(\d+)(?:st|nd|rd|th)?(?:\s*(?:rank|level))?\s*\))?$/i.exec(name.trim());
  if(!hit)return undefined;
  return {name:hit[1].trim(),rank:hit[2]?Number(hit[2]):undefined};
}
export function scrollLevel(rank:number):number {return 2*rank-1;}
export function hasTrickMagic(actor: Combatant):boolean {
  return !!actor.feats?.some(f=>['trick magic item','scroll trickster dedication'].includes(f.name.trim().toLowerCase()));
}
export function scrollTrickster(actor: Combatant):boolean {
  return !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='scroll trickster dedication');
}
export function trickSkills(actor:Combatant, traditions:MagicTradition[]):SkillKey[] {
  if(!hasTrickMagic(actor))return [];
  return [...new Set(traditions.map(t=>TRADITION_SKILLS[t]))].filter(s=>(actor.skillRanks?.[s]??0)>=2);
}
export function scrollCaster(actor:Combatant,traditions:MagicTradition[]) {
  return (actor.spellcasters??[]).filter(sc=>sc.castingType!=='innate' && traditions.includes(sc.tradition as MagicTradition)).sort((a,b)=>b.spellDC-a.spellDC)[0];
}
export function trickOutcome(actor:Combatant,degree:DegreeOfSuccess):DegreeOfSuccess {
  return degree==='criticalFailure'&&scrollTrickster(actor)?'failure':degree;
}
export function trickAttackBonus(level:number,rank:number,mentalAbility:number):number {
  return level+mentalAbility+(rank>=8?4:rank>=6?2:0);
}
