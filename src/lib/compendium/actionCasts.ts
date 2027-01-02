import type {Program,ActionCast} from '../../data/compendium/primitive-spell-actions.json';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import {isRecord} from '../rules/core/predicates';

/** The program of a spell at the actions its caster spends on it. A spell with
 * one casting time has one program, whatever is asked. */
export function atCost(row:Program|undefined,cost:unknown):Program|undefined{
 if(!row?.actionCasts)return row;
 const cast=row.actionCasts.find(c=>String(c.cost)===String(cost));
 if(!cast)return row;
 const {sourceId,sourceFingerprint,name,publication,baseRank,cantrip,focus,traditions,manualFollowups}=row;
 return {sourceId,sourceFingerprint,name,publication,baseRank,cantrip,focus,traditions,...(manualFollowups?{manualFollowups}:{}),...cast};
}
/** The damage a program states: one shared roll, packets, or one basic packet. */
export function damageOf(steps:unknown):{f:string;t:string}[]{
 const found:{f:string;t:string}[]=[];
 const typed=(input:Record<string,unknown>)=>Array.isArray(input.types)?input.types.map(String):[String(input.type)];
 let amounts:string[]|undefined;
 const visit=(step:unknown):void=>{
  if(found.length||!isRecord(step)||!isRecord(step.input))return;
  const {input}=step;
  if(step.primitive==='check.roll'&&input.kind==='amount')amounts=Array.isArray(input.formulas)?input.formulas.map(String):[String(input.formula)];
  if(step.primitive==='damage.combat-application'){
   if(amounts)found.push(...typed(input).map((t,i)=>({f:amounts![i],t})));
   else if(Array.isArray(input.packets))found.push(...input.packets.map(p=>({f:String(p.formula),t:String(p.type)})));
   else found.push({f:String(input.formula),t:String(input.type)});
  }
  if(isRecord(input.branches))Object.values(input.branches).flat().forEach(visit);
  if(Array.isArray(input.then))input.then.forEach(visit);
 };
 if(Array.isArray(steps))steps.forEach(visit);
 return found;
}
/** The published spell as it reads for one count of actions, at one rank. */
export function spellAtCost(hit:CompendiumSpell,cast:ActionCast,rank:number):CompendiumSpell{
 const {hi:_h,dm:_d,ar:_a,rng:_r,tg:_t,...whole}=hit,{sv:_s,b:_b,...unsaved}=whole,spell:Omit<CompendiumSpell,'hi'|'dm'|'ar'|'rng'|'tg'>=cast.areaAutomatic?unsaved:whole,steps=cast.profiles[String(rank)],damage=damageOf(steps);
 const attack=Array.isArray(steps)&&steps.some(s=>isRecord(s)&&isRecord(s.input)&&s.input.kind==='attack');
 return {...spell,...(attack?{atk:1}:{}),a:String(cast.cost),t:cast.traits,...(cast.area?{ar:{t:'areaSquare' in cast&&cast.areaSquare?'cube':cast.area.type,v:cast.area.value}}:{}),...(!cast.area||cast.area.type==='burst'?{rng:cast.rangeFt+' feet'}:{}),...(cast.targetText?{tg:cast.targetText}:{}),...(damage.length?{dm:damage}:{})};
}
