import type {Combatant,ImportedFeat,WeaponAttack,WeaponGroup} from '../types/pf2e';
import type {WeaponProficiencyCategory} from './pf2eClassProgression';
import {resolveEquipmentReference} from './equipmentCompendium';
import {weaponEquipmentSource} from './weaponEquipmentFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Familiarity={feat:string;sourceId:string;trait?:string;bases:readonly string[];trainedOnly?:boolean;martialOnly?:boolean;critical?:boolean};
export const fixedWeaponFamiliarity:readonly Familiarity[]=[
 {feat:'Kholo Weapon Familiarity',sourceId:'feats:zb7F0M3H8PN3XsdX',trait:'kholo',bases:['flail','khopesh','mambele','war-flail'],critical:true},
 {feat:'Jotunborn Weapon Familiarity',sourceId:'feats:eQcR4pdNVOhGmPTn',trait:'jotunborn',bases:['bola','greataxe','halberd','maul','longspear','war-flail']},
 {feat:'Hobgoblin Weapon Familiarity',sourceId:'feats:n9CBjyiB17srkyr4',trait:'hobgoblin',bases:['composite-longbow','composite-shortbow','glaive','longbow','longsword','shortbow'],critical:true},
 {feat:'Athamaru Weapon Familiarity',sourceId:'feats:gtUU8CmyUMzsU5eX',trait:'athamaru',bases:['crossbow','heavy-crossbow','longspear','spear','trident'],critical:true},
 {feat:'Merfolk Weapon Familiarity',sourceId:'feats:nmmN8AXhIGSj4GGL',trait:'merfolk',bases:['crossbow','heavy-crossbow','longspear','spear','trident'],critical:true},
 {feat:'Tripkee Weapon Familiarity',sourceId:'feats:CvtJ98EZvBGSCLOX',trait:'tripkee',bases:['blowgun','dart','hatchet','scythe','shortbow','composite-shortbow'],critical:true},
 {feat:'Centaur Weapon Familiarity',sourceId:'feats:dz3z1DLxV6GYH45Y',trait:'centaur',bases:['lance','longbow','longspear','spear','shortbow'],martialOnly:true,critical:true},
 {feat:'Minotaur Weapon Familiarity',sourceId:'feats:gMWDVkLZMZz7Zy8F',bases:['battle-axe','falchion','glaive','greataxe'],martialOnly:true,critical:true},
 {feat:'Bugbear Weapon Familiarity',sourceId:'feats:8LfVSVfvaFPAAzyy',bases:['bastard-sword','capturing-spetum','falchion','scourge','scythe','whip'],critical:true},
 {feat:'Wayang Weapon Familiarity',sourceId:'feats:5ij2nnZj4v2dx5N1',bases:['blowgun','fighting-fan','kris','longspear','machete','sai','trident'],critical:true},
 {feat:'Azarketi Weapon Familiarity',sourceId:'feats:WUMnFrehmFbj2PIm',trait:'azarketi',bases:['crossbow','hand-crossbow','longspear','spear','trident'],trainedOnly:true},
 {feat:'Vanara Weapon Familiarity',sourceId:'feats:oQzyeSUlKx6eHcZp',trait:'vanara',bases:['bo-staff','chakram','katar','panabas','urumi'],trainedOnly:true},
 {feat:'Ghoran Weapon Familiarity',sourceId:'feats:oeVRwtBlQjsSVtXV',trait:'ghoran',bases:['glaive','greatclub','hatchet','scythe','sickle'],trainedOnly:true},
 {feat:'Vishkanya Weapon Familiarity',sourceId:'feats:sMZBH6ROL44EDpXB',trait:'vishkanya',bases:['blowgun','fighting-fan','kris','kukri','shuriken'],trainedOnly:true},
 {feat:'Conrasu Weapon Familiarity',sourceId:'feats:1xDMyQ8IHuhDHSXy',trait:'conrasu',bases:['composite-shortbow','glaive','longspear','longsword','shortbow','spear'],trainedOnly:true},
 {feat:'Genie Weapon Familiarity',sourceId:'feats:8DDwqrYHie33cf6d',trait:'geniekin',bases:['falchion','ranseur','scimitar','trident'],trainedOnly:true},
];
type Owner={level:number;feats:readonly ImportedFeat[]};
type Source={baseItem?:string;t:readonly string[]};
const baseMatch=(r:Familiarity,s:Source)=>!!s.baseItem&&r.bases.includes(s.baseItem);
const traitMatch=(r:Familiarity,s:Source)=>!!r.trait&&s.t.includes(r.trait);
const owned=(owner:Owner)=>fixedWeaponFamiliarity.filter(r=>ownedFixedAncestrySource(owner.feats,owner.level,r,revision));
type Weapon={name:string;category:WeaponProficiencyCategory;group:WeaponGroup;equipmentSourceId?:string};
export function fixedAncestryWeaponTraining(owner:Owner,weapon:Weapon){
 const unchanged={category:weapon.category,rankFloor:0};
 if(weapon.category==='unarmed')return unchanged;
 const rules=owned(owner);
 if(!rules.length)return unchanged;
 const name=weapon.name.replace(/^\+\d+\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,'');
 const source=resolveEquipmentReference(weapon.equipmentSourceId,[name],'weapon');
 if(!source||source.category!==weapon.category||source.group!==weapon.group)return unchanged;
 let category=weapon.category;
 let rankFloor=0;
 for(const r of rules){
   const named=baseMatch(r,source),trait=traitMatch(r,source);
   if(named&&r.trainedOnly)rankFloor=2;
   if(!trait&&(!named||r.trainedOnly))continue;
   if(weapon.category==='martial')category='simple';
   if(weapon.category==='advanced'&&!r.martialOnly)category='martial';
 }
 return {category,rankFloor};
}
/** The same pinned membership supplies the existing level-five critical
 * specialization resolver; it does not invent an effect for a weapon group. */
export function fixedAncestryWeaponCritical(actor:Combatant,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||actor.masterCombatantId||actor.level<5)return false;
 const rows=owned({level:actor.level,feats:actor.feats??[]}).filter(r=>r.critical);
 if(!rows.length)return false;
 const source=weaponEquipmentSource(weapon);
 if(!source||source.group!==weapon.group||weapon.weaponCategory&&source.category!==weapon.weaponCategory)return false;
 return rows.some(r=>baseMatch(r,source)||traitMatch(r,source));
}
