import type {CharacterSheet,SkillKey} from '../../../types/pf2e';
import {WEAPON_CATALOG} from '../../../data/characterBuilder/equipment';
import {resolveEquipmentReference} from '../../equipmentCompendium';
import {selectedChampionDeity} from './championDeity';

const slug=(name:string)=>name.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/** Deific Weapon is a mandatory deity-dependent feature. Project verified
 * favored instances, not a global die mutation. The ordinary weapon dice
 * resolver handles nonstacking size steps, grip changes and Fatal. */
export function deificWeaponIds(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.className!=='Champion'||pc.level<1)return [];
 const choices=pc.creationRecord?.classChoices;
 const id=choices?.['Champion Deity'],skill=choices?.['Divine Skill'];
 const sanctification=pc.sanctification;
 if(typeof id!=='string'||!sanctification)return [];
 const deity=selectedChampionDeity(pc.className,pc.subclass??'',{deityId:id,sanctification,skill:typeof skill==='string'?skill as SkillKey:undefined});
 if(!deity)return [];
 return pc.weapons.flatMap(w=>{
  const catalog=WEAPON_CATALOG.find(item=>w.id==='wpn-b-'+item.id);
  if(catalog?.id==='fist'&&deity.weapons.includes('fist')&&w.weaponCategory==='unarmed'&&w.damageDie===4)return [w.id];
  if(w.weaponCategory!=='simple'||![4,6,8,10].includes(w.damageDie))return [];
  const source=resolveEquipmentReference(w.equipmentSourceId,catalog?[catalog.name]:[],'weapon');
  if(!source||source.category!=='simple'||!deity.weapons.includes(source.baseItem??slug(source.n)))return [];
  if(catalog&&(catalog.category!==source.category||slug(catalog.name)!==slug(source.n)||catalog.group!==source.group))return [];
  if(!catalog&&!w.id.startsWith('wpn-inv-'))return [];
  return [w.id];
 });
}
