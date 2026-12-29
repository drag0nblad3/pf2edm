import type { AdventurePathSubsystem } from '../../../lib/campaigns/apFramework/types';
import type {
  BellsApState,
  BellsFactionId,
  CharacterKamiRelicRecord,
  KamiRelicAction,
  KamiRelicGiftSpec,
  ShrineHarmonyAction,
  ShrineTabooSpec,
  SpiritHarmonyTier,
  WardBellSpec,
} from './types';

export const WARD_BELLS: readonly WardBellSpec[] = [
  {
    id: 'bell-1-mist-cedar',
    actNumber: 1,
    title: 'First Ward-Bell · Mist-Cedar Harbor',
    region: 'Minkai Coast · Sea-Cliff Foundry',
    pitchNote: 'Cedar (C4)',
    worldFlag: 'bells_seal_1_restored',
    wayShrineGate: 'Mist-Cedar Harbor Torii (Home Barge Anchor)',
    actSevenEffect: 'Steadies the spirit-veil crossing and opens the Quiet Reed return gate.',
  },
  {
    id: 'bell-2-cedar-peak',
    actNumber: 2,
    title: 'Second Ward-Bell · Cedar-Peak Monastery',
    region: 'Inland Minkai · Imperial Road',
    pitchNote: 'River (D4)',
    worldFlag: 'bells_seal_2_restored',
    wayShrineGate: 'Cedar-Peak Lantern Shrine',
    actSevenEffect: 'Clears eclipse fog hazards along the Act VII threshold causeway.',
  },
  {
    id: 'bell-3-forest-bog',
    actNumber: 3,
    title: 'Third Ward-Bell · Forest of Spirits Bog-Shrine',
    region: 'Forest of Spirits · Kami Courts',
    pitchNote: 'Forest (E4)',
    worldFlag: 'bells_seal_3_restored',
    wayShrineGate: 'Nine-Lantern Moss Clearing',
    actSevenEffect: 'Rallies Forest Kami wards granting allies +1 status bonus vs. Bikkhasura curses.',
  },
  {
    id: 'bell-4-heart-cedar',
    actNumber: 4,
    title: 'Fourth Ward-Bell · Heart-Cedar Sky-Monastery',
    region: 'Wall of Heaven Passes',
    pitchNote: 'Snow (G4)',
    worldFlag: 'bells_seal_4_restored',
    wayShrineGate: 'Frost-Bridge Cloud Torii',
    actSevenEffect: 'Dampens the Primordial River-Calamity’s opening storm surge.',
  },
  {
    id: 'bell-5-chu-ye-caldera',
    actNumber: 5,
    title: 'Fifth Ward-Bell · Chu Ye Caldera Foundry',
    region: 'Chu Ye Provinces',
    pitchNote: 'Caldera (A4)',
    worldFlag: 'bells_seal_5_restored',
    wayShrineGate: 'Lantern-Under-Ash Tea Cellar',
    actSevenEffect: 'Pacifies the optional Ash-Mountain World-Breaker (Tor Linnorm) at 5+ restored bells!',
  },
  {
    id: 'bell-6-storm-cliff',
    actNumber: 6,
    title: 'Sixth Ward-Bell · Lord Taikai’s Flooded Keep',
    region: 'Cloud-Palace Spires & Sea-Cliffs',
    pitchNote: 'Tide (C5)',
    worldFlag: 'bells_seal_6_restored',
    wayShrineGate: 'Convergent Spirit-Gate Court',
    actSevenEffect: 'Weakens the Unbound Bell-Eater’s Calamity Aura and unlocks Grand Kami Gifts.',
  },
];

