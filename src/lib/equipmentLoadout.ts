import type { CharacterSheet, InventoryItem, ProficiencyRank, WeaponAttack } from '../types/pf2e';
import { lookupEquipment, lookupEquipmentByName, type EquipmentRecord } from './equipmentCompendium';
import { getWeaponSpecializationBonus } from './pf2eClassProgression';
import { inferWeaponGroup } from './pf2eCompendium';
import { importedShield } from './importedEquipment';
import { weaponPotency, weaponStriking } from './equipmentRunes';
import { weaponAmmunition } from './ammunition';

export const validRank=(rank:number):rank is ProficiencyRank=>[0,2,4,6,8].includes(rank);
const prof=(level:number,rank:ProficiencyRank)=>rank>0?level+rank:0;
const rec=(item:InventoryItem)=>item.compendiumId?lookupEquipment(item.compendiumId):lookupEquipmentByName(item.name);
function mundane(record:EquipmentRecord){
 const runes=record.stats.runes;
 return record.l===0&&(!runes||typeof runes==='object'&&Object.values(runes).every(v=>v===0||v===null||(Array.isArray(v)&&v.length===0)));
}
export function buildOwnedWeapon(pc:CharacterSheet,item:InventoryItem,rank:ProficiencyRank):WeaponAttack|undefined{
 const r=rec(item);
 if(!r||r.type!=='weapon'||!mundane(r)||!validRank(rank))return;
 const damage=r.stats.damage as {dice?:unknown;die?:unknown;damageType?:unknown}|undefined;
 const die=Number(String(damage?.die??'').replace(/^d/i,''));
 if(![4,6,8,10,12].includes(die)||damage?.dice!==1||typeof damage.damageType!=='string')return;
 const range=typeof r.stats.range==='number'&&r.stats.range>0?r.stats.range:undefined;
 const ranged=range!==undefined;
 const traits=r.t.map(t=>t.replace(/-/g,' '));
 // Avoid silently simplifying combination, attached, repeating, capacity, or other special weapons.
 if(r.t.some(t=>/^(combination|attached|repeating|capacity|double-barrel|fatal-aim|modular|kickback|scatter|volley)/.test(t)))return;
 // Thrown weapons require a separate held-item and recovery lifecycle; don't offer unlimited strikes.
 if(r.t.some(t=>t.startsWith('thrown')))return;
 if(ranged&&!weaponAmmunition(r.n))return;
 const thrown=r.t.some(t=>t.startsWith('thrown'));
 const finesse=r.t.includes('finesse');
 const ability=ranged?pc.attributes.dex:finesse?Math.max(pc.attributes.dex,pc.attributes.str):pc.attributes.str;
 const thief=/thief/i.test(pc.subclass??'')||pc.specials?.some(s=>/thief racket/i.test(s));
 const damageAbility=!ranged||thrown?(thief&&finesse?pc.attributes.dex:pc.attributes.str):r.t.includes('propulsive')?(pc.attributes.str<0?pc.attributes.str:Math.floor(pc.attributes.str/2)):0;
 const reloadData=r.stats.reload as {value?:unknown}|undefined;
 const reload=Number(reloadData?.value??0);
 if(!Number.isInteger(reload)||reload<0||reload>2)return;
 const group=inferWeaponGroup(r.n);
 return {id:item.id,name:item.name,ownedItem:{...item,quantity:1,location:'carried'},proficiencyRank:rank,group,attackBonus:ability+prof(pc.level,rank),
 damageDice:1,damageDie:die,damageBonus:damageAbility+getWeaponSpecializationBonus(pc.className,pc.level,rank),damageType:damage.damageType,
 propertyRunes:[],potencyRune:0,strikingRune:0,ammunition:ranged&&!thrown?weaponAmmunition(r.n):undefined,isRanged:ranged,rangeIncrementFt:range,reachFt:r.t.includes('reach')?10:5,reload,loaded:true,traits};
}
export function canStowWeapon(w:WeaponAttack){
 return !!w.ownedItem&&weaponPotency(w)===0&&weaponStriking(w)===0&&!w.propertyRunes.length;
}
export function buildOwnedShield(item:InventoryItem){
 const record=rec(item);
 if(!record||record.type!=='shield'||(!mundane(record)&&!(record.l===4&&record.n.toLowerCase()==='sturdy shield (minor)')))return;
 const shield=importedShield(record.n);
 if(!shield)return;
 const stats=item.minorReinforcingRune?minorReinforcedStats(shield):shield;
 return {...stats,ownedItem:{...item,quantity:1,location:'carried' as const},currentHp:Math.max(0,Math.min(stats.maxHp,item.shieldHp??stats.maxHp))};
}
export function armorStats(item:InventoryItem){
 const r=rec(item);
 if(!r||r.type!=='armor'||!mundane(r))return;
 const {acBonus,dexCap,checkPenalty,speedPenalty,strength}=r.stats;
 if(typeof acBonus!=='number'||typeof dexCap!=='number'||typeof checkPenalty!=='number'||typeof speedPenalty!=='number'||typeof strength!=='number')return;
 return {acBonus,dexCap,checkPenalty,speedPenalty,strength,category:r.category,traits:r.t};
}
export function armorContribution(pc:CharacterSheet,item:InventoryItem,rank:ProficiencyRank){
 const s=armorStats(item);if(!s||!validRank(rank))return;
 return {ac:Math.min(pc.attributes.dex,s.dexCap)+s.acBonus+prof(pc.level,rank),
 speed:pc.attributes.str>=s.strength?Math.min(0,s.speedPenalty+5):s.speedPenalty,
 check:pc.attributes.str>=s.strength?0:s.checkPenalty};
}

export function refreshOwnedWeapon(pc:CharacterSheet,w:WeaponAttack,rank:ProficiencyRank=w.proficiencyRank??0):WeaponAttack{
 if(!w.ownedItem||w.proficiencyRank===undefined)return w;
 const base=buildOwnedWeapon(pc,w.ownedItem,rank);
 if(!base)return w;
 return {...w,proficiencyRank:rank,attackBonus:base.attackBonus+weaponPotency(w),damageBonus:base.damageBonus};
}

// A reinforcing rune cannot reduce stats already above its caps.
export function minorReinforcedStats<T extends {hardness:number;maxHp:number;brokenThreshold?:number}>(shield:T):T {
 const bt=shield.brokenThreshold??Math.floor(shield.maxHp/2);
 return {...shield,hardness:Math.max(shield.hardness,Math.min(8,shield.hardness+3)),maxHp:Math.max(shield.maxHp,Math.min(64,shield.maxHp+44)),brokenThreshold:Math.max(bt,Math.min(32,bt+22))};
}
export function applyMinorReinforcingRune(shield:NonNullable<CharacterSheet['shield']>){
 if(!shield.ownedItem||shield.ownedItem.minorReinforcingRune||shield.currentHp<=0)return;
 const stats=minorReinforcedStats(shield);
 if(stats.maxHp===shield.maxHp&&stats.hardness===shield.hardness&&stats.brokenThreshold===shield.brokenThreshold)return;
 return {...stats,currentHp:Math.min(stats.maxHp,shield.currentHp+stats.maxHp-shield.maxHp),
   ownedItem:{...shield.ownedItem,minorReinforcingRune:true}};
}
export function repairShieldHp(shield:NonNullable<CharacterSheet['shield']>,hpRestored:number){
 if(shield.currentHp<=0||shield.currentHp>=shield.maxHp||!Number.isSafeInteger(hpRestored)||hpRestored<=0)return;
 return {...shield,currentHp:Math.min(shield.maxHp,shield.currentHp+hpRestored)};
}
