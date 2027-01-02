import type {Combatant,DegreeOfSuccess,SaveKey,SkillKey,WeaponAttack} from '../../../types/pf2e';
import type {RuleContext,RuleElement,RuleSource} from '../core/contracts';
import {isDniFeat,isDniEmbeddedAbility} from '../../compendium/contentDni';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {relinquishedControl} from '../../animistPractices';
import {RuleRegistry} from '../core/ruleRegistry';
import type {DegreeAdjustment,MAPCandidate} from '../resolution/checks';
import {adjustNumericModifiers,type NumericModifier,type NumericModifierAdjustment} from '../resolution/modifiers';
import {acquiredClassFeatureEdges,passiveClassEdgeFeat} from '../../compendium/classFeatureIdentity';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import {adoptedAncestryChoice,matchesAncestryFeat} from '../../ancestryFeatSlots';
import {admissibleOwnedValue,ownerFormulaFacts} from './ownedValueFacts';
import {savedCopyChoices,type SavedCopyChoices} from './ownedChoiceGrants';
import {ownedInventoryRevision,verifiedOwnedRecord} from './ownedRuleAdmission';
import {liveEffectRules,type LiveEffectOwner} from './liveEffectRules';
import type {FeatOwner,SourceRecord} from './runtimeModifiers';
import {factQuantity,factTruth,type CheckFacts} from './ownedCheckFacts';
import {originChoices,originConditions,originRecords,outsideSheetTotal,printedRules,type OriginOwner} from './ownedOriginRules';
import {creatureRuleRecords,type CreatureOwner} from './creatureRules';

/** One reader for the check bonuses and degree of success changes that owned
 * feats and class features publish as Foundry rule elements.
 *
 * Every rule is judged on its own: it plays only when each part of its
 * predicate is known at this check and the whole predicate is true. A fact
 * the caller cannot state is unknown, never false, so a rule that needs it
 * stays silent. Player-toggled options are never assumed. */
export interface OwnedCheck extends CheckFacts {
 /** 'defense' is the DC of a save that someone else's action rolls against. */
 kind:'save'|'defense'|'skill'|'perception'|'ac';
 statistic:SaveKey|SkillKey|'perception'|'lore'|'ac';
 /** The skill someone rolls against this DC. */
 against?:SkillKey;
 /** Native or authored action slug of the check being rolled. */
 action?:string;
 targetTraits?:readonly string[];
 originTraits?:readonly string[];
 /** Traits of the effect being resisted or examined. */
 effectTraits?:readonly string[];
 inflicts?:readonly string[];
 magical?:boolean;
 spell?:boolean;
 damaging?:boolean;
 targetLevel?:number;
 targetState?:string;
 distanceFt?:number;
 /** Proficiency bonus (0, 2, 4, 6 or 8) of the statistic. */
 rank?:number;
 /** The one weapon or unarmed attack a Strike uses. */
 weapon?:Pick<WeaponAttack,'name'|'traits'|'isRanged'|'group'|'weaponCategory'|'damageType'>;
 /** Class proficiency bonus with that weapon, the die's face, and whether the target is off-guard to this attack. */
 weaponRank?:number;weaponDice?:number;natural?:number;offGuard?:boolean;
 /** One damage type of an incoming hit. */
 damageType?:string;
 /** This check is a roll for initiative. */
 initiative?:true;
 /** Perception to find a trap, or an object that is concealed. */
 finding?:'trap'|'secret-door'|'concealed-object';
 /** The caller reads a live body: worn armor and Rage are facts, not unknowns. */
 body?:true;
 /** What the owned copy whose rule is being read saved for its choices. */
 choices?:SavedCopyChoices;
 /** Options that the action being used turns on. */
 active?:ReadonlySet<string>;
 targetVoidHealing?:boolean;
 /** Trusted action classification for the current Strike. */
 finisher?:boolean;
}
export type OwnedCheckOwner=FeatOwner&LiveEffectOwner&Omit<CreatureOwner,'id'|'side'>&Pick<OriginOwner,'subclass'|'specials'|'versatileChoices'>&{
 spellcasting?:{fontAcquisition?:{deityId:string}};
 size?:Combatant['size'];
 sourceScopedEffects?:Combatant['sourceScopedEffects'];
 traits?:readonly string[];
 conditions?:readonly {name:string;value?:number}[];
 persistentConditions?:readonly {name:string;value?:number}[];
 skillRanks?:Partial<Record<string,number>>;
 skills?:Partial<Record<string,number|{profRank?:number}>>;
 shieldRaised?:boolean;
 naturalRegion?:string;
 ancestry?:string;heritage?:string;playerAncestry?:string;playerHeritage?:string;
 currentHp?:number;maxHp?:number;
 wearingArmor?:boolean;wornArmorCategory?:string;playerAttributes?:Partial<Record<string,number>>;
};
type Rule=Record<string,unknown>;
export type OwnedRule={rule:Rule;index:number;record:SourceRecord;choices?:SavedCopyChoices;/** From a spell that is still running, not from the creature's own build. */live?:true};
const noRules:readonly OwnedRule[]=[],creatureMemo=new WeakMap<object,readonly OwnedRule[]>();
/** The passive abilities of a published creature, for the same reader. */
function creatureRules(owner:OwnedCheckOwner):readonly OwnedRule[]{
 const records=creatureRuleRecords(owner as CreatureOwner);
 if(!records.length)return noRules;
 const hit=creatureMemo.get(records);if(hit)return hit;
 const out=records.flatMap(record=>record.system.rules.flatMap((rule,index)=>rule.ignored!==true&&kinds.has(String(rule.key))?[{rule,index,record:record as unknown as SourceRecord}]:[]));
 creatureMemo.set(records,out);
 return out;
}
type Truth=boolean|undefined;