export const SEASONAL_TABOOS: readonly ShrineTabooSpec[] = [
  {
    id: 'taboo-act1-never-strike-in-anger',
    actNumber: 1,
    title: 'Act I Taboo · Never Strike a Shrine Bell in Anger',
    rule: 'Never sound a bronze ward-bell with a weapon or hostile blow; always bow or ring with wrapped cedar.',
    honorBenefit: '+1 Spirit-Court Harmony, +30 Accomplishment XP, and Mist-Cedar Shrine favor.',
    breakComplication: '-2 Spirit-Court Harmony; local spirits rattle shrine lanterns until purified.',
  },
  {
    id: 'taboo-act2-boots-off-at-threshold',
    actNumber: 2,
    title: 'Act II Taboo · Clean Soles Over Threshold Stones',
    rule: 'Remove road-mudded boots and offer clean salt or tea before entering inland spirit halls.',
    honorBenefit: 'Unlocks peaceful parley with the Naiad Queen and +1 Harmony.',
    breakComplication: 'Strains etiquette (-2 Harmony); proud water spirits test the party with swift rapids.',
  },
  {
    id: 'taboo-act3-no-iron-on-living-cedar',
    actNumber: 3,
    title: 'Act III Taboo · Never Spill Cold Iron Blood on Living Cedar Roots',
    rule: 'Carry iron blades sheathed beneath ancient kami cedars unless defending a threatened shrine.',
    honorBenefit: 'Forest Kami Courts grant +1 Harmony and reveal hidden bog paths.',
    breakComplication: 'Triggers Strained Harmony (-2) requiring a cedar-incense purification rite.',
  },
  {
    id: 'taboo-act4-honor-bridge-salute',
    actNumber: 4,
    title: 'Act IV Taboo · Answer Every Bridge Challenge With Spoken Name',
    rule: 'Never ambush across a sacred mountain span; speak your true name and bow before crossing.',
    honorBenefit: 'Turns Master Jirou’s Frost-Bridge duel into an honorable alliance (+1 Harmony).',
    breakComplication: 'Honor stain (-2 Harmony); Wall of Heaven monks withhold safe monastery rest.',
  },
  {
    id: 'taboo-act5-share-salt-with-hearth',
    actNumber: 5,
    title: 'Act V Taboo · Leave First Cup for the Hearth-Kami',
    rule: 'Pour the first cup of tea onto the hearthstone before bargaining in Chu Ye safehouses.',
    honorBenefit: 'Chu Ye rebels and Fortune Dragon courtiers trust the party (+1 Harmony).',
    breakComplication: 'Bad omen (-2 Harmony); oni spies trace careless travelers faster.',
  },
  {
    id: 'taboo-act6-echo-never-interrupts',
    actNumber: 6,
    title: 'Act VI Taboo · Let Every Bell-Echo Fade Before Speaking',
    rule: 'Wait three heartbeats in silence after any cloud-spire bell rings before voicing a demand.',
    honorBenefit: 'Ancient Mirage Dragon grants fair trials for the First Tuning-Mallet (+1 Harmony).',
    breakComplication: 'Discordant omen (-2 Harmony); eclipse echoes distort spells until purified.',
  },
];

/**
 * 21 rules-grounded PF2e Kami-Bound Relic / Soul Seed Gifts across all 7 Aspects.
 * Every gift composes native PF2e primitives without free-form DNI creation.
 */
