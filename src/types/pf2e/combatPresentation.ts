import type {DegreeOfSuccess} from './core';
import type {DamageComponent,DamagePacket} from './equipment';
import type {ConditionInstance} from './combat';

export interface CombatLogEntry {
  id: string;
  round: number;
  actorName: string;
  /** Known participants, so the board can point at them. */
  actorId?: string;
  targetIds?: readonly string[];
  /** What `degree` measures: the actor's attack, or the target's saving throw. */
  check?: 'attack' | 'save';
  /** Saving throw results by creature, when the action reports them itself. */
  saves?: Readonly<Record<string, DegreeOfSuccess>>;
  side: 'pc' | 'enemy' | 'ally' | 'system';
  action: string;
  detail: string;
  degree?: DegreeOfSuccess;
  rollSummary?: string;
  isSecret?: boolean;
  /** Behind-the-screen detail (raw roll, DC, true outcome). Shown only in DM Mode. */
  gmDetail?: string;
  /** Enemy shared-language tactical bark metadata. */
  isBark?: boolean;
  barkLanguage?: string;
  barkTone?: string;
  barkUnderstood?: boolean;
}

export interface FloatingText {
  id: string;
  x: number;
  y: number;
  text: string;
  tone: 'hit' | 'crit' | 'miss' | 'heal' | 'condition' | 'info';
}

export interface DefensiveReactionChoice {
  type:'shield_block'|'magic_shield_block'|'champions_reaction'|'phase_familiar';
  reactorId:string;
  label:string;
}

export interface PendingReaction {
  choices?:DefensiveReactionChoice[];
  /** Resume a paused attack before any d20 roll or action expenditure. */
  onDecision?:(accept:boolean)=>void;
  /** A subordinate free choice, not another reaction payment. */
  freeFollowup?:boolean;
  type: 'reactive_strike' | 'shield_block' | 'magic_shield_block' | 'nimble_dodge' | 'champions_reaction' | 'counter_performance' | 'phase_familiar' | 'ring_bell' | 'counterspell' | 'spell_defense_recharge';
  reactorId: string;
  triggerActorId: string;
  allyProtectedId?: string;
  triggerActionLabel: string;
  incomingDamage?: number;
  damagePackets?: DamagePacket[];
  persistentOnHit?: DamageComponent[];
  /** Exact persistent damage applications awaiting post-damage recovery. */
  persistentRecovery?: readonly ConditionInstance[];
  /** Landing consequences belong to the settled damage, not preview. */
  fallingDamage?: boolean;
  damageType?: string;
  attackTotal?: number;
  targetAC?: number;
  isCrit?: boolean;
  diceCount?: number;
  degree?: DegreeOfSuccess;
  attackSummary?: string;
  /** Precision part of incomingDamage (ignored by precision-immune targets). */
  precisionDamage?: number;
  magicalDamage?: boolean;
  /** Original damage source context, retained through a defensive prompt. */
  phaseFamiliarDamage?: boolean;
  originalDamageContext?:{spell?:boolean;physicalAttack?:boolean;strike?:boolean;damageSource?:import('../../lib/rules/imports/monsterDamageDefenses').DamageSourceContext};
  nonlethalDamage?: boolean;
  /** Explicitly confirmed critical attack, not critical save failure. */
  criticalAttack?: boolean;
}

export interface PendingHeroReroll {
  luckOptions?: {name:string;onUse:()=>void}[];
  heroAvailable?: boolean;
  /** An ally's amped Guidance is offered: it adds a bonus instead of rerolling. A secret check keeps its numbers. */
  guidance?: 'open' | 'secret';
  pcId: string;
  pcName: string;
  label: string;
  previousTotal: number;
  previousNat: number;
  dc: number;
  onReroll: () => void;
  /** Called when the player keeps the first roll (deferred checks resolve only after this choice). */
  onKeep?: () => void;
}
