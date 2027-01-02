import {shiftSpellEnergy} from '../spellcasting/spellEnergy';
import type {SpellEntry,SpellCastVariant} from '../../../types/pf2e';
import {effectiveSpellRank} from './spellChecks';
import {validateSpellSaveOutcomes} from './spellSaveOutcomes';
import {validateSpellImmunity} from './spellImmunity';
import {validateSpellTargetCount} from './spellTargetSelection';
import {liveCompiledEffectIssue} from './liveCompiledEffects';

const costs=[1,2,3] as const;
type Cost=typeof costs[number];
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:readonly string[])=>Object.keys(v).every(k=>allowed.includes(k));
const targets=['singleEnemy','singleAlly','self','aoeBurst','aoeCone','aoeLine','multiEnemy','emanation','utility'];
const nonnegative=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const formula=(v:unknown):v is string=>typeof v==='string'&&/^(?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4})(?:[+-](?:\d{1,3}d(?:4|6|8|10|12|20)|\d{1,4}))*$/i.test(v.replace(/\s/g,''));
const damageTypes=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
const damageType=(v:unknown)=>typeof v==='string'&&damageTypes.includes(v);
function validVariant(v:unknown):v is SpellCastVariant{
 if(!object(v)||!keys(v,['actions','traits','targetType','targetCount','rangeFt','areaRadiusFt','areaSquare','saveType','isSpellAttack','damageFormula','damageType','damageComponents','healFormula','persistentDamage','saveOutcomes','saveModifiers','saveImmunity','conditionApplied','compiledEffect']))return false;
 if(v.traits!==undefined&&(!Array.isArray(v.traits)||v.traits.length>32||!v.traits.every(t=>typeof t==='string'&&/^[a-z][a-z0-9-]*$/.test(t))||new Set(v.traits).size!==v.traits.length))return false;
 if(!costs.includes(v.actions as Cost)||typeof v.targetType!=='string'||!targets.includes(v.targetType)||!nonnegative(v.rangeFt))return false;
 const area=['aoeBurst','aoeCone','aoeLine','emanation'].includes(v.targetType);
 if(v.areaRadiusFt!==undefined&&(!area||!nonnegative(v.areaRadiusFt)||v.areaRadiusFt===0))return false;
 if(v.areaSquare!==undefined&&(v.areaSquare!==true||v.targetType!=='aoeBurst'))return false;
 if(v.targetType==='aoeBurst'&&v.areaRadiusFt===undefined)return false;
 if(v.saveType!==undefined&&!['fortitude','reflex','will'].includes(String(v.saveType)))return false;
 if(v.isSpellAttack!==undefined&&typeof v.isSpellAttack!=='boolean')return false;
 if(v.isSpellAttack&&(v.saveType!==undefined||area||!['singleEnemy','multiEnemy'].includes(v.targetType)))return false;
 if(v.damageFormula!==undefined&&(!formula(v.damageFormula)||!damageType(v.damageType)))return false;
 if(v.damageType!==undefined&&!damageType(v.damageType))return false;
 if(v.healFormula!==undefined&&(!formula(v.healFormula)||!['self','singleAlly'].includes(v.targetType)||v.saveType!==undefined||v.isSpellAttack||v.damageFormula!==undefined||v.damageComponents!==undefined))return false;
 if(v.damageComponents!==undefined&&(!Array.isArray(v.damageComponents)||!v.damageComponents.length||
   !v.damageComponents.every(c=>object(c)&&keys(c,['formula','type','category'])&&formula(c.formula)&&damageType(c.type)&&
     (c.category===undefined||c.category==='normal'||c.category==='precision'))))return false;
 if(v.persistentDamage!==undefined&&(!object(v.persistentDamage)||!keys(v.persistentDamage,['formula','type'])||
   !formula(v.persistentDamage.formula)||!damageType(v.persistentDamage.type)))return false;
 // Legacy single-condition fields would reintroduce ambiguous name-driven
 // semantics. New offensive variants must use explicit save outcomes.
 if(v.conditionApplied!==undefined)return false;
 // Shards that home in on everyone in a burst ask for no save.
 const automatic=v.targetType==='aoeBurst'&&v.damageFormula!==undefined&&v.persistentDamage===undefined&&v.saveOutcomes===undefined;
 if((v.damageFormula!==undefined||v.damageComponents!==undefined||v.persistentDamage!==undefined)&&!v.saveType&&!v.isSpellAttack&&!automatic)return false;
 if(v.saveType!==undefined&&!['singleEnemy','multiEnemy','aoeBurst','aoeCone','aoeLine','emanation'].includes(v.targetType))return false;
 if(v.saveType!==undefined&&v.saveOutcomes===undefined)return false;
 if(v.compiledEffect!==undefined){
  if(!['self','singleAlly','emanation'].includes(v.targetType)||(v.targetType==='self')!==(v.rangeFt===0)||v.targetCount!==undefined&&v.targetType!=='singleAlly'||
    ['saveType','isSpellAttack','damageFormula','damageComponents','damageType','healFormula','persistentDamage','saveOutcomes','saveModifiers','saveImmunity','conditionApplied','areaRadiusFt'].some(k=>Object.hasOwn(v,k)))return false;
  try{return !liveCompiledEffectIssue(v.compiledEffect as SpellCastVariant['compiledEffect']&{});}catch{return false;}
 }
 // A cast that only changes the ground (Earthworks) has an area and nothing more; the engine's program is what plays it.
 return !!(v.saveType||v.isSpellAttack||v.healFormula||v.targetType==='aoeBurst');
}
/** Replace all variant-owned mechanics, including absent fields. Retain
 * spell identity, provenance, traits, resource flags and rank. */
