import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {ProficiencyRank} from '../../../types/pf2e/core';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import {lookupEquipment,offeredEquipmentNamed} from '../../equipmentCompendium';
import {mundaneWeaponProfile} from '../../inventoryWeapon';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {availableHands} from '../../playerEquipmentRules';

/** Flashforge (Rage of Elements): a weapon of metal that lasts 10 minutes, or until a flat check fails after a use. */
export const FLASHFORGE='feats:S3NFO9meH9b08oiN';
const PREFIX='flashforge:';
const mark=(c:ConditionInstance)=>c.name==='Flashforged Item'&&c.sourceId===FLASHFORGE;
const forgedId=(c:ConditionInstance)=>PREFIX+c.applicationId;
/** Whole weapons a smith could make of one metal. Those meant to be thrown stay in the hand here, so they are left out. */
const forgeable=()=>WEAPON_CATALOG.filter(w=>{
 const row=w.sourceId?lookupEquipment(w.sourceId):offeredEquipmentNamed(w.name,'weapon').find(e=>e.l===0);
 return !w.isRanged&&w.category!=='unarmed'&&!w.favoredOnly&&!w.potency&&(w.itemLevel??0)===0&&['axe','brawling','club','flail','hammer','knife','pick','polearm','spear','sword'].includes(w.group)&&
  row?.type==='weapon'&&row.ra==='common'&&(row.bulk==='L'||Number(row.bulk??0)<=1)&&!w.traits.some(t=>/^(thrown|free-hand|attached|combination)/i.test(t));
});
const rankWith=(actor:Combatant,w:ReturnType<typeof forgeable>[number]):ProficiencyRank=>getClassWeaponRank(actor.className??'',actor.level,w.category,w.group,undefined,actor.playerSubclass);
/** What this creature could use, strongest first. */
export function forgeableWeapons(actor:Combatant){
 const free=availableHands(actor);
 if(actor.side!=='pc'||actor.masterCombatantId||actor.battleForm||!actor.className||!actor.playerAttributes||!actor.weapons||!actor.heldWeaponHands)return [];
 return forgeable().filter(w=>w.hands<=free&&rankWith(actor,w)>0).sort((a,b)=>b.die-a.die||a.name.localeCompare(b.name));
}
/** `uses` is rolled when the item forms: how often the flat check holds never depends on when it is looked at. */
export function forgeWeapon(actor:Combatant,catalogId:string,applicationId:string,uses:number,nowSeconds:number|undefined):Combatant|undefined{
 const item=forgeableWeapons(actor).find(w=>w.id===catalogId);
 if(!item||!actor.playerAttributes)return;
 const made=mundaneWeaponProfile(item,PREFIX+applicationId,actor.className!,actor.level,actor.playerAttributes,rankWith(actor,item),false);
 const weapon:WeaponAttack={...made,name:'Flashforged '+item.name};
 const held:Combatant={...actor,weapons:[...actor.weapons,weapon],heldWeaponHands:{...actor.heldWeaponHands,[weapon.id]:item.hands},
  conditions:[...actor.conditions,{name:'Flashforged Item',sourceId:FLASHFORGE,applicationId,value:uses,...(nowSeconds===undefined?{}:{expiresAtSeconds:nowSeconds+600})}]};
 return {...held,freeHands:availableHands(held)};
}
/** One more use. At zero the item is only waiting for the action to end. */
export const useForgedWeapon=<T extends Pick<Combatant,'conditions'>>(actor:T,weaponId:unknown):T=>typeof weaponId==='string'&&weaponId.startsWith(PREFIX)?
 {...actor,conditions:actor.conditions.map(c=>mark(c)&&forgedId(c)===weaponId?{...c,value:Math.max(0,(c.value??1)-1)}:c)}:actor;
const forgedWeaponSpent=(actor:{conditions?:readonly ConditionInstance[]},weaponId:string):boolean=>weaponId.startsWith(PREFIX)&&!actor.conditions?.some(c=>mark(c)&&forgedId(c)===weaponId&&(c.value??0)>0);
/** Spent or expired items leave the hand. */
export function reconcileForgedWeapons<T extends Combatant>(actor:T):T{
 if(!actor.weapons?.some(w=>w.id.startsWith(PREFIX))&&!actor.conditions.some(mark))return actor;
 const gone=new Set(actor.weapons.filter(w=>forgedWeaponSpent(actor,w.id)).map(w=>w.id)),kept=new Set(actor.weapons.map(w=>w.id));
 const stale=(c:ConditionInstance)=>mark(c)&&(gone.has(forgedId(c))||!kept.has(forgedId(c)));
 if(!gone.size&&!actor.conditions.some(stale))return actor;
 const next={...actor,weapons:actor.weapons.filter(w=>!gone.has(w.id)),conditions:actor.conditions.filter(c=>!stale(c)),
  heldWeaponHands:Object.fromEntries(Object.entries(actor.heldWeaponHands??{}).filter(([id])=>!gone.has(id)))};
 return {...next,freeHands:availableHands(next)};
}
