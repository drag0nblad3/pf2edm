import type {
  CampaignState,
  Combatant,
  CombatEncounterData,
  ConditionInstance,
} from '../../../types/pf2e';
import type { EffectCheckModifier } from '../../../lib/rules/effects/conditions';
import { applyCombatHealing } from '../../../lib/rules/integration/combatHealing';
import { settleCombatConditionGrants } from '../../../lib/rules/integration/combatConditionGrants';
import { isNear } from '../../../lib/rules/combat/gridGeometry';
import type {
  AcademyBranchId,
  SunboughApState,
  SunboughEthosKey,
  SunboughEthosScores,
  SunboughYearbookEntry,
} from './types';

export interface SunboughActivePowerSpec {
  readonly id: string;
  readonly name: string;
  readonly keepsakeName: string;
  readonly actionCost: 1 | 2;
  readonly frequency: string;
  readonly targetKind: 'self' | 'ally' | 'enemy';
  readonly rangeFt: number;
  readonly summary: string;
  readonly mechanicalContract: string;
}

export interface SunboughPowerExecutionResult {
  readonly ok: boolean;
  readonly combatants: Combatant[];
  readonly detail: string;
  readonly actionsSpent: number;
}

export interface SunboughCombatProjection {
  readonly partyStartingConditions: Readonly<Record<string, readonly ConditionInstance[]>>;
  readonly partyStartingResistances: Readonly<Record<string, readonly { type: string; value: number }[]>>;
  readonly partyRelicPowers: Readonly<Record<string, readonly SunboughActivePowerSpec[]>>;
  readonly nonlethalDcReduction: number;
}

export type SunboughCampaignPhase =
  | 'book1-initiate-term'
  | 'book2-kafira-civic'
  | 'book3-faculty-mentor'
  | 'book4plus-diplomat-archmage';

export interface SunboughPhaseSummary {
  readonly phase: SunboughCampaignPhase;
  readonly bookNumber: 1 | 2 | 3 | 4 | 5 | 6;
  readonly rankTitle: string;
  readonly subtitle: string;
  readonly peerCohortStatus: string;
}

export interface SunboughSeasonInfo {
  readonly name: 'Monsoon Rains' | 'Golden Harvest' | 'Dry Wind' | 'Convocation Sun';
  readonly vignette: string;
}

export interface CourtyardNoticeChoice {
  readonly id: string;
  readonly label: string;
  readonly branchHint?: AcademyBranchId;
  readonly ethos: SunboughEthosKey;
  readonly outcome: string;
  readonly peerId?: string;
  readonly worldFlag?: string;
  readonly keepsakeNote?: string;
}

export interface CourtyardNoticeSpec {
  readonly id: string;
  readonly minBook: 1 | 2 | 3 | 4;
  readonly maxBook: 1 | 2 | 3 | 4 | 6;
  readonly season?: SunboughSeasonInfo['name'];
  readonly title: string;
  readonly postedBy: string;
  readonly prompt: string;
  readonly choices: readonly CourtyardNoticeChoice[];
}

export interface HouseApproachSpec {
  readonly branch: AcademyBranchId;
  readonly name: string;
  readonly virtue: string;
  readonly motto: string;
  readonly ethos: SunboughEthosKey;
  readonly tacticalSummary: string;
  readonly checkModifiers: readonly EffectCheckModifier[];
}

export interface FieldPartnerSpec {
  readonly peerId: string;
  readonly name: string;
  readonly branch: AcademyBranchId;
  readonly powerId: string;
  readonly powerName: string;
  readonly actionCost: 1 | 2;
  readonly targetKind: 'self' | 'ally' | 'enemy';
  readonly rangeFt: number;
  readonly banter: string;
  readonly summary: string;
  readonly mechanicalContract: string;
}

export interface KafiraMysteryThreadSpec {
  readonly id: string;
  readonly commissionTitle: string;
  readonly flag: string;
  readonly pinnedClue: string;
}

export interface TallTalesRoundSpec {
  readonly round: number;
  readonly prompt: string;
  readonly options: readonly {
    readonly id: string;
    readonly label: string;
    readonly ethos: SunboughEthosKey;
    readonly enthusiasmGain: number;
    readonly line: string;
  }[];
}

export const DEFAULT_TERM_BEATS = 3;

export const EMPTY_ETHOS: SunboughEthosScores = {
  peacemaker: 0,
  archivist: 0,
  protector: 0,
  trickster: 0,
};

export function ensureEthos(state: SunboughApState | null): SunboughEthosScores {
  return {
    peacemaker: state?.ethos?.peacemaker ?? 0,
    archivist: state?.ethos?.archivist ?? 0,
    protector: state?.ethos?.protector ?? 0,
    trickster: state?.ethos?.trickster ?? 0,
  };
}

export function getSunboughSeason(month: number): SunboughSeasonInfo {
  const normalized = ((Math.max(1, Math.floor(month)) - 1) % 12) + 1;
  if (normalized <= 3) {
    return {
      name: 'Monsoon Rains',
      vignette: 'Warm curtains of rain drum on the Welcome Walk awnings; paper lanterns glow beneath the banyan eaves.',
    };
  }
  if (normalized <= 6) {
    return {
      name: 'Golden Harvest',
      vignette: 'Spice barges crowd Nantambu’s canals and students trade fresh mango-ginger cakes between outdoor seminars.',
    };
  }
  if (normalized <= 9) {
    return {
      name: 'Dry Wind',
      vignette: 'Red savanna dust rides the high breeze across the Spire roofs; kites and gliding lines dot the dusk sky.',
    };
  }
  return {
    name: 'Convocation Sun',
    vignette: 'Brass chimes ring from the Tree-Stump Library as senior Attendants prepare thesis defenses and masking rites.',
  };
}