const registry=new RuleRegistry();
const lower=(s:string)=>s.trim().toLowerCase();
const slugify=(s:string)=>lower(s).replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const list=(v:unknown):readonly unknown[]=>Array.isArray(v)?v:[v];

/** Authored and board names of an action, as Foundry spells it. */
const actionAliases:Readonly<Record<string,string>>={
 'make-impression':'make-an-impression','make-impression-noble':'make-an-impression',
 'identify-magic-item':'identify-magic','identify-magic-oddity':'identify-magic',
 'track-settlement':'track','track-full-speed':'track','force-open-pry':'force-open',
 'lie-faith-membership':'lie','first-aid':'administer-first-aid',
};
export function foundryActionSlug(action:string|undefined):string|undefined{
 if(!action||action==='rolled-skill')return undefined;
 const a=action.replace(/^basic:/,'');
 return actionAliases[a]??a.replace(/^(recall-knowledge|decipher-writing|gather-information|impersonate)-.+$/,'$1');
}
const attackActions=new Set(['disarm','escape','force-open','grapple','reposition','shove','trip']);
const traditions=['arcane','divine','occult','primal'];
/** Bare roll options that Foundry copies from the traits of the effect. */
const bareEffectTraits=new Set(['air','arcane','auditory','cold','curse','darkness','death','disease','divine','earth','electricity','emotion','fear','fire','force',
 'dream','illusion','incapacitation','inhaled','light','linguistic','mental','occult','olfactory','poison','polymorph','possession','primal','shadow','sleep','sonic','trap','visual','vitality','void','water']);
const conditionSlugs=new Set(['blinded','clumsy','concealed','confused','controlled','dazzled','deafened','doomed','drained','dying','enfeebled','fascinated','fatigued','fleeing',
 'frightened','grabbed','hidden','immobilized','invisible','off-guard','paralyzed','petrified','prone','quickened','restrained','sickened','slowed','stunned','stupefied','unconscious','undetected','wounded']);
const initiativeStatistics=new Set(['perception','stealth','deception','performance','survival','acrobatics','intimidation','diplomacy','athletics']);
const rankNames=['untrained','trained','expert','master','legendary'];

/** Foundry toggles of a creature's own state, and the condition that holds it
 * here. The last two have no way to begin, so they are simply not the case. */
const creatureStates=new Map<string,string|undefined>([
 ['construct-armor','Broken Construct Armor'],
 ['self:effect:lost-red-cap',undefined],
 ['turn-to-mist',undefined],
]);
/** Toggles printed as on that nothing in a campaign turns off: every fight is
 * away from the creature's home plane. */
