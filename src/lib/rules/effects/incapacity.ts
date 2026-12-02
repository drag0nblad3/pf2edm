import {effectiveConditions,addCondition,removeConditionSource,type ConditionEffect} from './conditions';
import type {Vitality} from './vitality';
export interface UnconsciousEntry {
  effect:ConditionEffect;
  proneId:string;
  keepHeldItems?:boolean;
  preventProne?:boolean;
}
/** Entry effects occur only on transition into unconsciousness. Prone is an
 * independent condition; waking does not automatically stand or recover gear. */
export function enterUnconscious(effects:readonly ConditionEffect[],entry:UnconsciousEntry,heldItemIds:readonly string[]){
  if(entry.effect.name!=='unconscious')throw new Error('Expected unconscious application');
  const already=effectiveConditions(effects).has('unconscious');
  let next=addCondition(effects,entry.effect);
  if(!already&&!entry.preventProne&&!effectiveConditions(next).has('prone'))next=addCondition(next,{id:entry.proneId,name:'prone',sourceId:entry.effect.sourceId,duration:{kind:'until-removed'}});
  return {effects:next,dropItemIds:already||entry.keepHeldItems?[]:[...heldItemIds]};
}
export type WakeEvent =
  | {kind:'damage'}
  | {kind:'healing';naturalRest:boolean}
  | {kind:'shake'}
  | {kind:'noise';dc:number;checkTotal?:number}
  | {kind:'rested'}
  | {kind:'elapsed';seconds:number;requiredSeconds:number};
export interface WakePolicy {ordinarySleep:boolean;noiseAllowed:boolean;allowedEvents?:readonly WakeEvent['kind'][]}
/** Invoke per unconscious source; an effect can explicitly prevent normal waking.
 * HP and dying are authoritative vitality, not inferred from duplicate conditions. */
export function wakeUnconscious(v:Vitality,effects:readonly ConditionEffect[],sourceId:string,event:WakeEvent,policy:WakePolicy){
  const source=effects.find(e=>e.id===sourceId&&e.name==='unconscious');
  const unchanged={vitality:v,effects:[...effects],woke:false,noiseDC:null as number|null};
  if(!source||v.dead||v.dying>0||policy.allowedEvents&&!policy.allowedEvents.includes(event.kind))return unchanged;
  let hp=v.hp,eligible=false;
  if(hp===0){
    if(event.kind==='elapsed'&&event.requiredSeconds>=600&&event.seconds>=event.requiredSeconds){hp=1;eligible=true;}
  }else if(event.kind==='healing'&&!event.naturalRest)eligible=true;
  else if(hp>1){
    if(event.kind==='damage'||event.kind==='shake')eligible=true;
    if(event.kind==='rested'&&policy.ordinarySleep)eligible=true;
    if(event.kind==='noise'&&policy.noiseAllowed){
      if(event.checkTotal===undefined)return {...unchanged,noiseDC:event.dc};
      eligible=event.checkTotal>=event.dc;
    }
  }
  if(!eligible)return unchanged;
  const next=removeConditionSource(effects,sourceId);
  return {vitality:{...v,hp},effects:next,woke:!effectiveConditions(next).has('unconscious'),noiseDC:null};
}
/** This is an object projection, not a replacement IWR/damage engine.
 * C applies Hardness; H must use object targeting while the condition persists. */
export function petrifiedObject(v:Vitality,normalBulk:number){
  if(!Number.isFinite(normalBulk)||normalBulk<0)throw new Error('Invalid Bulk');
  return {kind:'object' as const,ac:9,hardness:8,bulk:normalBulk*2,hp:v.hp,brokenThreshold:null,stasis:true};
}
export function applyStatueHpLoss(v:Vitality,postHardnessLoss:number){
  if(!Number.isSafeInteger(postHardnessLoss)||postHardnessLoss<0)throw new Error('Invalid object HP loss');
  const hp=Math.max(0,v.hp-postHardnessLoss);
  return {...v,hp,dead:v.dead||hp===0,dying:hp===0?0:v.dying,doomed:hp===0?0:v.doomed};
}
