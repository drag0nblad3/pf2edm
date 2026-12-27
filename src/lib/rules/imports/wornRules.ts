import type {CompiledEntry,Predicate} from '../core/contracts';

// The vocabulary a worn item's compiled rules share with the live owners in
// wornItemModifiers.ts, wornSaveModifiers.ts, wornMovement.ts and wornResistanceEquipment.ts. The compiler admits only
// these names, so a rule can never wait on a fact no caller supplies.
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
export const wornCheckSelectors:readonly string[]=[...skills,'perception','perception-dc'];
export const wornSaveSelectors:readonly string[]=['fortitude','reflex','will','fortitude-dc','reflex-dc','will-dc'];
export const wornArmorSelectors:readonly string[]=['ac'];
export const wornSpeedSelectors:readonly string[]=['all-speeds','land-speed','climb-speed','swim-speed'];
/** Every statistic a worn item's constant bonus can reach. */
export const wornSelectors:readonly string[]=[...wornCheckSelectors,...wornSaveSelectors,...wornArmorSelectors,...wornSpeedSelectors];
/** "warfare-lore": a bonus to one named Lore. */
export const isLoreSelector=(selector:string)=>/^[a-z]+(?:-[a-z]+)*-lore$/.test(selector);
/** The stone sits in the wearer's wayfinder, both invested. */
export const resonantFact='item:resonant';
/** Traits of the effect being saved against. */
export const wornEffectTraits:readonly string[]=['unholy','fear','emotion','mental','light','visual','detection','revelation','scrying','illusion','auditory','olfactory','inhaled','disease','poison','death','void','morph','polymorph','sonic','linguistic'];
export const wornOriginTraits:readonly string[]=['unholy','fiend','swarm'];
export const wornInflictedConditions:readonly string[]=['prone','dazzled','confused','controlled','frightened','stupefied'];
/** The attack is a reaction to the wearer's own movement. */
export const movementReactionFact='reaction:movement';
export const flankedFact='self:flanked';
/** The wearer has pulled up the hood of the item. */
export const hoodFact='self:hood-up';
/** The form an item was made in, such as the energy a charm resists. */
export const madeForFact='item:made-for:';
const outcomes=new Set([resonantFact,movementReactionFact,flankedFact,hoodFact,'self:condition:fleeing','forced-movement','item:magical','initial-disease-exposure',...wornInflictedConditions.map(c=>'inflicts:'+c),...wornOriginTraits.map(t=>'origin:trait:'+t)]);
export const targetDistanceFact='target:distance';
/** Marks an observer against whom cover does not help a creature Sneak. */
export const ignoresSneakCover='owned-option:ignores-sneak-cover';

// Foundry names some of these facts in more than one way.
const performances:Readonly<Record<string,string>>={acting:'acting',orating:'orating','performing-comedy':'comedy',singing:'singing'};
export function canonicalWornOption(option:string):string{
 if(wornEffectTraits.includes(option))return 'item:trait:'+option;
 if(Object.hasOwn(performances,option))return 'action:perform:'+performances[option];
 if(option==='action:perform:oratory')return 'action:perform:orating';
 if(option==='action:disable-device')return 'action:disable-a-device';
 return option.replace(/^target:mode:/,'target:trait:');
}
/** Every name is supplied as present only, so none may stand under a negation. */
export const wornOptionDomain=(option:string):'open'|undefined=>
 outcomes.has(option)||/^(?:action:(?:perform:)?|item:made-for:|item:trait:|target:trait:)[a-z][a-z-]*$/.test(option)||['target:condition:hidden','target:condition:undetected'].includes(option)?'open':undefined;