/**
 * Derive the party's current Magaambyan campaign phase from world flags, completed sessions,
 * and recorded state so the Campus Hub and peer cohort evolve naturally across the years.
 */
export function deriveSunboughCampaignPhase(
  worldFlags: readonly string[],
  completedSessionCount: number,
  state: SunboughApState | null,
): SunboughPhaseSummary {
  const flags = new Set(worldFlags);
  const highestBook = Math.max(
    state?.bookNumber ?? 1,
    flags.has('s16_plaza_pact_sealed') || completedSessionCount >= 15 ? 5
      : flags.has('s12_embassy_commissioned') || completedSessionCount >= 11 ? 4
        : flags.has('s7_graduation_complete') || flags.has('s8_faculty_inducted') || state?.book3?.facultyInducted || completedSessionCount >= 7 ? 3
          : flags.has('sunbough_caverns_cleared') || flags.has('s4_ceremony_complete') || completedSessionCount >= 3 ? 2
            : 1,
  ) as 1 | 2 | 3 | 4 | 5 | 6;

  if (highestBook >= 4) {
    return {
      phase: 'book4plus-diplomat-archmage',
      bookNumber: highestBook,
      rankTitle: highestBook >= 6 ? 'Archmage of the Five Houses' : 'Ambassador & Lore-Speaker',
      subtitle: 'Mzali Embassy, Red Star, and the eight-millennia legacy of the Old-Mage',
      peerCohortStatus: 'Senior Lore-Speakers & Field Envoys sending letters across the Expanse',
    };
  }
  if (highestBook === 3) {
    return {
      phase: 'book3-faculty-mentor',
      bookNumber: 3,
      rankTitle: 'Lore-Speaker · Faculty Mentor',
      subtitle: 'Guide your first initiate cohort, restore Kiutu, and rally Jula’s four factions',
      peerCohortStatus: 'Fellow Faculty & Field Scholars leading their own seminars',
    };
  }
  if (highestBook === 2) {
    return {
      phase: 'book2-kafira-civic',
      bookNumber: 2,
      rankTitle: 'Attendant & Conversant · Nantambu Service',
      subtitle: 'Answer ten river-city commissions, follow canal rumors, and unmask the serpent-folk plot',
      peerCohortStatus: 'Fellow Attendants working overlapping Nantambu canal commissions',
    };
  }
  return {
    phase: 'book1-initiate-term',
    bookNumber: 1,
    rankTitle: 'First-Year Initiate · Spire Dormitory',
    subtitle: 'Term studies, Spire friendships, Starday Bouts, and your First Spirit Mask',
    peerCohortStatus: 'Spire Dormitory Cohort sharing late-night study circles and pranks',
  };
}

export const HOUSE_APPROACH_SPECS: readonly HouseApproachSpec[] = [
  {
    branch: 'cascade-weavers',
    name: 'Cascade Bearers',
    virtue: 'Imagination',
    motto: 'Rewire the problem until the impossible becomes routine.',
    ethos: 'archivist',
    tacticalSummary: '+1 status bonus to Arcana, Occultism, and Spell DCs on opening maneuvers',
    checkModifiers: [
      { kind: 'check', selector: 'skill', attribute: 'int', type: 'status', value: 1 },
      { kind: 'dc', selector: 'spell-dc', type: 'status', value: 1 },
    ],
  },
  {
    branch: 'verdant-canopy',
    name: 'Emerald Boughs',
    virtue: 'Camaraderie',
    motto: 'Every neighbor is a bridge; win the room before drawing steel.',
    ethos: 'peacemaker',
    tacticalSummary: '+1 status bonus to Diplomacy/Deception/Society checks & Will saves',
    checkModifiers: [
      { kind: 'check', selector: 'skill', attribute: 'cha', type: 'status', value: 1 },
      { kind: 'check', selector: 'save', attribute: 'wis', type: 'status', value: 1 },
    ],
  },
  {
    branch: 'monsoon-scribes',
    name: 'Rain-Scribes',
    virtue: 'Adaptability',
    motto: 'Read the weather, bend with the squall, and keep everyone standing.',
    ethos: 'peacemaker',
    tacticalSummary: '+1 status bonus to Medicine/Nature/Survival checks & Reflex saves',
    checkModifiers: [
      { kind: 'check', selector: 'skill', attribute: 'wis', type: 'status', value: 1 },
      { kind: 'check', selector: 'reflex', type: 'status', value: 1 },
    ],
  },
  {
    branch: 'sunstorm-wardens',
    name: 'Tempest-Sun Mages',
    virtue: 'Valor',
    motto: 'Step between the storm and the city without flinching.',
    ethos: 'protector',
    tacticalSummary: '+1 status bonus to Fortitude saves & +1 status bonus to AC on opening clashes',
    checkModifiers: [
      { kind: 'check', selector: 'save', attribute: 'con', type: 'status', value: 1 },
      { kind: 'dc', selector: 'ac', type: 'status', value: 1 },
    ],
  },
  {
    branch: 'chroniclers-hearth',
    name: "Uzunjati",
    virtue: 'Knowledge',
    motto: 'Eight thousand years of precedent already hold the answer.',
    ethos: 'archivist',
    tacticalSummary: '+1 status bonus to Perception/Initiative & Crafting/Lore checks',
    checkModifiers: [
      { kind: 'check', selector: 'perception', type: 'status', value: 1 },
      { kind: 'check', selector: 'skill', attribute: 'int', type: 'status', value: 1 },
    ],
  },
];

