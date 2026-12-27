import dni from '../../../data/compendium/content-dni.json';
import type {CompiledEntry,Predicate,RuleContext} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import {itemEntries} from './compiledEntries';
import {wieldedUsage} from '../effects/weaponDamage';
import {spellheartUsage} from './spellheartRules';
import {givesWornBonus,ignoresSneakCover,isLoreSelector,resonantFact,wornBombAim,wornArmorSelectors,wornCheckSelectors,wornDexterityCap,wornResistances,wornRules,wornSaveSelectors,wornSpeeds,wornSpeedSelectors,wornStrikes,healSpellBonus,persistentRecovery,type WornStrike,type WornResistance,type WornBombAim,type WornRule,type WornSpeed} from './wornRules';

/** Archive revision the compiled items come from; stamped on saved projections. */
export const wornRevision=dni.archiveRevision;
export type WornCatalogItem={readonly id:string;readonly name:string;readonly usage:string;readonly invested:boolean;readonly publication:string;
 readonly modifiers:readonly WornRule[];readonly saveModifiers:readonly WornRule[];
 readonly armorModifiers:readonly WornRule[];readonly dexterityCap?:number;
 readonly speedModifiers:readonly WornRule[];readonly speeds:readonly WornSpeed[];
 /** Bonuses to a named Lore; the selector ends in "-lore". */
 readonly loreModifiers:readonly WornRule[];readonly bombs?:WornBombAim;
 /** When cover does not help creatures Sneak past the wearer. */
 readonly seesThroughCover?:Predicate;
 /** Published rules of the item that no live owner applies. */
 readonly unhandled:number};
const resonant=(rule:WornRule)=>!!rule.predicate&&'all' in rule.predicate&&rule.predicate.all.some(p=>'option' in p&&p.option===resonantFact);
const resonanceSuffix=':resonance';
function catalogItem(entry:CompiledEntry):WornCatalogItem{
 const bombs=wornBombAim(entry);
 const cap=wornDexterityCap(entry),sight=entry.rules.find(r=>r.type==='RollOption'&&r.data.option===ignoresSneakCover);
 return {id:entry.sourceId,name:entry.rules[0].source.name,...entry.worn!,modifiers:wornRules(entry,wornCheckSelectors).filter(r=>!resonant(r)),loreModifiers:wornRules(entry,isLoreSelector),...(bombs?{bombs}:{}),saveModifiers:wornRules(entry,wornSaveSelectors),
  armorModifiers:wornRules(entry,wornArmorSelectors),...(cap===undefined?{}:{dexterityCap:cap}),speedModifiers:wornRules(entry,wornSpeedSelectors),speeds:wornSpeeds(entry),
  ...(sight?{seesThroughCover:sight.predicate??{all:[]}}:{}),unhandled:entry.unresolvedClauses.filter(c=>c.startsWith('Rule ')).length};
}
/** A spellheart helps through the armor it is affixed to; nobody wears it. */
const heart=(e:CompiledEntry)=>spellheartUsage(e.worn?.usage);
/** Its bonuses last while its owner wields it, so no worn owner may take them. */
const wielded=(e:CompiledEntry)=>e.worn?.usage===wieldedUsage;
/** Every worn item whose constant bonuses play, by source ID. */
export const wornCatalog:readonly WornCatalogItem[]=itemEntries.filter(e=>givesWornBonus(e)&&!heart(e)&&!wielded(e)).filter(e=>!e.rules.every(r=>wornRules(e,[String(r.data.selector)]).some(m=>m.id===r.id&&resonant(m)))).map(catalogItem).sort((a,b)=>a.id<b.id?-1:1);
/** The same item by its saved ID, or a spellheart on worn armor. */
export const wornItem:(id:string)=>WornCatalogItem|undefined=(byId=>id=>byId.get(id))(new Map([...wornCatalog,...itemEntries.filter(e=>heart(e)&&givesWornBonus(e)).map(catalogItem)].map(i=>[i.id,i])));
/** What an aeon stone adds while it sits in the wearer's wayfinder. A source of
 * its own, never separately worn or invested. */
export const wornResonance:(stoneId:string|undefined)=>WornCatalogItem|undefined=(byId=>id=>id===undefined?undefined:byId.get(id))(new Map(itemEntries.filter(e=>!!e.worn).flatMap((e):[string,WornCatalogItem][]=>{
 const modifiers=wornRules(e,wornCheckSelectors).filter(resonant).map(({predicate:_,...rule},index)=>({...rule,index}));
 return modifiers.length?[[e.sourceId,{id:e.sourceId+resonanceSuffix,name:'Aeon stone resonance',usage:'worn',invested:false,publication:e.worn!.publication,modifiers,saveModifiers:[],armorModifiers:[],speedModifiers:[],speeds:[],loreModifiers:[],unhandled:0}]]:[];
})));
/** An active source by its saved ID: an item, or a socketed stone's resonance. */
export const activeWornSource=(id:string):WornCatalogItem|undefined=>id.endsWith(resonanceSuffix)?wornResonance(id.slice(0,-resonanceSuffix.length)):wornItem(id);
/** Saves and AC share one record of worn sources in an encounter; checks and
 * Speeds share the other. */
