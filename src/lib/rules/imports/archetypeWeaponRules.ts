import type {ImportedFeat,Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from './archetypeGrants';
import {resolveEquipmentReference} from '../../equipmentCompendium';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {weaponEquipmentSource} from '../../weaponEquipmentFacts';

type Owner={level:number;feats?:readonly ImportedFeat[];side?:string};
/** Reviewed MartialProficiency and CriticalSpecialization predicates from
 * Viking Weapon Familiarity. Base-item identity, not entire weapon groups. */
const weaponRules=[
 {grant:'vikingWeapons',bases:['battle-axe','hatchet','longsword','shield-boss','shield-spikes','shortsword'],category:'simple',criticalLevel:5},
] as const;
function matches(owner:Owner,baseItem:string|undefined){
 return weaponRules.filter(r=>baseItem&&r.bases.some(b=>b===baseItem)&&ownedArchetypeGrant({...owner,side:owner.side??'pc'},r.grant));
}
export function archetypeWeaponCategory(owner:Owner,weapon:{name:string;category:string;group:string;equipmentSourceId?:string}){
 const actor={...owner,side:owner.side??'pc'};
 const archer=ownedArchetypeGrant(actor,'archerWeapons');
 if(!archer&&!weaponRules.some(r=>ownedArchetypeGrant(actor,r.grant)))return;
 const source=resolveEquipmentReference(weapon.equipmentSourceId,[weapon.name],'weapon');
 if(!source||source.category!==weapon.category||source.group!==weapon.group)return;
 if(archer&&['bow','crossbow'].includes(source.group??'')){
  if(source.category==='martial')return 'simple' as const;
  if(source.category==='advanced')return 'martial' as const;
 }
 return matches(owner,source.baseItem)[0]?.category;
}
export function archetypeWeaponCritical(actor:Combatant,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||!ownedArchetypeGrant(actor,'archerWeapons')&&!weaponRules.some(r=>actor.level>=r.criticalLevel&&ownedArchetypeGrant(actor,r.grant)))return false;
 const source=weaponEquipmentSource(weapon);
 if(!source||source.group!==weapon.group||weapon.weaponCategory&&source.category!==weapon.weaponCategory)return false;
 if(ownedArchetypeGrant(actor,'archerWeapons')&&['bow','crossbow'].includes(weapon.group)&&actor.className){
  const category=source.category;
  if(category==='simple'||category==='martial'||category==='advanced'){
   const equivalent=category==='advanced'?'martial':'simple';
   const rank=(c:typeof category)=>getClassWeaponRank(actor.className!,actor.level,c,weapon.group,actor.playerFighterWeaponGroup,actor.playerSubclass);
   if(Math.max(rank(category),rank(equivalent))>=4)return true;
  }
 }
 return matches(actor,source.baseItem).some(r=>actor.level>=r.criticalLevel);
}
