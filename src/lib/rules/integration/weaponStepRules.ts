import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {Predicate,RuleContext} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import type {WeaponDiceOverride} from '../resolution/weaponDamage';
import {GRASPING_REACH_SOURCE} from './equipmentModeDefinitions';
import {ownsAncestryModeSource,graspingReachActive} from './ancestryEquipmentModes';

export const TITAN_SLINGER_SOURCE='feats:50CRpoP5XS1MVbu8';
type Owner=Parameters<typeof ownsAncestryModeSource>[0];
type Weapon=Pick<WeaponAttack,'group'>&Partial<Pick<WeaponAttack,'id'|'isRanged'|'handsRequired'|'damageDie'|'reachFt'|'traits'>>;
interface WeaponStepRule {
 sourceId:string;
 ancestry:string;
 predicate:Predicate;
 mode:'upgrade'|'downgrade';
}
/** Reviewed base-dice step declarations, distinct from extra damage dice
 * and permanent equipment mutations. Imported rules must not enter this
 * inventory until their predicates and source ownership have been reviewed. */
const rules:readonly WeaponStepRule[]=[
 {sourceId:TITAN_SLINGER_SOURCE,ancestry:'halfling',mode:'upgrade',predicate:{all:[
  {fact:'weapon.group',equals:'sling'},
  {any:['Large','Huge','Gargantuan'].map(size=>({fact:'target.size',equals:size}))}
 ]}},
 {sourceId:GRASPING_REACH_SOURCE,ancestry:'leshy',mode:'downgrade',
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
export function collectOwnedWeaponSteps(actor:Owner,target:Pick<Combatant,'size'>,weapon:Weapon):WeaponDiceOverride[]{
 if(!actor.id)return [];
 const options=activeWeaponModeOptions(actor,weapon);
 const context:RuleContext={actorId:actor.id,targetIds:[],actionId:'basic:strike',
  source:{id:'basic:strike',name:'Strike',kind:'basic'},traits:{},options,
  facts:{'weapon.group':weapon.group??null,'target.size':target.size??null}};
 return rules.filter(rule=>ownsAncestryModeSource(actor,rule.ancestry,rule.sourceId)&&matchesPredicate(rule.predicate,context))
  .map(rule=>({id:rule.sourceId+'/weapon-die-step',priority:0,mode:rule.mode}));
}
/** Compatibility query delegates to the same production declarations. */
export function titanSlingerApplies(actor:Owner,target:Pick<Combatant,'size'>,weapon:Pick<WeaponAttack,'group'>):boolean{
 return collectOwnedWeaponSteps(actor,target,weapon).some(row=>row.id===TITAN_SLINGER_SOURCE+'/weapon-die-step');
}
