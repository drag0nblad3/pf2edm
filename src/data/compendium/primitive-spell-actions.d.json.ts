// Program metadata is typed here. The native primitive validators narrow each input.
interface Step {
  input: Record<string, unknown>;
  primitive: string;
  recipientGroup?: string;
  result?: string;
  using?: string;
}

/** What a spell does when it is cast with one count of actions. */
export type ActionCast = Pick<Program, 'cost' | 'rangeFt' | 'target' | 'targetText' | 'traits' | 'profiles'> & Partial<Pick<Program, 'sharedTargets' | 'area' | 'areaTerrain' | 'areaAutomatic' | 'areaConditionOnly' | 'areaDrawsIn' | 'areaGroundedOnly' | 'areaSparesNonliving' | 'areaSparesTrait' | 'areaHeightening' | 'areaRecipients' | 'targetHeightening' | 'targetRanks' | 'exactTargets'>>;

export interface Program {
  /** The caster chooses how many actions to spend; the row itself shows the first count. */
  actionCasts?: ActionCast[];
  actionTargets?: boolean;
  allDegreeImmunity?: boolean;
  allocation?: { baseCount: number; formula: string; increment: number; interval: number; type: string; };
  area?: { type: string; value: number; /** A cylinder: how tall it stands. */ heightFt?: number; };
  areaBreathingOnly?: boolean;
  /** Its text names a special material, so what its damage is made of is not settled here. */
  namesMaterial?: boolean;
  /** Whoever is in the area takes the damage in full, without a save. */
  areaAutomatic?: boolean;
  areaConditionOnly?: boolean;
  /** Some result moves creatures toward the center, the nearer first. */
  areaDrawsIn?: boolean;
  areaGroundedOnly?: boolean;
  areaSparesNonliving?: boolean;
  /** Creatures with this trait are left out. */
  areaSparesTrait?: string;
  areaHeightening?: { rank: number; value: number; } | { every: number; by: number; };
  areaLivingOnly?: boolean;
  areaRecipients?: string;
  /** The area is the aimed square alone, for something that stands in it. */
  areaSquare?: boolean;
  areaTerrain?: boolean;
  areaTerrainDamage?: boolean;
  areaTraitPersistent?: boolean;
  areaUndeadOnly?: boolean;
  areaWorseSaveTraits?: { all?: Array<string>; any?: Array<string>; };
  baseRank: number;
  cantrip: boolean;
  castChoice?: { alternatives: Array<{ key: string; sourceLabel: string; }>; /** The game knows which it is: the second when the fact holds. */ decidedBy?: 'dealt-damage' | 'target-casts-divine'; flag?: string; prompt?: string; rankSource?: string; };
  castTraits?: Array<string>;
  conditionalDice?: boolean;
  contiguousSquares?: number;
  cost: number;
  delayedAreaSaves?: boolean;
  directCondition?: boolean;
  directionChoice?: string;
  /** Exactly this many different targets, no fewer. */
  exactTargets?: number;
  focus: boolean;
  legacy?: boolean;
  lightCounteraction?: string;
  /** A benefit that ties its recipient to one other creature. */
  linkedCondition?: boolean;
  /** Words or one held object for another willing creature. */
  delivery?: boolean;
  /** From this rank the spell reaches farther. */
  farther?: {rank:number;rangeFt:number};
  linkedRecipient?: string;
  livingRecipientOnly?: boolean;
  manualAreaSaves?: boolean;
  manualConditionRemoval?: boolean;
  manualFollowups?: Array<string>;
  multiArea?: { keys: Array<string>; minimum: number; overlap: string; };
  multiAreaRankCounts?: Record<string, number>;
  name: string;
  /** It bends around walls: an open path as long as its range reaches the target. */
  bendsAroundWalls?: boolean;
  /** The cast picks what the target is ordered to do. */
  orderChoice?: 'command';
  /** What a conscious mind says about this psi form of the cantrip. */
  psiText?: string;
  publication: string;
  rangeFt: number;
  rangeText?: string;
  saveModifiers?: Array<{ type: 'status' | 'circumstance' | 'item'; value: number; whenAny: Array<string>; }>;
  secondaryRecipient?: string;
  selfHealing?: boolean;
  sharedTargets?: number;
  skillDiversion?: boolean;
  sourceFingerprint: string;
  /** Each Sustain repeats the attack, for up to this many rounds. */
  sustainRepeat?: { rounds: number; holdsTarget?: boolean; /** Only the first Sustain of a turn repeats it. */ onceATurn?: boolean; /** Repeated without Sustain, by one action on each later turn, this many times and with these traits. */ casts?: { count: number; traits: Array<string>; }; };
  sourceId: string;
  spellEffectCounteract?: boolean;
  sustainedArea?: boolean;
  target: string;
  targetHeightening?: { max: number; rank: number; };
  targetRanks?: Record<string, number>;
  targetText: string;
  traditions: Array<string>;
  traits: Array<string>;
  variantRanges?: Record<string, number>;
  vitality?: { energy: string; rangedBonus?: number; touch?: boolean; };
  /** The attack deals the damage type of a weapon its caster has. */
  weaponEcho?: boolean;
  weaponChoice?: string;
  weaponStrike?: string;
  profiles: Record<string, Step[] | { alternatives: Record<string, Step[]> }>;
  areaProfiles?: Record<string, Step[]>;
  rangedProfiles?: Record<string, Step[]>;
}
declare const data: {schemaVersion: number; archiveRevision: string; records: Program[]};
export default data;
