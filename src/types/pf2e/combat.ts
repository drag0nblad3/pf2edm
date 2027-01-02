import type { SkillKey, SaveKey, DegreeOfSuccess, VisionType, LightLevel, RangerTerrain } from './core';
import type { DamageComponent, DamagePacket, WeaponAttack } from './equipment';
import type { SpellEntry, SpellSaveOutcomes } from './spells';
import type { Combatant } from './combatant';
export type { Combatant } from './combatant';

// ---------- Tactical Combat & 24x30 Flip-Mat Types ----------

export type ConditionName =
  | 'Relic Gift'
  | 'Renewable Shield'
  | 'Action Obligation'
  | 'Anchor'
  | 'Spell Survivor'
  | 'Cooldown: Demonblood Frenzy'
  | 'Cooldown: Shame the Sin'
  | 'Immune: Alarming Disappearance'
  | 'Briny Beverage'
  | 'Eclectic Obsession'
  | 'Tail Toxin'
  /** Extra persistent damage waiting on one weapon for its next hit. */
  | 'Weapon Venom'
  | 'Gamtu Hat'
  /** One weapon or unarmed attack changed for a while; `weaponChange` says how. */
  | 'Altered Weapon'
  | 'Intuitive Illusions Sustained'
  | 'Broken Construct Armor'
  | 'Lodged Projectile'
  /** A weapon that an ooze holds fast (stuckWeapon.ts). */
  | 'Stuck Weapon'
  /** A cloud of dust that flies and cannot Strike (dustForm.ts). */
  | 'Dust Form'
  | 'Impaled'
  | 'Escape-bound Speed Penalty'
  /** Shadow over the eyes: a penalty to Perception for as long as another condition lasts. */
  | 'Dimmed Sight'
  /** Water in the lungs of a creature that breathes air. */
  | 'Drowning'
  /** Something small feeding on its host: escape-bound. */
  | 'Attached Larva'
  | 'Compelled Wait'
  | 'Compelled Approach'
  | 'Compelled Flight'
  | 'Compelled Release'
  | 'Compelled Prone'
  | 'Preventative Treatment'
  | 'Resuscitate Immunity'
  | 'Affliction'
  /** Granted by a stage of an affliction. */
  | 'Speed Penalty'
  | 'No Reactions'
  | 'No Divine Spells'
  /** Attack rolls and skill checks are rolled twice for the worse result: the next one at 1, every one at 2. */
  | 'Ill Omen'
  | 'Recovery Penalty'
  | 'Disease Inoculation'
  | 'Distracting Feint'
  | 'Intercepting Attack'
  | 'Taunted'
  | 'Off-Guard'
  | 'Frightened'
  | 'Prone'
  | 'Grabbed'
  | 'Restrained'
  | 'Sickened'
  | 'Slowed'
  | 'Quickened'
  | 'Stunned'
  | 'Clumsy'
  | 'Enfeebled'
  | 'Dazzled'
  | 'Invisible'
  | 'Revealing Light'
  | 'Champion Revealing Light'
  | 'Concealed'
  | 'Hidden'
  | 'Blessed'
  | 'Courageous'
  | 'Song of Strength'
  | 'Uplifting Overture'
  | 'Hymn of Healing'
  | 'Reactive Attack Penalty'
  | 'Persistent Damage Weakness'
  | 'Misfortune Cancellation'
  | 'Misfortune Cancellation Active'
  | 'Misfortune Cancellation Immunity'
  | 'Sure Strike'
  | 'Panache'
  | 'Raging'
  | 'Moment of Clarity'
  | 'Flying'
  | 'Hunted Prey'
  | 'Exploited Vulnerability'
  | 'Item Provocation'
  | 'Dying'
  /** Terminal lifecycle marker, not a removable PF2e condition. */
  | 'Dead'
  | 'Wounded'
  | 'Persistent Damage'
  | 'Shielded Recovery'
  | 'Shield Raised'
  | 'Spirit Trance' | 'Spirit Trance Recovery' | 'Invoke Offense'
  | 'Deft Cooperation'
  | 'Tunnel Wall'
  | 'Tenacious Stance Recovery'
  | 'Repel Ambient Magic'
  | 'Dueling Parry'
  | 'Twin Parry'
  | 'Raise Symbol'
  | 'Sympathetic Strike'
  | 'Bespelled Strikes'
  | 'Sanctify Armament'
  | 'Divine Infusion'
  | 'Infused Weapon'
  | 'Restorative Strike'
  | 'Extravagant Parry'
  | 'Antagonized'
  | 'Meddling Futures'
  | 'Mutagenist Temporary HP'
  | 'Person of Interest'
  | 'Movement Speed Bonus'
  | 'One for All'
  | 'Cursebound'
  | 'Whispers of Weakness'
  | 'Whispers of Weakness Immunity'
  | 'Foretell Harm'
  | 'Foretell Harm Immunity'
  | 'Taking Cover'
  | 'Immobilized'
  | 'Boosted'
  | 'Staggering Fire'
  | 'Strangled'
  | 'Disarmed'
  | 'Aided'
  | 'Assisting Shot'
  | 'Banner Twirl' | 'Channeled Protection'
  | 'Guiding Shot'
  | 'Cover Fire'
  | 'Crossbow Crack Shot'
  | 'Fake Out'
  | 'Set-Up Strike'
  | 'Shoulder Check'
  | 'Locked Down'
  | 'Jinxed Attack'
  | "Slayer's Strike"
  | 'Distracting Pratfall'
  | 'Unsteadying Strike'
  | 'Devoted Guardian'
  | 'Anointed'
  | 'Unimpeded'
  /** Difficult terrain costs nothing extra, and `value` feet are added to the land Speed as a status bonus. */
  | 'Quick Footed'
  | 'Turn Start Trigger'
  | 'Sustained Gift'
  | 'Blinded'
  | 'Confused'
  | 'Controlled'
  | 'Deafened'
  | 'Doomed'
  | 'Drained'
  | 'Embedded Tooth'
  | 'Fascinated'
  | 'Fatigued'
  | 'Fleeing'
  | 'Paralyzed'
  | 'Petrified'
  | 'Stupefied'
  | 'Charmed'
  | 'Unconscious'
  | 'Undetected'
  | 'Unnoticed'
  | 'Encumbered'
  | 'Climbing'
  | 'Soothe'
  | 'Loathsome Bite'
  | 'Frostbite Weakness'
  | 'Fling Magic (Cold)'
  | 'Chilling Spray'
  /** Frost Vial: status penalty to Speeds (value in feet). */
  | 'Frost Vial'
  | 'Bless Aura'
  | 'Marshal Aura'
  | 'Inspiring Marshal Aura'
  | 'Dread Marshal Aura'
  | 'Strategist Marshal Aura'
  | 'Devrin Marshal Aura'
  /** The next attack roll or skill check is rolled twice: for the better result with note 'fortune', else the worse. */
  | 'Guided Timeline'
  /** The next skill check is rolled twice for the better result. */
  | "Fey's Fortune"
  /** Flanks with itself against every enemy in its reach. */
  | 'Time Duplicates'
  /** Quick Harvest: part of the Bellflower Tiller's crop (sourceId). */
  | 'Crop'
  | 'Regalia Aura'
  | 'Strategist Stance'
  | 'Marshal Stance Lockout'
  | 'Steel Yourself!'
  | 'Snap Out of It Immunity'
  | 'Push Back the Dead!'
  | 'Sure Strike Immunity'
  | 'Guidance'
  | 'Guidance Immunity'
  | 'Guidance Armed'
  | 'Runic Weapon'
  | 'Magic Shield'
  | 'Layered Shield'
  | 'Warp Step'
  | 'Warped Strides'
  | 'Shields of the Spirit'
  | 'Spirit Shield'
  | 'Illumination'
  | 'Brightsoul Suppressed'
  | 'Shield Spell Immunity'
  /** Recipient-owned Life Tap healing cooldown, not immunity to its save. */
  | 'Life Tap Immunity'
  | 'Blood Infusion'
  | 'Bane Aura'
  | 'Baned'
  | 'Bosun Command Attack'
  | 'Bosun Command Speed'
  | 'Krooth Pain Frenzy'
  | 'Empowered Strikes'
  | 'Splitting'
  | 'Clockwork Defenses'
  | 'Animal Shield'
  | 'Dockhand Swig'
  | 'Wisp Go Dark'
  | 'Diversion Alert'
  | 'Puzzle Solver'
  | 'Devil You Know'
  | 'Overflowing'
  | 'Kin Hunter'
  | 'Avowed Insight'
  | 'Monster Hunter'
  | 'Known Weaknesses'
  | 'Monster Warden'
  | 'Knowledge is Power: Attack'
  | 'Knowledge is Power: AC'
  | 'Knowledge is Power: Save'
  | 'Predictable!'
  | 'Connect the Dots'
  | 'Gravity Weapon'
  | 'Magic Hide'
  | 'Thermal Stasis'
  | 'Daze Weakness'
  | 'Glimpse Weakness'
  | 'Forbidden Thought'
  | 'Homing Beacon'
  | 'Mental Balm'
  | 'Psychic Rapport'
  | 'Forbidden Thought (Amp)'
  | 'Glimpse Weakness (Amp)'
  | 'Phased Cover'
  | 'Teleport Blocked'
  | 'Astral Tether'
  | 'Telekinetic Hand'
  | 'Flanking Illusion'
  | 'Disbelieves Figment'
  | 'Detected Magic'
  | 'Calculate Threats'
  | 'Fade Into Daydreams'
  | 'Recall the Teachings'
  | 'Restore the Mind'
  | 'Restore the Mind Immunity'
  | 'Reinforced'
  | 'Unfettered'
  | 'Enlarged'
  | 'Shrunken'
  | 'Arcane Cascade'
  | 'Mountain Stance'
  | 'Mountain Stronghold'
  | 'Tributary Circulation'
  | 'Hydraulic Deflection'
  | 'Ceremony of Protection'
  | 'Watchful Gaze'
  | 'Remorseless Lash'
  /** Shatter Defenses: its fear cannot fall below 1. */
  | 'Shattered Defenses'
  | 'Resounding Bravery'
  | 'Invigorating Melody'
  | 'Plane-Stepping Dash'
  | 'Leech-Clip'
  | 'Kneecap'
  | 'Pyrophilic Recovery'
  | 'Ambersoul Sap'
  | 'Elemental Assault'
  | 'Howling Aspect'
  | 'Oni Form'
  | 'Collapsed'
  | 'Skill Surge'
  | 'Brilliant Improvisation'
  | 'Agonizing Rebuke'
  | 'Hasty Celebration'
  | 'Nanite Glow'
  | 'Fisheye'
  | 'Playing Dead'
  | 'Radiant Light'
  | 'Terrifying Croak'
  | 'Dance of the Mousedeer'
  | 'Theoretical Acumen'
  | 'Tiger Stance'
  | 'Crane Stance'
  | 'Dragon Stance'
  | 'Wolf Stance'
  | 'Clinging Ice'
  | 'Evil Eye'
  | 'Stoke the Heart'
  | 'Life Boost'
  | 'Nudge Fate'
  | 'Shroud of Night'
  | 'Discern Secrets'
  | 'Wilding Word'
  | 'Veil of Dreams'
  | 'Elemental Betrayal'
  | 'Blood Ward'
  | 'Needle of Vengeance'
  | 'Portents of the Haruspex'
  | 'Familiar Luck Bonus'
  | 'Familiar Luck Penalty'
  | 'Familiar Flowing Script'
  | 'Familiar Restored Spirit'
  | 'Familiar Keen Senses'
  | 'Familiar Bolstering Aid'
  | 'Familiar Nimble Flight'
  | 'Bon Mot'
  | 'Goblin Song'
  | 'Catfolk Dance'
  | 'Scamper'
  | 'Chronicle Boon'
  | 'Action Restriction'
  | 'Deferred Condition'
  | 'Terrifying Resistance'
  | 'Consumable Effect'
  | 'Created Armor'
  /** Roiling Mudslide: a move other than a Crawl or Step ends in a fall unless a check against spellDC succeeds. */
  | 'Coated in Mud'
  /** Pressed to the ground: it cannot Fly, Leap or otherwise leave it. */
  | 'Grounded'
  /** A weapon Flashforge made; applicationId names it and value counts the uses its flat checks allow. */
  | 'Flashforged Item'
  | 'Suppressed Effect'
  | 'Spiritual Armament'
  | 'Forbidding Ward'
  | 'Spirit Link'
  | 'Calmed'
  | 'Deeply Calmed'
  | 'Calming Urges'
  /** A timed or Escape-bound effect of an item on a creature: its check modifiers
   * or Speed penalty are all it does. */
  | 'Item Effect'
  /** Powder that gives an invisible creature away: 1 only hidden, 2 only concealed. */
  | 'Clinging Powder'
  /** An oil on a weapon (weaponId) or on worn armor; sourceId names the oil. */
  | 'Item Coating'
  /** What a spellheart gives after a spell; sourceId names the heart, applicationId the carried item. */
  | 'Spellheart'
  /** Special ammunition activated for the next Strike with a weapon (weaponId);
   * applicationId names the piece, and value 1 means it was shot. */
  | 'Activated Ammunition'
  /** Lockpicker's oil on a lock, or an item made light; applicationId names it. */
  | 'Oiled Lock'
  | 'Weightless Item'
  /** Fire damage taken in the last minute, for salves that heal by it. */
  | 'Recent Fire Damage'
  | 'Sanctuary'
  | 'Cat Nap'
  | 'Saoc Astrology'
  | 'Unhurried'
  | 'Phantom Visage'
  | 'Mortal Shape'
  | 'Pest Form'
  /** A battle form spell; `Combatant.battleForm` holds what it replaced. */
  | 'Battle Form'
  | 'Inventive Offensive'
  | 'Dragonet Luck'
  | "Clan's Edge Parry";

