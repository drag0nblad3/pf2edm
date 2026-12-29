import type { AdventurePathSubsystem, SubsystemActionResult } from '../../../lib/campaigns/apFramework/types';
import type { DegreeOfSuccess } from '../../../types/pf2e';
import { resolvePf2eRitual } from '../../../lib/rules/exploration/rituals';
import { nextLogSerial, withLogEntry } from './academia';
import type {
  Book5BoardingTier,
  Book5IobaniAttitude,
  Book5IobaniGiftId,
  Book5PrepTopicId,
  Book5RaceLegId,
  Book5RaceLegRecord,
  Book5RedHorizonState,
  Book5RedHorizonSubsystemAction,
  Book5SeldaDistrictId,
  Book5SemesterEventId,
  SunboughApState,
} from './types';

/**
 * Book 5: Doorway to the Red Horizon (Levels 15–18, Sessions 16–19).
 *
 * Full-depth subsystems for Canopy of a Thousand Voices Book 5:
 * - Preparatory Research (3 topics, 2 RP max each, 30 XP per mastered topic)
 * - 9 Faculty Semester Events (including 3-phase Airship Test Flight & Pranksters Seminar)
 * - Iobani Wardens Diplomacy & Relic Gifts (+2 circumstance per gift, max +8)
 * - Cathedral of the Hollow & Arch-Lich Dwandor Soul-Page tracking
 * - Akitra (Red Horizon) Environment, Hall of Clarity Wards & 3-District Selda Intel (0–15 RP)
 * - Selda Crime Feud (Skartik / Tan-Takna / Brokered Truce) & Sand-Skimmer Fleet
 * - 4-Leg Sand-Skimmer Pursuit (14 days Fuel, Speed Boosts, 0–32 Racing Points -> Boarding Tier)
 * - The Mandibles of Ruin Airship High Alert Clock, Chitin Queen Liberation & First Sun-Mage Pact
 *
 * Zero Paizo Product Identity.
 */

export interface Book5PrepTopicSpec {
  readonly id: Book5PrepTopicId;
  readonly title: string;
  readonly loreDc: number;
  readonly standardDc: number;
  readonly skills: readonly string[];
  readonly maxRp: number;
  readonly summary: string;
  readonly tier1Unlock: string;
  readonly tier2Unlock: string;
}

export const BOOK5_PREP_TOPICS: readonly Book5PrepTopicSpec[] = [
  {
    id: 'crimson-gate',
    title: 'The Crimson Gate',
    loreDc: 34,
    standardDc: 36,
    skills: ['Academia Lore', 'Library Lore', 'Religion'],
    maxRp: 2,
    summary:
      'Trace ancient Magaambya chronicles linking six magnetic crimson monoliths to Old-Mage Jatembe’s final planar crossing.',
    tier1Unlock: '1 RP: Maps the ancient highland plateau and confirms the monoliths open only during a synchronized planetary conjunction ritual.',
    tier2Unlock: '2 RP: Reveals the exact attunement cadence for the Rite of the Crimson Gate (+2 circumstance to open the portal) + 30 XP.',
  },
  {
    id: 'iobani-wardens',
    title: 'The Iobani Wardens',
    loreDc: 25,
    standardDc: 27,
    skills: ['Academia Lore', 'Library Lore', 'Arcana'],
    maxRp: 2,
    summary:
      'Research the secretive magus-clan descended from Old-Mage Jatembe’s Ten Warriors who swore to guard the Crimson Gate.',
    tier1Unlock: '1 RP: Confirms the Iobani distrust outsiders after a Collegium scholar stole a priceless containment relic years ago.',
    tier2Unlock: '2 RP: Reveals the Iobani revere authentic Ten Magic Warriors relics—each genuine gift grants +2 circumstance to Diplomacy (max +8) + 30 XP.',
  },
  {
    id: 'biting-swarms',
    title: 'The Sovereign of Biting Swarms',
    loreDc: 32,
    standardDc: 34,
    skills: ['Academia Lore', 'Library Lore', 'Occultism'],
    maxRp: 2,
    summary:
      'Uncover suppressed treatises on the ancient insect-sorcerer rival who drove Old-Mage Jatembe beyond the world 250 years ago.',
    tier1Unlock: '1 RP: Identifies the Sovereign as an immortal hive-sorcerer whose body is woven from millions of venomous stinging ants.',
    tier2Unlock: '2 RP: Exposes the Discorporate weakness—area damage at 0 HP is essential to prevent the Sovereign from reforming + 30 XP.',
  },
];

export interface Book5SemesterEventSpec {
  readonly id: Book5SemesterEventId;
  readonly title: string;
  readonly faculty: string;
  readonly kind: 'combat' | 'social' | 'subsystem';
  readonly xpReward: number;
  readonly rewardNote: string;
  readonly summary: string;
}