const standingStates=new Set(['planar-fast-healing']);
/** Truth of one roll option at this check; undefined when nobody states it. */
function optionTruth(option:string,owner:OwnedCheckOwner,check:OwnedCheck):Truth{
 if(check.active?.has(option)||owner.side==='enemy'&&standingStates.has(option))return true;
 if(option==='target:negative-healing')return check.targetVoidHealing;
 const chosen=check.choices?.states(option);
 if(chosen!==undefined)return chosen;
 const among=(values:readonly string[]|undefined,value:string):Truth=>values?.some(v=>slugify(v)===value||lower(v)===value)??(values?false:undefined);
 // Looking for a trap or a concealed object is Seeking it.
 const action=foundryActionSlug(check.action)??(check.finding?'seek':undefined);
 const [head,second,...rest]=option.split(':'),tail=rest.join(':');
 if(head==='action'&&second!=='trait'&&!tail)return action===undefined?undefined:action===second;
 if(option==='attack')return action===undefined||check.kind!=='skill'?undefined:attackActions.has(action);
 if(option==='check:type:saving-throw')return check.kind==='save'||check.kind==='defense';
 if(option==='finisher')return check.finisher;
 if(option==='agile')return check.weapon?check.weapon.traits.some(t=>slugify(t)==='agile'):undefined;
 if(option==='self:effect:relinquish-control')return owner.id?relinquishedControl(owner):undefined;
 if(option==='unarmed')return check.weapon?(check.weapon.traits??[]).some(t=>slugify(t)==='unarmed'):undefined;
 // An initiative roll also names its statistic by itself.
 if(check.initiative&&!second&&initiativeStatistics.has(option))return check.statistic===option;
 if(check.initiative&&option.startsWith('check:statistic:base:'))return check.statistic===rest[1];
 if(option==='shisk-quills'&&check.weapon)return slugify(check.weapon.name)==='quills'&&!!check.weapon.traits?.some(t=>slugify(t)==='unarmed');
 if(check.weapon&&head==='item'){
  const w=check.weapon,traits=(w.traits??[]).map(slugify);
  const rank=/^item:proficiency:rank:(\d)$/.exec(option)?.[1];
  if(rank)return check.weaponRank===undefined?undefined:check.weaponRank/2===Number(rank);
  if(option==='item:melee')return !w.isRanged;
  if(option==='item:ranged')return w.isRanged===true;
  if(second==='trait')return traits.some(t=>t===tail||t.startsWith(tail+'-'));
  if(option==='item:tag:anadi-fangs')return traits.includes('unarmed')&&lower(w.name)==='fangs'&&lower(owner.playerAncestry??owner.ancestry??'')==='anadi';
  if(second==='group')return w.group===undefined?undefined:w.group===tail;
  if(second==='damage'){const type=tail.replace(/^(category|type):/,''),physical=['bludgeoning','piercing','slashing'];return tail.startsWith('type:')?lower(w.damageType)===type:tail==='category:physical'?physical.includes(lower(w.damageType)):undefined;}
  if(second==='category')return traits.includes('unarmed')?tail==='unarmed':w.weaponCategory===undefined?undefined:w.weaponCategory===tail;
 }
 if(option==='check:type:initiative')return check.initiative===true;
 if(option==='check:statistic:base:perception')return check.kind==='perception';
 if(head==='check'&&second==='statistic'&&check.against)return check.against===tail;
 if(owner.side==='enemy'&&creatureStates.has(option))return (owner.conditions??owner.persistentConditions)?.some(c=>c.name===creatureStates.get(option));
 if(check.finding){
  if(['origin:trait:trap','target:trait:trap','seek-traps'].includes(option))return check.finding==='trap';
  if(['target:condition:concealed','item:tag:object'].includes(option))return check.finding==='concealed-object';
 }
 if(option==='target:condition:off-guard'&&check.offGuard!==undefined)return check.offGuard;
 if(head==='check'&&check.natural!==undefined)return option==='check:roll:total:natural:'+check.natural;
 if(check.damageType&&head==='damage')return second==='type'?check.damageType===tail:option==='damage:category:physical'?['bludgeoning','piercing','slashing'].includes(check.damageType):undefined;
 if(check.body){
  if(option==='self:armored')return owner.wearingArmor;
  if(head==='armor'&&second==='category')return owner.wearingArmor===false?tail==='unarmored':owner.wornArmorCategory===undefined?undefined:owner.wornArmorCategory===tail;
  if(option==='self:effect:rage')return (owner.conditions??owner.persistentConditions)?.some(c=>c.name==='Raging');
 }
 if(head==='target'&&second==='trait')return among(check.targetTraits,tail);
 if(head==='origin'&&second==='trait')return among(check.originTraits,tail);
 if(head==='target'&&second==='condition'&&['hidden','undetected'].includes(tail))return check.targetState===undefined?undefined:check.targetState===tail;
 if(head==='item'&&second==='trait')return among(check.effectTraits,tail);
 if(head==='inflicts'&&conditionSlugs.has(second))return among(check.inflicts,second);
 if(option==='magical'||option==='item:magical'){
  if(check.magical!==undefined||check.spell===true)return check.magical===true||check.spell===true;
  return check.effectTraits?.some(t=>lower(t)==='magical'||traditions.includes(lower(t)))||undefined;
 }
 if(option==='spell'||option==='item:type:spell')return check.spell;
 if(option==='damaging-effect')return check.damaging;
 if(bareEffectTraits.has(option))return among(check.effectTraits,option);
 const conditions=owner.conditions??owner.persistentConditions;
 if(head==='self'&&second==='condition'){
  if(tail==='persistent-damage')return conditions?.some(c=>/^persistent\b/i.test(c.name));
  const [,exact,value]=/^([a-z-]+):(\d+)$/.exec(tail)??[];
  if(exact)return conditionSlugs.has(exact)?conditions?.some(c=>slugify(c.name)===exact&&(c.value??1)===Number(value)):undefined;
  return conditionSlugs.has(tail)?conditions?.some(c=>slugify(c.name)===tail&&(c.value??1)>0):undefined;
 }
 if(option==='self:effect:raise-a-shield')return owner.shieldRaised;
 if(head==='self'&&second==='trait')return among(owner.traits,tail);
 if(head==='class'&&second)return owner.className===undefined?undefined:slugify(owner.className)===second;
 if(head==='feat'&&second)return owner.feats?.some(f=>slugify(f.name)===second);
 if(head==='proficiency'&&rankNames.includes(second))return check.rank===undefined?undefined:rankNames[check.rank/2]===second;
 return factTruth(option,owner,check);
}
function quantity(value:unknown,owner:OwnedCheckOwner,check:OwnedCheck):number|undefined{
 if(typeof value==='number')return value;
 if(value==='self:level')return owner.level;
 if(value==='hp-remaining')return owner.currentHp;
 if(value==='hp-percent')return owner.currentHp===undefined||!owner.maxHp?undefined:100*owner.currentHp/owner.maxHp;
 if(value==='target:level')return check.targetLevel;
 if(value==='target:distance')return check.distanceFt;
 const condition=typeof value==='string'&&/^self:condition:([a-z-]+)$/.exec(value);
 if(condition)return (owner.conditions??owner.persistentConditions)?.reduce((n,c)=>slugify(c.name)===condition[1]?Math.max(n,c.value??1):n,0);
 const skill=typeof value==='string'&&/^skill:([a-z]+):rank$/.exec(value);
 return skill?ownerFormulaFacts(owner)['self:skill:'+skill[1]+':rank']:factQuantity(value,owner,check);
}
/** Three-valued Foundry predicate: unknown facts never decide a statement. */
function truth(p:unknown,owner:OwnedCheckOwner,check:OwnedCheck):Truth{
 const all=(xs:readonly unknown[]):Truth=>{const v=xs.map(x=>truth(x,owner,check));return v.includes(false)?false:v.includes(undefined)?undefined:true;};
 const any=(xs:readonly unknown[]):Truth=>{const v=xs.map(x=>truth(x,owner,check));return v.includes(true)?true:v.includes(undefined)?undefined:false;};
 const no=(v:Truth):Truth=>v===undefined?undefined:!v;
 if(typeof p==='string')return optionTruth(p,owner,check);
 if(Array.isArray(p))return all(p);
 if(!p||typeof p!=='object'||Object.keys(p).length!==1)return undefined;
 const [op,arg]=Object.entries(p)[0];
 if(op==='not')return no(truth(arg,owner,check));
 if(!Array.isArray(arg))return undefined;
 if(op==='and')return all(arg);
 if(op==='or')return any(arg);
 if(op==='nor')return no(any(arg));
 if(op==='nand')return no(all(arg));
 if(['gte','gt','lte','lt','eq'].includes(op)&&arg.length===2){
  const [a,b]=arg.map(x=>quantity(x,owner,check));
  if(a===undefined||b===undefined)return undefined;
  return op==='gte'?a>=b:op==='gt'?a>b:op==='lte'?a<=b:op==='lt'?a<b:a===b;
 }
 return undefined;
}
/** An ancestry feat works only for a creature of that ancestry or one that
 * adopted it, and only from an assigned ancestry slot. A sheet that states no
 * ancestry is not judged. */
