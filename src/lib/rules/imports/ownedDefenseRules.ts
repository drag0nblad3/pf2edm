import {ownedStandingRules,type OwnedCheck,type OwnedCheckOwner} from './ownedCheckRules';

const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','physical','all-damage']);
/** Weaknesses may also name the material of the attack. */
const weaknessTypes=new Set([...damageTypes,'cold-iron','silver','adamantine']);
const listed=(v:unknown):string[]=>(Array.isArray(v)?v:[v]).filter((x):x is string=>typeof x==='string');
const body:OwnedCheck={kind:'skill',statistic:'athletics',body:true};
export interface OwnedDefenses {
 resistances:{type:string;value:number}[];
 weaknesses:{type:string;value:number}[];
 immunities:string[];
 materialResistances:{type:string;value:number;exceptMaterials:readonly string[]}[];
}
/** Permanent defenses that a character's feats and features, or a creature's
 * passive abilities, publish.
 * Each joins the same strongest-of-a-kind choice as every other defense, so a
 * source that also has a native rule counts once. A type, exception or value
 * this reader does not know is left out. */
export function ownedRuleDefenses(owner:OwnedCheckOwner):OwnedDefenses{
 const out:OwnedDefenses={resistances:[],weaknesses:[],immunities:[],materialResistances:[]};
 if(owner.side!=='pc'&&owner.side!=='enemy')return out;
 for(const key of ['Resistance','Weakness'] as const)for(const {rule,number} of ownedStandingRules(owner,key,body)){
  const types=listed(rule.type),known=key==='Weakness'?weaknessTypes:damageTypes,value=number(rule.value);
  if(!types.length||!types.every(t=>known.has(t))||!value||value<0||rule.definition!==undefined||rule.override!==undefined||rule.applyOnce!==undefined||rule.doubleVs!==undefined)continue;
  if(rule.exceptions===undefined){
   (key==='Resistance'?out.resistances:out.weaknesses).push(...types.map(type=>({type,value})));
  }else if(key==='Resistance'&&Array.isArray(rule.exceptions)&&rule.exceptions.length&&rule.exceptions.every(m=>['adamantine','cold-iron','silver'].includes(m as string))){
   out.materialResistances.push(...types.map(type=>({type,value,exceptMaterials:rule.exceptions as string[]})));
  }
 }
 for(const {rule} of ownedStandingRules(owner,'Immunity',body)){
  const types=listed(rule.type);
  if(rule.exceptions===undefined&&rule.definition===undefined&&types.length&&types.every(t=>damageTypes.has(t)||['paralyzed','sleep'].includes(t)))out.immunities.push(...types);
 }
 return out;
}
/** Resistances whose definition names the attacker, one damage type at a time. */
export function ownedOriginResistances(owner:OwnedCheckOwner,originTraits:readonly string[],types:readonly string[]):{type:string;value:number}[]{
 if(owner.side!=='pc')return [];
 return [...new Set(types.map(t=>t.trim().toLowerCase()))].flatMap(damageType=>
  ownedStandingRules(owner,'Resistance',{...body,originTraits,damageType}).flatMap(({rule,number,states})=>{
   const value=rule.type==='custom'&&rule.exceptions===undefined&&states(rule.definition)===true?number(rule.value):undefined;
   return value&&value>0?[{type:damageType,value}]:[];
  }));
}