export const FIELD_PARTNER_SPECS: readonly FieldPartnerSpec[] = [
  {
    peerId: 'kess-bonewhisper',
    name: 'Kess Bonewhisper',
    branch: 'monsoon-scribes',
    powerId: 'sunbough-peer-kess',
    powerName: 'Kess’s Rhythm-Bone Ward',
    actionCost: 1,
    targetKind: 'ally',
    rangeFt: 30,
    banter: '“Hold still—my speckled hen says that corner smells like bad spirits. Let me tap a ward!”',
    summary: 'Restore 1d6+2 HP (scales by level) and steady an ally within 30 ft.',
    mechanicalContract: '1 action (1/encounter): Heal self or ally within 30 ft for 1d6 + level HP via Kess’s field medicine.',
  },
  {
    peerId: 'zahir-slypaw',
    name: 'Zahir Slypaw',
    branch: 'cascade-weavers',
    powerId: 'sunbough-peer-zahir',
    powerName: 'Zahir’s Contraband Smoke-Snare',
    actionCost: 1,
    targetKind: 'enemy',
    rangeFt: 30,
    banter: '“Don’t tell Instructor Koride where I got the sulfur—watch their footing!”',
    summary: 'Leave an enemy within 30 ft Off-Guard and Clumsy 1.',
    mechanicalContract: '1 action (1/encounter): Distract an enemy within 30 ft, applying Off-Guard and Clumsy 1.',
  },
  {
    peerId: 'amara-kofi',
    name: 'Amara Kofi',
    branch: 'sunstorm-wardens',
    powerId: 'sunbough-peer-amara',
    powerName: 'Amara’s Dawn Formation Call',
    actionCost: 1,
    targetKind: 'self',
    rangeFt: 20,
    banter: '“Eyes up, Spire cohort! Footwork tight—just like morning drills!”',
    summary: 'Grant self and allies within 20 ft +1 status to attacks and saves.',
    mechanicalContract: '1 action (1/encounter): Rally allies within 20 ft with a +1 status bonus to attack rolls and saves.',
  },
  {
    peerId: 'torin-skyflame',
    name: 'Torin Skyflame',
    branch: 'monsoon-scribes',
    powerId: 'sunbough-peer-torin',
    powerName: 'Torin’s Rooftop Airburst',
    actionCost: 1,
    targetKind: 'enemy',
    rangeFt: 30,
    banter: '“Ha! Catch the updraft—this one’s straight off the Spire terraces!”',
    summary: 'Buffet an enemy within 30 ft, leaving them Off-Guard and Enfeebled 1.',
    mechanicalContract: '1 action (1/encounter): Gust an enemy within 30 ft, applying Off-Guard and Enfeebled 1.',
  },
  {
    peerId: 'dario-cipher',
    name: 'Dario Cipher',
    branch: 'verdant-canopy',
    powerId: 'sunbough-peer-dario',
    powerName: 'Dario’s Coded Weak-Point',
    actionCost: 1,
    targetKind: 'enemy',
    rangeFt: 60,
    banter: '“Left buckle is loose and they telegraph every lunge. Take the opening.”',
    summary: 'Expose a foe within 60 ft (Off-Guard + Frightened 1).',
    mechanicalContract: '1 action (1/encounter): Signal a foe’s tell within 60 ft, applying Off-Guard and Frightened 1.',
  },
  {
    peerId: 'sadia-omen',
    name: 'Sadia Omen',
    branch: 'cascade-weavers',
    powerId: 'sunbough-peer-sadia',
    powerName: 'Sadia’s Stumbling Omen',
    actionCost: 1,
    targetKind: 'enemy',
    rangeFt: 30,
    banter: '“Ooh, the chalk circle tilted left—someone’s about to trip over their own aura!”',
    summary: 'Hex an enemy within 30 ft with Clumsy 1 and Stupefied 1.',
    mechanicalContract: '1 action (1/encounter): Project a minor calamity hex within 30 ft (Clumsy 1 and Stupefied 1).',
  },
  {
    peerId: 'ndali-whisperbone',
    name: 'Ndali Whisperbone',
    branch: 'chroniclers-hearth',
    powerId: 'sunbough-peer-ndali',
    powerName: 'Ndali’s Spirit Echo',
    actionCost: 1,
    targetKind: 'ally',
    rangeFt: 30,
    banter: '“My river-croc hissed at the shadows—breathe steady, the ancestors are watching.”',
    summary: 'Soothe an ally within 30 ft (+1 status to Will saves and 1d6+2 HP).',
    mechanicalContract: '1 action (1/encounter): Restore 1d6 + level HP and grant +1 status to Will saves to an ally within 30 ft.',
  },
  {
    peerId: 'kweku-talespin',
    name: 'Kweku Talespin',
    branch: 'chroniclers-hearth',
    powerId: 'sunbough-peer-kweku',
    powerName: 'Kweku’s Endgame Feint',
    actionCost: 1,
    targetKind: 'enemy',
    rangeFt: 30,
    banter: '“Classic third-turn river-gambit! They never expect the flank from the archives!”',
    summary: 'Rattle an enemy within 30 ft with Off-Guard and Stupefied 1.',
    mechanicalContract: '1 action (1/encounter): Call a tactical feint within 30 ft, applying Off-Guard and Stupefied 1.',
  },
  {
    peerId: 'silken-dawn-nyala',
    name: 'Silken-Dawn Nyala',
    branch: 'verdant-canopy',
    powerId: 'sunbough-peer-nyala',
    powerName: 'Nyala’s Silk-Tea Comfort',
    actionCost: 1,
    targetKind: 'self',
    rangeFt: 20,
    banter: '“Sip fast, catch your breath—I packed extra spiced tea for everyone.”',
    summary: 'Grant self and allies within 20 ft a +1 status AC ward and minor healing.',
    mechanicalContract: '1 action (1/encounter): Heal self and allies within 20 ft for 4 + level HP and grant +1 status to AC.',
  },
];

