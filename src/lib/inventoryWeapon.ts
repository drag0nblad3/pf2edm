import {combinationMeleeItem,isCombinationWeapon,withMeleeForm} from './rules/traits/combinationWeapons';
import {generalRankSources,ownsGeneralRankFeat} from './generalProficiencyFeats';
import {sturdyShieldTier} from './rules/progression/champion';
import type { AttributeKey, CharacterSheet, ProficiencyRank, WeaponAttack, ShieldProfile, WeaponGroup } from '../types/pf2e';
import type { WeaponCatalogItem } from '../data/characterBuilder/types';
import { WEAPON_CATALOG, SHIELD_CATALOG, startingWeaponItem } from '../data/characterBuilder/equipment';
import {acquiredPublishedBaseWeapon} from '../data/characterBuilder/publishedBaseWeapons';
import {printedMagicWeapon,withPrintedRunes} from './specificMagicWeapon';
import { getClassWeaponRank, getWeaponSpecializationBonus } from './pf2eClassProgression';
import {deityFavoredWeapons} from './rules/imports/deityWeapons';
import { nativeAncestryWeaponRank } from './ancestryFeatEffects';
import { rogueRacketName } from './rules/integration/sneakAttack';
import { resolveEquipmentReference,lookupEquipment, type EquipmentRecord } from './equipmentCompendium';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {kickbackModifiers} from './rules/traits/kickback';
const supportedWeaponTraining=['viking','gladiator','performativeWeapons','archerWeapons','maulerWeapons','martialArtist'] as const;
const unsupportedWeaponTraining=(pc:CharacterSheet)=>{
 const supported=new Set(supportedWeaponTraining.flatMap(key=>{
  const grant=ownedArchetypeGrant({...pc,side:'pc'},key);
  return grant?[grant.feat]:[];
 }));
 return pc.feats.some(f=>/dedication$|weapon proficiency/i.test(f.name)&&!supported.has(f)&&!ownsGeneralRankFeat(f,pc.level,generalRankSources.weapon));
};

/** Class and feat training with a weapon. A cleric is as good with the deity's
 * favored weapon as with simple ones (Player Core, Cleric). */
function weaponTraining(pc:CharacterSheet,item:WeaponCatalogItem&{equipmentSourceId?:string},level:number,group:WeaponGroup|undefined):ProficiencyRank{
 const rank=nativeAncestryWeaponRank(pc.className,level,item,pc.feats,group,pc.subclass);
 const base=pc.className==='Cleric'?lookupEquipment(item.equipmentSourceId??'')?.baseItem:undefined;
 const favored=!!base&&!!deityFavoredWeapons(pc.specials,pc.spellcasters.find(c=>c.fontAcquisition)?.fontAcquisition?.deityId)?.includes(base);
 // An imported sheet states its ranks, whatever gave them.
 const stated=pc.sheetDetails?.proficiencies?.weapons?.[item.category]??0;
 return Math.max(rank,stated,favored?getClassWeaponRank(pc.className,level,'simple',item.group,group,pc.subclass):0) as ProficiencyRank;
}
/** What a new weapon's attack bonus leaves out. Anyone can Strike with any
 * weapon; without training there is just no proficiency bonus (Player Core). */
export function weaponTrainingNote(pc:CharacterSheet,w:WeaponAttack):string|undefined{
 const item=acquiredCatalogWeapon(pc,w);
 if(!item||weaponTraining(pc,{...item,equipmentSourceId:w.equipmentSourceId},pc.level,pc.fighterWeaponGroup)>0)return;
 return 'Untrained: no proficiency bonus to attacks.'+(unsupportedWeaponTraining(pc)?' Training from a dedication or weapon feat may be missing here.':'');
}
const isThief=(pc:CharacterSheet)=>pc.className==='Rogue'&&rogueRacketName(pc.subclass??'')==='thief';

/** Attribute-only weapon contribution; the same calculation is used for
 * construction and advancement so positive propulsive Strength rounds once. */
