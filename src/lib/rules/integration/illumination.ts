import {hasCondition} from '../combat/conditionState';
import {ancestryNaturalLightRadii} from '../../ancestryCombatPassives';
import {wornPassiveValue} from './wornResistanceEquipment';
import {compiledLight,spiralLight} from '../effects/compiledLights';
import type {Combatant,ConditionInstance,MapLightSource} from '../../../types/pf2e';
import {brightsoulRank} from '../../ancestryCombatPassives';

export const TORCH_SOURCE='equipment:8Jdw4yAzWYylGePS';
export const FLINT_SOURCE='equipment:UlIxxLm71UdRgCFE';
export const LIGHT_SOURCE='spells:WBmvzNDfpwka3qT4';
/** A flame of the kineticist's gate, with no end of its own. A fresh one costs an action, so it goes at daily preparations. */
export const ETERNAL_TORCH='feats:MRT8BGiIiVYfVcXh';
/** A source-owned light effect, stored in the existing condition application
 * ledger. Radii describe actual illuminated squares, not vision of the bearer. */
export interface IlluminationGrant {
 sourceId:string;
 ownerId:string;
 brightRadiusFt:number;
 dimRadiusFt:number;
 magical:boolean;
 heldHands?:1;
 untilDailyPreparations?:true;
 /** Original cast evidence; older saved lights remain valid but cannot be counteracted automatically. */
 counteract?:{rank:number;dc:number};
}
export function illuminationGrant(c:ConditionInstance):IlluminationGrant|undefined{
 const g=c.illumination;
 if(c.name!=='Illumination'||!g||!g.ownerId||!c.applicationId||
    c.durationRounds!==undefined||c.expiresOnId!==undefined||c.expiresAt!==undefined)return;
 if(g.sourceId===TORCH_SOURCE&&g.brightRadiusFt===20&&g.dimRadiusFt===40&&!g.magical&&g.heldHands===1&&
    !g.untilDailyPreparations&&g.counteract===undefined&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0)return g;
 const p=compiledLight(g.sourceId);
 if(p&&c.sourceId===g.sourceId&&g.heldHands===1&&g.magical===p.magical&&!g.untilDailyPreparations&&!g.counteract&&Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&
    (p.fadeInterval?[10,20,30].includes(g.brightRadiusFt)&&g.dimRadiusFt===g.brightRadiusFt:g.brightRadiusFt===p.bright&&g.dimRadiusFt===p.dim))return g;
 if(g.sourceId===ETERNAL_TORCH&&[20,60].includes(g.brightRadiusFt)&&g.dimRadiusFt===2*g.brightRadiusFt&&g.magical&&!g.heldHands&&g.untilDailyPreparations===true&&!g.counteract&&c.expiresAtSeconds===undefined)return g;
 if(g.sourceId===LIGHT_SOURCE&&[20,60].includes(g.brightRadiusFt)&&g.dimRadiusFt===2*g.brightRadiusFt&&g.magical&&
    !g.heldHands&&g.untilDailyPreparations===true&&c.expiresAtSeconds===undefined&&
    (g.counteract===undefined||Number.isSafeInteger(g.counteract.rank)&&g.counteract.rank>=1&&g.counteract.rank<=10&&Number.isSafeInteger(g.counteract.dc)&&g.counteract.dc>0&&g.brightRadiusFt===(g.counteract.rank>=4?60:20)))return g;
}
export function illuminationCondition(g:IlluminationGrant,applicationId:string,expiresAtSeconds?:number):ConditionInstance{
 const condition:ConditionInstance={name:'Illumination',sourceId:g.sourceId,applicationId,illumination:g,...(expiresAtSeconds!==undefined?{expiresAtSeconds}:{})};
 if(!illuminationGrant(condition))throw Error('Invalid illumination grant');
 return condition;
}
export function lightHandCount(conditions:readonly ConditionInstance[]|undefined):number{
 return (conditions??[]).reduce((n,c)=>n+(illuminationGrant(c)?.heldHands??0),0);
}
export function activeIllumination(conditions:readonly ConditionInstance[],nowSeconds:number|undefined){
 return conditions.filter(c=>!!illuminationGrant(c)&&(c.expiresAtSeconds===undefined||nowSeconds!==undefined&&c.expiresAtSeconds>nowSeconds));
}
export const BRIGHTSOUL_SOURCE='feats:ICLUKJc9P0LgwVyt';
export const brightsoulApplicationId=(actor:Pick<Combatant,'id'>)=>'brightsoul:'+actor.id;
export function brightsoulSuppressed(actor:Combatant):boolean{
 return actor.conditions.some(c=>c.name==='Brightsoul Suppressed'&&c.sourceId===BRIGHTSOUL_SOURCE&&c.applicationId===brightsoulApplicationId(actor)&&c.expiresOnId===actor.id&&c.expiresAt==='start'&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>=1&&c.durationRounds!<=4);
}
export function brightsoulCounteractProof(actor:Combatant):{rank:number;dc:number}|undefined{
 const rank=brightsoulRank(actor),cha=actor.playerAttributes?.cha;
 if(!rank||brightsoulSuppressed(actor)||!Number.isSafeInteger(cha))return;
 const ranks=(actor.spellcasters??[]).map(s=>s.proficiencyRank);
 if(ranks.some(r=>r===undefined))return;
 const dc=10+actor.level+Math.max(2,...ranks.map(r=>r??0))+cha!;
 if(dc>0)return {rank,dc};
}
function brightsoulLights(state:readonly Combatant[]):MapLightSource[]{
 return state.flatMap(actor=>{
  const rank=brightsoulRank(actor);
  if(!rank||brightsoulSuppressed(actor)||actor.conditions.some(c=>c.name==='Dead'))return [];
  const brightRadiusFt=rank>=4?60:20;
  return [{id:'owned-light:'+brightsoulApplicationId(actor),label:'Brightsoul',x:actor.x,y:actor.y,brightRadiusFt,dimRadiusFt:2*brightRadiusFt,attachedToCombatantId:actor.id,magical:true as const}];
 });
}
/** Project attached emitters from authoritative live positions. Static terrain
 * lights remain static. No separate position or duration state is created. */