export const guardsWearer=(item:WornCatalogItem|undefined):boolean=>!!item&&item.saveModifiers.length+item.armorModifiers.length>0;
export const aidsWearer=(item:WornCatalogItem|undefined):boolean=>!!item&&item.modifiers.length+item.speedModifiers.length+item.speeds.length>0||!!item?.bombs;
export interface WornDefense {readonly id:string;readonly name:string;readonly invested:boolean;/** It works while affixed to worn armor. */readonly affixed?:true;readonly resistances:readonly WornResistance[]}
const defenses=new Map<string,WornDefense>(itemEntries.flatMap(e=>{
 const resistances=wielded(e)?[]:wornResistances(e);
 return resistances.length?[[e.sourceId,{id:e.sourceId,name:e.rules[0].source.name,invested:e.worn!.invested,...(heart(e)?{affixed:true as const}:{}),resistances}] as const]:[];
}));
/** The constant resistances a worn item grants, from its compiled entry. */
export const wornDefense=(id:string):WornDefense|undefined=>defenses.get(id);
const attacks=new Map<string,{readonly name:string;readonly invested:boolean;readonly strikes:readonly WornStrike[]}>(itemEntries.flatMap(e=>{
 const strikes=wornStrikes(e);
 return strikes.length?[[e.sourceId,{name:e.rules[0].source.name,invested:e.worn!.invested,strikes}] as const]:[];
}));
export interface WieldedItem extends WornCatalogItem {readonly resistances:readonly WornResistance[];
 /** Item bonus to the Hit Points restored by Heal cast from the wielder's own slots or the staff's charges. */
 readonly healSpellBonus:number;
 readonly recovery?:{readonly damageType:string;readonly dc:number}}
const wieldedItems=new Map<string,WieldedItem>(itemEntries.filter(e=>wielded(e)&&e.rules.length>0).map(e=>{
 const heal=e.rules.find(r=>r.type===healSpellBonus)?.data.value,recovery=e.rules.find(r=>r.type===persistentRecovery)?.data;
 return [e.sourceId,{...catalogItem(e),resistances:wornResistances(e),healSpellBonus:Number(heal??0),...(recovery?{recovery:{damageType:String(recovery.damageType),dc:Number(recovery.dc)}}:{})}];
}));
/** What a staff gives its wielder, from its compiled entry. */
export const wieldedItem=(id:string|undefined):WieldedItem|undefined=>id===undefined?undefined:wieldedItems.get(id);
/** The unarmed attacks an item gives its wearer, from its compiled entry. */
export const wornAttacks=(id:string)=>attacks.get(id);

const source={id:'worn',kind:'item',name:'Worn item'} as const;
/** Missing facts are absent options: compiled worn rules never negate one. */
export const wornMatches=(predicate:Predicate|undefined,options:readonly string[],facts:RuleContext['facts'])=>
 !predicate||matchesPredicate(predicate,{actorId:'wearer',targetIds:[],actionId:'worn',source,traits:{},options,facts});

/** Player-facing summary: "+1 item perception (conditional)". */
export function describeWornItem(item:WornCatalogItem):string[]{
 const rows=new Map<string,string[]>();
 for(const m of [...item.modifiers,...item.saveModifiers,...item.armorModifiers,...item.speedModifiers,...item.loreModifiers]){
  const key=[m.index,(m.value<0?'−'+-m.value:'+'+m.value)+' '+m.type,m.predicate?' (conditional)':''].join('|');
  rows.set(key,[...rows.get(key)??[],m.selector==='ac'?'AC':m.selector==='all-speeds'?'Speeds':m.selector.replace(/-dc$/,' DC').replace(/-speed$/,' Speed').replace(/-lore$/,' Lore')]);
 }
 const granted=item.speeds.map(s=>s.mode+' Speed equal to '+(s.landFraction===1?'':s.landFraction===.5?'half ':s.landFraction+' × ')+'land Speed');
 if(item.bombs?.ignoresLesserCover)granted.push('Bomb Strikes ignore lesser cover');
 if(item.bombs?.splashOnFailure)granted.push('+'+item.bombs.splashOnFailure+' item splash damage to the target when a bomb Strike fails');
 if(item.dexterityCap!==undefined)granted.push('Dexterity cap +'+item.dexterityCap);
 return [...[...rows].map(([key,names])=>{
  const [,bonus,note]=key.split('|'),saves=['fortitude','reflex','will'].every(s=>names.includes(s));
  return bonus+' '+(saves?[...names.filter(n=>!['fortitude','reflex','will'].includes(n)),'saving throws']:names).join('/')+note;
 }),...granted];
}