export const KAMI_RELIC_GIFTS: readonly KamiRelicGiftSpec[] = [
  // WOOD / PLANT
  {
    id: 'kami-wood-m1-cedar-sap',
    aspect: 'wood',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Cedar-Sap Mend',
    actionCost: '1-action',
    frequency: 'once per hour',
    primitive: 'SaveActivity',
    summary: 'Fragrant cedar resin knits scratches and calms shaken nerves.',
    mechanicalContract: '1-action Manipulate (Healing, Wood); restore 1d8 + level HP to one willing adjacent creature.',
  },
  {
    id: 'kami-wood-M1-root-snare',
    aspect: 'wood',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Living Torii Roots',
    actionCost: '2-actions',
    frequency: 'once per 10 minutes',
    primitive: 'SaveActivity',
    summary: 'Call supple shrine roots in a 10-ft burst to bind oni vanguard.',
    mechanicalContract: 'Reflex save vs. class/spell DC; failure imposes -10 ft speed & Off-Guard for 1 round.',
  },
  {
    id: 'kami-wood-g-heart-grove',
    aspect: 'wood',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Sanctuary of the Heart-Cedar',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SustainedAura',
    summary: 'Bloom a 20-ft cedar-blossom aura shielding allies from calamity.',
    mechanicalContract: '20-ft aura for 1 minute granting allies fast healing 10 and resistance 10 to void/poison.',
  },

  // WATER
  {
    id: 'kami-water-m1-tide-step',
    aspect: 'water',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Tide-Weir Glide',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'FlatModifier',
    summary: 'Skim cleanly over wet cobbles, canals, and river shoals.',
    mechanicalContract: 'Stride or Swim without difficult terrain penalty from water/mud; +5 ft status bonus to Speed this turn.',
  },
  {
    id: 'kami-water-M1-cleansing-mist',
    aspect: 'water',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Cleansing Waterfall Veil',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'Counteract',
    summary: 'Wash away persistent fire, acid, or shrine blight in cool mist.',
    mechanicalContract: 'Counteract check (rank = ceil(level/2)) against one affliction or persistent damage on an ally within 30 ft.',
  },
  {
    id: 'kami-water-g-sovereign-wave',
    aspect: 'water',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Tide of the Outer Sea',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SaveActivity',
    summary: 'Unleash a roaring 30-ft cone of consecrated harbor surf.',
    mechanicalContract: '30-ft cone dealing 10d8 bludgeoning + 4d6 spirit damage (basic Reflex save) and pushing failed foes 15 ft.',
  },

  // AIR
  {
    id: 'kami-air-m1-chime-gust',
    aspect: 'air',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Bell-Chime Gust',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'FlatModifier',
    summary: 'Ring a clear harmonic breeze that steadies ranged aim and clears smoke.',
    mechanicalContract: '+1 status bonus to your next ranged Strike or Acrobatics check before the end of your turn.',
  },
  {
    id: 'kami-air-M1-monsoon-leap',
    aspect: 'air',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Cloud-Stair Windstep',
    actionCost: '1-action',
    frequency: 'once per hour',
    primitive: 'FlatModifier',
    summary: 'Ride a mountain updraft smoothly across chasms and pagoda eaves.',
    mechanicalContract: 'Fly up to your Speed; you must end your movement on solid ground or descend gently without falling damage.',
  },
  {
    id: 'kami-air-g-tempest-peal',
    aspect: 'air',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Resonant Monsoon Peal',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SaveActivity',
    summary: 'Shatter enemy focus with a thunderous bronze-bell shockwave.',
    mechanicalContract: '20-ft emanation dealing 12d6 sonic damage (basic Fortitude save); failed foes are Deafened & Stunned 1.',
  },

  // FIRE
  {
    id: 'kami-fire-m1-festival-ember',
    aspect: 'fire',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Lantern-Hearth Spark',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'DamageDice',
    summary: 'Wreathe your blade or focus in festival lantern fire.',
    mechanicalContract: 'Next Strike this turn deals +1d4 fire damage (+2d4 at level 9, +3d4 at level 17) and sheds 20 ft bright light.',
  },
  {
    id: 'kami-fire-M1-forge-ward',
    aspect: 'fire',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Crucible-Ward Mantle',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'Resistance',
    summary: 'Temper your aura against caldera heat and frozen mountain winds alike.',
    mechanicalContract: 'Gain resistance to fire and cold equal to half your level.',
  },
  {
    id: 'kami-fire-g-sun-brazier',
    aspect: 'fire',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Dawn-Forge Flare',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SaveActivity',
    summary: 'Ignite a blinding purification column suppressing oni regeneration.',
    mechanicalContract: '15-ft burst within 60 ft dealing 12d6 fire + 4d6 spirit damage (basic Reflex); suppresses regeneration for 1 round.',
  },

  // CELESTIAL
  {
    id: 'kami-celestial-m1-dawn-clarity',
    aspect: 'celestial',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Tsukiyo’s Moon-Clarity',
    actionCost: 'passive',
    frequency: 'always active while invested',
    primitive: 'FlatModifier',
    summary: 'Quiet silver moonlight steels your mind against fear and illusion.',
    mechanicalContract: '+1 status bonus to Will saves against fear, possession, and illusion effects.',
  },
  {
    id: 'kami-celestial-M1-shizuru-lance',
    aspect: 'celestial',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Sun-Fan Radiance',
    actionCost: '2-actions',
    frequency: 'once per hour',
    primitive: 'SaveActivity',
    summary: 'Project a piercing dawn ray against unholy oni and cursed spirits.',
    mechanicalContract: '60-ft line dealing 6d6 spirit damage (basic Reflex); unholy foes are Dazzled 1 round on a failure.',
  },
  {
    id: 'kami-celestial-g-eclipse-break',
    aspect: 'celestial',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Break the Eclipse Seal',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'Counteract',
    summary: 'Dispel magical darkness, curses, and planar seals in a burst of golden dawn.',
    mechanicalContract: 'Counteract (rank 9) all darkness/curse effects in a 30-ft emanation and grant allies +2 status to saves for 1 minute.',
  },

  // SOUL
  {
    id: 'kami-soul-m1-spirit-edge',
    aspect: 'soul',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Ofuda Spirit-Edge',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'DamageDice',
    summary: 'Attune a held weapon or focus to strike ghosts and incorporeal kami cleanly.',
    mechanicalContract: 'For 1 minute, your Strikes gain Ghost Touch and deal +1 spirit damage against incorporeal or unholy targets.',
  },
  {
    id: 'kami-soul-M1-ancestral-ward',
    aspect: 'soul',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Ancestor-Bell Aegis',
    actionCost: 'reaction',
    frequency: 'once per hour',
    primitive: 'Resistance',
    summary: 'Answer a spirit strike or mental spell with a ringing ancestral ward.',
    mechanicalContract: 'Trigger: You take spirit, mental, or void damage; gain resistance equal to your level against the triggering effect.',
  },
  {
    id: 'kami-soul-g-harmony-echo',
    aspect: 'soul',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Seven-Voice Spirit Chorus',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SustainedAura',
    summary: 'Call every befriended shrine-kami to steady your party against mythic dread.',
    mechanicalContract: '30-ft aura for 1 minute granting allies immunity to Frightened 1 and +1d6 spirit damage on Strikes.',
  },

  // BEAST
  {
    id: 'kami-beast-m1-crane-poise',
    aspect: 'beast',
    tier: 'minor-1',
    minLevel: 2,
    requiredRestoredBells: 0,
    name: 'Crane-Wing Poise',
    actionCost: 'reaction',
    frequency: 'once per 10 minutes',
    primitive: 'FlatModifier',
    summary: 'Pivot with folkloric grace when an enemy tries to trip or flank you.',
    mechanicalContract: 'Trigger: A creature attempts to Trip, Shove, or Grapple you; gain +2 circumstance bonus to your Fortitude/Reflex DC.',
  },
  {
    id: 'kami-beast-M1-kitsune-feint',
    aspect: 'beast',
    tier: 'major-1',
    minLevel: 9,
    requiredRestoredBells: 2,
    name: 'Nine-Lantern Sidestep',
    actionCost: '1-action',
    frequency: 'once per 10 minutes',
    primitive: 'FlatModifier',
    summary: 'Leave a shimmering foxfire afterimage as you Step into flanking position.',
    mechanicalContract: 'Step twice without triggering reactions and treat the next adjacent foe as Off-Guard to your next Strike.',
  },
  {
    id: 'kami-beast-g-komainu-roar',
    aspect: 'beast',
    tier: 'grand',
    minLevel: 17,
    requiredRestoredBells: 5,
    name: 'Guardian Komainu Roar',
    actionCost: '2-actions',
    frequency: 'once per day',
    primitive: 'SaveActivity',
    summary: 'Unleash the lion-dog shrine guardian’s resonant challenge.',
    mechanicalContract: '30-ft emanation: enemies attempt Will save vs. class/spell DC (Frightened 2 on fail, Fleeing 1 on crit fail); allies gain 25 Temp HP.',
  },
];

