import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {normalizeRulesName} from '../../pf2eRulesCompendium';
import {removeScopedSource} from '../effects/sourceScopedEffects';
import {GRASPING_REACH_SOURCE,GRASPING_REACH_MODE,type WeaponModeProfile} from './equipmentModeDefinitions';
export {GRASPING_REACH_SOURCE} from './equipmentModeDefinitions';
import {matchesModeSource,readEquipmentModeSelection,writeEquipmentModeSelection} from './equipmentModeState';
type AncestryActor=Partial<Pick<Combatant,'id'|'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'masterCombatantId'|'heldWeaponHands'|'sourceScopedEffects'>>;

type GraspWeapon=Pick<WeaponAttack,'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'>;
export function selectedWeaponModeEligible(actor:AncestryActor,weapon:GraspWeapon,profile:WeaponModeProfile):boolean{
 return ownsAncestryModeSource(actor,profile.ancestry,profile.sourceId)&&weapon.isRanged===profile.ranged&&
  weapon.handsRequired===profile.requiredHands&&actor.heldWeaponHands?.[weapon.id]===profile.requiredHands&&
  weapon.damageDie>=profile.minimumDie&&weapon.reachFt<=profile.maximumReachFeet&&
  !weapon.traits.some(t=>profile.excludedTraits.includes(normalizeRulesName(t)));
}
export function graspingReachWeaponEligible(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return selectedWeaponModeEligible(actor,weapon,GRASPING_REACH_MODE);
}
export function ownsAncestryModeSource(actor:AncestryActor,ancestry:string,sourceId:string):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([ancestry],actor.playerAncestry,actor.playerHeritage)&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&matchesModeSource(f,sourceId));
}
export function ownsGraspingReach(actor:AncestryActor):boolean{
 return ownsAncestryModeSource(actor,GRASPING_REACH_MODE.ancestry,GRASPING_REACH_MODE.sourceId);
}
export function readGraspingReachSelection(actor:AncestryActor):string|undefined{
 return readEquipmentModeSelection(actor,GRASPING_REACH_MODE)??undefined;
}
export function graspingReachSelection(actor:AncestryActor):string|undefined{
 try{return readGraspingReachSelection(actor);}catch{return undefined;}
}
export function graspingReachActive(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return graspingReachSelection(actor)===weapon.id&&graspingReachWeaponEligible(actor,weapon);
}
export function selectGraspingReachWeapon(actor:Combatant,weaponId?:string):Combatant{
 if(!ownsGraspingReach(actor))throw Error('Unowned weapon mode source');
 readGraspingReachSelection(actor);
 if(weaponId!==undefined&&!actor.weapons.some(w=>w.id===weaponId&&graspingReachWeaponEligible(actor,w)))throw Error('Invalid selected weapon');
 return {...writeEquipmentModeSelection(actor,GRASPING_REACH_MODE,weaponId??null),graspingReachWeaponId:undefined};
}
export function reconcileGraspingReach(actor:Combatant):Combatant{
 const selected=graspingReachSelection(actor),hasMode=actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===GRASPING_REACH_SOURCE);
 if(!hasMode&&!actor.graspingReachWeaponId)return actor;
 if(selected&&actor.weapons.some(w=>w.id===selected&&graspingReachWeaponEligible(actor,w)))return actor.graspingReachWeaponId?{...actor,graspingReachWeaponId:undefined}:actor;
 return {...actor,graspingReachWeaponId:undefined,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE)};
}

