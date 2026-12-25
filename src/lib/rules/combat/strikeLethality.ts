import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import {timedConsumableStoneFist} from '../integration/timedConsumableEffects';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {hallowedStrike} from '../integration/eidolonFeatures';
import {weaponRuneGrants} from '../integration/propertyRuneCatalog';

/** Player Core: a weapon with the nonlethal trait deals nonlethal damage.
 * Attacking nonlethally with a lethal weapon, or lethally with a nonlethal
 * one, takes a -2 circumstance penalty. Ported from stale PR #205. */
export function nativeNonlethal(weapon:Pick<WeaponAttack,'traits'>):boolean{
  return weapon.traits.some(t=>t.trim().toLowerCase()==='nonlethal');
}
export function strikeLethality(weapon:Pick<WeaponAttack,'traits'>&Partial<Pick<WeaponAttack,'id'|'isRanged'|'name'|'weaponCategory'|'group'|'damageType'|'requiresStance'|'propertyRunes'>>,requested?:boolean,actor?:Pick<Combatant,'side'|'level'|'feats'>&Partial<Combatant>):{nonlethal:boolean;penalty:number}{
  if(weapon.propertyRunes?.length&&weaponRuneGrants({propertyRunes:weapon.propertyRunes},'merciful'))return {nonlethal:true,penalty:0};
  const natural=nativeNonlethal(weapon)&&!timedConsumableStoneFist(actor?.conditions??[],weapon),nonlethal=requested??natural;
  // Stage Fighting waives the penalty only for choosing nonlethal.
  const stageFighting=nonlethal&&!natural&&actor&&(ownedArchetypeGrant(actor,'stageFighting')||ownedArchetypeGrant(actor,'nonlethalTakedown')||ownedArchetypeGrant(actor,'toolsOfTheTrade')||
    ownsReviewedClassFeat(actor,{source:'feats:yPWNbTqOIKdkwaVq',name:'Takedown Expert',className:'investigator',level:1},true));
  const lethalUnarmed=natural&&!nonlethal&&weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed')&&actor&&
    (ownedArchetypeGrant(actor,'wrestler')||ownedArchetypeGrant(actor,'martialArtist')||ownedArchetypeGrant(actor,'spiritWarrior')||ownedArchetypeGrant(actor,'monk'));
  return {nonlethal,penalty:nonlethal===natural||stageFighting||lethalUnarmed||nonlethal&&hallowedStrike(actor,weapon)?0:-2};
}

