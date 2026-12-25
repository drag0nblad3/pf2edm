import type { AdventurePathSubsystem, SubsystemActionResult } from '../../../lib/campaigns/apFramework/types';
import { evaluateDegreeOfSuccess } from '../../../lib/pf2eRules';
import { applyStudyIncrement, ensureCharacterAcademia, nextLogSerial } from './academia';
import type {
  Book6AncientsState,
  Book6AncientsSubsystemAction,
  Book6AspectId,
  Book6ClassmateShadowId,
  Book6DefenseZoneId,
  Book6DignitaryId,
  Book6KorideJudgment,
  Book6KorideShadowId,
  Book6LuckBeadId,
  Book6MaskFeatId,
  Book6RescueSiteId,
  Book6UnshadowedId,
  SunboughApState,
} from './types';

export interface Book6LuckBeadSpec {
  readonly id: Book6LuckBeadId;
  readonly name: string;
  readonly source: string;
  readonly effect: string;
  readonly onceOnly?: boolean;
}

export const BOOK6_LUCK_BEADS: readonly Book6LuckBeadSpec[] = [
  {
    id: 'sun-bead',
    name: 'Sun Bead (Coach Mafika’s Gift)',
    source: 'Grand Ceremony — gifted to every hero by Coach Mafika',
    effect: 'Once per day, gain +1 status bonus to a Perception or Initiative roll when defending Sunbough.',
  },
  {
    id: 'red-bead',
    name: 'Crimson Ceremony Bead',
    source: 'Grand Ceremony — succeed on the DC 28 House skill demonstration',
    effect: 'Once per day, treat a failed Perform or Diplomacy check in front of allies as a success.',
  },
  {
    id: 'crystal-bead',
    name: 'Crystal Bead of the Iobani',
    source: 'Building Bridges Luncheon — reach Influence 6 with Warder-Chief Mponda',
    effect: 'Once per day, gain resistance 10 to acid or mental damage against a single triggering effect.',
  },
  {
    id: 'leaf-bead',
    name: 'Verdant Leaf Bead of Osibura',
    source: 'Building Bridges Luncheon — reach Influence 6 with Oracle Umanja',
    effect: 'Once per day, restore 4d8+16 HP as a free action when dropping below half maximum HP.',
  },
  {
    id: 'golden-fate-bead',
    name: 'Golden Fate Bead (Norn Halaka)',
    source: 'Endless Table — stitched by Norn Halaka once all 8 Shadows are recovered',
    effect: 'Single-use mythic catalyst: shatters the Caustic Egg shell, returns the cohort at Level 20, and rerolls one doomed save.',
    onceOnly: true,
  },
];

export interface Book6DignitarySpec {
  readonly id: Book6DignitaryId;
  readonly name: string;
  readonly origin: string;
  readonly discoveryDc: number;
  readonly influenceDc: number;
  readonly bestSkills: readonly string[];
  readonly weakness: string;
  readonly resistance: string;
  readonly tier3Reward: string;
  readonly tier6Reward: string;
  readonly bonusBead?: Book6LuckBeadId;
}

export const BOOK6_DIGNITARIES: readonly Book6DignitarySpec[] = [
  {
    id: 'mayor-asani',
    name: 'Magistrate-Mayor Asani',
    origin: 'Kafira Civic Council (Book 2)',
    discoveryDc: 34,
    influenceDc: 36,
    bestSkills: ['Diplomacy', 'Society', 'Kafira Lore'],
    weakness: 'Recalling shared defense of Kafira’s canal wards grants +2 circumstance.',
    resistance: 'Brushing off civic duty raises the DC by +2.',
    tier3Reward: 'Kafira Chime-Ringer perimeter cordon & civic intelligence.',
    tier6Reward: 'Circlet of Persuasion (Major) + canal evacuation skiffs ready during The Unfurling.',
  },
  {
    id: 'father-heverin',
    name: 'Father Heverin Dagamba',
    origin: 'Julara Sanctuary (Book 3)',
    discoveryDc: 34,
    influenceDc: 36,
    bestSkills: ['Religion', 'Diplomacy', 'Warfare Lore'],
    weakness: 'Honoring the redeemed Oathbow & Julara’s dawn rebellion grants +2 circumstance.',
    resistance: 'Cynical pragmatism raises the DC by +2.',
    tier3Reward: 'Julara sanctuary clerics establish a field infirmary at Tireless Hall.',
    tier6Reward: 'Indestructible Shield + radiant blessing against acid during campus defense.',
  },
  {
    id: 'warder-mponda',
    name: 'Warder-Chief Mponda',
    origin: 'Iobani Gate-Wardens (Book 5)',
    discoveryDc: 36,
    influenceDc: 38,
    bestSkills: ['Athletics', 'Arcana', 'Intimidation'],
    weakness: 'Candor about Instructor Koride’s Caustic Egg theft earns +2 circumstance.',
    resistance: 'Hiding Koride’s wrongdoing raises the DC by +4.',
    tier3Reward: 'Iobani spellblade scouts guard the canal bridges.',
    tier6Reward: 'Azure Leopard Blade (+3 Greater Striking Greater Brilliant) + Crystal Bead.',
    bonusBead: 'crystal-bead',
  },
  {
    id: 'oracle-umanja',
    name: 'Oracle Umanja',
    origin: 'Golden City of Osibura (Book 4)',
    discoveryDc: 34,
    influenceDc: 36,
    bestSkills: ['Nature', 'Occultism', 'Diplomacy'],
    weakness: 'Sharing news of Elder Dimari’s sunlit roots at Sunbough grants +2 circumstance.',
    resistance: 'Treating Osibura’s isolation lightly raises the DC by +2.',
    tier3Reward: 'Osibura healing wards bolster campus sanctuaries.',
    tier6Reward: '8th-Rank Wand of Overflowing Life + Verdant Leaf Bead.',
    bonusBead: 'leaf-bead',
  },
];

export interface Book6UnshadowedSpec {
  readonly id: Book6UnshadowedId;
  readonly name: string;
  readonly location: string;
  readonly mercyXp: number;
  readonly summary: string;
}