export interface ConditionInstance {
  name: ConditionName;
  /** A weakness its holder has while this lasts. */
  grantsWeakness?: { type: string; value: number };
  /** The spell its caster Sustains to keep it, by name. */
  sustainedSpell?: string;
  /** Legacy ancestry effect choice payload (preserved for existing conditions). */
  note?: string;
  /** Spell ward that makes attackers attempt a save before attacking its holder (Sanctuary). */
  /** Timed magical sleep wakes on damage without altering other unconscious grants. */
  magicalSleep?:true;
  /** Conditions held back until this one ends; their own clocks stand still. */
  suppressed?: ConditionInstance[];
  /** The effect whose conditions wait here, and how far it reaches. */
  putOff?: import('../../lib/rules/combat/suppressedEffects').PutOffEffect;
  /** Its caster's Hit Points pass to the holder at the start of the caster's turns. */
  painLink?: true;
  /** Resistance to damage from spells that adds to the stance's own. Once its time is up it lasts as long as
   * that one entry of the stance (`sinceTurn`), and no longer. */
  spellShield?: { value: number; whileStance: string; sinceTurn?: number };
  /** Damage its holder takes each time they Cast a Spell. It ends with a turn of theirs without one (`cast`).
   * `paidAt` is how many actions they had when it hurt them for the spell they are about to cast. */
  castWound?: { formula: string; type: string; multiplier: 1 | 2; cast?: true; paidAt?: number };
  /** The spell attack its holder repeats by Sustaining this effect. */
  repeatCast?: {/** The one creature a Sustain may affect again, once a round, with any choice. */targetId?:string;sourceId:string;/** Only the first Sustain of a turn repeats it. */onceATurn?:true;/** Repeated by an action of its own, once a turn: how many are left, the remaining rounds from which the next may come, and its traits. */casts?:{left:number;readyBelow:number;traits:readonly string[]};rank:number;casterIndex:number;choice?:string;tradition:import('./spells').SpellEntry['tradition']};
  /** A source-owned activity requirement tracked independently each turn. */
  actionObligation?: {sourceId:string;label:string;actions:readonly string[];formula:string;damageType:'mental';nonlethal:true;fulfilled:boolean};
  attackWard?: import('../../lib/rules/integration/attackWard').AttackWard;
  illumination?: import('../../lib/rules/integration/illumination').IlluminationGrant;
  /** Persistent affliction occurrence; only the carrier owns the lifecycle. */
  affliction?: import('../../lib/rules/integration/afflictionConditions').PersistentAffliction;
  /** A condition granted by an exact affliction effect group. */
  afflictionGrant?: import('../../lib/rules/integration/afflictionConditions').AfflictionConditionGrant;
  /** Mechanical contributions authored by the applying effect, not inferred from its label. */
  checkModifiers?: readonly import('../../lib/rules/effects/conditions').EffectCheckModifier[];
  /** An illusion standing in one square, and the casting it belongs to: it flanks for one melee attack. */
  flankingIllusion?: {x:number;y:number;zFt:number;castId:string};
  /** A magical hand carries the item this creature lost; it cannot pick the item up while this lasts. */
  carriesFromId?: string;
  /** A circumstance modifier to the next save against `vsId`, spent by that save. */
  nextSaveModifier?: number;
  /** Authoritative effect traits owned by this condition application (e.g., emotion, fear). */
  effectTraits?: readonly string[];
  /** A reviewed status penalty to land Speed, owned by this exact condition grant. */
  conditionSpeedPenaltyFt?: number;
  /** Source-owned physical equipment interference; weapon penalties bind to an exact weapon ID. */
  equipmentInterference?: {kind:'weapon';attack:number;damage:number}|{kind:'armor';speed:number};
  /** This penalty is to every Speed, not only the land Speed. */
  penalizesAllSpeeds?: true;
  /** Source-owned persistent injury whose recovery DC is lowered by a self Interact. */
  persistentRecoveryInteract?: 'pending'|'removed';
  escapeBound?: true;
  /** What a failed attempt to Escape this hold does. */
  escapeFailureDamage?: { formula: string; type: string };
  /** Ends as the creature leaves the lasting area whose id is `applicationId`, or as that area ends. */
  endsOutsideArea?: true;
  /** Cannot be reduced while the escape-bound condition of the same application holds. */
  lockedByHold?: true;
  /** Ends as soon as the creature regains a Hit Point. */
  endsWhenHealed?: true;
  /** Extra persistent bleed damage each time, and a harder flat check to end it. */
  bleedWeakness?: number;
  /** Added to the DC of the flat check that ends persistent bleed damage. */
  bleedRecoveryIncrease?: number;
  /** The printed type of an Escape-bound Speed penalty; circumstance when absent. */
  speedPenaltyType?: 'status';
  /** While Confused by this effect, the creature's confused actions never include harming `sourceId`. */
  sparesOrigin?: true;
  /** While this condition persists (e.g. Dazzled from Veil of Spirits), the creature cannot use imprecise spiritsense. */
  suppressesSpiritsense?: true;
  /** Recurring saving throw to end or shorten this condition early (e.g. Jealous Hex at origin start, Paralyze at target end). */
  repeatSave?: { save: SaveKey; on: 'origin-start' | 'target-end'; reduceRounds?: number };
  /** While active, Frightened does not decrease at end of turn if the affected creature damaged `sourceId` during that turn. */
  preserveIfDamagedOrigin?: true;
  /** Internal turn flag set when the bearer damaged `sourceId` during this turn for `preserveIfDamagedOrigin`. */
  preservedThisTurn?: true;
  /** Extra damage added when the affected creature is hit by a Strike while this condition persists (e.g. Waking Nightmare). */
  strikeBonusDamage?: { damageType: string; value: number };
  /** At the start of the affected creature's turn, this condition triggers reactions based on the manipulate trait. */
  triggersManipulateOnTurnStart?: true;
  /** This particular Sickened grant automatically ends on its paid Retch action. */
  automaticRetch?: true;
  /** Level of the creature behind it, for an incapacitation effect that is saved against again. */
  sourceLevel?: number;
  /** Source-owned allowlist; absence means no additional action restriction. */
  allowedActionIds?: readonly string[];
  /** Source-directed voluntary movement; the granting effect owns expiry and action permissions. */
  compelledApproach?: { avoidWater: boolean; retryPending?:true; /** Ends for a creature its source attacks, without another save, and leaves other actions free. */endsWhenAttacked?:true };
  /** An effect due on the recipient's next turn, lasting only its first paid action. */
  firstActionWindow?: {phase:'pending'|'active';condition:ConditionName};
  /** Reviewed effects whose duration continues after encounter exit. */
  persistsAcrossEncounters?:true;
  /** Quickened grant: canonical action IDs; null explicitly permits any single action. Missing means unresolved. */
  extraActions?: readonly string[] | null;
  /** Quickened grant: whoever spends the extra action is slowed 1 on their next turn. */
  extraActionSlows?: true;
  value?: number;
  /**
   * How many turns the condition lasts. It counts down on the turn of `expiresOnId`
   * (default: the creature that has it), at the start or end of that turn (`expiresAt`,
   * default 'end'), and is removed at 0. Leave unset for conditions that last until removed.
   */
  durationRounds?: number;
  /** Absolute game-time expiry, mutually exclusive with a turn countdown. */
  expiresAtSeconds?: number;
  /** Source-owned uninterrupted full-health observation; only advanced by an authoritative elapsed event. */
  fullHpSinceSeconds?: number;
  /** Actual HP lost during a source-owned activation, not a max-HP penalty. */
  unrecoverableHp?: number;
  /** Staged source-bound choice; never a permanent character proficiency write. */
  mutagenEnergy?: import('../../lib/rules/integration/energyMutagenProfiles').EnergyGrant;
  temporaryMutagenSkill?: import('../../lib/rules/integration/temporaryMutagenSkills').TemporaryMutagenSkillGrant;
  expiresOnId?: string;
  expiresAt?: 'start' | 'end';
  /** Creature that caused it (e.g. the grappler for Grabbed). */
  sourceId?: string;
  /** Stable grant identity within the source actor; distinct grants never overwrite each other. */
  applicationId?: string;
  /** What a spell adds to Strikes with the weapon `weaponId`, or to the next one only. */
  /** Source-owned, temporary property rune and explicitly suppressed existing rune. */
  propertyRuneGrant?: {rune:string; suppress?:string; unarmed?:true; potencyFloor?:number; metalTargetFormula?:string};
  weaponInfusion?: import('../../lib/rules/combat/weaponInfusions').WeaponInfusion;
  /** The creature type of a bane oil on this weapon. */
  baneType?: import('../../lib/rules/integration/propertyRuneCatalog').BaneType;
  /** The damage type of the Potion of Resistance that was drunk. */
  resists?: string;
  /** The precious material an alloy orb gives this weapon. */
  weaponMaterial?: import('../../lib/rules/effects/compiledTalismans').PreciousMetal;
  /** Source-reviewed grant removable by its recipient's one-action Interact.
   * Checked removal uses the original spellDC and a normal Athletics check (not an attack). */
  interactRecovery?: 'self'|'self-athletics';
  /** Persistent damage that ignores its target's resistance to its type. */
  ignoresResistance?: true;
  /** Persistent damage from an effect a reaction protects against: that resistance to it. */
  persistentResistance?: number;
  /** Source-reviewed increase to Clumsy, independent of ordinary maximum-value grants. */
  conditionValueMode?: 'additive';
  /** Reviewed source-owned expiry when the source uses a hostile action against this recipient (optionally its allies). */
  sourceHostilityExpiry?: 'recipient'|'recipient-or-allies'|'recipient-at-origin-end'|'recipient-next-start-save';
  /** Exact same-recipient condition occurrence that owns this grant's lifetime.
   * Both source and application IDs are required; unrelated grants never keep it alive. */
  expiresWithCondition?: {name:ConditionName;sourceId:string;applicationId:string;damageType?:string};
  /** End permanently when no effective instance of the named condition remains. */
  expiresWhileCondition?: ConditionName;
  /** The valued grant is irreducible until its effective parent ends. */
  conditionFloor?: true;
  /** Explicit refresh policy for a repeated application; default keeps the higher value. */
  refreshValue?: 'replace' | 'maximum';
  /** Source-scoped reach condition (Snagging Strike); ends permanently outside the source's hand reach. */
  endsOutsideSourceHandReach?: boolean;
  /** Ends farther than this from its source; `lingersRounds` later when set. */
  endsBeyondFt?: number;
  /** With endsBeyondFt: it also ends once its source is Unconscious. */
  endsWithSourceAwareness?: true;
  lingersRounds?: number;
  /** Physical holding grant: range of the specific hand/weapon application. */
  holdingReachFt?: number;
  /** Its holder can't use move actions to leave this reach around its source, until the source moves or attacks with that weapon again. */
  staysWithin?: { reachFt: number; weaponId: string; x: number; y: number };
  /** Source-owned internal hold (e.g. Swallow Whole); not a jaw or hand grip. */
  internalContainment?: import('../../lib/rules/effects/internalContainment').InternalContainment;
  /** Acquired non-immobilizing physical attachment; lifetime is the parent Grab. */
  attachment?: 'clinging-suckers';
  /** Exact source-owned physical attack occurrence for a separately allocated hold. */
  holdingWeaponId?: string;
  /** The weapon of its bearer that a creature holds fast. */
  stuckWeaponId?: string;
  /** Native Combat Grab occupies one of the source's hands while this record exists. */
  combatGrabHold?: boolean;
  /** Reviewed delayed burst attached to a recipient; paid Interacts remove it. */
  lodgedProjectile?: import('../../lib/rules/integration/lodgedProjectile').LodgedProjectileIdentity;
  /** Reviewed lodged-object occurrence, independently removable by Escape. */
  impalement?: import('../../lib/rules/integration/impalement').ImpalementIdentity;
  /** Source-owned non-creature hold; fixed DC and damage use its pinned source. */
  environmentalRestraint?: import('../../lib/rules/integration/environmentalRestraint').EnvironmentalRestraintIdentity;
  /** Separate one-turn global Off-Guard from Fighter Press failure/hit effects. */
  fighterPressOffGuard?: boolean;
  /** Martial Performance extends each composition casting at most once. */
  compositionExtended?: true;
  harmonized?: true;
  /** The specific skill chosen for Uplifting Overture's prepared Aid. */
  aidSkill?: SkillKey;
  cooperationTask?: {action:string;skill:SkillKey;waiting:boolean};
  /** First matching rolled check after Swordmaster's critical Aid. */
  cooperationCritical?: true;
  /** Connect the Dots: the bonus is spent by the next Strike or skill check against `vsId`. */
  nextCheckOnly?: true;
  hymnRoundsRemaining?:number;
  hymnSustainedThisTurn?:boolean;
  /** Source-owned statistic contributions that expire with this physical hold. */
  holdModifiers?: readonly import('../../lib/rules/integration/heldDamageDefinitions').HoldModifierGrant[];
  /** Off-Guard (etc.) that only applies against this creature's attacks. */
  vsId?: string;
  /** Its next attack roll is rolled twice for the lower result, and hurts it on a failure. */
  attackMisfortune?: import('../../lib/rules/combat/attackMisfortune').AttackMisfortune;
  /** Helps the next attack against this creature by someone other than `sourceId`, which spends it. */
  nextAttack?: {bonus?:number;/** A circumstance penalty to this creature's AC against it. */acPenalty?:number;offGuard?:true;/** Helps every such attack while it lasts, not only the next. */lasting?:true;/** Restrict the benefit to one attacker. */attackerId?:string;/** Restrict the benefit to melee attack rolls. */meleeOnly?:true;/** Restrict to a complementary weapon attack. */weaponGate?:'fist'|'combination-melee';alliesOf?:import('./combatant').Combatant['side'];/** Helps only `sourceId` and whoever is this close to it. */withinFt?:number};
  /** Circumstance penalties to this creature's DCs against single Athletics maneuvers. */
  maneuverPenalties?: Readonly<Partial<Record<'disarm'|'grapple'|'reposition'|'shove'|'trip',number>>>;
  /** Removed after `vsId` makes its next melee attack (Feint). */
  consumeOnAttack?: boolean;
  damageFormula?: string;
  /** Scale each deferred persistent damage roll, not its dice count. */
  persistentMultiplier?: 0.5 | 2;
  damageType?: string;
  auraRadiusFt?: number;
  /** Optional fixed-duration aura expansion, independent of duration renewal. */
  auraSustain?: {expandFt:number;save?:'will';frequency?:'once-per-round'|'each-action';maximumRadiusFt?:number};
  sustainedRound?: number;
  /** Source-owned duration for generic sustained effects. */
  sustainClock?: import('../../lib/rules/effects/durations').TurnSustainClock;
  /** How this ongoing effect was created; a free Sustain a Spell is not a
   * generic permission to Sustain a non-spell activity or item activation. */
  sustainSourceKind?: 'spell'|'ability'|'activation';
  /** Explicit permission to end this sustained application early. No implicit
   * Dismiss permission for every spell or sustained effect. */
  dismissibleBy?: 'source'|'recipient'|'source-or-recipient';
  /** Source declaration: successful renewal triggers the witch hex patron benefit. */
  sustainPatronTrigger?: true;
  /** Optional additional effect resolved by a source adapter, not a plain renewal. */
  sustainBenefit?: 'refresh-temporary-hp'|'raise-shield'|'renew-created-shield';
  weaponEndTurnDamage?: {sourceId:string;label:string;perHit:number;maximumHits:number;damageType:'sonic';excludedAttempts:readonly string[]};
  renewableShield?: {sourceId:string;name:string;hardness:number;acBonus:number;hp:number;hardnessBonus:number;bonusTypes:readonly string[]};
  /** Existing source-specific projection for witch hexes. */
  hexSustainRemaining?: number;
  hexSustainedThisTurn?: boolean;
  miseryExtended?: boolean;
  weaponId?: string;
  spellDC?: number;
  /** The saved-against effect that applied this condition (DC, save, traits), for
   * rules that grant a new save to end an effect (Soothing Vials). Stamped only on
   * mental effects today. */
  effectSave?: import('../../lib/rules/effects/effectSaveOrigin').EffectSaveOrigin;
  /** Original effect rank and DC, carried by the effect owner for counteract checks. */
  counteractTarget?: import('../../lib/rules/effects/counteract').CounteractTarget;
  /** Secret check snapshot, consumed at the next matching condition grant. */
  preparedConditionTreatment?: import('../../lib/rules/effects/conditionTreatment').PreparedConditionTreatment;
  /** Trusted encounter time of an ordinary lethal Dying transition; absent for unbound deaths. */
  deathAtSeconds?: number;
  /** An independently owned recovery restriction lasts until elapsed expiry. */
  recoveryLocked?: true;
  affectedIds?: string[];
  /** What an Altered Weapon condition does to the weapon `weaponId`. */
  weaponChange?: {
    /** Its reach is at least this, or longer by this much. */
    reachFloorFt?: number; reachBonusFt?: number;
    attackStatus?: number; dieStep?: true;
    /** The wielder's other arm is part of it, so no hand is free. */
    takesArm?: true;
    /** Creatures only the longer reach finds are off-guard to a Strike that is the very next action. */
    surprise?: 'next' | 'now';
  };
  /** Single temporary size transformation; the natural size is restored on expiry. */
  sizeChange?: { originalSize?: Combatant['size']; originalSpaceSquares?:number; reachBonusFt:number; meleeDamageBonus:number; polymorphSpellSourceId?:string };
}

