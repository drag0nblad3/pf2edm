import type {Combatant,SkillKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {withinCreatureReach} from '../combat/gridGeometry';
import {publishedHandFan} from '../../weaponEquipmentFacts';
import {cannotAct} from '../combat/conditionState';

/** A fan that is a weapon or a carried item, held in one hand. */
export function hasHeldDancerFan(a:Combatant):boolean{
 return a.weapons.some(w=>publishedHandFan(w.equipmentSourceId)&&a.weapons.filter(v=>v.id===w.id).length===1&&(a.heldWeaponHands?.[w.id]??0)===1)||
  !!a.carriedItems?.some(i=>!i.borrowed&&!i.affixedToWeaponId&&i.hands===1&&a.heldItemHands?.[i.id]===1&&(!i.initialContainerId||a.unpackedItemIds?.includes(i.id))&&
   a.carriedItems?.filter(j=>j.id===i.id).length===1&&publishedHandFan(i.fanSourceId));
}

/** Explicit action and live roster only. Multiple dancers contribute one
 * circumstance candidate, never a separate bonus for every adjacent fan.
 * The skill action owner must supply the actual rolled check context. */
export function flutteringMisdirectionModifiers(actorId:string,state:readonly Combatant[],skill:SkillKey,action:string,secret=false):NumericModifier[]{
 if(!(skill==='stealth'&&action==='conceal-an-object'&&secret||skill==='thievery'&&(action==='steal'||action==='palm-an-object')))return [];
 const recipients=state.filter(c=>c.id===actorId);
 const actor=recipients[0];
 if(recipients.length!==1||!actor||actor.defeated||actor.currentHp<=0||actor.mergedFamiliar)return [];
 const dancers=state.filter(d=>d.side===actor.side&&!d.defeated&&d.currentHp>0&&!d.mergedFamiliar&&!cannotAct(d)&&
   state.filter(c=>c.id===d.id).length===1&&ownedArchetypeGrant(d,'flutteringMisdirection')&&hasHeldDancerFan(d)&&
   (d.id===actor.id||withinCreatureReach(d,actor,5)));
 return dancers.length?[{source:'feats:Rgx0AJoX6k6HcC7Q',type:'circumstance',value:1}]:[];
}
