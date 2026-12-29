import type {
  CampaignActPlan,
  CampaignState,
  CombatEncounterData,
  ConditionInstance,
  EnemyStatblock,
  KnownNpcRecord,
  WorldFlagMetadata,
} from '../../../types/pf2e';
import type {
  AdventurePathEquivalenceRecord,
  AdventurePathModule,
} from '../../../lib/campaigns/apFramework/types';
import charactersRaw from './characters-and-factions.json';
import roadmapRaw from './roadmap.json';
import { BELLS_MYSTERY_WORLD_FLAGS } from './crossActMysteries';
import { BELLS_ACT1_ENCOUNTERS } from './encountersAct1';
import { BELLS_ACT1_SESSIONS } from './sessionsAct1';
import {
  createInitialBellsState,
  isValidBellsState,
  kamiRelicSubsystem,
  shrineHarmonySubsystem,
} from './subsystems';
import type { BellsApState } from './types';

export const BELLS_CAMPAIGN_ID = 'bells-of-the-seven-fold-seal';

const BELLS_ROADMAP: readonly CampaignActPlan[] = roadmapRaw.acts.map((act) => ({
  actNumber: act.actNumber,
  title: act.title,
  levelBand: `Levels ${act.levelBand}`,
  region: act.region,
  summary: act.homeBaseState,
  chapters: act.chapters.map((ch) => ({
    chapterNumber: ch.sessionNumber,
    sessionNumber: ch.sessionNumber,
    title: ch.title,
    levelRange: { min: ch.level, max: ch.level },
    region: act.region,
    ventureCaptain: 'Shrine-Keeper Hana Morimoto',
    premise: ch.premise,
    continuityHooks: ch.flags,
  })),
}));

const BELLS_NPCS: readonly KnownNpcRecord[] = charactersRaw.coreCast.map((npc) => ({
  id: npc.id,
  name: npc.name,
  role: npc.role,
  faction: npc.faction,
  attitude: npc.id.includes('kurogane') || npc.id.includes('suien') ? 'Hostile' : 'Friendly',
  summary: `${npc.voiceAndPersonality} ${npc.arc}`,
  recognizedCharacters: {},
}));

const BELLS_WORLD_FLAGS: Readonly<Record<string, WorldFlagMetadata>> = {
  ...BELLS_MYSTERY_WORLD_FLAGS,
  bells_s0_complete: {
    flag: 'bells_s0_complete',
    title: 'Eclipse Kami Bonded',
    category: 'relic',
    summary: 'Sheltered four displaced Mist-Cedar shrine kami and launched the Quiet Reed.',
    rippleEffect: 'Awakens each PC’s Kami-Bound Relic / Soul Seed Primary Aspect at Level 2.',
  },
  bells_seal_1_restored: {
    flag: 'bells_seal_1_restored',
    title: 'First Ward-Bell Restored',
    category: 'faction',
    summary: 'Recast Mist-Cedar Harbor’s bronze Ward-Bell atop the sea-cliff foundry.',
    rippleEffect: 'Opens the Mist-Cedar Way-Shrine spirit gate and steadies Act VII’s threshold.',
  },
  bells_oni_conspiracy_revealed: {
    flag: 'bells_oni_conspiracy_revealed',
    title: 'Kurogane’s Bell-Breaker Coalition Exposed',
    category: 'intel',
    summary: 'Recovered Kurogane’s iron collar proving an Oni warlord alliance is shattering the Seven Bells.',
    rippleEffect: 'Unlocks the inland pilgrimage up the Imperial Road into Act II.',
  },
};

function startsWith(enemy: EnemyStatblock, conditions: ConditionInstance[]): EnemyStatblock {
  return { ...enemy, startingConditions: [...(enemy.startingConditions ?? []), ...conditions] };
}

/**
 * Pure mechanical encounter stakes driven by solved Bells mysteries and Spirit-Court Harmony.
 */
export function adjustBellsEncounter(
  _campaign: CampaignState,
  state: BellsApState | null,
  encounter: CombatEncounterData,
  flags: ReadonlySet<string>,
): CombatEncounterData {
  if (encounter.id === 'bells-enc-s4-foundry-shrine-climax') {
    const clapperSolved =
      flags.has('bells_mystery_clapper_decoded') ||
      Boolean(state?.solvedMysteryIds.includes('bells-mystery-clapper-cipher'));
    const weirSolved =
      flags.has('bells_mystery_weir_harmonized') ||
      Boolean(state?.solvedMysteryIds.includes('bells-mystery-tide-weir-balance'));
    if (!clapperSolved && !weirSolved) return encounter;
    return {
      ...encounter,
      enemies: encounter.enemies.map((enemy) => {
        if (clapperSolved && enemy.id === 'bells-s4-spearman-1') {
          return startsWith(enemy, [{ name: 'Stupefied', value: 1 }, { name: 'Off-Guard' }]);
        }
        if (weirSolved && enemy.id === 'bells-s4-barghest-1') {
          return startsWith(enemy, [{ name: 'Frightened', value: 1 }]);
        }
        return enemy;
      }),
    };
  }
  return encounter;
}