function ancestryHolds(owner:OwnedCheckOwner,feat:NonNullable<FeatOwner['feats']>[number]):boolean{
 const ancestry=owner.playerAncestry??owner.ancestry;
 if(feat.category!=='Ancestry'||!ancestry)return true;
 if(!('slot' in feat&&feat.slot))return false;
 const traits=lookupCompendiumFeat(feat.name)?.t;
 return !traits||matchesAncestryFeat(traits,ancestry,owner.playerHeritage??owner.heritage??'')||
  (owner.feats??[]).some(f=>{const adopted=adoptedAncestryChoice(f.name)??(/^adopted ancestry$/i.test(f.name.trim())?f.extra:undefined);return !!adopted&&traits.some(t=>lower(t)===lower(adopted));});
}
const kinds=new Set(['FlatModifier','AdjustModifier','AdjustDegreeOfSuccess','BaseSpeed','Sense','ActiveEffectLike',
 'Resistance','Weakness','Immunity','DamageDice','AdjustStrike','ItemAlteration','CriticalSpecialization','FastHealing','MultipleAttackPenalty']);
/** Conditions the printed text states but the Foundry predicate leaves to the
 * table. They join the predicate, so one that no consumer can state yet keeps
 * the source silent instead of granting more than the text does. */
const printedConditions:Readonly<Record<string,readonly unknown[]>>={
 'feats:wbS8f7R7KqHkwOzM':['self:in-claimed-territory'], // Sacral Lord
 'feats:YhnzFJpIxcYb3Va3':['self:wearing-sharkskin'], // Sharkskin Grip
 'feats:lLYn6GtAbyns0ENC':['self:underwater'], // Slippery As An Eel
 'feats:ELdUj5ihdivlgb3H':['self:meditating-with-crystal'], // Crystal Keeper Dedication
 'feats:0Bu48kn3Deq9gHQE':['target:crop-member'], // Practiced Guidance
 'feats:GhBZU3qjq4JnVKjB':['check:requires-training'], // Innate Understanding
 'feats:X4T7pO25YgW5lHWJ':['self:using-own-blood'], // Vasodilation
 'feats:cgtVYaZRVaTIW4sk':['self:eidolon'], // Spell-Repelling Form
 'feats:KNMKhrpOLb5X6RaX':['self:horse-companion'], // Horselord's Bond
 'feats:PPSH5vdf90KC95jJ':['action:recall-knowledge'], // Reveal Beasts
 'feats:z5meCd4ZidBAPtUt':['target:trait:humanoid'], // You're So Cute!
 'feats:TGFbFyv0AUi5gAGO':[{not:'self:armored'}], // Monk Moves
 'feats:MKVwxBdeUicZ7daZ':['attack:not-adamantine'], // Hardened Chassis, which has a native rule
 'feats:xoB4RDYkdAALt0U4':['choice:energy'], // Magical Resistance: one type, or more with its enhancement
 'feats:UChWjUmCHLTny5QA':['self:trait:unholy'], // Sister of the Golden Erinys Dedication
 'feats:MOAThpfl92zO5p08':[{not:'item:category:unarmed'}], // Sacred Armaments
 'feats:vuApM8xHOZs4o6oS':[{not:'proficiency:untrained'}], // Spellmaster Dedication
 'feats:RLBYJiGMVkaGL5w9':['trap:set-off-by-own-failed-disable'], // Wary Disarmament, which has a native rule (hazardDefenseFeats.ts)
 // Creature abilities.
 'pathfinder-npc-core:qQzry7keeMVUzfpt/item:KRLpKVZ3AZwkE4cj':['seek-traps'], // Saboteur: Perception +10 to Find Traps
 'pathfinder-monster-core-2:zGdsQWq6uHjE7TSx/item:n4dCJw5of5Z0w0Qs':['spell'], // Tikbalang: Believe the Lie
 'pathfinder-npc-core:dkUu1Ua71kWcZBMd/item:hCwfJTcBjN8WoLif':['self:observed'], // Flamboyant Thief: Flamboyant Performance
};
const standing:OwnedCheck={kind:'skill',statistic:'athletics'};
const originTrait=/^parent:origin:trait:(?:holy|unholy)$/;
const holds=(r:OwnedRule,owner:OwnedCheckOwner,check:OwnedCheck):Truth=>truth([...list(r.rule.predicate??[]).filter(p=>!(r.live&&typeof p==='string'&&originTrait.test(p))),...printedConditions[r.record.id]??originConditions[r.record.id]??originConditions[r.record.id+'/rule:'+r.index]??[]],owner,r.choices?{...check,choices:r.choices}:check);
const memo=new WeakMap<object,Map<string,readonly OwnedRule[]>>();
const noFeats:NonNullable<FeatOwner['feats']>=[];
/** The rules of every spell effect running on this creature, then its own. */
function ownedRules(owner:OwnedCheckOwner):readonly OwnedRule[]{
 const live=liveEffectRules(owner),own=passiveRules(owner);
 return live.length?[...own,...live.map(({rule,index,id,name}):OwnedRule=>({rule,index,live:true,record:{id,name,type:'spell',file:'spells',parentId:null,publication:{title:'',license:'ORC',remaster:true},system:{actionType:{value:'passive'},rules:[]}}}))]:own;
}
/** Check rules of every passive source this player character owns: exact feat
 * identities plus the class features its class and level always grant. */
