import type { DegreeOfSuccess } from '../../../types/pf2e';
import { evaluateDegreeOfSuccess } from '../../../lib/pf2eRules';
import type { AdventurePathSubsystem, SubsystemActionResult } from '../../../lib/campaigns/apFramework/types';
import type {
  AcademyChronicleEntry,
  AcademiaSubsystemAction,
  AcademyBranchId,
  AcademyBranchSpec,
  Book3ExpeditionState,
  Book3ExpeditionSubsystemAction,
  Book3TeacherArcId,
  BranchBenefitTier,
  CampusLifeSubsystemAction,
  CharacterAcademiaRecord,
  IxamaRelicId,
  JularaFactionId,
  PeerAttitudeTier,
  PeerBondRecord,
  PeerBondsSubsystemAction,
  PeerStudentSpec,
  SunboughApState,
} from './types';
import { QUARTERMASTER_OFFERS } from './quartermaster';
import {
  COURTYARD_NOTICES,
  DEFAULT_TERM_BEATS,
  HOUSE_APPROACH_SPECS,
  buildYearbookSnapshot,
  ensureEthos,
} from './campusRuntime';

/** Next chronicle entry number. The log is newest-first and trimmed, so its length can't number entries. */
export function nextLogSerial(state: SunboughApState): number {
  return state.log.reduce((max, entry) => Math.max(max, Number(/-(\d+)$/.exec(entry.id)?.[1] ?? 0)), 0) + 1;
}

/** The chronicle log with a new entry in front, trimmed to `limit` entries. */
export function withLogEntry(
  state: SunboughApState,
  entry: AcademyChronicleEntry,
  limit: number,
): readonly AcademyChronicleEntry[] {
  return [entry, ...state.log].slice(0, limit);
}

/** The month after the current one, rolling into the next academic year after month 12. */
export function nextAcademicMonth(
  state: SunboughApState,
): Pick<SunboughApState, 'academicYear' | 'academicMonth'> {
  return state.academicMonth >= 12
    ? { academicYear: state.academicYear + 1, academicMonth: 1 }
    : { academicYear: state.academicYear, academicMonth: state.academicMonth + 1 };
}

/** PF2e GM Core standard DC by level (0–20). */
export const STANDARD_DC_BY_LEVEL: readonly number[] = [
  14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40,
];

export function standardBranchDc(branchLevel: number): number {
  const clamped = Math.max(0, Math.min(20, Math.floor(branchLevel)));
  return STANDARD_DC_BY_LEVEL[clamped];
}

export const ACADEMY_BRANCHES: readonly AcademyBranchSpec[] = [
  {
    id: 'cascade-weavers',
    name: 'Cascade Weavers',
    virtue: 'Imagination',
    summary: 'Visionary magical theorists and boundary-breaking researchers who remix traditions into creative breakthroughs.',
    skills: ['arcana', 'occultism', 'religion'],
    loreSpecialty: 'Academia Lore',
    generalFeat: 'Canny Acumen',
    paragonSummary: 'Once per day, cast any common 7th-rank spell from any tradition without expending a spell slot.',
  },
  {
    id: 'verdant-canopy',
    name: 'Verdant Canopy',
    virtue: 'Camaraderie',
    summary: 'Community builders, diplomats, and emissaries who bind the college to the living river-city beyond its walls.',
    skills: ['deception', 'diplomacy', 'society'],
    loreSpecialty: 'Kafira Lore',
    generalFeat: 'Adopted Ancestry',
    paragonSummary: 'Expand your personal extradimensional sanctuary into a full refuge for allies and visiting envoys.',
  },
  {
    id: 'monsoon-scribes',
    name: 'Monsoon Scribes',
    virtue: 'Adaptability',
    summary: 'Field naturalists, healers, and scouts who read changing seasons and turn missteps into hard-won resilience.',
    skills: ['medicine', 'nature', 'survival'],
    loreSpecialty: 'Riverlands Lore',
    generalFeat: 'Fleet',
    paragonSummary: 'Ignore extreme climates and move unimpeded through difficult and hazardous terrain.',
  },
  {
    id: 'sunstorm-wardens',
    name: 'Sunstorm Wardens',
    virtue: 'Valor',
    summary: 'Steadfast defenders of campus and community who cultivate physical courage and intellectual daring alike.',
    skills: ['intimidation', 'performance'],
    loreSpecialty: 'Warfare Lore',
    generalFeat: 'Toughness',
    paragonSummary: 'Project protective ward shielding to reduce triggering damage for all allies within 30 feet.',
  },
  {
    id: 'chroniclers-hearth',
    name: "Chroniclers' Hearth",
    virtue: 'Knowledge',
    summary: 'Storykeepers, artisans, and archivists who preserve eight millennia of wisdom through living tales and craft.',
    skills: ['crafting', 'lore'],
    loreSpecialty: 'Any Lore',
    generalFeat: 'Incredible Initiative',
    paragonSummary: 'Weave three Recall Knowledge checks at once with a +2 circumstance bonus.',
  },
];

export const BRANCH_BENEFITS_BY_LEVEL: readonly BranchBenefitTier[] = [
  { level: 1, title: 'Additional Lore', summary: 'Gain the Additional Lore feat in a Lore associated with your branch.' },
  { level: 2, title: 'Steeped in History +1', summary: '+1 circumstance bonus to Recall Knowledge about the college and branch.' },
  {
    level: 3,
    title: 'Dedicated Attendant',
    summary: 'After completing your Perquisite, gain Attendant Dedication as a bonus feat—bypassing the 2-feat dedication lock.',
    bypassesDedicationLock: true,
  },
  { level: 4, title: 'Skill Feat (Trained)', summary: 'Gain a trained skill feat for one of your branch’s associated skills.' },
  { level: 5, title: 'Branch Influence +1', summary: '+1 circumstance bonus on social checks interacting with branch scholars.' },
  { level: 6, title: 'Skill Increase (Expert)', summary: 'Increase one associated branch skill up to Expert.' },
  { level: 7, title: 'First Branch Feat', summary: 'Gain your branch’s 6th-level Attendant archetype feat (or a 6th-level class feat if owned).' },
  { level: 8, title: 'General Feat', summary: 'Gain your branch’s signature General Feat (or any 1st-level General Feat if owned).' },
  { level: 9, title: 'Skill Feat (Expert)', summary: 'Gain an Expert-or-lower skill feat in an associated branch skill.' },
  { level: 10, title: 'Skill Increase (Master)', summary: 'Increase one associated branch skill up to Master.' },
  { level: 11, title: 'Steeped in History +2', summary: 'Steeped in History circumstance bonus increases to +2.' },
  { level: 12, title: 'Second Branch Feat', summary: 'Gain your branch’s 10th-level Attendant archetype feat.' },
  { level: 13, title: 'Branch Influence +2', summary: 'Branch Influence social circumstance bonus increases to +2.' },
  { level: 14, title: 'Skill Increase (Master)', summary: 'Increase one associated branch skill up to Master.' },
  { level: 15, title: 'Skill Feat (Master)', summary: 'Gain a Master-or-lower skill feat in an associated branch skill.' },
  { level: 16, title: 'Make Your Own Luck', summary: 'Once per day, reroll a check with a branch skill (fortune effect).' },
  { level: 17, title: 'Branch Influence +3', summary: 'Branch Influence social circumstance bonus increases to +3.' },
  { level: 18, title: 'Skill Increase (Legendary)', summary: 'Increase one associated branch skill up to Legendary.' },
  { level: 19, title: 'Skill Feat (Legendary)', summary: 'Gain a Legendary-or-lower skill feat in an associated branch skill.' },
  { level: 20, title: 'Magical Paragon', summary: 'Unlock your branch’s capstone paragon ability.' },
];