export function carriedIlluminationLights(state:readonly Combatant[]):MapLightSource[]{
 const wornLights=state.flatMap(actor=>{
  const radius=wornPassiveValue(actor,'dimLightRadius');
  return radius>0?[{id:'owned-light:worn:'+actor.id,label:'Worn magical light',x:actor.x,y:actor.y,brightRadiusFt:0,dimRadiusFt:radius,attachedToCombatantId:actor.id,magical:true as const}]:[];
 });
 const natural=state.flatMap(actor=>{
  const light=actor.defeated?undefined:ancestryNaturalLightRadii(actor);
  return light?[{id:'owned-light:natural:'+actor.id,label:'Natural light',x:actor.x,y:actor.y,...light,attachedToCombatantId:actor.id,...(hasCondition(actor,'Radiant Light')?{}:{magical:true as const})}]:[];
 });
 return [...state.flatMap(a=>spiralLight(a.id,state)??[]),...brightsoulLights(state),...natural,...wornLights,...state.flatMap(actor=>actor.conditions.flatMap(c=>{
  const g=illuminationGrant(c);
  if(!g||!c.applicationId||g.heldHands&&(actor.defeated||actor.currentHp<=0||actor.conditions.some(k=>k.name==='Unconscious')))return [];
  return [{id:'owned-light:'+c.applicationId,label:illuminationLabel(g),x:actor.x,y:actor.y,brightRadiusFt:g.brightRadiusFt,dimRadiusFt:g.dimRadiusFt,attachedToCombatantId:actor.id,...(g.magical?{magical:true as const}:{})}];
 }))];
}
export function projectAttachedLights(lights:readonly MapLightSource[],state:readonly Combatant[]):MapLightSource[]{
 return lights.flatMap(l=>{
  if(l.id.startsWith('owned-light:'))return [];
  if(!l.attachedToCombatantId)return [l];
  const bearer=state.find(a=>a.id===l.attachedToCombatantId);
  return bearer?[{...l,x:bearer.x,y:bearer.y}]:[];
 });
}

export function illuminationLabel(g:IlluminationGrant|undefined):string{
 return compiledLight(g?.sourceId)?.name??(g?.sourceId===TORCH_SOURCE?'Torch':g?.sourceId===ETERNAL_TORCH?'Eternal Torch':'Light');
}
/** Recompute the declining radius from the existing absolute expiry,
 * never from a second independent countdown. */
export function advanceIlluminationRadius(c:ConditionInstance,now:number):ConditionInstance{
 const g=illuminationGrant(c),p=g&&compiledLight(g.sourceId);
 if(!g||!p?.fadeInterval||!p.fadeStep||c.expiresAtSeconds===undefined)return c;
 const remaining=c.expiresAtSeconds-now;
 if(remaining<=0)return c;
 const radius=Math.min(p.bright,p.fadeStep*Math.ceil(remaining/p.fadeInterval));
 return radius===g.brightRadiusFt?c:{...c,illumination:{...g,brightRadiusFt:radius,dimRadiusFt:radius}};
}
