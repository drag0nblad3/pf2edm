import {wornCatalog,wornRevision,type WornCatalogItem} from '../src/lib/rules/imports/wornCatalog';
import {targetDistanceFact} from '../src/lib/rules/imports/wornRules';
import type {Predicate} from '../src/lib/rules/core/contracts';

// The worn items play reads, described the way the worn suites state their
// expectations. scripts/fuzz-worn-entries.ts compares the same rules with
// their raw source; these suites cover ownership, checkpoints and full rolls.
export type Term=string|{or:Term[]}|{and:Term[]};
const term=(p:Predicate):Term=>'option' in p?p.option:'any' in p?{or:p.any.map(term)}:'all' in p?{and:p.all.map(term)}:'numeric';
const terms=(p:Predicate|undefined):Term[]=>!p?[]:'all' in p?p.all.map(term):[term(p)];
const flat=(t:Term):string[]=>typeof t==='string'?[t]:('or' in t?t.or:t.and).flatMap(flat);
const limit=(p:Predicate|undefined)=>Number(new RegExp('"'+targetDistanceFact+'"\\},"right":\\{"constant":(\\d+)').exec(JSON.stringify(p??{}))?.[1]??0);
export interface StatisticView {index:number;selector:string;value:number;type:'item'|'status'|'circumstance';actions?:string[];auditory?:true;visual?:true;itemTraits?:string[];targetTraitsAny?:string[];
 target?:{traits:string[];states:string[];maxDistanceFt:number};defense?:true;suppressSneakCover?:true}
function statistics(item:WornCatalogItem):StatisticView[]{
 return item.modifiers.map(m=>{
  const all=terms(m.predicate).flatMap(flat),after=(prefix:string)=>all.filter(o=>o.startsWith(prefix)).map(o=>o.slice(prefix.length));
  const actions=after('action:'),traits=after('target:trait:'),states=after('target:condition:'),effect=after('item:trait:'),dc=m.selector==='perception-dc',maxDistanceFt=limit(m.predicate);
  const senses=new Set(['visual','auditory']),sensed=effect.filter(t=>senses.has(t)),made=effect.filter(t=>!senses.has(t));
  return {index:m.index,selector:dc?'perception':m.selector,value:m.value,type:m.type,...(actions.length?{actions}:{}),...(sensed.includes('visual')?{visual:true}:{}),...(sensed.includes('auditory')?{auditory:true}:{}),
   ...(made.length?{itemTraits:made}:{}),...(maxDistanceFt?{target:{traits,states,maxDistanceFt}}:traits.length?{targetTraitsAny:traits}:{}),...(dc?{defense:true}:{}),...(dc&&item.seesThroughCover?{suppressSneakCover:true}:{})} as StatisticView;
 });
}
function saves(item:WornCatalogItem){
 return [...new Set(item.saveModifiers.map(m=>m.index))].map(index=>{
  const rows=item.saveModifiers.filter(m=>m.index===index),selectors=rows.map(m=>m.selector),every=['fortitude','reflex','will'].every(s=>selectors.includes(s));
  return {index,selectors:every?['saving-throw']:selectors,type:rows[0].type,value:rows[0].value,predicate:terms(rows[0].predicate)};
 });
}
export const wornStatistics={revision:wornRevision,records:wornCatalog.filter(i=>i.modifiers.length).map(i=>({...i,modifiers:statistics(i)}))};
export const wornSaves={revision:wornRevision,records:wornCatalog.filter(i=>i.saveModifiers.length).map(i=>({...i,saveModifiers:saves(i)}))};
