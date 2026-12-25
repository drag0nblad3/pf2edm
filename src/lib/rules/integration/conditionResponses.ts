import type {Combatant} from '../../../types/pf2e';
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {exclusiveScopedEffect,removeScopedSource,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {getConditionValue,reduceLiveCondition} from '../combat/conditionState';
import {sizeEffect} from '../combat/sizeEffects';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {bestialRageActive} from './bestialRage';

/** Reactions whose trigger is gaining a condition. Every grant of a condition
 * goes through one projection, which leaves a mark on an owner who can react;
 * the board then asks the player, and the answer is an ordinary action row. */
export const CREATURE_COMFORTS='feats:E6fkmjX6b8Nz5B0y';
interface ConditionResponse {
 id:string;name:string;condition:'Frightened';traits:readonly string[];
 classes:readonly string[];level:number;
 requires(actor:Combatant):boolean;
 text(actor:Combatant):string;
}
/** A battle form, Bestial Rage (which gains the morph trait) or a changed size. */
export const underShapeEffect=(actor:Combatant)=>!!actor.battleForm||bestialRageActive(actor)||!!sizeEffect(actor);
const RESPONSES:readonly ConditionResponse[]=[
 {id:CREATURE_COMFORTS,name:'Creature Comforts',condition:'Frightened',traits:['barbarian','druid'],classes:['barbarian','druid'],level:4,requires:underShapeEffect,
  text:a=>a.name+' became frightened '+getConditionValue(a,'Frightened')+'. Reduce it by 1 as a reaction?'},
];
const owns=(actor:Combatant,r:ConditionResponse)=>r.classes.some(className=>ownsReviewedClassFeat(actor,{source:r.id,name:r.name,className,level:r.level},true));
const able=(actor:Combatant,r:ConditionResponse)=>!actor.defeated&&getConditionValue(actor,r.condition)>0&&r.requires(actor)&&combatReactionEligible(actor,{id:r.id,traits:[...r.traits]});
/** Called with what a grant changed: marks a new or worse condition. */
export function markConditionResponses(actor:Combatant,conditions:Combatant['conditions'],before:Combatant['conditions']):Combatant{
 return RESPONSES.reduce((next,r)=>{
  if(next.side!=='pc'||!next.feats?.length)return next;
  const now=getConditionValue({...next,conditions},r.condition);
  if(now<=getConditionValue({...next,conditions:before},r.condition)||!owns(next,r)||!able({...next,conditions},r))return next;
  return {...next,sourceScopedEffects:replaceExclusiveScopedEffect(next.sourceScopedEffects??[],next.id,r.id,{targetId:next.id,option:String(now),duration:{kind:'turns',actorId:next.id,boundary:'start',remaining:1}})};
 },actor);
}
/** Reactions waiting for a player's yes or no. */
export function openConditionResponses(state:readonly Combatant[]):{key:string;actorId:string;actionId:string;name:string;text:string}[]{
 return state.flatMap(actor=>!actor.sourceScopedEffects?.length?[]:RESPONSES.flatMap(r=>{
  const mark=exclusiveScopedEffect(actor.sourceScopedEffects!,actor.id,r.id);
  return mark&&owns(actor,r)&&able(actor,r)?[{key:mark.id,actorId:actor.id,actionId:r.id,name:r.name,text:r.text(actor)}]:[];
 }));
}
/** Settles the answer; undefined when the trigger has passed. */
export function answerConditionResponse(actor:Combatant,actionId:string,accept:boolean):Combatant|undefined{
 const r=RESPONSES.find(r=>r.id===actionId);
 if(!r||!owns(actor,r)||!exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,r.id))return;
 const unmarked={...actor,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,r.id)};
 if(!accept)return unmarked;
 if(!able(actor,r))return;
 return {...spendCombatReaction(unmarked,{id:r.id,traits:[...r.traits]}),conditions:reduceLiveCondition(actor.conditions,r.condition,1)};
}
