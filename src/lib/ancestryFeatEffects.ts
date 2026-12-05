import { ancestryIdentity, matchesAncestryFeat } from './ancestryFeatSlots';
import { ALL_SKILLS } from './pf2eRules';
import { getClassWeaponRank, type WeaponProficiencyCategory } from './pf2eClassProgression';
import type { ImportedFeat, SkillKey, ProficiencyRank, AttributeKey, WeaponAttack, SpellcasterProfile, WeaponGroup, Combatant } from '../types/pf2e';
import { heritageCantripOptions, resolveHeritageMagic, type HeritageMagicChoice } from './ancestryHeritageRules';
import { resolveSpellEntry } from './pf2eCompendium';
import { normalizeRulesName, listCompendiumFeats, lookupCompendiumFeat } from './pf2eRulesCompendium';
/** Native builder grants require an assigned ancestry acquisition. No source
 * approval is inferred from a display name on an arbitrary imported sheet. */
export const hasNativeAncestryFeat=(feats:readonly ImportedFeat[],name:string)=>
  feats.some(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)===normalizeRulesName(name));
/** A player-defined Lore subcategory; not a substitute for another ordinary skill.
 * Topic breadth is adjudicated by the GM. The chosen string is persisted on
 * the ancestry acquisition so advancement does not need a transient draft. */
export function normalizeObsessionLore(choice?:string):string|undefined{
 if(typeof choice!=='string')return undefined;
 const topic=choice.trim().replace(/\s+/g,' ').replace(/\s+Lore$/i,'').trim();
 if(!topic||topic.length>60||/^lore$/i.test(topic)||ALL_SKILLS.some(s=>normalizeRulesName(s.label)===normalizeRulesName(topic)||s.key===normalizeRulesName(topic)))return undefined;
 return topic+' Lore';
}
export function resolveGnomeObsession(feats:readonly ImportedFeat[],choice:string|undefined,existingLore:readonly string[]):string|undefined{
 if(!hasNativeAncestryFeat(feats,'Gnome Obsession'))return undefined;
 const name=normalizeObsessionLore(choice);
 return name&&!existingLore.some(l=>normalizeRulesName(l)===normalizeRulesName(name))?name:undefined;
}
/** Explicit opt-in Assurance result, excluding ability and other modifiers.
 * A live Lore check caller must choose this instead of rolling; it is not a
 * global minimum or a bonus to ordinary skill checks. */