export const PEER_STUDENTS: readonly PeerStudentSpec[] = [
  {
    id: 'kess-bonewhisper',
    name: 'Kess Bonewhisper',
    ancestryLabel: 'Small Hyena-Kin',
    roleLabel: 'Bonekeeper-in-Training',
    branch: 'monsoon-scribes',
    notableSkills: ['nature', 'occultism', 'stealth', 'survival'],
    quirk: 'Keeps a very protective speckled hen perched on a walking stick to patrol her dorm room for beetles.',
    summary: 'Anxious yet deeply conscientious apprentice carrying the hopes of her distant savannah clan.',
    advantageLabel: 'Treat Study Critical Failures in Monsoon Scribes as Failures instead.',
    advantage: { kind: 'crit-fail-to-fail', branch: 'monsoon-scribes', mode: 'study' },
    specialtyUnlock: {
      id: 'item-resonant-rhythm-bone',
      name: 'Resonant Rhythm Bone',
      kind: 'item',
      description: 'Carved percussion focus that steadies rhythm-based performances and spirit wards.',
    },
    campusFavor: {
      id: 'favor-lost-hen',
      title: 'The Runaway Dorm Hen',
      skill: 'athletics',
      dc: 15,
      prompt: 'Kess’s beetle-hunting hen bolted across the courtyard gardens before morning lecture. Catch it gently without bruising its feathers.',
      successSummary: 'You scoop up the fluttering hen safely and earn Kess’s tearful, lasting gratitude.',
    },
  },
  {
    id: 'zahir-slypaw',
    name: 'Zahir Slypaw',
    ancestryLabel: 'Catfolk',
    roleLabel: 'Brilliant Slacker',
    branch: 'cascade-weavers',
    notableSkills: ['crafting', 'deception', 'diplomacy', 'nature'],
    quirk: 'Visibly naps through advanced arcane theory, then answers every cold-call question effortlessly.',
    summary: 'Self-taught engineer and prankster who hides sharp intuition behind irreverent jokes and contraband brews.',
    advantageLabel: 'Never suffer Cram fatigue after Cramming for Cascade Weavers.',
    advantage: { kind: 'no-cram-fatigue', branch: 'cascade-weavers' },
    specialtyUnlock: {
      id: 'spell-verminous-lure',
      name: 'Verminous Lure',
      kind: 'spell',
      description: 'Uncommon 1st-rank spell drawing nearby pests and swarms toward a designated scent anchor.',
    },
    campusFavor: {
      id: 'favor-cricket-heist',
      title: 'The Midnight Cricket Swap',
      skill: 'stealth',
      dc: 16,
      prompt: 'Zahir wants to slip harmless singing crickets back into the greenhouse before the groundskeepers notice his prank.',
      successSummary: 'You return the singing crickets unseen, and Zahir shares his late-night exam shortcuts.',
    },
  },
  {
    id: 'amara-kofi',
    name: 'Amara Kofi',
    ancestryLabel: 'Human',
    roleLabel: 'Ace Scholar & Captain',
    branch: 'sunstorm-wardens',
    notableSkills: ['arcana', 'athletics', 'diplomacy', 'society'],
    quirk: 'Organizes study circles, campus athletics, and tactical debates simultaneously—and welcomes anyone feeling left out.',
    summary: 'Relentlessly energetic Kafira native determined to honor her Sunstorm Warden family while reforming old policies.',
    advantageLabel: 'Upgrade Study Successes in Sunstorm Wardens to Critical Successes.',
    advantage: { kind: 'success-to-crit', branch: 'sunstorm-wardens', appliesToCram: true },
    specialtyUnlock: {
      id: 'spell-impeccable-flow',
      name: 'Impeccable Flow',
      kind: 'spell',
      description: 'Uncommon focus-style discipline spell smoothing combat footwork and verbal delivery.',
    },
    campusFavor: {
      id: 'favor-drill-captain',
      title: 'Sparring Yard Pace-Setter',
      skill: 'diplomacy',
      dc: 15,
      prompt: 'Help Amara rally nervous first-year initiates during dawn formation drills without overwhelming them.',
      successSummary: 'Your steady encouragement unites the cohort, and Amara invites you to her elite study drills.',
    },
  },
  {
    id: 'torin-skyflame',
    name: 'Torin Skyflame',
    ancestryLabel: 'Dwarf',
    roleLabel: 'Rooftop Daredevil',
    branch: 'monsoon-scribes',
    notableSkills: ['arcana', 'athletics', 'intimidation', 'survival'],
    quirk: 'Enters campus footraces in full scale mail and treats every gust of wind as a personal challenge.',
    summary: 'Boisterous wind-and-spark mage whose go-hard philosophy turns ordinary drills into memorable stories.',
    advantageLabel: 'When Cramming for Monsoon Scribes, attempt 3 Study checks instead of 2.',
    advantage: { kind: 'extra-cram-study', branch: 'monsoon-scribes', studyCount: 3 },
    specialtyUnlock: {
      id: 'spell-airburst',
      name: 'Airburst',
      kind: 'spell',
      description: 'Uncommon wind-impulse spell propelling the caster clear of grabs and difficult footing.',
    },
    campusFavor: {
      id: 'favor-lofty-leap',
      title: 'The Canopy Rope Leap',
      skill: 'acrobatics',
      dc: 16,
      prompt: 'Torin bet the dorm he can rig a safe gliding line between two terraced balconies. Spot the landing and test the harness.',
      successSummary: 'You stick the high-altitude landing cleanly, earning Torin’s roar of approval and marathon cram sessions.',
    },
  },
  {
    id: 'dario-cipher',
    name: 'Dario Cipher',
    ancestryLabel: 'Human',
    roleLabel: 'Cryptographer',
    branch: 'verdant-canopy',
    notableSkills: ['crafting', 'society', 'stealth', 'thievery'],
    quirk: 'Writes all lecture notes in invisible alchemical ink so nosy peers cannot read over his shoulder.',
    summary: 'Guarded, razor-sharp student from a fractured coastal province slowly learning to trust classmates again.',
    advantageLabel: 'Treat Cram Critical Failures in Verdant Canopy as Failures instead.',
    advantage: { kind: 'crit-fail-to-fail', branch: 'verdant-canopy', mode: 'cram' },
    specialtyUnlock: {
      id: 'formula-forgetful-ink',
      name: 'Forgetful Ink',
      kind: 'formula',
      description: 'Uncommon alchemical ink visible only under a keyed chemical lantern.',
    },
    campusFavor: {
      id: 'favor-coded-margin',
      title: 'The Ciphered Folio',
      skill: 'thievery',
      dc: 16,
      prompt: 'Help Dario recover a locked notebook accidentally mixed into the library return bin before rivals decode it.',
      successSummary: 'You slip the clasp open cleanly and return the folio unopened, winning Dario’s quiet trust.',
    },
  },
  {
    id: 'sadia-omen',
    name: 'Sadia Omen',
    ancestryLabel: 'Human',
    roleLabel: 'Occult Chaos Magnet',
    branch: 'cascade-weavers',
    notableSkills: ['deception', 'intimidation', 'occultism', 'religion'],
    quirk: 'Once accidentally conjured a minor fiend during a geometry proof and remembers curses in eleven languages.',
    summary: 'Wildly erratic occult researcher whose eerie flashes of insight cut straight to hidden supernatural truths.',
    advantageLabel: 'Reroll a Study check for Cascade Weavers once per attempt (fortune effect).',
    advantage: { kind: 'study-fortune-reroll', branch: 'cascade-weavers' },
    specialtyUnlock: {
      id: 'lesson-of-calamity',
      name: 'Lesson of Calamity',
      kind: 'lesson',
      description: 'Uncommon occult lesson granting the Stumbling Curse hex and misfortune lore.',
    },
    campusFavor: {
      id: 'favor-ward-stabilize',
      title: 'The Tilted Chalk Circle',
      skill: 'occultism',
      dc: 16,
      prompt: 'Sadia’s dorm-floor resonance diagram started humming backward. Ground the stray energy before it scorches the ceiling.',
      successSummary: 'You reverse the stray sigil neatly, and Sadia shares her uncannily lucky exam prep.',
    },
  },
  {
    id: 'ndali-whisperbone',
    name: 'Ndali Whisperbone',
    ancestryLabel: 'Human',
    roleLabel: 'Bone-Whisper Augur',
    branch: 'chroniclers-hearth',
    notableSkills: ['deception', 'medicine', 'performance', 'religion'],
    quirk: 'Accompanied everywhere by a fuzzy two-foot river-croc pet and spontaneously hums when excited.',
    summary: 'Thoughtful augur who left an overbearing noble household to chart her own path among the college archives.',
    advantageLabel: 'Treat Study Critical Failures in Chroniclers’ Hearth as Failures instead.',
    advantage: { kind: 'crit-fail-to-fail', branch: 'chroniclers-hearth', mode: 'study' },
    specialtyUnlock: {
      id: 'spell-grave-impressions',
      name: 'Grave Impressions',
      kind: 'spell',
      description: 'Uncommon divination spell glimpsing the final sensory echoes around remains.',
    },
    campusFavor: {
      id: 'favor-kite-parade',
      title: 'Lantern Kites at Dusk',
      skill: 'performance',
      dc: 15,
      prompt: 'Join Ndali on the spire lawn to fly ceremonial paper kites and share a story from home.',
      successSummary: 'Your storytelling lifts her homesickness, forging a warm bond over evening tea.',
    },
  },
  {
    id: 'kweku-talespin',
    name: 'Kweku Talespin',
    ancestryLabel: 'Human',
    roleLabel: 'Eclectic Researcher',
    branch: 'chroniclers-hearth',
    notableSkills: ['athletics', 'diplomacy', 'performance', 'occultism'],
    quirk: 'Hosts competitive biweekly strategy-board nights and once gave an eight-hour talk on a tangent topic.',
    summary: 'Infectiously enthusiastic scholar whose curiosity and stacked game cabinet anchor Spire Dormitory nightlife.',
    advantageLabel: 'Never suffer Cram fatigue after Cramming for Chroniclers’ Hearth.',
    advantage: { kind: 'no-cram-fatigue', branch: 'chroniclers-hearth' },
    specialtyUnlock: {
      id: 'spell-mind-games',
      name: 'Mind Games',
      kind: 'spell',
      description: 'Uncommon mental duel spell planting distracting tactical feints.',
    },
    campusFavor: {
      id: 'favor-rules-mastery',
      title: 'Rules Mastery Board Night',
      skill: 'society',
      dc: 16,
      prompt: 'Kweku unveils an intricate 400-year-old river-trade board game. Hold your own through the endgame.',
      successSummary: 'You outmaneuver his classic opening, earning permanent seat privileges at his study-and-game table.',
    },
  },
  {
    id: 'silken-dawn-nyala',
    name: 'Silken-Dawn Nyala',
    ancestryLabel: 'Weaver-Kin',
    roleLabel: 'Dreamweaver & Parent',
    branch: 'verdant-canopy',
    notableSkills: ['crafting', 'diplomacy', 'performance', 'society'],
    quirk: 'Wears elaborate hand-woven outfits to every seminar and leaves warm spiced tea outside tired peers’ doors.',
    summary: 'Generous adult scholar raising two exuberant shapeshifting twins while pursuing higher magic for her family.',
    advantageLabel: 'Upgrade Study Successes in Verdant Canopy to Critical Successes (Study only).',
    advantage: { kind: 'success-to-crit', branch: 'verdant-canopy', appliesToCram: false },
    specialtyUnlock: {
      id: 'spell-friendfetch',
      name: 'Friendfetch',
      kind: 'spell',
      description: 'Uncommon conjuration spell reeling a willing ally swiftly out of danger via a silk tether.',
    },
    campusFavor: {
      id: 'favor-twin-sitters',
      title: 'Surprise! Watching the Twins',
      skill: 'diplomacy',
      dc: 15,
      prompt: 'Nyala’s two spider-shifting toddlers turned the courtyard into an obstacle course during her seminar. Keep them entertained and safe.',
      successSummary: 'Both twins nap happily after a puppet story, and Nyala becomes one of your staunchest campus allies.',
    },
  },
];

