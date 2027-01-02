import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {cannotAct,getConditionValue,hasCondition} from '../combat/conditionState';
import {isNear,withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {weaponHeld} from '../../playerEquipmentRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {PACK_MOVEMENT,PACK_STRIKE,giftOpenFor} from './sustainedGifts';

/** Feats of the Beastmaster archetype that their owner's animal companion plays out. */
const DEDICATION='feats:wdmUH6hdat7jpEWt',BESTIAL_PROTECTION='feats:bHHBEVmrY61MIgsP',NATURES_PRECISION='feats:6B7ksTtpbfp114sA',TENACIOUS_ENDURANCE='feats:LT5rw7JfemZSXUKB';
export const ownsBeastmasterFeat=(c:Combatant|undefined,id:string):c is Combatant=>!!c&&ownsPublishedFeat(c,DEDICATION,['Archetype'])&&ownsPublishedFeat(c,id,['Archetype']);
const isAnimal=(c:Combatant)=>c.companionKind==='animal_companion'&&!c.isSummoned;
const ownerOf=(state:readonly Combatant[],c:Combatant)=>isAnimal(c)?state.find(o=>o.id===c.masterCombatantId):undefined;
export const activeAnimal=(state:readonly Combatant[],owner:Combatant)=>state.find(c=>isAnimal(c)&&c.masterCombatantId===owner.id&&!c.defeated);

/** Bestial Protection: whoever attacks the beastmaster beside a companion larger than itself becomes frightened 1. */
export function bestialProtection(state:readonly Combatant[],attackerId:string,targetId:string):boolean{
 const foe=state.find(c=>c.id===attackerId),owner=state.find(c=>c.id===targetId);
 if(!foe||foe.side===owner?.side||!ownsBeastmasterFeat(owner,BESTIAL_PROTECTION))return false;
 const beast=activeAnimal(state,owner);
 return !!beast&&!cannotAct(beast)&&isNear(beast,foe,5)&&creatureSizeRank(foe.size)<creatureSizeRank(beast.size)&&getConditionValue(foe,'Frightened')<1&&
  !explicitConditionImmunity(foe,{name:'Frightened',value:1})&&!explicitEffectTraitImmunities(foe,['emotion','fear','mental']).length;
}
/** Nature's Precision: 1d4 precision damage from a companion's agile or finesse attack on an off-guard creature. */
export const naturesPrecisionDice=(state:readonly Combatant[],attacker:Combatant,weapon:WeaponAttack,offGuard:boolean):number=>
 offGuard&&weapon.traits.some(t=>/^(agile|finesse)$/i.test(t.trim()))&&ownsBeastmasterFeat(ownerOf(state,attacker),NATURES_PRECISION)?1:0;
/** Tenacious Endurance: a companion that is not wounded stays up with 1 Hit Point. */
export const tenaciousEndurance=(state:readonly Combatant[],c:Combatant):boolean=>
 c.currentHp>0&&getConditionValue(c,'Wounded')<1&&!hasCondition(c,'Wounded')&&ownsBeastmasterFeat(ownerOf(state,c),TENACIOUS_ENDURANCE);

/** Pack Movement: once both have moved, the creatures that both can reach. */
export function packFoes(state:readonly Combatant[],actor:Combatant):Combatant[]{
 const owner=isAnimal(actor)?ownerOf(state,actor):actor,beast=owner&&activeAnimal(state,owner);
 if(!owner||!beast||[owner,beast].some(c=>giftOpenFor(c,PACK_MOVEMENT)))return [];
 const reaches=(c:Combatant,foe:Combatant)=>c.weapons.some(w=>!w.isRanged&&weaponHeld(c,w)&&withinCreatureReach(c,foe,meleeReachFt(c,w)));
 return state.filter(foe=>foe.side!==owner.side&&!foe.defeated&&reaches(owner,foe)&&reaches(beast,foe));
}
export const packStrikeIssue=(state:readonly Combatant[],actor:Combatant,targetId:string,weapon:WeaponAttack):string|undefined=>{
 const foes=giftOpenFor(actor,PACK_STRIKE)?packFoes(state,actor):[];
 return foes.length&&(weapon.isRanged||!foes.some(f=>f.id===targetId))?'Pack Movement: make a melee Strike against '+foes.map(f=>f.name).join(' or ')+', or let it pass':undefined;
};
