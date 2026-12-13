import {creatureDistanceFt} from '../combat/gridGeometry';
import {aquaticRangeIncrement} from '../combat/waterMovement';
import {normalizeTraits} from '../traits/traitRegistry';
import {strikeRangeIncrement} from '../../playerRules';
import {weaponReady} from '../../playerEquipmentRules';
import type {ComponentDefenseAlternative} from '../resolution/damage';
import type {Combatant,WeaponAttack,GridTile} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {lookupEquipment} from '../../equipmentCompendium';

export const VOLATILE_SPARK='class-features:aRDNtB0mh6MMRSKf';
export const RELOADING_CASCADE='class:volatile-spark-reloading-cascade';
export const reloadingCascadeSource={id:RELOADING_CASCADE,kind:'class' as const,name:'Reloading Cascade'};
export function ownsVolatileSpark(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.className==='Magus'&&!actor.masterCombatantId&&
 actor.playerSubclass==='Volatile Spark'&&Number.isSafeInteger(actor.level)&&actor.level>=1&&actor.level<=20&&
 !isDniFeat('Volatile Spark',VOLATILE_SPARK);
}
/** The actual firearm, not a crossbow or a similarly named attack. */
export function volatileSparkFirearm(actor:Combatant,w:WeaponAttack):boolean{
 if(!ownsVolatileSpark(actor)||!w.isRanged||w.group!=='firearm'||!w.equipmentSourceId||
 actor.weapons.filter(x=>x.id===w.id&&x.equipmentSourceId===w.equipmentSourceId).length!==1||
 !actor.heldWeaponHands?.[w.id])return false;
 const source=lookupEquipment(w.equipmentSourceId);
 return source?.type==='weapon'&&source.group==='firearm';
}
export function volatileSparkLoadedFirearm(actor:Combatant,w:WeaponAttack):boolean{
 return volatileSparkFirearm(actor,w)&&weaponReady(actor,w)&&w.loaded===true;
}
export function volatileSparkSpellstrike(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):boolean{
 if(!volatileSparkLoadedFirearm(actor,w))return false;
 const increment=strikeRangeIncrement(actor,w);
 const range=tiles?aquaticRangeIncrement(actor,target,increment,tiles):increment;
 return typeof range==='number'&&Number.isFinite(range)&&range>0&&creatureDistanceFt(actor,target)<=range;
}
/** This changes only the spell resistance selector; spell immunity and weakness remain original. */
export function volatileSparkSpellDefense(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):ComponentDefenseAlternative|undefined{
 if(!volatileSparkSpellstrike(actor,target,w,tiles))return;
 return volatileSparkFirearmDefense(actor,w);
}
/** Ordinary concussive firearm component, without Spellstrike's range restriction. */
export function volatileSparkFirearmDefense(actor:Combatant,w:WeaponAttack):ComponentDefenseAlternative|undefined{
 if(!volatileSparkLoadedFirearm(actor,w)||!['piercing','bludgeoning'].includes(w.damageType))return;
 const source=lookupEquipment(w.equipmentSourceId!);
 const concussive=(traits:readonly string[])=>{const set=normalizeTraits(traits,'weapon');return !set.conflicts.length&&set.inputs.some(t=>t.id==='concussive'&&t.status==='recognized');};
 if(!source||!concussive(source.t)||!concussive(w.traits))return;
 return {types:['piercing','bludgeoning']};
}