const ATTITUDE_LADDER: readonly PeerAttitudeTier[] = [
  'Indifferent',
  'Friendly',
  'Helpful',
  'Close Ally',
];

export function nextAttitudeTier(current: PeerAttitudeTier): PeerAttitudeTier {
  const idx = ATTITUDE_LADDER.indexOf(current);
  return ATTITUDE_LADDER[Math.min(ATTITUDE_LADDER.length - 1, idx + 1)];
}

export function createInitialSunboughState(): SunboughApState {
  const peers: Record<string, PeerBondRecord> = {};
  for (const peer of PEER_STUDENTS) {
    peers[peer.id] = {
      peerId: peer.id,
      attitude: 'Indifferent',
      completedFavorIds: [],
      advantageUnlocked: false,
      specialtyUnlocked: false,
    };
  }
  return {
    schemaVersion: 1,
    bookNumber: 1,
    academicYear: 1,
    academicMonth: 1,
    quartermasterCreditGp: 40,
    monthlyStipendGp: 4,
    characters: {},
    peers,
    log: [
      {
        id: 'init-enrollment',
        month: 1,
        category: 'campus',
        summary: 'Enrolled as first-year initiates at the Sunbough Collegium (40 gp Quartermaster credit issued).',
      },
    ],
  };
}

export function isValidSunboughState(raw: unknown): raw is SunboughApState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const s = raw as Record<string, unknown>;
  return (
    s.schemaVersion === 1 &&
    typeof s.academicYear === 'number' &&
    typeof s.academicMonth === 'number' &&
    typeof s.quartermasterCreditGp === 'number' &&
    typeof s.characters === 'object' &&
    s.characters !== null &&
    typeof s.peers === 'object' &&
    s.peers !== null &&
    Array.isArray(s.log)
  );
}

export function ensureCharacterAcademia(
  state: SunboughApState,
  characterId: string,
): CharacterAcademiaRecord {
  return (
    state.characters[characterId] ?? {
      characterId,
      primaryBranch: 'cascade-weavers',
      secondaryBranch: 'verdant-canopy',
      primaryLevel: 0,
      secondaryLevel: 0,
      primaryStarred: false,
      secondaryStarred: false,
      remedialSkipNext: false,
      cramFatiguePending: false,
      cramFatiguedToday: false,
      perquisiteCompleted: false,
      rank: 'initiate',
      grantedMilestones: [],
    }
  );
}

export function branchCapForCharacter(
  characterLevel: number,
  track: 'primary' | 'secondary',
): number {
  const lvl = Math.max(1, Math.floor(characterLevel));
  return track === 'primary' ? lvl : Math.floor(lvl / 2);
}

/** Collect unlocked Classroom Advantages from Friendly+ peers for a specific branch. */
export function activeBranchAdvantages(
  state: SunboughApState,
  branch: AcademyBranchId,
): readonly PeerStudentSpec[] {
  return PEER_STUDENTS.filter(
    (peer) => peer.branch === branch && state.peers[peer.id]?.advantageUnlocked,
  );
}

function resolveBranchMilestones(record: CharacterAcademiaRecord): readonly string[] {
  const highestLevel = Math.max(record.primaryLevel, record.secondaryLevel);
  const granted: string[] = [];
  for (const tier of BRANCH_BENEFITS_BY_LEVEL) {
    if (tier.level > highestLevel) break;
    if (tier.level === 3 && !record.perquisiteCompleted) continue;
    granted.push(`L${tier.level}: ${tier.title}`);
  }
  return granted;
}

export function applyStudyIncrement(
  record: CharacterAcademiaRecord,
  track: 'primary' | 'secondary',
  delta: number,
  characterLevel: number,
): CharacterAcademiaRecord {
  if (delta <= 0) return record;
  const cap = branchCapForCharacter(characterLevel, track);
  const current = track === 'primary' ? record.primaryLevel : record.secondaryLevel;
  const rawNext = current + delta;
  const cappedNext = Math.min(cap, rawNext);
  const overflowed = rawNext > cap;

  const updated: CharacterAcademiaRecord =
    track === 'primary'
      ? {
          ...record,
          primaryLevel: cappedNext,
          primaryStarred: record.primaryStarred || overflowed,
        }
      : {
          ...record,
          secondaryLevel: cappedNext,
          secondaryStarred: record.secondaryStarred || overflowed,
        };

  return {
    ...updated,
    rank:
      updated.primaryLevel >= 3 && updated.perquisiteCompleted && updated.rank === 'initiate'
        ? 'attendant'
        : updated.rank,
    grantedMilestones: resolveBranchMilestones(updated),
  };
}

function applySingleStudyDegree(
  state: SunboughApState,
  branch: AcademyBranchId,
  mode: 'study' | 'cram',
  d20: number,
  modifier: number,
  dc: number,
  rerollD20?: number,
): { readonly degree: DegreeOfSuccess; readonly total: number; readonly usedAdvantage?: string } {
  const advantages = activeBranchAdvantages(state, branch);
  let activeD20 = d20;
  let usedAdvantage: string | undefined;

  if (mode === 'study' && typeof rerollD20 === 'number') {
    const fortunePeer = advantages.find((p) => p.advantage.kind === 'study-fortune-reroll');
    if (fortunePeer) {
      activeD20 = rerollD20;
      usedAdvantage = `${fortunePeer.name} (Fortune Reroll)`;
    }
  }

  const total = activeD20 + modifier;
  let degree = evaluateDegreeOfSuccess(activeD20, total, dc);

  if (degree === 'criticalFailure') {
    const safetyPeer = advantages.find(
      (p) => p.advantage.kind === 'crit-fail-to-fail' && p.advantage.mode === mode,
    );
    if (safetyPeer) {
      degree = 'failure';
      usedAdvantage = `${safetyPeer.name} (Crit Failure → Failure)`;
    }
  } else if (degree === 'success') {
    const upgradePeer = advantages.find(
      (p) =>
        p.advantage.kind === 'success-to-crit' &&
        (mode === 'study' || p.advantage.appliesToCram),
    );
    if (upgradePeer) {
      degree = 'criticalSuccess';
      usedAdvantage = `${upgradePeer.name} (Success → Critical Success)`;
    }
  }

  return { degree, total, ...(usedAdvantage ? { usedAdvantage } : {}) };
}

export const academiaSubsystem: AdventurePathSubsystem<
  SunboughApState,
  AcademiaSubsystemAction
