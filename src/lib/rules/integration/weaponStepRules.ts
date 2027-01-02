import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {RuleContext} from '../core/contracts';
import type {WeaponDiceOverride} from '../resolution/weaponDamage';
import {GRASPING_REACH_SOURCE,TITAN_SLINGER_SOURCE,collectWeaponAdjustmentRows,type OwnedWeaponAdjustment} from './equipmentModeDefinitions';
import {ownsAncestryModeSource,graspingReachActive} from './ancestryEquipmentModes';

export {TITAN_SLINGER_SOURCE} from './equipmentModeDefinitions';
type Owner=Parameters<typeof ownsAncestryModeSource>[0]&Partial<Pick<Combatant,'className'|'deificWeaponIds'|'conditions'>>;
type Weapon=Partial<Pick<WeaponAttack,'group'|'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'|'weaponCategory'>>;
function activeWeaponModeOptions(actor:Owner,weapon:Weapon):string[]{
 // The stored option alone is not evidence of active mode eligibility.
 // Delegate to the existing authoritative grip and selected-weapon reader.
 return weapon.id!==undefined&&weapon.isRanged!==undefined&&weapon.handsRequired!==undefined&&
  weapon.damageDie!==undefined&&weapon.reachFt!==undefined&&weapon.traits!==undefined&&
  graspingReachActive(actor,weapon as Parameters<typeof graspingReachActive>[1])?
  ['weapon:mode:'+GRASPING_REACH_SOURCE]:[];
}
export function collectOwnedWeaponAdjustments(actor:Owner,weapon:Weapon,target?:Pick<Combatant,'size'>):OwnedWeaponAdjustment[]{
 if(!actor.id)return [];
 const options=activeWeaponModeOptions(actor,weapon);
 const context:RuleContext={actorId:actor.id,targetIds:[],actionId:'basic:strike',
  source:{id:'basic:strike',name:'Strike',kind:'basic'},traits:{},options,
  facts:{'weapon.group':weapon.group??null,'target.size':target?.size??null,'weapon.category':weapon.weaponCategory??null,'weapon.held':!!weapon.id&&(actor.heldWeaponHands?.[weapon.id]??0)>0}};
 return collectWeaponAdjustmentRows(context,(sourceId,authority)=>authority.kind==='ancestry'?ownsAncestryModeSource(actor,authority.ancestry,sourceId):authority.kind==='class'&&actor.side==='pc'&&!actor.masterCombatantId&&actor.className===authority.className&&(actor.level??0)>=authority.level&&!!actor.feats?.some(f=>f.category==='Feature'&&f.publishedFeatSourceId===sourceId&&f.level===authority.level&&(f.actions===undefined||f.actions==='passive')));
}
export function collectOwnedWeaponSteps(actor:Owner,target:Pick<Combatant,'size'>,weapon:Weapon):WeaponDiceOverride[]{
 const adjustments:WeaponDiceOverride[]=collectOwnedWeaponAdjustments(actor,weapon,target).flatMap(row=>row.dieStep?
  [{id:row.sourceId+'/weapon-die-step',priority:0,mode:row.dieStep}]:[]);
 if(actor.side==='pc'&&!actor.masterCombatantId&&actor.className==='Champion'&&(actor.level??0)>=1&&weapon.id&&actor.deificWeaponIds?.includes(weapon.id))adjustments.push({id:'class-features:FeBsYn2mHfMVDZvw/weapon-die-step',priority:0,mode:'upgrade'});
 for(const c of actor.conditions??[])if(c.name==='Altered Weapon'&&c.weaponId===weapon.id&&c.weaponChange?.dieStep)adjustments.push({id:c.applicationId+'/weapon-die-step',priority:0,mode:'upgrade'});
 return adjustments;
}
/** Reach extensions are a floor on the weapon's reach, not additive bonuses.
 * A target-independent query cannot activate a target-conditional predicate. */
export function ownedWeaponReachFloor(actor:Owner,weapon:Weapon):number|undefined{
 const floors=collectOwnedWeaponAdjustments(actor,weapon).flatMap(row=>row.reachFloorFeet===undefined?[]:[row.reachFloorFeet]);
 return floors.length?Math.max(...floors):undefined;
}
/** Compatibility query delegates to the same production declarations. */
export function titanSlingerApplies(actor:Owner,target:Pick<Combatant,'size'>,weapon:Pick<WeaponAttack,'group'>):boolean{
 return collectOwnedWeaponSteps(actor,target,weapon).some(row=>row.id===TITAN_SLINGER_SOURCE+'/weapon-die-step');
}