export type TerrainType = 'open' | 'difficult' | 'greater_difficult' | 'wall' | 'cover' | 'hazard' | 'water';

/** One section of something raised on the battlefield, with Hit Points kept by its owner. */
export interface RaisedSection {ownerId:string;sourceId:string;section:number;name:string;heightFt:number;hp:number;maxHp:number;/** Ledges run along this side of it: the square itself, or the one beyond the line. */ledge?:'near'|'far'}
export interface GridTile {
  x: number;
  y: number;
  terrain: TerrainType;
  /** Explicitly authored fordable water; never infer depth from tile elevation or label. */
  shallowWater?: true;
  /** Physical floor material for effects such as Tremor. Unspecified open ground uses the board's earth default. */
  floorMaterial?: 'earth'|'stone'|'wood'|'metal'|'ice'|'other';
  /** Explicitly authored nonmagical natural terrain classification. */
  naturalTerrain?: RangerTerrain;
  /** Explicitly authored natural rock to climb: a cliff, cavern shelf or stalagmite; never inferred from labels. */
  naturalStone?: true;
  /** Authored cause of ordinary nonmagical difficult terrain, not map biome. */
  ancestryTerrainCause?: 'stone' | 'foliage' | 'bog' | 'snow';
  /** Explicit ordinary difficult terrain cause, never inferred from labels. */
  movementTerrainCause?: 'mud' | 'quicksand' | 'rubble' | 'snow' | 'underbrush';
  /** Explicit single-square liftable battlefield object; never inferred from a label. */
  objectKind?: 'crate' | 'ladder';
  /** Explicit targetable unattended cover; HP is projected from committed battlefield receipts. */
  durableObject?: {sourceId:string;ac:number;hp:number;maxHp:number;hardness:number;brokenThreshold:number};
  /** Thin walls somebody raised along this square's north and west sides. They take up no square. `bare`: the tile exists only for them. */
  raised?: {north?:RaisedSection;west?:RaisedSection;bare?:true};
  /** Hit Points left in a wall of the map that somebody damaged. */
  wallHp?: number;
  /** An earthen block somebody raised that fills this square, and the ground under it. Whoever is as high as its top may stand there; from below it takes a Climb. Sight passes over with cover. */
  mound?: RaisedSection&{over?:GridTile};
  /** Runtime terrain overlay; replay restores the previous floor, not arbitrary open ground. */
  clearableDebris?: {terrain:'open'|'difficult';label?:string;spriteId?:import('../../data/battleMapSpriteAtlas').BattleMapSpriteId};
  elevationFt?: number; // Multiples of 2.5 ft (e.g., -5, -2.5, 0, 2.5, 5, 7.5, 10)
  lightOverride?: LightLevel; // Explicit unlit alcove or lit tile when differing from ambient
  blocksLight?: boolean; // Only large/tall obstacles block localized point light sources
  label?: string;
  /** Authored classification; unlabeled legacy hazards remain unclassified. */
  hazardKind?: 'trap' | 'environmental';
  hazardDC?: number;
  hazardSaveType?: SaveKey;
  hazardDamage?: string;
  /** Optional explicit battle-map scatter sprite override. */
  spriteId?: import('../../data/battleMapSpriteAtlas').BattleMapSpriteId;
}

