import {recordPsychicCast} from './psychicPsyche';
import type {CastKind} from '../../spellcasting';
import type {Combatant,SpellEntry} from '../../../types/pf2e';
import {planCastExecution,type CastExecutionSelection} from './spellCastResources';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {spellActionTraits} from './spellDisruption';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct,hasCondition} from '../../combatEngine';

export type SpellCastDebitResult=
 | {ok:false;reason:string}
 | {ok:true;spell:SpellEntry;state:Combatant[];casterIndex:number;castKind:CastKind};
/** Resource debit and action economy debit must succeed against the SAME
 * authoritative combatant snapshot. This is a pure pre-effect transition,
 * not a commit receipt or a completed spell. */
export function planSpellCastDebit(state:readonly Combatant[],selection:CastExecutionSelection,expectedSpell?:SpellEntry):SpellCastDebitResult{
 const candidates=state.filter(c=>c.id===selection.actorId);
 if(candidates.length!==1)return {ok:false,reason:'Invalid caster identity'};
 const actor=candidates[0];
 if(cannotAct(actor)||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return {ok:false,reason:'Caster cannot voluntarily cast'};
 const plan=planCastExecution(actor,selection);
 if(!plan.ok)return plan;
 const {spell}=plan;
 if(expectedSpell&&JSON.stringify(spell)!==JSON.stringify(expectedSpell))return {ok:false,reason:'Casting definition changed'};
 const traits=spellActionTraits(spell,true);
 if(combatActionRestrictions(actor,{id:spell.id,traits}).length)return {ok:false,reason:'Casting action restricted'};
 if(actor.finisherUsed&&traits.includes('attack'))return {ok:false,reason:'Attack prohibited after Finisher'};
 if(hasCondition(actor,'Raging')&&traits.includes('concentrate')&&!traits.includes('rage')&&!actor.feats?.some(f=>f.name.toLowerCase()==='moment of clarity'))return {ok:false,reason:'Concentrate prohibited while raging'};
 const debit=planCombatActionDebit(state,actor.id,selection.actionCost,0,'ordinary');
 if(!debit)return {ok:false,reason:'Action resources unavailable'};
 // Apply both changes to a new state, without mutating the source. MAP is
 // charged at the spell attack attempt, not merely starting a spell.
 const next=applyCombatActionDebit(state,debit).map(c=>c.id===actor.id?recordPsychicCast({...c,...plan.resources}):c);
 return {ok:true,spell,state:next,casterIndex:plan.option.casterIndex,castKind:plan.option.kind};
}
