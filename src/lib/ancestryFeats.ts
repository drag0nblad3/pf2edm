import type { ImportedFeat, SkillKey, ProficiencyRank, AttributeKey, WeaponAttack } from '../types/pf2e';
import {normalizeRulesName,lookupCompendiumFeat,listCompendiumFeats} from './pf2eRulesCompendium';
import type {InnateTradition} from './ancestryEffects';
import {resolveSpellEntry} from './pf2eCompendium';
type Named=Pick<ImportedFeat,'name'>;
export const hasAncestryFeat=(feats:readonly Named[]|undefined,name:string)=>!!feats?.some(f=>normalizeRulesName(f.name)===normalizeRulesName(name));
const LORE:Record<string,{name:string;skills:SkillKey[]}>={
 'Dwarven Lore':{name:'Dwarf Lore',skills:['crafting','religion']},'Elven Lore':{name:'Elf Lore',skills:['arcana','nature']},
 'Goblin Lore':{name:'Goblin Lore',skills:['nature','stealth']},'Halfling Lore':{name:'Halfling Lore',skills:['acrobatics','stealth']},
 'Orc Lore':{name:'Orc Lore',skills:['athletics','survival']},'Catfolk Lore':{name:'Catfolk Lore',skills:['acrobatics','survival']},
 'Kobold Lore':{name:'Kobold Lore',skills:['stealth','thievery']},'Leshy Lore':{name:'Leshy Lore',skills:['nature','stealth']}
};
export function ancestryLoreGrants(feats:readonly Named[],level:number,int:number){
 const profRank:ProficiencyRank=level>=15?8:level>=7?6:level>=3?4:2;
 return Object.entries(LORE).flatMap(([source,info])=>hasAncestryFeat(feats,source)?[{...info,source,profRank,modifier:int+level+profRank}]:[]);
}
export function ancestryTrainingPlan(base:Iterable<SkillKey>,heritage:Iterable<SkillKey>,lore:Iterable<SkillKey>){
 const locked=new Set(base);let replacements=0;
 for(const skill of [...heritage,...lore]){if(locked.has(skill))replacements++;else locked.add(skill);}
 return {locked,replacements};
}
export const CHOICE_KINDS=['Natural Ambition','General Training','Otherworldly Magic','First World Magic'] as const;
export type AncestryChoiceKind=typeof CHOICE_KINDS[number];
export type AncestryChoices=Partial<Record<AncestryChoiceKind,string>>;
export const ancestryChoiceKinds=(feats:readonly Named[])=>CHOICE_KINDS.filter(k=>hasAncestryFeat(feats,k));
export function ancestryChoiceTradition(kind:AncestryChoiceKind,wellspring?:InnateTradition):InnateTradition|undefined{
 return kind==='Otherworldly Magic'?'arcane':kind==='First World Magic'?wellspring??'primal':undefined;
}
export function bonusFeatOptions(kind:AncestryChoiceKind,cls:string){
 return listCompendiumFeats(f=>f.l===1&&!f.t.includes('archetype')&&(kind==='Natural Ambition'?f.c==='class'&&f.t.includes(cls.toLowerCase()):kind==='General Training'?f.t.includes('general'):false));
}
export function resolveBonusFeat(kind:AncestryChoiceKind,choice:string|undefined,cls:string){
 const f=choice?lookupCompendiumFeat(choice):null;
 return f&&bonusFeatOptions(kind,cls).some(o=>o.n===f.n)?f:null;
}
export function buildAncestryCaster(kind:AncestryChoiceKind,choice:string,tradition:InnateTradition,level:number,cha:number,rank:ProficiencyRank){
 const attackBonus=level+Math.max(2,rank)+cha;
 return {name:kind+' (Innate)',tradition,castingType:'innate' as const,ability:'cha' as const,attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},spells:[resolveSpellEntry(choice,0,tradition,level,false,true)]};
}
export const ancestrySpeedBonus=(f:readonly Named[])=>hasAncestryFeat(f,'Nimble Elf')?5:0;
export const ancestryEncumberedPenalty=(f?:readonly Named[])=>hasAncestryFeat(f,'Unburdened Iron')?5:10;
export const ancestryFrightenedDecay=(v:number,f?:readonly Named[])=>Math.max(0,v-(hasAncestryFeat(f,'Dwarven Doughtiness')?2:1));
export const ancestryEmotionSaveBonus=(f:readonly Named[]|undefined,emotion:boolean)=>emotion&&hasAncestryFeat(f,'Forlorn')?1:0;
export function buildAncestryFeatWeapons(feats:readonly Named[],level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,spec:number,thief=false):WeaponAttack[]{
 const out:WeaponAttack[]=[];
 const add=(id:string,name:string,die:number,damageType:string,traits:string[],range?:number)=>{
  const finesse=traits.includes('finesse');
  out.push({id:'ancestry-feat-'+id,name,group:range?'other':'brawling',attackBonus:(range?mods.dex:finesse?Math.max(mods.str,mods.dex):mods.str)+(rank?level+rank:0),damageDice:1,damageDie:die,damageBonus:(range?0:thief&&finesse?mods.dex:mods.str)+spec,damageType,traits:['unarmed',...traits],propertyRunes:[],isRanged:!!range,rangeIncrementFt:range,reachFt:5,reload:0,loaded:true});
 };
 if(hasAncestryFeat(feats,'Tusks (Orc)')||hasAncestryFeat(feats,'Tusks'))add('tusks','Tusks',6,'piercing',['finesse']);
 if(hasAncestryFeat(feats,'Saber Teeth'))add('saber-teeth','Jaws',6,'piercing',[]);
 if(hasAncestryFeat(feats,'Seedpod'))add('seedpod','Seedpod',4,'bludgeoning',['manipulate'],30);
 return out;
}
export function ancestryWeaponCriticalSpecialization(feats:readonly Named[]|undefined,level:number,weapon:Pick<WeaponAttack,'name'|'traits'>){
 if(level<5)return false;
 const name=normalizeRulesName(weapon.name).replace(/^\+\d+\s+/,'').replace(/^(greater |major )?striking /,'');
 const traits=weapon.traits.map(normalizeRulesName);
 return ([['Elven Weapon Familiarity','elf',['longbow','composite longbow','rapier','shortbow','composite shortbow']],['Catfolk Weapon Familiarity','catfolk',['kama','kukri','scimitar','sickle']]] as [string,string,string[]][]).some(([feat,trait,names])=>hasAncestryFeat(feats,feat)&&(traits.includes(trait)||names.includes(name)));
}
