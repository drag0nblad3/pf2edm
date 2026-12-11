import { normalizeTraits, hasTrait } from './traitRegistry.ts';
import type { TraitParameter, TraitSet } from './traitRegistry.ts';

export interface WeaponTraitFacts {
  /** Actual attack mode, not the weapon's default category. */
  mode: 'melee'|'ranged'|'thrown';
  /** Stable identity of this weapon or unarmed attack. */
  weaponId: string;
  weaponTypeId: string;
  actorId: string;
  targetId: string;
  turnId: string;
  onOwnTurn: boolean;
  grip: 'one-hand'|'two-hand'|'unarmed';
  baseDamageType: string;
  baseDie: number;
  /** Supplied range increment/reach from the statblock or selected item mode. */
  rangeIncrementFeet?: number;
  fixedRangeFeet?: number;
  reachFeet?: number;
}
export interface WeaponAttackHistory {
  actorId:string;
  turnId:string;
  weaponId:string;
  weaponTypeId:string;
  targetId:string;
  outcome:'criticalSuccess'|'success'|'failure'|'criticalFailure';
}
type DiceParameter=Extract<TraitParameter,{kind:'dice'}>;
function parameter<K extends TraitParameter['kind']>(set:TraitSet,id:string,kind:K):Extract<TraitParameter,{kind:K}>|undefined {
  const value=set.active.find(t=>t.id===id)?.parameter;
  return value?.kind===kind ? value as Extract<TraitParameter,{kind:K}> : undefined;
}
/**
 * Pure semantic projection, no numerical bonuses or dice rolled here.
 * C consumes the attributes, die sizes, flags, and history facts; A owns
 * targeting and exceptions, D reload/ammunition, E activity sequencing.
 * Pass actual attacks in chronological order, excluding not-yet-resolved attacks.
 */
export function weaponTraitProfile(raw:readonly string[],facts:WeaponTraitFacts,history:readonly WeaponAttackHistory[]){
  const set=normalizeTraits(raw,'weapon');
  const has=(id:string)=>hasTrait(set,id);
  const diagnostics=set.inputs.filter(t=>t.status!=='recognized').map(t=>t.raw+':'+t.status);
  diagnostics.push(...set.conflicts.map(id=>id+':conflict'));
  const die=(id:string)=>parameter(set,id,'dice');
  const feet=(id:string)=>parameter(set,id,'feet')?.value;
  const count=(id:string)=>parameter(set,id,'count')?.value;
  const current=facts.onOwnTurn?history.filter(h=>h.actorId===facts.actorId&&h.turnId===facts.turnId):[];
  const same=current.filter(h=>h.weaponId===facts.weaponId);
  const last=same.at(-1);
  const melee=facts.mode==='melee';
  const attackAttributes:('str'|'dex')[]=melee ? (has('finesse')?['str','dex']:['str']) : has('brutal')?['str']:['dex'];
  const damageAttribute=melee||facts.mode==='thrown'?'strength':has('propulsive')?'propulsive-strength':'none';
  const normalDie=facts.grip==='two-hand' ? die('two-hand')?.sides??facts.baseDie : facts.baseDie;
  const deadly:DiceParameter|undefined=die('deadly');
  const fatal=die('fatal')?.sides;
  const fatalAim=facts.grip==='two-hand'?die('fatal-aim')?.sides:undefined;
  if(fatal!==undefined&&fatalAim!==undefined&&fatal!==fatalAim) diagnostics.push('fatal:conflicting-grip-dice');
  const fatalDie=fatal!==undefined&&fatalAim!==undefined&&fatal!==fatalAim?undefined:fatal??fatalAim;
  const alternateTypes=set.active.flatMap(t=>t.id==='versatile'&&t.parameter?.kind==='damage-type'?[t.parameter.value]:[]);
  const damageTypes=[...new Set([facts.baseDamageType,...alternateTypes])];
  const reach=melee?(feet('reach')??facts.reachFeet):undefined;
  // A bare reach trait needs authoritative item/creature reach. Do not assume
  // a universal 10 ft for creatures of different size.
  if(melee&&has('reach')&&reach===undefined) diagnostics.push('reach:missing-authoritative-distance');
  const thrown=facts.mode==='thrown';
  if(thrown&&!has('thrown')) diagnostics.push('thrown:missing-trait-or-authored-exception');
  const range=melee?undefined:(thrown?feet('thrown'):undefined)??feet('range-increment')??facts.rangeIncrementFeet;
  const fixedRange=melee?undefined:feet('range')??facts.fixedRangeFeet;
  if(!melee&&range===undefined&&fixedRange===undefined) diagnostics.push('range:missing-authoritative-distance');
  if(!melee&&range!==undefined&&fixedRange!==undefined) diagnostics.push('range:ambiguous-fixed-and-increment');
  return {
    diagnostics, usable:diagnostics.length===0, attackAttributes, damageAttribute,
    agile:has('agile'), normalDie, deadly, fatalDie, damageTypes, reach, range, fixedRange,
    reloadActions:count('reload'), volleyFeet:feet('volley'), scatterFeet:feet('scatter'),
    nonlethal:has('nonlethal'),
    history:{
      sameWeaponAttempts:same.length,
      sweep:has('sweep')&&same.some(h=>h.targetId!==facts.targetId),
      forceful:has('forceful')&&same.length>0,
      backswing:has('backswing')&&last!==undefined&&['failure','criticalFailure'].includes(last.outcome),
      twin:has('twin')&&current.some(h=>h.weaponId!==facts.weaponId&&h.weaponTypeId===facts.weaponTypeId),
    },
    /** Maneuvers are permissions, not automatically attacks or free actions. */
    maneuverTraits:['trip','grapple','shove','disarm','ranged-trip'].filter(has),
  };
}

/** An ordinary Strike may choose a published Versatile damage type before
 * rolling. Complex damage components need their own packet-level choice. */
export function versatileStrikeDamageType(w:{traits:readonly string[];damageType:string;damageComponents?:readonly unknown[];propertyRunes:readonly unknown[];attackEffects?:readonly unknown[]},requested:unknown):string|undefined{
 if(typeof requested!=='string'||!['bludgeoning','piercing','slashing'].includes(requested)||!['bludgeoning','piercing','slashing'].includes(w.damageType))return;
 if(requested===w.damageType)return requested;
 if(w.damageComponents?.length||w.propertyRunes.length||w.attackEffects?.length)return;
 const set=normalizeTraits(w.traits,'weapon');
 if(set.conflicts.length||set.inputs.some(t=>t.id==='versatile'&&t.status!=='recognized')||set.inputs.some(t=>t.id==='concussive'))return;
 return set.active.some(t=>t.id==='versatile'&&t.parameter?.kind==='damage-type'&&t.parameter.value===requested)?requested:undefined;
}
