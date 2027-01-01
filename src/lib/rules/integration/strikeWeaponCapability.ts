import {staffEquipmentSource} from '../spellcasting/staffEquipment';
import {hasElementalCore} from './eidolonFeatures';
import {isCombinationWeapon} from '../traits/combinationWeapons';
import {ownedModularWeapon} from '../../weaponEquipmentFacts';
import {projectEnemyTemplate} from '../../pf2eRules';
import {templateStrike} from '../core/creatureTemplate';
import {MONK_STANCES} from '../../earlyClassFeatures';
import {ownedNaturalMagicStrike} from './publishedNaturalMagic';
import {constantStrikeAttachment} from '../imports/creatureConstants';
import {publishedEnemyStrikeAttachment,publishedEnemyMagicalRangedStrike} from './lowLevelMonsterPassives';
import {ownedStrikeSaveRider} from './strikeSaveRider';
import {ownedStrikeAfflictionWeapon} from './strikeAffliction';
import {ordinaryStrikeAttachmentTraits} from './pairedHandOwnership';
import {twinAdmissionTraits} from './weaponHistory';
import {ownedRazingWeapon,ownedTearingBleed,publishedJoustingDie,publishedFreeHandWeapon,publishedRangedTrip} from '../../weaponEquipmentFacts';
import {reviewedRadialFollowupWeapon} from './radialStrikeFollowup';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedWolfJaws} from './packAnimals';
import {poisonToothStrike} from './poisonTooth';
import {empoweredStrikeAttachment} from './afterHolyCast';
import {reviewedGrabWeapon} from './monsterGrab';
import {publishedMixedManeuver,publishedManeuverStrike} from './publishedManeuverSources';
import {reviewedSedacthyTrident} from './sedacthy';
import {reviewedClockworkHalberd} from './clockworkSoldier';
import {isReviewedWispShock} from './wispAbilities';
import {GUARD_CROSSBOW_ID,reviewedGuardCrossbow} from './guardWeapons';
import {publishedReloadBinding} from './publishedReloadStock';
import {isPublishedPhysicalThrowId} from './physicalWeaponModes';
import {isReviewedThrownWeaponId,reviewedCarriedThrow} from './dockhandBottle';
import {lookupCreature,ruinousAcidStrike} from '../../bestiary';
import {afflictionStrikeEffects,publishedAffliction} from '../imports/publishedAfflictions';
import {monsterSaveOwnershipIssue} from '../imports/monsterSaveModifiers';
import {ancestryWeaponAdmissionTraits,publishedDescriptorTraits,supportedStrikeTraits,publishedRangedTraitAuthority,ownedPublishedRangedAuthority,strikeDamageTypes,samePublishedRangedWeapon,publishedRangedDamageContext} from './strikeTraitAdmission';
import {meleeDamageContextSupported,hasMeleeDamageContextTrait} from './strikeDamageSource';
import {criticalSpecializationSupported} from './criticalSpecialization';
import {fixedStrikeRange} from '../combat/weaponRange';
import {reviewedFoxfire} from '../../ancestryRangedStrikes';
import {ownedBluntShot} from './inventorInnovation';
import {concussiveAdmissionTraits} from './strikePhysicalDefense';
import {kickbackAdmissionTraits} from '../imports/publishedKickback';
import {ownedFormStrike} from './battleFormState';
import {normalizeTraits,weaponAncestryTags} from '../traits/traitRegistry';
import {hasStrikeSplash,ownedStrikeSplash,strikeSplashAdmissionIssue} from './strikeSplashSource';
import {authoredNpcAttackStock,validNpcThrownRange} from './npcAttackStock';

/** The one on-hit entry is carried by the persistent damage itself. */
const whilePersistentAttachment=(w:WeaponAttack)=>w.attackEffects?.length===1&&!!w.damageComponents?.some(d=>d.category==='persistent'&&d.whilePersistent?.entry===w.attackEffects![0]);

