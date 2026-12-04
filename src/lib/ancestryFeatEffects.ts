import type { ImportedFeat, SkillKey, ProficiencyRank, AttributeKey, WeaponAttack } from '../types/pf2e';
import { normalizeRulesName } from './pf2eRulesCompendium';
/** Native builder grants require an assigned ancestry acquisition. No source
 * approval is inferred from a display name on an arbitrary imported sheet. */
export const hasNativeAncestryFeat=(feats:readonly ImportedFeat[],name:string)=>
  feats.some(f=>f.category==='Ancestry'&&!!f.slot&&normalizeRulesName(f.name)===normalizeRulesName(name));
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
  return loreRows.filter(r=>hasNativeAncestryFeat(feats,r.feat)).map(r=>({...r,profRank,modifier:int+level+profRank}));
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
