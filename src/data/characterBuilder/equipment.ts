import type { WeaponCatalogItem, ArmorCatalogItem, ShieldCatalogItem } from './types';
import {additionalBaseWeapons,favoredDeityWeapons} from './publishedBaseWeapons';
import inventory from '../compendium/owned-rule-inventory.json';
import {lookupEquipmentSourceMechanics,mundaneArmorRecord,orcFirst,resolveEquipmentReference,searchEquipment} from '../../lib/equipmentCompendium';

const LEGACY_WEAPON_CATALOG: WeaponCatalogItem[] = [
  // Mundane favored weapons verified against the pinned equipment compendium.
  { id: 'whip', category:'martial', name:'Whip', group:'flail', die:4, damageType:'slashing', isRanged:false, reachFt:10, reload:0, traits:["Disarm","Finesse","Nonlethal","Reach","Trip"], hands:1 },
  { id: 'starknife', category:'martial', name:'Starknife', group:'knife', die:4, damageType:'piercing', isRanged:false, reachFt:5, reload:0, traits:["Agile","Deadly d6","Finesse","Thrown 20 ft","Versatile S"], hands:1 },
  { id: 'trident', category:'martial', name:'Trident', group:'spear', die:8, damageType:'piercing', isRanged:false, reachFt:5, reload:0, traits:["Thrown 20 ft"], hands:1 },
  { id: 'falchion', category:'martial', name:'Falchion', group:'sword', die:10, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:["Forceful","Sweep"], hands:2 },
  { id: 'greataxe', category:'martial', name:'Greataxe', group:'axe', die:12, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:["Sweep"], hands:2 },
  { id: 'glaive', category:'martial', name:'Glaive', group:'polearm', die:8, damageType:'slashing', isRanged:false, reachFt:10, reload:0, traits:["Deadly d8","Forceful","Reach"], hands:2 },
  { id: 'scythe', category:'martial', name:'Scythe', group:'polearm', die:10, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:["Deadly d10","Trip"], hands:2 },
  { id: 'spiked_chain', category:'martial', name:'Spiked Chain', group:'flail', die:8, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:["Disarm","Finesse","Trip"], hands:2 },
  { id: 'katana', category:'martial', name:'Katana', group:'sword', die:6, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:["Deadly d8","Two-Hand d10","Versatile P"], hands:1 },
  { id: 'shield_boss', category:'martial', name:'Shield Boss', group:'shield', die:6, damageType:'bludgeoning', isRanged:false, reachFt:5, reload:0, traits:['Attached to Shield'], hands:1 },
  { id: 'sling', category:'simple', name:'Sling', group:'sling', die:6, damageType:'bludgeoning', isRanged:true, rangeIncrementFt:50, reachFt:5, reload:1, traits:['Propulsive'], hands:1 },
  { id: 'heavy_crossbow', category:'simple', name:'Heavy Crossbow', group:'crossbow', die:10, damageType:'piercing', isRanged:true, rangeIncrementFt:120, reachFt:5, reload:2, traits:[], hands:2 },
  { id: 'dwarven_war_axe', category:'advanced', name:'Dwarven War Axe', group:'axe', die:8, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:['Dwarf','Sweep','Two-Hand d12'], hands:1 },
  { id: 'clan_dagger', category:'simple', name:'Clan Dagger', group:'knife', die:4, damageType:'piercing', isRanged:false, reachFt:5, reload:0, traits:['Agile','Dwarf','Parry','Versatile B'], hands:1 },
  { id: 'hatchet', category:'martial', name:'Hatchet', group:'axe', die:6, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:['Agile','Sweep','Thrown 10 ft'], hands:1 },
  { id: 'bastard_sword', category:'martial', name:'Bastard Sword', group:'sword', die:8, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:['Two-Hand d12'], hands:1 },
  { id: 'javelin', category:'simple', name:'Javelin', group:'dart', die:6, damageType:'piercing', isRanged:true, rangeIncrementFt:30, reachFt:5, reload:0, traits:['Thrown 30 ft'], hands:1 },
  { id: 'sickle', category:'simple', name:'Sickle', group:'knife', die:4, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:['Agile','Finesse','Trip'], hands:1 },
  { id: 'temple_sword', category:'martial', name:'Temple Sword', group:'sword', die:8, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:['Monk','Trip'], hands:1 },
  { id: 'dart', category:'simple', name:'Dart', group:'dart', die:4, damageType:'piercing', isRanged:true, rangeIncrementFt:20, reachFt:5, reload:0, traits:['Agile','Thrown 20 ft'], hands:1 },
  { id: 'dogslicer', category:'martial', name:'Dogslicer', group:'sword', die:6, damageType:'slashing', isRanged:false, reachFt:5, reload:0, traits:['Agile','Backstabber','Finesse','Goblin'], hands:1 },
  { id: 'longsword', category: 'martial', name: 'Longsword', group: 'sword', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 1 },
  { id: 'greatsword', category: 'martial', name: 'Greatsword', group: 'sword', die: 12, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Versatile P'], hands: 2 },
  { id: 'rapier', category: 'martial', name: 'Rapier', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Deadly d8', 'Disarm', 'Finesse'], hands: 1 },
  { id: 'scimitar', category: 'martial', name: 'Scimitar', group: 'sword', die: 6, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Forceful', 'Sweep'], hands: 1 },
  { id: 'shortsword', category: 'martial', name: 'Shortsword', group: 'sword', die: 6, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Versatile S'], hands: 1 },
  { id: 'halberd', category: 'martial', name: 'Halberd', group: 'polearm', die: 10, damageType: 'piercing', isRanged: false, reachFt: 10, reload: 0, traits: ['Reach', 'Versatile S'], hands: 2 },
  { id: 'battleaxe', category: 'martial', name: 'Battle Axe', group: 'axe', die: 8, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: ['Sweep'], hands: 1 },
  { id: 'warhammer', category: 'martial', name: 'Warhammer', group: 'hammer', die: 8, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Shove'], hands: 1 },
  { id: 'dagger', category: 'simple', name: 'Dagger', group: 'knife', die: 4, damageType: 'piercing', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Thrown 10 ft', 'Versatile S'], hands: 1 },
  { id: 'mace', category: 'simple', name: 'Mace', group: 'club', die: 6, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Shove'], hands: 1 },
  { id: 'staff', category: 'simple', name: 'Staff', group: 'club', die: 4, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Monk', 'Two-Hand d8'], hands: 1 },
  { id: 'fist', category: 'unarmed', name: 'Unarmed Strike', group: 'brawling', die: 4, damageType: 'bludgeoning', isRanged: false, reachFt: 5, reload: 0, traits: ['Agile', 'Finesse', 'Unarmed'], hands: 1 },
  { id: 'shortbow', category: 'martial', name: 'Shortbow', group: 'bow', die: 6, damageType: 'piercing', isRanged: true, rangeIncrementFt: 60, reachFt: 5, reload: 0, traits: ['Deadly d10'], hands: 2 },
  { id: 'longbow', category: 'martial', name: 'Longbow', group: 'bow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 100, reachFt: 5, reload: 0, traits: ['Deadly d10', 'Volley 30 ft'], hands: 2 },
  { id: 'crossbow', category: 'simple', name: 'Crossbow', group: 'crossbow', die: 8, damageType: 'piercing', isRanged: true, rangeIncrementFt: 120, reachFt: 5, reload: 1, traits: ['Reload 1'], hands: 2 },
];

// Preserve existing draft IDs and add source-backed mundane choices automatically.
const COMMON_WEAPONS:WeaponCatalogItem[]=[...LEGACY_WEAPON_CATALOG,...additionalBaseWeapons(LEGACY_WEAPON_CATALOG)];
export const WEAPON_CATALOG:WeaponCatalogItem[]=[...COMMON_WEAPONS,...favoredDeityWeapons(COMMON_WEAPONS,inventory.deities.flatMap(d=>d.weapons))];

const LEGACY_ARMOR_CATALOG: ArmorCatalogItem[] = [
  { id: 'unarmored', name: 'Unarmored', category: 'unarmored', acBonus: 0, dexCap: 10 },
  { id: 'explorers_clothing', name: "Explorer's Clothing", category: 'unarmored', acBonus: 0, dexCap: 5 },
  { id:'padded_armor', name:'Padded Armor', category:'light', acBonus:1, dexCap:3 },
  { id:'scale_mail', name:'Scale Mail', category:'medium', acBonus:3, dexCap:2 },
  { id: 'leather', name: 'Leather Armor', category: 'light', acBonus: 1, dexCap: 4 },
  { id: 'studded_leather', name: 'Studded Leather', category: 'light', acBonus: 2, dexCap: 3 },
  { id: 'chain_shirt', name: 'Chain Shirt', category: 'light', acBonus: 2, dexCap: 3 },
  { id: 'hide', name: 'Hide Armor', category: 'medium', acBonus: 3, dexCap: 2 },
  { id: 'breastplate', name: 'Breastplate', category: 'medium', acBonus: 4, dexCap: 1 },
  { id:'chain_mail',name:'Chain Mail',category:'medium',acBonus:4,dexCap:1 },
  { id:'splint_mail',name:'Splint Mail',category:'heavy',acBonus:5,dexCap:1 },
  { id: 'half_plate', name: 'Half Plate', category: 'heavy', acBonus: 5, dexCap: 1 },
  { id: 'full_plate', name: 'Full Plate', category: 'heavy', acBonus: 6, dexCap: 0 },
];

// Project the ordinary physical defense of low-level common base suits using
// the existing AC, armor-check, Speed and inventory/rune ownership contracts.
// Unsupported special armor traits stay out of starting choices. Comfort's
// overnight benefit and bundled undercoats/gauntlets are not claimed here.
// Laminar's broken-armor adjustment is deferred until armor damage is owned;
// Hindering's independent Speed penalty uses the shared armor speed primitive.
// Aquadynamic uses the contextual armor check primitive. Reviewed adjusted
// armor preserves the permanent source statistics; applying/swapping armor
// adjustments and timing the don/doff activity remain outside this projection.
const ordinaryArmorTraits=new Set(['comfort','flexible','noisy','bulwark','laminar','hindering','aquadynamic','inscribed','adjusted']);
function additionalBaseArmor(existing:readonly ArmorCatalogItem[]):ArmorCatalogItem[]{
 const nameKey=(name:string)=>name.toLowerCase().replace(/ armor$/,'');
 const ids=new Set(existing.map(a=>a.id)),names=new Set(existing.map(a=>nameKey(a.name)));
 const result:ArmorCatalogItem[]=[];
 for(const record of orcFirst(searchEquipment({type:'armor',maxLevel:1,commonOnly:true}))){
  if(!record.baseItem||!record.t.every(t=>ordinaryArmorTraits.has(t)))continue;
  if(record.t.includes('adjusted')&&!['equipment:Hg7btiITMu6Zf2EU','equipment:bZHqPBdQjPS02Rd4'].includes(record.id))continue;
  const armor=mundaneArmorRecord(record),source=lookupEquipmentSourceMechanics(record.id);
  if(!armor||!source||!Array.isArray(source.system.rules)||source.system.rules.length)continue;
  // Splint mail has the same bundled undercoat/gauntlets as existing plate.
  // Admit its ordinary defense, not automatic acquisition of those pieces.
  if(source.sourceReferences?.length&&record.baseItem!=='splint-mail')continue;
  if(resolveEquipmentReference(undefined,[record.n],'armor')?.id!==record.id)continue;
  const {checkPenalty,speedPenalty}=record.stats;
  const strength=record.stats.strength??(record.category==='unarmored'&&checkPenalty===0&&speedPenalty===0?0:undefined);
  if(typeof checkPenalty!=='number'||!Number.isSafeInteger(checkPenalty)||checkPenalty>0||
     typeof speedPenalty!=='number'||!Number.isSafeInteger(speedPenalty)||speedPenalty>0||
     typeof strength!=='number'||!Number.isSafeInteger(strength))continue;
  if(ids.has(record.baseItem)||names.has(nameKey(record.n)))continue;
  ids.add(record.baseItem);names.add(nameKey(record.n));
  result.push({...armor,id:record.baseItem,sourceId:record.id});
 }
 return result;
}
export const ARMOR_CATALOG:ArmorCatalogItem[]=[...LEGACY_ARMOR_CATALOG,...additionalBaseArmor(LEGACY_ARMOR_CATALOG)];

const LEGACY_SHIELD_CATALOG: ShieldCatalogItem[] = [
  { id: 'none', name: 'No Shield', acBonus: 0, hardness: 0, maxHp: 0 },
  { id: 'buckler', sourceId:'equipment:1k3AsSW7lpU0kEpY', name: 'Buckler', acBonus: 1, hardness: 3, maxHp: 6 },
  { id: 'wooden_shield', sourceId:'equipment:ezVp13Uw8cWW08Da', name: 'Wooden Shield', acBonus: 2, hardness: 3, maxHp: 12 },
  { id: 'steel_shield', sourceId:'equipment:Yr9yCuJiAlFh3QEB', name: 'Steel Shield', acBonus: 2, hardness: 5, maxHp: 20 },
  { id: 'tower_shield', sourceId:'equipment:ltundBNFAnP7bgPr', name: 'Tower Shield', acBonus: 2, hardness: 5, maxHp: 20 },
];

// Ordinary hand-held shields, including the shared Deflecting block trait.
// Hefty and shield Take Cover use the same source-bound physical facts.
// Inscribed equipment admits ordinary defense only; inscription and scroll
// activation remain manual. Other specialized traits remain gated.
function additionalBaseShields(existing:readonly ShieldCatalogItem[]):ShieldCatalogItem[]{
 const ids=new Set(existing.map(s=>s.id)),names=new Set(existing.map(s=>s.name.toLowerCase()));
 const result:ShieldCatalogItem[]=[];
 for(const record of orcFirst(searchEquipment({type:'shield',maxLevel:1,commonOnly:true}))){
  const {acBonus,hardness,hp,runes,material,speedPenalty}=record.stats as {acBonus?:number;hardness?:number;hp?:{max?:number};runes?:{reinforcing?:number};material?:{grade?:unknown;type?:unknown};speedPenalty?:number};
  const source=lookupEquipmentSourceMechanics(record.id);
  const cover=source?.sourceReferences?.length===1&&source.sourceReferences[0]==='@UUID[Compendium.pf2e.actionspf2e.Item.Take Cover]';
  const hefty=record.t.length===1&&/^hefty-\d+$/.test(record.t[0]);
  const ordinary=record.l===0&&record.t.every(t=>['deflecting-bludgeoning','deflecting-slashing','deflecting-physical-ranged','inscribed'].includes(t))&&speedPenalty===0&&!source?.sourceReferences?.length;
  const heavy=hefty&&cover&&typeof speedPenalty==='number'&&Number.isSafeInteger(speedPenalty)&&speedPenalty<0;
  if(!record.baseItem||!ordinary&&!heavy||runes?.reinforcing!==0||material?.grade!=null||material?.type!=null||!source||!Array.isArray(source.system.rules)||source.system.rules.length)continue;
  if(typeof acBonus!=='number'||!Number.isSafeInteger(acBonus)||acBonus<=0||typeof hardness!=='number'||!Number.isSafeInteger(hardness)||hardness<0||typeof hp?.max!=='number'||!Number.isSafeInteger(hp.max)||hp.max<=0)continue;
  if(resolveEquipmentReference(undefined,[record.n],'shield')?.id!==record.id||ids.has(record.baseItem)||names.has(record.n.toLowerCase()))continue;
  ids.add(record.baseItem);names.add(record.n.toLowerCase());result.push({id:record.baseItem,sourceId:record.id,name:record.n,acBonus,hardness,maxHp:hp.max});
 }
 return result;
}
export const SHIELD_CATALOG:ShieldCatalogItem[]=[...LEGACY_SHIELD_CATALOG,...additionalBaseShields(LEGACY_SHIELD_CATALOG)];

/** The second of two identical starting weapons, one for each hand. */
export const PAIRED_WEAPON='-second';
/** The catalogue row behind a starting weapon on a character built here. */
export const startingWeaponItem=(weaponId:string):WeaponCatalogItem|undefined=>WEAPON_CATALOG.find(w=>weaponId==='wpn-b-'+w.id||weaponId==='wpn-b-'+w.id+PAIRED_WEAPON);