export const BOOK6_UNSHADOWED_TARGETS: readonly Book6UnshadowedSpec[] = [
  {
    id: 'kweku',
    name: 'Unshadowed Kweku Talespin',
    location: 'Protea Pavilion Courtyard (B3)',
    mercyXp: 30,
    summary: 'Spire classmate & Monsoon Scribe fighting beside a Thorn Guardian without casting a shadow.',
  },
  {
    id: 'sadia',
    name: 'Unshadowed Sadia Omen',
    location: 'Protea Pavilion Storage (B4)',
    mercyXp: 30,
    summary: 'Cascade Weaver classmate shielded by an infatuated Sumbreiva beneath brass astrolabes.',
  },
  {
    id: 'kess',
    name: 'Unshadowed Kess Bonewhisper',
    location: 'Protea Pavilion Top Dome (B7)',
    mercyXp: 30,
    summary: 'Verdant Canopy necromancer classmate defending Koride atop the third-floor gallery.',
  },
  {
    id: 'torin',
    name: 'Unshadowed Torin Skyflame',
    location: 'Protea Pavilion Top Dome (B7)',
    mercyXp: 30,
    summary: 'Sunstorm Warden duelist fighting fiercely beside Kess to bar the Caustic Egg sanctum.',
  },
  {
    id: 'koride',
    name: 'Unshadowed Instructor Koride',
    location: 'Protea Pavilion Top Dome (B7–B8)',
    mercyXp: 40,
    summary: 'Sparing Koride grants a brief lucid whisper: approach the Caustic Egg with humility, not force!',
  },
];

export interface Book6KorideShadowSpec {
  readonly id: Book6KorideShadowId;
  readonly title: string;
  readonly landmark: string;
  readonly guardian: string;
}

export const BOOK6_KORIDE_SHADOWS: readonly Book6KorideShadowSpec[] = [
  {
    id: 'recognition',
    title: 'Shadow of Recognition',
    landmark: 'The Drum (D1–D3)',
    guardian: 'Regent Reverie & Alapolo Shadow-Dancers',
  },
  {
    id: 'ambition',
    title: 'Shadow of Ambition',
    landmark: 'Ash Desert · Golden Ring (E4)',
    guardian: 'Uncle Ember (Level 21)',
  },
  {
    id: 'erratic-nature',
    title: 'Shadow of Erratic Nature',
    landmark: 'Gourd Fortress · Royal Chamber (F4)',
    guardian: 'The Scarlet Queen (also holds all 4 Classmate Shadows & Staff of the Magi)',
  },
  {
    id: 'self-importance',
    title: 'Shadow of Self-Importance',
    landmark: 'Acid Lakeshore (G1–G2)',
    guardian: 'Norn Ravelthread & Acid-Lake Tarn Linnorm',
  },
];

export const BOOK6_CLASSMATE_SHADOWS: readonly {
  readonly id: Book6ClassmateShadowId;
  readonly name: string;
}[] = [
  { id: 'kweku', name: 'Kweku Talespin’s Shadow' },
  { id: 'sadia', name: 'Sadia Omen’s Shadow' },
  { id: 'kess', name: 'Kess Bonewhisper’s Shadow' },
  { id: 'torin', name: 'Torin Skyflame’s Shadow' },
];

export interface Book6MaskFeatSpec {
  readonly id: Book6MaskFeatId;
  readonly featName: string;
  readonly warriorName: string;
  readonly motif: string;
  readonly frequency: string;
  readonly summary: string;
}

export const BOOK6_MASK_FEATS: readonly Book6MaskFeatSpec[] = [
  {
    id: 'mask-of-black-heron',
    featName: 'Mask of the Black Heron',
    warriorName: 'First Sun-Warrior of Still Waters',
    motif: 'Black Heron',
    frequency: '1/hour (2 actions)',
    summary: 'Step through shadow-mist up to 60 feet and cast an empowered 9th-rank dispelling ward on arrival.',
  },
  {
    id: 'mask-of-ibis',
    featName: 'Mask of the Golden Ibis',
    warriorName: 'Sun-Warrior of Living Memory',
    motif: 'Golden Ibis',
    frequency: '1/day (Free Action)',
    summary: 'Recall any prepared or spontaneous spell of 8th rank or lower you already cast today without spending a slot.',
  },
  {
    id: 'mask-of-gold-elephant',
    featName: 'Mask of the Gold Elephant',
    warriorName: 'Sun-Warrior of Unbroken Stone',
    motif: 'Gold Elephant',
    frequency: '1/hour (Reaction)',
    summary: 'Grant yourself and every ally within 30 feet resistance 20 to all physical and acid damage until your next turn.',
  },
  {
    id: 'mask-of-sun-leopard',
    featName: 'Mask of the Sun-Leopard',
    warriorName: 'Sun-Warrior of Blazing Prowess',
    motif: 'Sun-Leopard',
    frequency: '1/10 minutes (2 actions)',
    summary: 'Stride twice with a 30-foot status speed bonus and unleash two precision Strikes with radiant solar flare (+4d6 fire/vitality).',
  },
  {
    id: 'mask-of-crimson-crane',
    featName: 'Mask of the Crimson Crane',
    warriorName: 'Sun-Warrior of Rising Winds',
    motif: 'Crimson Crane',
    frequency: '1/hour (1 action)',
    summary: 'Gain a 60-foot Fly Speed for 1 minute and automatically carry one willing ally safely out of hazardous terrain.',
  },
  {
    id: 'mask-of-river-croc',
    featName: 'Mask of the River Crocodile',
    warriorName: 'Sun-Warrior of Deep Patience',
    motif: 'River Crocodile',
    frequency: '1/10 minutes (Reaction)',
    summary: 'When an enemy misses you or fails a save against your spell, lock their limbs in spectral jaws (Immobilized & Off-Guard 1 round).',
  },
  {
    id: 'mask-of-monsoon-serpent',
    featName: 'Mask of the Monsoon Serpent',
    warriorName: 'Sun-Warrior of Cleansing Storms',
    motif: 'Monsoon Serpent',
    frequency: '1/hour (2 actions)',
    summary: 'Unleash a 60-foot cone of cleansing monsoon rain (12d8 electricity/bludgeoning) that neutralizes acid pools and restores 40 HP to allies.',
  },
  {
    id: 'mask-of-iron-hippo',
    featName: 'Mask of the Iron Hippo',
    warriorName: 'Sun-Warrior of the River Ward',
    motif: 'Iron Hippo',
    frequency: '1/day (Reaction)',
    summary: 'Negate a triggering lethal hit or critical hit against an adjacent ally, absorbing zero damage and pushing the attacker 20 feet back.',
  },
  {
    id: 'mask-of-dawn-hawk',
    featName: 'Mask of the Dawn Hawk',
    warriorName: 'Sun-Warrior of Piercing Sight',
    motif: 'Dawn Hawk',
    frequency: 'Constant + 1/hour (1 action)',
    summary: 'Constant 9th-rank Truesight; once per hour grant your entire cohort +2 status bonus to attack rolls and Evaluate Aspect checks for 1 minute.',
  },
  {
    id: 'mask-of-weaver-spider',
    featName: 'Mask of the Weaver Spider',
    warriorName: 'Sun-Warrior of Bound Fates',
    motif: 'Weaver Spider',
    frequency: '1/hour (2 actions)',
    summary: 'Spin golden fate-threads linking up to four allies within 60 feet so they share protective wards and swap positions as a single action.',
  },
];

