import type { CharacterSheet, Combatant, EquipmentGrip, WeaponAttack } from '../types/pf2e';
import { lookupEquipment,lookupEquipmentByName } from './equipmentCompendium';
import { baseWeaponName } from './equipmentRunes';
type Loadout=Pick<CharacterSheet,'weapons'|'shield'>;
export const isUnarmed=(w:WeaponAttack)=>w.traits.some(t=>t.toLowerCase()==='unarmed')||/^(fist|unarmed strike)$/i.test(w.name);
export function weaponHands(w:WeaponAttack):1|2|undefined{
 if(isUnarmed(w))return;
 const r=w.ownedItem?.compendiumId?lookupEquipment(w.ownedItem.compendiumId):lookupEquipmentByName(baseWeaponName(w.name),'weapon');
 if(r?.usage==='held-in-two-hands')return 2;
 if(r?.usage==='held-in-one-hand'||r?.usage==='held-in-one-plus-hands')return 1;
}
export function twoHandOption(w:WeaponAttack){return weaponHands(w)===1&&w.traits.some(t=>/^two[- ]hand\s*d\d+/i.test(t));}
export function handsUsed(g:EquipmentGrip){return Object.values(g.weapons).reduce<number>((n,v)=>n+v,0)+(g.shield?1:0);}
export function validateGrip(actor:Loadout,g:EquipmentGrip){
 if(g.shield&&!actor.shield||handsUsed(g)>2)return false;
 return Object.entries(g.weapons).every(([id,n])=>{
 const w=actor.weapons.find(x=>x.id===id);
 if(!w||isUnarmed(w))return false;
 const h=weaponHands(w);
 return h!==undefined&&(n===h||(n===2&&twoHandOption(w)));
 });
}
export function gripWithWeapon(actor:Loadout,g:EquipmentGrip,id:string,hands:0|1|2):EquipmentGrip|undefined{
 const next={...g,weapons:{...g.weapons}};
 if(hands===0)delete next.weapons[id];else next.weapons[id]=hands;
 return validateGrip(actor,next)?next:undefined;
}
export function gripWithShield(actor:Loadout,g:EquipmentGrip,held:boolean):EquipmentGrip|undefined{
 const next={...g,shield:held};return validateGrip(actor,next)?next:undefined;
}
export function canStrikeHeld(actor:Pick<Combatant,'equipmentGrip'>,w:WeaponAttack){
 return !actor.equipmentGrip||isUnarmed(w)||!!actor.equipmentGrip.weapons[w.id];
}
export function freeHandCount(actor:Pick<Combatant,'equipmentGrip'>){
 return actor.equipmentGrip?Math.max(0,2-handsUsed(actor.equipmentGrip)):2;
}
export function canReloadHeld(actor:Pick<Combatant,'equipmentGrip'>,w:WeaponAttack){
 // A two-handed reload weapon can release one supporting hand during the reload.
 return canStrikeHeld(actor,w)&&(!actor.equipmentGrip||freeHandCount(actor)>0||actor.equipmentGrip.weapons[w.id]===2);
}
export function normalizeGrip(actor:Loadout,g:EquipmentGrip|undefined):EquipmentGrip|undefined{
 if(!g)return;
 const next:EquipmentGrip={weapons:{},shield:!!actor.shield&&g.shield};
 for(const [id,n] of Object.entries(g.weapons)){
 const candidate=gripWithWeapon(actor,next,id,n);if(candidate)next.weapons=candidate.weapons;
 }
 return next;
}