export function gnomeObsessionAssurance(feats:readonly ImportedFeat[],lores:readonly {name:string;profRank:ProficiencyRank}[],level:number,topic:string):number|undefined{
 const name=normalizeObsessionLore(topic);
 const root=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)==='gnome obsession');
 const key=normalizeRulesName(name??'');
 if(!name||!root||normalizeRulesName(root.extra??'')!==key||!Number.isSafeInteger(level)||level<1||level>20)return undefined;
 if(!feats.some(f=>f.slot==='Gnome Obsession grant'&&normalizeRulesName(f.name)==='assurance'&&normalizeRulesName(f.extra??'')===key))return undefined;
 const lore=lores.find(l=>normalizeRulesName(l.name)===key);
 return lore&&[2,4,6,8].includes(lore.profRank)?10+level+lore.profRank:undefined;
}
const loreRows:readonly {feat:string;name:string;skills:readonly SkillKey[]}[]=[
  {feat:'Dwarven Lore',name:'Dwarf Lore',skills:['crafting','religion']},
  {feat:'Elven Lore',name:'Elf Lore',skills:['arcana','nature']},
  {feat:'Goblin Lore',name:'Goblin Lore',skills:['nature','stealth']},
  {feat:'Halfling Lore',name:'Halfling Lore',skills:['acrobatics','stealth']},
  {feat:'Orc Lore',name:'Orc Lore',skills:['athletics','survival']},
  {feat:'Catfolk Lore',name:'Catfolk Lore',skills:['acrobatics','survival']},
  {feat:'Kobold Lore',name:'Kobold Lore',skills:['stealth','thievery']},
  {feat:'Leshy Lore',name:'Leshy Lore',skills:['nature','stealth']},
];
export function ancestryLoreGrants(feats:readonly ImportedFeat[],level:number,int:number){
  const profRank:ProficiencyRank=level>=15?8:level>=7?6:level>=3?4:2;
  const rows=loreRows.filter(r=>hasNativeAncestryFeat(feats,r.feat)).map(r=>({...r,profRank,modifier:int+level+profRank}));
  const obsession=feats.find(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)==='gnome obsession');
  const name=normalizeObsessionLore(obsession?.extra);
  if(name)rows.push({feat:'Gnome Obsession',name,skills:[],profRank,modifier:int+level+profRank});
  return rows;
}
export function ancestryTrainingPlan(base:Iterable<SkillKey>,heritage:readonly SkillKey[],feats:readonly ImportedFeat[]){
 const locked=new Set(base);
 // A duplicate fixed heritage training grant has no published substitute in
 // the supported heritage cohort; only explicit Lore replacements count.
 for(const s of heritage)locked.add(s);
 let replacements=0;
 for(const lore of ancestryLoreGrants(feats,1,0))for(const skill of lore.skills){
   if(locked.has(skill))replacements++;else locked.add(skill);
 }
 return {locked,replacements,extraNaturalSkillPicks:hasNativeAncestryFeat(feats,'Natural Skill')?2:0};
}
export function mergeAncestryLores(base:readonly {name:string;modifier:number;profRank:ProficiencyRank}[],feats:readonly ImportedFeat[],level:number,int:number){
 const out=base.map(l=>({...l}));
 for(const grant of ancestryLoreGrants(feats,level,int)){
   const previous=out.find(l=>normalizeRulesName(l.name)===normalizeRulesName(grant.name));
   if(previous){if(previous.profRank<grant.profRank){previous.profRank=grant.profRank;previous.modifier=grant.modifier;}}
   else out.push({name:grant.name,profRank:grant.profRank,modifier:grant.modifier});
 }
 return out;
}
type StrikeSpec={id:string;name:string;die:number;type:string;traits:string[];range?:number};
const strikeRows:readonly {feats:readonly string[];strike:StrikeSpec}[]=[
 {feats:['Tusks (Orc)','Tusks'],strike:{id:'tusks',name:'Tusks',die:6,type:'piercing',traits:['finesse','unarmed']}},
 {feats:['Saber Teeth'],strike:{id:'saber-teeth',name:'Jaws',die:6,type:'piercing',traits:['unarmed']}},
 {feats:['Seedpod'],strike:{id:'seedpod',name:'Seedpod',die:4,type:'bludgeoning',traits:['manipulate','unarmed'],range:30}},
];
export function ancestryFeatWeapons(feats:readonly ImportedFeat[],level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,spec:number,thief=false):WeaponAttack[]{
 return strikeRows.filter(r=>r.feats.some(n=>hasNativeAncestryFeat(feats,n))).map(({strike:s})=>{
  const finesse=s.traits.includes('finesse'),attribute=s.range||finesse&&mods.dex>mods.str?'dex':'str';
  return {id:'ancestry-feat-'+s.id,name:s.name,group:s.range?'other':'brawling',attackBonus:mods[attribute]+(rank?level+rank:0),attackAttribute:attribute,
   potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true},handsRequired:0,attackHands:0,
   damageDice:1,damageDie:s.die,damageBonus:(s.range?0:thief&&finesse?mods.dex:mods.str)+spec,damageType:s.type,
   propertyRunes:[],isRanged:!!s.range,rangeIncrementFt:s.range,reachFt:5,reload:0,loaded:true,traits:[...s.traits]};
 });
}

/** A first-level General Training choice grants a separate feat. Restrict this
 * first port to common feats with no published prerequisites; choices needing
 * chronological skill/ability/feat proof remain GM-adjudicated. */