export interface Book6RescueSiteSpec {
  readonly id: Book6RescueSiteId;
  readonly title: string;
  readonly leader: string;
  readonly onTimeOutcome: string;
  readonly delayedOutcome: string;
  readonly criticalOutcome: string;
}

export const BOOK6_RESCUE_SITES: readonly Book6RescueSiteSpec[] = [
  {
    id: 'interrupted-lesson',
    title: 'Interrupted Lesson (Acid Canal Island)',
    leader: 'Master Tahenka & 9 Slowed Initiates',
    onTimeOutcome: 'All 9 initiates and Master Tahenka escape unharmed before the acid tide crests!',
    delayedOutcome: 'Acid spray singes the shore — extra healing needed (unless Instructor Izenna was rescued first to airlift them!).',
    criticalOutcome: 'Island nearly submerged — urgent Level-20 teleportation/flight required to save every initiate!',
  },
  {
    id: 'the-diplomats',
    title: 'The Diplomats (Collapsing Guest Quarters)',
    leader: 'Instructor Izenna Mezitan & 4 Visiting Dignitaries',
    onTimeOutcome: 'Izenna & all 4 dignitaries escape intact — Izenna immediately flies to aid Master Tahenka’s students!',
    delayedOutcome: 'Collapsing roof injures two dignitaries before extraction; Izenna stays to triage them.',
    criticalOutcome: 'Heavy rubble pins the banquet gallery — intense Athletics/Arcana extraction under tremors!',
  },
  {
    id: 'mistrustful-quartermaster',
    title: 'Mistrustful Quartermaster (The Powderpile)',
    leader: 'Quartermaster Skrit & Tunde Osei’s Anti-Theft Disk',
    onTimeOutcome: 'Skrit calms down swiftly and hands over all 3 True Elixirs of Life!',
    delayedOutcome: 'One shelf shatters — Skrit still salvages 2 True Elixirs of Life for the cohort.',
    criticalOutcome: 'Anti-theft ward triggers amid falling crates — only 1 True Elixir of Life remains intact.',
  },
];

export interface Book6DefenseZoneSpec {
  readonly id: Book6DefenseZoneId;
  readonly code: string;
  readonly title: string;
  readonly allyLead: string;
  readonly threatSummary: string;
}

export const BOOK6_DEFENSE_ZONES: readonly Book6DefenseZoneSpec[] = [
  {
    id: 'greenhouse-rescue',
    code: 'H1–H4',
    title: 'Greenhouse Rescue (Shifting Greenhouse)',
    allyLead: 'Botanist Sela & 7 Trapped Initiates',
    threatSummary: 'Advancing Acid Pool (H2), Wereant Poisoners (H3), and an erupting Ironclad Annihilator Beetle (H1).',
  },
  {
    id: 'roof-and-sky',
    code: 'I1–I3',
    title: 'Across Roof and Sky (Predator Manor Gables)',
    allyLead: 'Master Potter Amadi & Mada’s Pterosaurs',
    threatSummary: 'Predator Leydroths and winged Wereant Disciples intercepting rooftop evacuees.',
  },
  {
    id: 'holding-the-line',
    code: 'J1–J2',
    title: 'Holding the Line (Central Promenade)',
    allyLead: 'Coach Mafika & Sunstorm Wardens',
    threatSummary: 'Wereant Sentinels and twin Hivebound Arboreals battering Mafika’s Wall of Force.',
  },
  {
    id: 'toppling-tower',
    code: 'K1–K3',
    title: 'Toppling Whistle Tower (12-Round Clock)',
    allyLead: 'High Sun-Warden Oyambe & Lore-Keeper Tunde Osei',
    threatSummary: 'Ironclad Annihilator gnawing the foundation + 3 Chromatic Oozes while sounding the alumni rally horn!',
  },
];

export interface Book6AspectSpec {
  readonly id: Book6AspectId;
  readonly name: string;
  readonly level: number;
  readonly evaluateDc: number;
  readonly keyWeakness: string;
  readonly flavor: string;
}

export const BOOK6_SOVEREIGN_ASPECTS: readonly Book6AspectSpec[] = [
  {
    id: 'hunger',
    name: 'Aspect of Hunger',
    level: 19,
    evaluateDc: 40,
    keyWeakness: 'Weakness 20 to Divine & Primal magic',
    flavor: 'Ravenous devouring echo that strips vitality unless checked by living magic.',
  },
  {
    id: 'insects',
    name: 'Aspect of Insects',
    level: 20,
    evaluateDc: 40,
    keyWeakness: 'Weakness 20 to Arcane & Occult magic',
    flavor: 'Chittering swarm-mind commanding legions of psychic mandibles across the shoreline.',
  },
  {
    id: 'immortality',
    name: 'Aspect of Immortality',
    level: 21,
    evaluateDc: 40,
    keyWeakness: 'Weakness 20 to Arcane & Primal magic',
    flavor: 'Tyrant’s refusal to die — feeds +100 HP whenever a rival Aspect falls!',
  },
];

export const BOOK6_CAMPAIGN_REPERCUSSIONS: readonly {
  readonly id: string;
  readonly region: string;
  readonly legacy: string;
}[] = [
  {
    id: 'rep-sunbough',
    region: 'Sunbough Collegium & Kafira',
    legacy: 'A rebuilt Sun-Warrior Hall carries the cohort’s names while the gentle Caustic Guardian guards the island canals.',
  },
  {
    id: 'rep-julara',
    region: 'Julara & The Drowned Reaches',
    legacy: 'Kituva flourishes under Scale-Lord treaties and Father Heverin’s sanctuary trains new border wardens.',
  },
  {
    id: 'rep-mzala-osibura',
    region: 'Mzala & Golden City of Osibura',
    legacy: 'Sol-King Wakena’s open-gate reforms endure while Elder Dimari’s sunlit saplings link Osibura and Sunbough.',
  },
  {
    id: 'rep-akitra',
    region: 'Akitra · Hall of Clarity & Selda',
    legacy: 'The Mind-Sages of Ashoka exchange stellar research across the peaceful Crimson Gate watched by the Iobani.',
  },
  {
    id: 'rep-koride',
    region: 'Instructor Koride’s Restitution',
    legacy: 'With her shadow stitched whole, contrite Koride accepts the Council of Five Houses’ sentence advised by the heroes.',
  },
];