export function weaponAttributeContribution(weapon:Pick<WeaponAttack,'isRanged'|'traits'>,mods:Record<AttributeKey,number>,isThief:boolean,explicitAttack?:AttributeKey){
 const finesse=weapon.traits.some(t=>t.toLowerCase().includes('finesse'));
 const attackAttribute=explicitAttack??(weapon.isRanged||finesse&&mods.dex>mods.str?'dex':'str');
 const thrown=weapon.traits.some(t=>/^thrown/i.test(t));
 const propulsive=weapon.traits.some(t=>/^propulsive/i.test(t));
 const damage=weapon.isRanged?thrown?mods.str:propulsive?(mods.str>0?Math.floor(mods.str/2):mods.str):0
   :isThief&&finesse?Math.max(mods.dex,mods.str):mods.str;
 return {attackAttribute,attack:mods[attackAttribute],damage};
}

/** Preserve imported residuals, using recorded old attack ability if present.
 * An explicitly nonstandard attack ability remains selected across a level. */
export function weaponAttributeAdvancement(pc:CharacterSheet,w:WeaponAttack,next:CharacterSheet['attributes']){
 const thief=pc.className==='Rogue'&&rogueRacketName(pc.subclass??'')==='thief';
 const before=weaponAttributeContribution(w,pc.attributes,thief,w.attackAttribute);
 const unusual=w.attackAttribute&&w.attackAttribute!=='str'&&w.attackAttribute!=='dex'?w.attackAttribute:undefined;
 const after=weaponAttributeContribution(w,next,thief,unusual);
 return {attackAttribute:after.attackAttribute,attack:after.attack-before.attack,damage:after.damage-before.damage};
}

export function mundaneWeaponProfile(item:WeaponCatalogItem, id:string, className:string, lvl:number, mods:Record<AttributeKey,number>, weaponProf:ProficiencyRank, isThief:boolean, options:{fistDie?:number;traits?:string[];lethalUnarmed?:boolean}={}):WeaponAttack {
  const {fistDie,traits,lethalUnarmed}=options;
  const weaponSpecBonus = getWeaponSpecializationBonus(className, lvl, weaponProf);
  const contribution=weaponAttributeContribution(item,mods,isThief);
  // Source-backed acquisition bakes the unconditional damage contribution once.
  // The live attack statistic owns the Strength-dependent penalty.
  const kickback=item.sourceId?kickbackModifiers(item.traits,{strengthModifier:mods.str,baseDamageIncludesKickback:false,baseAttackIncludesPenalty:0}).damage.reduce((n,m)=>n+m.value,0):0;
  return {
    id,
    name: item.name,
    ...(item.sourceId?{equipmentSourceId:item.sourceId,sourceItemLevel:item.itemLevel??0}:{}),
    group: item.group,
    weaponCategory: item.category,
    attackBonus: contribution.attack + (weaponProf > 0 ? lvl + weaponProf : 0)+(item.potency??0),
    potency:item.potency??0,
    striking:0,
    damageSourceInventory:{materials:[],propertyRunesKnown:true},
    attackAttribute:contribution.attackAttribute,
    handsRequired:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.group==='bow'?1:item.hands,
    attackHands:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.hands,
    damageDice: 1,
    damageDie: fistDie??item.die,
    damageBonus: contribution.damage + weaponSpecBonus + kickback,
    damageType: item.damageType,
    propertyRunes: [],
    isRanged: item.isRanged,
    rangeIncrementFt: item.rangeIncrementFt,
    reachFt: item.reachFt,
    reload: item.reload,
    loaded: true,
    // A baseline non-Monk fist is nonlethal. The existing Monk attack
    // represents a lethal Powerful Fist strike without a penalty; the
    // explicit attack-mode selector is a separate implementation.
    // Iron Fists (orc): fists lose nonlethal and gain shove.
    traits: traits ?? (item.id==='fist'&&className!=='Monk'&&!lethalUnarmed?[...item.traits,'Nonlethal']:item.traits),
  };
}

/** Only reviewed, mundane catalog weapons with a reproducible class baseline.
 * Other acquired gear remains recorded for manual review, not a guessed Strike. */