export function generalTrainingOptions(owned:readonly string[]){
 const keys=new Set(owned.map(normalizeRulesName));
 return listCompendiumFeats(f=>f.l===1&&f.t.includes('general')&&!f.t.includes('archetype')&&
   !f.pre&&(!f.ra||f.ra==='common')&&!keys.has(normalizeRulesName(f.n))).sort((a,b)=>a.n.localeCompare(b.n));
}
export function resolveGeneralTraining(feats:readonly ImportedFeat[],choice?:string){
 if(!hasNativeAncestryFeat(feats,'General Training')||!choice)return undefined;
 const hit=lookupCompendiumFeat(choice);
 return hit&&generalTrainingOptions(feats.map(f=>f.name)).some(f=>f.n===hit.n)?hit:undefined;
}
export const ancestryMagicFeats=['Otherworldly Magic','First World Magic'] as const;
export type AncestryMagicFeat=typeof ancestryMagicFeats[number];
export type AncestryMagicChoices=Partial<Record<AncestryMagicFeat,string>>;
export function ancestryFeatMagicTradition(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 if(feat==='Otherworldly Magic')return 'arcane' as const;
 const wellspring=heritage==='Wellspring Gnome'?resolveHeritageMagic(ancestry,heritage,heritageChoice):undefined;
 return wellspring?.required&&wellspring.complete?wellspring.tradition:'primal' as const;
}
export function ancestryFeatCantripOptions(feat:AncestryMagicFeat,ancestry:string,heritage:string,heritageChoice?:HeritageMagicChoice){
 return heritageCantripOptions(ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice));
}
export function ancestryFeatInnateCasters(feats:readonly ImportedFeat[],ancestry:string,heritage:string,choices:AncestryMagicChoices|undefined,heritageChoice:HeritageMagicChoice|undefined,level:number,cha:number,rank:ProficiencyRank):SpellcasterProfile[]{
 return ancestryMagicFeats.flatMap(feat=>{
   if(!hasNativeAncestryFeat(feats,feat))return [];
   const tradition=ancestryFeatMagicTradition(feat,ancestry,heritage,heritageChoice);
   const choice=ancestryFeatCantripOptions(feat,ancestry,heritage,heritageChoice).find(s=>normalizeRulesName(s.n)===normalizeRulesName(choices?.[feat]??''));
   if(!choice)return [];
   const attackBonus=level+Math.max(2,rank)+cha;
   return [{name:feat+' (Innate)',tradition,castingType:'innate' as const,ability:'cha' as const,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:[resolveSpellEntry(choice.n,0,tradition,level,false,true)]}];
 });
}

/** Reviewed native weapon familiarity, limited to actual granted feats.
 * The listed familiar weapons are the named exceptions to the ancestry-trait
 * rule. Access/rarity and level-five critical specialization are separate. */