export interface MapLightSource {
  /** Explicit spell-created illumination; absent means unclassified. */
  magical?: true;
  id: string;
  x: number;
  y: number;
  brightRadiusFt: number;
  /** Its bright light shows invisible creatures, which stay concealed. */
  revealsInvisible?: true;
  /** Magical aura bright light ignores intervening cover. */
  unoccludedBright?: true;
  dimRadiusFt: number;
  label?: string;
  attachedToCombatantId?: string;
}

export interface DarknessZone {
  id: string;
  x: number;
  y: number;
  radiusFt: number;
  level: 'dim' | 'dark';
  /** Derived each render from concealing terrain grants (smoke), never stored:
   * these tile keys conceal creatures in them and everything seen from them,
   * and leave light levels alone. */
  concealCells?: readonly string[];
  /** The cloud is smoke, which some creatures see through. */
  smoke?: true;
  /** The cloud is sand or dust, not fog, haze, mist or smoke. */
  dust?: true;
  /** Never brightens: dim light over darkness stays dark. */
  reducesOnly?: true;
}

export interface EnemyAbility {
  /** Explicit authored encounter resource; never inferred from prose. */
  frequency?: import('../../lib/rules/integration/abilityResources').AbilityFrequency;
  /** The same user cannot target this creature with this ability again this encounter. */
  oncePerTargetPerEncounter?: boolean;
  /** The same user cannot target this creature with this ability again this round. */
  oncePerTargetPerRound?: true;
  name: string;
  /** Published or explicitly authored ability rule identity, independent of display name. */
  ruleSlug?: string;
  /** Exact archived passive save-rule source, only on verified compendium abilities. */
  publishedSaveSourceId?: string;
  /** Exact spell identity even when no executable spell entry is available. */
  publishedSpellSourceId?: string;
  /** Traits of this ability, not the creature or its damage. Undefined means unknown. */
  traits?: string[];
  actions: 1 | 2 | 3 | 'reaction' | 'free';
  description: string;
  type: 'aoe' | 'debuff' | 'buff' | 'strikePlus' | 'heal' | 'passive' | 'manual' | 'spell';
  spell?: SpellEntry;
  spellAttackBonus?: number;
  areaShape?: 'burst' | 'cone' | 'line' | 'emanation';
  rangeFt?: number;
  areaRadiusFt?: number;
  saveType?: SaveKey;
  dc?: number;
  damageFormula?: string;
  damageType?: string;
  persistentDamage?: { formula: string; type: string };
  conditionApplied?: { name: ConditionName; value?: number };
  /** Authored ordinary healing target predicate; amount uses damageFormula. */
  healingTarget?: { kind: 'other-ally'; trait?: string; magical: boolean };
  /** Complete shared defender-degree outcomes for an authored save composition. */
  saveOutcomes?: SpellSaveOutcomes;
  /** A swarm's attack: only enemies sharing its space, whatever the area says. */
  sharesSpace?: true;
}