export function harmonyTierForScore(score: number): SpiritHarmonyTier {
  if (score <= -1) return 'Strained';
  if (score <= 1) return 'Respectful';
  if (score <= 3) return 'Harmonious';
  return 'Revered';
}

export function createInitialBellsState(): BellsApState {
  return {
    schemaVersion: 1,
    harmonyScore: 1,
    spiritHarmony: 'Respectful',
    purificationRequired: false,
    restoredBells: [],
    activeTabooId: 'taboo-act1-never-strike-in-anger',
    honoredTabooIds: [],
    brokenTabooIds: [],
    characterRelics: {
      'pc-bells-1': {
        characterId: 'pc-bells-1',
        mode: 'vessel-relic',
        vesselName: 'Mist-Cedar Lacquer Amulet',
        kamiName: 'Kiri-no-Ko (Cedar Kami)',
        primaryAspect: 'wood',
        secondaryAspect: null,
        awakenedGiftIds: [],
        capstoneTollUsedToday: false,
      },
      'pc-bells-2': {
        characterId: 'pc-bells-2',
        mode: 'soul-seed',
        vesselName: 'Tide-Weir Soul Seed',
        kamiName: 'Minamo (River Spirit)',
        primaryAspect: 'water',
        secondaryAspect: null,
        awakenedGiftIds: [],
        capstoneTollUsedToday: false,
      },
    },
    factionStandings: {
      'mist-cedar-shrines': 1,
      'forest-kami-courts': 0,
      'imperial-dragons': 0,
      'chu-ye-resistance': 0,
      'bell-breaker-coalition': -2,
    },
    solvedMysteryIds: [],
    failedMysteryAttempts: {},
    chronicleLog: [
      'Session 0: Arrived at Mist-Cedar Harbor (Kiri-no-Minato) beneath the festival eclipse.',
    ],
  };
}