/** Weapon-intrinsic gates shared by the pilot Strike gate and the campaign
 * census. They depend only on the owner, weapon and encounter placement, not
 * on turn, target or reaction context. */
export function strikeWeaponEffectIssue(a:Combatant,w:WeaponAttack,riderCovered=false):string|undefined{
 if(publishedMixedManeuver(a,w,ownedStrikeSaveRider(a,w)?.slug)&&!riderCovered)return 'Additional on-hit effect not migrated';
 if(w.appliedPoison&&a.side==='pc'&&!riderCovered)return 'Applied poison delivery not available for this Strike';
 return w.attackEffects?.length&&!publishedManeuverStrike(a,w)&&!reviewedWolfJaws(a,w)&&!reviewedGrabWeapon(a,w)&&!reviewedRadialFollowupWeapon(a,w)&&!publishedEnemyStrikeAttachment(a,w)&&!constantStrikeAttachment(a,w)&&!ownedStrikeSaveRider(a,w)&&!empoweredStrikeAttachment(a,w)&&!poisonToothStrike(a,w)&&!whilePersistentAttachment(w)&&!riderCovered?'On-hit effect not migrated':undefined;
}
/** A published injury poison on a physical Strike is settled by the separate
 * reviewed affliction rider, not by the piercing damage packet. Admit the
 * descriptor only for the exact pinned weapon and effective placement. */
function publishedInjuryPoisonTrait(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter']):boolean{
 const root=a.monsterSaveRoot;
 if(a.side!=='enemy'||!root||monsterSaveOwnershipIssue(a)||w.isRanged||!Array.isArray(encounter.enemies))return false;
 const b=publishedAffliction(root.parentId);
 if(!b||b.review.definition.kind!=='poison'||!afflictionStrikeEffects(b,w.id))return false;
 const projection=projectEnemyTemplate(a,encounter,b.sourceLevel);
 if(!projection||projection.placed.compendiumId!==root.parentId||projection.template!==(a.effectiveCreatureTemplate??'none'))return false;
 const source=lookupCreature(root.parentId)?.strikes.filter(s=>s.id===w.id);
 const owned=a.weapons.filter(s=>s.id===w.id), authored=projection.placed.weapons.filter(s=>s.id===w.id);
 const types=strikeDamageTypes(w);
 return !!source&&source.length===1&&owned.length===1&&authored.length===1&&
  source[0].traits.includes('poison')&&source[0].attackEffects.includes(b.source.slug??'')&&
  !!types?.length&&types.every(t=>['piercing','slashing','bludgeoning'].includes(t))&&
  samePublishedRangedWeapon(templateStrike(source[0],projection.template),w)&&samePublishedRangedWeapon(templateStrike(source[0],projection.template),owned[0])&&samePublishedRangedWeapon(templateStrike(source[0],projection.placed.appliedTemplate??'none'),authored[0]);
}

/** The Water descriptor is not a new damage packet. Admit it for the
 * exact generated, acquired water-stance attacks only; preserve the trait
 * on the weapon itself for contextual effects and aquatic rules. */
