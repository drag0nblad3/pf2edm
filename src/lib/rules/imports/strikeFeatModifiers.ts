import type { Combatant,WeaponAttack } from '../../../types/pf2e';
import { resolveInheritedStatistic,type FeatRuleCatalog } from './runtimeModifiers';
import raw from '../../../data/compendium/runtime-strike-feat-rules.json';

const catalog:FeatRuleCatalog=raw;
const ids=new Set([
 'feats:L7fhh2RTCq4FlVSN/rule:2', // Strix Defender
 'feats:ng9H9flz4H6agiiV/rule:0', // Demonbane Warrior
 'feats:UFn85K7uDsZj5Hep/rule:1', // Mountain Strategy, listed ancestral foes only
 'feats:1k3H7cnARIzAVCsm/rule:0', // Fearsome Brute
 'feats:ZOJsLNziWQ7Ri3x9/rule:0', // Undead Slayer; reviewed vampire adjustment below
]);
const norm=(s:string)=>s.trim().toLowerCase();
const traitNames=['human','demon','giant','goblin','hryngar','orc','undead','vampire'];
/** Only executed weapon/unarmed Strikes, never spell damage or imported sheet
 * damage totals. Context is built from the actual target and weapon, not names,
 * creature family guesses, UI toggles or other actor state. */
export function inheritedStrikeDamage(attacker:Combatant,target:Combatant,weapon:WeaponAttack){
 const options=new Map<string,string>(),activeOptions:string[]=[];
 const observed=new Set((target.traits??[]).map(norm));
 for(const trait of traitNames){
   options.set('target:trait:'+trait,'target:trait:'+trait);
   if(observed.has(trait))activeOptions.push('target:trait:'+trait);
 }
 options.set('target:mode:undead','target:trait:undead');
 // Positive-only OR in the reviewed Mountain Strategy rule: no target mark
 // until its source-scoped critical-hit lifetime has a trusted adapter.
 options.set('target:mark:mountain-strategy','unavailable:mountain-strategy-mark');
 for(const mode of ['melee','ranged'])options.set('item:'+mode,'weapon:'+mode);
 activeOptions.push(weapon.isRanged?'weapon:ranged':'weapon:melee');
 const frightened=Math.max(0,...target.conditions.filter(c=>c.name==='Frightened').map(c=>c.value??1).filter(v=>Number.isSafeInteger(v)&&v>0));
 options.set('target:condition:frightened','target:condition:frightened');
 if(frightened)activeOptions.push('target:condition:frightened');
 const dice=weapon.damageDice;
 const validDice=Number.isSafeInteger(dice)&&dice>0&&dice<=4;
 const unarmed=weapon.traits.some(t=>norm(t)==='unarmed');
 // Materialize only the exact reviewed bounded expression, without evaluating
 // arbitrary source strings. Keep occurrence indices and original catalog.
 const records=catalog.records.map(record=>({...record,system:{...record.system,rules:record.system.rules.map((rule,index)=>{
   if(!ids.has(record.id+'/rule:'+index))return rule;
   if(record.id==='feats:1k3H7cnARIzAVCsm'){
     const adjustment=record.system.rules[1];
     if(rule.slug!=='fearsome-brute'||rule.value!=='2 * @target.conditions.frightened.badge.value'||adjustment?.key!=='AdjustModifier'||adjustment.mode!=='multiply'||adjustment.slug!=='fearsome-brute'||adjustment.value!==1.5||adjustment.selector!=='strike-damage'||JSON.stringify(adjustment.predicate)!=='[{"gte":["skill:intimidation:rank",3]}]')return rule;
     const {slug,...rest}=rule;
     return {...rest,value:frightened*((attacker.skillRanks?.intimidation??0)>=6?3:2)};
   }
   if(rule.value!=='@weapon.system.damage.dice'||!validDice)return rule;
   if(record.id==='feats:ZOJsLNziWQ7Ri3x9'){
     // Exact sibling AdjustModifier doubles the bonus against vampire targets.
     const adjustment=record.system.rules[1];
     if(rule.slug!=='undead-slayer'||adjustment?.key!=='AdjustModifier'||adjustment.mode!=='multiply'||adjustment.slug!=='undead-slayer'||adjustment.value!=='2'||adjustment.selector!=='strike-damage'||JSON.stringify(adjustment.predicate)!=='["target:trait:vampire"]')return rule;
     const {slug,...rest}=rule;
     return {...rest,value:dice*(observed.has('vampire')?2:1)};
   }
   return {...rule,value:dice};
 })}}));
 const result=resolveInheritedStatistic(attacker,{
   selector:'damage',baseIncludesFeatModifiers:false,options,activeOptions,
   sourceSelectors:['damage','strike-damage',unarmed?'unarmed-damage':'weapon-damage'],
   ruleIds:ids,
 },0,[],{...catalog,records});
 return {candidates:result.trace.map(t=>t.modifier),issues:result.issues};
}