export function acquiredMundaneWeapon(pc:CharacterSheet, record:EquipmentRecord|undefined, name:string, id:string):WeaponAttack|undefined {
  if(!record||record.type!=='weapon'||record.n.toLowerCase()!==name.toLowerCase())return;
  const magic=acquiredPublishedBaseWeapon(record)?undefined:printedMagicWeapon(record);
  const item=(record.l===0?WEAPON_CATALOG.find(w=>w.name.toLowerCase()===name.toLowerCase()&&w.category!=='unarmed'):undefined)??acquiredPublishedBaseWeapon(record)??magic?.item;
  if(!item||item.sourceId&&item.sourceId!==record.id||record.category!==item.category||record.group!==item.group)return;
  const input={...item,equipmentSourceId:record.id};
  const rank=weaponTraining(pc,input,pc.level,pc.fighterWeaponGroup);
  const weapon={...mundaneWeaponProfile(item,id,pc.className,pc.level,pc.attributes,rank,isThief(pc)),equipmentSourceId:record.id,sourceItemLevel:record.l};
  return magic?withPrintedRunes(weapon,magic):weapon;
}
/** What a found weapon or shield does that no Strike or block plays. */
export function unplayedItemNote(record:EquipmentRecord|undefined):string|undefined{
 const weapon=record&&!acquiredPublishedBaseWeapon(record)?printedMagicWeapon(record):undefined;
 if(!weapon&&!(record&&printedMagicShield(record)))return;
 return [weapon?.unplayed.length?'Not automated: the '+weapon.unplayed.join(' and ')+' rune'+(weapon.unplayed.length>1?'s.':'.'):'','Anything it does beyond its '+(weapon?'Strikes':'shield statistics')+' is not automated; see its description.'].filter(Boolean).join(' ');
}
export function acquiredMundaneShield(record:EquipmentRecord|undefined,name:string):ShieldProfile|undefined {
  const item=SHIELD_CATALOG.find(s=>s.name.toLowerCase()===name.toLowerCase()&&s.acBonus>0);
  if(!item||!record||record.type!=='shield'||record.l>3||record.n.toLowerCase()!==name.toLowerCase()||item.sourceId&&item.sourceId!==record.id)return;
  return {name:item.name,acBonus:item.acBonus,hardness:item.hardness,maxHp:item.maxHp,currentHp:item.maxHp,equipmentSourceId:record.id};
}
/** Reviewed specific shield, acquisition only: its passive check rule is
 * projected by the shared raised-shield statistic consumer. Daily activation
 * is not yet native; never substitute a mundane buckler or grant it for free. */
export function acquiredReviewedMagicShield(record:EquipmentRecord|undefined,name:string):ShieldProfile|undefined{
 const source=record&&lookupEquipment(record.id);
 if(!source||source.id!=='equipment:IxuDS3POB6EH8TVN'||source.type!=='shield'||source.n!==name||record?.n!==name)return;
 return {name:source.n,equipmentSourceId:source.id,acBonus:1,hardness:3,maxHp:6,currentHp:6};
}
/** A magic shield whose text prints its own Hardness, Hit Points and Broken Threshold. */
export function printedMagicShield(record:EquipmentRecord):ShieldProfile|undefined{
 const m=/\(Hardness (\d+), HP (\d+)(?:,(?: and)? BT (\d+))?\)/.exec(record.d),ac=record.stats.acBonus;
 if(!m||record.type!=='shield'||!record.t.includes('magical')||ac!==1&&ac!==2)return;
 const maxHp=Number(m[2]);
 return {name:record.n,equipmentSourceId:record.id,acBonus:ac,hardness:Number(m[1]),maxHp,currentHp:maxHp,brokenThreshold:m[3]?Number(m[3]):Math.floor(maxHp/2)};
}
/** The shield this exact record is, whether or not its new owner already carries one. */
export function acquiredShield(record:EquipmentRecord|undefined,name:string):ShieldProfile|undefined{
 return acquiredMundaneShield(record,name)??acquiredSturdyShield(record,name)??acquiredReviewedMagicShield(record,name)??(record&&record.n===name?printedMagicShield(record):undefined);
}
/** Pinned Sturdy Shields are ordinary physical stock, not a name heuristic. */
export function acquiredSturdyShield(record:EquipmentRecord|undefined,name:string):ShieldProfile|undefined{
 if(!record||record.type!=='shield'||record.n!==name||!sturdyShieldTier({equipmentSourceId:record.id}))return;
 const tier=sturdyShieldTier({equipmentSourceId:record.id});
 const stats={minor:[8,64],lesser:[10,80],moderate:[13,104],greater:[15,120],major:[17,136],supreme:[20,160]} as const;
 const values=tier?stats[tier]:undefined;
 if(!values)return;
 const [hardness,maxHp]=values;
 return {name,acBonus:2,hardness,maxHp,currentHp:maxHp,equipmentSourceId:record.id};
}
export function acquiredCatalogWeapon(pc:CharacterSheet,w:WeaponAttack):WeaponCatalogItem|undefined {
  if(!w.id.startsWith('wpn-inv-'))return;
  const record=resolveEquipmentReference(w.equipmentSourceId,[],'weapon');
  if(!record)return;
  return WEAPON_CATALOG.find(item=>item.name.toLowerCase()===record.n.toLowerCase()&&item.category===record.category&&item.group===record.group&&(!item.sourceId||item.sourceId===record.id))??acquiredPublishedBaseWeapon(record)??printedMagicWeapon(record)?.item;
}

