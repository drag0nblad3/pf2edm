/**
 * State & domain types for Chains of the Ashen Crown (Acts I–VII, Levels 1–20).
 * Models Safehouse Heat (0–6 Thrune Scrutiny), Active Cover Identities,
 * Collected/Invoked Infernal Loopholes (0–6), and Unbound Oath-Relics (Purify vs. Subvert).
 */

export type HeatTier =
  | 'Ghost Cell'
  | 'Curfew Watch'
  | 'Inquisitor Sweep'
  | 'Compromised Door';

export type CoverIdentityStatus = 'Fresh' | 'Suspected' | 'Burned';

export type OathRelicAspectId =
  | 'light'
  | 'celestial'
  | 'air'
  | 'fire'
  | 'shadow'
  | 'mind'
  | 'metal';

export type OathRelicAlignment = 'purify' | 'subvert' | 'either';
export type OathRelicStance = 'purify' | 'subvert' | 'mixed';
export type OathRelicTier = 'Dormant' | 'Minor 1' | 'Minor 2' | 'Major 1' | 'Major 2' | 'Grand' | 'Capstone';

export type InfernalLoopholeId =
  | 'loophole-1-vex-witness'
  | 'loophole-2-opera-notary'
  | 'loophole-3-malphas-audit'
  | 'loophole-4-foundry-tithe'
  | 'loophole-5-egorian-signet'
  | 'loophole-6-thrune-breach';

export type ChainsMysteryId =
  | 'chains-mystery-red-wax-cipher'
  | 'chains-mystery-velvet-grid'
  | 'chains-mystery-voiding-seal';

export interface CharacterOathRelicRecord {
  readonly characterId: string;
  readonly characterName: string;
  readonly relicName: string;
  readonly primaryAspect: OathRelicAspectId;
  readonly secondaryAspect?: OathRelicAspectId;
  readonly stance: OathRelicStance;
  readonly tier: OathRelicTier;
  readonly awakenedGiftIds: readonly string[];
  readonly nullifyClauseUsed: boolean;
}

export interface ChainsApState extends Record<string, unknown> {
  readonly schemaVersion: 1;
  /** Thrune Scrutiny Heat 0..6 (starts at 1 = Ghost Cell). */
  readonly safehouseHeat: number;
  readonly heatTier: HeatTier;
  readonly compromisedSweepActive: boolean;
  readonly sweepsSurvived: number;
  readonly coverIdentityStatus: CoverIdentityStatus;
  readonly collectedLoopholes: readonly InfernalLoopholeId[];
  readonly invokedLoopholes: readonly InfernalLoopholeId[];
  readonly characterRelics: readonly CharacterOathRelicRecord[];
  readonly factionStandings: Readonly<Record<string, number>>;
  readonly solvedMysteryIds: readonly ChainsMysteryId[];
  readonly failedMysteryAttempts: Readonly<Record<string, number>>;
  readonly chronicleLog: readonly string[];
}

export type SafehouseHeatAction =
  | { readonly type: 'adjust-heat'; readonly delta: number; readonly reason: string }
  | { readonly type: 'run-broadsheet-counter-rumor' }
  | { readonly type: 'resolve-compromised-sweep' }
  | { readonly type: 'set-cover-status'; readonly status: CoverIdentityStatus; readonly reason: string }
  | { readonly type: 'collect-loophole'; readonly loopholeId: InfernalLoopholeId }
  | { readonly type: 'invoke-loophole'; readonly loopholeId: InfernalLoopholeId };

export type OathRelicAction =
  | {
      readonly type: 'forge-oath-relic';
      readonly characterId: string;
      readonly characterName: string;
      readonly relicName: string;
      readonly primaryAspect: OathRelicAspectId;
      readonly stance: 'purify' | 'subvert';
    }
  | {
      readonly type: 'awaken-secondary-aspect';
      readonly characterId: string;
      readonly secondaryAspect: OathRelicAspectId;
    }
  | {
      readonly type: 'awaken-gift';
      readonly characterId: string;
      readonly giftId: string;
    }
  | {
      readonly type: 'use-nullify-clause';
      readonly characterId: string;
    }
  | {
      readonly type: 'rest-recharge-capstone';
    };
