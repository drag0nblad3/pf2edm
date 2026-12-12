import {nativeAncestryWeaponRank} from '../../ancestryFeatEffects';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {lookupEquipment} from '../../equipmentCompendium';
import {weaponReady,weaponHands,weaponAttackHands} from '../../playerEquipmentRules';
import type {NumericModifier} from '../resolution/modifiers';

type StaffOwner=Pick<Combatant,'level'|'feats'>&Partial<Combatant>;
/** Exact published staff family and actual wielded grip. Unknown source
 * or hand state is closed rather than inferred from a display label. */
function wieldedAcrobatStaves(actor:StaffOwner):WeaponAttack[]{
 if(actor.side!=='pc'||!ownedArchetypeGrant(actor,'staffAcrobat')||!actor.heldWeaponHands)return [];
 return (actor.weapons??[]).filter(w=>{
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
export function wieldedAcrobatStaff(actor:StaffOwner):WeaponAttack|undefined{return wieldedAcrobatStaves(actor)[0];}
export function staffAcrobatLeapBonus(actor:StaffOwner):number{return wieldedAcrobatStaff(actor)?5:0;}
export function staffAcrobatJumpModifiers(actor:StaffOwner):NumericModifier[]{
 return wieldedAcrobatStaff(actor)?[{source:'feats:LoeoiYOpxSaEkWKv',type:'circumstance',value:2}]:[];
}
export function staffAcrobatWaivesHand(actor:StaffOwner,action:string):boolean{
 return (action==='trip'||action==='shove')&&!!wieldedAcrobatStaff(actor);
}
/** Use the same published-weapon rank projection as character advancement.
 * A global attack rank or a high baked attack bonus cannot prove mastery. */
export function bullyingStaffSizeLimit(actor:StaffOwner,action?:string):number{
 if((action!=='trip'&&action!=='shove')||!ownedArchetypeGrant(actor,'bullyingStaff'))return 1;
 const staves=wieldedAcrobatStaves(actor);
 if(!staves.length)return 1;
 const master=actor.className&&staves.some(w=>{
  const source=lookupEquipment(w.equipmentSourceId!);
  const category=w.weaponCategory;
  if(!source||source.category!==category||!category||category==='unarmed')return false;
  return nativeAncestryWeaponRank(actor.className!,actor.level,{name:source.n,category,group:w.group,traits:source.t,equipmentSourceId:source.id},actor.feats??[],actor.playerFighterWeaponGroup,actor.playerSubclass)>=6;
 });
 return master?3:2;
}