/** A combination weapon's melee form for this character. A gunslinger uses
 * firearm and crossbow proficiency for it (Slinger's Precision). */
export function withCombinationForm(pc:CharacterSheet,w:WeaponAttack):WeaponAttack{
 if(w.otherForm||!w.isRanged||!isCombinationWeapon(w.equipmentSourceId))return w;
 const record=resolveEquipmentReference(w.equipmentSourceId,[],'weapon'),item=record&&acquiredPublishedBaseWeapon(record),blade=item&&combinationMeleeItem(item);
 if(!item||!blade)return w;
 const rank=(i:WeaponCatalogItem)=>nativeAncestryWeaponRank(pc.className,pc.level,{...i,equipmentSourceId:record.id},pc.feats,pc.fighterWeaponGroup,pc.subclass);
 const thief=pc.className==='Rogue'&&rogueRacketName(pc.subclass??'')==='thief',ranged=rank(item);
 const shared=pc.className==='Gunslinger'&&['firearm','crossbow'].includes(item.group);
 const profile=(i:WeaponCatalogItem,r:ProficiencyRank)=>mundaneWeaponProfile(i,w.id,pc.className,pc.level,pc.attributes,r,thief);
 return withMeleeForm(w,profile(item,ranged),profile(blade,shared?ranged:rank(blade)));
}

/** Attack and damage bonus worked out from the wielder's level, attributes and
 * training and the weapon's potency rune. Undefined for weapons without a catalogue row. */
export function calculatedWeapon(pc:CharacterSheet,w:WeaponAttack):{attackBonus:number;damageBonus:number}|undefined{
 const item=(pc.source==='builder'?startingWeaponItem(w.id):undefined)??acquiredCatalogWeapon(pc,w);
 if(!item)return;
 const rank=weaponTraining(pc,{...item,...(w.equipmentSourceId?{equipmentSourceId:w.equipmentSourceId}:{})},pc.level,pc.fighterWeaponGroup);
 const base=mundaneWeaponProfile(item,w.id,pc.className,pc.level,pc.attributes,rank,isThief(pc));
 return {attackBonus:base.attackBonus-(item.potency??0)+(w.potency??0),damageBonus:base.damageBonus};
}

/** Recompute only the mundane base delta, retaining owned potency, dice, runes and identity. */
export function advanceAcquiredWeapon(pc:CharacterSheet,w:WeaponAttack,level:number,attributes:CharacterSheet['attributes'],selectedGroup:WeaponGroup|undefined=pc.fighterWeaponGroup):WeaponAttack|undefined {
 const item=acquiredCatalogWeapon(pc,w);
 if(!item)return;
 const input={...item,equipmentSourceId:w.equipmentSourceId};
 const rank=(l:number,group:WeaponGroup|undefined)=>weaponTraining(pc,input,l,group);
 const thief=pc.className==='Rogue'&&rogueRacketName(pc.subclass??'')==='thief';
 const before=mundaneWeaponProfile(item,w.id,pc.className,pc.level,pc.attributes,rank(pc.level,pc.fighterWeaponGroup),thief);
 const after=mundaneWeaponProfile(item,w.id,pc.className,level,attributes,rank(level,selectedGroup),thief);
 return {...w,attackAttribute:after.attackAttribute,attackBonus:w.attackBonus+after.attackBonus-before.attackBonus,damageBonus:w.damageBonus+after.damageBonus-before.damageBonus};
}