export const COURTYARD_NOTICES: readonly CourtyardNoticeSpec[] = [
  {
    id: 'notice-b1-mango-dare',
    minBook: 1,
    maxBook: 2,
    title: 'Midnight Spiced-Mango Dare',
    postedBy: 'Zahir Slypaw · Spire Stairwell',
    prompt: 'Zahir left a chalked note inviting you to borrow two mugs of spiced mango cider from the refectory before dawn drills—purely to “test acoustics.”',
    choices: [
      {
        id: 'join-prank',
        label: 'Slip past the pantry lanterns with Zahir',
        branchHint: 'cascade-weavers',
        ethos: 'trickster',
        peerId: 'zahir-slypaw',
        outcome: 'You pull off the heist without waking a single groundskeeper and swap exam shortcuts over warm cider.',
        keepsakeNote: 'Refectory Cinnamon Cork',
      },
      {
        id: 'ask-cook',
        label: 'Charm the night-baker into sharing an extra pitcher openly',
        branchHint: 'verdant-canopy',
        ethos: 'peacemaker',
        peerId: 'zahir-slypaw',
        outcome: 'The baker laughs, pours four mugs, and remembers your courtesy when Nantambu markets need honest witnesses.',
        keepsakeNote: 'Nantambu Night-Baker’s Favor Chit',
      },
    ],
  },
  {
    id: 'notice-b1-hen-archive',
    minBook: 1,
    maxBook: 2,
    title: 'Speckled Hen in the Restricted Stacks',
    postedBy: 'Kess Bonewhisper · Tree-Stump Library',
    prompt: 'Kess’s beetle-hunting hen fluttered up onto a top shelf above an ancient stone-carving ledger, scattering chalk dust onto an irritable archivist.',
    choices: [
      {
        id: 'coax-bird',
        label: 'Offer dried millet and coax the hen down gently',
        branchHint: 'monsoon-scribes',
        ethos: 'peacemaker',
        peerId: 'kess-bonewhisper',
        outcome: 'The hen perches calmly on your forearm, and Kess presses a carved charm-feather into your palm.',
      },
      {
        id: 'read-ledger',
        label: 'Calm the archivist while noting the strange subterranean map on the shelf',
        branchHint: 'chroniclers-hearth',
        ethos: 'archivist',
        peerId: 'kess-bonewhisper',
        worldFlag: 'notice_early_cavern_sketch',
        outcome: 'You spot an old survey of pre-collegium tunnels beneath the Tree-Stump Library before shelving the folio.',
      },
    ],
  },
  {
    id: 'notice-b1-ot-lantern',
    minBook: 1,
    maxBook: 3,
    title: 'Lore-Keeper Tunde’s Unlit Lantern',
    postedBy: 'Lore-Keeper Tunde Osei · Welcome Walk',
    prompt: 'An unlit brass lantern sits outside your dorm door with a slip of bark: “A student who only answers what is asked misses the question beneath.”',
    choices: [
      {
        id: 'meditate-virtue',
        label: 'Return it lit with a note on your House’s virtue',
        branchHint: 'sunstorm-wardens',
        ethos: 'protector',
        outcome: 'Tunde greets you with a knowing nod at morning assembly; younger initiates begin asking for your advice.',
      },
      {
        id: 'trace-alloy',
        label: 'Study the lantern’s archaic river-bronze markings',
        branchHint: 'chroniclers-hearth',
        ethos: 'archivist',
        outcome: 'You recognize motifs shared with Nantambu’s oldest canal locks—a clue to how the city and college grew together.',
      },
    ],
  },
  {
    id: 'notice-b1-koride-murmur',
    minBook: 1,
    maxBook: 2,
    title: 'Warm Glass Behind Instructor Koride’s Shutter',
    postedBy: 'Sadia Omen · Greenhouse Terrace',
    prompt: 'Sadia swears she heard faint clicking inside Instructor Koride’s locked specimen cabinet—like something heavy turning inside a warm shell.',
    choices: [
      {
        id: 'log-quietly',
        label: 'Record the observation quietly in your field notebook',
        branchHint: 'cascade-weavers',
        ethos: 'archivist',
        peerId: 'sadia-omen',
        worldFlag: 'notice_koride_egg_rumor',
        outcome: 'You note the unusual heat signature without tipping Koride off—a thread that will matter deeply later.',
      },
      {
        id: 'ward-latch',
        label: 'Leave a harmless chalk ward in case whatever’s inside gets loose',
        branchHint: 'sunstorm-wardens',
        ethos: 'protector',
        peerId: 'sadia-omen',
        outcome: 'Sadia grins at your pragmatism; the greenhouse apprentices sleep easier knowing someone is watching.',
      },
    ],
  },
  {
    id: 'notice-b2-canal-permits',
    minBook: 2,
    maxBook: 3,
    title: 'Mismatched Wax Seals at the Lock-House',
    postedBy: 'Dario Cipher · Nantambu Canal Office',
    prompt: 'Dario flagged three nocturnal barge permits signed with Mayor Asani’s seal—except the river-reed watermark is reversed.',
    choices: [
      {
        id: 'copy-rubbing',
        label: 'Take a charcoal rubbing and cross-check it at the archives',
        branchHint: 'chroniclers-hearth',
        ethos: 'archivist',
        peerId: 'dario-cipher',
        worldFlag: 'notice_forged_canal_seal',
        outcome: 'The reversed watermark matches a defunct serpent-cult emblem from an old canal-guild registry.',
      },
      {
        id: 'warn-watch',
        label: 'Alert Captain Ayo’s lantern-watch discreetly',
        branchHint: 'sunstorm-wardens',
        ethos: 'protector',
        peerId: 'dario-cipher',
        outcome: 'Captain Ayo doubles patrols near the woodcarver’s ward and owes your cohort a swift response.',
      },
    ],
  },
  {
    id: 'notice-b2-nyala-tea',
    minBook: 2,
    maxBook: 4,
    title: 'Spiced Tea on the Lantern Bridge',
    postedBy: 'Silken-Dawn Nyala · Clay-Canal Ward',
    prompt: 'Between civic commissions, Nyala invites your tired cohort to share cardamom tea while her twins try to braid flowers into your cloaks.',
    choices: [
      {
        id: 'tell-story',
        label: 'Trade warm stories of Nantambu’s neighborhoods',
        branchHint: 'verdant-canopy',
        ethos: 'peacemaker',
        peerId: 'silken-dawn-nyala',
        outcome: 'Passersby pause to listen; Nantambu’s shopkeepers greet your cohort by name for the rest of the term.',
      },
      {
        id: 'teach-trick',
        label: 'Teach the twins a harmless cantrip light-show',
        branchHint: 'cascade-weavers',
        ethos: 'trickster',
        peerId: 'silken-dawn-nyala',
        outcome: 'Both twins burst into laughter, and Nyala tucks an extra parcel of travel pastries into your satchel.',
      },
    ],
  },
  {
    id: 'notice-b3-freshman-alembic',
    minBook: 3,
    maxBook: 6,
    title: 'First-Year Alembic Foam-Over',
    postedBy: 'Your Initiate Cohort · Lower Alchemy Yard',
    prompt: 'Two of your own first-year students accidentally turned a rainwater purification vat into buoyant lavender foam now drifting toward the Welcome Walk.',
    choices: [
      {
        id: 'turn-into-lesson',
        label: 'Turn the mess into an impromptu seminar on reagent ratios',
        branchHint: 'cascade-weavers',
        ethos: 'archivist',
        outcome: 'Instead of panicking, your initiates master the neutralization formula—and remember your patience for years.',
      },
      {
        id: 'laugh-and-contain',
        label: 'Contain the foam with a wind-ward and share your own freshman disaster',
        branchHint: 'monsoon-scribes',
        ethos: 'peacemaker',
        outcome: 'The courtyard bursts into laughter; your cohort trusts you enough to bring real problems to your desk.',
      },
    ],
  },
  {
    id: 'notice-b3-peer-letter',
    minBook: 3,
    maxBook: 6,
    title: 'Field Dispatch from Amara & Kweku',
    postedBy: 'Amara Kofi · Mwangi Caravan Post',
    prompt: 'A rain-spotted letter arrives from your old dormmates—now senior Lore-Speakers themselves—sharing rumors of Storm-Knight supply lines near Jula.',
    choices: [
      {
        id: 'reply-maps',
        label: 'Send back annotated Bloodsalt survey charts',
        branchHint: 'chroniclers-hearth',
        ethos: 'archivist',
        peerId: 'kweku-talespin',
        outcome: 'Your old cohort coordinates relief supplies along the river roads, lightening the burden on Kiutu.',
      },
      {
        id: 'rally-oath',
        label: 'Send a Warden’s banner-ribbon to meet at the next Convocation',
        branchHint: 'sunstorm-wardens',
        ethos: 'protector',
        peerId: 'amara-kofi',
        outcome: 'Word spreads through the Spire that the old cohort still stands shoulder-to-shoulder.',
      },
    ],
  },
];

