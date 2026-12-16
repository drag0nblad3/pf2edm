import type {DamagePacket,PersistentDamageComponent,ConditionInstance} from '../../../types/pf2e';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {BoneArmorPlan} from './ruggedTravel';

export interface CombatDamageInput {
 targetId:string;
 rawDamage:number;
 damageType:string;
 isCrit?:boolean;
 extra?:{
  /** Trusted recipient-specific aquatic context from encounter geometry. */
  aquaticResistance?:boolean;
  /** Authoritative elapsed time supplied by the owning damage transaction. */
  nowSeconds?:number;
  /** Damage from a spell (Arcane Cascade and similar resistances). */spell?:boolean;
  /** Trusted native bomb planner: this entire packet is alchemical splash, not a combined direct hit. */
  alchemicalSplash?:true;
  precision?:number;
  attackerId?:string;
  physicalAttack?:boolean;
  strike?:boolean;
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
  orcFerocity?:boolean;
  damageSource?:DamageSourceContext;
  boneArmor?:BoneArmorPlan;
  reactionResistance?:number;
  reactionDamageIncrease?:number;
  phaseFamiliarResistance?:number;
  lifelinkOwnerId?:string;
  sacrifice?:{casterId:string;amount:number};
 };
}
