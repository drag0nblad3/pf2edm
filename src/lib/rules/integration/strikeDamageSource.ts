import {ownedStrikeFacts} from '../imports/ownedStrikeRules';
import {ammunitionIsMagical} from '../effects/compiledAmmunition';
import {ownedNaturalMagicStrike} from './publishedNaturalMagic';
import {empoweredStrikeTraits} from './afterHolyCast';
import {infusedSanctification} from './nativePrimitiveWeaponRuneUpgrade';
import {demonicStrike,hallowedStrike,spiritTouch} from './eidolonFeatures';
import {innovationWeaponMaterialGrants} from './inventorInnovation';
import {reviewedFoxfire} from '../../ancestryRangedStrikes';
import {constructStrikeIsMagical} from './constructCompanion';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {ownsSpiritCoffin} from '../../ancestryCombatPassives';
import { exploitMakesStrikeMagical } from './thaumaturge';
import type {Combatant,WeaponAttack,CombatEncounterData,GridTile,MapLightSource,DarknessZone} from '../../../types/pf2e';
import {tileKey,getPf2eDistanceFt} from '../combat/gridGeometry';
import {checkLineAndCover} from '../combat/visibility';
import {reviewedSedacthyTrident} from './sedacthy';
import {reviewedClockworkHalberd} from './clockworkSoldier';
import {isReviewedWispShock} from './wispAbilities';
import {monsterDamageRevision} from '../imports/monsterDamageDefenses';
import {spiritRageGhostTouch} from '../../playerRules';
import {activeClassStance} from '../../earlyClassFeatures';
import {publishedEnemyMagicalRangedStrike} from './lowLevelMonsterPassives';
import {constantGhostTouch} from '../imports/creatureConstants';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {lookupWeaponPropertyRune,weaponRuneGrants} from './propertyRuneCatalog';

import {affixedGhostTouch} from './affixedWeaponActivation';

const runeKey=(name:string)=>name.trim().toLowerCase().replace(/\s+/g,'-');
export const meleeDamageContextTraits=['magical','holy','unholy'] as const;
export function hasMeleeDamageContextTrait(raw:readonly string[]):boolean{return raw.some(t=>(meleeDamageContextTraits as readonly string[]).includes(runeKey(t)));}
/** A whole-event trait is safe only when all damage comes from the reviewed
 * melee source. Every plain printed damage part of the Strike (for example
 * "2d10+11 bludgeoning plus 1d6 spirit") is part of that one source, so the
 * Strike's magical, holy or unholy trait covers all of them. A
 * persistent part is a later packet of the same source: it neither changes the
 * hit's trait nor carries it into its own ticks. Precision and splash parts and
 * property runes keep their own sources. */
export function plainStrikeDamageContextSupported(w:WeaponAttack):boolean{
 const traits=w.traits.map(runeKey);
 return !(traits.includes('holy')&&traits.includes('unholy'))&&!w.propertyRunes.length&&
  (!w.damageComponents||w.damageComponents.length>0&&w.damageComponents.some(c=>!c.category)&&w.damageComponents.every(c=>!c.category||c.category==='persistent'));
}
export function meleeDamageContextSupported(w:WeaponAttack):boolean{return !w.isRanged&&plainStrikeDamageContextSupported(w);}
const materials=new Set(['adamantine','orichalcum','cold-iron','silver','dawnsilver','djezet','peachwood','siccatite','abysium','inubrix','noqual']);
/** Exact Monk progression edge 1fw9s, class-features:D2AE8RfMlZ3D1FuV.
 * Applies to unarmed attacks and monk weapons with acquired Monastic Weaponry.
 * This supplies a positive magical fact, not a rune or attack/damage bonus. */
export function mysticStrikeIsMagical(attacker:Partial<Pick<Combatant,'side'|'className'|'level'|'feats'>>,weapon:WeaponAttack):boolean{
 if(attacker.side!=='pc'||attacker.className?.trim().toLowerCase()!=='monk'||
    !Number.isSafeInteger(attacker.level)||(attacker.level??0)<3)return false;
 const traits=weapon.traits.map(runeKey);
 return traits.includes('unarmed')||traits.includes('monk')&&
  !!attacker.feats?.some(f=>runeKey(f.name)==='monastic-weaponry'&&f.level<= (attacker.level??0));
}
/** Explicit alchemical bomb damage is nonmagical, not merely an unknown
 * ranged source. Do not infer this from a bomb name, energy type or empty
 * imported rune list. This does not establish its material inventory. */
