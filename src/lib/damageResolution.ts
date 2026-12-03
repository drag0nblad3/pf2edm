import {effectImmunity} from './effectImmunity.mjs';
import type { Combatant } from '../types/pf2e';

export interface DamagePart { type:string; amount:number; precision?:number }
interface Defense { type:string; value?:number; exceptions?:unknown[]; doubleVs?:unknown[] }
type DefenseTarget = Pick<Combatant,'weaknesses'|'resistances'|'immunities'|'rawRules'|'hasPrecisionImmunity'|'ignoreImportedResistances'|'traits'>;
const physical = new Set(['slashing','piercing','bludgeoning']);
const types = new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','untyped','positive','negative','good','evil','lawful','chaotic']);
const norm=(x:string)=>x.toLowerCase().trim().replace(/\s+/g,'-');
// These exceptions are recognized attack tags, not opaque Foundry predicates.
const knownSourceTags=new Set(['silver','cold-iron','adamantine','orichalcum','ghost-touch','holy','unholy','area-damage','splash-damage']);
const broad=(t:string)=>['all','all-damage','physical','energy'].includes(t);
const matches=(t:string,k:string)=>t===k||t==='all'||t==='all-damage'||(t==='physical'&&physical.has(k))||(t==='energy'&&['acid','cold','electricity','fire','force','sonic','vitality','void','positive','negative'].includes(k));

function defenseList(target:DefenseTarget, kind:'weaknesses'|'resistances'|'immunities'): Defense[] {
 if(kind==='resistances'&&target.ignoreImportedResistances)return [];
 const projection=(target[kind]??[]).map(x=>typeof x==='string'?{type:x}:x);
 const a=target.rawRules?.system.attributes as Record<string,unknown>|undefined;
 const raw=Array.isArray(a?.[kind])?a[kind] as Defense[]:[];
 // Explicit encounter adjustments remain authoritative for projected entries.
 const map=new Map<string,Defense>(projection.map(d=>[norm(d.type),d]));
 for(const d of raw){
  if(!d||typeof d.type!=='string')continue;
  const k=norm(d.type);
  if(broad(k)||k==='critical-hits'||d.exceptions?.length||d.doubleVs?.length) {
   if(!map.has(k))map.set(k,d);
  }
 }
 return [...map.values()];
}
export function strikeDamageTraits(weapon:Pick<import('../types/pf2e').WeaponAttack,'traits'|'propertyRunes'>):string[]{
 const tags=new Set([...weapon.traits.map(norm),'targeted-damage']);
 if(weapon.propertyRunes.length)tags.add('magical');
 if(weapon.propertyRunes.some(r=>/^(?:greater-)?ghost-touch$/.test(norm(r.name))))tags.add('ghost-touch');
 return [...tags];
}
export function spellDamageTraits(traits:string[]|undefined,area:boolean):string[]{
 return [...new Set([...(traits??[]),'magical',...(area?['area-damage']:['targeted-damage'])])];
}
export function immuneToCriticalDamage(target:DefenseTarget):boolean {
 return defenseList(target,'immunities').some(d=>norm(d.type)==='critical-hits'&&!d.exceptions?.length);
}

