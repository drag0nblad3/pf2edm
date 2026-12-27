import {COMBAT_ASSESSMENT_IMMUNITY,ownsSourceImmunity,sourceImmunityBlocks} from './combatSourceImmunity';
import type {DurationClockContext} from '../effects/durations';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {availableHands,rangerPreyActive} from '../../playerRules';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {matchesAncestryFeat} from '../../ancestryFeatSlots';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';

export const STRIKE='basic:strike';
export const EXACTING_STRIKE='feat:exacting-strike';
export const VICIOUS_SWING='feat:vicious-swing';
export const INTIMIDATING_STRIKE='feat:intimidating-strike';
export const LEECH_CLIP='feats:OZtoTusMmCJymObT';
export const SNAGGING_STRIKE='feat:snagging-strike';
export const COMBAT_ASSESSMENT='feat:combat-assessment';
export function combatAssessmentAvailable(actor:Combatant,target:Combatant,weapon:WeaponAttack,clock?:DurationClockContext):boolean{
 return Number.isSafeInteger(clock?.nowSeconds)&&clock!.nowSeconds!>=0&&!!clock?.encounterId&&!actor.finisherUsed&&!actor.combatAssessmentOffer&&!target.combatAssessmentUsed&&!weapon.isRanged&&ownsSourceImmunity(actor,COMBAT_ASSESSMENT_IMMUNITY)&&!sourceImmunityBlocks(target,COMBAT_ASSESSMENT_IMMUNITY,actor.id,clock);
}
export const UNITED_ASSAULT='feat:united-assault';
export function unitedAssaultAvailable(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.flourishUsed&&!actor.finisherUsed&&!!actor.feats?.some(f=>f.name.trim().toLowerCase()==='united assault'&&f.level<=actor.level);
}
export const BRUTISH_SHOVE='feat:brutish-shove';
/** Powerful Shove (PC1 fighter L4, feats:oIE88rIDEFNm83Mr): Aggressive Block
 * and Brutish Shove work on creatures up to two sizes larger. Returns how many
 * sizes larger than the actor such a shove may reach. The obstacle damage
 * clause is not modeled (no object collision stop in forced movement). */
export function shoveSizeAllowance(actor:Combatant):number{
 return actor.side==='pc'&&actor.feats?.some(f=>f.name.trim().toLowerCase()==='powerful shove'&&f.level<=actor.level)?2:0;
}
export const DRAGGING_STRIKE='feat:dragging-strike';
export function fighterManeuverStrikeAvailable(actor:Combatant,weapon:WeaponAttack|undefined,id:string):boolean{
 if(id!==BRUTISH_SHOVE&&id!==DRAGGING_STRIKE)return false;
 const name=id===BRUTISH_SHOVE?'brutish shove':'dragging strike';
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
  (id!==BRUTISH_SHOVE||actor.heldWeaponHands?.[weapon.id]===2)&&
  !!actor.feats?.some(f=>f.name.trim().toLowerCase()===name&&f.level<=actor.level);
}
/** Sleek Reposition (PC2 fighter L2, feats:Bm8votckjbge54bl): press Strike with a finesse weapon or polearm. */
export const SLEEK_REPOSITION='feat:sleek-reposition';
export function sleekRepositionAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
  (weapon.traits.some(t=>t.trim().toLowerCase()==='finesse')||weapon.group==='polearm')&&
  !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='sleek reposition'&&f.level<=actor.level);
}
export const COMBAT_GRAB='feat:combat-grab';
export function combatGrabAvailable(actor:Combatant,target:Combatant|undefined,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
   (actor.heldWeaponHands!==undefined||actor.freeHands!==undefined)&&availableHands(actor)>=1&&!!target&&
   withinCreatureReach(actor,target,meleeReachFt(actor))&&
   !target.conditions.some(c=>c.name==='Grabbed'||c.name==='Restrained')&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='combat grab'&&f.level<=actor.level);
}
export const ASSISTING_SHOT='feat:assisting-shot';
export function assistingShotAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&actor.attacksThisTurn>0&&!actor.finisherUsed&&!!weapon?.isRanged&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='assisting shot'&&f.level<=actor.level);
}
export const LUNGE_STRIKE='feat:lunge-strike';
export function lungeStrikeAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&& !weapon.traits.some(t=>t.toLowerCase()==='unarmed')&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='lunge'&&f.level<=actor.level);
}
// Player Core, feats:mWCiu9Hl1WxajSLa. The reach of the free hand,
// not a reach weapon's reach, determines eligibility and effect duration.
export function snaggingStrikeAvailable(actor:Combatant,target:Combatant|undefined):boolean{
 return actor.side==='pc'&&actor.level>=1&&!actor.finisherUsed&&(actor.freeHands??0)>=1&&!!target&&
   withinCreatureReach(actor,target,meleeReachFt(actor))&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='snagging strike'&&f.level<=actor.level);
}
// Player Core, feats:lkcM4V3VDAtjlR9P. Fear is a rider on damage,
// not a prerequisite that prevents the underlying physical Strike.
export function intimidatingStrikeAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=2&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='intimidating strike'&&f.level<=actor.level);
}
// Player Core 2, feats:OZtoTusMmCJymObT. Two-action melee Strike with a flail-group weapon.
export function leechClipAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&!actor.masterCombatantId&&actor.level>=1&&!actor.finisherUsed&&
   !!weapon&&!weapon.isRanged&&weapon.group?.trim().toLowerCase()==='flail'&&
   !!actor.playerAncestry&&!!actor.playerHeritage&&
   matchesAncestryFeat(['hobgoblin'],actor.playerAncestry,actor.playerHeritage)&&
   !!ownedFixedAncestrySource(actor.feats??[],actor.level,{feat:'Leech-Clip',sourceId:LEECH_CLIP},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
}
export function viciousSwingAvailable(actor:Combatant,weapon:WeaponAttack|undefined):boolean{
 return actor.side==='pc'&&actor.level>=1&&!actor.flourishUsed&&!actor.finisherUsed&&!!weapon&&!weapon.isRanged&&
   !!actor.feats?.some(f=>['vicious swing','power attack'].includes(f.name.trim().toLowerCase())&&f.level<=actor.level);
}
export const HUNTERS_AIM='feat:hunters-aim';
/** Player Core Hunter's Aim: a two-action concentrate activity containing
 * one ranged weapon Strike against the current prey. */
export function huntersAimAvailable(actor:Combatant,targetId:string,weapon:WeaponAttack|undefined):boolean{
 return actor.level>=2&&actor.className?.trim().toLowerCase()==='ranger'&&rangerPreyActive(actor,targetId)&&!actor.finisherUsed&&
  !!weapon?.isRanged&&!weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&
  !!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase().replace(/’/g,"'")==="hunter's aim"&&f.level<=actor.level);
}
/** Exacting Strike, feats:8tS5NzytLmgbq5hF. Only a failed attack roll
 * (not a critical failure or failed targeting flat check) skips MAP. */
export function exactingStrikeAvailable(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.level>=1&&actor.attacksThisTurn>0&&!actor.finisherUsed&&
   !!actor.feats?.some(f=>f.name.trim().toLowerCase()==='exacting strike'&&f.level<=actor.level);
}