export interface WornRule {readonly id:string;readonly index:number;readonly selector:string;readonly type:'item'|'status'|'circumstance';readonly value:number;readonly predicate?:Predicate}
const ruleIndex=(id:string)=>Number(/\/rule:(\d+):[^:]+$/.exec(id)?.[1]);
/** The constant bonuses of one entry on the given statistics. */
export function wornRules(entry:CompiledEntry,selectors:readonly string[]|((selector:string)=>boolean)):WornRule[]{
 const wanted=typeof selectors==='function'?selectors:(s:string)=>selectors.includes(s);
 return entry.rules.flatMap(rule=>{
  const {selector,type,value}=rule.data;
  if(rule.type!=='FlatModifier'||typeof selector!=='string'||!wanted(selector))return [];
  if(!['item','status','circumstance'].includes(String(type))||!Number.isSafeInteger(value)||!Number.isSafeInteger(ruleIndex(rule.id)))throw Error('Unsupported worn rule: '+rule.id);
  return [{id:rule.id,index:ruleIndex(rule.id),selector,type:type as WornRule['type'],value:value as number,...(rule.predicate?{predicate:rule.predicate}:{})}];
 });
}
/** Rules about alchemical bombs that no roll collects. */
export const ignoresBombCover='IgnoreLesserCover',bombSplashOnFailure='SplashOnFailure';
/** A climb or swim Speed the item grants, as a share of the wearer's land Speed. */
export interface WornSpeed {readonly mode:'climb'|'swim';readonly landFraction:number}
export const wornSpeeds=(entry:CompiledEntry):WornSpeed[]=>entry.rules.flatMap(({type,data})=>
 type==='BaseSpeed'&&(data.selector==='climb'||data.selector==='swim')&&typeof data.landFraction==='number'?[{mode:data.selector,landFraction:data.landFraction}]:[]);
/** What an item does for the wearer's Strikes with alchemical bombs. */
export interface WornBombAim {readonly ignoresLesserCover:boolean;
 /** Item bonus to the splash damage its target takes when the Strike fails, but not critically. */
 readonly splashOnFailure:number}
export function wornBombAim(entry:CompiledEntry):WornBombAim|undefined{
 const cover=entry.rules.some(r=>r.type===ignoresBombCover),splash=entry.rules.find(r=>r.type===bombSplashOnFailure)?.data.value;
 return cover||splash!==undefined?{ignoresLesserCover:cover,splashOnFailure:Number(splash??0)}:undefined;
}
/** The most Dexterity the wearer may add to AC. */
export const wornDexterityCap=(entry:CompiledEntry):number|undefined=>{
 const value=entry.rules.find(r=>r.type==='DexterityModifierCap')?.data.value;
 return typeof value==='number'?value:undefined;
};
/** What a staff does for its wielder's Heal spells and for flat checks to end persistent damage. */
export const healSpellBonus='HealSpellBonus',persistentRecovery='PersistentRecovery';
export const givesWornBonus=(entry:CompiledEntry):boolean=>!!entry.worn&&(wornRules(entry,s=>wornSelectors.includes(s)||isLoreSelector(s)).length>0||!!wornBombAim(entry)||wornSpeeds(entry).length>0);
export interface WornResistance {readonly type:string;readonly value:number;readonly predicate?:Predicate;
 /** Only for an item made against this. */
 readonly madeFor?:string}
const madeFor=(p:Predicate|undefined):string|undefined=>p&&'all' in p&&p.all.length===1&&'option' in p.all[0]&&p.all[0].option.startsWith(madeForFact)?p.all[0].option.slice(madeForFact.length):undefined;
/** The constant resistances of one entry. */
export const wornResistances=(entry:CompiledEntry):WornResistance[]=>!entry.worn?[]:entry.rules.flatMap(rule=>{
 const {type,value}=rule.data,form=madeFor(rule.predicate);
 return rule.type==='Resistance'&&typeof type==='string'&&Number.isSafeInteger(value)?[{type,value:value as number,...(form?{madeFor:form}:rule.predicate?{predicate:rule.predicate}:{})}]:[];
});
/** An unarmed attack the wearer has for as long as they wear the item. */
export interface WornStrike {readonly slug:string;readonly damage:{readonly base:{readonly dice:number;readonly die:string;readonly damageType:string}};readonly traits:readonly string[]}
export const wornStrikes=(entry:CompiledEntry):WornStrike[]=>!entry.worn?[]:entry.rules.flatMap(r=>r.type==='Strike'?[r.data as unknown as WornStrike]:[]);
export const playsWhileWorn=(entry:CompiledEntry):boolean=>givesWornBonus(entry)||wornResistances(entry).length>0||wornStrikes(entry).length>0||entry.rules.some(r=>r.type===healSpellBonus||r.type===persistentRecovery);
