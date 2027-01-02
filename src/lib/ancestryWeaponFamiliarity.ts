import type {Combatant,ImportedFeat,WeaponAttack,WeaponGroup} from '../types/pf2e';
import type {WeaponProficiencyCategory} from './pf2eClassProgression';
import {resolveEquipmentReference} from './equipmentCompendium';
import {weaponEquipmentSource} from './weaponEquipmentFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {ancestryIdentity} from './characterSourceFacts';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {VERSATILE_ATTACKS,type VersatileChoices} from './versatileHeritageChoices';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Familiarity={feat:string;sourceId:string;trait?:string;bases:readonly string[];groups?:readonly WeaponGroup[];trainedOnly?:boolean;martialOnly?:boolean;critical?:boolean;simple?:boolean};
export const fixedWeaponFamiliarity:readonly Familiarity[]=[
 {feat:'Halfling Weapon Familiarity',sourceId:'feats:2ebcYbg68pCZfAFQ',bases:['frying-pan'],trainedOnly:true},
 {feat:'Oni Weapon Familiarity',sourceId:'feats:3o5tWjDIcfIARHIj',bases:['khakkhara','nodachi','ogre-hook','tetsubo'],critical:true,simple:true},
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
 {feat:"Aquatic Elf Warrior",sourceId:'feats:49u5KaKLi0v1WkEh',bases:["crossbow","heavy-crossbow","dagger","longspear","spear","trident"]},
 {feat:"Warrior Fadrim",sourceId:'feats:KbLe6M7FuHk5te6P',bases:["longbow","composite-longbow","rapier","shortbow","composite-shortbow","shortsword"],martialOnly:true},
 {feat:"Surki Weapon Familiarity",sourceId:'feats:Hx4DeunGyzMsoWqv',bases:["pick","light-hammer","sickle","scythe"],critical:true},
 {feat:"Tengu Weapon Familiarity",sourceId:'feats:AmFv3ClkAVRowHLI',bases:["katana","khakkhara","temple-sword","wakizashi"],trait:'tengu',critical:true},
 {feat:'Gnome Weapon Familiarity',sourceId:'feats:3zr5Gt5LgHsMNpSO',trait:'gnome',bases:['glaive','kukri'],critical:true},
 {feat:'Elven Weapon Familiarity',sourceId:'feats:4NKyZVkmWjDyyIYZ',trait:'elf',bases:['longbow','composite-longbow','rapier','shortbow','composite-shortbow'],critical:true},
 {feat:'Dwarven Weapon Familiarity',sourceId:'feats:CXS0ryG2SODSobm9',trait:'dwarf',bases:['battle-axe','pick','warhammer'],critical:true},
 {feat:'Kobold Weapon Familiarity',sourceId:'feats:OTjRxyCtwPoqNFP2',trait:'kobold',bases:['greatpick','light-pick','pick'],critical:true},
 {feat:'Goblin Weapon Familiarity',sourceId:'feats:OYjzfTeWU7RJBT7v',trait:'goblin',bases:[],critical:true},
 {feat:'Duskwalker Weapon Familiarity',sourceId:'feats:8rKlptZ7ArtJ6cI8',bases:['bo-staff','longbow','composite-longbow','scythe','staff'],critical:true},
 {feat:'Catfolk Weapon Familiarity',sourceId:'feats:bEh5qUgX5eFaQwzU',trait:'catfolk',bases:['kama','kukri','scimitar','sickle'],critical:true},
 {feat:'Explosive Savant',sourceId:'feats:6EgHimhCuS8L0xDE',bases:[],groups:['bomb','firearm']},
 {feat:'Clan Pistol',sourceId:'feats:LvVg83ZDj8mabcWF',bases:['clan-pistol'],trainedOnly:true},
];
// Published follow-up feats reuse their parent weapon membership, never the parent's training operation.
const followupWeaponCritical=[
 {feat:'Azarketi Weapon Aptitude',sourceId:'feats:ALR9knJdktuMWzr4',membership:'Azarketi Weapon Familiarity'},
 {feat:'Conrasu Weapon Understanding',sourceId:'feats:NPATYCDg2cryH0Ya',membership:'Conrasu Weapon Familiarity'},
 {feat:'Ghoran Weapon Practice',sourceId:'feats:8NnYg8RUY4DQ8Wkf',membership:'Ghoran Weapon Familiarity'},
 {feat:'Genie Weapon Flourish',sourceId:'feats:2kwLzw618QaIHOap',membership:'Genie Weapon Familiarity'},
 {feat:'Vanara Weapon Trickery',sourceId:'feats:v0ovKn4ZKmtXfXnu',membership:'Vanara Weapon Familiarity'},
 {feat:'Vishkanya Weapon Arts',sourceId:'feats:OCANjuCQ1wcCRBsn',membership:'Vishkanya Weapon Familiarity'},
] as const;
type Owner={level:number;feats:readonly ImportedFeat[];versatileChoices?:VersatileChoices;trainedAllMartial?:boolean};
type Source={baseItem?:string;n?:string;t:readonly string[]};
const baseMatch=(r:Familiarity,s:Source)=>!!s.baseItem&&r.bases.includes(s.baseItem);
const traitMatch=(r:Familiarity,s:Source)=>!!r.trait&&s.t.includes(r.trait);
const owned=(owner:Owner)=>fixedWeaponFamiliarity.filter(r=>ownedFixedAncestrySource(owner.feats,owner.level,r,revision));
const normWeaponKey=(s:string)=>s.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const matchesWeaponChoice=(choice:string,source:Source,weaponName:string)=>{
 const key=normWeaponKey(choice);
 return !!key&&(key===normWeaponKey(weaponName)||(!!source.baseItem&&key===normWeaponKey(source.baseItem))||(!!source.n&&key===normWeaponKey(source.n)));
};
const NON_ANCESTRY_WEAPON_TRAITS=new Set(['agile','attached','backstabber','backswing','brace','climbing','cobbled','combination','concealable','concussive','critical-fusion','deadly','disarm','double-barrel','fatal','fatal-aim','finesse','forceful','free-hand','grapple','hampering','injection','jousting','kickback','modular','monk','mounted','nonlethal','parry','portable','propulsive','ranged-trip','razing','reach','recovery','repeating','resonant','scatter','shove','splash','sweep','tearing','tethered','thrown','training','trip','twin','two-hand','unarmed','vehicular','versatile','volley','common','uncommon','rare','unique','magical','alchemical','clockwork','tech']);
export function weaponAncestryTraits(traits:readonly string[]):string[]{
 return traits.map(t=>t.toLowerCase()).filter(t=>!NON_ANCESTRY_WEAPON_TRAITS.has(t)&&!/^(?:deadly|fatal|thrown|two-hand|versatile|volley|scatter|capacity|area|range)-/.test(t));
}
type Weapon={name:string;category:WeaponProficiencyCategory;group:WeaponGroup;equipmentSourceId?:string};
const baseName=(name:string)=>name.replace(/^\+\d+\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,'');
/** Whether this is a weapon the player chose by its base name, whatever runes it carries. */
export function isChosenWeapon(choice:string,weapon:Weapon):boolean{
 const name=baseName(weapon.name),source=resolveEquipmentReference(weapon.equipmentSourceId,[name],'weapon');
 return !!source&&source.category===weapon.category&&matchesWeaponChoice(choice,source,name);
}
export function fixedAncestryWeaponTraining(owner:Owner,weapon:Weapon){
 const unchanged={category:weapon.category,rankFloor:0};
 if(weapon.category==='unarmed')return unchanged;
 const rules=owned(owner);
 const hasUnconventional=!!owner.versatileChoices?.unconventionalWeapon&&!!ownedFixedAncestrySource(owner.feats,owner.level,{feat:'Unconventional Weaponry',sourceId:'feats:49mBVNF4SK6iYdJm'},revision);
 const hasSamsaran=(owner.versatileChoices?.samsaranWeapons?.length??0)===2&&!!ownedFixedAncestrySource(owner.feats,owner.level,{feat:'Samsaran Weapon Memory',sourceId:'feats:5dOAR7OypjgUTz07'},revision);
 if(!rules.length&&!hasUnconventional&&!hasSamsaran)return unchanged;
 const name=baseName(weapon.name);
 const source=resolveEquipmentReference(weapon.equipmentSourceId,[name],'weapon');
 if(!source||source.category!==weapon.category||source.group!==weapon.group)return unchanged;
 let category=weapon.category;
 let rankFloor=0;
 for(const r of rules){
   const named=baseMatch(r,source),trait=traitMatch(r,source),group=!!r.groups?.includes(weapon.group);
   if(named&&r.trainedOnly)rankFloor=2;
   if(!trait&&!group&&(!named||r.trainedOnly))continue;
   if(r.simple&&named){category='simple';continue;}
   if(weapon.category==='martial')category='simple';
   if(weapon.category==='advanced'&&!r.martialOnly&&category!=='simple')category='martial';
 }
 if(hasUnconventional&&matchesWeaponChoice(owner.versatileChoices!.unconventionalWeapon!,source,name)){
   if(weapon.category==='martial')category='simple';
   else if(weapon.category==='advanced'&&owner.trainedAllMartial&&category!=='simple')category='martial';
 }
 if(hasSamsaran&&owner.versatileChoices!.samsaranWeapons!.some(c=>matchesWeaponChoice(c,source,name))&&weaponAncestryTraits(source.t).length>0){
   if(weapon.category==='martial')category='simple';
   else if(weapon.category==='advanced'&&category!=='simple')category='martial';
 }
 return {category,rankFloor};
}
/** The same pinned membership supplies the existing level-five critical
 * specialization resolver; it does not invent an effect for a weapon group. */
