import type {Combatant} from '../../../types/pf2e';
import type {CombatCarriedItem} from '../../combatCarriedItems';
import {isValidScopedEffect,refreshScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import {durationActivity,type EffectDuration} from '../effects/durations';
export const FRESH_PRODUCE='kineticist:fresh-produce',EAT_PRODUCE='basic:eat-fresh-produce',PICKUP_PRODUCE='basic:pick-up-fresh-produce',PICK_FRUIT='basic:pick-leshy-fruit';
const STOCK=FRESH_PRODUCE+':item',FULL=FRESH_PRODUCE+':full';
/** `fruit`: ripened on a fruit leshy, good for an hour after it is picked. */
type Piece={id:string;level:number;fruit?:true;ground?:{x:number;y:number;zFt:number}};
export function producePiece(row:SourceScopedEffect):Piece|undefined{
 if(row.sourceId!==STOCK||!isValidScopedEffect(row))return;
 try{
  const v=JSON.parse(row.option) as Piece;
  if(!v||typeof v.id!=='string'||!v.id.startsWith('produce:')||!Number.isSafeInteger(v.level)||v.level<1||v.level>20||Object.keys(v).some(k=>!['id','level','ground','fruit'].includes(k))||v.fruit!==undefined&&v.fruit!==true||
   !(v.fruit?row.duration.kind==='elapsed':row.duration.kind==='turns'&&row.duration.actorId===row.targetId&&row.duration.boundary==='start'&&row.duration.remaining===1)||
   v.ground&&(!Number.isSafeInteger(v.ground.x)||!Number.isSafeInteger(v.ground.y)||!Number.isFinite(v.ground.zFt)))return;
  return v;
 }catch{return;}
}
export function produceStock(state:readonly Combatant[]){
 return state.flatMap(owner=>(owner.sourceScopedEffects??[]).flatMap(row=>{const piece=producePiece(row);return piece&&row.ownerId===owner.id?[{owner,row,piece}]:[];}));
}
export function heldProduceLinks(actor:Combatant):CombatCarriedItem[]{
 return produceStock([actor]).flatMap(({piece})=>piece.ground?[]:[{id:piece.id,name:piece.fruit?'Leshy Fruit':'Fresh Produce',hands:1 as const,drawAllowed:false,freshProduce:true as const}]);
}
export function addProduce(holder:Combatant,originId:string,piece:Piece,duration:EffectDuration={kind:'turns',actorId:originId,boundary:'start',remaining:1}):Combatant{
 return {...holder,sourceScopedEffects:refreshScopedEffect(holder.sourceScopedEffects??[],{ownerId:holder.id,targetId:originId,sourceId:STOCK,option:JSON.stringify(piece)},duration)};
}
export function removeProduce(holder:Combatant,rowId:string):Combatant{
 return {...holder,sourceScopedEffects:(holder.sourceScopedEffects??[]).filter(e=>e.id!==rowId)};
}
export function produceFull(actor:Combatant,nowSeconds:number){
 return (actor.sourceScopedEffects??[]).some(e=>e.sourceId===FULL&&e.ownerId===actor.id&&e.targetId===actor.id&&isValidScopedEffect(e)&&durationActivity(e.duration,{nowSeconds})===true);
}
export function produceResistance(actor:Combatant,nowSeconds?:number):{type:string;value:number}[]{
 return (actor.sourceScopedEffects??[]).flatMap(e=>{const value=Number(e.option);return e.sourceId===FULL&&e.ownerId===actor.id&&e.targetId===actor.id&&isValidScopedEffect(e)&&Number.isSafeInteger(value)&&value>=2&&value<=20&&value%2===0&&durationActivity(e.duration,{nowSeconds})===true?[{type:'void',value}]:[];});
}
export function grantProduceFull(actor:Combatant,level:number,nowSeconds:number):Combatant{
 const effects=(actor.sourceScopedEffects??[]).filter(e=>e.sourceId!==FULL);
 return {...actor,sourceScopedEffects:refreshScopedEffect(effects,{ownerId:actor.id,targetId:actor.id,sourceId:FULL,option:String(2+2*Math.floor((level-1)/2))},{kind:'elapsed',expiresAtSeconds:nowSeconds+600})};
}
