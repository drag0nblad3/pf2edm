import type {ConditionInstance,CharacterSheet} from '../../../types/pf2e';
import {effectiveMaxHp,finishRest,healHp,clearWounded,type Vitality} from '../effects/vitality';

type Patient=Pick<CharacterSheet,'maxHp'|'level'>;
export function sessionVitality(pc:Patient,hp:number,conditions:readonly ConditionInstance[]):Vitality{
 const value=(name:ConditionInstance['name'])=>Math.max(0,...conditions.filter(c=>c.name===name).map(c=>c.value??1));
 const drained=value('Drained'),maxHp=effectiveMaxHp(pc.maxHp,drained,pc.level);
 return {hp:Math.min(maxHp,Math.max(0,hp)),maxHp,temporaryHp:0,dying:value('Dying'),wounded:value('Wounded'),doomed:value('Doomed'),drained,dead:false};
}
export function restClearsWounded(pc:Patient,hp:number,conditions:readonly ConditionInstance[],minutes:number):boolean{
 const before=sessionVitality(pc,hp,conditions);
 return before.wounded>0&&clearWounded(before,{kind:'rest',minutes}).wounded===0;
}
/** Carry remaining condition applications, not fresh anonymous replacements. */
export function settleNightlyVitality(pc:Patient,hp:number,conditions:readonly ConditionInstance[],healing:number,reduction=1){
 const before=sessionVitality(pc,hp,conditions);
 const rested=finishRest(before,pc.level,4,reduction);
 const after=clearWounded(healHp(rested,healing),{kind:'rest',minutes:480});
 const next=conditions.flatMap(c=>{
  if(c.name==='Fatigued'||c.name==='Wounded'&&after.wounded===0)return [];
  if(c.name==='Doomed'||c.name==='Drained'){const value=Math.max(0,(c.value??1)-reduction);return value?[{...c,value}]:[];}
  return [c];
 });
 return {hp:after.hp,maxHp:after.maxHp,conditions:next};
}
export function settleTreatmentVitality(pc:Patient,hp:number,conditions:readonly ConditionInstance[],healing:number,surgeryDamage:number,success:boolean){
 const before=sessionVitality(pc,hp,conditions);
 const injured={...before,hp:Math.max(0,before.hp-surgeryDamage)};
 const after=healing>=0?healHp(injured,healing):{...injured,hp:Math.max(0,injured.hp+healing)};
 const cleared=success?clearWounded(after,{kind:'treat-wounds',hpRestored:Math.max(0,after.hp-injured.hp)}):after;
 return {hp:cleared.hp,conditions:conditions.filter(c=>c.name!=='Wounded'||cleared.wounded>0)};
}
