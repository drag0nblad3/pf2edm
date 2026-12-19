import {equipmentUsable} from '../resolution/equipmentDurability';
import {hasActionGrant} from '../imports/actionGrants';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {expireCombatTemporaryHp} from './combatTemporaryHp';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {enterStance,leaveStance} from '../effects/stances';
import {availableHands,weaponHeld,weaponHands,strikeRangeIncrement} from '../../playerRules';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {EVERSTAND_STANCE} from './equipmentModeDefinitions';
import {clearAgileShieldMode,reconcileAgileShieldMode} from './equipmentModeState';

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
export {EVERSTAND_STANCE};
export const everstandSource={id:EVERSTAND_STANCE,kind:'feat',name:'Everstand Stance'} as const;
export const AGILE_SHIELD_GRIP='feat:agile-shield-grip';
const shieldUsable=(actor:Combatant)=>!incapacitated(actor)&&actor.shieldHeld===true&&!!actor.shield&&equipmentUsable(actor.shield);
export function everstandRequirements(actor:Combatant):boolean{
 return shieldUsable(actor)&&!!actor.heldWeaponHands&&Object.values(actor.heldWeaponHands).every(n=>n===0)&&!(actor.combatGrabHands??0);
}
export function everstandPlan(actor:Combatant,inEncounter:boolean){
 const acquired=actor.side==='pc'&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='everstand stance'&&f.level<=actor.level);
 return enterStance(actor.stanceState??{},EVERSTAND_STANCE,[EVERSTAND_STANCE],actor.stanceTurnSequence??0,inEncounter,acquired&&everstandRequirements(actor));
}
export const TUNNEL_WALL='feats:zxlbMEaXglMVsLpQ';
export function tunnelWallAvailable(a:Combatant){
 return tenaciousActive(a)&&!!ownedArchetypeGrant(a,'tunnelWall')&&hasActionGrant(a,'reaction:shield-block')&&
   !a.conditions.some(c=>c.name==='Shield Raised'||c.name==='Tunnel Wall');
}
export const TENACIOUS='actions:5HZ4cYDowUw2oUbZ';
export const tenaciousSource={id:TENACIOUS,kind:'feat',name:'Tenacious Stance'} as const;
export function tenaciousRequirements(a:Combatant){
 return a.wearingArmor===true&&!!a.armorCheck&&Number.isFinite(a.playerAttributes?.str)&&
   !incapacitated(a)&&!!ownedArchetypeGrant(a,'stalwart');
}
export function tenaciousActive(a:Combatant){
 return a.stanceState?.active?.id===TENACIOUS&&tenaciousRequirements(a);
}
export function exitTenacious(a:Combatant):Combatant{
 const conditions=a.conditions.filter(c=>c.name!=='Tenacious Stance Recovery');
 conditions.push({name:'Tenacious Stance Recovery',sourceId:TENACIOUS,expiresOnId:a.id,expiresAt:'start',durationRounds:10});
 return expireCombatTemporaryHp({...a,conditions},TENACIOUS);
}
export function reconcileFighterStance(actor:Combatant):Combatant{
 if(actor.stanceState?.active?.id===TENACIOUS&&!tenaciousRequirements(actor))
  return exitTenacious({...actor,stanceState:leaveStance(actor.stanceState).state});
 if(actor.stanceState?.active?.id===EVERSTAND_STANCE&&!everstandRequirements(actor)){
   const updated=clearAgileShieldMode({...actor,stanceState:leaveStance(actor.stanceState).state});
   return {...updated,freeHands:availableHands(updated)};
 }
 actor=reconcileAgileShieldMode(actor);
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