export const KAFIRA_MYSTERY_THREADS: readonly KafiraMysteryThreadSpec[] = [
  {
    id: 'clue-alchemy-chase',
    commissionTitle: 'Bazaar Smuggling Chase',
    flag: 's5_alchemy_complete',
    pinnedClue: 'Smuggled alchemical vials bear cold-blooded handling marks and a canal-dock drop schedule.',
  },
  {
    id: 'clue-buskers',
    commissionTitle: 'Canal Buskers & Extortionists',
    flag: 's5_buskers_saved',
    pinnedClue: 'Street extortionists were paid in freshly minted river-silver to keep crowds away from the north locks.',
  },
  {
    id: 'clue-ghost-shed',
    commissionTitle: 'Reth’s Haunted Canal Shed',
    flag: 's5_ghost_complete',
    pinnedClue: 'Beneath the shed floorboards, wet scale-prints lead straight into the old flood culverts.',
  },
  {
    id: 'clue-forge',
    commissionTitle: 'Furnace-Pot Uba’s Kiln',
    flag: 's6_forge_complete',
    pinnedClue: 'Someone bought up every heat-resistant clay crucible in the outer ward before Uba was driven out.',
  },
  {
    id: 'clue-woodcarver',
    commissionTitle: 'Woodcarver Gona’s Workshop',
    flag: 's6_woodcarver_saved',
    pinnedClue: 'Gona’s ambushers wore disguised serpent-folk talismans keyed to Mayor Asani’s flooded estate!',
  },
];