const BELLS_EQUIVALENCE_LEDGER: readonly AdventurePathEquivalenceRecord[] = [
  {
    id: 'bells-eq-shrine-harmony',
    kind: 'subsystem',
    referenceSlot: 'bells-act1-7-shrine-harmony',
    mechanicalContract: '0-6 Ward-Bells, Strained-to-Revered Spirit-Court Harmony, and seasonal taboo purification',
    replacementStrategy: 'original-custom-subsystem',
    bundledAssetsOnly: true,
  },
  {
    id: 'bells-eq-kami-relics',
    kind: 'subsystem',
    referenceSlot: 'bells-act1-7-kami-relics',
    mechanicalContract: '21 PF2e-grounded Kami-Bound Relic gifts across 7 Aspects mapped to native rules primitives',
    replacementStrategy: 'original-custom-subsystem',
    bundledAssetsOnly: true,
  },
];

/**
 * Bells of the Seven-Fold Seal Adventure Path Module.
 * Isolated from the main Starstone launcher (`registerBuiltInAdventurePaths.ts` untouched)
 * and surfaced interactively inside `SideCampaignsStudio.tsx`.
 */
export const BELLS_AP_MODULE: AdventurePathModule<BellsApState> = {
  id: BELLS_CAMPAIGN_ID,
  title: 'Bells of the Seven-Fold Seal',
  subtitle: 'Acts I–VII · Mythic Tian Xia Pilgrimage (Levels 1–20)',
  levelRange: { min: 1, max: 20 },
  startingLevel: 1,
  startingTreasuryGp: 15,
  hubName: 'Mist-Cedar Harbor & Shrine-Barge "Quiet Reed"',
  patronName: 'Shrine-Keeper Hana Morimoto',
  overarchingPlot:
    'Journey from Mist-Cedar Harbor through the Forest of Spirits, the Wall of Heaven, and Oni-ruled Chu Ye to restore six shattered bronze Ward-Bells, honor folkloric spirit taboos, and harmonize the Seventh Seal.',
  theme: {
    id: 'bells-vermilion-cedar',
    mood: 'Mist-Cedar Shrine Vermilion, Aged Bronze & Lantern Gold',
    colorScheme: 'dark',
    palette: {
      canvas: '#12151C',
      surface: '#191E28',
      surfaceElevated: '#222937',
      border: '#363F52',
      textPrimary: '#F5F2EB',
      textMuted: '#A7B0C0',
      accent: '#C94A38',
      accentContrast: '#FFFDF8',
      danger: '#DC4C4C',
      success: '#40B584',
      warning: '#E5B24E',
    },
    typography: {
      displayFont: '"Cinzel", Georgia, serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"JetBrains Mono", ui-monospace, monospace',
    },
  },
  terminology: {
    hubLabel: 'Way-Shrine Barge',
    patronLabel: 'Shrine-Keeper',
    partyLabel: 'Pilgrimage',
    chapterLabel: 'Pilgrimage Stage',
    chronicleLabel: 'Bell Scroll',
    customFactions: charactersRaw.factions.map((f) => ({
      id: f.id,
      name: f.name,
      description: f.agenda,
      initialStanding: f.id === 'bell-breaker-coalition' ? -2 : f.id === 'mist-cedar-shrines' ? 1 : 0,
    })),
  },
  roadmap: BELLS_ROADMAP,
  worldFlags: BELLS_WORLD_FLAGS,
  knownNpcs: BELLS_NPCS,
  encounters: BELLS_ACT1_ENCOUNTERS,
  sessions: BELLS_ACT1_SESSIONS,
  adjustEncounter: adjustBellsEncounter,
  stateLifecycle: {
    schemaVersion: 1,
    createInitialState: createInitialBellsState,
    validateState: isValidBellsState,
  },
  subsystems: [
    shrineHarmonySubsystem as AdventurePathModule<BellsApState>['subsystems'] extends readonly (infer S)[] ? S : never,
    kamiRelicSubsystem as AdventurePathModule<BellsApState>['subsystems'] extends readonly (infer S)[] ? S : never,
  ],
  equivalenceLedger: BELLS_EQUIVALENCE_LEDGER,
};
