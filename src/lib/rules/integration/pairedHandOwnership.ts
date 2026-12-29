import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {haftPair} from './haftStriker';
import {spiritWarriorFist} from '../traits/weaponParry';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {canDualWield} from '../../playerRules';
import {isShieldAttachment,everstandGrip,weaponReady,weaponHands,weaponAttackHands} from '../../playerEquipmentRules';
import {lookupEquipment} from '../../equipmentCompendium';

const attached=(t:string)=>t.trim().toLowerCase().replace(/[ _]+/g,'-')==='attached-to-shield';
/** Exact physical attachment; a shield boss occupies the hand wielding the
 * shield, not a second independent hand. Unknown imports remain on their
 * existing compatibility route. */
export function ownedShieldAttachment(actor:Combatant,w:WeaponAttack):boolean{
 const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
 return actor.side==='pc'&&!!actor.shield&&actor.shieldHeld===true&&
  !!source&&source.type==='weapon'&&source.t.some(attached)&&source.n.trim().toLowerCase()===w.name.replace(/^\+[1-3]\s+/,'').replace(/^(?:(?:major|greater)\s+)?striking\s+/i,'').trim().toLowerCase()&&
  actor.weapons.filter(other=>other.id===w.id).length===1&&isShieldAttachment(w);
}
export function ordinaryStrikeAttachmentTraits(actor:Combatant,w:WeaponAttack,traits:readonly string[]):readonly string[]{
 return ownedShieldAttachment(actor,w)?traits.filter(t=>!attached(t)):traits;
}
function singleHand(actor:Combatant,w:WeaponAttack):'shield'|'weapon'|undefined{
 if(!actor.heldWeaponHands||!canDualWield(w)||!weaponReady(actor,w))return;
 if(isShieldAttachment(w))return ownedShieldAttachment(actor,w)&&!everstandGrip(actor)&&!actor.heldWeaponHands[w.id]?'shield':undefined;
 return actor.heldWeaponHands[w.id]===1?'weapon':undefined;
}
export function pairedMeleeHands(actor:Combatant,first:WeaponAttack,second:WeaponAttack):boolean{
 if(first.id===second.id)return false;
 if(haftPair(actor,first,second))return weaponReady(actor,first)&&weaponReady(actor,second);
 const a=singleHand(actor,first),b=singleHand(actor,second);
 if(!a||!b)return false;
 if(a==='shield'||b==='shield')return a!==b&&Object.values(actor.heldWeaponHands??{}).reduce((sum,n)=>sum+n,0)===1;
 return !actor.shieldHeld;
}
export const doubleSliceHands=pairedDoubleSliceHands;
export function heldSlicePair(actor:Combatant):WeaponAttack[]{
 for(const a of actor.weapons)for(const b of actor.weapons)if(doubleSliceHands(actor,a,b))return [a,b];
 return [];
}
export function combinationWeapons(actor:Combatant):[WeaponAttack,WeaponAttack][]{
 if(!ownedArchetypeGrant(actor,'spiritWarrior')||!actor.heldWeaponHands)return [];
 const fists=actor.weapons.filter(w=>spiritWarriorFist(actor,w)&&weaponReady(actor,w));
 if(fists.length!==1)return [];
 const pairs:[WeaponAttack,WeaponAttack][]=[];
 for(const w of actor.weapons){
  if(w.isRanged||!weaponHands(w)||!weaponReady(actor,w)||!actor.heldWeaponHands[w.id])continue;
  if(weaponHands(w)!==1&&!w.traits.some(t=>['agile','finesse'].includes(t.toLowerCase())))continue;
  pairs.push([w,fists[0]],[fists[0],w]);
 }
 return pairs;
}
export function heldMeleePair(actor:Combatant):WeaponAttack[] {
 for(const a of actor.weapons)for(const b of actor.weapons)if(pairedMeleeHands(actor,a,b))return [a,b];
 return [];
}

import {equipmentWeaponRange,equipmentWeaponReload} from '../../equipmentCompendium';
/** Dual Thrower: one-handed ranged weapons and genuine one-handed thrown
 * weapons with exact published grip, range, reload and thrown trait parity. */
function dualRangedHand(actor:Combatant,w:WeaponAttack):boolean{
 const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
 if(!source||source.type!=='weapon'||source.usage!=='held-in-one-hand'||!w.isRanged)return false;
 const sourceThrown=source.t.some(t=>/^thrown(-|$)/.test(t));
 const weaponThrown=w.traits.some(t=>/^thrown([ -]|$)/i.test(t.trim()));
 if(sourceThrown!==weaponThrown)return false;
 const expectedRange=equipmentWeaponRange(source)??(sourceThrown?Number(source.t.find(t=>/^thrown-\d+$/.test(t))?.slice(7)??0)||undefined:undefined);
 return expectedRange===w.rangeIncrementFt&&equipmentWeaponReload(source)===w.reload&&
  !source.t.some(t=>/^(bomb|consumable|repeating|capacity|double-barrel)(-|$)/.test(t))&&
  !w.traits.some(t=>/^(bomb|consumable|repeating|capacity|double[ -]barrel)([ -]|$)/i.test(t.trim()))&&
  weaponHands(w)===1&&weaponAttackHands(w)===1&&actor.heldWeaponHands?.[w.id]===1&&weaponReady(actor,w)&&
  (w.reload===0||w.loaded===true);
}
/** Two loaded one-handed firearms or crossbows (Paired Shots). */
export function pairedShotHands(actor:Combatant,first:WeaponAttack,second:WeaponAttack):boolean{
 const shot=(w:WeaponAttack)=>(w.group==='firearm'||w.group==='crossbow')&&w.loaded!==false&&dualRangedHand(actor,w);
 return first.id!==second.id&&!actor.shieldHeld&&shot(first)&&shot(second);
}
export function pairedDoubleSliceHands(actor:Combatant,first:WeaponAttack,second:WeaponAttack):boolean{
 if(pairedMeleeHands(actor,first,second))return true;
 if(first.id===second.id||!ownedArchetypeGrant(actor,'dualThrower')||!first.isRanged&&!second.isRanged||actor.shieldHeld||
  (actor.combatGrabHands??0)>0||Object.values(actor.heldItemHands??{}).some(h=>h>0)||
  Object.values(actor.heldWeaponHands??{}).reduce((sum,n)=>sum+n,0)!==2)return false;
 const eligible=(w:WeaponAttack)=>actor.weapons.filter(x=>x.id===w.id).length===1&&
  (w.isRanged?dualRangedHand(actor,w):singleHand(actor,w)==='weapon');
 return eligible(first)&&eligible(second);
}
