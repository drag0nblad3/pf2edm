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
import { CHAINS_MYSTERY_WORLD_FLAGS } from './crossActMysteries';
import { CHAINS_ACT1_ENCOUNTERS } from './encountersAct1';
import { CHAINS_ACT1_SESSIONS } from './sessionsAct1';
import {
  createInitialChainsState,
  isValidChainsState,
  oathRelicSubsystem,
  safehouseHeatSubsystem,
} from './subsystems';
import type { ChainsApState } from './types';

export const CHAINS_CAMPAIGN_ID = 'chains-of-the-ashen-crown';

const CHAINS_ROADMAP: readonly CampaignActPlan[] = roadmapRaw.acts.map((act) => ({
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
    ventureCaptain: 'Lady Seraphina Voss',
    premise: ch.premise,
    continuityHooks: ch.flags,
  })),
}));

const CHAINS_NPCS: readonly KnownNpcRecord[] = charactersRaw.coreCast.map((npc) => ({
  id: npc.id,
  name: npc.name,
  role: npc.role,
  faction: npc.faction,
  attitude:
    npc.id.includes('vex') || npc.id.includes('malphas') || npc.id.includes('baalzerek')
      ? 'Hostile'
      : 'Friendly',
  summary: `${npc.voiceAndPersonality} ${npc.arc}`,
  recognizedCharacters: {},
}));

const CHAINS_WORLD_FLAGS: Readonly<Record<string, WorldFlagMetadata>> = {
  ...CHAINS_MYSTERY_WORLD_FLAGS,
  chains_s0_complete: {
    flag: 'chains_s0_complete',
    title: 'Sunken Proscenium Cell Operational',
    category: 'relic',
    summary: 'Secured the flooded opera-crypt safehouse and broke four Thrune brass seals into Oath-Relics.',
    rippleEffect: 'Unlocks each PC’s Unbound Oath-Relic Primary Aspect (Purify or Subvert) at Level 2.',
  },
  chains_loophole_1_found: {
    flag: 'chains_loophole_1_found',
    title: 'Loophole I Verified (Unwitnessed Probate Rider)',
    category: 'intel',
    summary: 'Seized blackmail receipts proving Magistrate Cassian Vex forged witness seals on Westcrown debt contracts.',
    rippleEffect: 'Strips Cassian Vex’s opening buff and makes his Enforcer desert during Session 4.',
  },
  chains_ashen_charter_revealed: {
    flag: 'chains_ashen_charter_revealed',
    title: 'Ashen Crown Provincial Charter Exposed',
    category: 'faction',
    summary: 'Recovered Cassian Vex’s transcript proving Westcrown’s ley-lines are pledged to the Contract Chancellery of Dis.',
    rippleEffect: 'Opens Act II’s Masquerade of the Crimson Lease and elevates cell operations city-wide.',
  },
};

function startsWith(enemy: EnemyStatblock, conditions: ConditionInstance[]): EnemyStatblock {
  return { ...enemy, startingConditions: [...(enemy.startingConditions ?? []), ...conditions] };
}

/**
 * Pure mechanical encounter stakes driven by collected/invoked Infernal Loopholes
 * and decoded Chains mysteries.
 */
export function adjustChainsEncounter(
  _campaign: CampaignState,
  state: ChainsApState | null,
  encounter: CombatEncounterData,
  flags: ReadonlySet<string>,
): CombatEncounterData {
  if (encounter.id === 'chains-enc-s4-probate-vault-climax') {
    const loophole1Active =
      flags.has('chains_mystery_red_wax_decoded') ||
      flags.has('chains_loophole_1_found') ||
      Boolean(state?.solvedMysteryIds.includes('chains-mystery-red-wax-cipher')) ||
      Boolean(state?.collectedLoopholes.includes('loophole-1-vex-witness')) ||
      Boolean(state?.invokedLoopholes.includes('loophole-1-vex-witness'));
    if (!loophole1Active) return encounter;
    return {
      ...encounter,
      enemies: encounter.enemies
        // Thrune Street-Informant Enforcer deserts when Vex's forged witness papers are exposed!
        .filter((enemy) => enemy.id !== 'chains-s4-ruffian-1')
        .map((enemy) =>
          enemy.id === 'chains-s4-vex-1'
            ? startsWith(enemy, [{ name: 'Frightened', value: 1 }, { name: 'Off-Guard' }])
            : enemy,
        ),
    };
  }
  return encounter;
}

