import type {NumericModifier} from '../resolution/modifiers';
import {normalizeTraits} from './traitRegistry';

/** The caller must establish these facts from the owned weapon and the
 * actor's source. NPC statblocks are not bare weapon profiles. Never assume
 * their flat damage excludes the trait, or reapply an already baked penalty. */
export interface KickbackFacts {
 strengthModifier:number;
 baseDamageIncludesKickback:boolean;
 baseAttackIncludesPenalty:0|-1|-2;
 /** Explicitly authorized deployed stabilizer effect; absence means none. */
 stabilizerReduction?:0|1|2;
}
export function kickbackModifiers(raw:readonly string[],facts?:KickbackFacts){
 const traits=normalizeTraits(raw,'weapon');
 if(!traits.inputs.some(t=>t.id==='kickback'))return {attack:[] as NumericModifier[],damage:[] as NumericModifier[],baseAttackAdjustment:0};
 if(traits.conflicts.length||!traits.inputs.some(t=>t.id==='kickback'&&t.status==='recognized')||
    !facts||!Number.isSafeInteger(facts.strengthModifier)||
    typeof facts.baseDamageIncludesKickback!=='boolean'||
    ![0,-1,-2].includes(facts.baseAttackIncludesPenalty)||
    ![0,1,2].includes(facts.stabilizerReduction??0))
   return {issue:'Kickback requires exact strength and base-stat inclusion facts',attack:[] as NumericModifier[],damage:[] as NumericModifier[],baseAttackAdjustment:0};
 const penalty=facts.strengthModifier>=2?0:Math.min(0,-2+(facts.stabilizerReduction??0));
 return {
  // Remove a known included penalty before using the common circumstance
  // stack. A new status or circumstance penalty never applies twice.
  baseAttackAdjustment:-facts.baseAttackIncludesPenalty,
  attack:[{source:'weapon:kickback',type:'circumstance',value:penalty}] as NumericModifier[],
  damage:[{source:'weapon:kickback',type:'untyped',value:facts.baseDamageIncludesKickback?0:1}] as NumericModifier[]
 };
}
