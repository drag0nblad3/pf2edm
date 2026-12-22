import dni from '../../../data/compendium/content-dni.json';
import type {CompiledEntry,Predicate,RuleContext} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import {itemEntries} from './compiledEntries';
import {givesWornBonus,ignoresSneakCover,wornArmorSelectors,wornCheckSelectors,wornDexterityCap,wornResistances,wornRules,wornSaveSelectors,wornSpeeds,wornSpeedSelectors,type WornResistance,type WornRule,type WornSpeed} from './wornRules';

/** Archive revision the compiled items come from; stamped on saved projections. */
export const wornRevision=dni.archiveRevision;
export type WornCatalogItem={readonly id:string;readonly name:string;readonly usage:string;readonly invested:boolean;readonly publication:string;
 readonly modifiers:readonly WornRule[];readonly saveModifiers:readonly WornRule[];
 readonly armorModifiers:readonly WornRule[];readonly dexterityCap?:number;
 readonly speedModifiers:readonly WornRule[];readonly speeds:readonly WornSpeed[];
 /** When cover does not help creatures Sneak past the wearer. */
 readonly seesThroughCover?:Predicate;
 /** Published rules of the item that no live owner applies. */
 readonly unhandled:number};
function catalogItem(entry:CompiledEntry):WornCatalogItem{
 const cap=wornDexterityCap(entry),sight=entry.rules.find(r=>r.type==='RollOption'&&r.data.option===ignoresSneakCover);
 return {id:entry.sourceId,name:entry.rules[0].source.name,...entry.worn!,modifiers:wornRules(entry,wornCheckSelectors),saveModifiers:wornRules(entry,wornSaveSelectors),
  armorModifiers:wornRules(entry,wornArmorSelectors),...(cap===undefined?{}:{dexterityCap:cap}),speedModifiers:wornRules(entry,wornSpeedSelectors),speeds:wornSpeeds(entry),
  ...(sight?{seesThroughCover:sight.predicate??{all:[]}}:{}),unhandled:entry.unresolvedClauses.filter(c=>c.startsWith('Rule ')).length};
}
/** Every worn item whose constant bonuses play, by source ID. */
export const wornCatalog:readonly WornCatalogItem[]=itemEntries.filter(givesWornBonus).map(catalogItem).sort((a,b)=>a.id<b.id?-1:1);
export const wornItem:(id:string)=>WornCatalogItem|undefined=(byId=>id=>byId.get(id))(new Map(wornCatalog.map(i=>[i.id,i])));
/** Saves and AC share one record of worn sources in an encounter; checks and
 * Speeds share the other. */
export const guardsWearer=(item:WornCatalogItem|undefined):boolean=>!!item&&item.saveModifiers.length+item.armorModifiers.length>0;
export const aidsWearer=(item:WornCatalogItem|undefined):boolean=>!!item&&item.modifiers.length+item.speedModifiers.length+item.speeds.length>0;
export interface WornDefense {readonly id:string;readonly name:string;readonly invested:boolean;readonly resistances:readonly WornResistance[]}
const defenses=new Map<string,WornDefense>(itemEntries.flatMap(e=>{
 const resistances=wornResistances(e);
 return resistances.length?[[e.sourceId,{id:e.sourceId,name:e.rules[0].source.name,invested:e.worn!.invested,resistances}] as const]:[];
}));
/** The constant resistances a worn item grants, from its compiled entry. */
export const wornDefense=(id:string):WornDefense|undefined=>defenses.get(id);

const source={id:'worn',kind:'item',name:'Worn item'} as const;
/** Missing facts are absent options: compiled worn rules never negate one. */
export const wornMatches=(predicate:Predicate|undefined,options:readonly string[],facts:RuleContext['facts'])=>
 !predicate||matchesPredicate(predicate,{actorId:'wearer',targetIds:[],actionId:'worn',source,traits:{},options,facts});

/** Player-facing summary: "+1 item perception (conditional)". */
export function describeWornItem(item:WornCatalogItem):string[]{
 const rows=new Map<string,string[]>();
 for(const m of [...item.modifiers,...item.saveModifiers,...item.armorModifiers,...item.speedModifiers]){
  const key=[m.index,(m.value<0?'−'+-m.value:'+'+m.value)+' '+m.type,m.predicate?' (conditional)':''].join('|');
  rows.set(key,[...rows.get(key)??[],m.selector==='ac'?'AC':m.selector==='all-speeds'?'Speeds':m.selector.replace(/-dc$/,' DC').replace(/-speed$/,' Speed')]);
 }
 const granted=item.speeds.map(s=>s.mode+' Speed equal to '+(s.landFraction===1?'':s.landFraction===.5?'half ':s.landFraction+' × ')+'land Speed');
 if(item.dexterityCap!==undefined)granted.push('Dexterity cap +'+item.dexterityCap);
 return [...[...rows].map(([key,names])=>{
  const [,bonus,note]=key.split('|'),saves=['fortitude','reflex','will'].every(s=>names.includes(s));
  return bonus+' '+(saves?[...names.filter(n=>!['fortitude','reflex','will'].includes(n)),'saving throws']:names).join('/')+note;
 }),...granted];
}
