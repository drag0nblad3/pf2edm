import type { Combatant, GridTile, DegreeOfSuccess } from '../../../types/pf2e';
import { buildCastOptions } from '../../spellcasting';
import { normalizeRulesName } from '../../pf2eRulesCompendium';
import { planCastResources } from './spellCastResources';
import { combatActionRestrictions } from './combatConditionProjection';
import { canOfferReaction } from '../../playerRules';
import { creatureDistanceFt, withinCreatureReach } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import { meleeReachFt } from '../combat/sizeEffects';
import { spellActionTraits, spellEffectImmunity } from './spellDisruption';

/** Explicit Recall Knowledge trigger, exact source-owned Focus spell and range.
 * Reactive Strike interruption of this off-turn manipulate action is not
 * migrated; do not silently resolve it when an enemy threatens the performer. */
export function planLoremasterEtude(caster:Combatant,recipient:Combatant,units:readonly Combatant[],tileMap:Map<string,GridTile>){
 if(caster.side!=='pc'||recipient.side!=='pc'||!canOfferReaction(caster)||caster.compositionUsedThisTurn||recipient.defeated)return;
 if(caster.id!==recipient.id&&(creatureDistanceFt(caster,recipient)>30||checkCreatureLine(caster,recipient,tileMap).blocked))return;
 const option=buildCastOptions(caster).find(o=>o.kind==='focus'&&o.usable&&normalizeRulesName(o.spell.name)==="loremaster's etude"&&o.spell.actions==='reaction');
 if(!option)return;
 const plan=planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank:option.spell.rank});
 if(!plan.ok||!plan.spell.traits?.includes('fortune')||!plan.spell.traits.includes('composition'))return;
 if(combatActionRestrictions(caster,{id:'reaction',traits:spellActionTraits(plan.spell)}).length||spellEffectImmunity(recipient,plan.spell).length)return;
 if(units.some(e=>e.side==='enemy'&&!e.defeated&&e.hasReactiveStrike&&canOfferReaction(e)&&e.weapons.some(w=>!w.isRanged&&withinCreatureReach(e,caster,meleeReachFt(e,w))&&!checkCreatureLine(e,caster,tileMap,meleeReachFt(e,w),true).blocked)))return;
 return plan;
}
export function loremasterEtudeOptions(recipient:Combatant,units:readonly Combatant[],tileMap:Map<string,GridTile>){
 return units.filter(c=>planLoremasterEtude(c,recipient,units,tileMap)).map(c=>({id:c.id,name:c.name}));
}

export type CounterPerformanceResult={natural:number;total:number};
export const counterPerformanceModes=(traits?:readonly string[])=>['auditory','visual'].filter(t=>traits?.some(x=>x.trim().toLowerCase()===t));
/** Only one known sensory mode, no inferred traits. Off-turn manipulate
 * reactions exposed to enemy Reactive Strike remain manual. */
export function planCounterPerformance(caster:Combatant,recipients:readonly Combatant[],units:readonly Combatant[],tileMap:Map<string,GridTile>,mode:string){
 if(caster.side!=='pc'||!canOfferReaction(caster)||caster.compositionUsedThisTurn||!['auditory','visual'].includes(mode))return;
 const option=buildCastOptions(caster).find(o=>o.kind==='focus'&&o.usable&&normalizeRulesName(o.spell.name)==='counter performance'&&o.spell.actions==='reaction');
 if(!option)return;
 const plan=planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank:option.spell.rank});
 if(!plan.ok)return;
 const spell={...plan.spell,traits:[...new Set([...(plan.spell.traits??[]),mode])]};
 if(combatActionRestrictions(caster,{id:'reaction',traits:spellActionTraits(spell)}).length)return;
 if(units.some(e=>e.side==='enemy'&&!e.defeated&&e.hasReactiveStrike&&canOfferReaction(e)&&e.weapons.some(w=>!w.isRanged&&withinCreatureReach(e,caster,meleeReachFt(e,w))&&!checkCreatureLine(e,caster,tileMap,meleeReachFt(e,w),true).blocked)))return;
 const eligible=recipients.filter(c=>c.side!=='enemy'&&!c.defeated&&(c.id===caster.id||(creatureDistanceFt(caster,c)<=60&&!checkCreatureLine(caster,c,tileMap).blocked))&&!spellEffectImmunity(c,spell).length);
 return eligible.length?{...plan,spell,recipientIds:eligible.map(c=>c.id)}:undefined;
}
const degrees:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
export function betterCounterResult<T extends {degree:DegreeOfSuccess;rollTotal:number;natural:number}>(original:T,alternative:CounterPerformanceResult|undefined,degreeOf:(natural:number,total:number)=>DegreeOfSuccess):T{
 if(!alternative)return original;
 const degree=degreeOf(alternative.natural,alternative.total);
 const comparison=degrees.indexOf(degree)-degrees.indexOf(original.degree);
 return comparison>0||(comparison===0&&alternative.total>original.rollTotal)?{...original,degree,rollTotal:alternative.total,natural:alternative.natural}:original;
}
