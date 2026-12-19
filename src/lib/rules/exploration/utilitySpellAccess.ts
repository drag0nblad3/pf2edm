import type {CharacterSheet,ExplorationHotspot} from '../../../types/pf2e';
import {buildCastOptions} from '../spellcasting/castOptions';
import {effectiveSpellRank} from '../integration/spellChecks';

/** Authored utility use pays through the same cast-option resources as combat.
 * Unknown innate frequency is not evidence of an at-will spell. */
export function authoredUtilitySpellOptions(pc:CharacterSheet,spec:NonNullable<ExplorationHotspot['utilitySpell']>){
 return buildCastOptions(pc).flatMap(option=>{
  if(!option.usable||!spec.names.some(name=>name.toLowerCase()===option.spell.name.toLowerCase())||
   option.kind==='innate'&&option.spell.innateUsesPerDay===undefined&&option.spell.innateAtWill!==true)return [];
  const rank=option.defaultRank??option.spell.rank;
  return effectiveSpellRank({...option.spell,rank},pc.level)>=spec.minRank?[{option,rank}]:[];
 });
}
/** Repeated Detect Magic requires an actually available cantrip or an
 * explicitly at-will innate grant; never spend a finite pool implicitly. */
export function detectMagicExplorationRank(pc:CharacterSheet):number{
 return Math.max(0,...buildCastOptions(pc).filter(o=>o.usable&&o.spell.publishedSpellSourceId==='spells:gpzpAAAJ1Lza2JVl'&&
   (o.kind==='cantrip'&&!o.psiAmp||o.kind==='innate'&&o.spell.innateAtWill===true)).map(o=>effectiveSpellRank(o.spell,pc.level)));
}