export function createDefaultBook6State(): Book6AncientsState {
  return {
    ceremonyCompleted: false,
    warriorNames: {},
    earnedBeads: [],
    spentBeads: [],
    luncheonRound: 0,
    dignitaries: {
      'mayor-asani': { influence: 0, discovered: false, rewardClaimed: false },
      'father-heverin': { influence: 0, discovered: false, rewardClaimed: false },
      'warder-mponda': { influence: 0, discovered: false, rewardClaimed: false },
      'oracle-umanja': { influence: 0, discovered: false, rewardClaimed: false },
    },
    barbPeersRescued: [],
    driedProteasCollected: 0,
    unshadowedStatus: {
      kweku: 'pending',
      sadia: 'pending',
      kess: 'pending',
      torin: 'pending',
      koride: 'pending',
    },
    korideLucidWarningHeard: false,
    enteredEndlessTable: false,
    endlessTableResearchCount: 0,
    drumAssemblyVp: 0,
    drumDanceVp: 0,
    sandsailerBuilt: false,
    sandsailerHullIntegrity: 100,
    nyanjaCalmed: false,
    ishaWhiskersRestored: false,
    korideShadowsRecovered: [],
    classmateShadowsRecovered: [],
    ravelthreadEscaped: false,
    shadowsStitched: false,
    eggCrackedLevel20: false,
    chosenMaskFeats: {},
    rescueVisitOrder: [],
    defenseZonesCleared: [],
    whistleTowerDamageRounds: 0,
    alumniReinforcementsSummoned: false,
    circleWavesCleared: 0,
    circleSustainChecks: 0,
    rejuvenationCrownUsed: false,
    aspects: {
      hunger: { evaluated: false, critDebuffed: false, defeated: false, rivalHealsTriggered: 0 },
      insects: { evaluated: false, critDebuffed: false, defeated: false, rivalHealsTriggered: 0 },
      immortality: { evaluated: false, critDebuffed: false, defeated: false, rivalHealsTriggered: 0 },
    },
    sovereignMindPurged: false,
    korideJudgment: 'undecided',
    causticGuardianBorn: false,
    namedCampusHall: '',
    epilogueSealed: false,
  };
}

export function ensureBook6State(state: SunboughApState): Book6AncientsState {
  if (!state.book6) return createDefaultBook6State();
  const base = createDefaultBook6State();
  return {
    ...base,
    ...state.book6,
    dignitaries: { ...base.dignitaries, ...state.book6.dignitaries },
    unshadowedStatus: { ...base.unshadowedStatus, ...state.book6.unshadowedStatus },
    aspects: { ...base.aspects, ...state.book6.aspects },
  };
}

export function computeBook6Phase(b6: Book6AncientsState): string {
  if (b6.epilogueSealed) return 'Epilogue Sealed';
  if (b6.sovereignMindPurged) return 'Grand Campaign Epilogue';
  if (b6.circleWavesCleared >= 3 || b6.rejuvenationCrownUsed) return 'Mind of the Sovereign';
  if (b6.defenseZonesCleared.length > 0 || b6.rescueVisitOrder.length >= 3) return 'The Unfurling & Sun-Circle';
  if (b6.eggCrackedLevel20) return 'Level 20 Masks & Timed Rescues';
  if (b6.enteredEndlessTable) return 'The Endless Table';
  if (b6.barbPeersRescued.length > 0 || b6.ceremonyCompleted) return 'The Barb & Protea Pavilion';
  return 'Grand Ceremony & Luncheon';
}

export function computeMercySummary(b6: Book6AncientsState): {
  readonly sparedCount: number;
  readonly slainCount: number;
  readonly mercyBonusXp: number;
  readonly allSpared: boolean;
} {
  let sparedCount = 0;
  let slainCount = 0;
  let mercyBonusXp = 0;
  for (const target of BOOK6_UNSHADOWED_TARGETS) {
    const st = b6.unshadowedStatus[target.id];
    if (st === 'spared') {
      sparedCount += 1;
      mercyBonusXp += target.mercyXp;
    } else if (st === 'slain') {
      slainCount += 1;
    }
  }
  return {
    sparedCount,
    slainCount,
    mercyBonusXp,
    allSpared: sparedCount === BOOK6_UNSHADOWED_TARGETS.length,
  };
}

export function computeDignitaryTier(influence: number): {
  readonly tier: 0 | 3 | 6;
  readonly label: string;
} {
  if (influence >= 6) return { tier: 6, label: 'Tier 6 · Legendary Pact' };
  if (influence >= 3) return { tier: 3, label: 'Tier 3 · Allied Support' };
  return { tier: 0, label: 'Cordial Guest' };
}

export function computeEndlessTableShadowProgress(b6: Book6AncientsState): {
  readonly korideCount: number;
  readonly classmateCount: number;
  readonly totalRecovered: number;
  readonly readyToStitch: boolean;
} {
  const korideCount = b6.korideShadowsRecovered.length;
  const classmateCount = b6.classmateShadowsRecovered.length;
  return {
    korideCount,
    classmateCount,
    totalRecovered: korideCount + classmateCount,
    readyToStitch: korideCount >= 4 && classmateCount >= 4,
  };
}

export function computeComingLateConsequence(
  visitOrder: readonly Book6RescueSiteId[],
  siteId: Book6RescueSiteId,
): {
  readonly position: 0 | 1 | 2 | 3;
  readonly label: string;
  readonly outcome: string;
} {
  const spec = BOOK6_RESCUE_SITES.find((s) => s.id === siteId)!;
  const idx = visitOrder.indexOf(siteId);
  if (idx === -1) {
    return { position: 0, label: 'Unvisited', outcome: 'Distress flare burning — choose your sprint order!' };
  }
  const position = (idx + 1) as 1 | 2 | 3;
  if (position === 1) {
    return { position: 1, label: '1st · On Time', outcome: spec.onTimeOutcome };
  }
  if (position === 2) {
    return { position: 2, label: '2nd · Delayed', outcome: spec.delayedOutcome };
  }
  return { position: 3, label: '3rd · Critical Delay', outcome: spec.criticalOutcome };
}