function reviewedWaterStanceWeapon(a:Combatant,w:WeaponAttack):boolean{
 const stance=w.requiresStance;
 if(a.side!=='pc'||w.isRanged||(stance!=='Reflective Ripple Stance'&&stance!=='Flood Stance'))return false;
 const def=MONK_STANCES[stance] as {sourceId:string;attack:NonNullable<(typeof MONK_STANCES)[typeof stance]['attack']>},norm=(s:string)=>s.trim().toLowerCase();
 const id='stance-'+stance.toLowerCase().replace(/[^a-z]+/g,'-');
 if(w.id!==id||w.group!=='brawling'||w.damageDie!==def.attack.die||w.damageType!==def.attack.damageType)return false;
 const expected=def.attack.traits.map(norm).filter(t=>t!=='nonlethal').sort();
 const actual=w.traits.map(norm).filter(t=>t!=='nonlethal').sort();
 return JSON.stringify(actual)===JSON.stringify(expected)&&!!a.feats?.some(f=>norm(f.name)===norm(stance)&&f.level===1&&f.level<=a.level&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===def.sourceId)&&(!f.sourceLink||f.sourceLink.documentId===def.sourceId));
}
export function strikeWeaponTraitIssue(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter'],finiteRuntime=false):string|undefined{
 if(hasStrikeSplash(w)){
  const splash=ownedStrikeSplash(a,w,encounter);
  if(a.side==='pc'&&!('issue' in splash)){
   // The splash is settled on its own; everything else about the weapon still counts.
   const plain=(v:WeaponAttack)=>v.id===w.id?{...v,traits:v.traits.filter(t=>t!=='splash'&&!/^scatter\b/i.test(t))}:v;
   return strikeWeaponTraitIssue({...a,weapons:a.weapons.map(plain)},plain(w),encounter,finiteRuntime);
  }
  return 'issue' in splash?splash.issue:strikeSplashAdmissionIssue(w,splash.packets);
 }
 const kickback=kickbackAdmissionTraits(a,w,encounter);
 if(normalizeTraits(w.traits,'weapon').inputs.some(t=>t.id==='kickback')&&kickback===w.traits)return 'Kickback source ownership unavailable';
 const concussive=concussiveAdmissionTraits(a,w);
 let admitted=ordinaryStrikeAttachmentTraits(a,w,kickback.filter(t=>concussive.includes(t)&&!((ownedBluntShot(a,w)||publishedRangedTrip(w)!==undefined)&&normalizeTraits([t],'weapon').inputs.some(v=>v.id==='ranged-trip'&&v.status==='recognized'))));
 if(ownedModularWeapon(a,w))admitted=admitted.filter(t=>!/^modular$/i.test(t.trim()));
 if(a.side==='pc'&&publishedFreeHandWeapon(w))admitted=admitted.filter(t=>!/^free[- ]hand$/i.test(t));
 // Its two forms are a combination weapon's own rule; Critical Fusion changes only a critical specialization effect.
 if(a.side==='pc'&&w.otherForm&&isCombinationWeapon(w.equipmentSourceId))admitted=admitted.filter(t=>!/^(combination|critical[- ]fusion|tethered)$/i.test(t)&&!weaponAncestryTags.has(t.toLowerCase()));
 // Tethered retrieval shares the existing unlimited player thrown-stock policy.
 if(a.side==='pc'&&w.equipmentSourceId&&(publishedRangedTrip(w)!==undefined||w.traits.some(t=>/^thrown \d+/i.test(t))))admitted=admitted.filter(t=>!/^tethered$/i.test(t));
 admitted=twinAdmissionTraits(a,w,ancestryWeaponAdmissionTraits(a,w,admitted));
 if(ownedTearingBleed(a,w))admitted=admitted.filter(t=>t.trim().toLowerCase()!=='tearing');
 if(ownedRazingWeapon(a,w))admitted=admitted.filter(t=>!normalizeTraits([t],'weapon').inputs.some(v=>v.id==='razing'&&v.status==='recognized'));
 if(a.side==='pc'&&publishedJoustingDie(w)!==undefined&&a.weapons.filter(v=>v.id===w.id).length===1&&a.weapons.some(v=>v.id===w.id&&v.equipmentSourceId===w.equipmentSourceId&&publishedJoustingDie(v)===publishedJoustingDie(w)))
  admitted=admitted.filter(t=>!normalizeTraits([t],'weapon').inputs.some(v=>v.id==='jousting'&&v.status==='recognized'));
 // Free-Hand and Concealable change hand use and concealment, never a Strike.
 if(a.side==='pc')admitted=admitted.filter(t=>!['free-hand','concealable'].includes(t.toLowerCase()));
 // What a staff holds changes spells, never a Strike with it.
 if(a.side==='pc'&&staffEquipmentSource(w.equipmentSourceId))admitted=admitted.filter(t=>!['staff','air'].includes(t.toLowerCase()));
 const foxfire=reviewedFoxfire(a,w),magicalRanged=publishedEnemyMagicalRangedStrike(a,w),naturalMagic=ownedNaturalMagicStrike(a,w);
 // The graveknight's acid descriptor belongs to its separate damage
 // packet. Keep ordinary mixed-type attacks subject to strict admission.
 if(a.side==='enemy'&&!w.isRanged&&w.traits.includes('acid')&&
   encounter.enemies?.some((e,i)=>ruinousAcidStrike(e.compendiumId,w.id)&&
    e.id===a.sourceEnemyId&&a.id==='comb-en-'+e.id+'-'+i&&e.weapons.some(v=>v.id===w.id&&
     JSON.stringify(v.damageComponents)===JSON.stringify(w.damageComponents)))&&
   w.damageComponents?.length===2&&w.damageComponents[0].type==='bludgeoning'&&
   w.damageComponents[1].type==='acid'&&w.damageComponents[1].formula==='1d6'&&!w.damageComponents[1].category)
  admitted=admitted.filter(t=>t!=='acid');
 if(foxfire||magicalRanged||naturalMagic)admitted=admitted.filter(t=>t.toLowerCase()!=='magical');
 if(reviewedWaterStanceWeapon(a,w)||ownedFormStrike(a,w))admitted=admitted.filter(t=>t.trim().toLowerCase()!=='water');
 if(a.companionKind==='eidolon'&&w.id.startsWith('eid-'))admitted=admitted.filter(t=>!hasElementalCore(a,t.trim().toLowerCase()));
 if(publishedInjuryPoisonTrait(a,w,encounter)||poisonToothStrike(a,w))admitted=admitted.filter(t=>!normalizeTraits([t],'weapon').inputs.some(v=>v.id==='poison'&&v.status==='recognized'));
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
 admitted=publishedDescriptorTraits(a,w,encounter,admitted);
 const rangedContext=publishedRangedDamageContext(a,w,encounter);
 const fixed=fixedStrikeRange(w);
 if(fixed&&'issue' in fixed)return fixed.issue;
 if(!reviewedSedacthyTrident(a,w)&&!reviewedClockworkHalberd(a,w)&&!isReviewedWispShock(a,w)&&!(w.id===GUARD_CROSSBOW_ID&&reviewedGuardCrossbow(a))&&!publishedReloadBinding(a,w.id)&&!isPublishedPhysicalThrowId(w.id)&&!supportedStrikeTraits(admitted,meleeDamageContextSupported(w)||rangedContext,publishedRangedTraitAuthority(a,w,encounter)||ownedPublishedRangedAuthority(a,w),strikeDamageTypes(w,true),w.reload))return 'Unsupported weapon trait';
 if(hasMeleeDamageContextTrait(w.traits)&&!meleeDamageContextSupported(w)&&!foxfire&&!magicalRanged&&!naturalMagic&&!rangedContext)return 'Mixed or conflicting melee damage source traits require packet ownership';
 return undefined;
}
/** Static native capability of one placed Strike in an ordinary context.
 * Context-dependent windows (reactions, hero points, auras) can still route
 * an individual Strike away from the native resolver at runtime. */
export function strikeWeaponNativeIssues(a:Combatant,w:WeaponAttack,encounter:StrikeGeometry['encounter']):string[]{
 return [strikeWeaponEffectIssue(a,w,ownedStrikeAfflictionWeapon(a,w,encounter)),criticalSpecializationSupported(a,w)?undefined:'Critical specialization not migrated',strikeWeaponTraitIssue(a,w,encounter)].filter((x):x is string=>!!x);
}