export interface TurnEndVolley { label: string; packets: { formula: string; type: string }[] }
/** Someone who can block what would drop a hero, on a flat check. Failing it keeps
 * them away for 1d4 rounds. Being seen forces a Will save on the creature. */
export interface OldNemesis { name: string; flatDc: number; willDc: number; /** Rounds before they can try again. */ awayRounds?: number; /** What happened each time they tried, for the log. */ reports?: string[] }

export interface EnemyStatblock {
  /** The organization this creature fights for here; its members share the word. */
  guild?: string;
  /** Conditions this creature already has when the fight begins. */
  startingConditions?: ConditionInstance[];
  /** This fight is its guild's business, or happens within the guild. */
  guildBusiness?: true;
  /** This placement begins with Stealth initiative and opposed detection, without making the entire encounter an ambush. */
  startsAmbush?:boolean;
  /** Encounter placement ID of an explicitly assigned enemy mount. */
  mountEnemyId?:string;
  /** Optional stable identity of the same individual across encounters; not a creature type or compendium id. */
  campaignCreatureId?: string;
  size?: 'Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan';
  spaceSquares?: number;
  /** Set when a Weak or Elite template is already baked into this statblock (it is never applied twice). */
  appliedTemplate?: 'weak' | 'elite';
  compendiumId?: string;
  sourceBook?: string;
  manualReview?: string[];
  id: string;
  name: string;
  level: number;
  traits: string[];
  vision?: VisionType;
  maxHp: number;
  ac: number;
  speedFt: number;
  perception: number;
  saves: Record<SaveKey, number>;
  skills: Partial<Record<SkillKey, number>>;
  /** Fights on its side's team but not with the others marked so: no flanking together, and as one falls each survivor regains this many Hit Points. */
  rivalry?: { healing: number };
  /** Damage allies out of reach deal this creature at the end of each of its turns. */
  turnEndVolley?: TurnEndVolley;
  /** An old enemy who steps between this creature and the party. */
  oldNemesis?: OldNemesis;
  /** Placement of the object this creature was drawn from: breaking that slows it, destroying that ends it. */
  boundTo?: string;
  weaknesses?: Array<{ type: string; value: number }>;
  resistances?: Array<{ type: string; value: number }>;
  immunities?: string[];
  weapons: WeaponAttack[];
  /** Explicit finite NPC bomb/thrown stock, keyed by attack ID. Missing means unlimited for authored stat blocks. */
  attackStock?: Record<string,number>;
  abilities: EnemyAbility[];
  hasReactiveStrike?: boolean;
  recallKnowledgeDC: number;
  recallKnowledgeSkills: SkillKey[];
  /** Authored/reviewed Lore subjects; never inferred from the creature's display name. */
  recallLoreSubjects?: {specific?: string[]; unspecific?: string[]};
  falseRecallFact?: string; // Plausible RAW misinformation on secret Crit Failure!
  tactics: 'melee_flanker' | 'ranged_skirmisher' | 'brute' | 'caster_support';
  /** Published source facts. Alternate movement is not enabled by data alone. */
  attributes?: Record<string,number>;
  alternateSpeeds?: {type:string;value:number;[key:string]:unknown}[];
  languages?: string[];
  /** Published Intelligence modifier; drives enemy cognition (src/lib/rules/combat/enemyCognition.ts). */
  intelligenceMod?: number;
  /** Designer override when traits and Intelligence mislead. */
  sentience?: 'mindless' | 'instinctive' | 'sapient';
  spawnX: number;
  spawnY: number;
  spawnElevationFt?: number;
  tokenColor: string;
  portraitUrl?: string;
  conditionalFlag?: string;
  spawnOnlyIfFlag?: boolean;
}