export const TALL_TALES_ROUNDS: readonly TallTalesRoundSpec[] = [
  {
    round: 1,
    prompt: 'Round 1 · The Opening Hook — The Story-Singers Pavilion leans in. How does your legend begin?',
    options: [
      {
        id: 'r1-old-mage',
        label: 'Cite an Old-Mage proverb about a storm that forgot how to rain',
        ethos: 'archivist',
        enthusiasmGain: 2,
        line: '“In the year the monsoon paused mid-drop, an initiate caught a thundercloud in a clay teapot.”',
      },
      {
        id: 'r1-wild-boast',
        label: 'Claim you out-raced a canal drake on a borrowed laundry-raft',
        ethos: 'trickster',
        enthusiasmGain: 2,
        line: '“We paddled with two library stools while a singing canal drake tried to harmonize with our oars!”',
      },
    ],
  },
  {
    round: 2,
    prompt: 'Round 2 · The Impossible Twist — A rival bard raises an eyebrow. Escalate the tale!',
    options: [
      {
        id: 'r2-peer-vouch',
        label: 'Cue your Spire classmate in the crowd to deadpan-vouch for every word',
        ethos: 'peacemaker',
        enthusiasmGain: 2,
        line: '“Ask anyone in Spire Dorm—the speckled hen still refuses to look a thundercloud in the eye!”',
      },
      {
        id: 'r2-heroic-turn',
        label: 'Turn the disaster into a daring rescue of Nantambu’s lantern barges',
        ethos: 'protector',
        enthusiasmGain: 2,
        line: '“Not a single spice-crate got wet—though three river-crocs insisted on applauding in rhythm.”',
      },
    ],
  },
  {
    round: 3,
    prompt: 'Round 3 · The Grand Finale — Drums roll across the Pavilion. Bring the house down!',
    options: [
      {
        id: 'r3-moral-wink',
        label: 'Land on a warm Magaambyan moral that makes the elders grin',
        ethos: 'peacemaker',
        enthusiasmGain: 3,
        line: '“And that is why Magaambya teaches both spellcraft and good manners—you never know when the river is listening!”',
      },
      {
        id: 'r3-spark-flourish',
        label: 'Finish with a harmless cantrip shower of golden fireflies',
        ethos: 'trickster',
        enthusiasmGain: 3,
        line: '“Then the teapot whistled once, poured out summer sunlight, and the whole bazaar danced until dawn!”',
      },
    ],
  },
];

export function buildYearbookSnapshot(
  state: SunboughApState,
  nextYear: number,
  nextMonth: number,
): SunboughYearbookEntry {
  const season = getSunboughSeason(state.academicMonth);
  const befriended = Object.values(state.peers).filter((p) => p.advantageUnlocked).length;
  const masks = Object.values(state.characters).filter((c) => Boolean(c.spiritMask)).length;
  const ethos = ensureEthos(state);
  const topEthos = (Object.entries(ethos) as [SunboughEthosKey, number][])
    .sort((a, b) => b[1] - a[1])[0];

  const highlights: string[] = [];
  if (state.activeHouseApproach) {
    const house = HOUSE_APPROACH_SPECS.find((h) => h.branch === state.activeHouseApproach);
    if (house) highlights.push(`Guided by ${house.name} (${house.virtue})`);
  }
  if (state.activeFieldPartnerId) {
    const partner = FIELD_PARTNER_SPECS.find((p) => p.peerId === state.activeFieldPartnerId);
    if (partner) highlights.push(`Field Partner: ${partner.name}`);
  }
  highlights.push(`${befriended}/9 Spire peers befriended · ${masks} Spirit Mask${masks === 1 ? '' : 's'} crafted`);
  if (topEthos && topEthos[1] > 0) {
    highlights.push(`Known around Nantambu as ${topEthos[0][0].toUpperCase()}${topEthos[0].slice(1)}s (${topEthos[1]})`);
  }

  return {
    id: `yearbook-y${state.academicYear}-m${state.academicMonth}-${nextYear}-${nextMonth}`,
    year: state.academicYear,
    season: `${season.name} (Month ${state.academicMonth})`,
    headline: `Year ${state.academicYear} · ${season.name}`,
    highlights,
  };
}