export const BOOK5_SEMESTER_EVENTS: readonly Book5SemesterEventSpec[] = [
  {
    id: 'diplomatic-dilemma',
    title: 'A Diplomatic Dilemma',
    faculty: 'Lore-Keeper Asunna',
    kind: 'combat',
    xpReward: 80,
    rewardNote: 'Gorget of the Primal Roar (Iobani Relic Gift #1)',
    summary: 'Sovereign dragon Raido-Kaan arrives demanding the central Soulkeeping Scepter shard; parley cleanly or duel in the courtyard.',
  },
  {
    id: 'disruptive-admirers',
    title: 'Disruptive Admirers',
    faculty: 'Instructor Izenna Mezitan',
    kind: 'social',
    xpReward: 30,
    rewardNote: 'Fey goodwill & Izenna’s expedition support',
    summary: 'Six starry-eyed pixie admirers sneak into Izenna’s quarters to watch him work; guide them gently without breaking their hearts.',
  },
  {
    id: 'riverbank-field-trip',
    title: 'An Impromptu Field Trip',
    faculty: 'Instructor Koride',
    kind: 'combat',
    xpReward: 60,
    rewardNote: 'Rare river-behemoth samples & Koride tension clue',
    summary: 'An entomology trip to a dead river behemoth turns lethal when a living behemoth claims the riverbank carcass.',
  },
  {
    id: 'assistant-summoner',
    title: 'Assistant Summoner Duty',
    faculty: 'Instructor Leseda',
    kind: 'social',
    xpReward: 60,
    rewardNote: 'Celestial musician favor & campus acclaim',
    summary: 'Conduct a backstage planar summons for a celestial bard before the evening conservatory concert—or perform the opening act yourselves!',
  },
  {
    id: 'kafira-noodles',
    title: 'Nantambu Noodle Bombs',
    faculty: 'Coach Mafika',
    kind: 'combat',
    xpReward: 90,
    rewardNote: 'Boots of Speed + 30 XP zero-casualty bonus',
    summary: 'Defuse three rigged alchemical noodle carts before their 4/7/10-day timers blow and defeat four scheming Gimmerlings.',
  },
  {
    id: 'pollen-for-paintings',
    title: 'Pollen for Paintings',
    faculty: 'Lore-Keeper Nhyra',
    kind: 'combat',
    xpReward: 60,
    rewardNote: '3,000 gp Masterwork Cohort Portrait',
    summary: 'Harvest two vials of rare viper-vine pollen from a deep canopy clearing to authenticate a priceless Riverlands masterpiece.',
  },
  {
    id: 'first-flight',
    title: 'First Flight (Airship Trial)',
    faculty: 'Master Tahenka & Torin Skyflame',
    kind: 'subsystem',
    xpReward: 80,
    rewardNote: 'Airship naming rights + Hawk Boat Feather Token + Free Driving Lore',
    summary: 'Pilot Magaambya’s prototype airship across Takeoff, Flight, and Landing checks (≥11 Flight Points wins naming rights).',
  },
  {
    id: 'pranksters-in-peril',
    title: 'Pranksters in Peril Seminar',
    faculty: 'Lore-Keeper Tunde Osei',
    kind: 'subsystem',
    xpReward: 60,
    rewardNote: 'Essays of the Ten Warriors (Iobani Relic Gift #2)',
    summary: 'Lead a guest-speaker seminar for prankster conversants Travino, Nahaja, Blen & Bura (≥3 Lesson Points earns the Essays).',
  },
  {
    id: 'prism-divination',
    title: 'Prism-Divination Ritual',
    faculty: 'Lecturer Zuman',
    kind: 'subsystem',
    xpReward: 60,
    rewardNote: 'Queen Sorsha of the Rune-Spire recognizes the cohort',
    summary: 'Channel an experimental prismatic scrying rite (≥3 Ritual Points) that briefly contacts Queen Sorsha in the distant north.',
  },
];

export interface Book5IobaniGiftSpec {
  readonly id: Book5IobaniGiftId;
  readonly name: string;
  readonly source: string;
  readonly bonus: number;
}

export const BOOK5_IOBANI_RELIC_GIFTS: readonly Book5IobaniGiftSpec[] = [
  {
    id: 'primal-roar-gorget',
    name: 'Gorget of the Primal Roar',
    source: 'Diplomatic Dilemma (Raido-Kaan)',
    bonus: 2,
  },
  {
    id: 'essays-of-the-ten',
    name: 'Essays of the Ten Warriors',
    source: 'Pranksters in Peril Seminar',
    bonus: 2,
  },
  {
    id: 'sun-temple-chronicle',
    name: 'Osibu Golden-Leaf Chronicle',
    source: 'Book 4 Diplomatic Archives',
    bonus: 2,
  },
  {
    id: 'warrior-mask-rubbing',
    name: 'Old-Mage Jatembe Mask Rubbing',
    source: 'Magaambya Tree-Stump Vault',
    bonus: 2,
  },
];

export interface Book5SeldaDistrictSpec {
  readonly id: Book5SeldaDistrictId;
  readonly title: string;
  readonly dc: number;
  readonly skills: readonly string[];
  readonly maxRp: number;
  readonly summary: string;
}

export const BOOK5_SELDA_DISTRICTS: readonly Book5SeldaDistrictSpec[] = [
  {
    id: 'industrial',
    title: 'Industrial Foundry Quarter',
    dc: 34,
    skills: ['Crafting', 'Diplomacy', 'Society'],
    maxRp: 5,
    summary: 'Interview scrap-mechanics supplying hull plates and fuel cells to the crimson airship.',
  },
  {
    id: 'residential',
    title: 'Dust-Terrace Residential Ward',
    dc: 35,
    skills: ['Diplomacy', 'Deception', 'Stealth'],
    maxRp: 5,
    summary: 'Track off-duty mercenaries and runaway laborers who fled the Crimson Devotees’ airship dock.',
  },
  {
    id: 'trade',
    title: 'Red-Sand Trade Bazaar',
    dc: 34,
    skills: ['Diplomacy', 'Perception', 'Mercantile Lore'],
    maxRp: 5,
    summary: 'Audit caravan manifests and black-market water charters bound for the Chitin Hivelands.',
  },
];

export interface Book5RaceLegSpec {
  readonly id: Book5RaceLegId;
  readonly legNumber: 1 | 2 | 3 | 4;
  readonly title: string;
  readonly drivingDc: number;
  readonly regionalDc: number;
  readonly regionalSkills: readonly string[];
  readonly ambushLabel: string;
  readonly summary: string;
}

export const BOOK5_RACE_LEGS: readonly Book5RaceLegSpec[] = [
  {
    id: 'red-waste',
    legNumber: 1,
    title: 'Leg 1 · The Red Waste',
    drivingDc: 30,
    regionalDc: 35,
    regionalSkills: ['Crafting', 'Survival', 'Nature'],
    ambushLabel: 'Great Sand-Worm (Moderate 17)',
    summary: 'Shattered ochre dunes trembling with subterranean worm-tunnels outside Selda.',
  },
  {
    id: 'scarlet-chasm',
    legNumber: 2,
    title: 'Leg 2 · Scarlet Chasm',
    drivingDc: 30,
    regionalDc: 36,
    regionalSkills: ['Acrobatics', 'Arcana', 'Perception'],
    ambushLabel: 'Akitran Skulltaker (Moderate 17)',
    summary: 'Razor-rimmed canyon bridges haunted by a towering bone-crowned desert predator.',
  },
  {
    id: 'ikesha-badlands',
    legNumber: 3,
    title: 'Leg 3 · Ikesha Badlands',
    drivingDc: 30,
    regionalDc: 35,
    regionalSkills: ['Athletics', 'Intimidation', 'Survival'],
    ambushLabel: 'Six Ancient Riveners (Moderate 17)',
    summary: 'Jagged basalt flats patrolled by territorial armored lizard-raiders.',
  },
  {
    id: 'chitin-hivelands',
    legNumber: 4,
    title: 'Leg 4 · Chitin Hivelands',
    drivingDc: 30,
    regionalDc: 36,
    regionalSkills: ['Arcana', 'Stealth', 'Occultism'],
    ambushLabel: 'Three Insectoid Mageslayers (Moderate 17)',
    summary: 'Spire-studded red mesas beneath the hovering shadow of The Mandibles of Ruin.',
  },
];

