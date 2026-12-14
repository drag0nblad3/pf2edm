import type {Combatant,ConditionInstance,DamageComponent,WeaponAttack} from '../../../types/pf2e';
import {explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {damageTypeImmunity} from '../../damagePackets';
const hasRune=(weapon:WeaponAttack,rune:string)=>weapon.propertyRunes.some(r=>r.name.trim().toLowerCase()===rune);
const undead=(target:Combatant)=>(target.traits??[]).some(t=>t.toLowerCase()==='undead');
/** equipment:LwQb7ryTC8FlOXgX. Ordinary persistent packet ownership. */
export function propertyRunePersistent(weapon:WeaponAttack,target:Combatant,critical:boolean):DamageComponent[]{
 return hasRune(weapon,'vitalizing')&&undead(target)&&!damageTypeImmunity(target,'vitality')?[{type:'vitality',formula:critical?'2d6':'1d6',category:'persistent'}]:[];
}
/** equipment:P6v2AtJw7AUwaDzf and equipment:LwQb7ryTC8FlOXgX. */
export function propertyRuneCriticalConditions(attacker:Combatant,weapon:WeaponAttack,target:Combatant,critical:boolean,turnOwnerId?:string):ConditionInstance[]{
 if(!critical)return [];
 const conditions:ConditionInstance[]=[];
 if(hasRune(weapon,'fearsome')&&!explicitEffectTraitImmunities(target,['emotion','fear','mental'],'limited').length&&
 !(target.traits??[]).some(t=>t.toLowerCase()==='mindless')&&!(target.immunities??[]).some(t=>t.toLowerCase()==='emotion'))
  conditions.push({name:'Frightened',value:1,sourceId:attacker.id});
 if(hasRune(weapon,'vitalizing')&&undead(target))conditions.push({name:'Enfeebled',value:1,sourceId:attacker.id,durationRounds:attacker.id===turnOwnerId?2:1,expiresOnId:attacker.id,expiresAt:'end'});
 return conditions.filter(c=>!explicitConditionImmunity(target,c));
}