function resolveSpiritMaskPower(motif: string, tier: 1 | 2 | 3): SunboughActivePowerSpec {
  const lower = motif.toLowerCase();
  if (lower.includes('owl') || lower.includes('raven') || lower.includes('hawk')) {
    return {
      id: `sunbough-mask-owl-t${tier}`,
      name: `${motif} Mask · Piercing Insight`,
      keepsakeName: `${motif} Spirit Mask (Tier ${tier})`,
      actionCost: 1,
      frequency: 'Once per day',
      targetKind: 'enemy',
      rangeFt: 60,
      summary: 'Expose a foe within 60 ft (Off-Guard + Frightened 1).',
      mechanicalContract: '1 action (1/day): Channel your Spirit Mask to rattle and expose an enemy within 60 ft.',
    };
  }
  if (lower.includes('croc') || lower.includes('hippo') || lower.includes('rhino') || lower.includes('lion')) {
    return {
      id: `sunbough-mask-croc-t${tier}`,
      name: `${motif} Mask · River-Hide Surge`,
      keepsakeName: `${motif} Spirit Mask (Tier ${tier})`,
      actionCost: 1,
      frequency: 'Once per day',
      targetKind: 'self',
      rangeFt: 0,
      summary: `Restore ${tier * 4 + 4} HP and gain +1 status to AC and Fortitude saves.`,
      mechanicalContract: '1 action (1/day): Draw protective vitality from your Spirit Mask.',
    };
  }
  if (lower.includes('sun') || lower.includes('bird') || lower.includes('phoenix') || lower.includes('moth')) {
    return {
      id: `sunbough-mask-sunbird-t${tier}`,
      name: `${motif} Mask · Soothe & Dazzle`,
      keepsakeName: `${motif} Spirit Mask (Tier ${tier})`,
      actionCost: 1,
      frequency: 'Once per day',
      targetKind: 'enemy',
      rangeFt: 30,
      summary: 'Dazzle and calm a foe within 30 ft (Dazzled + Enfeebled 1).',
      mechanicalContract: '1 action (1/day): Release a nonlethal burst of warm sun-motes within 30 ft.',
    };
  }
  return {
    id: `sunbough-mask-spirit-t${tier}`,
    name: `${motif} Mask · Harmonize Ward`,
    keepsakeName: `${motif} Spirit Mask (Tier ${tier})`,
    actionCost: 1,
    frequency: 'Once per day',
    targetKind: 'ally',
    rangeFt: 30,
    summary: `Steady self or ally within 30 ft (+${tier * 4 + 2} HP & +1 status to saves).`,
    mechanicalContract: '1 action (1/day): Project your Spirit Mask’s harmony to heal and steady an ally within 30 ft.',
  };
}

/**
 * Project everyday Sunbough campus state (Spirit Masks, active Field Partner,
 * Five-House Approach, Cramming Fatigue, and Magaambyan Peacemaker Ethos) into
 * live combat encounters using the shared `CombatEncounterData` contract.
 */
export function projectSunboughCombatState(
  campaign: CampaignState,
  state: SunboughApState | null,
  _encounter: CombatEncounterData,
): SunboughCombatProjection {
  if (!state) {
    return {
      partyStartingConditions: {},
      partyStartingResistances: {},
      partyRelicPowers: {},
      nonlethalDcReduction: 0,
    };
  }

  const partyStartingConditions: Record<string, ConditionInstance[]> = {};
  const partyStartingResistances: Record<string, { type: string; value: number }[]> = {};
  const partyRelicPowers: Record<string, SunboughActivePowerSpec[]> = {};

  const houseApproach = state.activeHouseApproach
    ? HOUSE_APPROACH_SPECS.find((h) => h.branch === state.activeHouseApproach)
    : undefined;
  const fieldPartner = state.activeFieldPartnerId && state.peers[state.activeFieldPartnerId]?.advantageUnlocked
    ? FIELD_PARTNER_SPECS.find((p) => p.peerId === state.activeFieldPartnerId)
    : undefined;

  for (const pc of campaign.roster ?? []) {
    const rec = state.characters[pc.id];
    const conds: ConditionInstance[] = [];
    const powers: SunboughActivePowerSpec[] = [];

    if (houseApproach) {
      conds.push({
        name: 'Relic Gift',
        note: `House Approach (${houseApproach.name}): ${houseApproach.tacticalSummary}`,
        checkModifiers: [...houseApproach.checkModifiers],
      });
    }

    if (rec?.cramFatiguedToday) {
      conds.push({
        name: 'Fatigued',
        note: 'Late-night Cramming fatigue from Magaambya studies',
      });
    }

    if (rec?.spiritMask && !rec.spiritMask.dailyUsed) {
      powers.push(resolveSpiritMaskPower(rec.spiritMask.motif, rec.spiritMask.tier));
      conds.push({
        name: 'Relic Gift',
        note: `${rec.spiritMask.motif} Spirit Mask (Tier ${rec.spiritMask.tier}) attuned`,
        checkModifiers: [
          { kind: 'check', selector: 'save', attribute: 'wis', type: 'status', value: 1 },
        ],
      });
    }

    if (fieldPartner) {
      powers.push({
        id: fieldPartner.powerId,
        name: fieldPartner.powerName,
        keepsakeName: `Field Partner · ${fieldPartner.name}`,
        actionCost: fieldPartner.actionCost,
        frequency: 'Once per encounter',
        targetKind: fieldPartner.targetKind,
        rangeFt: fieldPartner.rangeFt,
        summary: fieldPartner.summary,
        mechanicalContract: fieldPartner.mechanicalContract,
      });
    }

    if (conds.length > 0) partyStartingConditions[pc.id] = conds;
    if (powers.length > 0) partyRelicPowers[pc.id] = powers;
  }

  const ethos = ensureEthos(state);
  const nonlethalDcReduction = ethos.peacemaker >= 3 ? 1 : 0;

  return {
    partyStartingConditions,
    partyStartingResistances,
    partyRelicPowers,
    nonlethalDcReduction,
  };
}

/**
 * Execute an active Sunbough Spirit Mask Resonance or Field Partner Assist
 * through the sanctioned combat owners (`applyCombatHealing`, `settleCombatConditionGrants`).
 */
