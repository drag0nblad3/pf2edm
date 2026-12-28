import ghostMage from '../../assets/images/ghost_mage_token_1796753300873.webp';
import graveknightCaptain from '../../assets/images/graveknight_captain_token_1796753303478.webp';
import imenteshProtean from '../../assets/images/imentesh_protean_token_1796753305642.webp';
import strikeCaptainVeyra from '../../assets/images/strike_captain_veyra_token_1796753307139.webp';
import tupilaqConstruct from '../../assets/images/tupilaq_construct_token_1796753304116.webp';

/**
 * Art Holding Catalog — Earlier-Act Cross-Species Bespoke Tokens (Unwired / Staging Only)
 *
 * Companion staging catalog to `tokenArtHolding.ts` holding bespoke tokens for
 * Acts I-IV bosses and cross-species stand-in replacements until promotion into
 * `tokenAssetCatalogExpansion.ts` and live session encounter files.
 */
export const EARLIER_ACT_HOLDING_TOKENS = {
  ghostMage,
  graveknightCaptain,
  tupilaqConstruct,
  imenteshProtean,
  strikeCaptainVeyra,
} as const;

export type EarlierActHoldingTokenKey = keyof typeof EARLIER_ACT_HOLDING_TOKENS;

export interface EarlierActHoldingTokenWiringEntry {
  readonly key: EarlierActHoldingTokenKey;
  readonly sessionIds: readonly string[];
  readonly replacesStandInKey: string;
  readonly targetEncounterIds: readonly string[];
  readonly targetCreatureIds: readonly string[];
  readonly creatureNames: readonly string[];
  readonly compendiumIds: readonly string[];
  readonly targetFiles: readonly string[];
  readonly keywords: readonly string[];
  readonly notes?: string;
}

export const EARLIER_ACT_HOLDING_TOKEN_WIRING: readonly EarlierActHoldingTokenWiringEntry[] = [
  {
    key: 'ghostMage',
    sessionIds: ['session-12', 'session-14'],
    replacesStandInKey: 'archivistVaelen / undeadSpecter',
    targetEncounterIds: [
      'enc-s12-antiquities-vault',
      'enc-s14-scarab-gallery',
      'enc-s14-buried-court',
      'enc-s14-singing-scarab-climax',
    ],
    targetCreatureIds: [
      's12-vault-ghost-mage',
      's14-gallery-ghost-mage',
      's14-court-ghost-mage',
      's14-boss-choir-cantor',
    ],
    creatureNames: [
      'Quantium Spectral Archivist (Ghost Mage)',
      'Gallery Choir Ghost Mage',
      'Buried Court Ghost Mage',
      'Choir-Cantor Ghost Mage',
    ],
    compendiumIds: ['pathfinder-monster-core:LN7MXD38Zs2bDoW6'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTwelveEncounters.ts',
      'src/data/campaigns/starstone/sessionFourteenEncounters.ts',
    ],
    keywords: ['ghost mage', 'spectral archivist', 'choir-cantor', 's14-boss-choir-cantor'],
    notes: 'Replaces S2 Archivist Vaelen & generic specter stand-ins across 4 slots (S12 F3 & S14 F2-F4), restoring Vaelen as exclusive to S2.',
  },
  {
    key: 'graveknightCaptain',
    sessionIds: ['session-04'],
    replacesStandInKey: 'skeletonGuard',
    targetEncounterIds: ['enc-s4-caravan-ambush'],
    targetCreatureIds: ['s4-caravan-graveknight-boss'],
    creatureNames: ['Cairnlands Siege-Road Graveknight Captain'],
    compendiumIds: ['pathfinder-monster-core-2:AfubOmkdmPRctnLX'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionFourEncounterPart01.ts',
    ],
    keywords: ['graveknight captain', 'siege-road graveknight', 's4-caravan-graveknight-boss'],
    notes: 'Act I S4 Caravan Ambush boss; replaces level-1 skeletonGuard stand-in.',
  },
  {
    key: 'tupilaqConstruct',
    sessionIds: ['session-10'],
    replacesStandInKey: 'resonanceConstruct',
    targetEncounterIds: ['enc-s10-highbridge-climax'],
    targetCreatureIds: ['s10-climax-tupilaq'],
    creatureNames: ['Bone-and-Pyrite Tupilaq'],
    compendiumIds: ['pathfinder-monster-core-2:FxGtlYqs1bRrpAuZ'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTenEncounters.ts',
    ],
    keywords: ['tupilaq', 'bone-and-pyrite tupilaq', 's10-climax-tupilaq'],
    notes: 'S10 Highbridge Climax animistic construct; replaces S1 resonanceConstruct stand-in.',
  },
  {
    key: 'imenteshProtean',
    sessionIds: ['session-12'],
    replacesStandInKey: 'axiomiteHerald',
    targetEncounterIds: ['enc-s12-antiquities-vault'],
    targetCreatureIds: ['s12-vault-imentesh'],
    creatureNames: ['Nexian-Bound Imentesh Auditor'],
    compendiumIds: ['pathfinder-monster-core-2:GiQhtWnKBE90D3Lr'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionTwelveEncounters.ts',
    ],
    keywords: ['imentesh', 'imentesh auditor', 's12-vault-imentesh'],
    notes: 'S12 F3 chaotic serpentine protean; replaces lawful axiomiteHerald stand-in.',
  },
  {
    key: 'strikeCaptainVeyra',
    sessionIds: ['session-13'],
    replacesStandInKey: 'aspisAssassin',
    targetEncounterIds: ['enc-s13-spire-climax'],
    targetCreatureIds: ['s13-boss-captain-veyra'],
    creatureNames: ['Strike-Captain Veyra (Peerless Duelist)'],
    compendiumIds: ['pathfinder-npc-core:J6qH183OPXKfZ8qS'],
    targetFiles: [
      'src/data/tokenAssetCatalogExpansion.ts',
      'src/data/campaigns/starstone/sessionThirteenEncounters.ts',
    ],
    keywords: ['strike-captain veyra', 'peerless duelist', 's13-boss-captain-veyra'],
    notes: 'S13 Sothis Climax named boss; replaces generic aspisAssassin stand-in.',
  },
];

export function resolveEarlierActHoldingTokenAsset(hint?: string): string | undefined {
  if (!hint) return undefined;
  const trimmed = hint.trim();
  if (!trimmed) return undefined;

  if (trimmed in EARLIER_ACT_HOLDING_TOKENS) {
    return EARLIER_ACT_HOLDING_TOKENS[trimmed as EarlierActHoldingTokenKey];
  }

  const normalized = trimmed.toLowerCase();
  for (const entry of EARLIER_ACT_HOLDING_TOKEN_WIRING) {
    if (
      entry.key.toLowerCase() === normalized ||
      entry.targetCreatureIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.creatureNames.some((name) => normalized.includes(name.toLowerCase())) ||
      entry.compendiumIds.some((id) => normalized.includes(id.toLowerCase())) ||
      entry.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
    ) {
      return EARLIER_ACT_HOLDING_TOKENS[entry.key];
    }
  }

  return undefined;
}
