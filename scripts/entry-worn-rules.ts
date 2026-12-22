// A worn item's published rules, normalized for the shared passive compiler:
// one name per fact, no hand-operated toggles, and only what the item's own
// text states. Reviewed corrections live in ir-overrides.json.
import type {RuleElement} from '../src/lib/rules/core/contracts';
import {canonicalWornOption,madeForFact,ignoresSneakCover,wornSelectors} from '../src/lib/rules/imports/wornRules';
import {statesChosenResistance,statesDexterityCap,statesResistance,statesRule,statesSpeed,withoutExceptions} from './entry-worn-grammar.mjs';

/** `text` is an exact sentence of the item. Without a `rule` it confirms the
 * published one; with a `rule` the sentence says something the archive's rule
 * gets wrong or leaves out. */
export interface WornCorrection {readonly index:number;readonly text:string;readonly rule?:Readonly<Record<string,unknown>>}
export interface WornSourceRules {readonly rules:readonly unknown[];readonly reviewed:ReadonlySet<number>;readonly unstated:ReadonlySet<number>;
 /** Rules that wait on a toggle, so they say nothing about the item as worn. */
 readonly toggled:ReadonlySet<number>;
 /** Rules whose damage type was fixed when the item was made, one for each type. */
 readonly madeFor:ReadonlyMap<number,readonly unknown[]>;readonly unread:readonly string[]}
type Rule=Record<string,unknown>;
const live=new Set([...wornSelectors,'saving-throw','skill-check']);

/** Foundry's sheet toggles stand in for facts the player reports by hand. The
 * game knows the fact itself, so the toggle alternative is dropped. */
function withoutToggles(raw:unknown,toggles:ReadonlySet<unknown>):unknown{
 if(Array.isArray(raw))return raw.map(x=>withoutToggles(x,toggles));
 if(!raw||typeof raw!=='object')return typeof raw==='string'?canonicalWornOption(raw):raw;
 return Object.fromEntries(Object.entries(raw).map(([op,v])=>[op,withoutToggles(op==='or'&&Array.isArray(v)?v.filter(x=>!toggles.has(x)):v,toggles)]));
}
export function wornSourceRules(published:readonly unknown[],text:string,corrections:readonly WornCorrection[]=[]):WornSourceRules{
 const rules=[...published],reviewed=new Set<number>(),unstated=new Set<number>(),unread:string[]=[];
 for(const c of [...corrections].sort((a,b)=>a.index-b.index)){
  if(!text.includes(c.text)||reviewed.has(c.index)||c.index>rules.length||c.index===rules.length&&!c.rule||c.rule&&JSON.stringify(c.rule)===JSON.stringify(rules[c.index]))throw Error('Stale worn correction: '+c.text);
  if(c.rule)rules[c.index]=c.rule;
  reviewed.add(c.index);
 }
 const madeFor=new Map(published.flatMap((r,i)=>{const forms=madeForRules(r,published);return forms?[[i,forms] as const]:[];}));
 const toggles=new Set((published as Rule[]).filter(r=>r?.key==='RollOption'&&r.toggleable===true).map(r=>r.option));
 return {rules:rules.map((raw,i)=>{
  const rule=raw as Rule,list=[rule?.selector].flat();
  if(madeFor.has(i)){
   if(!statesChosenResistance(text,rule.value,madeFor.get(i)!.map(r=>(r as Rule).type)))unstated.add(i);
   return raw;
  }
  if(rule?.key==='Resistance'){
   if(!reviewed.has(i)&&text&&!statesResistance(text,rule))unstated.add(i);
   return withoutExceptions(rule);
  }
  const own=wornOwnRule(rule);
  if(own&&!reviewed.has(i)&&!(own.type==='BaseSpeed'?statesSpeed(text,own.data):statesDexterityCap(text,own.data.value)))unstated.add(i);
  if(rule?.key!=='FlatModifier'||!list.some(s=>live.has(String(s))))return raw;
  const lore=list.filter(s=>String(s).endsWith('-lore')),kept=list.filter(s=>!lore.includes(s));
  const next:Rule={...rule,selector:list,...(rule.predicate===undefined?{}:{predicate:withoutToggles(rule.predicate,toggles)})};
  if(!reviewed.has(i)&&text&&!statesRule(text,next))unstated.add(i);
  else unread.push(...lore.map(s=>'Rule '+i+' not compiled for '+s));
  return {...next,selector:kept};
 }),reviewed,unstated,unread,madeFor,toggled:new Set(rules.flatMap((r,i)=>[(r as Rule|null)?.predicate].flat().some(p=>toggles.has(p))?[i]:[]))};
}
/** A reviewed mark that is not a number, such as seeing through cover. */
export const isWornMark=(raw:unknown):raw is {selector:string;option:string;predicate:unknown}=>(raw as Rule|undefined)?.key==='RollOption'&&(raw as Rule).option===ignoresSneakCover;
/** Rules no roll collects: a climb or swim Speed that follows the land Speed,
 * and a Dexterity cap. Any predicate or other formula stays uncompiled. */
export function wornOwnRule(raw:unknown):{key:string;type:'BaseSpeed'|'DexterityModifierCap';data:RuleElement['data']}|undefined{
 const {key,selector,value,...rest}=(raw??{}) as Rule;
 if(Object.keys(rest).length)return;
 if(key==='DexterityModifierCap'&&selector===undefined&&Number.isSafeInteger(value)&&(value as number)>=0)return {key:'dexterity-cap',type:key,data:{value:value as number}};
 const share=/^@actor\.system\.movement\.speeds\.land\.value(?:\*(0\.\d+))?$/.exec(String(value));
 if(key==='BaseSpeed'&&(selector==='climb'||selector==='swim')&&share)return {key:selector+'-speed',type:key,data:{selector,landFraction:Number(share[1]??1)}};
}
/** One Resistance for each damage type its item can be made against. */
function madeForRules(raw:unknown,published:readonly unknown[]):readonly unknown[]|undefined{
 const rule=raw as Rule|null,flag=rule?.key==='Resistance'&&rule.predicate===undefined?/^\{item\|flags\.system\.rulesSelections\.(\w+)\}$/.exec(String(rule.type))?.[1]:undefined;
 const choices=flag&&(published as (Rule|null)[]).find(r=>r?.key==='ChoiceSet'&&r.flag===flag&&r.predicate===undefined)?.choices;
 if(!rule||!Array.isArray(choices)||!choices.length||!choices.every(c=>typeof c?.value==='string'&&/^[a-z]+$/.test(c.value)))return;
 return choices.map(c=>({...rule,type:c.value,predicate:[madeForFact+c.value]}));
}