export interface NumericBound {
  min?: number;
  max?: number;
  exact?: number;
}

export type RecallQuestionKey =
  | 'lowest_save'
  | 'highest_save'
  | 'weaknesses'
  | 'resistances_immunities'
  | 'special_abilities'
  | 'defenses_ac'
  | 'attacks_tactics'
  | 'speed_senses';

export interface RecalledFactEntry {
  id: string;
  question: RecallQuestionKey;
  questionLabel: string;
  askedByName: string;
  skillUsed: string;
  text: string;
  /** Internal only — never displayed in player UI */
  isFalse?: boolean;
}

export interface EnemyKnowledge {
  baseAc: NumericBound;
  saves: Record<SaveKey, NumericBound>;
  perception: NumericBound;
  damageTaken: number;
  maxHp: NumericBound;
  observedSpeedFt?: number;
  knownSpeedExact?: boolean;
  observedWeapons: string[];
  observedAbilities: string[];
  knownWeaknesses: Array<{ type: string; value?: number; exact: boolean }>;
  knownResistances: Array<{ type: string; value?: number; exact: boolean }>;
  knownImmunities: string[];
  noWeaknessesKnown?: boolean;
  noResistancesKnown?: boolean;
  knownLowestSave?: SaveKey;
  knownHighestSave?: SaveKey;
  knownTraits?: string[];
  knownVision?: boolean;
  knownLevel?: boolean;
  knownReactiveStrike?: boolean;
  /** PF2e Remastered / PFS escalation stage: 0 (+0), 1 (+2), 2 (+5), 3 (+10), 4+ exhausted */
  rkStage: number;
  /** PCs visibly locked out after a normal Failure */
  rkFailedPcIds: string[];
  /** PCs secretly locked out after a Critical Failure (so they don't know they crit-failed until a retry) */
  rkSecretFailedPcIds: string[];
  rkAskedQuestions: RecallQuestionKey[];
  recalledFacts: RecalledFactEntry[];
  /** Characters (combatant ids) who identified this kind of creature with a
   * successful Recall Knowledge (success or critical success). */
  identifiedByIds?: string[];
  /** Investigators whose Strategic Assessment already revealed a fact about this individual creature. */
  strategicAssessmentByIds?: string[];
}

