import {COMBAT_ASSESSMENT_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks} from './combatSourceImmunity';
import type {DurationClockContext} from '../effects/durations';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {availableHands,rangerPreyActive} from '../../playerRules';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {maneuverSizeRank} from '../combat/athleticsManeuvers';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';

export const STRIKE='basic:strike';
export const LEECH_CLIP='feats:OZtoTusMmCJymObT';
export const COMBAT_ASSESSMENT='feat:combat-assessment';
export function combatAssessmentAvailable(actor:Combatant,target:Combatant,weapon:WeaponAttack,clock?:DurationClockContext):boolean{
 return Number.isSafeInteger(clock?.nowSeconds)&&clock!.nowSeconds!>=0&&!!clock?.encounterId&&!actor.finisherUsed&&!actor.combatAssessmentOffer&&!target.combatAssessmentUsed&&!weapon.isRanged&&ownsSourceImmunity(actor,COMBAT_ASSESSMENT_IMMUNITY)&&!sourceImmunityBlocks(target,COMBAT_ASSESSMENT_IMMUNITY,actor.id,clock);
}
export const UNITED_ASSAULT='feat:united-assault';
export function unitedAssaultAvailable(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.flourishUsed&&!actor.finisherUsed&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='united assault'&&f.level<=actor.level);
}
/** Powerful Shove (PC1 fighter L4, feats:oIE88rIDEFNm83Mr): Aggressive Block
 * and Brutish Shove work on creatures up to two sizes larger. Returns how many
 * sizes larger than the actor such a shove may reach. The obstacle damage
 * clause is not modeled (no object collision stop in forced movement). */
export function shoveSizeAllowance(actor:Combatant):number{
 return actor.side==='pc'&&actor.feats?.some(f=>f.name.trim().toLowerCase()==='powerful shove'&&f.level<=actor.level)?2:0;
}
/** How a Strike moves the creature it hits. */
export type StrikeMove='shove'|'pull'|'reposition';
/** "Your size or smaller", with what the matching maneuver allows. */
export function withinManeuverSize(move:StrikeMove,actor:Combatant,target:Combatant):boolean{
 const action=move==='pull'?'reposition':move;
 return maneuverSizeRank(target,action)<=maneuverSizeRank(actor,action)+(move==='shove'?shoveSizeAllowance(actor):0);
}
// Player Core 2, feats:OZtoTusMmCJymObT. Two-action melee Strike with a flail-group weapon.
export function leechClipAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&actor.level>=1&&!actor.finisherUsed&&
   !!weapon&&!weapon.isRanged&&weapon.group?.trim().toLowerCase()==='flail'&&
   !!actor.playerAncestry&&!!actor.playerHeritage&&
   matchesAncestryFeat(['hobgoblin'],actor.playerAncestry,actor.playerHeritage)&&
   !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Leech-Clip',sourceId:LEECH_CLIP},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
}
export const HUNTERS_AIM='feat:hunters-aim';
/** Player Core Hunter's Aim: a two-action concentrate activity containing
 * one ranged weapon Strike against the current prey. */
export function huntersAimAvailable(actor:Combatant,targetId:string,weapon:WeaponAttack|undefined):boolean{
 return actor.level>=2&&actor.className?.trim().toLowerCase()==='ranger'&&rangerPreyActive(actor,targetId)&&!actor.finisherUsed&&
  !!weapon?.isRanged&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase().replace(/’/g,"'")==="hunter's aim"&&f.level<=actor.level);
}