const ATTITUDE_LADDER: readonly Book5IobaniAttitude[] = [
  'Hostile',
  'Unfriendly',
  'Indifferent',
  'Friendly',
  'Helpful',
];

function evaluateDegree(d20: number, total: number, dc: number): DegreeOfSuccess {
  let step: number;
  if (total >= dc + 10) step = 3;
  else if (total >= dc) step = 2;
  else if (total <= dc - 10) step = 0;
  else step = 1;

  if (d20 === 20) step = Math.min(3, step + 1);
  if (d20 === 1) step = Math.max(0, step - 1);

  if (step === 3) return 'criticalSuccess';
  if (step === 2) return 'success';
  if (step === 1) return 'failure';
  return 'criticalFailure';
}

const INITIAL_LEG: Book5RaceLegRecord = {
  completed: false,
  racingPoints: 0,
  daysSpent: 0,
  speedBoostUsed: false,
  combatBypassed: false,
};

export function createInitialBook5State(): Book5RedHorizonState {
  return {
    prepResearch: {
      'crimson-gate': 0,
      'iobani-wardens': 0,
      'biting-swarms': 0,
    },
    drivingLoreRetrained: false,
    semesterEventsCompleted: [],
    flightPhasesCompleted: 0,
    flightPoints: 0,
    airshipName: 'Magaambya Dawn-Skimmer',
    seminarLessonPoints: 0,
    prismRitualPoints: 0,
    queenSorshaContacted: false,
    noodleCartsDisarmed: 0,
    iobaniAttitude: 'Unfriendly',
    iobaniRelicGifts: [],
    korideTheftRevealed: false,
    demilichTestPassed: false,
    tollvenFreed: false,
    taonorOutcome: 'unresolved',
    dwandorDefeated: false,
    dwandorSoulPageDestroyed: false,
    cathedralCleared: false,
    gateOpened: false,
    akitraAcclimated: false,
    clarityWardsCleared: 0,
    echoesFreed: false,
    seldaResearch: {
      industrial: 0,
      residential: 0,
      trade: 0,
    },
    prisonerIdentityRevealed: false,
    seldaResolution: 'unresolved',
    sandSkimmersOwned: 0,
    fuelDaysRemaining: 14,
    raceLegs: {
      'red-waste': INITIAL_LEG,
      'scarlet-chasm': INITIAL_LEG,
      'ikesha-badlands': INITIAL_LEG,
      'chitin-hivelands': INITIAL_LEG,
    },
    airshipBoardingTier: 'pending',
    highAlertActive: false,
    alertReinforcementMinutes: 0,
    labSabotageDiscovered: false,
    rejuvenationPodsUsed: false,
    firstSunMagePact: false,
    chitinQueenFreed: false,
    sovereignDefeated: false,
    returnedToSunbough: false,
  };
}

export function ensureBook5State(state: SunboughApState): Book5RedHorizonState {
  if (!state.book5) return createInitialBook5State();
  const base = createInitialBook5State();
  return {
    ...base,
    ...state.book5,
    prepResearch: { ...base.prepResearch, ...state.book5.prepResearch },
    seldaResearch: { ...base.seldaResearch, ...state.book5.seldaResearch },
    raceLegs: { ...base.raceLegs, ...state.book5.raceLegs },
  };
}

export function computeTotalPrepRp(b5: Book5RedHorizonState): number {
  return (
    b5.prepResearch['crimson-gate'] +
    b5.prepResearch['iobani-wardens'] +
    b5.prepResearch['biting-swarms']
  );
}

export function computeIobaniGiftBonus(b5: Book5RedHorizonState): number {
  return Math.min(8, b5.iobaniRelicGifts.length * 2);
}

export function computeFlightOutcome(flightPoints: number): {
  readonly tier: 'crash' | 'steady' | 'ace';
  readonly label: string;
  readonly xp: number;
} {
  if (flightPoints <= 0) {
    return {
      tier: 'crash',
      label: 'Rough Crash Landing (10d6 bludgeoning, DC 30 basic Reflex)',
      xp: 0,
    };
  }
  if (flightPoints <= 10) {
    return {
      tier: 'steady',
      label: 'Steady Maiden Flight (Safe touchdown + Hawk Boat Feather Token)',
      xp: 30,
    };
  }
  return {
    tier: 'ace',
    label: 'Ace Maiden Flight (Airship Naming Rights + Hawk Boat Feather Token!)',
    xp: 80,
  };
}

export function computeTotalSeldaRp(b5: Book5RedHorizonState): number {
  return (
    b5.seldaResearch.industrial +
    b5.seldaResearch.residential +
    b5.seldaResearch.trade
  );
}

