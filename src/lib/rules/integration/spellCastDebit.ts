import {empowerAfterHolyCast} from './afterHolyCast';
import {markCast,markMagic} from './conditionResponses';
import {planPublishedPreparedCast} from './publishedPreparedCast';
import type {StrikeGeometry} from './atomicStrike';
import type {AttributeKey} from '../../../types/pf2e';
import {floodStanceRemaining} from '../../earlyClassFeatures';
import {applySubmergedAirLoss} from './aquaticBreath';
import {bespellAfterCast} from './bespellStrikes';
import {isBardComposition} from './bardComposition';
import {recordPsychicCast,withPsychicRapport} from './psychicPsyche';
import type {CastKind} from '../../spellcasting';
import type {Combatant,SpellEntry} from '../../../types/pf2e';
import {planCastExecution,type CastExecutionSelection} from './spellCastResources';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {spellCastingIssue} from './spellDisruption';
import {cannotAct,hasCondition} from '../../combatEngine';

export type SpellCastDebitResult=
 | {ok:false;reason:string}
 | {ok:true;spell:SpellEntry;state:Combatant[];casterIndex:number;castKind:CastKind;publishedDamageAdjustment?:number;publishedStatistic?:{ability:AttributeKey;attackBonus:number;spellDC:number}};
const dealt=(spell:SpellEntry):{damageTypes?:string[]}=>{
 const damageTypes=[...new Set([spell.damageType,...(spell.damageComponents??[]).map(d=>d.type)].filter((t):t is string=>typeof t==='string'&&!!t).map(t=>t.toLowerCase()))];
 return damageTypes.length?{damageTypes}:{};
};
/** Resource debit and action economy debit must succeed against the SAME
 * authoritative combatant snapshot. This is a pure pre-effect transition,
 * not a commit receipt or a completed spell. */
export function planSpellCastDebit(state:readonly Combatant[],selection:CastExecutionSelection,expectedSpell?:SpellEntry,g?:StrikeGeometry,activityPaid=false):SpellCastDebitResult{
 const candidates=state.filter(c=>c.id===selection.actorId);
 if(candidates.length!==1)return {ok:false,reason:'Invalid caster identity'};
 const actor=candidates[0],casts=(after:Combatant[],spell:SpellEntry)=>[...markMagic(after,actor.id,spell.publishedSpellSourceId)];
 if(cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return {ok:false,reason:'Caster cannot voluntarily cast'};
 if(actor.side==='enemy'){
  const prepared=g&&planPublishedPreparedCast(actor,selection,g);
  if(!prepared)return {ok:false,reason:'Unavailable published prepared cast'};
  const {spell}=prepared;
  if(expectedSpell&&JSON.stringify(expectedSpell)!==JSON.stringify(spell))return {ok:false,reason:'Casting definition changed'};
  const issue=spellCastingIssue(actor,spell);if(issue)return {ok:false,reason:issue};
  const debit=planCombatActionDebit(state,actor.id,selection.actionCost,0,'cast-a-spell');
  if(!debit)return {ok:false,reason:'Action resources unavailable'};
  return {ok:true,spell,state:casts(applyCombatActionDebit(state,debit).map(c=>c.id===actor.id?empowerAfterHolyCast(bespellAfterCast({...c,abilityResources:prepared.abilityResources,mostRecentAction:{kind:'spell-cast' as const,spellRank:selection.rank,casterIndex:-1,cantrip:!!spell.isCantrip,grantedSelfBloodMagic:false,...dealt(spell)}}),spell):c),spell),casterIndex:-1,castKind:spell.isCantrip?'cantrip':'prepared',publishedStatistic:prepared.statistic,publishedDamageAdjustment:prepared.damageAdjustment};
 }
 const plan=planCastExecution({...actor,castScene:state},selection);
 if(!plan.ok)return plan;
 const {spell}=plan;
 const composition=isBardComposition(spell);
 if(composition&&actor.compositionUsedThisTurn)return {ok:false,reason:'Only one composition can be cast per turn'};
 if(expectedSpell&&JSON.stringify(spell)!==JSON.stringify(expectedSpell))return {ok:false,reason:'Casting definition changed'};
 const issue=spellCastingIssue(actor,spell);
 if(issue)return {ok:false,reason:issue};
 const debit=activityPaid?undefined:planCombatActionDebit(state,actor.id,selection.actionCost,0,spell.sustainedRepeat?spell.sustainedRepeat.ownTraits?'repeat-spell-attack':'basic:sustain':'cast-a-spell');
 if(!debit&&!activityPaid)return {ok:false,reason:'Action resources unavailable'};
 if(activityPaid&&spell.sustainedRepeat)return {ok:false,reason:'Cannot deliver a sustained repeat through a Strike'};
 // Sustaining an earlier cast is no new casting; nothing that follows a cast applies.
 if(spell.sustainedRepeat)return {ok:true,spell,state:applyCombatActionDebit(state,debit!),casterIndex:plan.option.casterIndex,castKind:plan.option.kind};
 // Apply both changes to a new state, without mutating the source. MAP is
 // charged at the spell attack attempt, not merely starting a spell.
 const next=(debit?applyCombatActionDebit(state,debit):[...state]).map(c=>{
   if(c.id!==actor.id)return c;
   // Every native cast is the caster's most recent action until the next paid action (Bespell Strikes, blood magic programs).
   const recent={kind:'spell-cast' as const,spellRank:selection.rank,casterIndex:plan.option.casterIndex,cantrip:!!spell.isCantrip,spellName:spell.name,grantedSelfBloodMagic:false,...(composition?{composition:true as const}:{}),...(plan.option.bondedRecall?{drained:true as const}:{}),...(plan.option.wandItemId?{wandItemId:plan.option.wandItemId}:{}),...(plan.option.kind==='prepared'||plan.option.kind==='spontaneous'?{fromSlot:true as const}:{}),...dealt(spell)};
   const cast=markCast(withPsychicRapport(recordPsychicCast({...c,...plan.resources,...(composition?{compositionUsedThisTurn:true}:{}),mostRecentAction:recent},spell.energyShift),spell.traits),spell,actor.spellcasters?.[plan.option.casterIndex]);
   // Subtle spells explicitly require no speech. Ordinary verbal casting
   // ends Flood Stance even on dry ground, and spends submerged air.
   return floodStanceRemaining(cast)>0&&!spell.traits?.some(t=>t.trim().toLowerCase()==='subtle')
     ?applySubmergedAirLoss(cast,!!cast.aquaticBreath,'flood-cast:'+cast.id+':'+(cast.stanceTurnSequence??0),'speech'):cast;
 });
 return {ok:true,spell,state:casts(next,spell),casterIndex:plan.option.casterIndex,castKind:plan.option.kind};
}