export function fixedAncestryWeaponCritical(actor:Combatant,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||actor.masterCombatantId||actor.level<5)return false;
 if(naturalAncestryCritical(actor,weapon))return true;
 const owner={level:actor.level,feats:actor.feats??[],versatileChoices:actor.versatileChoices};
 const rows=owned(owner).filter(r=>r.critical);
 for(const followup of followupWeaponCritical){
  if(!acquired(actor,followup.feat,followup.sourceId,5))continue;
  const membership=fixedWeaponFamiliarity.find(r=>r.feat===followup.membership);
  if(membership)rows.push(membership);
 }
 const hasSamsaran=(actor.versatileChoices?.samsaranWeapons?.length??0)===2&&acquired(actor,'Samsaran Weapon Memory','feats:5dOAR7OypjgUTz07',1);
 if(!rows.length&&!hasSamsaran)return false;
 const source=weaponEquipmentSource(weapon);
 if(!source||source.group!==weapon.group||weapon.weaponCategory&&source.category!==weapon.weaponCategory)return false;
 if(hasSamsaran&&actor.versatileChoices!.samsaranWeapons!.some(c=>matchesWeaponChoice(c,source,weapon.name))&&weaponAncestryTraits(source.t).length>0)return true;
 return rows.some(r=>baseMatch(r,source)||traitMatch(r,source));
}