const CHAINS_EQUIVALENCE_LEDGER: readonly AdventurePathEquivalenceRecord[] = [
  {
    id: 'chains-eq-safehouse-heat',
    kind: 'subsystem',
    referenceSlot: 'chains-act1-7-safehouse-heat',
    mechanicalContract: 'Thrune Scrutiny Heat 0-6, Active Cover Identities, and 6 boss-debuffing Infernal Loopholes',
    replacementStrategy: 'original-custom-subsystem',
    bundledAssetsOnly: true,
  },
  {
    id: 'chains-eq-oath-relics',
    kind: 'subsystem',
    referenceSlot: 'chains-act1-7-oath-relics',
    mechanicalContract: '21 PF2e-grounded Purify/Subvert/Either Oath-Relic gifts mapped to native rules primitives',
    replacementStrategy: 'original-custom-subsystem',
    bundledAssetsOnly: true,
  },
];

/**
 * Chains of the Ashen Crown Adventure Path Module.
 * Isolated from the main Starstone launcher (`registerBuiltInAdventurePaths.ts` untouched)
 * and surfaced interactively inside `SideCampaignsStudio.tsx`.
 */
export const CHAINS_AP_MODULE: AdventurePathModule<ChainsApState> = {
  id: CHAINS_CAMPAIGN_ID,
  title: 'Chains of the Ashen Crown',
  subtitle: 'Acts I–VII · Revolutionary Infernal Noir (Levels 1–20)',
  levelRange: { min: 1, max: 20 },
  startingLevel: 1,
  startingTreasuryGp: 15,
  hubName: 'The Sunken Proscenium (Westcrown Opera-Crypt)',
  patronName: 'Lady Seraphina Voss',
  overarchingPlot:
    'Lead an underground cell from Westcrown’s curfew canals to Egorian’s imperial vaults and the Contract Chancellery of Dis—balancing Safehouse Heat, reforging Oath-Relics (Purify vs. Subvert), and invoking Infernal Loopholes to shred the Ashen Crown Charter.',
  theme: {
    id: 'chains-crimson-velvet',
    mood: 'Westcrown Curfew Noir, Red Sealing-Wax & Tarnished Brass',
    colorScheme: 'dark',
    palette: {
      canvas: '#121015',
      surface: '#1A1620',
      surfaceElevated: '#251E2D',
      border: '#3E3249',
      textPrimary: '#F7F3EE',
      textMuted: '#B3A7BC',
      accent: '#C73848',
      accentContrast: '#FFFDF8',
      danger: '#E04F5F',
      success: '#3EB489',
      warning: '#E5A946',
    },
    typography: {
      displayFont: '"Cinzel", Georgia, serif',
      bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
      monoFont: '"JetBrains Mono", ui-monospace, monospace',
    },
  },
  terminology: {
    hubLabel: 'Opera-Crypt Safehouse',
    patronLabel: 'Cell Coordinator',
    partyLabel: 'Rebel Cell',
    chapterLabel: 'Cell Operation',
    chronicleLabel: 'Dossier',
    customFactions: charactersRaw.factions.map((f) => ({
      id: f.id,
      name: f.name,
      description: f.agenda,
      initialStanding:
        f.id === 'unbound-rose-cell'
          ? 2
          : f.id === 'house-thrune-chancellery'
            ? -2
            : f.id === 'chancellery-of-dis'
              ? -1
              : 0,
    })),
  },
  roadmap: CHAINS_ROADMAP,
  worldFlags: CHAINS_WORLD_FLAGS,
  knownNpcs: CHAINS_NPCS,
  encounters: CHAINS_ACT1_ENCOUNTERS,
  sessions: CHAINS_ACT1_SESSIONS,
  adjustEncounter: adjustChainsEncounter,
  stateLifecycle: {
    schemaVersion: 1,
    createInitialState: createInitialChainsState,
    validateState: isValidChainsState,
  },
  subsystems: [
    safehouseHeatSubsystem as AdventurePathModule<ChainsApState>['subsystems'] extends readonly (infer S)[]
      ? S
      : never,
    oathRelicSubsystem as AdventurePathModule<ChainsApState>['subsystems'] extends readonly (infer S)[]
      ? S
      : never,
  ],
  equivalenceLedger: CHAINS_EQUIVALENCE_LEDGER,
};
