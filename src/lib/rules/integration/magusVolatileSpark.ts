import type {Combatant,WeaponAttack} from '../../../types/pf2e';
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