function passiveRules(owner:OwnedCheckOwner):readonly OwnedRule[]{
 if(owner.side==='enemy')return creatureRules(owner);
 if(owner.side!==undefined&&owner.side!=='pc'||owner.masterCombatantId)return [];
 const feats=owner.feats??noFeats,key=JSON.stringify([owner.className,owner.level,owner.playerSubclass,owner.playerSpecials,owner.playerAncestry??owner.ancestry,owner.playerHeritage??owner.heritage,owner.subclass,owner.specials,owner.versatileChoices,ownerFormulaFacts(owner)]);
 const cache=memo.get(feats)??memo.set(feats,new Map()).get(feats)!;
 const hit=cache.get(key);if(hit)return hit;
 const mandatory=owner.className&&owner.level!==undefined?acquiredClassFeatureEdges(owner.className,owner.level).flatMap(e=>passiveClassEdgeFeat(e)??[]):[];
 const seen=new Set<string>(),out:OwnedRule[]=[];
 const add=(record:SourceRecord,choices:SavedCopyChoices|undefined,again:boolean)=>{
  for(const [index,published] of record.system.rules.entries()){
   const rule=Object.hasOwn(printedRules,record.id+'/rule:'+index)?{...published,...printedRules[record.id+'/rule:'+index]}:published;
   if(rule.ignored===true||!kinds.has(String(rule.key))||again&&!choices!.reads(rule))continue;
   const written=choices?choices.written(rule):rule;
   if(written)out.push({rule:written,index,record,choices});
  }
 };
 for(const feat of [...feats,...mandatory]){
  const found=verifiedOwnedRecord(owner,feat);
  if(!found||'code' in found||!ancestryHolds(owner,feat))continue;
  const record=found.record,choices=savedCopyChoices(record,feat.extra),copy=record.id+' '+feat.extra;
  // A feat taken again for another choice adds only what that choice changes.
  const again=seen.has(record.id);
  if(again&&(!choices||!feat.extra||seen.has(copy)))continue;
  seen.add(record.id).add(copy);
  // A background has no action type: what it gives is always on.
  if(!(record.type==='feat'&&record.system.actionType.value==='passive'||record.type==='background')||record.parentId||!['ORC','OGL'].includes(record.publication?.license))continue;
  add(record,choices,again);
 }
 for(const record of originRecords(owner)){
  if(seen.has(record.id)||record.system.actionType.value!=='passive'&&record.type!=='heritage')continue;
  seen.add(record.id);
  add(record,originChoices(record,owner),false);
 }
 cache.set(key,out);
 return out;
}
/** How often the owned feats of every action type raise one shared counter,
 * such as the number of feats from an archetype. */
function counter(owner:OwnedCheckOwner,path:string):number{
 return (owner.feats??[]).reduce((n,feat)=>{
  const found=verifiedOwnedRecord(owner,feat);
  if(!found||'code' in found)return n;
  return n+found.record.system.rules.reduce((sum,r)=>sum+(r.ignored!==true&&r.key==='ActiveEffectLike'&&r.mode==='add'&&r.path===path&&typeof r.value==='number'&&!r.predicate?r.value:0),0);
 },0);
}
/** The value that owned rules write into a shared flag, such as the size of a
 * barbarian's Raging Resistance; an upgrade counts when it is larger. */