export function executeSunboughCombatPower(
  combatants: readonly Combatant[],
  actorId: string,
  power: SunboughActivePowerSpec,
  targetId?: string,
): SunboughPowerExecutionResult {
  const actor = combatants.find((c) => c.id === actorId);
  if (!actor || actor.defeated) {
    return { ok: false, combatants: [...combatants], detail: 'Acting scholar is unavailable.', actionsSpent: 0 };
  }

  const level = Math.max(1, actor.level ?? 1);
  let nextCombatants = [...combatants];

  if (power.targetKind === 'enemy') {
    const target = combatants.find((c) => c.id === targetId && !c.defeated && c.side !== actor.side);
    if (!target) {
      return { ok: false, combatants: nextCombatants, detail: `Select an enemy within ${power.rangeFt} ft.`, actionsSpent: 0 };
    }
    if (power.rangeFt > 0 && !isNear(actor, target, power.rangeFt)) {
      return { ok: false, combatants: nextCombatants, detail: `${target.name} is beyond ${power.rangeFt} ft.`, actionsSpent: 0 };
    }

    const sourceId = `${power.id}:${actor.id}`;
    const rawGrants: Array<{ name: ConditionInstance['name']; value?: number }> =
      power.id.includes('sunbird')
        ? [{ name: 'Dazzled' }, { name: 'Enfeebled', value: 1 }]
        : power.id === 'sunbough-peer-zahir'
          ? [{ name: 'Off-Guard' }, { name: 'Clumsy', value: 1 }]
          : power.id === 'sunbough-peer-torin'
            ? [{ name: 'Off-Guard' }, { name: 'Enfeebled', value: 1 }]
            : power.id === 'sunbough-peer-sadia'
              ? [{ name: 'Clumsy', value: 1 }, { name: 'Stupefied', value: 1 }]
              : power.id === 'sunbough-peer-kweku'
                ? [{ name: 'Off-Guard' }, { name: 'Stupefied', value: 1 }]
                : [{ name: 'Off-Guard' }, { name: 'Frightened', value: 1 }];

    const grants: ConditionInstance[] = rawGrants.map((g) => ({
      ...g,
      durationRounds: 2,
      sourceId,
      applicationId: `${sourceId}:${g.name.toLowerCase()}`,
      note: power.name,
    }));

    nextCombatants = settleCombatConditionGrants(nextCombatants, target.id, grants);
    return {
      ok: true,
      combatants: nextCombatants,
      detail: `${power.name} affects ${target.name} (${grants.map((g) => (g.value ? `${g.name} ${g.value}` : g.name)).join(', ')}).`,
      actionsSpent: power.actionCost,
    };
  }

  if (power.targetKind === 'ally') {
    const ally =
      combatants.find((c) => c.id === targetId && !c.defeated && c.side === actor.side) ?? actor;
    if (power.rangeFt > 0 && ally.id !== actor.id && !isNear(actor, ally, power.rangeFt)) {
      return { ok: false, combatants: nextCombatants, detail: `${ally.name} is beyond ${power.rangeFt} ft.`, actionsSpent: 0 };
    }
    const healAmt = 5 + level;
    const sourceId = `${power.id}:${actor.id}`;
    nextCombatants = applyCombatHealing(nextCombatants, ally.id, healAmt, { magical: true }).state;
    nextCombatants = settleCombatConditionGrants(nextCombatants, ally.id, [
      {
        name: 'Relic Gift',
        durationRounds: 10,
        sourceId,
        applicationId: `${sourceId}:${ally.id}`,
        note: `${power.name}: +1 status to saves`,
        checkModifiers: [{ kind: 'check', selector: 'save', attribute: 'wis', type: 'status', value: 1 }],
      },
    ]);
    return {
      ok: true,
      combatants: nextCombatants,
      detail: `${power.name} restores ${healAmt} HP and steadies ${ally.name}.`,
      actionsSpent: power.actionCost,
    };
  }

  // Self or ally aura
  const auraAllies =
    power.rangeFt > 0
      ? nextCombatants.filter((c) => !c.defeated && c.side === actor.side && isNear(actor, c, power.rangeFt))
      : [actor];

  const isNyala = power.id === 'sunbough-peer-nyala';
  const isCroc = power.id.includes('croc');
  const sourceId = `${power.id}:${actor.id}`;
  for (const ally of auraAllies) {
    if (isNyala || isCroc) {
      const healAmt = 4 + level;
      nextCombatants = applyCombatHealing(nextCombatants, ally.id, healAmt, { magical: true }).state;
    }
    const mods: EffectCheckModifier[] =
      power.id === 'sunbough-peer-amara'
        ? [
            { kind: 'check', selector: 'attack', type: 'status', value: 1 },
            { kind: 'check', selector: 'save', attribute: 'wis', type: 'status', value: 1 },
          ]
        : [
            { kind: 'dc', selector: 'ac', type: 'status', value: 1 },
            { kind: 'check', selector: 'save', attribute: 'con', type: 'status', value: 1 },
          ];
    nextCombatants = settleCombatConditionGrants(nextCombatants, ally.id, [
      {
        name: 'Relic Gift',
        durationRounds: 10,
        sourceId,
        applicationId: `${sourceId}:${ally.id}`,
        note: `${power.name} active`,
        checkModifiers: mods,
      },
    ]);
  }

  return {
    ok: true,
    combatants: nextCombatants,
    detail: `${power.name} empowers ${auraAllies.map((a) => a.name).join(', ')}.`,
    actionsSpent: power.actionCost,
  };
}
