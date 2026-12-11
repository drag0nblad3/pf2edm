import {wieldedInnovation} from './inventorInnovation';
import {classCriticalRules} from '../../characterSourceFacts';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {weaponEquipmentSource} from '../../weaponEquipmentFacts';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';

// Undefined means the relevant context is not established. It is never
// interpreted as a positive match, including under negation.
type Result=boolean|undefined;
const all=(values:Result[]):Result=>values.includes(false)?false:values.includes(undefined)?undefined:true;
const any=(values:Result[]):Result=>values.includes(true)?true:values.includes(undefined)?undefined:false;
export function classCriticalEligibility(actor:Combatant,weapon:WeaponAttack,target?:Combatant,offGuard?:boolean):Result{
 const name=actor.className?.trim().toLowerCase()??'';
 const traits=weapon.traits.map(t=>t.trim().toLowerCase());
 const sourceCategory=weaponEquipmentSource(weapon)?.category;
 const category=weapon.weaponCategory??(traits.includes('unarmed')?'unarmed':sourceCategory==='simple'||sourceCategory==='martial'||sourceCategory==='advanced'||sourceCategory==='unarmed'?sourceCategory:undefined);
 const rank=category&&name?getClassWeaponRank(name,actor.level,category,weapon.group,actor.playerFighterWeaponGroup,actor.playerSubclass):undefined;
 function test(p:unknown):Result{
  if(typeof p==='string'){
   // The pinned Inventor Weapon Expertise rule refers to the actor's
   // tracked innovation, never to a weapon with the same display name.
   if(p==='feature:weapon-innovation')return !!wieldedInnovation(actor);
   if(p==='item:id:{actor|flags.system.innovationId}'){
    const innovation=wieldedInnovation(actor);
    return !!innovation&&weapon.id===innovation.id&&weapon.equipmentSourceId===innovation.equipmentSourceId;
   }
   if(p==='item:melee')return !weapon.isRanged;
   if(p==='self:effect:rage')return actor.conditions.some(c=>c.name==='Raging');
   if(p==='target:mark:hunted-prey')return target?actor.huntedPreyId===target.id:undefined;
   if(p==='target:condition:off-guard')return offGuard??(target?.conditions.some(c=>c.name==='Off-Guard')?true:undefined);
   if(p.startsWith('class:'))return p.slice(6)===name;
   if(p.startsWith('item:category:'))return category===undefined?undefined:p.slice(14)===category;
   if(p.startsWith('item:group:'))return p.slice(11)===weapon.group;
   if(p.startsWith('item:trait:'))return traits.includes(p.slice(11));
   return undefined;
  }
  if(!p||typeof p!=='object'||Array.isArray(p))return undefined;
  const r=p as Record<string,unknown>;
  if(Object.keys(r).length!==1)return undefined;
  if(Array.isArray(r.or))return any(r.or.map(test));
  if(Array.isArray(r.and))return all(r.and.map(test));
  if('not'in r){const v=test(r.not);return v===undefined?undefined:!v;}
  if(Array.isArray(r.gte)&&r.gte.length===2&&r.gte[0]==='item:proficiency:rank'&&typeof r.gte[1]==='number')
   return rank===undefined||rank===0?undefined:rank/2>=r.gte[1];
  return undefined;
 }
 return any(classCriticalRules(name,actor.level).map(r=>all(r.predicate.map(test))));
}
