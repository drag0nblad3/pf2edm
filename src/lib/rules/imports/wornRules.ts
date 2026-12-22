import type {CompiledEntry,Predicate} from '../core/contracts';

// The vocabulary a worn item's compiled rules share with the live owners in
// wornItemModifiers.ts, wornSaveModifiers.ts and wornResistanceEquipment.ts. The compiler admits only
// these names, so a rule can never wait on a fact no caller supplies.
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
export const wornCheckSelectors:readonly string[]=[...skills,'perception','perception-dc'];
export const wornSaveSelectors:readonly string[]=['fortitude','reflex','will','fortitude-dc','reflex-dc','will-dc'];
/** Traits of the effect being saved against. */
export const wornEffectTraits:readonly string[]=['unholy','fear','emotion','mental','light','visual','detection','revelation','scrying','illusion','auditory','olfactory','inhaled','disease','poison'];
export const wornOriginTraits:readonly string[]=['unholy','fiend','swarm'];
export const wornInflictedConditions:readonly string[]=['prone','dazzled','confused','controlled','frightened','stupefied'];
const outcomes=new Set(['forced-movement','item:magical','initial-disease-exposure',...wornInflictedConditions.map(c=>'inflicts:'+c),...wornOriginTraits.map(t=>'origin:trait:'+t)]);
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
 outcomes.has(option)||/^(?:action:(?:perform:)?|item:trait:|target:trait:)[a-z][a-z-]*$/.test(option)||['target:condition:hidden','target:condition:undetected'].includes(option)?'open':undefined;

export interface WornRule {readonly id:string;readonly index:number;readonly selector:string;readonly type:'item'|'status'|'circumstance';readonly value:number;readonly predicate?:Predicate}
const ruleIndex=(id:string)=>Number(/\/rule:(\d+):[^:]+$/.exec(id)?.[1]);
/** The constant bonuses of one entry on the given statistics. */
export function wornRules(entry:CompiledEntry,selectors:readonly string[]):WornRule[]{
 return entry.rules.flatMap(rule=>{
  const {selector,type,value}=rule.data;
  if(rule.type!=='FlatModifier'||typeof selector!=='string'||!selectors.includes(selector))return [];
  if(!['item','status','circumstance'].includes(String(type))||!Number.isSafeInteger(value)||!Number.isSafeInteger(ruleIndex(rule.id)))throw Error('Unsupported worn rule: '+rule.id);
  return [{id:rule.id,index:ruleIndex(rule.id),selector,type:type as WornRule['type'],value:value as number,...(rule.predicate?{predicate:rule.predicate}:{})}];
 });
}
export const givesWornBonus=(entry:CompiledEntry):boolean=>!!entry.worn&&wornRules(entry,[...wornCheckSelectors,...wornSaveSelectors]).length>0;
export interface WornResistance {readonly type:string;readonly value:number;readonly predicate?:Predicate}
/** The constant resistances of one entry. */
export const wornResistances=(entry:CompiledEntry):WornResistance[]=>!entry.worn?[]:entry.rules.flatMap(rule=>{
 const {type,value}=rule.data;
 return rule.type==='Resistance'&&typeof type==='string'&&Number.isSafeInteger(value)?[{type,value:value as number,...(rule.predicate?{predicate:rule.predicate}:{})}]:[];
});
export const playsWhileWorn=(entry:CompiledEntry):boolean=>givesWornBonus(entry)||wornResistances(entry).length>0;
