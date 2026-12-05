import type { Combatant } from '../../../types/pf2e';
import { hasScopedEffect,refreshScopedEffect } from '../effects/sourceScopedEffects';
/** Native Champion cause selection. An explicit subclass wins over stale legacy
 * grants; imported labels must identify exactly one cause. No Justice default. */
export const CHAMPION_REACTIONS = {
  justice: 'Retributive Strike',
  redemption: 'Glimpse of Redemption',
  liberation: 'Liberating Step',
  grandeur: 'Flash of Grandeur',
  obedience: 'Iron Command',
  desecration: 'Selfish Shield',
  iniquity: 'Destructive Vengeance',
} as const;
export type ChampionCause = keyof typeof CHAMPION_REACTIONS;
const causes = Object.keys(CHAMPION_REACTIONS) as ChampionCause[];
const normalize = (text: string) => text.trim().toLowerCase().replace(/[’‘]/g, "'");
export function championCauseFromLabel(value: string | undefined): ChampionCause | undefined {
  if (!value) return undefined;
  const text = normalize(value);
  const legacy: Record<string, ChampionCause> = {paladin:'justice', redeemer:'redemption', liberator:'liberation'};
  if (legacy[text]) return legacy[text];
  return causes.find(cause => text === cause || text === cause + ' cause' ||
    text.startsWith(cause + ' cause of ') || text === 'cause of ' + cause ||
    text === normalize(CHAMPION_REACTIONS[cause]) ||
    text === "champion's reaction (" + normalize(CHAMPION_REACTIONS[cause]) + ")");
}
export function resolveChampionCause(subclass: string | undefined, features: readonly string[]): ChampionCause | undefined {
  const explicit = championCauseFromLabel(subclass);
  if (explicit) return explicit;
  const matches = new Set(features.map(championCauseFromLabel).filter((c): c is ChampionCause => c !== undefined));
  return matches.size === 1 ? [...matches][0] : undefined;
}
export function championCauseGrant(subclass: string): string[] {
  const cause = championCauseFromLabel(subclass);
  return cause ? [CHAMPION_REACTIONS[cause]] : [];
}
export function supportedAllyChampionReaction(cause: string | undefined): boolean {
  return cause === 'justice' || cause === 'redemption' || cause === 'liberation';
}

// class-features:Q1VfQZp49hkhY0HY (Devotion Spells). Keep a
// devotion spell's statistic independent of unrelated archetype casters.
export function championDevotionStatistic(className: string | undefined, spellName: string,
  isFocus: boolean, level: number, charisma: number | undefined) {
  if (className?.toLowerCase() !== 'champion' || !isFocus ||
      !['lay on hands','shields of the spirit','touch of the void'].includes(normalize(spellName)) ||
      !Number.isSafeInteger(level) || level < 1 || level > 20 || charisma === undefined || !Number.isFinite(charisma)) return undefined;
  const rank = level >= 17 ? 6 : level >= 9 ? 4 : 2;
  return {ability:'cha' as const, attackBonus:level+rank+charisma, spellDC:10+level+rank+charisma};
}
// actions:EAP98XaChJEbgKcK / tuZnRWHixLArvaIf / IX1VlVCL5sFTptEE
export function championAllyResistance(level: number): number {
  return Number.isSafeInteger(level) && level >= 1 && level <= 20 ? level + 2 : 0;
}
/** The attacker controls Redemption. Mindless enemies cannot repent.
 * Default enemy AI presses on if damage still gets through; otherwise it
 * avoids the condition by repenting. This is a policy, not a RAW requirement. */
export function redemptionDecision(mindless: boolean, damageAfterResistance: number): 'refuse' | 'repent' {
  return mindless || damageAfterResistance > 0 ? 'refuse' : 'repent';
}

/** class-features:0x76o5OxgEmvqIDp. Suppression survives waking up. */
export function championAuraActive(actor:Combatant):boolean {
 return actor.hasChampionsReaction&&!actor.championAuraSuppressed&&!actor.defeated&&!actor.conditions.some(c=>c.name==='Unconscious');
}
export function championHitTargetEligible(actor:Combatant,targetId:string):boolean {
 return championAuraActive(actor)&&(actor.id===targetId?['desecration','obedience','iniquity'].includes(actor.championCause??''):supportedAllyChampionReaction(actor.championCause));
}
/** actions:enQieRrITuEQZxx2. */
export function championSelfishResistance(level:number):number {
 return Number.isSafeInteger(level)&&level>=1&&level<=20?2+Math.floor(level/2):0;
}
const selfSources = {desecration:'actions:enQieRrITuEQZxx2',obedience:'actions:M8RCbthRhB4bxO9t',iniquity:'actions:r5Uth6yvCoE4tr9z'} as const;
function selfScope(actor:Combatant,targetId:string){
 const cause=actor.championCause;
 if(cause!=='desecration'&&cause!=='obedience'&&cause!=='iniquity')return undefined;
 return {ownerId:actor.id,targetId,sourceId:selfSources[cause],option:'champion-spirit-strike'};
}
export function recordChampionSelfReaction(actor:Combatant,targetId:string,ownTurn:boolean):Combatant {
 const scope=selfScope(actor,targetId);
 if(!scope||!actor.hasChampionsReaction||actor.id===targetId)return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],scope,{kind:'turns',actorId:actor.id,boundary:'end',remaining:ownTurn?2:1})};
}
export function recordSelfishShield(actor:Combatant,targetId:string,ownTurn:boolean):Combatant {
 return actor.championCause==='desecration'?recordChampionSelfReaction(actor,targetId,ownTurn):actor;
}
export function championStrikeSpiritDamage(actor:Combatant,targetId:string):number {
 const scope=selfScope(actor,targetId);
 if(!scope||!actor.hasChampionsReaction||!hasScopedEffect(actor.sourceScopedEffects??[],scope))return 0;
 return (actor.level>=16?3:actor.level>=9?2:1)*(actor.championCause==='iniquity'?2:1);
}
/** Iron Command and Destructive Vengeance scale at the same levels. */
export function championReprisalDice(level:number):number{
 return Number.isSafeInteger(level)&&level>=1&&level<=20?1+[5,9,12,16,19].filter(gate=>level>=gate).length:0;
}
/** Iron Command has mental and emotion traits. Mindless or immune enemies
 * cannot be compelled. AI policy: kneel if already prone or likely to die
 * from refusing, otherwise prefer retaining mobility. */
export function ironCommandEligible(foe:Pick<Combatant,'traits'|'immunities'>):boolean{
 return !(foe.traits??[]).some(t=>t.toLowerCase()==='mindless')&&!(foe.immunities??[]).some(t=>['mental','emotion'].includes(t.toLowerCase()));
}
export function ironCommandDecision(foe:Pick<Combatant,'conditions'|'currentHp'|'tempHp'|'immunities'>,dice:number):'kneel'|'refuse'{
 if((foe.immunities??[]).some(t=>t.toLowerCase()==='prone'))return 'refuse';
 return foe.conditions.some(c=>c.name==='Prone')||foe.currentHp+foe.tempHp<=dice*3.5?'kneel':'refuse';
}