export interface WornSaveState { resilient:0|1|2|3; sourceIds:string[] }
/** Independent encounter-start acquisition projection, not a claim from a saved rule ID. */
export interface WornSaveAcquisition {
  actorId:string;
  /** Present only for shared Summoner resilient rune ownership. */
  companionId?:string;
  characterId:string;
  revision:string;
  resilient:0|1|2|3;
  sourceIds:string[];
}
/** Verified encounter projection: source identities and the exact item subtotal
 * already included in each projected skill statistic. */
export interface EidolonWeaponLink {characterId:string;companionId:string;weaponId:string;handwraps?:string;potency:0|1|2|3;striking:0|1|2|3;attacks:{id:string;attackBonus:number;damageDice:number}[]}
export interface WornSkillState { sourceIds:string[]; /** The hood of a worn item is pulled up. */ hoodUp?:true; included:Partial<Record<SkillKey|'perception',number>>; revision?:string; sharedOwner?:{characterId:string;companionId:string;revision:string} }

/** Encounter placement-derived proof, distinct from embedded ability IDs. */
export interface MonsterSaveRoot {
  /** Encounter flag suppresses a reviewed construct resistance. */
  resistanceSuppressed?: true;
  parentId: string;
  revision: string;
  placementId: string;
  actorId: string;
}
/** The first creature is called at once; each later one when the last has fallen or the caller is badly hurt. */
export interface CreatureCall {
  id: string;
  callerId: string;
  /** The caller stops waiting for the last one to fall below this many Hit Points. */
  callerHpBelow: number;
  /** What the log says it does. */
  label: string;
  creatures: EnemyStatblock[];
}
export interface CombatObjective {
  id: string;
  title: string;
  description: string;
  /** `sustain_rounds` is never finished: someone must succeed every round, or the next reinforcement arrives as the round ends. */
  kind: 'interact_check' | 'morale_surrender' | 'survive_rounds' | 'sustain_rounds';
  /** Optional map coordinates where a PC must stand within rangeFt (default 10 ft) to interact. */
  x?: number;
  y?: number;
  rangeFt?: number;
  /** Skills accepted for the check (PC automatically uses their highest listed skill). */
  skills?: SkillKey[];
  dc?: number;
  /** DCs of single skills that differ from `dc`. */
  skillDcs?: Partial<Record<SkillKey, number>>;
  /** Placement of the enemy this attempt studies. The first success tells the party its weaknesses. */
  targetEnemyId?: string;
  /** A hero may attempt only one objective of the same group each round. */
  oncePerRoundGroup?: string;
  /** Traits of the attempt itself, such as concentrate. */
  traits?: string[];
  /** For sustain_rounds: who joins the enemies after each failed round, in order. The last one repeats. */
  reinforcements?: EnemyStatblock[];
  /** Action cost (defaults to 1 action). */
  actions?: 1 | 2;
  /** Successes required (Crit Success counts as 2). Defaults to 2 for interact_check, 1 for morale_surrender. */
  requiredSuccesses?: number;
  /** Optional round limit — if exceeded before completion, the objective expires without ending combat. */
  maxRound?: number;
  /** For morale_surrender: unlocks once total remaining enemy HP is at or below this percentage (e.g. 55). */
  unlockWhenEnemyHpPctBelow?: number;
  /** If true, completing this objective ends the battle immediately in victory. */
  endsCombatOnComplete?: boolean;
  /** Immediate tactical payoff applied to the live battlefield when completed. */
  tacticalReward?:
    | 'strip_enemy_resistance'
    | 'enemies_frightened_1'
    | 'pc_blessed'
    | 'disable_hazards'
    | 'enemy_boss_off_guard'
    /** The studied enemy takes −2 to AC and saves against the spells it is weak to. */
    | 'expose_spell_weakness';
  /** Optional session flag recorded on victory when completed. */
  setsFlagOnComplete?: string;
  /** Optional bonus loot added to encounter drops when completed. */
  bonusLoot?: { name: string; gpValue: number; description: string };
  /** Optional explicit battle-map objective/mechanism sprite override. */
  spriteId?: import('../../data/battleMapSpriteAtlas').BattleMapSpriteId;
  completionText: string;
}