const familiarityRows:readonly {feat:string;trait:string;names:readonly string[]}[]=[
 {feat:'Elven Weapon Familiarity',trait:'elf',names:['longbow','composite longbow','rapier','shortbow','composite shortbow']},
 {feat:'Dwarven Weapon Familiarity',trait:'dwarf',names:['battle axe','battleaxe','pick','warhammer']},
 {feat:'Gnome Weapon Familiarity',trait:'gnome',names:['glaive','kukri']},
 {feat:'Goblin Weapon Familiarity',trait:'goblin',names:[]},
 {feat:'Halfling Weapon Familiarity',trait:'halfling',names:['sling','shortsword']},
 {feat:'Orc Weapon Familiarity',trait:'orc',names:['falchion','greataxe']},
 {feat:'Catfolk Weapon Familiarity',trait:'catfolk',names:['kama','kukri','scimitar','sickle']},
 {feat:'Kobold Weapon Familiarity',trait:'kobold',names:['greatpick','light pick','pick']},
];
type FamiliarWeapon={name:string;category:WeaponProficiencyCategory;group:WeaponGroup;traits:readonly string[]};
export function nativeFamiliarCategory(weapon:FamiliarWeapon,feats:readonly ImportedFeat[]):WeaponProficiencyCategory{
 const name=normalizeRulesName(weapon.name).replace(/^\+\d+\s+/,'').replace(/^(?:major |greater )?striking /,'');
 const traits=new Set(weapon.traits.map(normalizeRulesName));
 const match=familiarityRows.some(row=>hasNativeAncestryFeat(feats,row.feat)&&(row.names.includes(name)||traits.has(row.trait)));
 return !match?weapon.category:weapon.category==='advanced'?'martial':weapon.category==='martial'?'simple':weapon.category;
}
export function nativeAncestryWeaponRank(className:string,level:number,weapon:FamiliarWeapon,feats:readonly ImportedFeat[],selectedGroup?:WeaponGroup,subclass?:string):ProficiencyRank{
 const base=getClassWeaponRank(className,level,weapon.category,weapon.group,selectedGroup,subclass);
 const familiar=getClassWeaponRank(className,level,nativeFamiliarCategory(weapon,feats),weapon.group,selectedGroup,subclass);
 return Math.max(base,familiar) as ProficiencyRank;
}

export interface AncestrySkillChoices {
 heritageSkillChoice?:SkillKey;
 naturalSkillChoices?:readonly SkillKey[];
}
/** Separate recorded choices from ordinary class/background/free training.
 * Every grant must train a distinct, currently untrained skill. A free pick
 * can be reassigned to the ancestry grant, freeing the original budget. */
export function resolveAncestrySkillChoices(ancestry:string,heritage:string,base:ReadonlySet<SkillKey>,feats:readonly ImportedFeat[],choices:AncestrySkillChoices){
 const legal=new Set(ALL_SKILLS.map(s=>s.key)),locked=new Set(base);
 const skilled=ancestryIdentity(ancestry)==='human'&&ancestryIdentity(heritage)==='skilled human';
 const natural=hasNativeAncestryFeat(feats,'Natural Skill');
 const available=(excluding:ReadonlySet<SkillKey>)=>ALL_SKILLS.filter(s=>!excluding.has(s.key));
 const heritageOptions=available(locked);
 const take=(s:SkillKey|undefined)=>{if(!s||!legal.has(s)||locked.has(s))return undefined;locked.add(s);return s;};
 const heritageChoice=skilled?take(choices.heritageSkillChoice):undefined;
 const naturalOptions=available(locked);
 const naturalChoices:SkillKey[]=[];
 if(natural)for(const key of choices.naturalSkillChoices??[]){if(naturalChoices.length>=2)break;const picked=take(key);if(picked)naturalChoices.push(picked);}
 return {locked,skilled,natural,heritageOptions,naturalOptions,heritageChoice,naturalChoices,
  complete:(!skilled||!!heritageChoice)&&(!natural||naturalChoices.length===2)};
}

/** Require the native ancestry acquisition and its legal ancestry identity. */
export function hasDwarfFeat(actor:Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'>,name:string):boolean{
 return actor.side==='pc'&&!!actor.sourceCharacterId&&!!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['dwarf'],actor.playerAncestry,actor.playerHeritage)&&hasNativeAncestryFeat(actor.feats??[],name);
}
export function ancestryFrightenedReduction(actor:Combatant):number{
 return hasDwarfFeat(actor,'Dwarven Doughtiness')?2:1;
}
/** Unburdened Iron reduces ONE nonarmor speed penalty by at most 5 ft.
 * For the currently modeled penalties select the largest; ties are harmless.
 * Armor Speed reduction is not currently modeled in the native builder. */
export function ancestrySpeedPenalties(actor:Combatant,penalties:readonly number[]):number{
 const valid=penalties.map(p=>Math.max(0,p));
 return valid.reduce((n,p)=>n+p,0)-(hasDwarfFeat(actor,'Unburdened Iron')?Math.min(5,Math.max(0,...valid)):0);
}