export function alchemicalBombDamageSource(attacker:Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'side'>>,weapon:WeaponAttack):DamageSourceContext|undefined{
 const traits=weapon.traits.map(runeKey);
 if(attacker.side!=='enemy'||!weapon.isRanged||weapon.reload!==0||!traits.includes('alchemical')||!traits.includes('bomb')||!traits.includes('splash')||
  traits.some(t=>['magical','arcane','divine','occult','primal','holy','unholy'].includes(t))||weapon.propertyRunes.length||
  (weapon.potency??0)!==0||(weapon.striking??0)!==0||attacker.conditions.some(c=>c.name==='Runic Weapon'&&c.weaponId===weapon.id))return;
 return {magical:false,ghostTouch:false};
}
/** Closed source facts belong to the actual weapon, not to an actor's other
 * inventory, display label, or the damage type. Ranged ammunition, mixed
 * damage riders and magical-light exposure require separate projections. */
function weaponDamageSource(attacker:Pick<Combatant,'conditions'>&Partial<Pick<Combatant,'id'|'traits'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'weapons'|'abilities'|'className'|'level'|'feats'|'rageDamageMode'|'playerSubclass'|'playerSpecials'|'exploitedVulnerability'|'exploitPending'|'stanceState'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'masterCombatantId'|'name'|'constructPrototype'|'constructAdvanced'|'constructStage'|'constructBreakthrough'|'constructRevolutionary'|'constructRevolution'|'sourceScopedEffects'|'weaponInnovation'|'heldWeaponHands'|'defeated'|'companionKind'|'isSummoned'|'versatileChoices'|'eidolonFeatureSourceId'>>,weapon:WeaponAttack,options:{mixed?:boolean;requireCompleteContext?:boolean;verifiedPublishedRangedContext?:boolean;magicalLight?:boolean;targetId?:string;targetTraits?:readonly string[]}={}):DamageSourceContext|undefined{
 const hasContext=hasMeleeDamageContextTrait(weapon.traits);
 if(hasContext&&!weapon.isRanged&&(options.mixed||!meleeDamageContextSupported(weapon))){
  if(options.requireCompleteContext)throw Error('Mixed or conflicting melee damage source traits require packet ownership');
  // Legacy callers have no complete packet authority; preserve their existing
  // unknown-context fallback rather than throwing after a board roll.
  if(options.mixed)return;
 }
 if(options.mixed)return;
 const grantedMaterials=attacker.weaponInnovation&&attacker.weapons&&attacker.feats&&attacker.id&&attacker.level!==undefined?innovationWeaponMaterialGrants(attacker as Combatant,weapon):[];
 if(constructStrikeIsMagical(attacker,weapon))return {magical:true,ghostTouch:false,materials:[]};
 const lentGhostTouch=affixedGhostTouch(attacker as Partial<Combatant>&Pick<Combatant,'conditions'>,weapon.id,options.targetId);
 if(weapon.isRanged){
  // The pinned ranged Strike itself carries sanctification, not an inferred
  // ammunition material or an actor-wide trait. Ordinary damage only.
  if(options.verifiedPublishedRangedContext&&plainStrikeDamageContextSupported(weapon)){
   const traits=weapon.traits.map(runeKey),sanctification=traits.includes('holy')?'holy' as const:traits.includes('unholy')?'unholy' as const:undefined;
   return {...(sanctification?{sanctification}:{}),...(traits.includes('magical')||options.magicalLight===true?{magical:true}:{})};
  }
  if(ownedNaturalMagicStrike(attacker,weapon))return {magical:true,ghostTouch:false,materials:[]};
  if(reviewedFoxfire(attacker,weapon))return {magical:true,ghostTouch:false,materials:[]};
  const magicalStrike=mysticStrikeIsMagical(attacker,weapon)||ammunitionIsMagical(attacker,weapon.id)||exploitMakesStrikeMagical(attacker,options.targetId)||attacker.side==='enemy'&&!!attacker.weapons&&publishedEnemyMagicalRangedStrike(attacker as Combatant,weapon);
  if(options.targetTraits?.includes('incorporeal')&&(ownsAncestryFeat(attacker,'duskwalker','Ghost Hunter')||ownsSpiritCoffin(attacker))){
   // Positive facts only: unknown ammunition materials and runes are not closed.
   const magical=magicalStrike||(weapon.potency??0)>0||(weapon.striking??0)>0||weapon.propertyRunes.length>0||attacker.conditions.some(c=>c.name==='Runic Weapon'&&c.weaponId===weapon.id);
   return {magical:true,...(magical?{ghostTouch:true}:{})};
  }
  const rangedGhostTouch=lentGhostTouch||weaponRuneGrants(weapon,'ghostTouch');
  const rangedMagicRune=weapon.propertyRunes.some(r=>!!lookupWeaponPropertyRune(r.name));
  const source=rangedGhostTouch?{magical:true,ghostTouch:true}:magicalStrike||rangedMagicRune?{magical:true}:alchemicalBombDamageSource(attacker,weapon);
  // Light Vulnerability changes this attack against the reviewed Shadow,
  // not the weapon or its ammunition. Preserve closed source facts and
  // do not invent ghost touch or material authority for an unknown shot.
  const lit=options.magicalLight===true?{...source,magical:true}:source;
  return grantedMaterials.length?{...lit,materials:[...new Set(grantedMaterials)]}:lit;
 }
 if(reviewedSedacthyTrident(attacker,weapon)||reviewedClockworkHalberd(attacker,weapon))return {magical:true,ghostTouch:false,materials:[]};
 if(isReviewedWispShock(attacker,weapon))return {magical:true,ghostTouch:false,materials:[]};
 const traitSet=weapon.traits.map(runeKey);
 const lent=attacker.side==='enemy'?empoweredStrikeTraits(attacker as Combatant):[];
 const sanctification=lent.includes('holy')?'holy' as const:infusedSanctification(attacker,weapon.id)??(meleeDamageContextSupported(weapon)?traitSet.includes('holy')||hallowedStrike(attacker,weapon)?'holy' as const:traitSet.includes('unholy')||demonicStrike(attacker,weapon)?'unholy' as const:undefined:undefined);
 const inventory=weapon.damageSourceInventory;
 const runes=weapon.propertyRunes.map(r=>runeKey(r.name));
 const hasMagicPropertyRune=weapon.propertyRunes.some(r=>!!lookupWeaponPropertyRune(r.name));
 const ghostTouch=lentGhostTouch||spiritTouch(attacker,weapon)||weaponRuneGrants(weapon,'ghostTouch')||spiritRageGhostTouch(attacker,weapon)||attacker.side==='enemy'&&!!attacker.weapons&&constantGhostTouch(attacker as Combatant)?true:inventory?.propertyRunesKnown===true?false:undefined;
 const runic=attacker.conditions.some(c=>c.name==='Runic Weapon'&&c.weaponId===weapon.id);
 // Arcane Cascade: melee Strikes gain the arcane trait, making them magical.
 const cascade=attacker.side==='pc'&&activeClassStance(attacker)==='Arcane Cascade';
 const magical=lent.includes('divine')||meleeDamageContextSupported(weapon)&&traitSet.includes('magical')||exploitMakesStrikeMagical(attacker,options.targetId)||ghostTouch===true||hasMagicPropertyRune||runic||cascade||options.magicalLight===true||mysticStrikeIsMagical(attacker,weapon)||
  (typeof weapon.potency==='number'&&weapon.potency>0)||(typeof weapon.striking==='number'&&weapon.striking>0)
  ?true:options.magicalLight===false&&inventory?.propertyRunesKnown===true&&weapon.potency===0&&weapon.striking===0&&runes.length===0?false:undefined;
 const closed=inventory?.materials;
 const validInventory=Array.isArray(closed)&&closed.every(m=>typeof m==='string'&&materials.has(m));
 const knownMaterials=validInventory?[...new Set([...closed,...grantedMaterials])]:grantedMaterials.length?[...new Set(grantedMaterials)]:undefined;
 // Only the actual melee weapon establishes metal construction. Material
 // equivalents granted for overcoming resistance do not change construction.
 const metal=weapon.weaponCategory!=='unarmed'&&!traitSet.includes('unarmed')&&
  (traitSet.includes('metal')||validInventory&&closed.some(m=>m!=='peachwood'));
 const metalSource=metal?{metalWeapon:true as const}:{};
 const hunter=options.targetTraits?.includes('incorporeal')&&(ownsAncestryFeat(attacker,'duskwalker','Ghost Hunter')||ownsSpiritCoffin(attacker));
 if(hunter)return {...metalSource,magical:true,...(sanctification?{sanctification}:{}),...(magical===true?{ghostTouch:true}:ghostTouch===undefined?{}:{ghostTouch}),...(knownMaterials===undefined?{}:{materials:knownMaterials})};
 if(magical===undefined&&ghostTouch===undefined&&knownMaterials===undefined&&!sanctification&&!metal)return;
 return {...metalSource,...(sanctification?{sanctification}:{}),...(magical===undefined?{}:{magical}),...(ghostTouch===undefined?{}:{ghostTouch}),...(knownMaterials===undefined?{}:{materials:knownMaterials})};
}
const SPECIAL_MATERIAL=/\b(?:adamantine|orichalcum|cold[ -]iron|silver|dawnsilver|djezet|peachwood|siccatite|abysium|inubrix|noqual|skymetal|precious metals?|different metals?)\b/i;
/** A stat block says so when a Strike is of a special material: in the Strike's
 * traits or name, or in what the creature is or can do. One that names none has
 * ordinary weapons; one that names one elsewhere leaves the Strike unknown. */