> = {
  id: 'academia',
  name: 'Sunbough Academia',
  description: 'Primary and secondary branch studies, cramming fatigue, practical research, and Level 1–20 branch benefits.',
  validateAction(state, action) {
    if (action.type === 'ENROLL_BRANCHES') {
      if (action.primaryBranch === action.secondaryBranch) {
        return { ok: false, reason: 'Primary and secondary branches must be distinct scholarly Houses.' };
      }
      return { ok: true };
    }
    if (action.type === 'CRAM') {
      const rec = ensureCharacterAcademia(state, action.characterId);
      const cap = branchCapForCharacter(action.characterLevel, action.track);
      const cur = action.track === 'primary' ? rec.primaryLevel : rec.secondaryLevel;
      if (cap - cur < 2) {
        return {
          ok: false,
          reason: `Cram requires your ${action.track} branch to be at least 2 levels below the cap (${cur}/${cap}).`,
        };
      }
    }
    return { ok: true };
  },
  applyAction(state, action): SubsystemActionResult<SunboughApState> {
    if (action.type === 'ENROLL_BRANCHES') {
      const current = ensureCharacterAcademia(state, action.characterId);
      const updated: CharacterAcademiaRecord = {
        ...current,
        primaryBranch: action.primaryBranch,
        secondaryBranch: action.secondaryBranch,
      };
      const primaryName = ACADEMY_BRANCHES.find((b) => b.id === action.primaryBranch)?.name ?? action.primaryBranch;
      const secondaryName = ACADEMY_BRANCHES.find((b) => b.id === action.secondaryBranch)?.name ?? action.secondaryBranch;
      const summary = `Selected ${primaryName} (Primary) and ${secondaryName} (Secondary).`;
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: updated },
          log: withLogEntry(state, { id: `enroll-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'COMPLETE_PERQUISITE') {
      const current = ensureCharacterAcademia(state, action.characterId);
      const next: CharacterAcademiaRecord = {
        ...current,
        perquisiteCompleted: true,
        rank: current.primaryLevel >= 3 && current.rank === 'initiate' ? 'attendant' : current.rank,
      };
      const withMilestones: CharacterAcademiaRecord = {
        ...next,
        grantedMilestones: resolveBranchMilestones(next),
      };
      const summary = 'Completed Branch Perquisite service project (eligible for Dedicated Attendant at Branch Level 3).';
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: withMilestones },
          log: withLogEntry(state, { id: `perq-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        worldFlagsAdded: ['sunbough_perquisite_complete'],
        logEntry: summary,
      };
    }

    if (action.type === 'APPLY_LEVEL_UP_STAR_OVERFLOW') {
      const current = ensureCharacterAcademia(state, action.characterId);
      let next = { ...current };
      if (next.primaryStarred) {
        next = {
          ...next,
          primaryLevel: Math.max(next.primaryLevel, branchCapForCharacter(action.newCharacterLevel, 'primary')),
          primaryStarred: false,
        };
      }
      if (next.secondaryStarred) {
        next = {
          ...next,
          secondaryLevel: Math.max(next.secondaryLevel, branchCapForCharacter(action.newCharacterLevel, 'secondary')),
          secondaryStarred: false,
        };
      }
      next = {
        ...next,
        rank: next.primaryLevel >= 3 && next.perquisiteCompleted && next.rank === 'initiate' ? 'attendant' : next.rank,
        grantedMilestones: resolveBranchMilestones(next),
      };
      const summary = `Applied level-up cap release (Level ${action.newCharacterLevel}): Primary ${next.primaryLevel}, Secondary ${next.secondaryLevel}.`;
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: next },
          log: withLogEntry(state, { id: `star-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'ROLL_DAILY_CRAM_FATIGUE') {
      const current = ensureCharacterAcademia(state, action.characterId);
      const passed = action.flatCheckD20 >= 8;
      const next: CharacterAcademiaRecord = {
        ...current,
        cramFatiguedToday: current.cramFatiguePending ? !passed : false,
      };
      const summary = passed
        ? `Cram Fatigue DC 8 flat check rolled ${action.flatCheckD20}: rested and clear today.`
        : `Cram Fatigue DC 8 flat check rolled ${action.flatCheckD20}: Fatigued for today's adventuring.`;
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: next },
          log: withLogEntry(state, { id: `fatigue-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'STUDY') {
      const current = ensureCharacterAcademia(state, action.characterId);
      if (current.remedialSkipNext) {
        const recovered: CharacterAcademiaRecord = {
          ...current,
          remedialSkipNext: false,
          cramFatiguePending: false,
          cramFatiguedToday: false,
        };
        const summary = 'Completed remedial coursework to catch up (skipped this Study advance; Cram fatigue cleared).';
        return {
          ok: true,
          state: {
            ...state,
            characters: { ...state.characters, [action.characterId]: recovered },
            log: withLogEntry(state, { id: `remedial-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
          },
          logEntry: summary,
        };
      }

      const branch = action.track === 'primary' ? current.primaryBranch : current.secondaryBranch;
      const branchLevel = action.track === 'primary' ? current.primaryLevel : current.secondaryLevel;
      const dc = standardBranchDc(branchLevel);
      const outcome = applySingleStudyDegree(
        state,
        branch,
        'study',
        action.d20,
        action.modifier,
        dc,
        action.rerollD20,
      );

      let next: CharacterAcademiaRecord = {
        ...current,
        cramFatiguePending: false,
        cramFatiguedToday: false,
      };
      if (outcome.degree === 'criticalSuccess') {
        next = applyStudyIncrement(next, action.track, 2, action.characterLevel);
      } else if (outcome.degree === 'success') {
        next = applyStudyIncrement(next, action.track, 1, action.characterLevel);
      } else if (outcome.degree === 'criticalFailure') {
        next = { ...next, remedialSkipNext: true };
      }

      const branchName = ACADEMY_BRANCHES.find((b) => b.id === branch)?.name ?? branch;
      const summary =
        `Study (${branchName} · ${action.skill}): rolled ${outcome.total} vs DC ${dc} (${outcome.degree})` +
        `${outcome.usedAdvantage ? ` via ${outcome.usedAdvantage}` : ''}.`;
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: next },
          log: withLogEntry(state, {
              id: `study-${nextLogSerial(state)}`,
              month: state.academicMonth,
              category: 'academia',
              summary,
              degree: outcome.degree,
            }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'CRAM') {
      const current = ensureCharacterAcademia(state, action.characterId);
      const branch = action.track === 'primary' ? current.primaryBranch : current.secondaryBranch;
      const advantages = activeBranchAdvantages(state, branch);
      const extraPeer = advantages.find((p) => p.advantage.kind === 'extra-cram-study');
      const noFatiguePeer = advantages.find((p) => p.advantage.kind === 'no-cram-fatigue');
      const allowedChecks = extraPeer ? 3 : 2;
      const rollsToUse = action.rolls.slice(0, allowedChecks);

      let next: CharacterAcademiaRecord = { ...current };
      const notes: string[] = [];
      for (const roll of rollsToUse) {
        const curLevel = action.track === 'primary' ? next.primaryLevel : next.secondaryLevel;
        const dc = standardBranchDc(curLevel);
        const outcome = applySingleStudyDegree(state, branch, 'cram', roll, action.modifier, dc);
        if (outcome.degree === 'criticalSuccess') {
          next = applyStudyIncrement(next, action.track, 2, action.characterLevel);
        } else if (outcome.degree === 'success') {
          next = applyStudyIncrement(next, action.track, 1, action.characterLevel);
        } else if (outcome.degree === 'criticalFailure') {
          next = { ...next, remedialSkipNext: true };
        }
        notes.push(`${outcome.total} vs DC ${dc} (${outcome.degree})`);
      }

      if (!noFatiguePeer) {
        next = { ...next, cramFatiguePending: true };
      }

      const branchName = ACADEMY_BRANCHES.find((b) => b.id === branch)?.name ?? branch;
      const summary =
        `Cram (${branchName}, ${rollsToUse.length} exams): ${notes.join(' · ')}` +
        (noFatiguePeer ? ` · No fatigue (${noFatiguePeer.name}).` : ' · Cram fatigue active (DC 8 daily check).');
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: next },
          log: withLogEntry(state, { id: `cram-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        logEntry: summary,
      };
    }

    // PRACTICAL_RESEARCH
    const current = ensureCharacterAcademia(state, action.characterId);
    const total = action.d20 + action.modifier;
    const degree = evaluateDegreeOfSuccess(action.d20, total, action.dc);
    let next = current;
    if (degree === 'criticalSuccess') {
      next = applyStudyIncrement(next, action.track, 2, action.characterLevel);
    } else if (degree === 'success') {
      next = applyStudyIncrement(next, action.track, 1, action.characterLevel);
    }
    const summary = `Practical Research (${action.topic}): rolled ${total} vs DC ${action.dc} (${degree}).`;
    return {
      ok: true,
      state: {
        ...state,
        characters: { ...state.characters, [action.characterId]: next },
        log: withLogEntry(state, { id: `research-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary, degree }, 40),
      },
      logEntry: summary,
    };
  },
  summarize(state) {
    const enrolled = Object.keys(state.characters).length;
    const highest = Object.values(state.characters).reduce(
      (max, c) => Math.max(max, c.primaryLevel),
      0,
    );
    return [
      { label: 'Academic Term', value: `Year ${state.academicYear} · Month ${state.academicMonth}` },
      { label: 'Enrolled Scholars', value: `${enrolled}` },
      { label: 'Highest Branch Level', value: `${highest}` },
    ];
  },
};

export const peerBondsSubsystem: AdventurePathSubsystem<
  SunboughApState,
  PeerBondsSubsystemAction
> = {
  id: 'peer-bonds',
  name: 'Dormitory Peer Bonds',
  description: 'Track friendships across all 9 Spire peers, unlocking Classroom Advantages and uncommon Specialty Magic.',
  validateAction(_state, action) {
    const spec = PEER_STUDENTS.find((p) => p.id === action.peerId);
    if (!spec) return { ok: false, reason: `Unknown peer student "${action.peerId}".` };
    return { ok: true };
  },
  applyAction(state, action): SubsystemActionResult<SunboughApState> {
    const spec = PEER_STUDENTS.find((p) => p.id === action.peerId)!;
    const current = state.peers[spec.id] ?? {
      peerId: spec.id,
      attitude: 'Indifferent' as const,
      completedFavorIds: [],
      advantageUnlocked: false,
      specialtyUnlocked: false,
    };

    if (action.type === 'IMPROVE_PEER_ATTITUDE') {
      const nextAttitude = nextAttitudeTier(current.attitude);
      const unlocked = nextAttitude !== 'Indifferent';
      const updated: PeerBondRecord = {
        ...current,
        attitude: nextAttitude,
        advantageUnlocked: current.advantageUnlocked || unlocked,
        specialtyUnlocked: current.specialtyUnlocked || unlocked,
      };
      const summary =
        `${spec.name} attitude improved to ${nextAttitude}` +
        (unlocked && !current.advantageUnlocked
          ? ` — unlocked Classroom Advantage and ${spec.specialtyUnlock.name}!`
          : '.');
      return {
        ok: true,
        state: {
          ...state,
          peers: { ...state.peers, [spec.id]: updated },
          log: withLogEntry(state, { id: `peer-${nextLogSerial(state)}`, month: state.academicMonth, category: 'peer', summary }, 40),
        },
        worldFlagsAdded: unlocked ? [`peer_friend_${spec.id}`] : undefined,
        logEntry: summary,
      };
    }

    // COMPLETE_PEER_FAVOR
    const favor = spec.campusFavor;
    const total = action.d20 + action.modifier;
    const degree = evaluateDegreeOfSuccess(action.d20, total, favor.dc);
    const succeeded = degree === 'success' || degree === 'criticalSuccess';
    const nextAttitude = succeeded
      ? degree === 'criticalSuccess'
        ? nextAttitudeTier(nextAttitudeTier(current.attitude))
        : nextAttitudeTier(current.attitude)
      : current.attitude;
    const unlocked = nextAttitude !== 'Indifferent';
    const completedFavorIds =
      succeeded && !current.completedFavorIds.includes(favor.id)
        ? [...current.completedFavorIds, favor.id]
        : current.completedFavorIds;
    const updated: PeerBondRecord = {
      ...current,
      attitude: nextAttitude,
      completedFavorIds,
      advantageUnlocked: current.advantageUnlocked || unlocked,
      specialtyUnlocked: current.specialtyUnlocked || unlocked,
    };

    const summary = succeeded
      ? `${action.characterName} completed "${favor.title}" for ${spec.name} (${total} vs DC ${favor.dc}, ${degree}) — Attitude: ${nextAttitude}.`
      : `${action.characterName} attempted "${favor.title}" for ${spec.name} (${total} vs DC ${favor.dc}, ${degree}) — try again next term.`;
    return {
      ok: true,
      state: {
        ...state,
        peers: { ...state.peers, [spec.id]: updated },
        log: withLogEntry(state, { id: `favor-${nextLogSerial(state)}`, month: state.academicMonth, category: 'peer', summary, degree }, 40),
      },
      worldFlagsAdded: unlocked ? [`peer_friend_${spec.id}`] : undefined,
      xpAwarded: succeeded ? 30 : 0,
      logEntry: summary,
    };
  },
  summarize(state) {
    const befriended = Object.values(state.peers).filter((p) => p.advantageUnlocked).length;
    return [{ label: 'Befriended Peers', value: `${befriended} / ${PEER_STUDENTS.length}` }];
  },
};

