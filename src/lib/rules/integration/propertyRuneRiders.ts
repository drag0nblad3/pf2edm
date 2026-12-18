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

import {ownedSenseSource} from './publishedSenseSource';
import {ruinousAcidStrike} from '../../bestiary';
import {hasCondition} from '../combat/conditionState';
import {resolveObjectDamage} from '../resolution/objectDurability';
import {effectiveShieldHardness} from '../../playerEquipmentRules';
import {checkedDie,type DieRoller} from '../resolution/checks';

/** The Graveknight's source explicitly supplies the corrosive rune; the
 * ordinary acid damage is already in the imported Strike packets, never add
 * a second acid damage die here. Ordinary acquired corrosive runes share the
 * same object-damage arithmetic when their owner is later migrated. */
export function ownsRuinousCorrosive(attacker:Combatant,weapon:WeaponAttack):boolean{
 const source=ownedSenseSource(attacker);
 if(!source||!ruinousAcidStrike(source.id,weapon.id)||!weapon.damageComponents?.some(p=>p.type==='acid'&&p.formula==='1d6'))return false;
 const text='Any weapon or unarmed attack the graveknight uses gains the effects of a +1 striking weapon and a caustic weapon rune.';
 return source.abilities?.filter(a=>a.slug==='graveknight-ruinous-weapons'&&a.text===text).length===1&&
  attacker.abilities?.filter(a=>a.ruleSlug==='graveknight-ruinous-weapons'&&a.type==='passive'&&a.description==='Published rule (manual unless separately automated): '+text).length===1;
}
/** A raised physical shield receives the rune's 3d6 separate object damage
 * after the hit (including any Shield Block); Hardness applies once. Worn
 * armor durability is not modeled and is not replaced with creature damage. */
export function corrosiveCriticalShieldDamage(attacker:Combatant,weapon:WeaponAttack,before:Combatant,after:Combatant,roll:DieRoller){
 if(!ownsRuinousCorrosive(attacker,weapon)||!before.shield||before.shieldHeld===false||
  !hasCondition(before,'Shield Raised')||!after.shield||after.shield.currentHp<=0||
  after.shield.equipmentSourceId!==before.shield.equipmentSourceId||after.shield.name!==before.shield.name)return;
 const dice=Array.from({length:3},()=>checkedDie(roll,6));
 return {...corrosiveShieldResult(after,dice),dice};
}

/** A deterministic shield item impact, not a creature damage packet. */
export function corrosiveShieldResult(actor:Combatant,dice:readonly number[]){
 const shield=actor.shield;
 if(!shield||dice.length!==3||dice.some(d=>!Number.isSafeInteger(d)||d<1||d>6))throw Error('Invalid corrosive shield damage');
 const result=resolveObjectDamage({hp:shield.currentHp,maxHp:shield.maxHp,hardness:effectiveShieldHardness(actor),brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)},dice.reduce((n,d)=>n+d,0));
 return {hp:result.object.hp,broken:result.broken};
}
