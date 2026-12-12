import naturalStrikeArchive from '../data/characterBuilder/ancestryNaturalStrikes.json';
import { ancestryIdentity } from './characterSourceFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import type { WeaponAttack, AttributeKey, ProficiencyRank, ImportedFeat } from '../types/pf2e';

interface NaturalStrikeRow {sourceId:string;ancestry:string|null;heritage:string|null;id:string;name:string;type:string;die:number;group:'brawling'|'dart';traits:string[];range?:number;excludeHeritage?:string}
const naturalRows=naturalStrikeArchive as NaturalStrikeRow[];
const naturalUpgradeRows=[
 {feat:'Crunch',sourceId:'feats:aOhZUMCn0o2ZMkdW',ancestry:'kholo',id:'ancestry-heritage-jatezR4bENwhC6GL',oldDie:6,die:8,trait:'grapple'},
 {feat:'Vicious Incisors',sourceId:'feats:QHwajD5n8P3oS9Wb',ancestry:'ratfolk',id:'ancestry-heritage-sW4ObB8wyLPPYvGj',oldDie:4,die:6,trait:'backstabber'},
] as const;
/** Modify the same native unarmed profile; never add a duplicate attack or
 * alter attack totals, damage dice count, specialization, or handwrap runes. */
export function projectAncestryNaturalUpgrade(weapon:WeaponAttack,ancestry:string,feats:readonly ImportedFeat[],level:number):WeaponAttack{
 if(ancestryIdentity(ancestry)==='tengu'&&weapon.id==='ancestry-heritage-qJD3PJdoSXFrZEwr'&&weapon.weaponCategory==='unarmed'&&weapon.group==='brawling'&&weapon.damageType==='piercing'&&!weapon.isRanged&&(ownedFixedAncestrySource(feats,level,{feat:'Dogfang Bite',sourceId:'feats:wigOSPSxXnapFxeh'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5)
  return {...weapon,traits:[...new Set([...weapon.traits,'versatile s'])]};
 const row=naturalUpgradeRows.find(r=>r.ancestry===ancestryIdentity(ancestry)&&r.id===weapon.id&&
  ownedFixedAncestrySource(feats,level,r,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
 if(!row||weapon.weaponCategory!=='unarmed'||weapon.group!=='brawling'||weapon.damageType!=='piercing'||weapon.isRanged||weapon.damageDie!==row.oldDie)return weapon;
 return {...weapon,damageDie:row.die,traits:[...new Set([...weapon.traits,row.trait])]};
}
/** Native builder only. Exact source ancestry/heritage pairing, no unconditional
 * activation of choice/form-dependent strikes. Imported weapon totals remain authoritative. */
export function heritageNaturalWeapons(ancestry:string,heritage:string,level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,specialization:number,thief=false,feats:readonly ImportedFeat[]=[]):WeaponAttack[]{
 return naturalRows.filter(r=>(r.ancestry===null||ancestryIdentity(ancestry)===ancestryIdentity(r.ancestry))&&
  (r.heritage===null||ancestryIdentity(heritage)===ancestryIdentity(r.heritage))&&
  (!r.excludeHeritage||ancestryIdentity(heritage)!==ancestryIdentity(r.excludeHeritage))).map(r=>{
    const littlehorn=ancestryIdentity(ancestry)==='minotaur'&&ancestryIdentity(heritage)==='littlehorn minotaur'&&r.sourceId==='ancestry-features:hUpYTsbLcBg4UcVp';
    const sharp=ancestryIdentity(ancestry)==='goblin'&&ancestryIdentity(heritage)==='razortooth goblin'&&r.sourceId==='heritages:a6F2WjYU8D0suT8T'&&ownedFixedAncestrySource(feats,level,{feat:'Fang Sharpener',sourceId:'feats:FnGOkNyLF4w3FyqZ'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
    const traits=sharp?r.traits.filter(t=>t!=='finesse'):r.traits;
    const finesse=traits.includes('finesse'),attribute=r.range||finesse&&mods.dex>mods.str?'dex':'str';
    return projectAncestryNaturalUpgrade({id:'ancestry-heritage-'+r.id,name:r.name,group:r.group,weaponCategory:'unarmed',attackBonus:mods[attribute]+(rank?level+rank:0),
    attackAttribute:attribute,potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true},
    handsRequired:0,attackHands:0,damageDice:1,damageDie:sharp?8:littlehorn?6:r.die,damageBonus:(r.range?0:thief&&finesse?mods.dex:mods.str)+specialization,damageType:r.type,
    propertyRunes:[],isRanged:!!r.range,rangeIncrementFt:r.range,reachFt:5,reload:0,loaded:true,traits:littlehorn?[...traits,'agile']:[...traits]},ancestry,feats,level);
  });
}


export {naturalRows as heritageNaturalStrikeBindings};
