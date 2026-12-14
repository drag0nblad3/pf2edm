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
function withinFirstSpellstrikeIncrement(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):boolean{
 const increment=strikeRangeIncrement(actor,w);
 const range=tiles?aquaticRangeIncrement(actor,target,increment,tiles):increment;
 return typeof range==='number'&&Number.isFinite(range)&&range>0&&creatureDistanceFt(actor,target)<=range;
}
export function volatileSparkSpellstrike(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):boolean{
 return volatileSparkLoadedFirearm(actor,w)&&withinFirstSpellstrikeIncrement(actor,target,w,tiles);
}
export const STARLIT_SPAN='class-features:Pew7duAozEeAemif';
export function ownsStarlitSpan(actor:Combatant):boolean{
 return actor.side==='pc'&&actor.className==='Magus'&&!actor.masterCombatantId&&actor.playerSubclass==='Starlit Span'&&Number.isSafeInteger(actor.level)&&actor.level>=1&&actor.level<=20&&!isDniFeat('Starlit Span',STARLIT_SPAN);
}
export function starlitSpanSpellstrike(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):boolean{
 if(!ownsStarlitSpan(actor)||!w.isRanged||actor.weapons.filter(x=>x.id===w.id).length!==1||!weaponReady(actor,w)||w.reload>0&&w.loaded!==true)return false;
 const traits=normalizeTraits(w.traits,'weapon');
 if(traits.conflicts.length)return false;
 const unarmed=traits.inputs.some(t=>t.id==='unarmed'&&t.status==='recognized');
 if(!unarmed&&(!w.equipmentSourceId||lookupEquipment(w.equipmentSourceId)?.type!=='weapon'||actor.heldWeaponHands?.[w.id]===undefined))return false;
 return withinFirstSpellstrikeIncrement(actor,target,w,tiles);
}
export function rangedSpellstrikeEligible(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):boolean{
 return volatileSparkSpellstrike(actor,target,w,tiles)||starlitSpanSpellstrike(actor,target,w,tiles);
}
/** This changes only the spell resistance selector; spell immunity and weakness remain original. */
export function volatileSparkSpellDefense(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):ComponentDefenseAlternative|undefined{
 if(!volatileSparkSpellstrike(actor,target,w,tiles))return;
 return volatileSparkFirearmDefense(actor,w);
}
/** Ordinary concussive firearm component, without Spellstrike's range restriction. */
export function volatileSparkFirearmDefense(actor:Combatant,w:WeaponAttack):ComponentDefenseAlternative|undefined{
 if(!volatileSparkLoadedFirearm(actor,w))return;
 return concussiveWeaponDefense(w);
}
export function starlitSpanWeaponDefense(actor:Combatant,target:Combatant,w:WeaponAttack,tiles?:Map<string,GridTile>):ComponentDefenseAlternative|undefined{
 return starlitSpanSpellstrike(actor,target,w,tiles)?concussiveWeaponDefense(w):undefined;
}
export function concussiveWeaponDefense(w:WeaponAttack):ComponentDefenseAlternative|undefined{
 if(!w.equipmentSourceId||!['piercing','bludgeoning'].includes(w.damageType))return;
 const source=lookupEquipment(w.equipmentSourceId);
 const concussive=(traits:readonly string[])=>{const set=normalizeTraits(traits,'weapon');return !set.conflicts.length&&set.inputs.some(t=>t.id==='concussive'&&t.status==='recognized');};
 if(!source||!concussive(source.t)||!concussive(w.traits))return;
 return {types:['piercing','bludgeoning']};
}
