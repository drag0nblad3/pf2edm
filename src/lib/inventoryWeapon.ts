import type { AttributeKey, CharacterSheet, ProficiencyRank, WeaponAttack, ShieldProfile, WeaponGroup } from '../types/pf2e';
import type { WeaponCatalogItem } from '../data/characterBuilder/types';
import { WEAPON_CATALOG, SHIELD_CATALOG } from '../data/characterBuilder/equipment';
import { getWeaponSpecializationBonus } from './pf2eClassProgression';
import { nativeAncestryWeaponRank } from './ancestryFeatEffects';
import { rogueRacketName } from './rules/integration/sneakAttack';
import { classSourceFacts } from './characterSourceFacts';
import { resolveEquipmentReference, type EquipmentRecord } from './equipmentCompendium';

export function mundaneWeaponProfile(item:WeaponCatalogItem, id:string, className:string, lvl:number, mods:Record<AttributeKey,number>, weaponProf:ProficiencyRank, isThief:boolean, options:{fistDie?:number;traits?:string[];lethalUnarmed?:boolean}={}):WeaponAttack {
  const {fistDie,traits,lethalUnarmed}=options;
  const weaponSpecBonus = getWeaponSpecializationBonus(className, lvl, weaponProf);
  const isFinesse = item.traits.some((t) => t.toLowerCase().includes('finesse'));
  const atkAttr = item.isRanged ? mods.dex : isFinesse ? Math.max(mods.str, mods.dex) : mods.str;
  const isThrown = item.traits.some((t) => /^thrown/i.test(t));
  const isPropulsive = item.traits.some((t) => /^propulsive/i.test(t));
  // Ranged: thrown adds full Str; propulsive adds half Str if positive (full if negative).
  const dmgAttr = item.isRanged
    ? isThrown
      ? mods.str
      : isPropulsive
      ? mods.str > 0
        ? Math.floor(mods.str / 2)
        : mods.str
      : 0
    : isThief && isFinesse
    ? Math.max(mods.dex,mods.str)
    : mods.str;
  return {
    id,
    name: item.name,
    group: item.group,
    weaponCategory: item.category,
    attackBonus: atkAttr + (weaponProf > 0 ? lvl + weaponProf : 0),
    potency:0,
    striking:0,
    damageSourceInventory:{materials:[],propertyRunesKnown:true},
    attackAttribute:item.isRanged||isFinesse&&mods.dex>mods.str?'dex':'str',
    handsRequired:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.group==='bow'?1:item.hands,
    attackHands:item.traits.some(t=>t.toLowerCase()==='unarmed')?0:item.hands,
    damageDice: 1,
    damageDie: fistDie??item.die,
    damageBonus: dmgAttr + weaponSpecBonus,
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
  const item=WEAPON_CATALOG.find(w=>w.name.toLowerCase()===name.toLowerCase()&&w.category!=='unarmed');
  if(!item||!record||record.type!=='weapon'||record.l>0||record.n.toLowerCase()!==name.toLowerCase()||record.category!==item.category||record.group!==item.group)return;
  if(pc.source!=='builder'||!classSourceFacts(pc.className)||pc.feats.some(f=>/dedication$|weapon proficiency/i.test(f.name)))return;
  const rank=nativeAncestryWeaponRank(pc.className,pc.level,item,pc.feats,pc.fighterWeaponGroup,pc.subclass);
  return {...mundaneWeaponProfile(item,id,pc.className,pc.level,pc.attributes,rank,pc.className==='Rogue'&&rogueRacketName(pc.subclass??'')==='thief'),equipmentSourceId:record.id,sourceItemLevel:record.l};
}
export function acquiredMundaneShield(record:EquipmentRecord|undefined,name:string):ShieldProfile|undefined {
  const item=SHIELD_CATALOG.find(s=>s.name.toLowerCase()===name.toLowerCase()&&s.acBonus>0);
  if(!item||!record||record.type!=='shield'||record.l>0||record.n.toLowerCase()!==name.toLowerCase())return;
  return {name:item.name,acBonus:item.acBonus,hardness:item.hardness,maxHp:item.maxHp,currentHp:item.maxHp,equipmentSourceId:record.id};
}
export function acquiredCatalogWeapon(pc:CharacterSheet,w:WeaponAttack):WeaponCatalogItem|undefined {
  if(!w.id.startsWith('wpn-inv-')||pc.source!=='builder')return;
  const record=resolveEquipmentReference(w.equipmentSourceId,[],'weapon');
  return record&&WEAPON_CATALOG.find(item=>item.name.toLowerCase()===record.n.toLowerCase()&&item.category===record.category&&item.group===record.group);
}

/** Recompute only the mundane base delta, retaining owned potency, dice, runes and identity. */
export function advanceAcquiredWeapon(pc:CharacterSheet,w:WeaponAttack,level:number,attributes:CharacterSheet['attributes'],selectedGroup:WeaponGroup|undefined=pc.fighterWeaponGroup):WeaponAttack|undefined {
 const item=acquiredCatalogWeapon(pc,w);
 if(!item||pc.feats.some(f=>/dedication$|weapon proficiency/i.test(f.name)))return;
 const rank=(l:number,group:WeaponGroup|undefined)=>nativeAncestryWeaponRank(pc.className,l,item,pc.feats,group,pc.subclass);
 const thief=pc.className==='Rogue'&&rogueRacketName(pc.subclass??'')==='thief';
 const before=mundaneWeaponProfile(item,w.id,pc.className,pc.level,pc.attributes,rank(pc.level,pc.fighterWeaponGroup),thief);
 const after=mundaneWeaponProfile(item,w.id,pc.className,level,attributes,rank(level,selectedGroup),thief);
 return {...w,attackAttribute:after.attackAttribute,attackBonus:w.attackBonus+after.attackBonus-before.attackBonus,damageBonus:w.damageBonus+after.damageBonus-before.damageBonus};
}