function flagValue(owner:OwnedCheckOwner,path:string):string|undefined{
 const written=ownedRules(owner).filter(r=>r.rule.key==='ActiveEffectLike'&&r.rule.path===path&&['override','upgrade'].includes(String(r.rule.mode))&&holds(r,owner,standing)===true).map(r=>'('+String(r.rule.value)+')');
 return written.length?written.reduce((a,b)=>'max('+a+','+b+')'):undefined;
}
/** Writes the owner's counters, condition values and Constitution modifier
 * into a formula. A path nobody states stays, and the formula stays unknown. */
function stated(owner:OwnedCheckOwner,value:unknown):unknown{
 if(typeof value!=='string')return value;
 const conditions=owner.conditions??owner.persistentConditions;
 return value.replace(/@actor\.(flags\.system\.[A-Za-z.]+)/g,(_,path:string)=>flagValue(owner,path)??String(counter(owner,path)))
  .replace(/@actor\.conditions\.([a-z-]+)\.badge\.value/g,(all,name:string)=>conditions?String(conditions.reduce((n,c)=>slugify(c.name)===name?Math.max(n,c.value??1):n,0)):all)
  .replace(/@actor\.(?:system\.)?abilities\.con\.mod/g,all=>Number.isSafeInteger(owner.playerAttributes?.con)?'('+owner.playerAttributes!.con+')':all);
}
export interface OwnedLiveRule {
 rule:Rule;
 /** Source document and rule position, for reviewed lists. */
 id:string;name:string;live?:true;
 selectors:readonly unknown[];
 number:(value:unknown)=>number|undefined;
 /** Truth of a further statement of the same rule, such as a definition. */
 states:(predicate:unknown)=>boolean|undefined;
}
/** Rules of one element kind whose whole predicate is known and true, with
 * the selectors a saved choice supplies and a reader for its numbers. */
export function ownedStandingRules(owner:OwnedCheckOwner,key:string,check:OwnedCheck=standing):OwnedLiveRule[]{
 return ownedRules(owner).filter(r=>r.rule.key===key&&holds(r,owner,check)===true).map(r=>({rule:r.rule,id:r.record.id,name:r.record.name,...(r.live?{live:true as const}:{}),
  selectors:selectors(r.rule),number:value=>settledValue(r,owner,stated(owner,value)),states:p=>truth(p,owner,r.choices?{...check,choices:r.choices}:check)}));
}
/** Rules that a feat publishes behind an option its own action turns on. The
 * caller is that action: nothing here assumes the option is on otherwise. */
export function ownedActivatedRules(owner:OwnedCheckOwner,id:string,check:OwnedCheck):OwnedLiveRule[]|undefined{
 const found=(owner.feats??[]).filter(f=>ancestryHolds(owner,f)).map(f=>verifiedOwnedRecord(owner,f)).find(f=>f&&!('code' in f)&&f.id===id);
 if(!found||'code' in found)return undefined;
 const {record}=found;
 const options=record.system.rules.flatMap(r=>r.key==='RollOption'&&r.ignored!==true&&r.toggleable===true&&typeof r.option==='string'?[r.option]:[]);
 const active:OwnedCheck={...check,active:new Set([...options,...check.active??[]])};
 return record.system.rules.flatMap((rule,index)=>{
  const r:OwnedRule={rule,index,record};
  // Only what the option turns on: a standing rule has its own route.
  if(rule.ignored===true||rule.key==='RollOption'||![...active.active!].some(o=>JSON.stringify(rule.predicate??[]).includes(JSON.stringify(o)))||holds(r,owner,active)!==true)return [];
  return [{rule,id:record.id,name:record.name,selectors:selectors(rule),states:(p:unknown)=>truth(p,owner,active),
   number:(value:unknown)=>settledValue(r,owner,stated(owner,typeof value==='string'&&check.weaponDice?value.replace(/@weapon\.system\.damage\.dice/g,String(check.weaponDice)):value))}];
 });
}
/** Source-owned MAP alternatives, scoped to the actual attack and weapon.
 * A missing fact never grants a penalty reduction. */
export function ownedAttackMapCandidates(owner:OwnedCheckOwner,weapon:WeaponAttack,finisher:boolean):MAPCandidate[]{
 const check:OwnedCheck={kind:'skill',statistic:'athletics',weapon,finisher};
 return ownedRules(owner).flatMap(r=>{
  const rule=r.rule;
  if(rule.key!=='MultipleAttackPenalty'||isDniFeat(r.record.name,r.record.id)||!only(rule,['key','selector','predicate','value','ignored'])||
   rule.selector!=='attack'||holds(r,owner,check)!==true)return [];
  const penalty=settledValue(r,owner,rule.value);
  return penalty!==undefined&&penalty<0?[{sourceId:r.record.id+'/rule:'+r.index,penalty}]:[];
 });
}
/** Typed damage modifiers of one Strike, with adjustments of the same slug. */
export function ownedStrikeModifiers(owner:OwnedCheckOwner,check:OwnedCheck,selectorsHeld:readonly string[],sources:ReadonlySet<string>):NumericModifier[]{
 return ownedModifiers(owner,check,ownedRules(owner).filter(r=>(r.live||sources.has(r.record.id))&&list(r.rule.selector).some(x=>selectorsHeld.includes(String(x)))));
}
const domains=(check:OwnedCheck):readonly string[]=>check.initiative?['initiative',...domains({...check,initiative:undefined})]:check.kind==='save'?['saving-throw',check.statistic]:
 check.kind==='defense'&&check.statistic==='perception'?['perception-dc']:
 check.kind==='defense'?['saving-throw',check.statistic,check.statistic+'-dc']:
 check.kind==='ac'?['ac']:
 check.kind==='perception'?['perception','perception-check','check']:
 check.statistic==='lore'?['lore','lore-skill-check','skill-check','check']:[check.statistic,check.statistic+'-check','skill-check','check'];
