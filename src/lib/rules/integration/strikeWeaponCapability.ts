import {ordinaryStrikeAttachmentTraits} from './pairedHandOwnership';
import {reviewedRadialFollowupWeapon} from './radialStrikeFollowup';
import {wieldedParryWeapon} from '../traits/weaponParry';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedWolfJaws} from './packAnimals';
import {reviewedGrabWeapon} from './monsterGrab';
import {publishedMixedManeuver} from './publishedManeuverSources';
import {reviewedSedacthyTrident} from './sedacthy';
import {reviewedClockworkHalberd} from './clockworkSoldier';
import {isReviewedWispShock} from './wispAbilities';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow} from './guardWeapons';
import {publishedReloadBinding} from './publishedReloadStock';
import {isPublishedPhysicalThrowId} from './physicalWeaponModes';
import {isReviewedThrownWeaponId,reviewedCarriedThrow} from './dockhandBottle';
import {supportedStrikeTraits,publishedRangedTraitAuthority,strikeDamageTypes} from './strikeTraitAdmission';
import {meleeDamageContextSupported,hasMeleeDamageContextTrait} from './strikeDamageSource';
import {criticalSpecializationSupported} from './criticalSpecialization';
import {fixedStrikeRange} from '../combat/weaponRange';
import {ownedBluntShot} from './inventorInnovation';
import {concussiveAdmissionTraits} from './strikePhysicalDefense';
import {kickbackAdmissionTraits} from '../imports/publishedKickback';
import {normalizeTraits} from '../traits/traitRegistry';
import {hasStrikeSplash,ownedStrikeSplash,strikeSplashAdmissionIssue} from './strikeSplashSource';
import {authoredNpcAttackStock,validNpcThrownRange} from './npcAttackStock';

/** Weapon-intrinsic gates shared by the pilot Strike gate and the campaign
 * census. They depend only on the owner, weapon and encounter placement, not
 * on turn, target or reaction context. */
export function strikeWeaponEffectIssue(a:Combatant,w:WeaponAttack,riderCovered=false):string|undefined{
 if(publishedMixedManeuver(a,w)&&!riderCovered)return 'Additional on-hit effect not migrated';
 return w.attackEffects?.length&&!reviewedWolfJaws(a,w)&&!reviewedGrabWeapon(a,w)&&!reviewedRadialFollowupWeapon(a,w)&&!riderCovered?'On-hit effect not migrated':undefined;
}
export function strikeWeaponTraitIssue(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter'],finiteRuntime=false):string|undefined{
 if(hasStrikeSplash(w)){
  const splash=ownedStrikeSplash(a,w,encounter);
  return 'issue' in splash?splash.issue:strikeSplashAdmissionIssue(w,splash.packets);
 }
 const kickback=kickbackAdmissionTraits(a,w,encounter);
 if(normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='kickback')&&kickback===w.traits)return 'Kickback source ownership unavailable';
 const concussive=concussiveAdmissionTraits(a,w);
 const parry=wieldedParryWeapon(a,w.id);
 let admitted=ordinaryStrikeAttachmentTraits(a,w,kickback.filter(t=>concussive.includes(t)&&!(ownedBluntShot(a,w)&&normalizeTraits([t],'weapon').inputs.some(v=>v.id==='ranged-trip'&&v.status==='recognized'))&&!(parry&&normalizeTraits([t],'weapon').inputs.some(v=>v.id==='parry'&&v.status==='recognized'))));
 if(a.side==='enemy'&&w.isRanged&&normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='thrown')&&!isReviewedThrownWeaponId(w.id)){
  const stock=authoredNpcAttackStock(a,w,encounter);
  if(stock==='finite'&&!finiteRuntime)return 'Explicit NPC attack stock requires finite settlement';
  if(stock==='unverified')return 'Unsupported weapon trait';
  if(stock==='unlimited'||stock==='finite'){
   if(!validNpcThrownRange(w))return 'Invalid NPC thrown range';
   admitted=admitted.filter(raw=>!normalizeTraits([raw],'weapon').inputs.some(t=>t.id==='thrown'));
  }
 }
 if(isReviewedThrownWeaponId(w.id)&&reviewedCarriedThrow(a)?.id!==w.id)return 'Unsupported weapon trait';
 const fixed=fixedStrikeRange(w);
 if(fixed&&'issue' in fixed)return fixed.issue;
 if(!reviewedSedacthyTrident(a,w)&&!reviewedClockworkHalberd(a,w)&&!isReviewedWispShock(a,w)&&!(w.id===GUARD_CROSSBOW_ID&&reviewedGuardCrossbow(a))&&!publishedReloadBinding(a,w.id)&&!isPublishedPhysicalThrowId(w.id)&&!supportedStrikeTraits(admitted,meleeDamageContextSupported(w),publishedRangedTraitAuthority(a,w,encounter),strikeDamageTypes(w),w.reload))return 'Unsupported weapon trait';
 if(hasMeleeDamageContextTrait(w.traits)&&!meleeDamageContextSupported(w))return 'Mixed or conflicting melee damage source traits require packet ownership';
 return undefined;
}
/** Static native capability of one placed Strike in an ordinary context.
 * Context-dependent windows (reactions, hero points, auras) can still route
 * an individual Strike away from the native resolver at runtime. */
export function strikeWeaponNativeIssues(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter']):string[]{
 return [strikeWeaponEffectIssue(a,w),criticalSpecializationSupported(a,w)?undefined:'Critical specialization not migrated',strikeWeaponTraitIssue(a,w,encounter)].filter((x):x is string=>!!x);
}
