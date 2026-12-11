import type {ImportedFeat,Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from './archetypeGrants';
import {resolveEquipmentReference} from '../../equipmentCompendium';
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
 if(!weaponRules.some(r=>ownedArchetypeGrant({...owner,side:owner.side??'pc'},r.grant)))return;
 const source=resolveEquipmentReference(weapon.equipmentSourceId,[weapon.name],'weapon');
 if(!source||source.category!==weapon.category||source.group!==weapon.group)return;
 return matches(owner,source.baseItem)[0]?.category;
}
export function archetypeWeaponCritical(actor:Combatant,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||!weaponRules.some(r=>actor.level>=r.criticalLevel&&ownedArchetypeGrant(actor,r.grant)))return false;
 const source=weaponEquipmentSource(weapon);
 if(!source||source.group!==weapon.group||weapon.weaponCategory&&source.category!==weapon.weaponCategory)return false;
 return matches(actor,source.baseItem).some(r=>actor.level>=r.criticalLevel);
}
