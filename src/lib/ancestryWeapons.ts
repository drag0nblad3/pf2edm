/** Native builder weapon proficiency; imported attack totals are authoritative. */
import type {ImportedFeat,ProficiencyRank,WeaponAttack,WeaponGroup} from '../types/pf2e';
import {getClassProgressionProfile, getWeaponSpecializationBonus} from './pf2eClassProgression';
import {hasAncestryFeat,hasAncestryWeaponFamiliarity} from './ancestryFeats';
export type WeaponCategory='simple'|'martial'|'advanced'|'unarmed';
type Named=Pick<ImportedFeat,'name'>;
type WeaponDef=Pick<WeaponAttack,'name'|'traits'|'group'>&{category:WeaponCategory;rarity?:string};
export function familiarWeaponCategory(weapon:WeaponDef,feats:readonly Named[]):WeaponCategory{
 if(!hasAncestryWeaponFamiliarity(feats,weapon))return weapon.category;
 return weapon.category==='advanced'?'martial':weapon.category==='martial'?'simple':weapon.category;
}
export function nativeWeaponAccess(weapon:WeaponDef,feats:readonly Named[],gmAccess=false):boolean{
 if(!weapon.rarity||weapon.rarity==='common'||gmAccess)return true;
 if(weapon.rarity!=='uncommon')return false;
 // Familiarity provides access only to uncommon weapons of the matching ancestry,
 // except Gnome Weapon Familiarity explicitly provides access to the kukri.
 if(weapon.name.toLowerCase()==='kukri'&&hasAncestryFeat(feats,'Gnome Weapon Familiarity'))return true;
 return hasAncestryWeaponFamiliarity(feats,weapon)&&weapon.traits.some(t=>['elf','dwarf','gnome','goblin','halfling','orc','catfolk','kobold'].includes(t.toLowerCase()));
}
const MARTIAL_CLASSES=new Set(['fighter','barbarian','bard','champion','ranger','rogue','magus','swashbuckler','investigator','thaumaturge']);
const EARLY_EXPERT=new Set(['barbarian','champion','ranger','rogue','magus','swashbuckler','investigator','thaumaturge','monk']);
export function classCategoryRank(className:string,subclass:string,category:WeaponCategory,level:number,group:WeaponGroup,chosenGroup?:WeaponGroup):ProficiencyRank{
 const cls=className.toLowerCase(),warpriest=cls==='cleric'&&/warpriest/i.test(subclass);
 if(cls==='fighter'){
  const chosen=group===chosenGroup;
  if(category==='advanced')return level>=19?6:level>=13?(chosen?6:4):level>=5&&chosen?4:2;
  return level>=19?8:level>=13?(chosen?8:6):level>=5&&chosen?6:4;
 }
 if(category==='advanced'||(category==='martial'&&!MARTIAL_CLASSES.has(cls)&&!warpriest))return 0;
 // Levels 1–5 are source-audited. Use existing class progression beyond that range,
 // but do not apply the Summoner's eidolon-only upgrade to its own Strikes.
 const prof=getClassProgressionProfile(className);
 const bumps=EARLY_EXPERT.has(cls)?prof.weaponBumpLevels.filter(l=>l>=5):['summoner','kineticist'].includes(cls)?[11]:prof.weaponBumpLevels.filter(l=>l>5);
 return Math.min(8,2+2*bumps.filter(l=>l<=level).length) as ProficiencyRank;
}
export function nativeWeaponRank(className:string,subclass:string,level:number,weapon:WeaponDef,feats:readonly Named[],chosenGroup?:WeaponGroup):ProficiencyRank{
 const base=classCategoryRank(className,subclass,weapon.category,level,weapon.group,chosenGroup);
 const familiar=classCategoryRank(className,subclass,familiarWeaponCategory(weapon,feats),level,weapon.group,chosenGroup);
 const floor=weapon.category!=='unarmed'&&level>=11&&hasAncestryFeat(feats,'Martial Experience')?2:0;
 return Math.max(base,familiar,floor) as ProficiencyRank;
}
export function nativeWeaponProficiencyBonus(rank:ProficiencyRank,level:number,feats:readonly Named[]=[],category?:WeaponCategory){return rank>0?level+rank:level>=5&&category!==undefined&&category!=='unarmed'&&hasAncestryFeat(feats,'Martial Experience')?level:0;}
export function ancestryWeaponLevelDelta(className:string,subclass:string,from:number,to:number,weapon:WeaponAttack,feats:readonly Named[],group?:WeaponGroup){
 if(weapon.profRank===undefined||!weapon.category)return undefined;
 const rank=nativeWeaponRank(className,subclass,to,{...weapon,category:weapon.category},feats,group);
 return {profRank:rank,attackDelta:nativeWeaponProficiencyBonus(rank,to,feats,weapon.category)-nativeWeaponProficiencyBonus(weapon.profRank,from,feats,weapon.category),
 damageDelta:getWeaponSpecializationBonus(className,to,rank)-getWeaponSpecializationBonus(className,from,weapon.profRank)};
}
