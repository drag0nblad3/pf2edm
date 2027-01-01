import inventory from '../../../data/compendium/owned-rule-inventory.json';
import edges from '../../../data/compendium/class-feature-edges.json';
import {acquiredClassFeatureEdges} from '../../compendium/classFeatureIdentity';
import {ancestryIdentity,ancestrySourceFacts,heritageSourceFacts} from '../../characterSourceFacts';
import {weaponEquipmentSource,weaponUsageHands} from '../../weaponEquipmentFacts';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {deityFavoredWeapons} from './deityWeapons';
import {ownedRecord} from './ownedChoiceGrants';
import {originChoices,originIds,type OriginOwner} from './ownedOriginRules';
import type {OwnedCheck,OwnedCheckOwner} from './ownedCheckRules';

/** Facts of a check beyond its own statistic, for the shared rule reader.
 * Every answer here has three values: undefined means that nobody stated the
 * fact, so a rule that needs it stays silent. */
export interface CheckFacts {
 /** The saving throw is against a hazard. */
 hazard?:boolean;
}
type Truth=boolean|undefined;
export type FactOwner=OwnedCheckOwner&OriginOwner;
const slug=(s:string)=>s.trim().toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const sizes=['Tiny','Small','Medium','Large','Huge','Gargantuan'];
const sizeRank=(size:Combatant['size'])=>{const at=size===undefined?-1:sizes.indexOf(size);return at<0?undefined:at;};
const undead=(traits:readonly string[]|undefined):Truth=>traits?.some(t=>slug(t)==='undead');
/** The heritage's own roll option, such as `tsukumogami-poppet:cold`. Another
 * heritage never sets it; an unanswered choice stays unknown. */
function heritageOption(option:string,owner:FactOwner):Truth{
 const at=option.lastIndexOf(':'),name=option.slice(0,at);
 const source=inventory.records.find(r=>r.id.startsWith('heritages:')&&r.system.rules.some(x=>x.key==='ChoiceSet'&&x.rollOption===name));
 if(at<0||!source)return undefined;
 const ancestry=owner.playerAncestry??owner.ancestry,heritage=owner.playerHeritage??owner.heritage;
 if(!ancestry||!heritage)return undefined;
 if(heritageSourceFacts(ancestry,heritage)?.id!==source.id)return false;
 return originChoices(source,owner)?.states(option);
}
type CheckedWeapon=Pick<WeaponAttack,'name'|'traits'>&Partial<WeaponAttack>;
const weaponBase=(w:CheckedWeapon)=>w.traits?.some(t=>slug(t)==='unarmed')?slug(w.name):weaponEquipmentSource(w as WeaponAttack)?.baseItem;
/** Favored weapons of the deity that the sheet records: a champion's, or the
 * one whose divine font a cleric holds. */
function favoredWeapons(owner:FactOwner):readonly string[]|undefined{
 return deityFavoredWeapons(owner.playerSpecials??owner.specials,owner.spellcasting?.fontAcquisition?.deityId);
}
/** Whether this is a weapon the owner's deity favors; undefined when the sheet doesn't say. */
export function isFavoredWeapon(owner:FactOwner,w:CheckedWeapon):Truth{
 const favored=favoredWeapons(owner),base=weaponBase(w);
 return !favored||base===undefined?undefined:favored.includes(base);
}
export function factTruth(option:string,owner:FactOwner,check:OwnedCheck&CheckFacts):Truth{
 const [head,second,third]=option.split(':');
 const ancestry=owner.playerAncestry??owner.ancestry,heritage=owner.playerHeritage??owner.heritage;
 if(head==='heritage'&&second&&!third||head==='self'&&second==='heritage'){
  const name=third??second;
  if(!ancestry||!heritage)return undefined;
  return originIds(owner).some(id=>id.startsWith('heritages:')&&slug(ownedRecord(id)?.name??'')===name)||slug(heritage)===name;
 }
 if(head==='self'&&second==='ancestry')return ancestry&&ancestrySourceFacts(ancestry)?slug(ancestryIdentity(ancestry))===third:undefined;
 if(head==='feature'&&second){
  if(!owner.className||owner.level===undefined)return undefined;
  if(acquiredClassFeatureEdges(owner.className,owner.level).some(e=>slug(e.sourceName)===second)||originIds(owner).some(id=>slug(ownedRecord(id)?.name??'')===second))return true;
  // A later feature of the same class is not there yet; one nobody maps is unknown.
  return edges.records.some(e=>slug(e.className)===slug(owner.className!)&&slug(e.sourceName)===second)?false:undefined;
 }
 if(head==='skill'&&/^skill:[a-z]+:rank:[0-4]$/.test(option)){
  const stat=owner.skills?.[second],rank=owner.skillRanks?.[second]??(typeof stat==='object'?stat.profRank:undefined);
  return rank===undefined?undefined:rank/2===Number(option.at(-1));
 }
 // The published files spell the plains both ways.
 if(head==='terrain'&&second&&!third)return owner.naturalRegion===undefined?undefined:owner.naturalRegion.replace(/s$/,'')===second.replace(/s$/,'');
 if(option==='self:mode:undead')return undead(owner.traits);
 if(option==='target:mode:undead')return undead(check.targetTraits);
 if(option==='origin:mode:undead')return undead(check.originTraits);
 if(option==='origin:type:hazard'||option==='hazard')return check.hazard??check.effectTraits?.some(t=>['hazard','trap'].includes(slug(t)));
 if(option==='secret-doors-or-traps')return check.kind==='perception'?check.finding==='trap'||check.finding==='secret-door':undefined;
 if(option==='target:audible')return (owner.conditions??owner.persistentConditions)?.every(c=>c.name!=='Deafened');
 if(head==='self'&&second==='size'){const size=sizeRank(owner.size);return size===undefined?undefined:size===Number(third);}
 if(head==='item'&&check.weapon){
  const w=check.weapon as CheckedWeapon,base=second==='base'?weaponBase(w):undefined;
  if(second==='base')return base===undefined?undefined:base===third;
  if(option==='item:deity-favored')return isFavoredWeapon(owner,w);
  if(second==='usage'&&third==='hands'){const hands=weaponUsageHands(w as WeaponAttack)?.held;return hands===undefined?undefined:hands===Number(option.at(-1));}
 }
 if(['plant','wood','dream','nightmare','haunt','pain','misfortune','morph','radiation','metal','earth'].includes(option))return check.effectTraits?.some(t=>slug(t)===option);
 return heritageOption(option,owner);
}
export function factQuantity(value:unknown,owner:FactOwner,check:OwnedCheck&CheckFacts):number|undefined{
 if(value==='item:proficiency:rank')return check.weaponRank===undefined?undefined:check.weaponRank/2;
 if(value==='self:size')return sizeRank(owner.size);
 return undefined;
}
