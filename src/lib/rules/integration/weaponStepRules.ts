import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {Predicate,RuleContext} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import type {WeaponDiceOverride} from '../resolution/weaponDamage';
import {GRASPING_REACH_SOURCE} from './equipmentModeDefinitions';
import {ownsAncestryModeSource,graspingReachActive} from './ancestryEquipmentModes';

export const TITAN_SLINGER_SOURCE='feats:50CRpoP5XS1MVbu8';
type Owner=Parameters<typeof ownsAncestryModeSource>[0];
type Weapon=Partial<Pick<WeaponAttack,'group'|'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'>>;
interface WeaponAdjustment {
 dieStep?:'upgrade'|'downgrade';
 reachFloorFeet?:number;
}
interface WeaponAdjustmentRule extends WeaponAdjustment {
 sourceId:string;
 ancestry:string;
 predicate:Predicate;
}
export type OwnedWeaponAdjustment=WeaponAdjustment&{sourceId:string};
/** Reviewed weapon adjustments, distinct from extra damage dice and permanent
 * equipment mutations. One declaration may contribute to several consumers.
 * Only reviewed source predicates may be admitted to this inventory. */
const rules:readonly WeaponAdjustmentRule[]=[
 {sourceId:TITAN_SLINGER_SOURCE,ancestry:'halfling',dieStep:'upgrade',predicate:{all:[
  {fact:'weapon.group',equals:'sling'},
  {any:['Large','Huge','Gargantuan'].map(size=>({fact:'target.size',equals:size}))}
 ]}},
 {sourceId:GRASPING_REACH_SOURCE,ancestry:'leshy',dieStep:'downgrade',reachFloorFeet:10,
  predicate:{option:'weapon:mode:'+GRASPING_REACH_SOURCE}},
];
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
  facts:{'weapon.group':weapon.group??null,'target.size':target?.size??null}};
 return rules.filter(rule=>ownsAncestryModeSource(actor,rule.ancestry,rule.sourceId)&&matchesPredicate(rule.predicate,context))
  .map(({sourceId,dieStep,reachFloorFeet})=>({sourceId,
   ...(dieStep===undefined?{}:{dieStep}),...(reachFloorFeet===undefined?{}:{reachFloorFeet})}));
}
export function collectOwnedWeaponSteps(actor:Owner,target:Pick<Combatant,'size'>,weapon:Weapon):WeaponDiceOverride[]{
 return collectOwnedWeaponAdjustments(actor,weapon,target).flatMap(row=>row.dieStep?
  [{id:row.sourceId+'/weapon-die-step',priority:0,mode:row.dieStep}]:[]);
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