export function isValidBellsState(value: unknown): value is BellsApState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<BellsApState>;
  return (
    v.schemaVersion === 1 &&
    typeof v.harmonyScore === 'number' &&
    Array.isArray(v.restoredBells) &&
    typeof v.activeTabooId === 'string' &&
    Array.isArray(v.chronicleLog)
  );
}

export function getActSevenBellStakes(state: BellsApState): {
  readonly bellsRestored: number;
  readonly torLinnormPacified: boolean;
  readonly bikkhasuraAuraWeakened: boolean;
  readonly summary: string;
} {
  const bellsRestored = state.restoredBells.length;
  const torLinnormPacified =
    bellsRestored >= 5 || state.solvedMysteryIds.includes('bells-mystery-sevenfold-chord');
  const bikkhasuraAuraWeakened =
    bellsRestored >= 4 || state.solvedMysteryIds.includes('bells-mystery-sevenfold-chord');
  const summary = torLinnormPacified
    ? 'Five+ Ward-Bells (or the Seven-Fold Chord) ring in unison: the Ash-Mountain World-Breaker (Tor Linnorm) sleeps pacified and the Unbound Bell-Eater’s calamity aura is fractured!'
    : bikkhasuraAuraWeakened
      ? 'Four Ward-Bells weaken the Bikkhasura’s calamity aura, though the Ash-Mountain Tor Linnorm still stirs unless a 5th bell or the Seven-Fold Chord is awakened.'
      : `Only ${bellsRestored}/6 Ward-Bells restored — the full mythic Act VII gauntlet awaits until more bells ring true.`;
  return { bellsRestored, torLinnormPacified, bikkhasuraAuraWeakened, summary };
}