function materialize(base:SpellEntry,v:SpellCastVariant):SpellEntry{
 const {castVariants,actions,targetType,targetCount,rangeFt,areaRadiusFt,areaSquare,saveType,isSpellAttack,damageFormula,damageType,damageComponents,
 healFormula,persistentDamage,saveOutcomes,saveModifiers,saveImmunity,conditionApplied,compiledEffect,...identity}=base;
 const resolved={...identity,...v};
 // Heal Companion's concentrate trait applies only to the two-action form.
 if(v.traits===undefined&&base.isFocus&&base.name.toLowerCase()==='heal companion'){
   const traits=(resolved.traits??[]).filter(t=>t.toLowerCase()!=='concentrate');
   return {...resolved,traits:[...new Set([...traits,'manipulate',...(v.actions===2?['concentrate']:[])])]};
 }
 return resolved;
}
export function validateCastVariants(spell:SpellEntry,casterLevel:number):string|undefined{
 if(spell.shiftedFrom)return validateCastVariants(spell.shiftedFrom,casterLevel);
 const table:unknown=spell.castVariants;
 if(table===undefined)return;
 if(spell.actions!=='variable'||spell.lightEffect||spell.summonSubtype)return 'Unsupported cast variant source';
 if(!object(table)||!keys(table,['rank','variants'])||!nonnegative(table.rank)||table.rank<1||table.rank>10||
   table.rank!==effectiveSpellRank(spell,casterLevel)||!Array.isArray(table.variants)||!table.variants.length||
   !table.variants.every(validVariant)||new Set(table.variants.map(v=>v.actions)).size!==table.variants.length)return 'Invalid or stale cast variant table';
 const invariant=(traits:readonly string[])=>[...new Set(traits.filter(t=>t!=='concentrate'&&t!=='manipulate'))].sort().join('|');
 for(const v of table.variants){
   if(v.traits!==undefined&&(spell.traits===undefined||invariant(v.traits)!==invariant(spell.traits)))return 'Cast mode changes non-casting traits';
   const resolved=materialize(spell,v);
   const issue=validateSpellSaveOutcomes(resolved,casterLevel)??validateSpellImmunity(resolved)??validateSpellTargetCount(resolved);
   if(issue)return issue;
 }
}
/** Undefined table retains legacy fixed/variable policy; explicit invalid
 * tables never fall back to it. No automatic conversion of manual content. */
export function availableCastCosts(spell:SpellEntry,casterLevel:number):readonly Cost[]{
 if(spell.castVariants!==undefined){
   if(validateCastVariants(spell,casterLevel))return [];
   return spell.castVariants.variants.map(v=>v.actions).sort((a,b)=>a-b);
 }
 if(typeof spell.actions==='number')return costs.filter(c=>c===spell.actions);
 if(spell.actions==='variable')return spell.name.toLowerCase()==='heal animal'?[1,2]:costs;
 return [];
}
export function resolveCastVariant(spell:SpellEntry,cost:Cost,casterLevel:number):{ok:true;spell:SpellEntry}|{ok:false;reason:string}{
 // A shifted spell reads its actions from the published one, then takes its energy.
 if(spell.shiftedFrom&&spell.energyShift){
  const read=resolveCastVariant(spell.shiftedFrom,cost,casterLevel);
  return read.ok?{ok:true,spell:shiftSpellEnergy(read.spell,spell.energyShift)}:read;
 }
 const issue=validateCastVariants(spell,casterLevel);
 if(issue)return {ok:false,reason:issue};
 if(!availableCastCosts(spell,casterLevel).includes(cost))return {ok:false,reason:'Unsupported action cost'};
 if(!spell.castVariants)return {ok:true,spell};
 const variant=spell.castVariants.variants.find(v=>v.actions===cost)!;
 return {ok:true,spell:materialize(spell,variant)};
}
