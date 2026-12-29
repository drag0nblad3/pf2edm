/**
 * Persistent state and domain types for Bells of the Seven-Fold Seal
 * (Mythic Tian Xia Pilgrimage · Levels 1-20 · Minkai -> Forest of Spirits -> Wall of Heaven -> Chu Ye).
 *
 * Stored in `CampaignState.apModuleState` (or SideCampaignsStudio sandbox slot) and validated for JSON round-trip safety.
 */

export type KamiRelicAspectId = 'wood' | 'water' | 'air' | 'fire' | 'celestial' | 'soul' | 'beast';

export type KamiRelicTier = 'minor-1' | 'minor-2' | 'major-1' | 'major-2' | 'grand';

export type KamiRulePrimitive =
  | 'FlatModifier'
  | 'Resistance'
  | 'DamageDice'
  | 'SaveActivity'
  | 'SustainedAura'
  | 'Counteract';

export type KamiVesselMode = 'vessel-relic' | 'soul-seed';

export interface KamiRelicGiftSpec {
  readonly id: string;
  readonly aspect: KamiRelicAspectId;
  readonly tier: KamiRelicTier;
  readonly minLevel: 2 | 5 | 9 | 13 | 17;
  readonly requiredRestoredBells: number;
  readonly name: string;
  readonly actionCost: 'passive' | 'free' | 'reaction' | '1-action' | '2-actions';
  readonly frequency: string;
  readonly primitive: KamiRulePrimitive;
  readonly summary: string;
  readonly mechanicalContract: string;
}

export interface CharacterKamiRelicRecord {
  readonly characterId: string;
  readonly mode: KamiVesselMode;
  readonly vesselName: string;
  readonly kamiName: string;
  readonly primaryAspect: KamiRelicAspectId | null;
  readonly secondaryAspect: KamiRelicAspectId | null;
  readonly awakenedGiftIds: readonly string[];
  readonly capstoneTollUsedToday: boolean;
}

export type SpiritHarmonyTier = 'Strained' | 'Respectful' | 'Harmonious' | 'Revered';

export type WardBellId =
  | 'bell-1-mist-cedar'
  | 'bell-2-cedar-peak'
  | 'bell-3-forest-bog'
  | 'bell-4-heart-cedar'
  | 'bell-5-chu-ye-caldera'
  | 'bell-6-storm-cliff';

export interface WardBellSpec {
  readonly id: WardBellId;
  readonly actNumber: 1 | 2 | 3 | 4 | 5 | 6;
  readonly title: string;
  readonly region: string;
  readonly pitchNote: string;
  readonly worldFlag: string;
  readonly wayShrineGate: string;
  readonly actSevenEffect: string;
}

export type ShrineTabooId =
  | 'taboo-act1-never-strike-in-anger'
  | 'taboo-act2-boots-off-at-threshold'
  | 'taboo-act3-no-iron-on-living-cedar'
  | 'taboo-act4-honor-bridge-salute'
  | 'taboo-act5-share-salt-with-hearth'
  | 'taboo-act6-echo-never-interrupts';

export interface ShrineTabooSpec {
  readonly id: ShrineTabooId;
  readonly actNumber: 1 | 2 | 3 | 4 | 5 | 6;
  readonly title: string;
  readonly rule: string;
  readonly honorBenefit: string;
  readonly breakComplication: string;
}

export type BellsFactionId =
  | 'mist-cedar-shrines'
  | 'forest-kami-courts'
  | 'imperial-dragons'
  | 'chu-ye-resistance'
  | 'bell-breaker-coalition';

export type BellsMysteryId =
  | 'bells-mystery-clapper-cipher'
  | 'bells-mystery-tide-weir-balance'
  | 'bells-mystery-sevenfold-chord';

export interface BellsApState extends Record<string, unknown> {
  readonly schemaVersion: 1;
  /** Numeric Spirit-Court Harmony (-2..+6), mapped to Strained / Respectful / Harmonious / Revered. */
  readonly harmonyScore: number;
  readonly spiritHarmony: SpiritHarmonyTier;
  readonly purificationRequired: boolean;
  readonly restoredBells: readonly WardBellId[];
  readonly activeTabooId: ShrineTabooId;
  readonly honoredTabooIds: readonly ShrineTabooId[];
  readonly brokenTabooIds: readonly ShrineTabooId[];
  readonly characterRelics: Readonly<Record<string, CharacterKamiRelicRecord>>;
  readonly factionStandings: Readonly<Record<BellsFactionId, number>>;
  readonly solvedMysteryIds: readonly BellsMysteryId[];
  readonly failedMysteryAttempts: Readonly<Record<string, number>>;
  readonly chronicleLog: readonly string[];
}

export type ShrineHarmonyAction =
  | { readonly type: 'restore-bell'; readonly bellId: WardBellId }
  | { readonly type: 'adjust-harmony'; readonly delta: number; readonly reason: string }
  | { readonly type: 'honor-taboo'; readonly tabooId: ShrineTabooId }
  | { readonly type: 'break-taboo'; readonly tabooId: ShrineTabooId }
  | { readonly type: 'perform-purification-rite' }
  | { readonly type: 'set-active-taboo'; readonly tabooId: ShrineTabooId }
  | {
      readonly type: 'adjust-faction-standing';
      readonly factionId: BellsFactionId;
      readonly delta: number;
      readonly reason: string;
    };

export type KamiRelicAction =
  | {
      readonly type: 'bond-kami';
      readonly characterId: string;
      readonly mode: KamiVesselMode;
      readonly vesselName: string;
      readonly kamiName: string;
    }
  | {
      readonly type: 'awaken-primary-aspect';
      readonly characterId: string;
      readonly aspect: KamiRelicAspectId;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'awaken-secondary-aspect';
      readonly characterId: string;
      readonly aspect: KamiRelicAspectId;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'awaken-gift';
      readonly characterId: string;
      readonly giftId: string;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'activate-harmonic-toll';
      readonly characterId: string;
      readonly characterLevel: number;
    }
  | { readonly type: 'reset-daily-relics' };
