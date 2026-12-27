/**
 * Persistent state and domain types for the Ashes of the Whispering Tyrant
 * Adventure Path (Levels 1-20, Ustalav -> Gravelands -> Gallowspire).
 *
 * Stored in `CampaignState.apModuleState` and validated for JSON round-trip safety.
 */

export type CrusaderRelicAspectId = 'life' | 'soul' | 'light' | 'shadow' | 'death' | 'metal';

export type RelicGiftTier = 'minor-1' | 'minor-2' | 'major-1' | 'major-2' | 'grand';

export type RelicRulePrimitive =
  | 'FlatModifier'
  | 'Resistance'
  | 'DamageDice'
  | 'SaveActivity'
  | 'SustainedAura'
  | 'Counteract';

export type KeepsakeFormId =
  | 'sword-pommel'
  | 'lantern-charm'
  | 'phylactery-locket'
  | 'shield-boss'
  | 'pharasmin-censer';

export interface CrusaderRelicGiftSpec {
  readonly id: string;
  readonly aspect: CrusaderRelicAspectId;
  readonly tier: RelicGiftTier;
  readonly minLevel: 2 | 5 | 9 | 13 | 17;
  readonly requiredConsecrationSites: number;
  readonly name: string;
  readonly actionCost: 'passive' | 'free' | 'reaction' | '1-action' | '2-actions';
  readonly frequency: string;
  readonly primitive: RelicRulePrimitive;
  readonly summary: string;
  readonly mechanicalContract: string;
}

export interface CharacterRelicRecord {
  readonly characterId: string;
  readonly keepsakeForm: KeepsakeFormId;
  readonly keepsakeName: string;
  readonly primaryAspect: CrusaderRelicAspectId | null;
  readonly secondaryAspect: CrusaderRelicAspectId | null;
  readonly awakenedGiftIds: readonly string[];
  readonly capstoneFlareUsedToday: boolean;
}

export type BastionMoraleState = 'Strained' | 'Steadfast' | 'Defiant';

export type ConsecrationSiteId =
  | 'sallowfield-crypt'
  | 'carrion-hill-ossuary'
  | 'malriks-bridge-chapel'
  | 'isle-sea-beacon'
  | 'adorak-seal-stones';

export interface ConsecrationSiteSpec {
  readonly id: ConsecrationSiteId;
  readonly actNumber: 1 | 2 | 3 | 5 | 6;
  readonly title: string;
  readonly region: string;
  readonly worldFlag: string;
  readonly gallowspireWardWeakened: string;
  readonly refugeRestNote: string;
}

export type BastionUpgradeId =
  | 'silvered-lanterns'
  | 'consecrated-forge'
  | 'pharasmin-infirmary'
  | 'scout-stables';

export type AshesFactionId =
  | 'knights-of-lastwall'
  | 'ustalav-palatine-council'
  | 'church-of-pharasma'
  | 'shudderwood-packs';

export interface AshesApState extends Record<string, unknown> {
  readonly schemaVersion: 1;
  /** 0-6 regional Whispering Way pressure clock. Reaching 6 triggers a breach defense. */
  readonly ashLinePressure: number;
  readonly breachActive: boolean;
  readonly breachDefensesSurvived: number;
  readonly bastionMorale: BastionMoraleState;
  readonly consecratedSites: readonly ConsecrationSiteId[];
  readonly bastionUpgrades: readonly BastionUpgradeId[];
  readonly characterRelics: Readonly<Record<string, CharacterRelicRecord>>;
  readonly factionStandings: Readonly<Record<AshesFactionId, number>>;
  readonly chronicleLog: readonly string[];
}

export type BastionVigilanceAction =
  | {
      readonly type: 'adjust-pressure';
      readonly delta: number;
      readonly reason: string;
    }
  | {
      readonly type: 'resolve-breach-defense';
      readonly survived: boolean;
    }
  | {
      readonly type: 'consecrate-site';
      readonly siteId: ConsecrationSiteId;
    }
  | {
      readonly type: 'install-upgrade';
      readonly upgradeId: BastionUpgradeId;
    }
  | {
      readonly type: 'adjust-faction-standing';
      readonly factionId: AshesFactionId;
      readonly delta: number;
      readonly reason: string;
    };

export type CrusaderRelicAction =
  | {
      readonly type: 'inherit-keepsake';
      readonly characterId: string;
      readonly keepsakeForm: KeepsakeFormId;
      readonly keepsakeName: string;
    }
  | {
      readonly type: 'awaken-primary-aspect';
      readonly characterId: string;
      readonly aspect: CrusaderRelicAspectId;
      readonly characterLevel: number;
      readonly milestoneConfirmed: boolean;
    }
  | {
      readonly type: 'awaken-secondary-aspect';
      readonly characterId: string;
      readonly aspect: CrusaderRelicAspectId;
      readonly characterLevel: number;
      readonly milestoneConfirmed: boolean;
    }
  | {
      readonly type: 'awaken-gift';
      readonly characterId: string;
      readonly giftId: string;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'activate-capstone-flare';
      readonly characterId: string;
      readonly characterLevel: number;
    }
  | {
      readonly type: 'reset-daily-relics';
    };