export function computeSeldaIntelTier(totalRp: number): {
  readonly tier: number;
  readonly label: string;
} {
  if (totalRp >= 15) {
    return {
      tier: 5,
      label: 'Tier 5 (15 RP) · Confirmed: Lone Elder Prisoner in the Airship Brig (Old-Mage Jatembe!)',
    };
  }
  if (totalRp >= 12) {
    return {
      tier: 4,
      label: 'Tier 4 (12 RP) · Exposed Soulshredder Cannon deck layout & hive-queen hatchery',
    };
  }
  if (totalRp >= 9) {
    return {
      tier: 3,
      label: 'Tier 3 (9 RP) · Mapped Crimson Devotee supply drops & Chitin Hivelands mooring',
    };
  }
  if (totalRp >= 6) {
    return {
      tier: 2,
      label: 'Tier 2 (6 RP) · Verified airship launches from the Hivelands in ~14 days',
    };
  }
  if (totalRp >= 3) {
    return {
      tier: 1,
      label: 'Tier 1 (3 RP) · Identified Boss Skartik & Tan-Takna as the only Sand-Skimmer brokers',
    };
  }
  return {
    tier: 0,
    label: 'Tier 0 · Gather 3+ Research Points across Selda’s three districts',
  };
}

export function computeTotalRacePoints(b5: Book5RedHorizonState): number {
  return (
    b5.raceLegs['red-waste'].racingPoints +
    b5.raceLegs['scarlet-chasm'].racingPoints +
    b5.raceLegs['ikesha-badlands'].racingPoints +
    b5.raceLegs['chitin-hivelands'].racingPoints
  );
}

export function computeBoardingTier(totalRacingPoints: number): {
  readonly tier: Exclude<Book5BoardingTier, 'pending'>;
  readonly label: string;
  readonly startsHighAlert: boolean;
} {
  if (totalRacingPoints >= 20) {
    return {
      tier: 'unnoticed-choice',
      label: '20–32 RP · Unnoticed Boarding (Choose D1 Quarterdeck, D2 Main Deck, or D3 Forecastle!)',
      startsHighAlert: false,
    };
  }
  if (totalRacingPoints >= 10) {
    return {
      tier: 'unnoticed-main-deck',
      label: '10–19 RP · Unnoticed Boarding onto D2 Main Deck',
      startsHighAlert: false,
    };
  }
  if (totalRacingPoints >= 1) {
    return {
      tier: 'high-alert-main-deck',
      label: '1–9 RP · Spotted on Approach! Boarding D2 Main Deck under High Alert',
      startsHighAlert: true,
    };
  }
  return {
    tier: 'cliffside-intercept',
    label: '≤0 RP · Ship Pulls Off Cliff under High Alert (Requires Flight/Teleport or 4 Mageslayer Intercept)',
    startsHighAlert: true,
  };
}

export function computeAlertReinforcementWaves(
  alertMinutes: number,
  queenFreed: boolean,
): {
  readonly wavesSpawned: number;
  readonly mageslayersMatured: number;
  readonly statusLabel: string;
} {
  if (queenFreed) {
    return {
      wavesSpawned: 0,
      mageslayersMatured: 0,
      statusLabel: 'Chitin Queen Freed — Reinforcements Halted (All enemy formians Sickened 2 & Slowed 1!)',
    };
  }
  const wavesSpawned = Math.floor(Math.max(0, alertMinutes) / 30);
  const mageslayersMatured = wavesSpawned * 3;
  return {
    wavesSpawned,
    mageslayersMatured,
    statusLabel:
      wavesSpawned === 0
        ? `Alert Clock ${alertMinutes % 30}/30 min — Next wave (3 Mageslayers) in ${30 - (alertMinutes % 30)} min`
        : `${wavesSpawned} Hive Wave${wavesSpawned > 1 ? 's' : ''} Matured (${mageslayersMatured} Mageslayers) · Next in ${30 - (alertMinutes % 30)} min`,
  };
}

export const book5RedHorizonSubsystem: AdventurePathSubsystem<
  SunboughApState,
  Book5RedHorizonSubsystemAction
