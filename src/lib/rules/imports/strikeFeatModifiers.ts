import type { Combatant,WeaponAttack } from '../../../types/pf2e';
import { resolveInheritedStatistic,sourceRecords,type FeatRuleCatalog } from './runtimeModifiers';
import { projectScopedOptions,refreshScopedEffect } from '../effects/sourceScopedEffects';
import raw from '../../../data/compendium/runtime-strike-feat-rules.json';

const catalog:FeatRuleCatalog=raw;
const ids=new Set([
 'feats:L7fhh2RTCq4FlVSN/rule:2', // Strix Defender
 'feats:ng9H9flz4H6agiiV/rule:0', // Demonbane Warrior
 'feats:UFn85K7uDsZj5Hep/rule:1', // Mountain Strategy
 'feats:1k3H7cnARIzAVCsm/rule:0', // Fearsome Brute
 'feats:ZOJsLNziWQ7Ri3x9/rule:0', // Undead Slayer; reviewed vampire adjustment below
]);
const norm=(s:string)=>s.trim().toLowerCase();
const mountainSource='feats:UFn85K7uDsZj5Hep';
const mountainOption='target:mark:mountain-strategy';
const mountainScope=(ownerId:string,targetId:string)=>({ownerId,targetId,sourceId:mountainSource,option:mountainOption});
function ownsMountainStrategy(owner:Combatant){
 const r=catalog.records.find(r=>r.id===mountainSource);
 return !!r&&r.type==='feat'&&!r.parentId&&r.system.actionType.value==='passive'&&['ORC','OGL'].includes(r.publication.license)&&!!owner.feats?.some(f=>(owner.level===undefined||f.level<=owner.level)&&(f.actions===undefined||f.actions==='passive')&&sourceRecords(f,catalog,{requireCompendiumId:true}).some(record=>record.id===r.id));
}
/** Trigger only from a settled critical attack with positive mitigated damage.
 * The victim owns the mark and counts ten starts of their own turn. */
export function recordMountainRetaliation(owner:Combatant,attacker:Combatant,damage:number,criticalAttack:boolean):Combatant{
 if(!criticalAttack||damage<=0||owner.id===attacker.id||!ownsMountainStrategy(owner))return owner;
 return {...owner,sourceScopedEffects:refreshScopedEffect(owner.sourceScopedEffects??[],mountainScope(owner.id,attacker.id),{kind:'turns',actorId:owner.id,boundary:'start',remaining:10})};
}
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
 const scoped=projectScopedOptions(attacker.sourceScopedEffects??[],attacker.id,target.id,[
   {sourceId:mountainSource,option:mountainOption,sourceActive:ownsMountainStrategy(attacker)},
 ]);
 for(const [option,key] of scoped.options)options.set(option,key);
 activeOptions.push(...scoped.activeOptions);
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
   ruleIds:ids,requireCompendiumId:true,
 },0,[],{...catalog,records});
 return {candidates:result.trace.map(t=>t.modifier),issues:result.issues};
}
