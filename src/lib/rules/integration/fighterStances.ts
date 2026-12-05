import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {enterStance,leaveStance} from '../effects/stances';
import {weaponHeld,weaponHands,strikeRangeIncrement} from '../../playerRules';
import {creatureDistanceFt} from '../combat/gridGeometry';

export const POINT_BLANK_STANCE='feat:point-blank-stance';
export const pointBlankSource={id:'feats:Yl2wYv24v5kw95aS',kind:'feat',name:'Point Blank Stance'} as const;
const incapacitated=(actor:Combatant)=>actor.defeated||actor.conditions.some(c=>['Dying','Unconscious','Paralyzed','Petrified'].includes(c.name));
export function pointBlankRequirements(actor:Combatant):boolean{
 return !incapacitated(actor)&&!!actor.heldWeaponHands&&actor.weapons.some(w=>w.isRanged&&weaponHands(w)>0&&weaponHeld(actor,w));
}
export function pointBlankPlan(actor:Combatant,inEncounter:boolean){
 const acquired=actor.side==='pc'&&actor.level>=1&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='point blank stance'&&f.level<=actor.level);
 return enterStance(actor.stanceState??{},POINT_BLANK_STANCE,[POINT_BLANK_STANCE],actor.stanceTurnSequence??0,inEncounter,acquired&&pointBlankRequirements(actor));
}
export function reconcileFighterStance(actor:Combatant):Combatant{
 if(actor.stanceState?.active?.id===POINT_BLANK_STANCE&&!pointBlankRequirements(actor))
   return {...actor,stanceState:leaveStance(actor.stanceState).state};
 return actor;
}
export function pointBlankActive(actor:Combatant,weapon:WeaponAttack):boolean{
 return actor.stanceState?.active?.id===POINT_BLANK_STANCE&&pointBlankRequirements(actor)&&weapon.isRanged&&weaponHands(weapon)>0&&weaponHeld(actor,weapon);
}
export function pointBlankDamage(actor:Combatant,target:Combatant,weapon:WeaponAttack):number{
 const range=strikeRangeIncrement(actor,weapon);
 return pointBlankActive(actor,weapon)&&!weapon.traits.some(t=>/^volley(?:[ -]|$)/i.test(t.trim()))&&!!range&&creatureDistanceFt(actor,target)<=range?2:0;
}
