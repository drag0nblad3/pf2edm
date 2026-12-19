import type {ImportedFeat,Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from './archetypeGrants';
import {resolveEquipmentReference,type EquipmentRecord} from '../../equipmentCompendium';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {weaponEquipmentSource} from '../../weaponEquipmentFacts';

type Owner={level:number;feats?:readonly ImportedFeat[];side?:string};
/** Reviewed MartialProficiency and CriticalSpecialization predicates from
 * Viking Weapon Familiarity. Base-item identity, not entire weapon groups. */
const weaponRules=[
 {grant:'marineCombatTraining',bases:['harpoon','trident'],category:'simple',criticalLevel:5},
 {grant:'pirateWeapons',bases:['hatchet','rapier','scimitar','whip'],category:'simple',criticalLevel:5},
 {grant:'performativeWeapons',bases:['bo-staff','dueling-cape','spiked-chain','sword-cane','trident','war-flail','whip'],category:'simple',criticalLevel:6},
 {grant:'vikingWeapons',bases:['battle-axe','hatchet','longsword','shield-boss','shield-spikes','shortsword'],category:'simple',criticalLevel:5},
] as const;
function matches(owner:Owner,baseItem:string|undefined){
 return weaponRules.filter(r=>baseItem&&r.bases.some(b=>b===baseItem)&&ownedArchetypeGrant({...owner,side:owner.side??'pc'},r.grant));
}
/** Both mandatory two-hand usage and the two-hand damage trait qualify,
 * even when a versatile-grip weapon is currently wielded one-handed.
 * Ranged weapons and opaque or nonweapon records do not qualify. */
function maulerWeapon(source:EquipmentRecord):boolean{
 return source.type==='weapon'&&['simple','martial','advanced'].includes(source.category??'')&&
  source.stats.range==null&&(source.usage==='held-in-two-hands'||source.t.some(t=>/^two-hand-d(?:4|6|8|10|12)$/.test(t)));
}
function familiarityCategory(source:EquipmentRecord){
 if(source.category==='martial')return 'simple' as const;
 if(source.category==='advanced')return 'martial' as const;
 return undefined;
}
const bountyBases=new Set(['bola','sap','whip']);
function bountyWeapon(owner:Owner,source:EquipmentRecord){
 return !!ownedArchetypeGrant({...owner,side:owner.side??'pc'},'toolsOfTheTrade')&&source.type==='weapon'&&bountyBases.has(source.baseItem??'');
}
export function bountyHunterWeapon(actor:Combatant,weapon:WeaponAttack){
 const source=weaponEquipmentSource(weapon);
 return !!source&&source.group===weapon.group&&source.category===weapon.weaponCategory&&bountyWeapon(actor,source);
}
function familiarWeapon(owner:Owner,source:EquipmentRecord){
 const actor={...owner,side:owner.side??'pc'};
 return (['bow','crossbow'].includes(source.group??'')&&!!ownedArchetypeGrant(actor,'archerWeapons'))||
  (maulerWeapon(source)&&!!ownedArchetypeGrant(actor,'maulerWeapons'));
}
export function archetypeWeaponCategory(owner:Owner,weapon:{name:string;category:string;group:string;equipmentSourceId?:string}){
 const actor={...owner,side:owner.side??'pc'};
 if(!ownedArchetypeGrant(actor,'archerWeapons')&&!ownedArchetypeGrant(actor,'maulerWeapons')&&!ownedArchetypeGrant(actor,'gunslinger')&&!weaponRules.some(r=>ownedArchetypeGrant(actor,r.grant))&&!ownedArchetypeGrant(actor,'toolsOfTheTrade'))return;
 const source=resolveEquipmentReference(weapon.equipmentSourceId,[weapon.name],'weapon');
 if(!source||source.category!==weapon.category||source.group!==weapon.group)return;
 const gunslinger=source.category==='martial'&&['crossbow','firearm'].includes(source.group??'')&&!!ownedArchetypeGrant(actor,'gunslinger')?'simple' as const:undefined;
 return (familiarWeapon(owner,source)||bountyWeapon(owner,source)?familiarityCategory(source):undefined)??gunslinger??matches(owner,source.baseItem)[0]?.category;
}
export function archetypeWeaponCritical(actor:Combatant,weapon:WeaponAttack):boolean{
 if(actor.side!=='pc'||!ownedArchetypeGrant(actor,'archerWeapons')&&!ownedArchetypeGrant(actor,'maulerWeapons')&&!weaponRules.some(r=>actor.level>=r.criticalLevel&&ownedArchetypeGrant(actor,r.grant)))return false;
 const source=weaponEquipmentSource(weapon);
 if(!source||source.group!==weapon.group||weapon.weaponCategory&&source.category!==weapon.weaponCategory)return false;
 if(familiarWeapon(actor,source)&&actor.className){
  const category=source.category;
  if(category==='simple'||category==='martial'||category==='advanced'){
   const equivalent=familiarityCategory(source)??category;
   const rank=(c:typeof category)=>getClassWeaponRank(actor.className!,actor.level,c,weapon.group,actor.playerFighterWeaponGroup,actor.playerSubclass);
   if(Math.max(rank(category),rank(equivalent))>=4)return true;
  }
 }
 return matches(actor,source.baseItem).some(r=>actor.level>=r.criticalLevel);
}

/** The underwater throwing exception is a separate predicate from weapon
 * proficiency: spear-group weapons qualify, as does the dart-group harpoon.
 * Require the actual ranged strike and the published thrown weapon source. */
export function marineThrownRangeExemption(actor:Combatant,weapon:WeaponAttack):boolean{
 if(!weapon.isRanged||!ownedArchetypeGrant(actor,'marineCombatTraining'))return false;
 const source=weaponEquipmentSource(weapon);
 return !!source&&source.group===weapon.group&&source.category===weapon.weaponCategory&&
  (source.baseItem==='harpoon'||source.group==='spear')&&
  source.t.some(t=>t==='thrown'||/^thrown-\d+$/.test(t));
}

export {weaponRules as archetypeWeaponBindings};
