import type {Combatant} from '../../../types/pf2e';
import {durationActivity} from '../effects/durations';
import {isValidScopedEffect,refreshScopedEffect} from '../effects/sourceScopedEffects';

export const OCEANS_BALM='kineticist:oceans-balm';
const IMMUNITY=OCEANS_BALM+':healing-immunity',RESISTANCE=OCEANS_BALM+':fire-resistance';
export function oceansBalmHealingImmune(target:Combatant,nowSeconds:number):boolean{
 return (target.sourceScopedEffects??[]).some(e=>e.sourceId===IMMUNITY&&e.ownerId===target.id&&e.targetId===target.id&&e.option==='healing'&&isValidScopedEffect(e)&&durationActivity(e.duration,{nowSeconds})===true);
}
export function oceansBalmResistances(target:Combatant,nowSeconds?:number):{type:string;value:number}[]{
 return (target.sourceScopedEffects??[]).flatMap(e=>{
  const value=Number(e.option);
  return e.sourceId===RESISTANCE&&e.ownerId===target.id&&isValidScopedEffect(e)&&Number.isSafeInteger(value)&&value>=2&&value<=11&&
   durationActivity(e.duration,{nowSeconds})===true&&!(e.duration.kind==='turns'&&nowSeconds!==undefined&&e.duration.elapsedExpiresAtSeconds!==undefined&&nowSeconds>=e.duration.elapsedExpiresAtSeconds)?[{type:'fire',value}]:[];
 });
}
export function grantOceansBalm(target:Combatant,origin:Combatant,nowSeconds:number,healing:boolean):Combatant{
 const value=2+Math.floor((origin.level-1)/2);
 let effects=target.sourceScopedEffects??[];
 if(healing)effects=refreshScopedEffect(effects,{ownerId:target.id,targetId:target.id,sourceId:IMMUNITY,option:'healing'},{kind:'elapsed',expiresAtSeconds:nowSeconds+600});
 effects=refreshScopedEffect(effects.filter(e=>e.sourceId!==RESISTANCE||e.targetId!==origin.id),{ownerId:target.id,targetId:origin.id,sourceId:RESISTANCE,option:String(value)},{kind:'turns',actorId:origin.id,boundary:'start',remaining:10,elapsedExpiresAtSeconds:nowSeconds+60});
 return {...target,sourceScopedEffects:effects};
}
