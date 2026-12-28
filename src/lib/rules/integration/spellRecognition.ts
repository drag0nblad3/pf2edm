import type {Combatant,SkillKey,SpellEntry} from '../../../types/pf2e';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import {cannotAct} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {roundUseIssue,spendRoundUse,type AbilityClock} from './abilityResources';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';
import {resolveCombatSkillCheck} from '../combat/statistics';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {evaluateCheckDegree,type DieRoller} from '../resolution/checks';
import {getLevelDC} from '../../pf2eRules';

export const QUICK_RECOGNITION='feats:2rSyTfPgAmNAo01r';
export const RECOGNIZE_SPELL='feats:MjQyTcV8Jiv1Jtln';
export const castingTraditionSkills={arcane:'arcana',divine:'religion',occult:'occultism',primal:'nature'} as const;
export interface SpellRecognitionContext {
 spell:SpellEntry;
 skill:SkillKey;
 rank:number;
 common:boolean;
 dc:number;
 effectClock?:CompiledEffectClockContext;
 clock?:AbilityClock;
}
const normalized=(s:string|null|undefined)=>s?.trim().toLowerCase();
function alreadyKnown(actor:Combatant,spell:SpellEntry){
 const match=(name:string|null|undefined)=>normalized(name)===normalized(spell.name);
 return actor.spellcasters?.some(pool=>{
  if(pool.castingType==='spontaneous')return pool.spells.some(s=>s.publishedSpellSourceId&&s.publishedSpellSourceId===spell.publishedSpellSourceId||match(s.name));
  if(pool.castingType!=='prepared')return false;
  return pool.preparedCantrips?.some(match)||Object.values(pool.preparedSlots??{}).some(slots=>slots.some(s=>match(s.spellName)))||
   // Unknown legacy preparation cannot establish that a listed spell is unprepared.
   ((spell.isCantrip?pool.preparedCantrips===undefined:pool.preparedSlots===undefined)&&pool.spells.some(s=>match(s.name)));
 });
}
export function eligibleSpellRecognizer(actor:Combatant){
 return actor.side==='pc'&&!!actor.skills&&!cannotAct(actor)&&ownsLowLevelSource(actor,RECOGNIZE_SPELL,1,'Skill')&&
 Object.values(castingTraditionSkills).some(skill=>(effectiveCombatSkillRank(actor,skill)??0)>=2);
}
const recognitionModifier=(actor:Combatant,context:SpellRecognitionContext)=>resolveCombatSkillCheck(actor,context.skill,[],'rolled-skill','recognize-spell',undefined,context.effectClock).total;
function recognitionFacts(actor:Combatant,context:SpellRecognitionContext|undefined){
 return !!context&&eligibleSpellRecognizer(actor)&&Number.isFinite(recognitionModifier(actor,context))&&!alreadyKnown(actor,context.spell);
}
export function quickRecognitionAvailable(actor:Combatant,context:SpellRecognitionContext|undefined){
 return !!context?.clock&&recognitionFacts(actor,context)&&(effectiveCombatSkillRank(actor,context.skill)??0)>=6&&
  ownsLowLevelSource(actor,QUICK_RECOGNITION,7,'Skill')&&!combatActionRestrictions(actor,{id:QUICK_RECOGNITION,traits:[]}).length&&
  !roundUseIssue(actor,QUICK_RECOGNITION,context.clock);
}
export function canRecognizeSpell(actor:Combatant,context:SpellRecognitionContext|undefined){
 return recognitionFacts(actor,context)&&(combatReactionEligible(actor)||quickRecognitionAvailable(actor,context));
}
export function paySpellRecognition(actor:Combatant,context:SpellRecognitionContext|undefined,quick:boolean){
 if(quick){if(!context?.clock||!quickRecognitionAvailable(actor,context))throw Error('Quick Recognition unavailable');return spendRoundUse(actor,QUICK_RECOGNITION,context.clock);}
 if(!recognitionFacts(actor,context))throw Error('Recognize Spell unavailable');
 return spendCombatReaction(actor);
}
export function resolveSpellRecognition(actor:Combatant,context:SpellRecognitionContext,roll:DieRoller){
 const rank=effectiveCombatSkillRank(actor,context.skill)??0;
 const natural=roll(20);
 const degree=evaluateCheckDegree(natural,natural+recognitionModifier(actor,context),context.dc);
 if(rank<2)return degree==='criticalFailure'?'criticalFailure':'failure';
 const autoRank=rank>=8?10:rank;
 return context.common&&context.rank<=autoRank&&degree!=='criticalSuccess'?'success':degree;
}
export function spellRecognitionDC(rank:number,rarity:string|undefined){
 const adjustment=rarity==='uncommon'?2:rarity==='rare'?5:rarity==='unique'?10:0;
 return getLevelDC(2*rank-1)+adjustment;
}