> = {
  id: 'book5-red-horizon',
  name: 'Red Star Expedition (Book 5)',
  description:
    'Book 5 faculty semester events, preparatory research, Airship Test Flight, Iobani diplomacy, Cathedral soul-page tracking, Akiton & Selda intel, 4-leg Sand-Skimmer pursuit, and Mandibles of Ruin alert mechanics.',
  validateAction(state, action) {
    const b5 = ensureBook5State(state);
    if (action.type === 'LOG_PREP_RESEARCH') {
      const spec = BOOK5_PREP_TOPICS.find((t) => t.id === action.topicId);
      if (!spec) return { ok: false, reason: `Unknown preparatory topic "${action.topicId}".` };
      if (b5.prepResearch[action.topicId] >= spec.maxRp) {
        return { ok: false, reason: `${spec.title} is already fully researched (${spec.maxRp}/${spec.maxRp} RP).` };
      }
    }
    if (action.type === 'PRESENT_IOBANI_GIFT') {
      if (b5.iobaniRelicGifts.includes(action.giftId)) {
        return { ok: false, reason: 'That Ten Magic Warriors relic has already been presented to Warder-Chief Mponda.' };
      }
      if (b5.iobaniRelicGifts.length >= 4) {
        return { ok: false, reason: 'Maximum of 4 Ten Magic Warriors relic gifts (+8 circumstance) already presented.' };
      }
    }
    if (action.type === 'RUN_RACE_LEG' && action.useSpeedBoost && b5.fuelDaysRemaining < 1) {
      return { ok: false, reason: 'No Sand-Skimmer fuel days remaining to trigger a Speed Boost.' };
    }
    if (action.type === 'NAME_AIRSHIP' && !action.name.trim()) {
      return { ok: false, reason: 'Enter a non-empty name for the Collegium airship.' };
    }
    return { ok: true };
  },
  applyAction(state, action): SubsystemActionResult<SunboughApState> {
    const b5 = ensureBook5State(state);

    if (action.type === 'LOG_PREP_RESEARCH') {
      const spec = BOOK5_PREP_TOPICS.find((t) => t.id === action.topicId)!;
      const dc = action.useLoreDc ? spec.loreDc : spec.standardDc;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegree(action.d20, total, dc);
      const gain = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const prev = b5.prepResearch[action.topicId];
      const next = Math.min(spec.maxRp, prev + gain);
      const masteredNow = prev < spec.maxRp && next >= spec.maxRp;
      const nextPrep = { ...b5.prepResearch, [action.topicId]: next };
      const allMastered =
        nextPrep['crimson-gate'] >= 2 &&
        nextPrep['iobani-wardens'] >= 2 &&
        nextPrep['biting-swarms'] >= 2;

      const summary =
        `${action.characterName} researched ${spec.title} (${action.skill} ${total} vs DC ${dc}, ${degree}): ` +
        `${prev} → ${next}/${spec.maxRp} RP` +
        (masteredNow ? ' — Topic mastered (+30 XP)!' : '.');

      const flags: string[] = [];
      if (masteredNow) flags.push(`s16_prep_${action.topicId}_mastered`);
      if (allMastered) flags.push('s16_all_prep_research_complete');

      return {
        ok: true,
        state: {
          ...state,
          bookNumber: Math.max(state.bookNumber, 5) as SunboughApState['bookNumber'],
          book5: { ...b5, prepResearch: nextPrep },
          log: withLogEntry(state, { id: `b5-prep-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: masteredNow ? 30 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'RETRAIN_DRIVING_LORE') {
      const summary = `${action.characterName} completed subsidized Driving Lore retraining with Master Tahenka & Torin Skyflame’s airship workshop (0 gp cost).`;
      return {
        ok: true,
        state: {
          ...state,
          book5: { ...b5, drivingLoreRetrained: true },
          log: withLogEntry(state, { id: `b5-drive-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary }, 60),
        },
        worldFlagsAdded: ['s16_driving_lore_retrained'],
        logEntry: summary,
      };
    }

    if (action.type === 'COMPLETE_SEMESTER_EVENT') {
      const spec = BOOK5_SEMESTER_EVENTS.find((e) => e.id === action.eventId)!;
      const already = b5.semesterEventsCompleted.includes(action.eventId);
      const nextEvents = already
        ? b5.semesterEventsCompleted
        : [...b5.semesterEventsCompleted, action.eventId];
      const nextCarts =
        action.eventId === 'kafira-noodles' ? 3 : b5.noodleCartsDisarmed;
      const nextSorsha =
        action.eventId === 'prism-divination' ? true : b5.queenSorshaContacted;
      const summary =
        `Completed Faculty Event "${spec.title}" (${spec.faculty})` +
        (action.note ? ` — ${action.note}` : ` — ${spec.rewardNote}`) +
        ` (${nextEvents.length}/9 semester events).`;

      return {
        ok: true,
        state: {
          ...state,
          bookNumber: Math.max(state.bookNumber, 5) as SunboughApState['bookNumber'],
          book5: {
            ...b5,
            semesterEventsCompleted: nextEvents,
            noodleCartsDisarmed: nextCarts,
            queenSorshaContacted: nextSorsha,
          },
          log: withLogEntry(state, { id: `b5-ev-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary }, 60),
        },
        worldFlagsAdded: [
          `s16_event_${action.eventId}`,
          ...(nextEvents.length >= 5 ? ['s16_semester_milestone_reached'] : []),
        ],
        xpAwarded: already ? 0 : spec.xpReward,
        logEntry: summary,
      };
    }

    if (action.type === 'RUN_FLIGHT_PHASE') {
      const dc = action.phase === 1 ? 32 : action.phase === 2 ? 34 : 34;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegree(action.d20, total, dc);
      const fpGain =
        degree === 'criticalSuccess'
          ? 5
          : degree === 'success'
            ? 3
            : degree === 'failure'
              ? 1
              : -2;
      const nextFp = Math.max(0, b5.flightPoints + fpGain);
      const nextPhases = Math.min(3, Math.max(b5.flightPhasesCompleted, action.phase));
      const outcome = computeFlightOutcome(nextFp);
      const completedFirstFlight =
        nextPhases >= 3 && !b5.semesterEventsCompleted.includes('first-flight');
      const nextEvents = completedFirstFlight
        ? [...b5.semesterEventsCompleted, 'first-flight' as const]
        : b5.semesterEventsCompleted;

      const phaseLabel =
        action.phase === 1 ? 'Takeoff' : action.phase === 2 ? 'High-Canopy Flight' : 'Landing';
      const summary =
        `Airship Trial Phase ${action.phase} (${phaseLabel}) by ${action.characterName}: ${total} vs DC ${dc} (${degree}) → ` +
        `${fpGain >= 0 ? `+${fpGain}` : fpGain} FP (Total ${nextFp} FP)` +
        (nextPhases >= 3 ? ` · ${outcome.label}` : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            flightPhasesCompleted: nextPhases,
            flightPoints: nextFp,
            semesterEventsCompleted: nextEvents,
          },
          log: withLogEntry(state, { id: `b5-fly-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded:
          nextPhases >= 3
            ? ['s16_event_first-flight', ...(nextFp >= 11 ? ['s16_airship_named_ace'] : [])]
            : undefined,
        xpAwarded: completedFirstFlight ? outcome.xp : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'NAME_AIRSHIP') {
      const cleaned = action.name.trim().slice(0, 48);
      const summary = `Christened the Magaambya prototype airship "${cleaned}" after an Ace Maiden Flight!`;
      return {
        ok: true,
        state: {
          ...state,
          book5: { ...b5, airshipName: cleaned },
          log: withLogEntry(state, { id: `b5-name-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary }, 60),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'RUN_SEMINAR_CHECK') {
      const dc = action.tone === 'responsible' ? 34 : action.tone === 'reckless' ? 38 : 36;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegree(action.d20, total, dc);
      const gain = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const nextLp = Math.min(6, b5.seminarLessonPoints + gain);
      const passedNow = b5.seminarLessonPoints < 3 && nextLp >= 3;
      const nextEvents =
        passedNow && !b5.semesterEventsCompleted.includes('pranksters-in-peril')
          ? [...b5.semesterEventsCompleted, 'pranksters-in-peril' as const]
          : b5.semesterEventsCompleted;

      const summary =
        `Pranksters Seminar (${action.tone} tone, ${action.characterName}): ${total} vs DC ${dc} (${degree}) → ` +
        `Lesson Points ${nextLp}/3` +
        (passedNow ? ' · Won over Travino, Nahaja, Blen & Bura and earned the Essays of the Ten Warriors (+60 XP)!' : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            seminarLessonPoints: nextLp,
            semesterEventsCompleted: nextEvents,
          },
          log: withLogEntry(state, { id: `b5-sem-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded: passedNow ? ['s16_event_pranksters-in-peril', 's16_essays_of_ten_earned'] : undefined,
        xpAwarded: passedNow ? 60 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'RUN_PRISM_RITUAL') {
      const dc = action.useLoreDc ? 30 : 34;
      const ritual = resolvePf2eRitual({
        ritualId: 'prism-divination',
        ritualName: 'Zuman’s Prism-Divination',
        primaryCasterId: action.characterName,
        primaryCasterName: action.characterName,
        primarySkill: 'arcana',
        primaryD20: action.d20,
        primaryModifier: action.modifier,
        primaryDc: dc,
        secondaryChecks: action.secondaryCasters?.map((caster) => ({ ...caster, dc })),
      });
      const { primaryTotal: total, finalDegree: degree } = ritual;
      const helpers = ritual.secondaryOutcomes.length
        ? ` with ${ritual.secondaryOutcomes.map((o) => `${o.casterName} (${o.skill} ${o.total}, ${o.degree})`).join(', ')}`
        : '';
      const gain = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const nextRp = Math.min(6, b5.prismRitualPoints + gain);
      const contactedNow = !b5.queenSorshaContacted && nextRp >= 3;
      const nextEvents =
        contactedNow && !b5.semesterEventsCompleted.includes('prism-divination')
          ? [...b5.semesterEventsCompleted, 'prism-divination' as const]
          : b5.semesterEventsCompleted;

      const summary =
        `Zuman’s Prism-Divination (${action.characterName}${helpers}): ${total} vs DC ${dc} (${degree}) → ` +
        `Ritual Points ${nextRp}/3` +
        (contactedNow ? ' · Contacted Queen Sorsha of the Rune-Spire (+60 XP)!' : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            prismRitualPoints: nextRp,
            queenSorshaContacted: b5.queenSorshaContacted || contactedNow,
            semesterEventsCompleted: nextEvents,
          },
          log: withLogEntry(state, { id: `b5-prism-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded: contactedNow ? ['s16_event_prism-divination', 's16_queen_sorsha_contacted'] : undefined,
        xpAwarded: contactedNow ? 60 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'PRESENT_IOBANI_GIFT') {
      const spec = BOOK5_IOBANI_RELIC_GIFTS.find((g) => g.id === action.giftId)!;
      const nextGifts = [...b5.iobaniRelicGifts, action.giftId];
      const bonus = computeIobaniGiftBonus({ ...b5, iobaniRelicGifts: nextGifts });
      const summary = `Presented Ten Magic Warriors relic "${spec.name}" to Warder-Chief Mponda — active Iobani Diplomacy bonus is now +${bonus} (${nextGifts.length}/4 gifts).`;
      return {
        ok: true,
        state: {
          ...state,
          book5: { ...b5, iobaniRelicGifts: nextGifts },
          log: withLogEntry(state, { id: `b5-gift-${nextLogSerial(state)}`, month: state.academicMonth, category: 'diplomacy', summary }, 60),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'NEGOTIATE_IOBANI') {
      const dc = 37;
      const giftBonus = computeIobaniGiftBonus(b5);
      const total = action.d20 + action.modifier + giftBonus;
      const degree = evaluateDegree(action.d20, total, dc);
      const currentIdx = ATTITUDE_LADDER.indexOf(b5.iobaniAttitude);
      const stepDelta =
        degree === 'criticalSuccess'
          ? 2
          : degree === 'success'
            ? 1
            : degree === 'criticalFailure'
              ? -1
              : 0;
      const nextIdx = Math.max(0, Math.min(ATTITUDE_LADDER.length - 1, currentIdx + stepDelta));
      const nextAttitude = ATTITUDE_LADDER[nextIdx];
      const friendlyNow =
        (nextAttitude === 'Friendly' || nextAttitude === 'Helpful') && !b5.korideTheftRevealed;

      const summary =
        `${action.characterName} parleyed with Warder-Chief Mponda (${total} [incl. +${giftBonus} relic gifts] vs DC ${dc}, ${degree}): ` +
        `Iobani Attitude ${b5.iobaniAttitude} → ${nextAttitude}` +
        (friendlyNow
          ? ' · Mponda grants Crimson Plaza access and reveals Koride stole the Caustic Egg (+80 XP)!'
          : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            iobaniAttitude: nextAttitude,
            korideTheftRevealed: b5.korideTheftRevealed || friendlyNow,
          },
          log: withLogEntry(state, { id: `b5-iob-${nextLogSerial(state)}`, month: state.academicMonth, category: 'diplomacy', summary, degree }, 60),
        },
        worldFlagsAdded: friendlyNow
          ? ['s16_iobani_friendly', 's16_koride_theft_revealed']
          : undefined,
        xpAwarded: friendlyNow ? 80 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_CATHEDRAL_PROGRESS') {
      const nextB5: Book5RedHorizonState = {
        ...b5,
        demilichTestPassed: action.demilichTestPassed ?? b5.demilichTestPassed,
        tollvenFreed: action.tollvenFreed ?? b5.tollvenFreed,
        taonorOutcome: action.taonorOutcome ?? b5.taonorOutcome,
        dwandorDefeated: action.dwandorDefeated ?? b5.dwandorDefeated,
        dwandorSoulPageDestroyed: action.dwandorSoulPageDestroyed ?? b5.dwandorSoulPageDestroyed,
        cathedralCleared:
          Boolean(action.dwandorDefeated ?? b5.dwandorDefeated) &&
          Boolean(action.dwandorSoulPageDestroyed ?? b5.dwandorSoulPageDestroyed),
      };
      const soulDestroyedNow = !b5.dwandorSoulPageDestroyed && nextB5.dwandorSoulPageDestroyed;
      const flags: string[] = [];
      if (nextB5.demilichTestPassed) flags.push('s17_demilich_test_passed');
      if (nextB5.tollvenFreed) flags.push('s17_tollven_freed');
      if (nextB5.taonorOutcome === 'bargained') flags.push('s17_taonor_bargained');
      if (nextB5.dwandorDefeated) flags.push('s17_dwandor_defeated');
      if (nextB5.dwandorSoulPageDestroyed) flags.push('s17_soul_page_destroyed');
      if (nextB5.cathedralCleared) flags.push('s17_cathedral_cleared');

      const summary =
        `Cathedral of the Hollow updated — Dwandor: ${nextB5.dwandorDefeated ? 'Defeated' : 'Active'}, ` +
        `Soul-Cage Page: ${nextB5.dwandorSoulPageDestroyed ? 'Destroyed (+80 XP!)' : 'Intact (24h reform risk)'}` +
        (nextB5.cathedralCleared ? ' · Cathedral cleansed for the Iobani!' : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: nextB5,
          log: withLogEntry(state, { id: `b5-cath-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary }, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: soulDestroyedNow ? 80 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'OPEN_CRIMSON_GATE') {
      const prepBonus = b5.prepResearch['crimson-gate'] >= 2 ? 2 : 0;
      const dc = 40;
      const total = action.d20 + action.modifier + prepBonus;
      const degree = evaluateDegree(action.d20, total, dc);
      const opened = degree === 'criticalSuccess' || degree === 'success' || degree === 'failure';
      const summary =
        degree === 'criticalFailure'
          ? `Rite of the Crimson Gate (${action.characterName}, ${total} vs DC ${dc}): Critical Failure! Temporal rift summons a hostile Bythos Aeon before stabilizing.`
          : `Rite of the Crimson Gate (${action.characterName}, ${total} [incl. +${prepBonus} prep] vs DC ${dc}, ${degree}): The six crimson monoliths ignite — stepping onto Akiton, the Red Star (+80 XP)!`;

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            gateOpened: b5.gateOpened || opened,
          },
          log: withLogEntry(state, { id: `b5-gate-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded: opened
          ? ['s17_crimson_gate_opened', 's17_arrived_akitra']
          : ['s17_gate_bythos_complication'],
        xpAwarded: opened && !b5.gateOpened ? 80 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'CLEAR_CLARITY_WARD') {
      const nextCount = Math.min(4, b5.clarityWardsCleared + 1);
      const nextEchoes = Boolean(action.echoesFreed || b5.echoesFreed || nextCount >= 4);
      const freedNow = !b5.echoesFreed && nextEchoes;
      const summary =
        `Hall of Clarity sector (${action.sector}) secured — ${nextCount}/4 Overward sectors cleared` +
        (freedNow ? ' · Freed An End to Echoes & received Akitran translation stones (+120 XP)!' : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            akitraAcclimated: true,
            clarityWardsCleared: nextCount,
            echoesFreed: nextEchoes,
          },
          log: withLogEntry(state, { id: `b5-clar-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary }, 60),
        },
        worldFlagsAdded: freedNow ? ['s18_echoes_freed', 's18_clarity_hall_restored'] : undefined,
        xpAwarded: freedNow ? 120 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'RESEARCH_SELDA_DISTRICT') {
      const spec = BOOK5_SELDA_DISTRICTS.find((d) => d.id === action.districtId)!;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegree(action.d20, total, spec.dc);
      const gain = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const prevDistrict = b5.seldaResearch[action.districtId];
      const nextDistrict = Math.min(spec.maxRp, prevDistrict + gain);
      const prevTotal = computeTotalSeldaRp(b5);
      const nextResearch = { ...b5.seldaResearch, [action.districtId]: nextDistrict };
      const nextTotal =
        nextResearch.industrial + nextResearch.residential + nextResearch.trade;
      const prevTier = Math.floor(prevTotal / 3);
      const nextTier = Math.floor(nextTotal / 3);
      const xpEarned = Math.max(0, nextTier - prevTier) * 30;
      const revealedNow = !b5.prisonerIdentityRevealed && nextTotal >= 15;
      const tierInfo = computeSeldaIntelTier(nextTotal);

      const summary =
        `Selda Intel (${spec.title}, ${action.characterName} ${action.skill} ${total} vs DC ${spec.dc}, ${degree}): ` +
        `${nextDistrict}/${spec.maxRp} district RP · Total ${nextTotal}/15 RP — ${tierInfo.label}`;

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            seldaResearch: nextResearch,
            prisonerIdentityRevealed: b5.prisonerIdentityRevealed || revealedNow,
          },
          log: withLogEntry(state, { id: `b5-selda-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded: revealedNow ? ['s18_selda_prisoner_revealed'] : undefined,
        xpAwarded: xpEarned,
        logEntry: summary,
      };
    }

    if (action.type === 'RESOLVE_SELDA_FEUD') {
      const skimmers = action.sandSkimmers ?? (action.resolution === 'truce' ? 4 : 4);
      const truceBonusXp = action.resolution === 'truce' && b5.seldaResolution !== 'truce' ? 120 : 0;
      const label =
        action.resolution === 'truce'
          ? 'Brokered Diplomatic Truce between Boss Skartik & Tan-Takna (Full Sand-Skimmer Fleet + 120 XP stealth bonus!)'
          : action.resolution === 'skartik'
            ? 'Fulfilled Boss Skartik’s contract against Tan-Takna — secured Sand-Skimmers & airship course.'
            : 'Allied with sniper Tan-Takna to raid Skartik’s Cantina — seized Sand-Skimmers from the Garage!';

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            seldaResolution: action.resolution,
            sandSkimmersOwned: Math.max(b5.sandSkimmersOwned, skimmers),
          },
          log: withLogEntry(state, { id: `b5-feud-${nextLogSerial(state)}`, month: state.academicMonth, category: 'diplomacy', summary: label }, 60),
        },
        worldFlagsAdded: [
          's18_sand_skimmers_secured',
          `s18_selda_route_${action.resolution}`,
        ],
        xpAwarded: truceBonusXp,
        logEntry: label,
      };
    }

    if (action.type === 'RUN_RACE_LEG') {
      const spec = BOOK5_RACE_LEGS.find((l) => l.id === action.legId)!;
      const dc = action.useDrivingLoreDc ? spec.drivingDc : spec.regionalDc;
      const boost = action.useSpeedBoost ? 2 : 0;
      const total = action.d20 + action.modifier + boost;
      const degree = evaluateDegree(action.d20, total, dc);

      let legRp: number;
      let daysSpent: number;
      let combatBypassed = false;
      if (degree === 'criticalSuccess') {
        legRp = 8;
        daysSpent = 1;
        combatBypassed = true;
      } else if (degree === 'success') {
        legRp = 5;
        daysSpent = 1;
        combatBypassed = true;
      } else if (degree === 'failure') {
        legRp = 2;
        daysSpent = 2;
        combatBypassed = false;
      } else {
        legRp = -1;
        daysSpent = 5;
        combatBypassed = false;
      }

      const fuelCost = daysSpent + (action.useSpeedBoost ? 1 : 0);
      const nextFuel = Math.max(0, b5.fuelDaysRemaining - fuelCost);
      const nextLegs: Record<Book5RaceLegId, Book5RaceLegRecord> = {
        ...b5.raceLegs,
        [action.legId]: {
          completed: true,
          racingPoints: legRp,
          daysSpent,
          speedBoostUsed: Boolean(action.useSpeedBoost),
          combatBypassed,
        },
      };

      const allLegsDone = Object.values(nextLegs).every((l) => l.completed);
      const nextTotalRp =
        nextLegs['red-waste'].racingPoints +
        nextLegs['scarlet-chasm'].racingPoints +
        nextLegs['ikesha-badlands'].racingPoints +
        nextLegs['chitin-hivelands'].racingPoints;
      const boarding = computeBoardingTier(nextTotalRp);
      const nextBoardingTier: Book5BoardingTier = allLegsDone
        ? boarding.tier
        : b5.airshipBoardingTier;
      const nextHighAlert = allLegsDone
        ? b5.highAlertActive || boarding.startsHighAlert
        : b5.highAlertActive;

      const summary =
        `${spec.title} (${action.characterName}, ${action.skill} ${total}${boost ? ' [Speed Boost +2]' : ''} vs DC ${dc}, ${degree}): ` +
        `${legRp} RP, ${daysSpent}d travel (${nextFuel}/14d fuel left) — ` +
        (combatBypassed
          ? `Outpaced ${spec.ambushLabel} cleanly (+120 XP)!`
          : `Intercepted by ${spec.ambushLabel}!`) +
        (allLegsDone ? ` · Approach Complete (${nextTotalRp}/32 RP): ${boarding.label}` : '');

      const flags: string[] = [`s19_leg_${action.legId}_done`];
      if (combatBypassed) flags.push(`s19_leg_${action.legId}_bypassed`);
      if (allLegsDone) {
        flags.push('s19_race_complete', `s19_boarding_${boarding.tier}`);
        if (boarding.startsHighAlert) flags.push('s19_airship_high_alert');
      }

      return {
        ok: true,
        state: {
          ...state,
          book5: {
            ...b5,
            fuelDaysRemaining: nextFuel,
            raceLegs: nextLegs,
            airshipBoardingTier: nextBoardingTier,
            highAlertActive: nextHighAlert,
          },
          log: withLogEntry(state, { id: `b5-race-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary, degree }, 60),
        },
        worldFlagsAdded: flags,
        xpAwarded: combatBypassed && !b5.raceLegs[action.legId].completed ? 120 : 0,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_AIRSHIP_STATE') {
      const nextQueenFreed = action.chitinQueenFreed ?? b5.chitinQueenFreed;
      const nextHighAlert =
        action.highAlertActive !== undefined ? action.highAlertActive : b5.highAlertActive;
      const nextMinutes =
        !nextQueenFreed && action.advanceAlertMinutes
          ? b5.alertReinforcementMinutes + action.advanceAlertMinutes
          : b5.alertReinforcementMinutes;
      const nextB5: Book5RedHorizonState = {
        ...b5,
        highAlertActive: nextHighAlert,
        alertReinforcementMinutes: nextMinutes,
        labSabotageDiscovered: action.labSabotageDiscovered ?? b5.labSabotageDiscovered,
        rejuvenationPodsUsed: action.rejuvenationPodsUsed ?? b5.rejuvenationPodsUsed,
        firstSunMagePact: action.firstSunMagePact ?? b5.firstSunMagePact,
        chitinQueenFreed: nextQueenFreed,
        sovereignDefeated: action.sovereignDefeated ?? b5.sovereignDefeated,
        returnedToSunbough: action.returnedToSunbough ?? b5.returnedToSunbough,
      };

      const queenFreedNow = !b5.chitinQueenFreed && nextB5.chitinQueenFreed;
      const sovereignNow = !b5.sovereignDefeated && nextB5.sovereignDefeated;
      const flags: string[] = [];
      if (nextB5.highAlertActive) flags.push('s19_airship_high_alert');
      if (nextB5.labSabotageDiscovered) flags.push('s19_lab_sabotage_discovered');
      if (nextB5.firstSunMagePact) flags.push('s19_first_sun_mage_pact');
      if (nextB5.chitinQueenFreed) flags.push('s19_chitin_queen_freed');
      if (nextB5.sovereignDefeated) flags.push('s19_sovereign_defeated');
      if (nextB5.returnedToSunbough) flags.push('s19_book5_complete');

      const waveInfo = computeAlertReinforcementWaves(
        nextB5.alertReinforcementMinutes,
        nextB5.chitinQueenFreed,
      );
      const summary =
        `Mandibles of Ruin updated — High Alert: ${nextB5.highAlertActive ? 'ACTIVE' : 'Stealth'}, ` +
        `${waveInfo.statusLabel}` +
        (nextB5.firstSunMagePact ? ' · Old-Mage Jatembe Bridge Sabotage READY' : '') +
        (nextB5.sovereignDefeated ? ' · Sovereign of Biting Swarms VANQUISHED!' : '.');

      return {
        ok: true,
        state: {
          ...state,
          book5: nextB5,
          log: withLogEntry(state, { id: `b5-ship-${nextLogSerial(state)}`, month: state.academicMonth, category: 'horizon', summary }, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        xpAwarded: (queenFreedNow ? 120 : 0) + (sovereignNow ? 160 : 0),
        logEntry: summary,
      };
    }

    return { ok: false, state, logEntry: 'Unhandled Book 5 Red Star action.' };
  },
};