function publishedStrikeMaterials(attacker:Parameters<typeof weaponDamageSource>[0]&Partial<Pick<Combatant,'name'>>,weapon:WeaponAttack):readonly string[]|undefined{
 if(attacker.side!=='enemy'||!attacker.sourceEnemyId||!attacker.abilities||weapon.damageSourceInventory)return;
 const own=weapon.traits.map(runeKey).filter(t=>materials.has(t));
 const said=[weapon.name,attacker.name??'',...attacker.abilities.flatMap(a=>[a.name,a.description]),...attacker.conditions.map(c=>c.name)].some(t=>SPECIAL_MATERIAL.test(t));
 return said&&!own.length?undefined:own;
}
/** The weapon's own source facts plus what the attacker's feats make of its
 * Strikes. Feats only add facts; they never close an unknown inventory. */
export function strikeDamageSource(...args:Parameters<typeof weaponDamageSource>):DamageSourceContext|undefined{
 const [attacker,weapon,options]=args,known=weaponDamageSource(...args),made=known?.materials?undefined:publishedStrikeMaterials(attacker,weapon),base=made?{...known,materials:[...made]}:known;
 if(attacker.side!=='pc'||options?.mixed||!attacker.feats||!attacker.id)return base;
 const facts=ownedStrikeFacts({...attacker,id:attacker.id},weapon,options?.targetTraits);
 if(!facts.magical&&!facts.ghostTouch&&!facts.sanctification&&!facts.materials.length)return base;
 return {...base,...(facts.magical?{magical:true}:{}),...(facts.ghostTouch?{ghostTouch:true}:{}),
  ...(facts.sanctification&&!base?.sanctification?{sanctification:facts.sanctification}:{}),
  ...(facts.materials.length?{materials:[...new Set([...base?.materials??[],...facts.materials])]}:{})};
}

