import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {lookupEquipment} from '../../equipmentCompendium';
import {weaponReady,weaponHands,weaponAttackHands} from '../../playerEquipmentRules';
import type {NumericModifier} from '../resolution/modifiers';

type StaffOwner=Pick<Combatant,'level'|'feats'>&Partial<Combatant>;
/** Exact published staff family and actual wielded grip. Unknown source
 * or hand state is closed rather than inferred from a display label. */
export function wieldedAcrobatStaff(actor:StaffOwner):WeaponAttack|undefined{
 if(actor.side!=='pc'||!ownedArchetypeGrant(actor,'staffAcrobat')||!actor.heldWeaponHands)return;
 return actor.weapons?.find(w=>{
  const source=w.equipmentSourceId?lookupEquipment(w.equipmentSourceId):undefined;
  const held=actor.heldWeaponHands?.[w.id]??0;
  return !!source&&source.type==='weapon'&&source.group===w.group&&
   (['staff','bo-staff','halfling-sling-staff'].includes(source.baseItem??'')||['spear','polearm'].includes(source.group??''))&&
   ['simple','martial','advanced'].includes(source.category??'')&&(!w.weaponCategory||w.weaponCategory===source.category)&&
   ['held-in-one-hand','held-in-two-hands'].includes(source.usage??'')&&
   held>=(source.usage==='held-in-two-hands'?2:1)&&held>=weaponHands(w)&&held>=weaponAttackHands(w)&&
   held<=2&&actor.weapons?.filter(x=>x.id===w.id).length===1&&weaponReady(actor as Combatant,w);
 });
}
export function staffAcrobatLeapBonus(actor:StaffOwner):number{return wieldedAcrobatStaff(actor)?5:0;}
export function staffAcrobatJumpModifiers(actor:StaffOwner):NumericModifier[]{
 return wieldedAcrobatStaff(actor)?[{source:'feats:LoeoiYOpxSaEkWKv',type:'circumstance',value:2}]:[];
}
export function staffAcrobatWaivesHand(actor:StaffOwner,action:string):boolean{
 return (action==='trip'||action==='shove')&&!!wieldedAcrobatStaff(actor);
}
/** Fixed two-size allowance only; master upgrade requires the actual
 * weapon's proficiency authority, not a global attack rank. */
export function bullyingStaffSizeLimit(actor:StaffOwner,action?:string):number{
 return action&&staffAcrobatWaivesHand(actor,action)&&ownedArchetypeGrant(actor,'bullyingStaff')?2:1;
}
