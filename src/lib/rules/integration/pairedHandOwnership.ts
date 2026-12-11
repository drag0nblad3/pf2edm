import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {canDualWield} from '../../playerRules';
import {isShieldAttachment,everstandGrip,weaponReady} from '../../playerEquipmentRules';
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
 const a=singleHand(actor,first),b=singleHand(actor,second);
 if(!a||!b)return false;
 if(a==='shield'||b==='shield')return a!==b&&Object.values(actor.heldWeaponHands??{}).reduce((sum,n)=>sum+n,0)===1;
 return !actor.shieldHeld;
}
export function heldMeleePair(actor:Combatant):WeaponAttack[] {
 for(const a of actor.weapons)for(const b of actor.weapons)if(pairedMeleeHands(actor,a,b))return [a,b];
 return [];
}