export const shrineHarmonySubsystem: AdventurePathSubsystem<BellsApState, ShrineHarmonyAction> = {
  id: 'shrine-harmony-and-spirit-taboos',
  name: 'Shrine Harmony & Spirit Taboos',
  description:
    'Tracks the 6 regional Ward-Bells, Spirit-Court Harmony (Strained -> Revered), seasonal Shrine Taboos, and Way-Shrine spirit gates across Tian Xia.',
  summarize(state) {
    return [
      { label: 'Ward-Bells', value: `${state.restoredBells.length}/6` },
      { label: 'Spirit Harmony', value: `${state.spiritHarmony} (${state.harmonyScore})` },
      { label: 'Etiquette', value: state.purificationRequired ? 'Purification Needed' : 'In Harmony' },
    ];
  },
  applyAction(state, action) {
    if (action.type === 'restore-bell') {
      const spec = WARD_BELLS.find((b) => b.id === action.bellId);
      if (!spec) return { ok: false, state, reason: 'Unknown Ward-Bell.' };
      if (state.restoredBells.includes(action.bellId)) {
        return { ok: false, state, reason: `${spec.title} is already restored.` };
      }
      const nextScore = Math.min(6, state.harmonyScore + 1);
      const nextTier = harmonyTierForScore(nextScore);
      const nextBells = [...state.restoredBells, action.bellId];
      return {
        ok: true,
        state: {
          ...state,
          restoredBells: nextBells,
          harmonyScore: nextScore,
          spiritHarmony: nextTier,
          purificationRequired: nextTier === 'Strained',
          factionStandings: {
            ...state.factionStandings,
            'mist-cedar-shrines': (state.factionStandings['mist-cedar-shrines'] ?? 0) + 1,
          },
          chronicleLog: [
            `Restored ${spec.title} (${nextBells.length}/6) — Way-Shrine gate open at ${spec.wayShrineGate}.`,
            ...state.chronicleLog,
          ].slice(0, 20),
        },
        logEntry: `${spec.title} rings clear! Way-Shrine spirit gate linked (${nextBells.length}/6 bells restored).`,
        worldFlagsAdded: [spec.worldFlag],
      };
    }

    if (action.type === 'adjust-harmony') {
      const nextScore = Math.max(-2, Math.min(6, state.harmonyScore + action.delta));
      const nextTier = harmonyTierForScore(nextScore);
      return {
        ok: true,
        state: {
          ...state,
          harmonyScore: nextScore,
          spiritHarmony: nextTier,
          purificationRequired: nextTier === 'Strained' ? true : state.purificationRequired,
          chronicleLog: [
            `Spirit-Court Harmony ${action.delta >= 0 ? '+' : ''}${action.delta} (${nextTier}): ${action.reason}`,
            ...state.chronicleLog,
          ].slice(0, 20),
        },
        logEntry: `Spirit-Court Harmony is now ${nextTier} (${nextScore}).`,
      };
    }

    if (action.type === 'honor-taboo') {
      const spec = SEASONAL_TABOOS.find((t) => t.id === action.tabooId);
      if (!spec) return { ok: false, state, reason: 'Unknown Shrine Taboo.' };
      const already = state.honoredTabooIds.includes(action.tabooId);
      const nextScore = Math.min(6, state.harmonyScore + (already ? 0 : 1));
      const nextTier = harmonyTierForScore(nextScore);
      return {
        ok: true,
        state: {
          ...state,
          harmonyScore: nextScore,
          spiritHarmony: nextTier,
          honoredTabooIds: already ? state.honoredTabooIds : [...state.honoredTabooIds, action.tabooId],
          chronicleLog: [`Honored ${spec.title} (${nextTier}).`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: already
          ? `${spec.title} already honored.`
          : `Honored ${spec.title}: ${spec.honorBenefit}`,
      };
    }

    if (action.type === 'break-taboo') {
      const spec = SEASONAL_TABOOS.find((t) => t.id === action.tabooId);
      if (!spec) return { ok: false, state, reason: 'Unknown Shrine Taboo.' };
      const nextScore = Math.max(-2, state.harmonyScore - 2);
      const nextTier = harmonyTierForScore(nextScore);
      const nextBroken = state.brokenTabooIds.includes(action.tabooId)
        ? state.brokenTabooIds
        : [...state.brokenTabooIds, action.tabooId];
      return {
        ok: true,
        state: {
          ...state,
          harmonyScore: nextScore,
          spiritHarmony: nextTier,
          purificationRequired: true,
          brokenTabooIds: nextBroken,
          chronicleLog: [`Broke ${spec.title} — Purification Rite needed!`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: `Taboo broken (${spec.title}): ${spec.breakComplication}`,
      };
    }

    if (action.type === 'perform-purification-rite') {
      const nextScore = Math.max(0, state.harmonyScore + 1);
      const nextTier = harmonyTierForScore(nextScore);
      return {
        ok: true,
        state: {
          ...state,
          harmonyScore: nextScore,
          spiritHarmony: nextTier,
          purificationRequired: false,
          chronicleLog: [`Completed Salt & Cedar Purification Rite (${nextTier}).`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: `Purification Rite complete! Spirit-Court Harmony restored to ${nextTier}.`,
      };
    }

    if (action.type === 'set-active-taboo') {
      return {
        ok: true,
        state: { ...state, activeTabooId: action.tabooId },
        logEntry: 'Active seasonal Shrine Taboo updated.',
      };
    }

    if (action.type === 'adjust-faction-standing') {
      const prev = state.factionStandings[action.factionId] ?? 0;
      const next = Math.max(-5, Math.min(5, prev + action.delta));
      return {
        ok: true,
        state: {
          ...state,
          factionStandings: { ...state.factionStandings, [action.factionId]: next },
          chronicleLog: [
            `Faction ${action.factionId} ${action.delta >= 0 ? '+' : ''}${action.delta}: ${action.reason}`,
            ...state.chronicleLog,
          ].slice(0, 20),
        },
        logEntry: `Standing updated to ${next}.`,
      };
    }

    return { ok: false, state, reason: 'Unhandled Shrine Harmony action.' };
  },
};

export const kamiRelicSubsystem: AdventurePathSubsystem<BellsApState, KamiRelicAction> = {
  id: 'kami-bound-relics',
  name: 'Kami-Bound Relics & Soul Seeds',
  description:
    'Manages each hero’s resident shrine-kami (physical vessel or innate Soul Seed), Primary/Secondary Aspects, and PF2e Minor -> Major -> Grand Gifts.',
  summarize(state) {
    const relics = Object.values(state.characterRelics);
    const gifts = relics.reduce((sum, r) => sum + r.awakenedGiftIds.length, 0);
    return [
      { label: 'Bonded Kami', value: `${relics.length}` },
      { label: 'Awakened Gifts', value: `${gifts}` },
    ];
  },
  applyAction(state, action) {
    if (action.type === 'bond-kami') {
      const record: CharacterKamiRelicRecord = {
        characterId: action.characterId,
        mode: action.mode,
        vesselName: action.vesselName,
        kamiName: action.kamiName,
        primaryAspect: null,
        secondaryAspect: null,
        awakenedGiftIds: [],
        capstoneTollUsedToday: false,
      };
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: { ...state.characterRelics, [action.characterId]: record },
          chronicleLog: [
            `Bonded kami "${action.kamiName}" (${action.mode === 'soul-seed' ? 'Soul Seed' : action.vesselName}).`,
            ...state.chronicleLog,
          ].slice(0, 20),
        },
        logEntry: `${action.kamiName} now dwells with ${action.vesselName}!`,
      };
    }

    if (action.type === 'awaken-primary-aspect') {
      const existing = state.characterRelics[action.characterId];
      if (!existing) return { ok: false, state, reason: 'Bond a shrine-kami first.' };
      if (action.characterLevel < 2) return { ok: false, state, reason: 'Primary Aspect awakens at Level 2.' };
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: {
            ...state.characterRelics,
            [action.characterId]: { ...existing, primaryAspect: action.aspect },
          },
          chronicleLog: [`${existing.kamiName} awakened Primary Aspect: ${action.aspect}.`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: `${existing.kamiName} awakened Primary Aspect (${action.aspect}).`,
      };
    }

    if (action.type === 'awaken-secondary-aspect') {
      const existing = state.characterRelics[action.characterId];
      if (!existing) return { ok: false, state, reason: 'Bond a shrine-kami first.' };
      if (action.characterLevel < 9) return { ok: false, state, reason: 'Secondary Aspect awakens at Level 9.' };
      if (action.aspect === existing.primaryAspect) {
        return { ok: false, state, reason: 'Choose a distinct Secondary Aspect.' };
      }
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: {
            ...state.characterRelics,
            [action.characterId]: { ...existing, secondaryAspect: action.aspect },
          },
          chronicleLog: [`${existing.kamiName} awakened Secondary Aspect: ${action.aspect}.`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: `${existing.kamiName} awakened Secondary Aspect (${action.aspect}).`,
      };
    }

    if (action.type === 'awaken-gift') {
      const existing = state.characterRelics[action.characterId];
      if (!existing) return { ok: false, state, reason: 'Bond a shrine-kami first.' };
      const gift = KAMI_RELIC_GIFTS.find((g) => g.id === action.giftId);
      if (!gift) return { ok: false, state, reason: 'Unknown Kami Relic Gift.' };
      if (existing.awakenedGiftIds.includes(gift.id)) {
        return { ok: false, state, reason: `${gift.name} is already awakened.` };
      }
      if (gift.aspect !== existing.primaryAspect && gift.aspect !== existing.secondaryAspect) {
        return { ok: false, state, reason: `Awaken the ${gift.aspect} aspect first.` };
      }
      if (action.characterLevel < gift.minLevel) {
        return { ok: false, state, reason: `${gift.name} requires Level ${gift.minLevel}.` };
      }
      if (state.restoredBells.length < gift.requiredRestoredBells) {
        return {
          ok: false,
          state,
          reason: `${gift.name} requires ${gift.requiredRestoredBells} restored Ward-Bells.`,
        };
      }
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: {
            ...state.characterRelics,
            [action.characterId]: {
              ...existing,
              awakenedGiftIds: [...existing.awakenedGiftIds, gift.id],
            },
          },
          chronicleLog: [`${existing.kamiName} unlocked ${gift.name} (${gift.tier}).`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: `Awakened ${gift.name}: ${gift.mechanicalContract}`,
      };
    }

    if (action.type === 'activate-harmonic-toll') {
      const existing = state.characterRelics[action.characterId];
      if (!existing) return { ok: false, state, reason: 'Bond a shrine-kami first.' };
      if (action.characterLevel < 20) return { ok: false, state, reason: 'Harmonic Toll unlocks at Level 20.' };
      if (existing.capstoneTollUsedToday) return { ok: false, state, reason: 'Harmonic Toll already used today.' };
      return {
        ok: true,
        state: {
          ...state,
          characterRelics: {
            ...state.characterRelics,
            [action.characterId]: { ...existing, capstoneTollUsedToday: true },
          },
          chronicleLog: [`${existing.kamiName} sounded the Level 20 Harmonic Toll!`, ...state.chronicleLog].slice(0, 20),
        },
        logEntry: 'Harmonic Toll rung across a 30-ft emanation, clearing fear and disrupting calamity wards!',
      };
    }

    if (action.type === 'reset-daily-relics') {
      const reset: Record<string, CharacterKamiRelicRecord> = {};
      for (const [k, rec] of Object.entries(state.characterRelics)) {
        reset[k] = { ...rec, capstoneTollUsedToday: false };
      }
      return {
        ok: true,
        state: { ...state, characterRelics: reset },
        logEntry: 'Daily Kami-Bound Relic charges refreshed.',
      };
    }

    return { ok: false, state, reason: 'Unhandled Kami Relic action.' };
  },
};
