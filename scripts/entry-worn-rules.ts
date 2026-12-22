// A worn item's published rules, normalized for the shared passive compiler:
// one name per fact, no hand-operated toggles, and only what the item's own
// text states. Reviewed corrections live in ir-overrides.json.
import {canonicalWornOption,ignoresSneakCover,wornCheckSelectors,wornSaveSelectors} from '../src/lib/rules/imports/wornRules';
import {statesResistance,statesRule,withoutExceptions} from './entry-worn-grammar.mjs';

/** `text` is an exact sentence of the item. Without a `rule` it confirms the
 * published one; with a `rule` the sentence says something the archive's rule
 * gets wrong or leaves out. */
export interface WornCorrection {readonly index:number;readonly text:string;readonly rule?:Readonly<Record<string,unknown>>}
export interface WornSourceRules {readonly rules:readonly unknown[];readonly reviewed:ReadonlySet<number>;readonly unstated:ReadonlySet<number>;
 /** Rules that wait on a toggle, so they say nothing about the item as worn. */
 readonly toggled:ReadonlySet<number>;readonly unread:readonly string[]}
type Rule=Record<string,unknown>;
const live=new Set([...wornCheckSelectors,...wornSaveSelectors,'saving-throw','skill-check']);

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
 const toggles=new Set((published as Rule[]).filter(r=>r?.key==='RollOption'&&r.toggleable===true).map(r=>r.option));
 return {rules:rules.map((raw,i)=>{
  const rule=raw as Rule,list=[rule?.selector].flat();
  if(rule?.key==='Resistance'){
   if(!reviewed.has(i)&&text&&!statesResistance(text,rule))unstated.add(i);
   return withoutExceptions(rule);
  }
  if(rule?.key!=='FlatModifier'||!list.some(s=>live.has(String(s))))return raw;
  const lore=list.filter(s=>String(s).endsWith('-lore')),kept=list.filter(s=>!lore.includes(s));
  const next:Rule={...rule,selector:list,...(rule.predicate===undefined?{}:{predicate:withoutToggles(rule.predicate,toggles)})};
  if(!reviewed.has(i)&&text&&!statesRule(text,next))unstated.add(i);
  else unread.push(...lore.map(s=>'Rule '+i+' not compiled for '+s));
  return {...next,selector:kept};
 }),reviewed,unstated,unread,toggled:new Set(rules.flatMap((r,i)=>[(r as Rule|null)?.predicate].flat().some(p=>toggles.has(p))?[i]:[]))};
}
/** A reviewed mark that is not a number, such as seeing through cover. */
export const isWornMark=(raw:unknown):raw is {selector:string;option:string;predicate:unknown}=>(raw as Rule|undefined)?.key==='RollOption'&&(raw as Rule).option===ignoresSneakCover;
