import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {refreshScopedEffect,hasScopedEffect} from '../effects/sourceScopedEffects';

const feintSource='native:basic-feint';
const tumbleSource='native:tumble-behind';
const scope=(actor:Combatant,targetId:string,sourceId:string,option:string)=>({ownerId:actor.id,targetId,sourceId,option});
const has=(actor:Combatant,targetId:string,sourceId:string,option:string)=>hasScopedEffect(actor.sourceScopedEffects??[],scope(actor,targetId,sourceId,option));
function mark(actor:Combatant,targetId:string,sourceId:string,option:string,remaining:number):Combatant{
 if(actor.id===targetId)return actor;
 return {...actor,sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],scope(actor,targetId,sourceId,option),{kind:'turns',actorId:actor.id,boundary:'end',remaining})};
}
/** Basic Feint has a melee-only success, independent longer critical success,
 * and a reversed critical failure clock on the feinter. */
export function recordBasicFeint(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 if(degree==='failure')return actor;
 return mark(actor,targetId,feintSource,degree,degree==='success'?1:2);
}
export function ownsTumbleBehind(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=1&&!!actor.feats?.some(f=>/^tumble behind(?: \(rogue\)| \(swashbuckler\))?$/i.test(f.name.trim())&&f.category==='Class'&&f.level<=actor.level);
}
export function recordTumbleBehind(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 return ownsTumbleBehind(actor)&&(degree==='success'||degree==='criticalSuccess')?mark(actor,targetId,tumbleSource,'next-attack',1):actor;
}
/** Off-Guard is one typed circumstance penalty even if effects overlap. */
export function feintAttackOffGuard(target:Combatant,attacker:Combatant,melee:boolean):boolean{
 return melee&&(has(attacker,target.id,feintSource,'success')||has(attacker,target.id,feintSource,'criticalSuccess')||has(target,attacker.id,feintSource,'criticalFailure'))||
  ownsTumbleBehind(attacker)&&has(attacker,target.id,tumbleSource,'next-attack');
}
/** Consume an attempted attack, including an unsuccessful targeting check.
 * Tumble Behind is for the next attack, whereas Feint requires a melee
 * attack against the specific foe. Longer critical effects remain. */
export function consumeFeintAttackEffects(actor:Combatant,targetId:string,melee:boolean):Combatant{
 const effects=actor.sourceScopedEffects;
 if(!effects?.length)return actor;
 const next=effects.filter(e=>e.ownerId!==actor.id||!(e.sourceId===tumbleSource&&e.option==='next-attack'||melee&&e.targetId===targetId&&e.sourceId===feintSource&&e.option==='success'));
 return next.length===effects.length?actor:{...actor,sourceScopedEffects:next};
}
