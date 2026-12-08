import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {normalizeRulesName} from '../../pf2eRulesCompendium';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
type AncestryActor=Partial<Pick<Combatant,'id'|'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'masterCombatantId'|'heldWeaponHands'|'sourceScopedEffects'>>;

type GraspWeapon=Pick<WeaponAttack,'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'>;
export function graspingReachWeaponEligible(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return ownsGraspingReach(actor)&&!weapon.isRanged&&weapon.handsRequired===2&&
  actor.heldWeaponHands?.[weapon.id]===2&&weapon.damageDie>=6&&weapon.reachFt<=5&&
  !weapon.traits.some(t=>normalizeRulesName(t)==='reach');
}
export const GRASPING_REACH_SOURCE='feats:weYZzyMmlCIC2TZt';
const graspingModePrefix='equipment:weapon-mode:';
export function ownsGraspingReach(actor:AncestryActor):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['leshy'],actor.playerAncestry,actor.playerHeritage)&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&
  (f.sourceLink?f.sourceLink.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&
    f.sourceLink.documentId===GRASPING_REACH_SOURCE&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===GRASPING_REACH_SOURCE):
    f.publishedFeatSourceId?f.publishedFeatSourceId===GRASPING_REACH_SOURCE:f.id===GRASPING_REACH_SOURCE||'feats:'+f.id===GRASPING_REACH_SOURCE));
}
function checkedGraspingSelection(actor:AncestryActor):string|undefined{
 if(!actor.id)return;
 const row=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE);
 if(!row)return;
 if(row.targetId!==actor.id||row.duration.kind!=='until-removed'||!row.option.startsWith(graspingModePrefix)||
   !row.option.slice(graspingModePrefix.length))throw Error('Invalid weapon mode selection');
 return row.option.slice(graspingModePrefix.length);
}
export function graspingReachSelection(actor:AncestryActor):string|undefined{
 try{return checkedGraspingSelection(actor);}catch{return undefined;}
}
export function graspingReachActive(actor:AncestryActor,weapon:GraspWeapon):boolean{
 return graspingReachSelection(actor)===weapon.id&&graspingReachWeaponEligible(actor,weapon);
}
export function selectGraspingReachWeapon(actor:Combatant,weaponId?:string):Combatant{
 if(!ownsGraspingReach(actor))throw Error('Unowned weapon mode source');
 checkedGraspingSelection(actor);
 if(weaponId!==undefined&&!actor.weapons.some(w=>w.id===weaponId&&graspingReachWeaponEligible(actor,w)))throw Error('Invalid selected weapon');
 const sourceScopedEffects=replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE,
  weaponId===undefined?undefined:{targetId:actor.id,option:graspingModePrefix+weaponId,duration:{kind:'until-removed'}});
 return {...actor,sourceScopedEffects,graspingReachWeaponId:undefined};
}
export function reconcileGraspingReach(actor:Combatant):Combatant{
 const selected=graspingReachSelection(actor),hasMode=actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===GRASPING_REACH_SOURCE);
 if(!hasMode&&!actor.graspingReachWeaponId)return actor;
 if(selected&&actor.weapons.some(w=>w.id===selected&&graspingReachWeaponEligible(actor,w)))return actor.graspingReachWeaponId?{...actor,graspingReachWeaponId:undefined}:actor;
 return {...actor,graspingReachWeaponId:undefined,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,GRASPING_REACH_SOURCE)};
}
