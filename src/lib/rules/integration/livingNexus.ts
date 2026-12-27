import type {Combatant,DailyResources} from '../../../types/pf2e';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {hasCondition} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {hasScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';
import type {NumericModifier} from '../resolution/modifiers';
import {INSPIRED_MEMORY,LIVING_NEXUS} from './skillFeatIds';
import {OUTLASTS_REST,absoluteActionReady} from './timedActionCooldown';

/** Living Nexus (archetype 2): Absorb Magic breathes in some of the magic used
 * within 30 feet. For a minute the owner overflows: a bonus to saves against magic,
 * and one Overflowing Blade. Inspired Memory (skill 3) remembers whose magic it was. */
const MAGIC=new Set(['arcane','divine','magical','occult','primal']);
const WEEK=7*86400;
export const isMagic=(traits:readonly string[]|undefined)=>!!traits?.some(t=>MAGIC.has(t.trim().toLowerCase()));
export const ownsLivingNexus=(actor:Combatant)=>ownsPublishedFeat(actor,LIVING_NEXUS);
const ownsInspiredMemory=(actor:Combatant)=>ownsPublishedFeat(actor,INSPIRED_MEMORY,['Skill','Archetype']);
/** Whether this creature could breathe in magic used by that one. */
export const nearMagic=(actor:Combatant,origin:Combatant)=>actor.id!==origin.id&&!hasCondition(actor,'Overflowing')&&creatureDistanceFt(actor,origin)<=30;
const absorbedKey=(spellId:string)=>OUTLASTS_REST+'absorbed:'+spellId;
export function absorbMagic(actor:Combatant,originId:string,spellId:string|undefined,nowSeconds:number|undefined):Combatant{
 const memory=ownsInspiredMemory(actor);
 return {...actor,
  conditions:[...actor.conditions.filter(c=>c.name!=='Overflowing'),{name:'Overflowing',sourceId:actor.id,durationRounds:10,expiresOnId:actor.id,expiresAt:'start'}],
  ...(memory?{sourceScopedEffects:refreshScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId:originId,sourceId:INSPIRED_MEMORY,option:'absorbed'},{kind:'turns',actorId:actor.id,boundary:'start',remaining:10})}:{}),
  ...(memory&&spellId&&nowSeconds!==undefined?{daily:{...actor.daily,actionReadyAt:{...actor.daily?.actionReadyAt,[absorbedKey(spellId)]:nowSeconds+WEEK}}}:{})};
}
export const overflowingSaveModifiers=(actor:Combatant,traits:readonly string[]|undefined,magical:boolean):NumericModifier[]=>
 (magical||isMagic(traits))&&hasCondition(actor,'Overflowing')?[{source:LIVING_NEXUS,type:'status',value:actor.level>=15?2:1}]:[];
export const overflowingDice=(level:number)=>(level>=18?3:level>=10?2:1)+'d4';
export const drainOverflow=(actor:Combatant):Combatant=>({...actor,conditions:actor.conditions.filter(c=>c.name!=='Overflowing')});
export const inspiredMemoryRecall=(actor:Combatant,targetId:string):NumericModifier[]=>
 actor.sourceScopedEffects?.length&&hasScopedEffect(actor.sourceScopedEffects,{ownerId:actor.id,targetId,sourceId:INSPIRED_MEMORY,option:'absorbed'})?[{source:INSPIRED_MEMORY,type:'circumstance',value:1}]:[];
/** +1 to Learn a Spell that was absorbed within the last week. */
export const inspiredMemoryLearns=(daily:DailyResources|undefined,spellId:string,nowSeconds:number|undefined)=>
 nowSeconds!==undefined&&daily?.actionReadyAt?.[absorbedKey(spellId)]!==undefined&&!absoluteActionReady(daily,absorbedKey(spellId),nowSeconds,WEEK);