const selectors=(rule:Rule)=>list(rule.selector??rule.selectors);
const reaches=(r:OwnedRule,check:OwnedCheck)=>{
 const names=domains(check);
 return selectors(r.rule).some(s=>typeof s==='string'&&names.includes(s));
};
const only=(rule:Rule,fields:readonly string[])=>Object.keys(rule).every(k=>fields.includes(k));
const sourceOf=(r:SourceRecord):RuleSource=>({id:r.id,kind:r.type==='spell'?'spell':'feat',name:r.name,edition:r.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+ownedInventoryRevision+':'+r.file});
const modes=['add','subtract','multiply','upgrade','downgrade','override'];
/** Settles a literal or owner-formula value through the shared handlers. */
function settledValue(r:OwnedRule,owner:OwnedCheckOwner,value:unknown):number|undefined{
 if(typeof value==='number')return Number.isSafeInteger(value)?value:undefined;
 if(!admissibleOwnedValue(value))return undefined;
 const element:RuleElement={id:r.record.id+'/rule:'+r.index,source:sourceOf(r.record),type:'FlatModifier',data:{selector:'owned-value',type:'untyped',value:value as string}};
 const context:RuleContext={actorId:owner.id,targetIds:[],actionId:'owned-value',source:{id:'owned-value',kind:'basic',name:'Owned value'},traits:{},options:[],facts:ownerFormulaFacts(owner)};
 return registry.collect([element],context).modifiers[0]?.value;
}
/** The level a running spell adds to an untrained check, such as Honeyed Words' to Lie. */
export function liveUntrainedLevel(owner:OwnedCheckOwner,check:OwnedCheck):number{
 return Math.max(0,...ownedRules(owner).flatMap(r=>r.live&&r.rule.key==='FlatModifier'&&r.rule.type==='proficiency'&&reaches(r,check)&&holds(r,owner,check)===true?settledValue(r,owner,r.rule.value)??[]:[]));
}
/** Conditional typed bonuses and penalties. Unconditional ones are already in
 * the sheet total and are never added again. Same-type bonuses do not stack,
 * so a feat that also has a native rule still counts once. */
export function ownedCheckModifiers(owner:OwnedCheckOwner,check:OwnedCheck):NumericModifier[]{
 return ownedModifiers(owner,check,ownedRules(owner).filter(r=>(r.rule.key==='FlatModifier'||r.rule.key==='AdjustModifier')&&reaches(r,check)).filter(r=>r.rule.key!=='FlatModifier'||outsideSheetTotal(r.record.id)||Array.isArray(r.rule.predicate)&&r.rule.predicate.length>0));
}
/** Board-derived toggles for published conditional defenses. Foundry supplies
 * the modifiers and selectors; the board supplies the live option, never an
 * invented feat, cached condition, or guessed toggle from the ability name. */
