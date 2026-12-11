import type {CharacterSheet,Combatant,DailyResources,WeaponAttack,InventoryItemEntry} from '../../../types/pf2e';
import {ownedArmorInnovation,wornArmorInnovationId} from './inventorArmorInnovation';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {lookupEquipment} from '../../equipmentCompendium';

export const INNOVATION='class-features:jIAgXe2FetAKBwt7';
export const WEAPON_INNOVATION='class-features:bok3P78CMchFibxC';
export const ENTANGLING_FORM='class-features:Z1au5zxYcjZvdQpd';
export const EXPLODE='actions:naKVqd8POxcnGclz';
export type WeaponInnovation={itemId:string;weaponId:string;documentId:string;modification:typeof ENTANGLING_FORM};
type Owner=Pick<CharacterSheet,'id'|'className'|'level'|'feats'>;
function ownsWeaponInnovation(pc:Owner){
 return ownsClassChoice(pc,{className:'Inventor',level:1,parentId:INNOVATION,choiceId:WEAPON_INNOVATION,action:{id:ENTANGLING_FORM,cost:'passive'}});
}
function eligibleWeapon(w:WeaponAttack){
 const item=w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId);
 return !!item&&item.type==='weapon'&&item.l===0&&item.ra==='common'&&['ORC','OGL'].includes(item.license)&&
 ['simple','martial'].includes(w.weaponCategory??item.category??'')&&!w.isRanged&&!w.traits.some(t=>['unarmed','consumable'].includes(t.toLowerCase()));
}
/** One explicitly selected primary melee weapon, one exact modification grant.
 * No lookup by displayed weapon name and no modification of secondary copies. */
export function initialWeaponInnovation(pc:CharacterSheet,primaryWeaponId:string):WeaponInnovation|undefined{
 if(pc.source!=='builder'||!ownsWeaponInnovation(pc))return;
 const w=pc.weapons.find(w=>w.id===primaryWeaponId);
 const rows=pc.inventory?.filter(i=>i.linkedWeaponId===primaryWeaponId)??[];
 if(!w||!eligibleWeapon(w)||rows.length!==1||rows[0].equipmentSourceId!==w.equipmentSourceId||rows[0].quantity!==1)return;
 return {itemId:rows[0].id,weaponId:w.id,documentId:w.equipmentSourceId!,modification:ENTANGLING_FORM};
}
export function projectWeaponInnovation(pc:CharacterSheet):WeaponInnovation|undefined{
 const i=pc.weaponInnovation;
 if(!i||i.modification!==ENTANGLING_FORM||!ownsWeaponInnovation(pc))return;
 const rows=pc.inventory?.filter(row=>row.id===i.itemId)??[],w=pc.weapons.filter(w=>w.id===i.weaponId);
 if(rows.length!==1||w.length!==1||rows[0].linkedWeaponId!==i.weaponId||rows[0].equipmentSourceId!==i.documentId||rows[0].quantity!==1||
 rows[0].category!=='weapon'||rows[0].carryState==='dropped'||w[0].equipmentSourceId!==i.documentId||!eligibleWeapon(w[0]))return;
 return i;
}
export function innovationWeaponTraits(pc:CharacterSheet,w:WeaponAttack):WeaponAttack{
 const i=projectWeaponInnovation(pc);
 if(i?.weaponId!==w.id)return w;
 const traits=[...w.traits];for(const trait of ['Disarm','Grapple','Trip'])if(!traits.some(t=>t.toLowerCase()===trait.toLowerCase()))traits.push(trait);
 return {...w,traits};
}
export function isInnovationStartingGrant(pc:CharacterSheet,item:InventoryItemEntry){
 const i=projectWeaponInnovation(pc);
 return i?.itemId===item.id&&item.linkedWeaponId===i.weaponId&&item.itemLevel===0;
}
export function wieldedInnovation(a:Combatant):WeaponAttack|undefined{
 if(a.side!=='pc'||a.masterCombatantId||a.defeated||!a.weaponInnovation||!ownsWeaponInnovation({id:a.id,className:a.className??'',level:a.level,feats:a.feats??[]}))return;
 const i=a.weaponInnovation,w=a.weapons.find(w=>w.id===i.weaponId&&w.equipmentSourceId===i.documentId);
 return w&&eligibleWeapon(w)&&i.modification===ENTANGLING_FORM&&(a.heldWeaponHands?.[w.id]??0)>=(w.attackHands??w.handsRequired??1)?w:undefined;
}

/** Common physical item authority for weapon and worn armor activities. */
export function activeInnovationItemId(a:Combatant):string|undefined{
 if(a.defeated)return;
 return wieldedInnovation(a)?a.weaponInnovation?.itemId:wornArmorInnovationId(a);
}
export function retuneInnovation(pc:CharacterSheet,daily:DailyResources|undefined):DailyResources|undefined{
 const innovation=projectWeaponInnovation(pc)??(ownedArmorInnovation(pc)?{itemId:ownedArmorInnovation(pc)!.id}:undefined);
 if(!innovation||daily?.unstableInnovationItemId!==innovation.itemId)return daily;
 const next={...daily};delete next.unstableInnovationItemId;return next;
}
export function planInnovationRetuning(eligible:readonly CharacterSheet[],daily:Readonly<Record<string,DailyResources>>,busyPcId?:string){
 const retuning=eligible.filter(p=>p.id!==busyPcId&&retuneInnovation(p,daily[p.id])!==daily[p.id]);
 return {ids:new Set(retuning.map(p=>p.id)),note:retuning.length?retuning.map(p=>p.name).join(', ')+' retune innovation':undefined,apply:(prev:Record<string,DailyResources>)=>{
  const next={...prev};for(const p of retuning)next[p.id]=retuneInnovation(p,prev[p.id])??prev[p.id];return next;
 }};
}