export function computeWhistleTowerStatus(
  damageRounds: number,
  alumniSummoned: boolean,
): {
  readonly clampedRounds: number;
  readonly status: 'rallied' | 'intact' | 'strained' | 'toppled';
  readonly label: string;
} {
  const clampedRounds = Math.max(0, Math.min(12, damageRounds));
  if (alumniSummoned) {
    return {
      clampedRounds,
      status: 'rallied',
      label: 'Alumni Horn Sounded — Reinforcements Marching!',
    };
  }
  if (clampedRounds >= 12) {
    return {
      clampedRounds,
      status: 'toppled',
      label: 'Round 12/12 — Whistle Tower Toppled!',
    };
  }
  if (clampedRounds >= 8) {
    return {
      clampedRounds,
      status: 'strained',
      label: `Round ${clampedRounds}/12 — Critical Structural Cracking`,
    };
  }
  return {
    clampedRounds,
    status: 'intact',
    label: `Round ${clampedRounds}/12 — Tower Standing`,
  };
}

export function computeSovereignAspectStatus(b6: Book6AncientsState): {
  readonly defeatedCount: number;
  readonly remainingCount: number;
  readonly allDefeated: boolean;
} {
  const defeatedCount = BOOK6_SOVEREIGN_ASPECTS.filter((a) => b6.aspects[a.id].defeated).length;
  return {
    defeatedCount,
    remainingCount: 3 - defeatedCount,
    allDefeated: defeatedCount === 3,
  };
}

function appendLog(
  state: SunboughApState,
  idPrefix: string,
  summary: string,
  degree?: ReturnType<typeof evaluateDegreeOfSuccess>,
) {
  return [
    {
      id: `${idPrefix}-${nextLogSerial(state)}`,
      month: state.academicMonth,
      category: 'ancients' as const,
      summary,
      ...(degree ? { degree } : {}),
    },
    ...state.log,
  ].slice(0, 80);
}

export const book6AncientsSubsystem: AdventurePathSubsystem<
  SunboughApState,
  Book6AncientsSubsystemAction
