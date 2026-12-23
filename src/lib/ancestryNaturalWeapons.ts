import naturalStrikeArchive from '../data/characterBuilder/ancestryNaturalStrikes.json';
import { ancestryIdentity } from './characterSourceFacts';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {VERSATILE_ATTACKS} from './versatileHeritageChoices';
import type { Combatant, WeaponAttack, AttributeKey, ProficiencyRank, ImportedFeat } from '../types/pf2e';

interface NaturalStrikeRow {sourceId:string;ancestry:string|null;heritage:string|null;id:string;name:string;type:string;die:number;group:'brawling'|'dart';traits:string[];range?:number;excludeHeritage?:string;/** Offered only as this answer of the heritage. */choice?:string}
const naturalRows=naturalStrikeArchive as NaturalStrikeRow[];
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const crown={feat:'Crown of Bone',sourceId:'feats:pC9sGxKBOGWQLOuw'};
const sarangayHorns='ancestry-heritage-LhgVj9GhPsXGfwAM';
const aspect={feat:'Draconic Aspect',sourceId:'feats:U38YThMudfDihnj1'};
const deadlyAspect={feat:'Deadly Aspect',sourceId:'feats:7EbfPEq1Hd2s2wAh'};
const tenacious={feat:'Tenacious Jaws',sourceId:'feats:1KtlTS3dWcqRWwb8'};
function nativeMelee(w:WeaponAttack){return w.weaponCategory==='unarmed'&&w.group==='brawling'&&!w.isRanged&&w.traits.includes('unarmed');}
const protectiveClaws={feat:'Protective Claws',sourceId:'feats:f9YlMYWMjd0zoyy0'};
const viciousClawId='ancestry-heritage-x5S4MNQ0aqUmgHcC';
function viciousClaw(w:WeaponAttack){return w.id===viciousClawId&&nativeMelee(w)&&w.damageType==='slashing'&&w.damageDie===6;}
function protectiveClawsAcquired(feats:readonly ImportedFeat[],level:number){return level>=5&&(ownedFixedAncestrySource(feats,level,protectiveClaws,revision)?.level??0)>=5;}
export function ownedProtectiveClaws(actor:Partial<Pick<Combatant,'side'|'masterCombatantId'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'level'|'feats'>>,w:WeaponAttack){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&ancestryIdentity(actor.playerAncestry??'')==='goloma'&&ancestryIdentity(actor.playerHeritage??'')==='vicious goloma'&&viciousClaw(w)&&w.traits.includes('parry')&&protectiveClawsAcquired(actor.feats??[],actor.level??0);
}
export function ownedCrownOfBone(actor:Combatant,w:WeaponAttack){
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&ancestryIdentity(actor.playerAncestry??'')==='sarangay'&&w.id===sarangayHorns&&nativeMelee(w)&&w.damageType==='piercing'&&w.damageDie===8&&w.traits.includes('concussive')&&!!ownedFixedAncestrySource(actor.feats??[],actor.level,crown,revision);
}
/** Only the recorded Draconic Aspect attack is upgraded, preserving the base
 * attack, runes and accumulated weapon traits during advancement. */
export function projectDraconicNaturalUpgrade(w:WeaponAttack,heritage:string,feats:readonly ImportedFeat[],level:number,choice?:string):WeaponAttack{
 if(ancestryIdentity(heritage)!=='dragonblood'||level<5||!nativeMelee(w)||!ownedFixedAncestrySource(feats,level,aspect,revision))return w;
 const expected=VERSATILE_ATTACKS['Draconic Aspect'].find(a=>a.name===choice);
 if(!expected||w.id!=='ancestry-feat-draconic-aspect-'+expected.name.toLowerCase()||w.damageType!==expected.type||!expected.traits.every(t=>w.traits.includes(t)))return w;
 const traits=[...w.traits];
 if((ownedFixedAncestrySource(feats,level,deadlyAspect,revision)?.level??0)>=5)traits.push('deadly d8');
 if(expected.name==='Jaws'&&(ownedFixedAncestrySource(feats,level,tenacious,revision)?.level??0)>=5)traits.push('grapple');
 return traits.length===w.traits.length?w:{...w,traits:[...new Set(traits)]};
}
const naturalUpgradeRows:readonly {feat:string;sourceId:string;ancestry:string;heritage?:string;id:string;damageType:string;oldDie:number;die:number;trait?:string}[]=[
 {feat:crown.feat,sourceId:crown.sourceId,ancestry:'sarangay',id:sarangayHorns,damageType:'piercing',oldDie:6,die:8,trait:'concussive'},
 {feat:'Crunch',sourceId:'feats:aOhZUMCn0o2ZMkdW',ancestry:'kholo',id:'ancestry-heritage-jatezR4bENwhC6GL',damageType:'piercing',oldDie:6,die:8,trait:'grapple'},
 {feat:'Vicious Incisors',sourceId:'feats:QHwajD5n8P3oS9Wb',ancestry:'ratfolk',id:'ancestry-heritage-sW4ObB8wyLPPYvGj',damageType:'piercing',oldDie:4,die:6,trait:'backstabber'},
 {feat:'Steelhoof',sourceId:'feats:eXJR3U9UcwMpSWgJ',ancestry:'centaur',heritage:'ironhoof centaur',id:'ancestry-heritage-XQp3uReCgoXS8hCJ',damageType:'bludgeoning',oldDie:6,die:8},
];
/** Modify the same native unarmed profile; never add a duplicate attack or
 * alter attack totals, damage dice count, specialization, or handwrap runes. */
