import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {normalizeRulesName} from '../../pf2eRulesCompendium';
import {removeScopedSource} from '../effects/sourceScopedEffects';
import {GRASPING_REACH_SOURCE} from './equipmentModeDefinitions';
export {GRASPING_REACH_SOURCE} from './equipmentModeDefinitions';
import {matchesModeSource,checkedSelfMode,writeSelfMode} from './equipmentModeState';
type AncestryActor=Partial<Pick<Combatant,'id'|'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'masterCombatantId'|'heldWeaponHands'|'sourceScopedEffects'>>;

type GraspWeapon=Pick<WeaponAttack,'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'>;
export function graspingReachWeaponEligible(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return ownsGraspingReach(actor)&&!weapon.isRanged&&weapon.handsRequired===2&&
  actor.heldWeaponHands?.[weapon.id]===2&&weapon.damageDie>=6&&weapon.reachFt<=5&&
  !weapon.traits.some(t=>normalizeRulesName(t)==='reach');
}
const graspingModePrefix='equipment:weapon-mode:';
export function ownsAncestryModeSource(actor:AncestryActor,ancestry:string,sourceId:string):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat([ancestry],actor.playerAncestry,actor.playerHeritage)&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&matchesModeSource(f,sourceId));
}
export function ownsGraspingReach(actor:AncestryActor):boolean{
 return ownsAncestryModeSource(actor,'leshy',GRASPING_REACH_SOURCE);
}
export function readGraspingReachSelection(actor:AncestryActor):string|undefined{
 const option=checkedSelfMode(actor,GRASPING_REACH_SOURCE);
 if(option===undefined)return;
 if(!option.startsWith(graspingModePrefix)||!option.slice(graspingModePrefix.length))throw Error('Invalid weapon mode selection');
 return option.slice(graspingModePrefix.length);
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
 return {...writeSelfMode(actor,GRASPING_REACH_SOURCE,weaponId===undefined?undefined:graspingModePrefix+weaponId),graspingReachWeaponId:undefined};
}
export function reconcileGraspingReach(actor:Combatant):Combatant{
 const selected=graspingReachSelection(actor),hasMode=actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===GRASPING_REACH_SOURCE);
 if(!hasMode&&!actor.graspingReachWeaponId)return actor;
 if(selected&&actor.weapons.some(w=>w.id===selected&&graspingReachWeaponEligible(actor,w)))return actor.graspingReachWeaponId?{...actor,graspingReachWeaponId:undefined}:actor;
 return {...actor,graspingReachWeaponId:undefined,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE)};
}