> = {
  id: 'book6-ancients',
  name: 'Book 6 Shadows of the Sovereign Hive',
  description:
    'Tracks the Grand Ceremony & Beaded Bracelet, 4-Dignitary Building Bridges Luncheon, Barb & Protea Pavilion Unshadowed Mercy, Endless Table Shadows & Sandsailer, 10 Level-20 Masks of the Sun-Warriors feats, Coming Late timed rescues, The Unfurling & Whistle Tower clock, Sun-Circle 3-wave ritual, Mind of the Sovereign Aspects, and Grand Campaign Epilogue.',

  validateAction(state, action) {
    const b6 = ensureBook6State(state);
    if (action.type === 'SET_WARRIOR_NAME' && !action.warriorName.trim()) {
      return { ok: false, reason: 'Enter a legendary Sun-Warrior name before completing the Renaming Ritual.' };
    }
    if (action.type === 'TOGGLE_LUCK_BEAD' && !b6.earnedBeads.includes(action.beadId)) {
      return { ok: false, reason: `Luck bead "${action.beadId}" has not been earned yet.` };
    }
    if (action.type === 'STITCH_SHADOWS_AND_CRACK_EGG') {
      const progress = computeEndlessTableShadowProgress(b6);
      if (!progress.readyToStitch) {
        return {
          ok: false,
          reason: `Recover all 4 Koride Shadows (${progress.korideCount}/4) and all 4 Classmate Shadows (${progress.classmateCount}/4) before Halaka can stitch them.`,
        };
      }
    }
    if (action.type === 'SEAL_CAMPAIGN_EPILOGUE') {
      if (!b6.sovereignMindPurged) {
        return { ok: false, reason: 'Purge all three Aspects inside the Mind of the Sovereign before sealing the Campaign Epilogue.' };
      }
      if (!action.namedCampusHall.trim()) {
        return { ok: false, reason: 'Dedicate a rebuilt Sunbough Collegium hall name to seal the Epilogue.' };
      }
    }
    return { ok: true };
  },

  applyAction(state, action): SubsystemActionResult<SunboughApState> {
    const b6 = ensureBook6State(state);

    if (action.type === 'RUN_CEREMONY_DEMO') {
      const dc = 28;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegreeOfSuccess(action.d20, total, dc);
      const earned = new Set<Book6LuckBeadId>(b6.earnedBeads);
      earned.add('sun-bead');
      if (degree === 'success' || degree === 'criticalSuccess') {
        earned.add('red-bead');
      }
      const nextB6: Book6AncientsState = {
        ...b6,
        ceremonyCompleted: true,
        earnedBeads: Array.from(earned),
      };
      const summary =
        `${action.characterName} performed the Grand Ceremony skill demonstration (${total} vs DC ${dc}, ${degree}) — ` +
        (earned.has('red-bead')
          ? 'earned the Crimson Ceremony Bead and Coach Mafika’s Sun Bead!'
          : 'received Coach Mafika’s Sun Bead despite a tense stage slip.');
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-ceremony', summary, degree),
        },
        worldFlagsAdded: ['s20_ceremony_complete'],
        xpAwarded: degree === 'criticalSuccess' ? 40 : 30,
        logEntry: summary,
      };
    }

    if (action.type === 'SET_WARRIOR_NAME') {
      const cleaned = action.warriorName.trim();
      const nextB6: Book6AncientsState = {
        ...b6,
        warriorNames: { ...b6.warriorNames, [action.characterId]: cleaned },
      };
      const summary = `The First Sun-Mage sealed the Renaming Ritual: hero acclaimed as "${cleaned}" of the Sun-Warriors!`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-rename', summary),
        },
        worldFlagsAdded: ['s20_renaming_ritual_sealed'],
        logEntry: summary,
      };
    }

    if (action.type === 'TOGGLE_LUCK_BEAD') {
      const spent = new Set<Book6LuckBeadId>(b6.spentBeads);
      if (action.spent) spent.add(action.beadId);
      else spent.delete(action.beadId);
      const spec = BOOK6_LUCK_BEADS.find((b) => b.id === action.beadId);
      const summary = action.spent
        ? `Invoked ${spec?.name ?? action.beadId} on the Beaded Bracelet.`
        : `Restored ${spec?.name ?? action.beadId} status on the Beaded Bracelet.`;
      return {
        ok: true,
        state: {
          ...state,
          book6: { ...b6, spentBeads: Array.from(spent) },
          log: appendLog(state, 'b6-bead', summary),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'INFLUENCE_LUNCHEON_DIGNITARY') {
      const spec = BOOK6_DIGNITARIES.find((d) => d.id === action.dignitaryId)!;
      const current = b6.dignitaries[action.dignitaryId];
      const dc = action.mode === 'discover' ? spec.discoveryDc : spec.influenceDc;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegreeOfSuccess(action.d20, total, dc);
      const nextRound = action.advanceRound ? Math.min(4, b6.luncheonRound + 1) : b6.luncheonRound;

      if (action.mode === 'discover') {
        const discovered = current.discovered || degree === 'success' || degree === 'criticalSuccess';
        const nextB6: Book6AncientsState = {
          ...b6,
          luncheonRound: nextRound,
          dignitaries: {
            ...b6.dignitaries,
            [action.dignitaryId]: { ...current, discovered },
          },
        };
        const summary = discovered
          ? `${action.characterName} read ${spec.name} (${action.skill} ${total} vs DC ${dc}, ${degree}) — uncovered Weakness & Resistance!`
          : `${action.characterName} observed ${spec.name} (${action.skill} ${total} vs DC ${dc}, ${degree}) — no clear opening yet.`;
        return {
          ok: true,
          state: {
            ...state,
            bookNumber: 6,
            book6: nextB6,
            log: appendLog(state, 'b6-lunch-disc', summary, degree),
          },
          logEntry: summary,
        };
      }

      const delta =
        degree === 'criticalSuccess'
          ? 2
          : degree === 'success'
            ? 1
            : degree === 'criticalFailure'
              ? -1
              : 0;
      const nextInf = Math.max(0, Math.min(6, current.influence + delta));
      const newlyHitSix = nextInf >= 6 && !current.rewardClaimed;
      const earnedBeads = new Set<Book6LuckBeadId>(b6.earnedBeads);
      if (newlyHitSix && spec.bonusBead) {
        earnedBeads.add(spec.bonusBead);
      }

      const nextB6: Book6AncientsState = {
        ...b6,
        luncheonRound: nextRound,
        earnedBeads: Array.from(earnedBeads),
        dignitaries: {
          ...b6.dignitaries,
          [action.dignitaryId]: {
            ...current,
            influence: nextInf,
            rewardClaimed: current.rewardClaimed || newlyHitSix,
          },
        },
      };
      const summary =
        `${action.characterName} influenced ${spec.name} (${action.skill} ${total} vs DC ${dc}, ${degree}) — ` +
        `Influence ${nextInf}/6${newlyHitSix ? ` · Claimed: ${spec.tier6Reward}` : ''}.`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-lunch-inf', summary, degree),
        },
        worldFlagsAdded: newlyHitSix ? [`s20_dignitary_${action.dignitaryId.replace(/-/g, '_')}`] : undefined,
        xpAwarded: newlyHitSix ? 30 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'RESCUE_BARB_CLASSMATE') {
      const rescued = b6.barbPeersRescued.includes(action.peerId)
        ? b6.barbPeersRescued
        : [...b6.barbPeersRescued, action.peerId];
      const proteas = Math.min(3, rescued.length);
      const labelMap = {
        dario: 'Dario Cipher (A2, cleared Drained 3 & acid reaction)',
        ndali: 'Ndali Whisperbone & river-croc (A4, 4 Void Portals closed)',
        zahir: 'Zahir Slypaw (A5, freed from warded cage above Infused Ogre)',
      } as const;
      const summary = `Rescued ${labelMap[action.peerId]} in The Barb — dried protea #${proteas}/3 secured!`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: {
            ...b6,
            barbPeersRescued: rescued,
            driedProteasCollected: proteas,
          },
          log: appendLog(state, 'b6-barb', summary),
        },
        worldFlagsAdded: rescued.length === 3 ? ['s20_barb_all_rescued'] : undefined,
        xpAwarded: 30,
        logEntry: summary,
      };
    }

    if (action.type === 'RESOLVE_UNSHADOWED_ENCOUNTER') {
      const spec = BOOK6_UNSHADOWED_TARGETS.find((t) => t.id === action.targetId)!;
      const nextStatus = { ...b6.unshadowedStatus, [action.targetId]: action.outcome };
      const lucidWarning =
        b6.korideLucidWarningHeard || (action.targetId === 'koride' && action.outcome === 'spared');
      const nextB6: Book6AncientsState = {
        ...b6,
        unshadowedStatus: nextStatus,
        korideLucidWarningHeard: lucidWarning,
      };
      const mercy = computeMercySummary(nextB6);
      const summary =
        action.outcome === 'spared'
          ? `Spared ${spec.name} nonlethally (${mercy.sparedCount}/5 merciful · +${mercy.mercyBonusXp} Mercy XP)` +
            (action.targetId === 'koride' ? ' — Koride gasps her lucid warning: approach the Caustic Egg with humility!' : '.')
          : `Subdued ${spec.name} with lethal force inside Protea Pavilion.`;
      const flags: string[] = [];
      if (action.targetId === 'koride' && action.outcome === 'spared') flags.push('s20_koride_lucid_warning');
      if (mercy.sparedCount === 5) flags.push('s20_all_unshadowed_spared');
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-unshadowed', summary),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: action.outcome === 'spared' ? (action.targetId === 'koride' ? 40 : 30) : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'APPROACH_CAUSTIC_EGG') {
      const nextB6: Book6AncientsState = {
        ...b6,
        enteredEndlessTable: true,
      };
      const summary = action.withHumility
        ? 'Approached the Caustic Egg with open humility (B8) — its fable ward shrinks the cohort safely onto the Endless Table (Level 19)!'
        : 'Forced past the Caustic Egg’s ward (B8) — shrunk roughly onto the Endless Table with stinging venom burn (Level 19)!';
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-table-enter', summary),
        },
        worldFlagsAdded: ['s20_entered_endless_table'],
        logEntry: summary,
      };
    }

    if (action.type === 'PERFORM_ENDLESS_TABLE_RESEARCH') {
      const dc = 39;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegreeOfSuccess(action.d20, total, dc);
      const delta = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const currentChar = ensureCharacterAcademia(state, action.characterId);
      const effectiveLevel = Math.max(19, Math.min(20, action.characterLevel));
      const updatedChar = applyStudyIncrement(currentChar, 'primary', delta, effectiveLevel);
      const nextCount = b6.endlessTableResearchCount + 1;
      const summary =
        `${action.characterName} conducted Practical Research on the Endless Table (${total} vs DC ${dc}, ${degree})` +
        (delta > 0 ? ` — Primary Branch advanced to Level ${updatedChar.primaryLevel}!` : ' — fable logic slipped through their fingers.');
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          characters: { ...state.characters, [action.characterId]: updatedChar },
          book6: { ...b6, endlessTableResearchCount: nextCount },
          log: appendLog(state, 'b6-et-research', summary, degree),
        },
        worldFlagsAdded: updatedChar.primaryLevel >= 20 ? ['s21_branch_paragon_20'] : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_ENDLESS_TABLE_PROGRESS') {
      const korideShadows =
        action.recoverKorideShadow && !b6.korideShadowsRecovered.includes(action.recoverKorideShadow)
          ? [...b6.korideShadowsRecovered, action.recoverKorideShadow]
          : b6.korideShadowsRecovered;
      const classmateShadows: readonly Book6ClassmateShadowId[] = action.recoverAllClassmateShadows
        ? ['kweku', 'sadia', 'kess', 'torin']
        : b6.classmateShadowsRecovered;

      const nextB6: Book6AncientsState = {
        ...b6,
        drumAssemblyVp: Math.max(0, Math.min(5, b6.drumAssemblyVp + (action.drumAssemblyVpDelta ?? 0))),
        drumDanceVp: Math.max(0, Math.min(12, b6.drumDanceVp + (action.drumDanceVpDelta ?? 0))),
        sandsailerBuilt: action.sandsailerBuilt ?? b6.sandsailerBuilt,
        sandsailerHullIntegrity: Math.max(
          0,
          Math.min(100, b6.sandsailerHullIntegrity + (action.sandsailerHullDelta ?? 0)),
        ),
        nyanjaCalmed: action.nyanjaCalmed ?? b6.nyanjaCalmed,
        ishaWhiskersRestored: action.ishaWhiskersRestored ?? b6.ishaWhiskersRestored,
        korideShadowsRecovered: korideShadows,
        classmateShadowsRecovered: classmateShadows,
        ravelthreadEscaped: action.ravelthreadEscaped ?? b6.ravelthreadEscaped,
      };

      const flags: string[] = [];
      if (action.sandsailerBuilt) flags.push('s21_sandsailer_built');
      if (action.ishaWhiskersRestored) flags.push('s21_isha_whiskers_restored');
      if (action.recoverKorideShadow) {
        flags.push(`s21_shadow_${action.recoverKorideShadow.replace(/-/g, '_')}`);
      }
      if (action.recoverAllClassmateShadows) flags.push('s22_classmate_shadows_recovered');

      const progress = computeEndlessTableShadowProgress(nextB6);
      const summary =
        `Endless Table update — Shadows ${progress.totalRecovered}/8 (Koride ${progress.korideCount}/4 · Peers ${progress.classmateCount}/4), ` +
        `Sandsailer ${nextB6.sandsailerBuilt ? `${nextB6.sandsailerHullIntegrity}%` : 'Unbuilt'}, Isha Whiskers ${nextB6.ishaWhiskersRestored ? 'Restored' : 'Missing'}.`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-et', summary),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: action.ishaWhiskersRestored && !b6.ishaWhiskersRestored ? 60 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'STITCH_SHADOWS_AND_CRACK_EGG') {
      const earnedBeads = new Set<Book6LuckBeadId>(b6.earnedBeads);
      earnedBeads.add('golden-fate-bead');
      const nextB6: Book6AncientsState = {
        ...b6,
        earnedBeads: Array.from(earnedBeads),
        shadowsStitched: true,
        eggCrackedLevel20: true,
      };
      const summary =
        'Norn Halaka stitched all 8 recovered Shadows and presented Golden Fate Beads' +
        (action.beatRavelthreadAmbush ? ' after thwarting Ravelthread’s ambush' : '') +
        ' — touching the Caustic Egg shatters its shell, ejects the heroes at Level 20, and unlocks the Masks of the Sun-Warriors!';
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-stitch', summary),
        },
        worldFlagsAdded: ['s22_shadows_stitched', 's22_level20_awakened'],
        xpAwarded: 120,
        logEntry: summary,
      };
    }

    if (action.type === 'SELECT_MASK_FEAT') {
      const spec = BOOK6_MASK_FEATS.find((f) => f.id === action.maskFeatId)!;
      const nextB6: Book6AncientsState = {
        ...b6,
        chosenMaskFeats: { ...b6.chosenMaskFeats, [action.characterId]: action.maskFeatId },
      };
      const summary = `${action.characterName} awakened the Level-20 Mask Feat: ${spec.featName} (${spec.warriorName})!`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-mask20', summary),
        },
        worldFlagsAdded: ['s22_mask_feat_awakened'],
        logEntry: summary,
      };
    }

    if (action.type === 'RESOLVE_TIMED_RESCUE') {
      const order = b6.rescueVisitOrder.includes(action.siteId)
        ? b6.rescueVisitOrder
        : [...b6.rescueVisitOrder, action.siteId];
      const consequence = computeComingLateConsequence(order, action.siteId);
      const spec = BOOK6_RESCUE_SITES.find((s) => s.id === action.siteId)!;
      const summary = `Campus Rescue #${consequence.position}: ${spec.title} [${consequence.label}] — ${consequence.outcome}`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: { ...b6, rescueVisitOrder: order },
          log: appendLog(state, 'b6-rescue', summary),
        },
        worldFlagsAdded: order.length === 3 ? ['s22_all_timed_rescues_done'] : undefined,
        xpAwarded: 40,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_UNFURLING_DEFENSE') {
      const zones =
        action.clearZoneId && !b6.defenseZonesCleared.includes(action.clearZoneId)
          ? [...b6.defenseZonesCleared, action.clearZoneId]
          : b6.defenseZonesCleared;
      const towerRounds = Math.max(
        0,
        Math.min(12, b6.whistleTowerDamageRounds + (action.whistleTowerRoundsDelta ?? 0)),
      );
      const summoned = action.summonAlumni ? true : b6.alumniReinforcementsSummoned;
      const tower = computeWhistleTowerStatus(towerRounds, summoned);
      const flags: string[] = [];
      if (summoned) flags.push('s23_alumni_rallied');
      if (zones.length === 4) flags.push('s23_unfurling_cleared');
      const summary = `The Unfurling Defense — Zones cleared ${zones.length}/4 · Whistle Tower: ${tower.label}.`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: {
            ...b6,
            defenseZonesCleared: zones,
            whistleTowerDamageRounds: towerRounds,
            alumniReinforcementsSummoned: summoned,
          },
          log: appendLog(state, 'b6-unfurling', summary),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'ADVANCE_SUN_CIRCLE_RITUAL') {
      const nextWaves = action.waveCleared
        ? Math.max(b6.circleWavesCleared, action.waveCleared)
        : b6.circleWavesCleared;
      const nextSustains = b6.circleSustainChecks + (action.sustainCheckPassed ? 1 : 0);
      const crownUsed = action.useRejuvenationCrown ? true : b6.rejuvenationCrownUsed;
      const flags: string[] = [];
      if (nextWaves >= 3) flags.push('s23_circle_ritual_complete');
      if (crownUsed) flags.push('s23_rejuvenation_crown_used');
      const summary =
        `The Sun-Circle Containment Ritual — Waves cleared ${nextWaves}/3 (Sustains: ${nextSustains})` +
        (crownUsed ? ' · Experimental Rejuvenation Crown granted full night’s rest!' : '.');
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: {
            ...b6,
            circleWavesCleared: nextWaves,
            circleSustainChecks: nextSustains,
            rejuvenationCrownUsed: crownUsed,
          },
          log: appendLog(state, 'b6-circle', summary),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'EVALUATE_OR_DEFEAT_ASPECT') {
      const spec = BOOK6_SOVEREIGN_ASPECTS.find((a) => a.id === action.aspectId)!;
      const cur = b6.aspects[action.aspectId];

      if (action.mode === 'evaluate') {
        const d20 = action.d20 ?? 15;
        const mod = action.modifier ?? 30;
        const total = d20 + mod;
        const degree = evaluateDegreeOfSuccess(d20, total, spec.evaluateDc);
        const evaluated = cur.evaluated || degree === 'success' || degree === 'criticalSuccess';
        const critDebuffed = cur.critDebuffed || degree === 'criticalSuccess';
        const nextB6: Book6AncientsState = {
          ...b6,
          aspects: {
            ...b6.aspects,
            [action.aspectId]: { ...cur, evaluated, critDebuffed },
          },
        };
        const summary =
          `${action.characterName ?? 'Lead Scholar'} used Evaluate Aspect on ${spec.name} (${total} vs DC ${spec.evaluateDc}, ${degree}) — ` +
          (critDebuffed
            ? `Exposed ${spec.keyWeakness} AND inflicted -2 AC/saves!`
            : evaluated
              ? `Exposed Key Weakness: ${spec.keyWeakness}.`
              : 'psychic interference obscured its weakness.');
        return {
          ok: true,
          state: {
            ...state,
            bookNumber: 6,
            book6: nextB6,
            log: appendLog(state, 'b6-aspect-eval', summary, degree),
          },
          logEntry: summary,
        };
      }

      const nextAspects = { ...b6.aspects };
      nextAspects[action.aspectId] = { ...cur, defeated: true };
      const survivors: string[] = [];
      for (const other of BOOK6_SOVEREIGN_ASPECTS) {
        if (other.id !== action.aspectId && !nextAspects[other.id].defeated) {
          nextAspects[other.id] = {
            ...nextAspects[other.id],
            rivalHealsTriggered: nextAspects[other.id].rivalHealsTriggered + 1,
          };
          survivors.push(other.name);
        }
      }
      const allDefeated = BOOK6_SOVEREIGN_ASPECTS.every((a) => nextAspects[a.id].defeated);
      const nextB6: Book6AncientsState = {
        ...b6,
        aspects: nextAspects,
        sovereignMindPurged: allDefeated,
        causticGuardianBorn: allDefeated || b6.causticGuardianBorn,
      };
      const summary = allDefeated
        ? `Vanquished ${spec.name} — ALL THREE ASPECTS PURGED! The Sovereign’s malice shatters forever and the gentle Caustic Guardian is born!`
        : `Vanquished ${spec.name}! Surviving rival(s) [${survivors.join(', ')}] absorb its psychic fury and regain +100 HP each!`;
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: 6,
          book6: nextB6,
          log: appendLog(state, 'b6-aspect-kill', summary),
        },
        worldFlagsAdded: allDefeated
          ? ['s23_sovereign_mind_purged', 's23_caustic_guardian_born']
          : undefined,
        xpAwarded: allDefeated ? 160 : 40,
        logEntry: summary,
      };
    }

    const hall = action.namedCampusHall.trim();
    const judgmentLabel: Record<Exclude<Book6KorideJudgment, 'undecided'>, string> = {
      'enforced-sabbatical': 'Enforced Sabbatical & Supervised Restitution',
      'civic-restitution': 'Civic Restitution Rebuilding Sunbough & Kafira',
      'compassionate-leniency': 'Compassionate Leniency Under High Sun-Warden Oversight',
    };
    const nextB6: Book6AncientsState = {
      ...b6,
      korideJudgment: action.korideJudgment,
      namedCampusHall: hall,
      causticGuardianBorn: true,
      epilogueSealed: true,
    };
    const summary = `Grand Campaign Epilogue sealed! Koride’s sentence: ${judgmentLabel[action.korideJudgment]}. Dedicated "${hall}" at Sunbough Collegium — Canopy of a Thousand Voices complete!`;
    return {
      ok: true,
      state: {
        ...state,
        bookNumber: 6,
        book6: nextB6,
        log: appendLog(state, 'b6-epilogue', summary),
      },
      worldFlagsAdded: ['s23_book6_complete', 'sunbough_ap_complete'],
      logEntry: summary,
    };
  },

  summarize(state) {
    const b6 = ensureBook6State(state);
    const mercy = computeMercySummary(b6);
    const shadows = computeEndlessTableShadowProgress(b6);
    const aspects = computeSovereignAspectStatus(b6);
    return [
      { label: 'Book 6 Phase', value: computeBook6Phase(b6) },
      { label: 'Unshadowed Mercy', value: `${mercy.sparedCount}/5` },
      { label: 'Shadows Recovered', value: `${shadows.totalRecovered}/8` },
      { label: 'Aspects Purged', value: `${aspects.defeatedCount}/3` },
    ];
  },
};