export function spatialCreatureCheckModifiers(owner:Combatant,check:OwnedCheck,state:readonly Combatant[],unblocked:(a:Combatant,b:Combatant)=>boolean,area=false):NumericModifier[]{
 if(owner.side!=='enemy'||owner.defeated)return [];
 const records=creatureRuleRecords(owner).filter(record=>
  !isDniEmbeddedAbility(record.id.split('/item:')[0],record.name)&&
  record.system.rules.some(r=>r.key==='RollOption'&&r.option==='formation'&&r.toggleable===true&&r.ignored!==true));
 if(!records.length)return [];
 // The pinned formation toggle means adjacent to at least two OTHER allies.
 // Only distinct, present combatants count; movement recomputes this each roll.
 const adjacent=new Set(state.filter(a=>a.id!==owner.id&&a.side===owner.side&&!a.defeated&&!a.mergedFamiliar&&
  creatureDistanceFt(owner,a)<=5&&unblocked(owner,a)).map(a=>a.id));
 if(adjacent.size<2)return [];
 const sources=new Set(records.map(r=>r.id));
 const active=new Set([...check.active??[],'formation',...(area?['area-effect']:[])]);
 return ownedModifiers(owner,{...check,active},creatureRules(owner).filter(r=>sources.has(r.record.id)&&reaches(r,check)&&
  Array.isArray(r.rule.predicate)&&r.rule.predicate.includes('formation')));
}
function ownedModifiers(owner:OwnedCheckOwner,check:OwnedCheck,rules:readonly OwnedRule[]):NumericModifier[]{
 return rules.flatMap(r=>{
  const {rule}=r;
  if(rule.key!=='FlatModifier'||!only(rule,['key','selector','type','value','predicate','slug','label','hideIfDisabled','ignored'])||
   !(['circumstance','status','item'].includes(String(rule.type))||rule.type===undefined&&owner.side==='enemy')||holds(r,owner,check)!==true)return [];
  const value=settledValue(r,owner,stated(owner,rule.value));
  if(!value)return [];
  const modifier:NumericModifier={source:owner.side==='enemy'?r.record.id+'/rule:'+r.index:r.record.id,type:(rule.type??'untyped') as NumericModifier['type'],value};
  const adjusting=typeof rule.slug==='string'?rules.filter(a=>a.rule.key==='AdjustModifier'&&a.rule.slug===rule.slug):[];
  const adjustments:NumericModifierAdjustment[]=[];
  for(const a of adjusting){
   const applies=holds(a,owner,check);
   if(applies===false)continue;
   const amount=settledValue(a,owner,a.rule.value);
   // An adjustment nobody can settle leaves the bonus unknown.
   if(applies===undefined||amount===undefined||!modes.includes(String(a.rule.mode)))return [];
   adjustments.push({id:a.record.id+'/rule:'+a.index,priority:0,target:{source:modifier.source},mode:a.rule.mode,value:amount,reason:a.record.name} as NumericModifierAdjustment);
  }
  return adjustments.length?adjustNumericModifiers([modifier],adjustments).candidates.map(m=>({source:m.source,type:m.type,value:m.value})):[modifier];
 });
}
const ladder:readonly DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
function shifted(adjustment:unknown,degree:DegreeOfSuccess):DegreeOfSuccess|undefined{
 if(!adjustment||typeof adjustment!=='object')return undefined;
 const change=(adjustment as Record<string,unknown>)[degree]??(adjustment as Record<string,unknown>).all,at=ladder.indexOf(degree);
 switch(change){
  case 'one-degree-better':return ladder[Math.min(3,at+1)];
  case 'one-degree-worse':return ladder[Math.max(0,at-1)];
  case 'two-degrees-better':return ladder[Math.min(3,at+2)];
  case 'two-degrees-worse':return ladder[Math.max(0,at-2)];
  case 'to-critical-success':return 'criticalSuccess';
  case 'to-success':return 'success';
  case 'to-failure':return 'failure';
  case 'to-critical-failure':return 'criticalFailure';
  default:return undefined;
 }
}
/** The degree owned rules turn the rolled degree into. Changes read the
 * original roll and never build on each other; the best one stands, except
 * that a published drawback applies when nothing improves the result. */
export function ownedCheckDegree(owner:OwnedCheckOwner,check:OwnedCheck,rolled:DegreeOfSuccess):{degree:DegreeOfSuccess;source?:string}{
 let best:{degree:DegreeOfSuccess;source?:string}={degree:rolled};
 for(const r of ownedRules(owner)){
  if(r.rule.key!=='AdjustDegreeOfSuccess'||!only(r.rule,['key','selector','adjustment','predicate','type','ignored','outcome'])||!reaches(r,check)||
   holds(r,owner,check)!==true)continue;
  const degree=shifted(r.rule.adjustment,rolled);
  if(degree===undefined||degree===rolled)continue;
  const better=ladder.indexOf(degree)>ladder.indexOf(rolled),bestBetter=ladder.indexOf(best.degree)>ladder.indexOf(rolled);
  if(best.source===undefined||better&&(!bestBetter||ladder.indexOf(degree)>ladder.indexOf(best.degree)))best={degree,source:r.record.id};
 }
 return best;
}
/** A rolled skill check whose native changes are already settled: owned rules
 * read the original roll, and only when nothing else changed it. */
export function ownedSkillDegree(owner:OwnedCheckOwner,statistic:SkillKey,action:string,rolled:DegreeOfSuccess,settled=rolled,target?:{traits?:readonly string[];level?:number}):DegreeOfSuccess{
 return settled!==rolled?settled:ownedCheckDegree(owner,{kind:'skill',statistic,action,rank:owner.skillRanks?.[statistic],targetTraits:target?.traits,targetLevel:target?.level},rolled).degree;
}
/** The same changes for a consumer that settles a list of adjustments, best
 * starting result first so that one change never feeds the next. A row the
 * consumer already has for a starting result is kept as it is, and so are
 * `settled` sources, whose own rows read more of the printed text. */
export function withOwnedDegrees(owner:OwnedCheckOwner,check:OwnedCheck,existing:readonly DegreeAdjustment[],settled:ReadonlySet<string>=new Set()):DegreeAdjustment[]{
 const added=[...ladder].reverse().flatMap<DegreeAdjustment>(from=>{
  const {degree,source}=ownedCheckDegree(owner,check,from);
  return source&&!settled.has(source)&&!existing.some(a=>a.from===undefined||a.from===from)?[{source,from,to:degree}]:[];
 });
 if(!added.length)return [...existing];
 const at=(a:DegreeAdjustment)=>a.from===undefined?-1:ladder.indexOf(a.from);
 return [...existing,...added].sort((a,b)=>at(b)-at(a));
}