export interface CombatEncounterData {
  /** Campaign variant: player ranged Strikes need and spend carried ammunition. Absent: always sufficient. */
  ammunitionTracking?: boolean;
  /** GM-authored fact: sapient, nonparticipating, nonassisting spectators observe the encounter. */
  hasSpectators?: boolean;
  /** Explicit natural wilderness location (not an indoor structure); no inference from terrain tiles or title. */
  naturalRegion?: RangerTerrain;
  id: string;
  title: string;
  /** GM's per-creature Weak/Elite choices (GM Core), keyed by enemy id. Unset creatures use the session subtier. */
  creatureTemplates?: Record<string, 'none' | 'weak' | 'elite'>;
  /** Enemies lie in wait: they roll Stealth for initiative and start undetected by PCs whose Perception DC they beat. */
  isAmbush?: boolean;
  /** GM's enemy tactics pressure. Unset means standard. */
  enemyDifficulty?: 'forgiving' | 'standard' | 'challenging';
  subtitle: string;
  severity: 'Low' | 'Moderate' | 'Severe' | 'Extreme';
  xpReward: number;
  description: string;
  gridWidth: number; // Standard Paizo Flip-Mat portrait = 24
  gridHeight: number; // Standard Paizo Flip-Mat portrait = 30
  ambientLight: LightLevel;
  lightSources?: MapLightSource[];
  darknessZones?: DarknessZone[];
  backgroundMapUrl?: string;
  terrainTiles: GridTile[];
  /** Individually placed ordinary objects, scoped to this encounter. */
  unattendedItems?: import('../../lib/rules/integration/unattendedItems').UnattendedItemPlacement[];
  pcSpawns: Array<{ x: number; y: number }>;
  /** At most this many heroes may take part; the player picks who before the fight. */
  maxHeroes?: number;
  enemies: EnemyStatblock[];
  /** Friends who fight beside the party this once. The game runs them; nothing they spend or suffer outlasts the fight. */
  guests?: import('../pf2e').CharacterSheet[];
  /** Creatures one of the enemies brings in by spending three actions. */
  calls?: CreatureCall[];
  /** The fight is won once this enemy falls, whoever else still stands. */
  decidedByEnemyId?: string;
  /** Levels of foes an ally drove off before the fight. They still earn their XP. */
  drivenOffLevels?: number[];
  lootDrops?: Array<{ name: string; gpValue: number; description: string; equipmentSourceId?: string }>;
  /** Optional secondary or alternative combat objectives active during this encounter. */
  objectives?: CombatObjective[];
  flagEffects?: Array<{
    flag: string;
    description: string;
    effectType:
      | 'enemies_off_guard_round1'
      | 'pc_bonus_initiative'
      | 'remove_construct_resistance'
      | 'pc_start_blessed'
      | 'enemy_reinforcement_removed';
  }>;
  /** Optional player-selected pre-combat battlefield modifications activated by world flags. */
  terrainModifications?: Array<{
    flag: string;
    label: string;
    description: string;
    tiles?: GridTile[];
    darknessZones?: DarknessZone[];
  }>;
  /** Optional per-character starting conditions projected by an Adventure Path module (e.g. awakened relics or boons). */
  partyStartingConditions?: Readonly<Record<string, readonly ConditionInstance[]>>;
  /** Optional per-character starting resistances projected by an Adventure Path module. */
  partyStartingResistances?: Readonly<Record<string, readonly { type: string; value: number }[]>>;
  /** Optional per-character active relic powers projected by an Adventure Path module for the combat action bar. */
  partyRelicPowers?: Readonly<Record<string, readonly {
    readonly id: string;
    readonly name: string;
    readonly keepsakeName: string;
    readonly actionCost: 1 | 2;
    readonly frequency: string;
    readonly targetKind: 'self' | 'ally' | 'enemy';
    readonly rangeFt: number;
    readonly summary: string;
    readonly mechanicalContract: string;
  }[]>>;
}

export type {CombatLogEntry,FloatingText,DefensiveReactionChoice,PendingReaction,PendingHeroReroll} from './combatPresentation';

export interface DiehardAcquisition {characterId:string;featId:string;slotLabel:string}
