import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedWolfJaws} from './packAnimals';
import {reviewedGrabWeapon} from './monsterGrab';
import {reviewedSedacthyTrident} from './sedacthy';
import {reviewedClockworkHalberd} from './clockworkSoldier';
import {isReviewedWispShock} from './wispAbilities';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow} from './guardWeapons';
import {publishedReloadBinding} from './publishedReloadStock';
import {isPublishedPhysicalThrowId} from './physicalWeaponModes';
import {supportedStrikeTraits,publishedRangedTraitAuthority,strikeDamageTypes} from './strikeTraitAdmission';
import {meleeDamageContextSupported,hasMeleeDamageContextTrait} from './strikeDamageSource';
import {criticalSpecializationSupported} from './criticalSpecialization';
import {fixedStrikeRange} from '../combat/weaponRange';
import {normalizeTraits} from '../traits/traitRegistry';
import {reviewedCarriedThrow} from './dockhandBottle';

/** Weapon-intrinsic gates shared by the pilot Strike gate and the campaign
 * census. They depend only on the owner, weapon and encounter placement, not
 * on turn, target or reaction context. */
export function strikeWeaponEffectIssue(a:Combatant,w:WeaponAttack,riderCovered=false):string|undefined{
 return w.attackEffects?.length&&!reviewedWolfJaws(a,w)&&!reviewedGrabWeapon(a,w)&&!riderCovered?'On-hit effect not migrated':undefined;
}
export function strikeWeaponTraitIssue(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter']):string|undefined{
 const fixed=fixedStrikeRange(w);
 if(fixed&&'issue' in fixed)return fixed.issue;
 // A trait spelling cannot acquire finite stock. The same native gate is
 // used for census and execution, before a Strike may roll or debit actions.
 // Existing PC equipment and ammo authority is separate.
 if(a.side==='enemy'&&w.isRanged){
  const traits=normalizeTraits(w.traits,'weapon').inputs;
  if(traits.some(t=>t.id==='thrown')&&reviewedCarriedThrow(a)?.id!==w.id)return 'Unbound finite thrown weapon stock';
  if((w.reload>0||traits.some(t=>t.id==='reload'&&t.parameter?.kind==='count'&&t.parameter.value>0))&&
   !(w.id===GUARD_CROSSBOW_ID&&reviewedGuardCrossbow(a))&&!publishedReloadBinding(a,w.id))return 'Unbound finite reload ammunition';
 }
 if(!reviewedSedacthyTrident(a,w)&&!reviewedClockworkHalberd(a,w)&&!isReviewedWispShock(a,w)&&!(w.id===GUARD_CROSSBOW_ID&&reviewedGuardCrossbow(a))&&!publishedReloadBinding(a,w.id)&&!isPublishedPhysicalThrowId(w.id)&&!supportedStrikeTraits(w.traits,meleeDamageContextSupported(w),publishedRangedTraitAuthority(a,w,encounter),strikeDamageTypes(w)))return 'Unsupported weapon trait';
 if(hasMeleeDamageContextTrait(w.traits)&&!meleeDamageContextSupported(w))return 'Mixed or conflicting melee damage source traits require packet ownership';
 return undefined;
}
/** Static native capability of one placed Strike in an ordinary context.
 * Context-dependent windows (reactions, hero points, auras) can still route
 * an individual Strike away from the native resolver at runtime. */
export function strikeWeaponNativeIssues(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter']):string[]{
 return [strikeWeaponEffectIssue(a,w),criticalSpecializationSupported(a,w)?undefined:'Critical specialization not migrated',strikeWeaponTraitIssue(a,w,encounter)].filter((x):x is string=>!!x);
}