export function projectAncestryNaturalUpgrade(weapon:WeaponAttack,ancestry:string,feats:readonly ImportedFeat[],level:number,heritage=''):WeaponAttack{
 // Murderous Thorns: the trait needs the Hidden Thorn attack, so its exact id is the second condition.
 if(ancestryIdentity(ancestry)==='ghoran'&&weapon.id==='ancestry-feat-AoibfCoLi2FaTvcH'&&weapon.weaponCategory==='unarmed'&&weapon.group==='knife'&&
  ownedFixedAncestrySource(feats,level,{feat:'Murderous Thorns',sourceId:'feats:Crcz9cW0To2pkfSy'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'))
  return {...weapon,traits:[...new Set([...weapon.traits,'deadly d6'])]};
 if(ancestryIdentity(ancestry)==='goloma'&&viciousClaw(weapon)&&protectiveClawsAcquired(feats,level))
  return {...weapon,traits:[...new Set([...weapon.traits,'parry'])]};
 if(ancestryIdentity(ancestry)==='tengu'&&weapon.id==='ancestry-heritage-qJD3PJdoSXFrZEwr'&&weapon.weaponCategory==='unarmed'&&weapon.group==='brawling'&&weapon.damageType==='piercing'&&!weapon.isRanged&&(ownedFixedAncestrySource(feats,level,{feat:'Dogfang Bite',sourceId:'feats:wigOSPSxXnapFxeh'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?.level??0)>=5)
  return {...weapon,traits:[...new Set([...weapon.traits,'versatile s'])]};
 const row=naturalUpgradeRows.find(r=>r.ancestry===ancestryIdentity(ancestry)&&(!r.heritage||r.heritage===ancestryIdentity(heritage))&&r.id===weapon.id&&
  ownedFixedAncestrySource(feats,level,r,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
 if(!row||weapon.weaponCategory!=='unarmed'||weapon.group!=='brawling'||weapon.damageType!==row.damageType||weapon.isRanged||weapon.damageDie!==row.oldDie)return weapon;
 return {...weapon,damageDie:row.die,traits:row.trait?[...new Set([...weapon.traits,row.trait])]:weapon.traits};
}
/** Native builder only. Exact source ancestry/heritage pairing, no unconditional
 * activation of choice/form-dependent strikes. Imported weapon totals remain authoritative. */
export function heritageNaturalWeapons(ancestry:string,heritage:string,level:number,mods:Record<AttributeKey,number>,rank:ProficiencyRank,specialization:number,thief=false,feats:readonly ImportedFeat[]=[],choice?:string):WeaponAttack[]{
 return naturalRows.filter(r=>(r.choice===undefined||r.choice===choice)&&(r.ancestry===null||ancestryIdentity(ancestry)===ancestryIdentity(r.ancestry))&&
  (r.heritage===null||ancestryIdentity(heritage)===ancestryIdentity(r.heritage))&&
  (!r.excludeHeritage||ancestryIdentity(heritage)!==ancestryIdentity(r.excludeHeritage))).map(r=>{
    const littlehorn=ancestryIdentity(ancestry)==='minotaur'&&ancestryIdentity(heritage)==='littlehorn minotaur'&&r.sourceId==='ancestry-features:hUpYTsbLcBg4UcVp';
    const sharp=ancestryIdentity(ancestry)==='goblin'&&ancestryIdentity(heritage)==='razortooth goblin'&&r.sourceId==='heritages:a6F2WjYU8D0suT8T'&&ownedFixedAncestrySource(feats,level,{feat:'Fang Sharpener',sourceId:'feats:FnGOkNyLF4w3FyqZ'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
    const traits=sharp?r.traits.filter(t=>t!=='finesse'):r.traits;
    const finesse=traits.includes('finesse'),attribute=r.range||finesse&&mods.dex>mods.str?'dex':'str';
    return projectAncestryNaturalUpgrade({id:'ancestry-heritage-'+r.id,name:r.name,group:r.group,weaponCategory:'unarmed',attackBonus:mods[attribute]+(rank?level+rank:0),
    attackAttribute:attribute,potency:0,striking:0,damageSourceInventory:{materials:[],propertyRunesKnown:true},
    handsRequired:0,attackHands:0,damageDice:1,damageDie:sharp?8:littlehorn?6:r.die,damageBonus:(r.range?0:thief&&finesse?mods.dex:mods.str)+specialization,damageType:r.type,
    propertyRunes:[],isRanged:!!r.range,rangeIncrementFt:r.range,reachFt:5,reload:0,loaded:true,traits:littlehorn?[...traits,'agile']:[...traits]},ancestry,feats,level,heritage);
  });
}


export {naturalRows as heritageNaturalStrikeBindings};