// Evaluate only predicates whose semantics and context are known. Unknown exceptions are
// reported, not assumed false. A GM can adjudicate these using the retained source record.
function predicate(p:unknown, type:string, tags:Set<string>):boolean|undefined {
 if(typeof p!=='string')return undefined;
 const k=norm(p);
 if(types.has(k)||broad(k))return matches(k,type);
 if(k.startsWith('damage:type:'))return matches(k.slice(12),type);
 if(tags.has(k))return true;
 if(k==='non-magical'&&tags.has('magical'))return false;
 if(k==='magical'&&tags.has('non-magical'))return false;
 if(knownSourceTags.has(k))return false;
 return undefined;
}
export function resolveDamage(target:DefenseTarget, parts:DamagePart[], traits:string[]=[]){
 const tags=new Set(traits.map(norm)), amounts=new Map<string,number>(), precisionAmounts=new Map<string,number>();
 const immunities:string[]=[], weaknesses:{type:string;value:number}[]=[], resistances:{type:string;value:number}[]=[], manual:string[]=[];
 const defs={immunities:defenseList(target,'immunities'),weaknesses:defenseList(target,'weaknesses'),resistances:defenseList(target,'resistances')};
 const precisionImmune=target.hasPrecisionImmunity||defs.immunities.some(d=>norm(d.type)==='precision'&&!d.exceptions?.length);
 for(const p of parts){
  const k=norm(p.type),precision=Math.max(0,Math.min(p.amount,p.precision??0));
  const amount=Math.max(0,p.amount-(precisionImmune?precision:0));
  if(precisionImmune&&precision>0&&!immunities.includes('precision'))immunities.push('precision');
  if(amount>0){
   amounts.set(k,(amounts.get(k)??0)+amount);
   if(!precisionImmune&&precision>0)precisionAmounts.set(k,(precisionAmounts.get(k)??0)+precision);
  }
 }
 function applicable(d:Defense,k:string):boolean{
  const t=norm(d.type);
  if(!matches(t,k))return false;
  const ex=(d.exceptions??[]).map(p=>predicate(p,k,tags));
  if(ex.includes(true))return false;
  if(ex.includes(undefined)){manual.push(d.type+' (exception)');return false;}
  return true;
 }
 for(const [k] of amounts){
  // Mental damage is itself a mental effect; do not suppress other parts of a mixed effect.
  const inherited=k==='mental'?effectImmunity(target,['mental'],tags.has('area-damage')?true:tags.has('targeted-damage')?false:undefined):undefined;
  if(inherited){amounts.delete(k);precisionAmounts.delete(k);if(!immunities.includes(inherited))immunities.push(inherited);continue;}
  const hit=defs.immunities.find(d=>applicable(d,k));
  if(hit){amounts.delete(k);precisionAmounts.delete(k);if(!immunities.includes(hit.type))immunities.push(hit.type);}
 }
 // Player Core Spring 2026 errata: each weakness once per effect; independent
 // damage-type/material weaknesses stack. Apply known material/trait weakness to the first applicable part.
 for(const d of defs.weaknesses){
  if(!Number.isFinite(d.value)||d.value!<=0)continue;
  const t=norm(d.type);
  const k=[...amounts.keys()].find(k=>applicable(d,k))??(tags.has(t)&&!d.exceptions?.length?[...amounts.keys()][0]:undefined);
  if(k!==undefined){amounts.set(k,amounts.get(k)!+d.value!);weaknesses.push({type:d.type,value:d.value!});}
 }
 // Choose the maximum total reduction with each resistance and each damage type
 // used at most once. Precision resistance is capped by the precision subtotal
 // within its parent damage type, not the whole Strike.
 const keys=[...amounts.keys()];
 const candidates=defs.resistances.filter(d=>Number.isFinite(d.value)&&d.value!>0);
 const options=candidates.map(d=>keys.flatMap((k,i)=>{
  const precision=norm(d.type)==='precision';
  const eligible=precision?(precisionAmounts.get(k)??0):amounts.get(k)!;
  if(eligible<=0||(!precision&&!applicable(d,k)))return [];
  if(precision&&d.exceptions?.length){manual.push(d.type+' (exception)');return [];}
  const doubles=(d.doubleVs??[]).map(p=>predicate(p,k,tags));
  if(doubles.includes(undefined))manual.push(d.type+' (double resistance)');
  const value=d.value!*(doubles.includes(true)?2:1);
  return [{i,value,cut:Math.min(value,eligible)}];
 }));
 type Choice={d:Defense;i:number;value:number;cut:number};
 const memo=new Map<string,{total:number;choices:Choice[]}>();
 function best(index:number,used:number):{total:number;choices:Choice[]} {
  if(index===candidates.length)return {total:0,choices:[]};
  const key=index+':'+used;const prior=memo.get(key);if(prior)return prior;
  let result=best(index+1,used);
  for(const op of options[index]){
   const bit=2**op.i;if(used&bit)continue;
   const tail=best(index+1,used|bit);
   if(op.cut+tail.total>result.total)result={total:op.cut+tail.total,choices:[{d:candidates[index],...op},...tail.choices]};
  }
  memo.set(key,result);return result;
 }
 for(const c of best(0,0).choices){const k=keys[c.i];amounts.set(k,amounts.get(k)!-c.cut);resistances.push({type:c.d.type,value:c.value});}
 return {total:[...amounts.values()].reduce((a,b)=>a+b,0),immunities,weaknesses,resistances,manual:[...new Set(manual)]};
}

// Only accept explicit arithmetic supported by the dice engine, never parseInt a complex formula.
export function rollImportedDamage(formula:string,die:(sides:number)=>number):number|null{
 const text=formula.replace(/\s+/g,'').toLowerCase();
 if(!/^(?:[+-]?(?:\d+d\d+|\d+))(?:(?:[+-])(?:\d+d\d+|\d+))*$/.test(text))return null;
 let total=0;
 for(const term of text.match(/[+-]?[^+-]+/g)??[]){
  const m=/^([+-]?)(\d+)d(\d+)$/.exec(term);
  if(!m){total+=Number(term);continue;}
  const n=Number(m[2]),s=Number(m[3]);if(n>100||s<2||s>1000)return null;
  for(let i=0;i<n;i++)total+=(m[1]==='-'?-1:1)*die(s);
 }
 return Math.max(0,total);
}