/** Monster Core Shadow: a melee attack made by a creature in magical
 * illumination is treated as magical against this exact reviewed creature.
 * This is a defender-scoped fact, not a general weapon trait. The existing
 * map represents held equipment at its bearer; unlocated objects, unknown
 * ambient provenance and complex/mixed damage stay conservative. */
export function shadowStrikeLight(
 attacker:Pick<Combatant,'x'|'y'>,
 target:Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'>,
 combatants:readonly Pick<Combatant,'id'|'x'|'y'>[],
 encounter:CombatEncounterData,tileMap:Map<string,GridTile>,
 lightSources:readonly MapLightSource[],darknessZones:readonly DarknessZone[]
):boolean|undefined{
 const root=target.monsterSaveRoot;
 if(target.side!=='enemy'||(root?.parentId!=='pathfinder-monster-core:VotlWUsFKdOrHWF6'&&root?.parentId!=='pathfinder-monster-core:clzHAfegb9Rn6DOe')||root.revision!==monsterDamageRevision||
    root.actorId!==target.id||!root.placementId||root.placementId!==target.sourceEnemyId)return;
 // The existing darkness-zone renderer suppresses all localized illumination.
 // Do not assert magical/nonmagical status when effects overlap.
 if(darknessZones.some(d=>!d.concealCells&&getPf2eDistanceFt(d.x,d.y,attacker.x,attacker.y)<=d.radiusFt))return;
 for(const light of lightSources){
  if(light.magical!==true)continue;
  const bearer=light.attachedToCombatantId?combatants.find(c=>c.id===light.attachedToCombatantId):undefined;
  if(light.attachedToCombatantId&&!bearer)continue;
  const origin=bearer??light;
  const dist=getPf2eDistanceFt(origin.x,origin.y,attacker.x,attacker.y);
  if(dist<=light.dimRadiusFt&&(!checkLineAndCover(origin.x,origin.y,attacker.x,attacker.y,tileMap,true).blocked||
     light.unoccludedBright&&dist<=light.brightRadiusFt))return true;
 }
 // Only a closed dark map with no localized sources establishes a definite
 // negative for a modeled held melee weapon. Never infer from labels/brightness.
 if(!lightSources.length&&!darknessZones.some(d=>!d.concealCells)&&encounter.ambientLight==='dark'&&
    (tileMap.get(tileKey(attacker.x,attacker.y))?.lightOverride??'dark')==='dark')return false;
}