export const campusLifeSubsystem: AdventurePathSubsystem<
  SunboughApState,
  CampusLifeSubsystemAction
> = {
  id: 'campus-life',
  name: 'Sunbough Campus & Mask Workshop',
  description: 'Advance academic months, disburse monthly student stipends, spend Quartermaster credit, and craft personal spirit masks.',
  validateAction(state, action) {
    if (action.type === 'SPEND_QUARTERMASTER_CREDIT') {
      const offer = QUARTERMASTER_OFFERS.find((o) => o.id === action.offerId);
      if (!offer) return { ok: false, reason: 'The Quartermaster does not stock that item.' };
      if (offer.costGp > state.quartermasterCreditGp) {
        return {
          ok: false,
          reason: `Insufficient Quartermaster credit (${state.quartermasterCreditGp} gp available, needs ${offer.costGp} gp).`,
        };
      }
    }
    if (action.type === 'CRAFT_SPIRIT_MASK' && !action.motif.trim()) {
      return { ok: false, reason: 'Choose an animal or spirit motif for your academy mask.' };
    }
    if (action.type === 'SET_FIELD_PARTNER' && action.peerId) {
      const peer = state.peers[action.peerId];
      if (!peer || !peer.advantageUnlocked) {
        return { ok: false, reason: 'Reach Friendly or higher attitude with a Spire peer before inviting them as Field Partner.' };
      }
    }
    if (action.type === 'RESOLVE_COURTYARD_NOTICE') {
      const notice = COURTYARD_NOTICES.find((n) => n.id === action.noticeId);
      if (!notice) return { ok: false, reason: 'Unknown Courtyard Notice.' };
      if ((state.resolvedNoticeIds ?? []).includes(action.noticeId)) {
        return { ok: false, reason: 'That seasonal Courtyard Notice has already been resolved.' };
      }
      if (!notice.choices.some((c) => c.id === action.choiceId)) {
        return { ok: false, reason: 'Unknown notice choice.' };
      }
      if ((state.termBeatsRemaining ?? DEFAULT_TERM_BEATS) <= 0) {
        return { ok: false, reason: 'No Term Beats remaining this season — advance the Campus Calendar to open a new term.' };
      }
    }
    if (action.type === 'INSCRIBE_SPIRIT_MASK' && !action.inscription.trim()) {
      return { ok: false, reason: 'Enter a story inscription for your Spirit Mask.' };
    }
    return { ok: true };
  },
  applyAction(state, action): SubsystemActionResult<SunboughApState> {
    if (action.type === 'ADVANCE_TERM_MONTH') {
      const { academicYear: wrappedYear, academicMonth: normalizedMonth } = nextAcademicMonth(state);
      const stipendTotal = Math.max(1, action.partySize) * state.monthlyStipendGp;
      const nextCharacters: Record<string, CharacterAcademiaRecord> = {};
      for (const [id, rec] of Object.entries(state.characters)) {
        nextCharacters[id] = {
          ...rec,
          cramFatiguedToday: false,
          ...(rec.spiritMask ? { spiritMask: { ...rec.spiritMask, dailyUsed: false } } : {}),
        };
      }
      const yearbookCard = buildYearbookSnapshot(state, wrappedYear, normalizedMonth);
      const nextYearbook = [yearbookCard, ...(state.yearbookEntries ?? [])].slice(0, 12);
      const summary = `Advanced to Year ${wrappedYear}, Month ${normalizedMonth} — disbursed ${stipendTotal} gp student stipend (${state.monthlyStipendGp} gp × ${Math.max(1, action.partySize)} scholars) and refreshed ${DEFAULT_TERM_BEATS} Term Beats.`;
      return {
        ok: true,
        state: {
          ...state,
          academicYear: wrappedYear,
          academicMonth: normalizedMonth,
          termBeatsRemaining: DEFAULT_TERM_BEATS,
          yearbookEntries: nextYearbook,
          characters: nextCharacters,
          log: withLogEntry(state, { id: `month-${nextLogSerial(state)}`, month: normalizedMonth, category: 'campus', summary }, 40),
        },
        goldDeltaGp: stipendTotal,
        logEntry: summary,
      };
    }

    if (action.type === 'SPEND_QUARTERMASTER_CREDIT') {
      const offer = QUARTERMASTER_OFFERS.find((o) => o.id === action.offerId)!;
      const remaining = Math.round((state.quartermasterCreditGp - offer.costGp) * 100) / 100;
      const summary = `Requisitioned ${offer.name} from Powder-Court Quartermaster (${offer.costGp} gp credit; ${remaining} gp remaining).`;
      return {
        ok: true,
        state: {
          ...state,
          quartermasterCreditGp: remaining,
          log: withLogEntry(state, { id: `qm-${nextLogSerial(state)}`, month: state.academicMonth, category: 'campus', summary }, 40),
        },
        logEntry: summary,
        itemsGranted: offer.items,
      };
    }

    if (action.type === 'CRAFT_SPIRIT_MASK') {
      const current = ensureCharacterAcademia(state, action.characterId);
      const motif = action.motif.trim();
      const updated: CharacterAcademiaRecord = {
        ...current,
        spiritMask: {
          motif,
          craftedAtMonth: state.academicMonth,
          dailyUsed: false,
          tier: 1,
        },
      };
      const summary = `Crafted personal ${motif} Academy Mask for the First Masking Ceremony.`;
      return {
        ok: true,
        state: {
          ...state,
          characters: { ...state.characters, [action.characterId]: updated },
          log: withLogEntry(state, { id: `mask-${nextLogSerial(state)}`, month: state.academicMonth, category: 'mask', summary }, 40),
        },
        worldFlagsAdded: ['sunbough_mask_crafted'],
        logEntry: summary,
      };
    }

    if (action.type === 'SET_FIELD_PARTNER') {
      const peerSpec = action.peerId ? PEER_STUDENTS.find((p) => p.id === action.peerId) : undefined;
      const summary = peerSpec
        ? `Invited ${peerSpec.name} to accompany the cohort as Field Partner.`
        : 'Cleared active Field Partner slot.';
      return {
        ok: true,
        state: {
          ...state,
          activeFieldPartnerId: peerSpec?.id,
          log: withLogEntry(state, { id: `partner-${nextLogSerial(state)}`, month: state.academicMonth, category: 'peer', summary }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'SET_HOUSE_APPROACH') {
      const spec = action.branch ? HOUSE_APPROACH_SPECS.find((h) => h.branch === action.branch) : undefined;
      const summary = spec
        ? `Adopted ${spec.name} (${spec.virtue}) as the cohort’s opening House Approach.`
        : 'Cleared active House Approach.';
      return {
        ok: true,
        state: {
          ...state,
          activeHouseApproach: spec?.branch,
          log: withLogEntry(state, { id: `approach-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'RESOLVE_COURTYARD_NOTICE') {
      const notice = COURTYARD_NOTICES.find((n) => n.id === action.noticeId)!;
      const choice = notice.choices.find((c) => c.id === action.choiceId)!;
      const prevEthos = ensureEthos(state);
      const nextEthos = { ...prevEthos, [choice.ethos]: prevEthos[choice.ethos] + 1 };
      const beatsLeft = Math.max(0, (state.termBeatsRemaining ?? DEFAULT_TERM_BEATS) - 1);

      let nextPeers = state.peers;
      const flagsAdded: string[] = [];
      if (choice.worldFlag) flagsAdded.push(choice.worldFlag);
      if (choice.peerId && state.peers[choice.peerId]) {
        const curPeer = state.peers[choice.peerId];
        const nextAttitude = nextAttitudeTier(curPeer.attitude);
        const unlocked = nextAttitude !== 'Indifferent';
        nextPeers = {
          ...state.peers,
          [choice.peerId]: {
            ...curPeer,
            attitude: nextAttitude,
            advantageUnlocked: curPeer.advantageUnlocked || unlocked,
            specialtyUnlocked: curPeer.specialtyUnlocked || unlocked,
          },
        };
        if (unlocked) flagsAdded.push(`peer_friend_${choice.peerId}`);
      }

      const summary = `${notice.title}: ${choice.outcome}` + (choice.keepsakeNote ? ` (Keepsake: ${choice.keepsakeNote})` : '');
      return {
        ok: true,
        state: {
          ...state,
          termBeatsRemaining: beatsLeft,
          ethos: nextEthos,
          peers: nextPeers,
          resolvedNoticeIds: [...(state.resolvedNoticeIds ?? []), notice.id],
          log: withLogEntry(state, { id: `notice-${nextLogSerial(state)}`, month: state.academicMonth, category: 'campus', summary }, 40),
        },
        ...(flagsAdded.length > 0 ? { worldFlagsAdded: flagsAdded } : {}),
        logEntry: summary,
      };
    }

    if (action.type === 'INSCRIBE_SPIRIT_MASK') {
      const current = ensureCharacterAcademia(state, action.characterId);
      if (!current.spiritMask) {
        return { ok: false, state, reason: 'Craft a personal academy mask before inscribing memories onto it.' };
      }
      const text = action.inscription.trim();
      const existing = state.maskInscriptions?.[action.characterId] ?? [];
      const nextMap = {
        ...(state.maskInscriptions ?? {}),
        [action.characterId]: [...existing, text].slice(-6),
      };
      const summary = `Inscribed "${text}" onto ${current.spiritMask.motif} Spirit Mask.`;
      return {
        ok: true,
        state: {
          ...state,
          maskInscriptions: nextMap,
          log: withLogEntry(state, { id: `inscribe-${nextLogSerial(state)}`, month: state.academicMonth, category: 'mask', summary }, 40),
        },
        logEntry: summary,
      };
    }

    if (action.type === 'RECORD_TALL_TALE') {
      const prevEthos = ensureEthos(state);
      const nextEthos = { ...prevEthos, trickster: prevEthos.trickster + 1, peacemaker: prevEthos.peacemaker + 1 };
      const record = {
        id: `tale-${nextLogSerial(state)}`,
        title: action.title.trim() || 'Tall Tale of the Story-Singers Pavilion',
        enthusiasm: action.enthusiasm,
        storyLines: [...action.storyLines],
      };
      const summary = `Performed "${record.title}" at the Tall Tails Contest (Audience Enthusiasm ${record.enthusiasm}).`;
      return {
        ok: true,
        state: {
          ...state,
          ethos: nextEthos,
          tallTalesChronicle: [record, ...(state.tallTalesChronicle ?? [])].slice(0, 8),
          log: withLogEntry(state, { id: `tale-log-${nextLogSerial(state)}`, month: state.academicMonth, category: 'campus', summary }, 40),
        },
        worldFlagsAdded: ['s5_tall_tails_complete'],
        logEntry: summary,
      };
    }

    if (action.type === 'SET_MENTORSHIP_STYLE') {
      const nextStyles = {
        ...(state.studentMentorshipStyle ?? {}),
        [action.arcId]: action.style,
      };
      const prevEthos = ensureEthos(state);
      const ethosKey = action.style === 'structured' ? 'archivist' : action.style === 'creative' ? 'peacemaker' : 'protector';
      const summary = `Set Book 3 Faculty mentorship style for "${action.arcId}" to ${action.style}.`;
      return {
        ok: true,
        state: {
          ...state,
          studentMentorshipStyle: nextStyles,
          ethos: { ...prevEthos, [ethosKey]: prevEthos[ethosKey] + 1 },
          log: withLogEntry(state, { id: `mentor-${nextLogSerial(state)}`, month: state.academicMonth, category: 'academia', summary }, 40),
        },
        logEntry: summary,
      };
    }

    // TOGGLE_MASK_ACTIVATION
    const current = ensureCharacterAcademia(state, action.characterId);
    if (!current.spiritMask) {
      return { ok: false, state, reason: 'Craft a personal academy mask before activating it.' };
    }
    const updated: CharacterAcademiaRecord = {
      ...current,
      spiritMask: { ...current.spiritMask, dailyUsed: action.dailyUsed },
    };
    const summary = action.dailyUsed
      ? `Activated ${current.spiritMask.motif} Mask daily resonance.`
      : `Reset ${current.spiritMask.motif} Mask daily resonance after rest.`;
    return {
      ok: true,
      state: {
        ...state,
        characters: { ...state.characters, [action.characterId]: updated },
        log: withLogEntry(state, { id: `mask-act-${nextLogSerial(state)}`, month: state.academicMonth, category: 'mask', summary }, 40),
      },
      logEntry: summary,
    };
  },
  summarize(state) {
    const masksCrafted = Object.values(state.characters).filter((c) => Boolean(c.spiritMask)).length;
    return [
      { label: 'Quartermaster Credit', value: `${state.quartermasterCreditGp} gp` },
      { label: 'Masks Crafted', value: `${masksCrafted}` },
    ];
  },
};

// ── BOOK 3: HOWL OF THE ENDLESS TEMPEST — EXPEDITION & REBELLION ENGINE ───────

export const BOOK3_TEACHER_ARCS: readonly {
  readonly id: Book3TeacherArcId;
  readonly title: string;
  readonly focusStudents: string;
  readonly summary: string;
}[] = [
  {
    id: 'evening-reminiscing',
    title: 'Evening Reminiscing',
    focusStudents: 'Dario Cipher & Sadia Omen',
    summary: 'Trace hidden campus constellation runes in the Tree-Stump Library with your former dorm-mates.',
  },
  {
    id: 'runaway-experiment',
    title: 'Runaway Experiment',
    focusStudents: 'Goss & the Weavekin Trio',
    summary: 'Contain an escaped evocation refuse-eater inside Spire Dormitory and soothe furious neighbors.',
  },
  {
    id: 'sparring-and-study',
    title: 'Sparring & Study',
    focusStudents: 'Onyija (Staff-Magus)',
    summary: 'Hold a 1v1 mentoring duel using Assess Performance to earn up to 4 Appraisal Points.',
  },
  {
    id: 'heroic-tales',
    title: 'Heroic Tales',
    focusStudents: 'Fardren & Seloza',
    summary: 'Share truthful fieldwork tales, weigh a poacher-trail permit, and help Seloza reframe his survival memoir.',
  },
  {
    id: 'lifelong-student',
    title: 'The Lifelong Student',
    focusStudents: 'Jumino & Lore-Keeper Tunde Osei',
    summary: 'Consult Tunde Osei, locate Jumino in Kafira’s botanical gardens, and reconcile him with his apothecary brother.',
  },
];

export const IXAMA_RELIC_SPECS: readonly {
  readonly id: IxamaRelicId;
  readonly label: string;
  readonly locationHint: string;
}[] = [
  { id: 'glazed-vase', label: 'Cloud-Glazed Amphora Vase', locationHint: 'Ssira-Veth’s antique sanctum (A5)' },
  { id: 'dragon-rune-bracelet', label: 'Cloud Dragon Rune Bracelet', locationHint: 'Bog Mummy Amalgamation at Mural Wall (A6)' },
  { id: 'mosaic-name-tile', label: 'Loose Mosaic Name Tile ("Ixama")', locationHint: 'Collapsed courtyard mural rubble (A6)' },
  { id: 'petrified-eggs', label: 'Petrified Cloud-Dragon Clutch', locationHint: 'Sealed Hatchery alcove (A7)' },
  { id: 'book1-campus-map', label: 'Old Sunbough Founding Chart', locationHint: 'Carried forward from Book 1 archives' },
];

export const JULARA_FACTION_SPECS: readonly {
  readonly id: JularaFactionId;
  readonly name: string;
  readonly leader: string;
  readonly missionSummary: string;
}[] = [
  {
    id: 'iron-tail-smiths',
    name: 'Iron-Tail Blacksmiths',
    leader: 'Zihara & Ukuyo Iron-Tail',
    missionSummary: 'Smuggle stockpiled rebel weapons out of the forge cellar by disguised wagon or storm-whipped rope bridge.',
  },
  {
    id: 'third-current-guild',
    name: 'Third Current Guild',
    leader: 'Grinning Lexa',
    missionSummary: 'Trade favors with Julara’s thieves’ guild and settle honor in a 1v1 nonlethal bout.',
  },
  {
    id: 'captain-briar-rains',
    name: 'Disbanded Town Watch',
    leader: 'Captain Eight Briar-Rains',
    missionSummary: 'Diagnose and lift the magical sky-fear curse inflicted on the captain by Ajban’s blade.',
  },
  {
    id: 'imara-hearthstone',
    name: 'Julara Alehouse Regulars',
    leader: 'Imara Hearthstone',
    missionSummary: 'Earn the tavern keeper’s backing (greatly eased if Gully was rescued from the Vacant Eye).',
  },
];

export const SACRIFICE_CLOCK_CAPTIVES: readonly {
  readonly order: number;
  readonly hourThreshold: number;
  readonly name: string;
  readonly role: string;
  readonly bossBonusSummary: string;
}[] = [
  { order: 1, hourThreshold: 12, name: 'Mirella of Kituva', role: 'River Fisher', bossBonusSummary: '+1 status to saves' },
  { order: 2, hourThreshold: 24, name: 'Bram Oar-Wright', role: 'Skiff Builder', bossBonusSummary: '+1 status to saves & AC' },
  { order: 3, hourThreshold: 36, name: 'Nessa Clay-Finger', role: 'Kiln Potter', bossBonusSummary: '+1 status to saves, AC & attacks/DCs' },
  { order: 4, hourThreshold: 48, name: 'Taro Net-Mender', role: 'Village Elder', bossBonusSummary: '+2 saves, +1 AC & attacks/DCs' },
  { order: 5, hourThreshold: 60, name: 'Sira Seed-Keeper', role: 'Herbalist', bossBonusSummary: '+2 saves & AC, +1 attacks/DCs' },
  { order: 6, hourThreshold: 72, name: 'Kolnaka (Iboka’s Father)', role: 'Village Steward', bossBonusSummary: '+2 status to saves, AC & attacks/DCs' },
];

export function createDefaultBook3State(): Book3ExpeditionState {
  return {
    facultyInducted: false,
    ubaInCohort: false,
    completedTeacherArcs: [],
    appraisalPoints: 0,
    ibokaDecision: 'undecided',
    ixamaRelicsFound: [],
    ixamaOutcome: 'unresolved',
    downtimeMonthsCompleted: 0,
    kituvaRestorationPoints: 0,
    practicalResearchSitesCompleted: [],
    dragonDiscipleInsightUnlocked: false,
    bharlaArmorDestroyed: false,
    scaleLordsAllied: false,
    veskEndorsed: false,
    giftForetoldStatus: 'unclaimed',
    vacantEyeRoute: 'undecided',
    gullyRescued: false,
    ibokaRescued: false,
    ridingFrogsSecured: false,
    halbrixOutcome: 'unresolved',
    jularaRecruitedFactions: [],
    heverinRedeemed: false,
    sacrificeClockHours: 0,
    sacrificeClockStopped: false,
    korideLettersFound: false,
  };
}

export function ensureBook3State(state: SunboughApState): Book3ExpeditionState {
  return state.book3 ?? createDefaultBook3State();
}

export function getKituvaRestorationTier(points: number): {
  readonly tier: 0 | 1 | 2 | 3;
  readonly label: string;
  readonly casualtySummary: string;
  readonly aidDcDelta: number;
} {
  if (points >= 5) {
    return {
      tier: 3,
      label: 'Fortified & Thriving (5+ pts)',
      casualtySummary: 'Stilt shelters and palisade warnings kept losses minimal; villagers rally eagerly (-2 aid DCs).',
      aidDcDelta: -2,
    };
  }
  if (points >= 3) {
    return {
      tier: 2,
      label: 'Sturdy & Recovering (3–4 pts)',
      casualtySummary: 'Reinforced homes blunted the raid; several elders escaped into the reeds (-1 aid DCs).',
      aidDcDelta: -1,
    };
  }
  if (points >= 1) {
    return {
      tier: 1,
      label: 'Patched Foundations (1–2 pts)',
      casualtySummary: 'Partial repairs saved the granary, though heavy smoke and injuries slow recovery (standard DCs).',
      aidDcDelta: 0,
    };
  }
  return {
    tier: 0,
    label: 'Unrepaired & Vulnerable (0 pts)',
    casualtySummary: 'Unchecked rot left Kituva exposed; rubble and grief weigh heavily on survivors (+2 aid DCs).',
    aidDcDelta: 2,
  };
}

/** Level 8 Knights holding the Julara Alehouse for 0 to 4 allied factions.
 * For a level 11 party that is 90, 90, 60, 60 or 30 XP: Moderate with little help, Low with every faction. */
const JULARA_GARRISON = [6, 6, 4, 4, 2] as const;

export function computeJularaGarrisonCount(recruitedCount: number): number {
  return JULARA_GARRISON[Math.min(4, Math.max(0, recruitedCount))];
}

/** Computes Ajban Kimora & Keshra's status empowerment from elapsed 12-hour Sacrifice Clock intervals. */
export function computeSacrificeBossTier(hoursElapsed: number): {
  readonly sacrificesCompleted: number;
  readonly captivesRemaining: number;
  readonly savesBonus: number;
  readonly acBonus: number;
  readonly attackDcBonus: number;
  readonly summary: string;
} {
  const clamped = Math.max(0, Math.min(72, Math.floor(hoursElapsed)));
  const sacrificesCompleted = Math.min(6, Math.floor(clamped / 12));
  const captivesRemaining = 6 - sacrificesCompleted;
  const savesBonus = sacrificesCompleted >= 4 ? 2 : sacrificesCompleted >= 1 ? 1 : 0;
  const acBonus = sacrificesCompleted >= 5 ? 2 : sacrificesCompleted >= 2 ? 1 : 0;
  const attackDcBonus = sacrificesCompleted >= 6 ? 2 : sacrificesCompleted >= 3 ? 1 : 0;
  const summary =
    sacrificesCompleted === 0
      ? 'No sacrifices completed — all 6 captives alive (boss unempowered).'
      : `${sacrificesCompleted}/6 sacrifices completed (${captivesRemaining} captives left) — Boss & Priest gain +${savesBonus} saves, +${acBonus} AC, +${attackDcBonus} attacks/DCs.`;
  return { sacrificesCompleted, captivesRemaining, savesBonus, acBonus, attackDcBonus, summary };
}

export const book3ExpeditionSubsystem: AdventurePathSubsystem<
  SunboughApState,
  Book3ExpeditionSubsystemAction
> = {
  id: 'book3-expedition',
  name: 'Book 3 Faculty Expedition & Julara Rebellion',
  description:
    'Tracks Lore-Speaker faculty mentorship, Onyija Appraisal Points, Red-Silt Practical Research & Kituva Restoration, Ixama’s 5 relics, Savanna Scale-Lords alliance, Vacant Eye reform, Julara’s 4-faction rebellion, and the 12-hour Sacrifice Clock.',
  validateAction(state, action) {
    const b3 = ensureBook3State(state);
    if (action.type === 'ALLOCATE_BOOK3_DOWNTIME_MONTH' && b3.downtimeMonthsCompleted >= 3 && action.site !== 'vacant-eye-observatory') {
      return { ok: false, reason: 'All 3 Red-Silt expedition downtime months have already been allocated.' };
    }
    if (action.type === 'REDEEM_FATHER_HEVERIN' && b3.jularaRecruitedFactions.length < 3) {
      return {
        ok: false,
        reason: `Father Heverin requires at least 3 recruited Julara factions before his dawn Oathbow redemption (${b3.jularaRecruitedFactions.length}/3).`,
      };
    }
    if (action.type === 'ADVANCE_SACRIFICE_CLOCK' && b3.sacrificeClockStopped) {
      return { ok: false, reason: 'The Smuggler Caves Sacrifice Clock has already been stopped.' };
    }
    return { ok: true };
  },
  applyAction(state, action): SubsystemActionResult<SunboughApState> {
    const b3 = ensureBook3State(state);

    if (action.type === 'INDUCT_BOOK3_FACULTY') {
      const nextCharacters: Record<string, CharacterAcademiaRecord> = {};
      for (const [id, rec] of Object.entries(state.characters)) {
        nextCharacters[id] = { ...rec, rank: 'lore-speaker' };
      }
      const nextB3: Book3ExpeditionState = {
        ...b3,
        facultyInducted: true,
        ubaInCohort: Boolean(action.ubaSparedInBook2),
      };
      const summary = action.ubaSparedInBook2
        ? 'Inducted as Lore-Speaker faculty under High Sun-Warden Oyambe (12 gp/mo stipend); rehabilitated Furnace-Pot Uba joins your cohort!'
        : 'Inducted as Lore-Speaker faculty under High Sun-Warden Oyambe (12 gp/mo stipend) and assigned your first field cohort.';
      return {
        ok: true,
        state: {
          ...state,
          bookNumber: Math.max(state.bookNumber, 3) as SunboughApState['bookNumber'],
          monthlyStipendGp: Math.max(state.monthlyStipendGp, 12),
          characters: nextCharacters,
          book3: nextB3,
          log: withLogEntry(state, { id: `b3-induct-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: ['s8_faculty_inducted'],
        logEntry: summary,
      };
    }

    if (action.type === 'RECORD_TEACHER_ARC') {
      const completedTeacherArcs = b3.completedTeacherArcs.includes(action.arcId)
        ? b3.completedTeacherArcs
        : [...b3.completedTeacherArcs, action.arcId];
      const appraisalPoints = Math.max(0, Math.min(4, b3.appraisalPoints + (action.appraisalPointsDelta ?? 0)));
      const spec = BOOK3_TEACHER_ARCS.find((a) => a.id === action.arcId);
      const summary =
        `Completed Teacher Life arc "${spec?.title ?? action.arcId}"` +
        (action.appraisalPointsDelta ? ` (Onyija Appraisal Points: ${appraisalPoints}/4).` : '.');
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, completedTeacherArcs, appraisalPoints },
          log: withLogEntry(state, { id: `b3-arc-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: [`s8_arc_${action.arcId.replace(/-/g, '_')}`],
        logEntry: summary,
      };
    }

    if (action.type === 'SET_IBOKA_DECISION') {
      const summary =
        action.decision === 'rejoined-expedition'
          ? 'Persuaded Iboka to rejoin the Red-Silt Practical Research expedition while her father Kolnaka tends Kituva.'
          : 'Supported Iboka remaining in Kituva beside her father Kolnaka (she will face the raiders alongside the villagers).';
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, ibokaDecision: action.decision },
          log: withLogEntry(state, { id: `b3-iboka-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: [
          action.decision === 'rejoined-expedition' ? 's8_iboka_joined_expedition' : 's8_iboka_stayed_in_kituva',
        ],
        logEntry: summary,
      };
    }

    if (action.type === 'COLLECT_IXAMA_RELIC') {
      const ixamaRelicsFound = b3.ixamaRelicsFound.includes(action.relicId)
        ? b3.ixamaRelicsFound
        : [...b3.ixamaRelicsFound, action.relicId];
      const spec = IXAMA_RELIC_SPECS.find((r) => r.id === action.relicId);
      const summary = `Recovered Cloud Dragon relic "${spec?.label ?? action.relicId}" (${ixamaRelicsFound.length}/5 collected for Remind parley).`;
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, ixamaRelicsFound },
          log: withLogEntry(state, { id: `b3-relic-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: [`s8_relic_${action.relicId.replace(/-/g, '_')}`],
        logEntry: summary,
      };
    }

    if (action.type === 'RESOLVE_IXAMA_PARLEY') {
      const summary =
        action.outcome === 'pacified'
          ? `Reminded Ixama of her ancient friendship with Sunbough using ${b3.ixamaRelicsFound.length}/5 relics — peaceful pact forged at Red-Silt!`
          : 'Defeated the poison-wracked Cloud Dragon Ixama in combat inside the Red-Silt hatchery.';
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, ixamaOutcome: action.outcome },
          log: withLogEntry(state, { id: `b3-ixama-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: [action.outcome === 'pacified' ? 's8_ixama_pacified' : 's8_ixama_slain'],
        logEntry: summary,
      };
    }

    if (action.type === 'ALLOCATE_BOOK3_DOWNTIME_MONTH') {
      const site = action.site ?? 'red-silt-ruins';
      const dc = site === 'vacant-eye-observatory' ? 27 : 25;
      const total = action.d20 + action.modifier;
      const degree = evaluateDegreeOfSuccess(action.d20, total, dc);

      if (action.activity === 'practical-research') {
        const current = ensureCharacterAcademia(state, action.characterId);
        const branchDelta = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
        const updatedChar = applyStudyIncrement(current, 'primary', branchDelta, action.characterLevel);
        const sites = b3.practicalResearchSitesCompleted.includes(site)
          ? b3.practicalResearchSitesCompleted
          : [...b3.practicalResearchSitesCompleted, site];
        const unlockedDragonDisciple =
          b3.dragonDiscipleInsightUnlocked || (site === 'red-silt-ruins' && degree === 'criticalSuccess');
        const nextMonths =
          site === 'red-silt-ruins' ? Math.min(3, b3.downtimeMonthsCompleted + 1) : b3.downtimeMonthsCompleted;
        const summary =
          `${action.characterName} conducted Practical Research at ${site === 'red-silt-ruins' ? 'Red-Silt Ruins' : 'Vacant Eye Observatory'} (${total} vs DC ${dc}, ${degree})` +
          (branchDelta > 0 ? ` — Primary Branch +${branchDelta}` : '') +
          (unlockedDragonDisciple && !b3.dragonDiscipleInsightUnlocked ? ' · Unlocked Cloud Dragon Disciple insight!' : '.');
        return {
          ok: true,
          state: {
            ...state,
            ...nextAcademicMonth(state),
            characters: { ...state.characters, [action.characterId]: updatedChar },
            book3: {
              ...b3,
              downtimeMonthsCompleted: nextMonths,
              practicalResearchSitesCompleted: sites,
              dragonDiscipleInsightUnlocked: unlockedDragonDisciple,
            },
            log: withLogEntry(state, { id: `b3-pr-${nextLogSerial(state)}`, month: nextAcademicMonth(state).academicMonth, category: 'expedition', summary, degree }, 60),
          },
          worldFlagsAdded: unlockedDragonDisciple ? ['s8_dragon_disciple_unlocked'] : undefined,
          logEntry: summary,
        };
      }

      // rebuild-kituva
      const ptsDelta = degree === 'criticalSuccess' ? 2 : degree === 'success' ? 1 : 0;
      const nextPts = b3.kituvaRestorationPoints + ptsDelta;
      const tier = getKituvaRestorationTier(nextPts);
      const nextMonths = Math.min(3, b3.downtimeMonthsCompleted + 1);
      const summary = `${action.characterName} rebuilt Kituva defenses (${total} vs DC ${dc}, ${degree}) — +${ptsDelta} Restoration Pts (Total: ${nextPts} · ${tier.label}).`;
      return {
        ok: true,
        state: {
          ...state,
          ...nextAcademicMonth(state),
          book3: {
            ...b3,
            downtimeMonthsCompleted: nextMonths,
            kituvaRestorationPoints: nextPts,
          },
          log: withLogEntry(state, { id: `b3-kituva-${nextLogSerial(state)}`, month: nextAcademicMonth(state).academicMonth, category: 'expedition', summary, degree }, 60),
        },
        worldFlagsAdded: nextPts >= 5 ? ['s8_kituva_fortified'] : nextPts >= 3 ? ['s8_kituva_restored'] : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_SCALE_LORDS') {
      const nextB3: Book3ExpeditionState = {
        ...b3,
        bharlaArmorDestroyed: action.bharlaArmorDestroyed ?? b3.bharlaArmorDestroyed,
        scaleLordsAllied: action.scaleLordsAllied ?? b3.scaleLordsAllied,
        veskEndorsed: action.veskEndorsed ?? b3.veskEndorsed,
        giftForetoldStatus: action.giftForetoldStatus ?? b3.giftForetoldStatus,
      };
      const flags: string[] = [];
      if (nextB3.bharlaArmorDestroyed) flags.push('s9_bharla_armor_destroyed');
      if (nextB3.scaleLordsAllied) flags.push('s9_scale_lords_allied');
      if (nextB3.veskEndorsed) flags.push('s9_vesk_endorsed');
      if (nextB3.giftForetoldStatus === 'active') flags.push('s9_gift_foretold_active');
      const summary = `Updated Savanna Scale-Lords record (Allied: ${nextB3.scaleLordsAllied ? 'Yes' : 'No'}, Vesk Endorsed: ${nextB3.veskEndorsed ? 'Yes' : 'No'}, Gift Foretold: ${nextB3.giftForetoldStatus}).`;
      return {
        ok: true,
        state: {
          ...state,
          book3: nextB3,
          log: withLogEntry(state, { id: `b3-scale-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'UPDATE_VACANT_EYE') {
      const nextB3: Book3ExpeditionState = {
        ...b3,
        vacantEyeRoute: action.route ?? b3.vacantEyeRoute,
        gullyRescued: action.gullyRescued ?? b3.gullyRescued,
        ibokaRescued: action.ibokaRescued ?? b3.ibokaRescued,
        ridingFrogsSecured: action.ridingFrogsSecured ?? b3.ridingFrogsSecured,
        halbrixOutcome: action.halbrixOutcome ?? b3.halbrixOutcome,
      };
      const flags: string[] = [];
      if (nextB3.gullyRescued) flags.push('s10_gully_rescued');
      if (nextB3.ibokaRescued) flags.push('s10_iboka_rescued');
      if (nextB3.ridingFrogsSecured) flags.push('s10_riding_frogs_secured');
      if (nextB3.halbrixOutcome === 'reformed-pact') flags.push('s10_halbrix_reformed');
      const summary = `Updated Vacant Eye ledger (Route: ${nextB3.vacantEyeRoute}, Gully: ${nextB3.gullyRescued ? 'Freed' : 'Held'}, Halbrix: ${nextB3.halbrixOutcome}).`;
      return {
        ok: true,
        state: {
          ...state,
          book3: nextB3,
          log: withLogEntry(state, { id: `b3-eye-${nextLogSerial(state)}`, month: state.academicMonth, category: 'expedition', summary }, 60),
        },
        worldFlagsAdded: flags.length ? flags : undefined,
        logEntry: summary,
      };
    }

    if (action.type === 'RECRUIT_JULARA_FACTION') {
      const jularaRecruitedFactions = b3.jularaRecruitedFactions.includes(action.factionId)
        ? b3.jularaRecruitedFactions
        : [...b3.jularaRecruitedFactions, action.factionId];
      const garrison = computeJularaGarrisonCount(jularaRecruitedFactions.length);
      const spec = JULARA_FACTION_SPECS.find((f) => f.id === action.factionId);
      const summary = `Recruited ${spec?.name ?? action.factionId} (${jularaRecruitedFactions.length}/4 Julara allies — Alehouse garrison: ${garrison} foes).`;
      const flags = [`s11_ally_${action.factionId.replace(/-/g, '_')}`];
      if (jularaRecruitedFactions.length >= 2) flags.push('s11_rebellion_ready');
      if (jularaRecruitedFactions.length >= 3) flags.push('s11_rebellion_strong');
      if (jularaRecruitedFactions.length >= 4) flags.push('s11_rebellion_full');
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, jularaRecruitedFactions },
          log: withLogEntry(state, { id: `b3-julara-${nextLogSerial(state)}`, month: state.academicMonth, category: 'rebellion', summary }, 60),
        },
        worldFlagsAdded: flags,
        logEntry: summary,
      };
    }

    if (action.type === 'REDEEM_FATHER_HEVERIN') {
      const summary = 'Dawn pep talk restored Father Heverin Dagamba’s faith — his hunting bow awakens as a speaking Oathbow!';
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, heverinRedeemed: true },
          log: withLogEntry(state, { id: `b3-heverin-${nextLogSerial(state)}`, month: state.academicMonth, category: 'rebellion', summary }, 60),
        },
        worldFlagsAdded: ['s11_heverin_redeemed'],
        logEntry: summary,
      };
    }

    if (action.type === 'ADVANCE_SACRIFICE_CLOCK') {
      const nextHours = Math.max(0, Math.min(72, b3.sacrificeClockHours + action.hoursDelta));
      const tier = computeSacrificeBossTier(nextHours);
      const summary = `Smuggler Caves Sacrifice Clock advanced +${action.hoursDelta}h → ${nextHours}h elapsed${action.reason ? ` (${action.reason})` : ''}. ${tier.summary}`;
      return {
        ok: true,
        state: {
          ...state,
          book3: { ...b3, sacrificeClockHours: nextHours },
          log: withLogEntry(state, { id: `b3-clock-${nextLogSerial(state)}`, month: state.academicMonth, category: 'rebellion', summary }, 60),
        },
        logEntry: summary,
      };
    }

    // STOP_SACRIFICE_CLOCK
    const nextB3: Book3ExpeditionState = {
      ...b3,
      sacrificeClockStopped: true,
      korideLettersFound: action.korideLettersFound ?? b3.korideLettersFound,
    };
    const tier = computeSacrificeBossTier(nextB3.sacrificeClockHours);
    const summary =
      `Halted the Smuggler Caves Sacrifice Clock at ${nextB3.sacrificeClockHours}h (${tier.captivesRemaining}/6 captives saved)` +
      (nextB3.korideLettersFound ? ' and recovered Instructor Koride’s secret Caustic Egg letters!' : '.');
    return {
      ok: true,
      state: {
        ...state,
        book3: nextB3,
        log: withLogEntry(state, { id: `b3-stop-${nextLogSerial(state)}`, month: state.academicMonth, category: 'rebellion', summary }, 60),
      },
      worldFlagsAdded: [
        's11_ajban_defeated',
        ...(nextB3.korideLettersFound ? ['s11_koride_letters_found'] : []),
      ],
      logEntry: summary,
    };
  },
  summarize(state) {
    const b3 = ensureBook3State(state);
    const tier = computeSacrificeBossTier(b3.sacrificeClockHours);
    return [
      { label: 'Teacher Arcs', value: `${b3.completedTeacherArcs.length}/5` },
      { label: 'Kituva Restoration', value: `${b3.kituvaRestorationPoints} pts` },
      { label: 'Julara Allies', value: `${b3.jularaRecruitedFactions.length}/4` },
      { label: 'Sacrifice Clock', value: b3.sacrificeClockStopped ? 'HALTED' : `${b3.sacrificeClockHours}h (${tier.captivesRemaining} safe)` },
    ];
  },
};
