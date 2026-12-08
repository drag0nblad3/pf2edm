import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {normalizeRulesName} from '../../pf2eRulesCompendium';
import {weaponAttachedToShield} from '../../weaponEquipmentFacts';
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
const pinnedRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type ModeOwner=Partial<Pick<Combatant,'id'|'sourceScopedEffects'>>;
type AcquiredFeat=NonNullable<Combatant['feats']>[number];
function matchesModeSource(f:AcquiredFeat,sourceId:string):boolean{
 return f.sourceLink?f.sourceLink.revision===pinnedRevision&&f.sourceLink.documentId===sourceId&&
  (!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId):
  f.publishedFeatSourceId?f.publishedFeatSourceId===sourceId:f.id===sourceId||'feats:'+f.id===sourceId;
}
function checkedSelfMode(actor:ModeOwner,sourceId:string):string|undefined{
 if(!actor.id)return;
 const row=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,sourceId);
 if(!row)return;
 if(row.targetId!==actor.id||row.duration.kind!=='until-removed')throw Error('Invalid equipment mode selection');
 return row.option;
}
function writeSelfMode(actor:Combatant,sourceId:string,option?:string):Combatant{
 checkedSelfMode(actor,sourceId);
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,sourceId,
   option===undefined?undefined:{targetId:actor.id,option,duration:{kind:'until-removed'}})};
}
export function ownsGraspingReach(actor:AncestryActor):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&
  !!actor.playerAncestry&&!!actor.playerHeritage&&matchesAncestryFeat(['leshy'],actor.playerAncestry,actor.playerHeritage)&&
  !!actor.feats?.some(f=>f.category==='Ancestry'&&!!f.slot&&f.level<=(actor.level??0)&&
  matchesModeSource(f,GRASPING_REACH_SOURCE));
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

/** Held shield mode is a self-owned option, not a property of the weapon's
 * base statistics. Both damage and MAP read the same projected mode. */
export const AGILE_SHIELD_GRIP_SOURCE='feats:dFQj6gLrbQi7APiA';
const agileMode='equipment:shield-mode:agile';
type ShieldModeActor=ModeOwner&Partial<Pick<Combatant,'side'|'level'|'feats'|'defeated'|'conditions'|'heldWeaponHands'|'shieldHeld'|'shield'|'stanceState'|'weapons'>>;
export function agileShieldModeEligible(actor:ShieldModeActor):boolean{
 return actor.side==='pc'&&!actor.defeated&&!!actor.conditions&&!actor.conditions.some(c=>['Dying','Unconscious','Paralyzed','Petrified'].includes(c.name))&&
  actor.shieldHeld===true&&!!actor.shield&&actor.shield.currentHp>(actor.shield.brokenThreshold??Math.floor(actor.shield.maxHp/2))&&
  actor.stanceState?.active?.id!=='feat:everstand-stance'&&!!actor.heldWeaponHands&&
  !!actor.weapons?.some(weaponAttachedToShield)&&!!actor.feats?.some(f=>(f.category==='Class'||f.category==='Archetype')&&
   f.level<=(actor.level??0)&&matchesModeSource(f,AGILE_SHIELD_GRIP_SOURCE));
}
export function readAgileShieldMode(actor:ModeOwner):boolean{
 const option=checkedSelfMode(actor,AGILE_SHIELD_GRIP_SOURCE);
 if(option===undefined)return false;
 if(option!==agileMode)throw Error('Invalid shield mode selection');
 return true;
}
export function agileShieldModeActive(actor:ShieldModeActor):boolean{
 try{return agileShieldModeEligible(actor)&&readAgileShieldMode(actor);}catch{return false;}
}
export function selectAgileShieldMode(actor:Combatant,active:boolean):Combatant{
 if(!agileShieldModeEligible(actor))throw Error('Agile Shield Grip unavailable');
 readAgileShieldMode(actor);
 return {...writeSelfMode(actor,AGILE_SHIELD_GRIP_SOURCE,active?agileMode:undefined),shieldAgileGrip:undefined};
}
export function clearAgileShieldMode(actor:Combatant):Combatant{
 const present=actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===AGILE_SHIELD_GRIP_SOURCE);
 if(!present&&!actor.shieldAgileGrip)return actor;
 return {...actor,shieldAgileGrip:undefined,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,AGILE_SHIELD_GRIP_SOURCE)};
}
export function reconcileAgileShieldMode(actor:Combatant):Combatant{
 if(!agileShieldModeActive(actor))return clearAgileShieldMode(actor);
 return actor.shieldAgileGrip?{...actor,shieldAgileGrip:undefined}:actor;
}
