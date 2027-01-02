import type {DamageSacrifice} from './protectorsSacrifice';
import type {DamagePacket,PersistentDamageComponent,ConditionInstance,GridTile} from '../../../types/pf2e';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {BoneArmorPlan} from './ruggedTravel';

/** Resistance a reaction gives against the damage that set it off. */
export interface ReactionResistance {
 readonly type:string;readonly value:number;
 /** It does nothing against persistent damage the effect leaves behind. */
 readonly initialOnly?:true;
}
export interface CombatDamageInput {
 targetId:string;
 rawDamage:number;
 damageType:string;
 isCrit?:boolean;
 extra?:{
  /** Trusted recipient-specific aquatic context from encounter geometry. */
  aquaticResistance?:boolean;
  /** Trusted battlefield geometry, supplied by the owning transaction, not a receipt field. */
  auraTileMap?:Map<string,GridTile>;
  /** Authoritative elapsed time supplied by the owning damage transaction. */
  nowSeconds?:number;
  /** Damage from a spell (Arcane Cascade and similar resistances). */spell?:boolean;
  /** Authoritative published spell compendium ID (e.g., Harm or Heal) when damage comes from that spell. */spellSourceId?:string;
  /** Trusted native bomb planner: this entire packet is alchemical splash, not a combined direct hit. */
  alchemicalSplash?:true;
  precision?:number;
  attackerId?:string;
  physicalAttack?:boolean;
  strike?:boolean;
  strikeWeaponId?:string;
  packets?:DamagePacket[];
  persistent?:PersistentDamageComponent[];
  persistentOrigin?:{sourceId:string;applicationId:string};
  /** One effect occurrence (not per recipient). A summoner and eidolon damaged by it take the greater amount once. */
  sharedPoolEffect?:string;
  persistentRecovery?:readonly ConditionInstance[];
  falling?:boolean;
  magical?:boolean;
  blockHardness?:number;
  magicShieldHardness?:number;
  criticalAttack?:boolean;
  nonlethal?:boolean;
  orcFerocity?:true|string;
  damageSource?:DamageSourceContext;
  boneArmor?:BoneArmorPlan;
  reactionResistance?:number;
  reactionResistances?:readonly ReactionResistance[];
  reactionDamageIncrease?:number;
  phaseFamiliarResistance?:number;
  lifelinkOwnerId?:string;
  sacrifice?:DamageSacrifice;
 };
}