function exactNaturalStrike(actor:Combatant,weapon:WeaponAttack,id:string,group:WeaponGroup){
 return weapon.id===id&&weapon.group===group&&weapon.weaponCategory==='unarmed'&&!weapon.isRanged&&weapon.traits.includes('unarmed')&&actor.weapons.some(w=>w.id===id&&w.group===group&&w.weaponCategory==='unarmed');
}
function acquired(actor:Combatant,feat:string,sourceId:string,minimumLevel:number){
 return (ownedFixedAncestrySource(actor.feats??[],actor.level,{feat,sourceId},revision)?.level??0)>=minimumLevel;
}
/** Bestial Brutality applies solely to the permanent recorded parent choice,
 * not other natural attacks or an arbitrary same-named weapon. */
export function bestialBrutalityApplies(actor:Combatant,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||actor.masterCombatantId||!actor.sourceCharacterId||actor.level<5||!actor.playerAncestry||!actor.playerHeritage||!matchesAncestryFeat(['nephilim'],actor.playerAncestry,actor.playerHeritage))return false;
 if(!acquired(actor,'Bestial Manifestation','feats:eUyZBi8vV5QDxOXD',1)||!acquired(actor,'Bestial Brutality','feats:w4CJl4oyNcMPIle1',5))return false;
 const choice=VERSATILE_ATTACKS['Bestial Manifestation'].find(a=>a.name===actor.versatileChoices?.bestialManifestation);
 return !!choice&&exactNaturalStrike(actor,weapon,'ancestry-feat-bestial-manifestation-'+choice.name.toLowerCase(),'brawling');
}
function naturalAncestryCritical(actor:Combatant,weapon:WeaponAttack):boolean{
 if(!actor.sourceCharacterId||!actor.playerAncestry||!actor.playerHeritage)return false;
 if(bestialBrutalityApplies(actor,weapon))return true;
 if(ancestryIdentity(actor.playerAncestry)==='lizardfolk'&&acquired(actor,'Iruxi Armaments','feats:VatkAzfBYjA6z6OP',1)){
  const pick=actor.versatileChoices?.iruxiArmaments;
  if(pick==='Claw'&&exactNaturalStrike(actor,weapon,'ancestry-heritage-NfkxFWUeG6g41e8w','brawling'))return true;
  if((pick==='Fangs'||pick==='Tail')&&exactNaturalStrike(actor,weapon,'ancestry-feat-VatkAzfBYjA6z6OP-'+pick.toLowerCase(),'brawling'))return true;
 }
 if(ancestryIdentity(actor.playerAncestry)==='dragonet'&&acquired(actor,'My Claws are Daggers','feats:djQPfxfGXJL7i04C',1))
  return exactNaturalStrike(actor,weapon,'ancestry-feat-djQPfxfGXJL7i04C','knife')||exactNaturalStrike(actor,weapon,'ancestry-heritage-PCLnnWPbiiSzrxEo','brawling');
 return matchesAncestryFeat(['hungerseed'],actor.playerAncestry,actor.playerHeritage)&&acquired(actor,'Oni Weapon Familiarity','feats:3o5tWjDIcfIARHIj',1)&&exactNaturalStrike(actor,weapon,'ancestry-heritage-9FlpW1nSczH8f85v','brawling');
}
